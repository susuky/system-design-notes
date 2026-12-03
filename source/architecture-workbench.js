/* Editable architecture and deterministic, second-by-second failure exercises. */
(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./design-scenarios.js'):root.DesignScenarios);if(typeof module==='object'&&module.exports)module.exports=api;else root.ArchitectureWorkbench=api;})(typeof globalThis!=='undefined'?globalThis:this,function(extra){
'use strict';
const types={client:'用戶端',api:'API',queue:'持久佇列',worker:'Worker',database:'資料庫',cache:'快取',search:'檢索',model:'模型'};
const faults={peak:'題面尖峰流量',lag:'消費者延遲',dependency:'一個副本停止',partition:'故障域網路隔離',region:'一個區域失效',duplicate:'重送同一操作'};
const specs={
 redirect:{title:'短網址讀取與撤銷',required:['api','database'],sink:'database',rps:6000,peak:2,peakSeconds:10,unit:'req/s',writes:false,tenant:false,lesson:'c15-url-shortening',profile:{api:[6000,6,2],database:[1500,16,2]},basis:'題面規定每秒 6,000 次跳轉，尖峰來到 12,000。這張參考圖直接讀取 DB：每台副本可處理 1,500 reads/s；16 台副本平均部署在兩個 AZ，就算整個區掛掉一半，剩下的還是有 12,000 reads/s。'},
 orders:{title:'訂單與扣款',required:['api','queue','worker','database'],sink:'database',rps:60,peak:3,peakSeconds:60,unit:'req/s',lagTarget:'worker',writes:true,tenant:true,lesson:'c09-saga-outbox-cdc',profile:{api:[1000,3,3],queue:[1000,3,3],worker:[20,12,3],database:[1000,3,3]},basis:'題面規定平常每秒 60 筆訂單，尖峰 180 筆/s 持續 60 秒。每個 worker 每秒處理 20 筆；12 個 worker 平常共有 240 筆/s 的容量，失去三分之一後剩 160 筆/s，多出來的訂單就先留在持久佇列等消化。'},
 rag:{title:'具權限的企業檢索',required:['api','search','model'],sink:'model',rps:20,peak:2,peakSeconds:10,unit:'req/s',lagTarget:'model',writes:false,tenant:true,lesson:'c20-rag-security-eval',profile:{api:[200,3,3],search:[30,3,3],model:[100,3,3],database:[1000,3,3]},basis:'題面規定平常 20 queries/s，尖峰 40；每台檢索副本可處理 30 queries/s。生成節點的 100 queries/s 是這份架構額外採用的量測假設，實作時請替換成相同 context 與輸出長度下的實測值。本情境假設每次查詢都會同步讀取一次權威資料庫來驗證最新的 ACL；授權支線與回應主路徑會取兩者較小的容量，而且資料庫停機時絕不回傳未經授權的結果。服務延遲計算採「先完成 ACL 授權，再跑檢索與生成」，因此授權支線的耗時也會一併算進總時間。'},
 llm:{title:'多租戶 LLM 推論',required:['api','model'],sink:'model',rps:10000000/86400,peak:5,peakSeconds:10,unit:'req/s',lagTarget:'model',writes:false,tenant:true,lesson:'c24-capstone-architecture',profile:{api:[2000,3,3],model:[Math.min(30000/(1200*.7),6000/300,128/(300/40)),66,3],database:[1000,3,3]},basis:'100 萬 DAU × 每日 10 次 ÷ 86,400 = 115.74 req/s，尖峰為 578.70 req/s。每組 GPU 的容量取 prefill、decode、KV 三者中的瓶頸值：min(30,000/840, 6,000/300, 128/(300/40)) = 17.07 req/s。部署 66 組後，就算掉了一個 AZ 還剩 44 組，總容量有 750.93 req/s。'},
 training:{title:'訓練資料與 GPU 吞吐量',required:['api','queue','worker'],sink:'worker',rps:1e12/(60*86400),peak:1,peakSeconds:120,unit:'tokens/s',lagTarget:'worker',faultTarget:'worker',lagFactor:.75,writes:true,tenant:true,lesson:'c18-training-recovery',profile:{api:[1000000,3,3],queue:[1000000,3,3],worker:[3e14*.45/(6*70e9),1024,8],database:[1000,3,3]},basis:'1T tokens ÷ 60 天 = 192,901.23 tokens/s。單張 GPU 算力：300 TFLOP/s × MFU 45% ÷ (6 × 70B) = 321.43 tokens/s。資料主路徑終點在 GPU 訓練節點；checkpoint 狀態庫則是控制支線。慢網路期間保留 75% 吞吐量，區域故障會失去 1/8 的 GPU。至於 checkpoint 寫入耗時與總預算，由上方的參數模型另外驗算。'},
 recommendation:{title:'召回與線上排序',required:['api','search','model'],sink:'model',rps:1000,peak:2.5,peakSeconds:10,unit:'req/s',lagTarget:'search',writes:false,tenant:true,lesson:'c23-recommendation',profile:{api:[5000,3,3],search:[1000,6,3],model:[200,20,4],database:[1000,3,3]},basis:'題面規定平常 1,000 req/s，尖峰 2,500。每台 ranking replica 可處理 200 req/s；部署 20 份後就算失去四分之一還剩 15 份，容量有 3,000 req/s。召回與 API 的容量則是圖中採用的額外量測假設。'}
};
if(extra)Object.assign(specs,extra.architectureSpecs);
const clone=x=>JSON.parse(JSON.stringify(x));
function spec(id){return specs[id]||specs.redirect;}
function rate(n){return Number(n).toLocaleString('zh-TW',{maximumFractionDigits:2});}
function quantity(id){return id==='training'?'tokens':spec(id).quantity||'請求';}
function day(){const d=new Date();return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate();}
function node(id,type,capacity=100,replicas=1,domains=1){return{id,label:types[type],type,capacity,replicas,domains,latency:10};}
function defaultEvents(id){
 const s=spec(id),events=[];
 if(s.peak>1)events.push({time:10,duration:s.peakSeconds,type:'peak',target:''});
 if(s.lagTarget)events.push({time:25,duration:5,type:'lag',target:s.lagTarget});
 events.push({time:45,duration:10,type:'dependency',target:s.sink},{time:60,duration:15,type:'partition',target:s.faultTarget||''},{time:80,duration:10,type:'region',target:s.faultTarget||''});
 if(s.peak>1)events.push({time:80,duration:10,type:'peak',target:''});
 events.push({time:100,duration:5,type:'duplicate',target:''});return events;
}
function nodeUnit(n,id){return id==='training'&&n.type==='database'?'metadata ops/s':spec(id).unit;}
function initial(id,reference=false){
 const s=spec(id),nodes=[node('client','client',Math.max(1000,s.rps*s.peak*2))],edges=[];let previous='client';
 for(const type of s.required){const p=s.profile[type];nodes.push(node(type,type,p[0],reference?p[1]:1,reference?p[2]:1));edges.push({from:previous,to:type});previous=type;}
 if(!nodes.some(n=>n.type==='database')){const p=s.profile.database;nodes.push(node('database','database',p[0],reference?p[1]:1,reference?p[2]:1));edges.push({from:'api',to:'database'});}
 if(id==='training'){nodes.find(n=>n.id==='client').label='訓練資料來源';nodes.find(n=>n.id==='api').label='資料前處理';nodes.find(n=>n.id==='queue').label='批次資料佇列';nodes.find(n=>n.id==='worker').label='GPU 訓練';nodes.find(n=>n.id==='database').label='Checkpoint 狀態庫';}
 for(const n of nodes)n.capacityUnit=nodeUnit(n,id);
 return{nodes,edges,policies:{durable:reference,idempotent:reference,backpressure:reference,authorization:reference,quorum:reference&&s.writes},queueLimit:reference?Math.ceil(s.rps*60):100,rps:s.rps,workloadVersion:2,rateUnit:s.unit,quantityUnit:quantity(id),
 contracts:{api:JSON.stringify(reference?(id==='redirect'?{method:'GET',path:'/{code}',effect:'read',requestFields:['code'],responses:{'302':'Location 指向有效目標','404':'查無此短網址','410':'網址已撤銷'}}:s.writes?{method:'POST',path:'/operations',effect:'write',requestFields:['tenant_id','operation_id','payload'],responses:{'202':'接受後可由 GET /operations/{id} 查詢','429':'容量不足，依 Retry-After 重試'},idempotencyKey:'operation_id'}:{method:'POST',path:'/query',effect:'read',requestFields:['tenant_id','query'],responses:{'200':'回傳查詢結果','429':'超過入場預算'}}):{method:id==='redirect'?'GET':'POST',path:id==='redirect'?'/{code}':'/operations'},null,2),
 data:JSON.stringify(reference?(id==='redirect'?{entity:'links',primaryKey:['code'],fields:{code:'string',target:'url',version:'integer',revoked:'boolean'},indexes:[['code']],versionField:'version'}:{entity:'operations',primaryKey:['tenant_id','operation_id'],fields:{tenant_id:'string',operation_id:'string',version:'integer',state:'pending | completed | failed'},indexes:[['tenant_id','operation_id']],versionField:'version'}):{entity:id==='redirect'?'links':'operations'},null,2)},
 decisions:reference?'容量依據：'+s.basis+' 取捨：依故障事件檢查吞吐量與排隊長度，在單一區域失效時保留餘裕。驗證：比對唯一完成量、重送效果與最老等待時間。替代方案：調整副本數或替換為實測容量後，重新跑一次題面尖峰與區域故障。':'',
 reviews:{},events:defaultEvents(id),updatedAt:Date.now(),assisted:reference,assistedOn:reference?day():null};

}
function validate(state){
 if(!state||!Array.isArray(state.nodes)||!Array.isArray(state.edges)||!state.nodes.length)return'請至少加入節點與連線。';
 if(state.nodes.length>24||state.edges.length>100)return'這個工作台最多支援 24 個節點與 100 條連線。';
 const ids=new Set();
 for(const n of state.nodes){
  if(!n.id||ids.has(n.id))return'節點 ID 必須唯一。';ids.add(n.id);
  if(!types[n.type])return'請選擇有效的節點種類。';
  for(const key of ['capacity','replicas','domains','latency'])if(!Number.isFinite(Number(n[key]))||(key==='capacity'?Number(n[key])<=0:Number(n[key])<(key==='latency'?0:1)))return n.label+' 的 '+key+' 需填有效正數。';
  if(n.capacity>10000000||n.replicas>2048||n.domains>64||n.latency>10000)return n.label+' 的數值超出工作台範圍。';
  if(!Number.isInteger(Number(n.replicas))||!Number.isInteger(Number(n.domains))||n.domains>n.replicas)return n.label+' 的副本數與故障域數量都必須是整數，而且故障域不能多於副本數。';
 }
 const edgeIds=new Set();
 for(const e of state.edges){const key=e.from+'>'+e.to;if(!ids.has(e.from)||!ids.has(e.to)||e.from===e.to||edgeIds.has(key))return'連線的起點和終點必須是兩個不同的有效節點，而且不能重複連線。';edgeIds.add(key);}
 if(!Number.isFinite(Number(state.rps))||state.rps<1||state.rps>10000000)return'入口流量需介於 1–10,000,000 個工作單位／秒。';
 if(!Number.isInteger(Number(state.queueLimit))||state.queueLimit<0||state.queueLimit>100000000)return'等待上限需為 0–100,000,000 的整數。';
 if(!Array.isArray(state.events)||state.events.length>20)return'請保留 20 個以內的故障事件。';
 for(const e of state.events)if(!faults[e.type]||!Number.isInteger(Number(e.time))||e.time<0||e.time>119||!Number.isInteger(Number(e.duration))||e.duration<1||e.duration>120||e.target&&!ids.has(e.target))return'事件需在第 0–119 秒開始、持續 1–120 秒，且目標節點必須存在。';
 return null;
}
function reachable(state,fromIds,toIds,excluded=new Set()){
 const queue=fromIds.filter(x=>!excluded.has(x)),seen=new Set(queue);
 while(queue.length){const id=queue.shift();if(toIds.includes(id))return true;for(const e of state.edges)if(e.from===id&&!seen.has(e.to)&&!excluded.has(e.to)){seen.add(e.to);queue.push(e.to);}}
 return false;
}
function capacityAt(n,events,policies,id){
 let alive=Number(n.replicas),capacity=Number(n.capacity);
 for(const e of events){
  if(e.target&&e.target!==n.id)continue;
  if((e.type==='region'||e.type==='partition')&&n.type!=='client')alive=Math.min(alive,n.replicas-Math.ceil(n.replicas/n.domains));
  if(e.type==='dependency'&&n.type!=='client')alive=Math.min(alive,n.replicas-1);
  if(e.type==='lag'&&(n.type==='worker'||n.type==='model'||n.type==='search'))capacity*=id?spec(id).lagFactor||.2:.2;
 }
 if(policies.quorum&&(n.type==='database'||n.type==='queue')&&alive<Math.floor(n.replicas/2)+1)alive=0;
 return Math.max(0,alive*capacity);
}
function flowTo(state,id,events,sinkType,sourceIds=null,sinkIds=null){
 const N=state.nodes.length,source=2*N,sink=source+1,size=sink+1,cap=Array.from({length:size},()=>Array(size).fill(0));
 const positions=new Map(state.nodes.map((n,i)=>[n.id,i]));
 state.nodes.forEach((n,i)=>{cap[2*i][2*i+1]=id==='training'&&n.type==='database'?0:capacityAt(n,events,state.policies||{},id);if(sourceIds?sourceIds.includes(n.id):n.type==='client')cap[source][2*i]=1e9;if(sinkIds?sinkIds.includes(n.id):n.type===sinkType)cap[2*i+1][sink]=1e9;});
 for(const e of state.edges){const a=positions.get(e.from),b=positions.get(e.to);if(a!==undefined&&b!==undefined)cap[2*a+1][2*b]=1e9;}
 let total=0;for(let round=0;round<500;round++){
  const prev=Array(size).fill(-1),queue=[source];prev[source]=source;
  while(queue.length&&prev[sink]===-1){const u=queue.shift();for(let v=0;v<size;v++)if(prev[v]===-1&&cap[u][v]>1e-8){prev[v]=u;queue.push(v);}}
  if(prev[sink]===-1)break;let flow=1e9;for(let v=sink;v!==source;v=prev[v])flow=Math.min(flow,cap[prev[v]][v]);
  for(let v=sink;v!==source;v=prev[v]){cap[prev[v]][v]-=flow;cap[v][prev[v]]+=flow;}total+=flow;
 }
 return total;
}
function throughput(state,id,events=[]){
 const main=flowTo(state,id,events,spec(id).sink);
 // RAG uses a synchronous authoritative ACL lookup for each request.
 // Both the response path and the authorization branch must have capacity.
 return Math.min(main,...(id==='rag'?['database']:spec(id).syncDependencies||[]).map(type=>flowTo(state,id,events,type)));
}
function distance(state,fromIds,toIds){
 const dist=new Map(state.nodes.map(n=>[n.id,fromIds.includes(n.id)?0:Infinity])),remaining=new Set(state.nodes.map(n=>n.id));
 while(remaining.size){let best=null;for(const id of remaining)if(best===null||dist.get(id)<dist.get(best))best=id;if(!Number.isFinite(dist.get(best)))break;remaining.delete(best);for(const e of state.edges)if(e.from===best){const target=state.nodes.find(n=>n.id===e.to);dist.set(e.to,Math.min(dist.get(e.to),dist.get(best)+Number(target.latency)));}}
 return Math.min(...toIds.map(id=>dist.get(id)));
}
function pathLatency(state,id){
 const clients=state.nodes.filter(n=>n.type==='client').map(n=>n.id),sinks=state.nodes.filter(n=>n.type===spec(id).sink).map(n=>n.id);
 const dependencies=id==='rag'?['database']:spec(id).syncDependencies||[];
 if(!dependencies.length)return distance(state,clients,sinks);
 // Authorize before forwarding retrieval/generation; all three segments count.
 return Math.min(...state.nodes.filter(n=>n.type==='api').map(api=>distance(state,clients,[api.id])+dependencies.reduce((sum,type)=>sum+distance(state,[api.id],state.nodes.filter(n=>n.type===type).map(n=>n.id)),0)+distance(state,[api.id],sinks)));
}
function simulate(state,id){
 const error=validate(state);if(error)return{valid:false,error,frames:[]};
 const policies=state.policies||{},clients=state.nodes.filter(n=>n.type==='client').map(n=>n.id),sinks=state.nodes.filter(n=>n.type===spec(id).sink).map(n=>n.id);
 const queues=state.nodes.filter(n=>n.type==='queue'&&reachable(state,clients,[n.id])&&reachable(state,[n.id],sinks));
 // The first persistence boundary accepts work independently of downstream completion.
 const firstQueues=queues.filter(n=>reachable(state,clients,[n.id],new Set(queues.filter(q=>q.id!==n.id).map(q=>q.id)))).map(n=>n.id);
 const hasQueue=firstQueues.length>0,frames=[],pending=[];
 let api;try{api=JSON.parse(state.contracts.api);}catch(e){}const writes=spec(id).writes||api&&api.effect==='write';
 let completed=0,offered=0,rejected=0,rejectedRetries=0,lost=0,duplicates=0,peakBacklog=0,oldest=0,unsafeWrites=0,totalProcessed=0;
 for(let t=0;t<120;t++){
  const events=state.events.filter(e=>t>=e.time&&t<e.time+e.duration);
  const admissionCapacity=hasQueue?flowTo(state,id,events,'queue',null,firstQueues):throughput(state,id,events);
  let capacity=hasQueue?flowTo(state,id,events,spec(id).sink,firstQueues):admissionCapacity;
  if(hasQueue)for(const type of id==='rag'?['database']:spec(id).syncDependencies||[])capacity=Math.min(capacity,flowTo(state,id,events,type));
  const incoming=Number(state.rps)*(events.some(e=>e.type==='peak')?spec(id).peak:1),retry=events.some(e=>e.type==='duplicate')?Math.ceil(incoming*.1):0;
  offered+=incoming;
  if(!policies.durable&&hasQueue){
   let lostFraction=0;
   for(const e of events.filter(e=>e.time===t&&['region','dependency'].includes(e.type)))for(const n of state.nodes.filter(n=>n.type==='queue'&&(!e.target||e.target===n.id)))lostFraction=Math.max(lostFraction,(e.type==='region'?Math.ceil(n.replicas/n.domains):1)/n.replicas);
   if(lostFraction)for(const item of pending){const dropped=item.count*lostFraction;if(!item.retry)lost+=dropped;item.count-=dropped;}
   while(pending.length&&pending[0].count<1e-8)pending.shift();
  }
  const maxWaiting=hasQueue?Number(state.queueLimit):0,backlog=pending.reduce((sum,x)=>sum+x.count,0);
  let available=Math.min(admissionCapacity,Math.max(0,capacity+maxWaiting-backlog));
  const admit=Math.min(incoming,available);available-=admit;
  if(admit<incoming){if(policies.backpressure)rejected+=incoming-admit;else lost+=incoming-admit;}
  if(admit)pending.push({time:t,count:admit,retry:false});
  const admitRetries=Math.min(retry,available);rejectedRetries+=retry-admitRetries;if(admitRetries)pending.push({time:t,count:admitRetries,retry:true});
  let remaining=capacity,done=0,processed=0;
  while(pending.length&&remaining>1e-8){
   const item=pending[0],n=Math.min(item.count,remaining);item.count-=n;remaining-=n;processed+=n;oldest=Math.max(oldest,t-item.time);
   if(item.retry){if(writes&&!policies.idempotent)duplicates+=n;}else done+=n;
   if(item.count<1e-8)pending.shift();
  }
  completed+=done;totalProcessed+=processed;
  if(writes&&!policies.quorum&&events.some(e=>e.type==='partition'&&(!e.target||state.nodes.some(n=>n.id===e.target&&n.type==='database'))))unsafeWrites+=done;
  const queued=pending.reduce((sum,x)=>sum+x.count,0);peakBacklog=Math.max(peakBacklog,queued);if(pending.length)oldest=Math.max(oldest,t-pending[0].time);
  frames.push({time:t,events:events.map(e=>faults[e.type]),incoming,retry,capacity,admissionCapacity,accepted:admit,acceptedRetries:admitRetries,completed:done,processed,backlog:queued,oldest:pending.length?t-pending[0].time:0,totalCompleted:completed,rejected,rejectedRetries,lost,duplicates,unsafeWrites});
 }
 return{valid:true,rateUnit:spec(id).unit,quantityUnit:quantity(id),frames,offered,completed,rejected,rejectedRetries,lost,duplicates,unsafeWrites,totalProcessed,peakBacklog,oldest,remaining:pending.reduce((sum,x)=>sum+x.count,0)};
}

function analyze(state,id){
 const error=validate(state);if(error)return{valid:false,error,checks:[]};
 const s=spec(id),clients=state.nodes.filter(n=>n.type==='client').map(n=>n.id),sinks=state.nodes.filter(n=>n.type===s.sink).map(n=>n.id),apis=state.nodes.filter(n=>n.type==='api').map(n=>n.id),dbs=state.nodes.filter(n=>n.type==='database').map(n=>n.id),checks=[];
 const add=(id,label,pass,detail,fix)=>checks.push({id,label,pass:!!pass,detail,fix});
 const connected=reachable(state,clients,sinks);
 add('route','請求走到結果',connected,'從用戶端沿連線抵達 '+types[s.sink],'請把用戶端、API 與完成工作所需的節點連起來，並確認方向跟資料流一致。');
 for(const type of s.required){const matching=state.nodes.filter(n=>n.type===type).map(n=>n.id);add('required-'+type,types[type]+' 在必要路徑上',connected&&matching.length&&reachable(state,clients,matching)&&!reachable(state,clients,sinks,new Set(matching)),'移除全部 '+types[type]+' 後，請求應無法走完工作。','補上 '+types[type]+'，或移除繞過它的捷徑。');}
 add('storage','權威資料可到達',dbs.length&&reachable(state,apis,dbs),'API 能沿資料流存取權威資料庫。','請加入資料庫，並把它連到 API 或下游工作節點。');
 let api=null,data=null;try{api=JSON.parse(state.contracts.api);}catch(e){}try{data=JSON.parse(state.contracts.data);}catch(e){}
 add('api','API 契約可驗證',api&&['GET','POST','PUT','PATCH','DELETE'].includes(api.method)&&/^\/[^\s]+$/.test(api.path||'')&&Array.isArray(api.requestFields)&&api.requestFields.length>=(s.tenant?2:1)&&Array.from((api.path||'').matchAll(/\{([^}]+)\}/g)).every(m=>api.requestFields.includes(m[1]))&&(!api.effect||['read','write'].includes(api.effect))&&Object.keys(api.responses||{}).some(x=>/^[23]\d\d$/.test(x))&&Object.keys(api.responses||{}).some(x=>/^[45]\d\d$/.test(x)),'方法、路徑、輸入欄位、成功／重新導向與錯誤回應。','請用合法的 JSON 補齊 method、path、requestFields 與 responses。');
 const writes=s.writes||api&&api.effect==='write';
 const tenantOK=!s.tenant||api&&Array.isArray(api.requestFields)&&api.requestFields.includes('tenant_id')&&(state.policies||{}).authorization;
 const dedupOK=!writes||api&&api.idempotencyKey&&Array.isArray(api.requestFields)&&api.requestFields.includes(api.idempotencyKey)&&(state.policies||{}).idempotent;
 add('identity',writes?'副作用重送與租戶契約':'查詢與租戶契約',tenantOK&&dedupOK,s.tenant?'依目前租戶授權查詢；有副作用的操作以穩定識別去重。':'公開短網址 GET 依代碼查詢；建立、修改與撤銷屬於另外的寫入操作。','依這個操作的讀寫語意補上租戶欄位或冪等鍵；只要有寫入副作用就必須啟用原子去重。');
 add('schema','資料鍵與版本',data&&Array.isArray(data.primaryKey)&&(!s.tenant||data.primaryKey.includes('tenant_id'))&&data.primaryKey.length>=(s.tenant?2:1)&&data.primaryKey.every(k=>Object.hasOwn(data.fields||{},k))&&data.versionField&&Object.hasOwn(data.fields||{},data.versionField)&&Array.isArray(data.indexes)&&data.indexes.some(index=>Array.isArray(index)&&data.primaryKey.every((k,i)=>index[i]===k)),'實體主鍵、資料版本欄位與支援主鍵存取的索引；租戶資料另含租戶鍵。','在 fields 裡宣告主鍵與版本欄位，並在 indexes 加入與 primaryKey 前綴相同的索引。');
 const serviceMs=pathLatency(state,id);add('service-time','完整服務路徑不超過 500 ms',serviceMs<=500,(Number.isFinite(serviceMs)?serviceMs:'無路徑')+' ms，另加排隊時間','把路徑上的服務耗時壓低，或改走延遲更低的替代路徑。');
 const run=simulate(state,id);
 let consecutive=0,longestPeak=0;for(const f of run.frames){consecutive=f.incoming+1e-7>=s.rps*s.peak?consecutive+1:0;longestPeak=Math.max(longestPeak,consecutive);}
 const maxInput=Math.max(...run.frames.map(f=>f.incoming));
 add('workload','題面工作量已覆蓋',Number(state.rps)+1e-7>=s.rps&&longestPeak>=s.peakSeconds,'題面平常 '+rate(s.rps)+'、尖峰 '+rate(s.rps*s.peak)+' '+s.unit+'；本次平常 '+rate(state.rps)+'、最高 '+rate(maxInput)+'，連續尖峰 '+longestPeak+' 秒。','平常流量至少 '+rate(s.rps)+' '+s.unit+'；保留至少 '+s.peakSeconds+' 秒的題面尖峰，再重跑演練。');
 add('failure-load','故障期間承受題面負載',run.frames.some(f=>f.incoming+1e-7>=s.rps*s.peak&&f.events.some(e=>e===faults.region||e===faults.partition)),'在分割或區域故障時，入口需達 '+rate(s.rps*s.peak)+' '+s.unit+'。','請讓題面尖峰流量與網路分割或區域故障同時發生，才能驗證極端狀況下的剩餘容量。');

 add('throughput','120 秒'+quantity(id)+'可完成',run.completed>=run.offered*.99&&run.remaining===0,rate(run.completed)+' / '+rate(run.offered)+' '+quantity(id)+' 完成，結束剩餘 '+rate(run.remaining)+' '+quantity(id),'拉高瓶頸節點在故障後的處理容量，或調整入場預算與恢復速度。');
 add('loss','已接受的'+quantity(id)+'沒有遺失',run.lost===0,rate(run.lost)+' '+quantity(id)+' 遺失，'+rate(run.rejected)+' '+quantity(id)+' 明確拒絕','換成可恢復的持久佇列，並在接納請求前做好背壓控制；同時補足故障後的處理容量。');
 add('duplicate',writes?'重送沒有重複效果':'查詢重送沒有寫入副作用',run.duplicates===0,rate(run.duplicates)+(id==='training'?' tokens 重複訓練':' 次重複副作用'),'用相同的操作 ID 原子保存去重紀錄與業務結果。');
 add('partition',writes?'分割時遵守提交規則':'查詢的讀寫語意',run.unsafeWrites===0,rate(run.unsafeWrites)+' '+quantity(id)+' 在缺少 quorum 政策下完成','為權威寫入開啟多數副本提交（quorum），並配置足夠的副本與跨故障域部署。');
 add('wait','最老等待不超過 10 秒',run.oldest<=10,'最老等待 '+run.oldest+' 秒，尖峰佇列 '+rate(run.peakBacklog)+' '+quantity(id),'增加淨處理容量、縮短延遲事件時間，並在超過期限前直接拒絕消化不完的工作。');
 return{valid:true,rateUnit:s.unit,quantityUnit:quantity(id),passed:checks.every(c=>c.pass),score:checks.filter(c=>c.pass).length/checks.length,checks,run,capacity:throughput(state,id),lesson:s.lesson};
}


const challengeCount=12;
function challengeFor(id,round=0){
 if(!specs[id])throw new Error('未知的設計情境。');
 const index=Number.isInteger(Number(round))&&Number(round)>=0?Number(round)%challengeCount:0,level=Math.floor(index/3),kind=index%3,s=spec(id);
 const demand=1.25+level*.25,capacity=.9-level*.1,duration=20+level*10;
 const templates=[
  {kind:'growth',title:'流量增加 '+Math.round((demand-1)*100)+'%',demandFactor:demand,capacityFactor:1,duration:0,brief:'產品把同時服務的工作量提高 '+Math.round((demand-1)*100)+'%。正常與尖峰流量都增加，原有完成率、等待時間與資料正確性門檻維持不變。',question:'新增流量會先壓滿哪個節點？比較擴副本、減少單次工作量或改變產品承諾的代價。'},
  {kind:'capacity',title:types[s.sink]+' 容量降至 '+Math.round(capacity*100)+'%',demandFactor:1,capacityFactor:capacity,duration:0,brief:'新工作負載的量測顯示，每個 '+types[s.sink]+' 副本只能達到原估算的 '+Math.round(capacity*100)+'%。到達率與故障條件不變，請用這個量測結果重算設計。',question:'哪個量測推翻了原先的容量假設？寫出最小修改、比較基準與下一次量測方法。'},
  {kind:'recovery',title:'區域故障延長至 '+duration+' 秒',demandFactor:1,capacityFactor:1,duration,brief:'尖峰期間，第 60 秒起有一個區域失效，持續 '+duration+' 秒。剩下的資源須承受完整尖峰，所有已接受工作都要在第 120 秒前處理完。',question:'故障時間拉長後，拒絕、排隊與恢復各付出什麼代價？提出放量及回退門檻。'}
 ];
 return Object.assign({id:id+'-'+index,round:index,total:challengeCount},templates[kind]);
}
function architectureCopy(state){
 return clone({nodes:state.nodes,edges:state.edges,policies:state.policies,contracts:state.contracts,decisions:state.decisions||'',queueLimit:state.queueLimit,rps:state.rps,events:state.events,workloadVersion:2,assisted:!!state.assisted,assistedOn:state.assistedOn||null});
}
function compactResult(r){
 if(!r.valid)return {valid:false,error:r.error,passed:false,score:0};
 return {valid:true,passed:r.passed,score:r.score,completed:r.run.completed,offered:r.run.offered,rejected:r.run.rejected,lost:r.run.lost,duplicates:r.run.duplicates,oldest:r.run.oldest,remaining:r.run.remaining,peakBacklog:r.run.peakBacklog,failures:r.checks.filter(c=>!c.pass).map(c=>({id:c.id,label:c.label,detail:c.detail,fix:c.fix}))};
}
function assessChallenge(state,id,round=0){
 const variant=challengeFor(id,round),base=architectureCopy(state);
 base.rps=spec(id).rps;base.events=defaultEvents(id);
 const baseline=analyze(base,id),changed=clone(base);
 if(!baseline.valid)return {valid:false,error:baseline.error,passed:false,score:0,assessment:'transfer',variant};
 changed.rps*=variant.demandFactor;
 for(const n of changed.nodes){
  if(n.type==='client')n.capacity=Math.max(Number(n.capacity),changed.rps*spec(id).peak*2);
  if(n.type===spec(id).sink)n.capacity*=variant.capacityFactor;
 }
 if(variant.kind==='recovery'){
  changed.events=changed.events.filter(e=>e.type!=='region'&&!(e.type==='peak'&&e.time>=60));
  changed.events.push({time:60,duration:variant.duration,type:'region',target:spec(id).faultTarget||''});
  if(spec(id).peak>1)changed.events.push({time:60,duration:variant.duration,type:'peak',target:''});
 }
 const evaluation=analyze(changed,id);
 if(!evaluation.valid)return Object.assign({},evaluation,{assessment:'transfer',variant});
 const first=evaluation.run.frames.find((f,i)=>f.lost>(i?evaluation.run.frames[i-1].lost:0)||f.rejected>(i?evaluation.run.frames[i-1].rejected:0)||f.duplicates>(i?evaluation.run.frames[i-1].duplicates:0)||f.oldest>10);
 return Object.assign({},evaluation,{assessment:'transfer',variant,baseline:compactResult(baseline),changed:compactResult(evaluation),firstFailure:first?{time:first.time,events:first.events.slice(),incoming:first.incoming,capacity:first.capacity,backlog:first.backlog,oldest:first.oldest}:null,newFailures:evaluation.checks.filter(c=>!c.pass&&baseline.checks.some(b=>b.id===c.id&&b.pass)).map(c=>c.id)});
}
function challengeProgress(state){
 const attempts=Array.isArray(state&&state.challengeHistory)?state.challengeHistory:[];
 return {total:challengeCount,attempted:attempts.length,passed:attempts.filter(x=>x.changed&&x.changed.passed).length,independent:attempts.filter(x=>x.changed&&x.changed.passed&&!x.assisted).length,withRationale:attempts.filter(x=>x.answers&&String(x.answers.decision||'').trim()&&String(x.answers.evidence||'').trim()).length,latest:attempts.reduce((n,x)=>Math.max(n,x.at||0),0),attempts:attempts.map(x=>({id:x.variant.id,round:x.variant.round,kind:x.variant.kind,passed:!!x.changed.passed,assisted:!!x.assisted,at:x.at}))};
}
function exportChallenge(state,id){
 const c=state.challenge||{},r=c.result;
 let text='# '+spec(id).title+'：需求變動評審\n\n'+challengeFor(id,c.round).brief+'\n\n';
 if(r){text+='## 同一設計的兩次驗收\n\n| 指標 | 原題 | 新需求 |\n|---|---:|---:|\n';
 for(const [key,label] of [['completed','完成工作'],['offered','到達工作'],['rejected','明確拒絕'],['lost','遺失'],['oldest','最老等待（秒）'],['remaining','未完成']])text+='| '+label+' | '+rate(r.baseline[key])+' | '+rate(r.changed[key])+' |\n';
 text+='\n本輪：'+(r.changed.passed?'數值通過':'需修改')+'；'+(r.assisted?'曾看參考架構':'自行設計')+'。\n';
 if(r.firstFailure)text+='\n第一個反例在第 '+r.firstFailure.time+' 秒：到達 '+rate(r.firstFailure.incoming)+'，容量 '+rate(r.firstFailure.capacity)+' '+spec(id).unit+'。\n';
 text+='\n'+r.changed.failures.map(f=>'- '+f.label+'：'+f.detail+'。'+f.fix).join('\n')+'\n';}
 for(const [key,label] of [['decision','改動與取捨'],['evidence','實測、放量與回退']])text+='\n## '+label+'\n\n'+String((c.answers||{})[key]||'尚未填寫。')+'\n';
 const fence=String.fromCharCode(96).repeat(3);
 text+='\n## 可重現設計\n\n'+fence+'json\n'+JSON.stringify({scenario:id,variant:challengeFor(id,c.round),architecture:architectureCopy(state)},null,2)+'\n'+fence+'\n';
 return text;
}

function mount(container,options={}){
 const doc=container.ownerDocument,win=doc.defaultView,id=options.scenario||'redirect';let state=options.state&&Array.isArray(options.state.nodes)?clone(options.state):initial(id),tab='graph',result=null,frame=0,timer=null;
 const migrated=state.workloadVersion!==2;if(migrated){state.rps=spec(id).rps;state.workloadVersion=2;state.rateUnit=spec(id).unit;state.quantityUnit=quantity(id);state.updatedAt=Date.now();delete state.result;if(options.onChange)options.onChange(clone(state));}
 for(const n of state.nodes)n.capacityUnit=nodeUnit(n,id);state.rateUnit=spec(id).unit;state.quantityUnit=quantity(id);
 state.policies=Object.assign({durable:false,idempotent:false,backpressure:false,authorization:false,quorum:false},state.policies);state.contracts=Object.assign({api:'{}',data:'{}'},state.contracts);
 state.challenge=state.challenge||{round:0,answers:{}};state.challenge.round=challengeFor(id,state.challenge.round).round;state.challenge.answers=state.challenge.answers||{};
 state.reviews=state.reviews||{};state.events=state.events||initial(id).events;if(state.result)result=analyze(state,id);
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const opts=(dict,value)=>Object.entries(dict).map(([k,v])=>'<option value="'+esc(k)+'"'+(k===value?' selected':'')+'>'+esc(v)+'</option>').join('');
 function save(invalidate=true){for(const n of state.nodes)n.capacityUnit=nodeUnit(n,id);state.updatedAt=Date.now();if(invalidate){result=null;delete state.result;state.challenge.result=null;renderChallenge();}if(options.onChange)options.onChange(clone(state));const el=container.querySelector('[data-aw-save]');if(el)el.textContent='草稿已更新';}
 function stop(){if(timer)win.clearInterval(timer);timer=null;}
 function render(){
  stop();container.className='architecture-workbench';
  container.innerHTML='<div class="aw-heading"><div><h3>自己畫架構，讓故障走一遍</h3><p>'+esc(spec(id).title)+' · 題面 '+rate(spec(id).rps)+' → '+rate(spec(id).rps*spec(id).peak)+' '+esc(spec(id).unit)+'</p></div><span data-aw-save role="status">草稿已保存</span></div>'+
   '<nav class="aw-tabs" aria-label="架構工作台"><button type="button" data-aw-tab="graph">架構</button><button type="button" data-aw-tab="contract">API 與資料</button><button type="button" data-aw-tab="run">故障演練</button><button type="button" data-aw-tab="challenge">需求變動</button></nav>'+
   '<section data-aw-pane="graph"><details class="aw-diagram-wrap" open><summary>目前資料流</summary><div class="aw-diagram"></div></details>'+
   '<div class="aw-node-list">'+state.nodes.map(n=>'<details class="aw-node"><summary>'+esc(n.label)+' <span>'+esc(n.id)+' · '+n.replicas+' 副本 / '+n.domains+' 故障域</span></summary><div class="aw-fields">'+
   '<label>名稱<input data-aw-node="'+esc(n.id)+'" data-field="label" value="'+esc(n.label)+'" maxlength="60"></label>'+
   '<label>種類<select data-aw-node="'+esc(n.id)+'" data-field="type">'+opts(types,n.type)+'</select></label>'+
   '<label>每副本 '+esc(nodeUnit(n,id))+'<input type="number" min="1" max="10000000" step="any" data-aw-node="'+esc(n.id)+'" data-field="capacity" value="'+n.capacity+'"></label>'+
   '<label>副本數<input type="number" min="1" max="2048" data-aw-node="'+esc(n.id)+'" data-field="replicas" value="'+n.replicas+'"></label>'+
   '<label>故障域數<input type="number" min="1" max="64" data-aw-node="'+esc(n.id)+'" data-field="domains" value="'+n.domains+'"></label>'+
   '<label>服務時間 ms<input type="number" min="0" max="10000" data-aw-node="'+esc(n.id)+'" data-field="latency" value="'+n.latency+'"></label></div><button type="button" data-aw-remove-node="'+esc(n.id)+'">移除 '+esc(n.label)+'</button></details>').join('')+'</div>'+
   '<form class="aw-add-node"><label>新節點名稱<input name="label" required maxlength="60" placeholder="例如：第二組檢索服務"></label><label>種類<select name="type">'+opts(types,'api')+'</select></label><button type="submit">新增節點</button></form>'+
   '<h4>連線</h4><ul class="aw-edge-list">'+state.edges.map((e,i)=>'<li><span>'+esc(e.from)+' → '+esc(e.to)+'</span><button type="button" data-aw-remove-edge="'+i+'" aria-label="移除連線 '+esc(e.from)+' 到 '+esc(e.to)+'">移除</button></li>').join('')+'</ul>'+
   '<form class="aw-add-edge"><label>從<select name="from">'+state.nodes.map(n=>'<option value="'+esc(n.id)+'">'+esc(n.label)+' ('+esc(n.id)+')</option>').join('')+'</select></label><label>到<select name="to">'+state.nodes.map(n=>'<option value="'+esc(n.id)+'">'+esc(n.label)+' ('+esc(n.id)+')</option>').join('')+'</select></label><button type="submit">加入連線</button></form><p data-aw-error role="alert"></p></section>'+
   '<section data-aw-pane="contract" hidden><div class="aw-contract-grid"><label>API 契約（JSON）<textarea rows="12" data-aw-contract="api" spellcheck="false">'+esc(state.contracts.api)+'</textarea></label><label>資料模型（JSON）<textarea rows="12" data-aw-contract="data" spellcheck="false">'+esc(state.contracts.data)+'</textarea></label></div>'+
   '<details><summary>契約格式</summary><p>API 契約須包含 method、path、effect（read 或 write）、requestFields 與 responses；有寫入副作用時還要加上 idempotencyKey。資料模型則包含 entity、primaryKey、fields、indexes 與 versionField。多租戶資料的主鍵與請求欄位都必須明確帶出租戶邊界；公開的短網址查詢則改用 code。</p><p>成功、拒絕、重試與查詢結果的語意都要寫進 responses。每台副本的容量請依照本情境的工作單位填寫，整條資料路徑也必須維持相同單位。</p></details>'+
   '<fieldset class="aw-policies"><legend>提交與復原</legend>'+Object.entries({durable:'佇列持久化，已接受工作可恢復',idempotent:'操作 ID 與業務效果原子去重',backpressure:'超過容量時明確拒絕',authorization:'讀取前檢查目前租戶與 ACL',quorum:'權威寫入須經多數副本同意才提交'}).map(([k,v])=>'<label><input type="checkbox" data-aw-policy="'+k+'"'+(state.policies[k]?' checked':'')+'>'+v+'</label>').join('')+'</fieldset>'+
   '<label>設計決策<textarea data-aw-decisions rows="6" placeholder="寫下容量依據、取捨、替代方案，以及你會怎麼實測驗證。">'+esc(state.decisions)+'</textarea></label>'+
   '<details><summary>設計審閱準則</summary><p>自動檢查會先驗證契約結構、拓樸連通性與故障演練結果。文字決策則請依以下四個面向自評，匯出後就能拿去請同事或審閱者一起挑戰假設。</p><ul class="aw-rubric">'+[
   ['capacity','容量依據：列出工作負載、量測方式，以及正常與故障後的容量算式。'],
   ['tradeoff','取捨：說清楚這個方案多花了哪些成本、換到什麼產品承諾。'],
   ['alternative','替代方案：找一個真正可行的替代方案來比較，並指出什麼條件下該改選它。'],
   ['verification','驗證：設計可重現的故障事件、列出觀察指標與明確的失敗門檻。']].map(([k,v])=>'<li><label><input type="checkbox" data-aw-review="'+k+'"'+(state.reviews[k]?' checked':'')+'>'+v+'</label></li>').join('')+'</ul></details></section>'+
   '<section data-aw-pane="run" hidden><p class="aw-workload-basis">'+esc(spec(id).basis)+'</p><div class="aw-fields"><label>平常流量 '+esc(spec(id).unit)+'<input type="number" min="1" max="10000000" step="any" data-aw-setting="rps" value="'+state.rps+'"></label><label>最多等待 '+quantity(id)+'<input type="number" min="0" max="100000000" data-aw-setting="queueLimit" value="'+state.queueLimit+'"></label></div>'+
   '<details><summary>演練怎麼計算</summary><p>系統每秒會依事件動態調整各副本的可用容量，再沿著你畫的有向圖分配流量。每份工作都必須經過所有必要服務，而節點的總容量會由所有進入路徑共同分享。佇列採用先進先出（FIFO）處理；一旦滿載，就會依照背壓設定選擇直接拒絕或遺失。沒有經過佇列的路徑，則直接使用當秒剩餘容量。如果是暫存佇列，工作會平均分散在各副本記憶體裡，當某個副本停機就會弄丟它手上的那一份；換成持久佇列才能確保已接受的工作可恢復。</p><p>每個節點代表一組同類副本，所有副本會平均分散在不同故障域。發生「區域失效」或「網路隔離」事件時，會直接少掉最大的一個單一故障域；「單一副本停止」只會減少一個副本；「消費者延遲」事件則會把 worker、檢索或模型節點的容量降為 '+Math.round((spec(id).lagFactor||.2)*100)+'%。「尖峰流量」事件會套用題面規定的 '+spec(id).peak+' 倍負載。「重送」事件會讓 10% 的操作重新送達，實際進佇列排隊並消耗處理容量；只有在操作具備寫入副作用卻沒做去重時，才會計入重複效果。圖上的容量預設值都可以直接替換成你的實測數據。</p></details>'+
   '<h4>事件序列 · 120 秒</h4><div class="aw-events">'+state.events.map((e,i)=>'<div class="aw-event"><label>第幾秒<input aria-label="事件 '+(i+1)+' 開始秒數" type="number" min="0" max="119" data-aw-event="'+i+'" data-field="time" value="'+e.time+'"></label><label>持續秒數<input type="number" min="1" max="120" data-aw-event="'+i+'" data-field="duration" value="'+e.duration+'"></label><label>事件<select data-aw-event="'+i+'" data-field="type">'+opts(faults,e.type)+'</select></label><label>影響節點<select data-aw-event="'+i+'" data-field="target"><option value="">依事件影響整體</option>'+state.nodes.map(n=>'<option value="'+esc(n.id)+'"'+(e.target===n.id?' selected':'')+'>'+esc(n.label)+'</option>').join('')+'</select></label><button type="button" data-aw-remove-event="'+i+'" aria-label="移除事件 '+(i+1)+'">移除</button></div>').join('')+'</div><button type="button" data-aw-add-event>新增事件</button>'+
   '<div class="aw-run-actions"><button type="button" class="button" data-aw-run>執行 120 秒演練</button><button type="button" data-aw-export>匯出架構與結果</button></div><div data-aw-results aria-live="polite"></div></section>'+

   '<section data-aw-pane="challenge" hidden><label class="aw-challenge-picker">需求變動<select data-aw-challenge-index>'+Array.from({length:challengeCount},(_,round)=>{const v=challengeFor(id,round);return '<option value="'+round+'"'+(round===state.challenge.round?' selected':'')+'>'+(round+1)+' / '+challengeCount+' · '+esc(v.title)+'</option>';}).join('')+'</select></label><p class="aw-challenge-brief">'+esc(challengeFor(id,state.challenge.round).brief)+'</p><div class="aw-run-actions"><button type="button" class="button" data-aw-challenge-run>測試新需求</button><button type="button" data-aw-challenge-export>匯出這輪評審</button></div><div data-aw-challenge-results aria-live="polite"></div><details class="aw-challenge-review"><summary>回答評審追問</summary><p>'+esc(challengeFor(id,state.challenge.round).question)+'</p><label>改動與取捨<textarea data-aw-challenge-answer="decision" rows="3" placeholder="比較兩個可行方案，說明選擇與放棄的條件。">'+esc(state.challenge.answers.decision||'')+'</textarea></label><label>實測、放量與回退<textarea data-aw-challenge-answer="evidence" rows="3" placeholder="寫出負載、指標、成功門檻、負責人與回退步驟。">'+esc(state.challenge.answers.evidence||'')+'</textarea></label></details></section>'+

   '<button type="button" data-aw-reset>重設架構</button><details class="aw-reference"><summary>參考架構</summary><p>先猜看看哪個節點會在故障時成為瓶頸，再把你的設計拿來跟這份具備容錯能力的參考架構比較。</p><button type="button" data-aw-reference>套用參考架構</button></details>';
  bind();show(tab);diagram();if(result)renderResult();renderChallenge();
 }

 function renderChallenge(){
  const host=container.querySelector('[data-aw-challenge-results]'),r=state.challenge.result;
  if(!host)return;
  if(!r){host.innerHTML='<p class="aw-challenge-pending">沿用目前架構與契約，用固定的流量和故障事件比較原題與新需求。</p>';return;}
  host.innerHTML='<div class="aw-verdict '+(r.changed.passed?'is-pass':'is-revise')+'"><strong>'+(r.changed.passed?'新需求數值通過':'新需求需要修改')+'</strong><span>'+(r.assisted?'曾看參考架構':'自行設計')+'</span></div><div class="aw-challenge-table"><table><caption>同一設計的兩次驗收</caption><thead><tr><th>指標</th><th>原題</th><th>新需求</th></tr></thead><tbody>'+[['completed','完成工作'],['offered','到達工作'],['rejected','明確拒絕'],['lost','遺失'],['oldest','最老等待（秒）'],['remaining','未完成']].map(([key,label])=>'<tr><th scope="row">'+label+'</th><td>'+rate(r.baseline[key])+'</td><td>'+rate(r.changed[key])+'</td></tr>').join('')+'</tbody></table></div>'+
   (r.firstFailure?'<p class="aw-counterexample">第 '+r.firstFailure.time+' 秒出現反例：'+esc(r.firstFailure.events.join('、')||'持續負載')+'。到達 '+rate(r.firstFailure.incoming)+'、容量 '+rate(r.firstFailure.capacity)+' '+esc(spec(id).unit)+'，積壓 '+rate(r.firstFailure.backlog)+' '+quantity(id)+'。</p>':'')+
   (r.changed.failures.length?'<ul class="aw-checks">'+r.changed.failures.map(f=>'<li class="is-revise"><strong>'+esc(f.label)+'</strong><p>'+esc(f.detail)+'</p><p>'+esc(f.fix)+'</p></li>').join('')+'</ul>':'<p>目前配置已通過這個變式；打開評審追問，說明為了這份餘裕付出的成本。</p>');
 }

 function show(next){tab=next;container.querySelectorAll('[data-aw-pane]').forEach(p=>p.hidden=p.dataset.awPane!==tab);container.querySelectorAll('[data-aw-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.awTab===tab)));}
 function diagram(){
  const host=container.querySelector('.aw-diagram');if(!host)return;
  const mobile=win.innerWidth<600,w=mobile?320:900,level=new Map(),queue=[],indegree=new Map(state.nodes.map(n=>[n.id,0]));
  for(const e of state.edges)if(indegree.has(e.to)&&indegree.has(e.from))indegree.set(e.to,indegree.get(e.to)+1);
  for(const n of state.nodes)if(!indegree.get(n.id)){level.set(n.id,0);queue.push(n.id);}
  while(queue.length){const from=queue.shift();for(const e of state.edges)if(e.from===from&&indegree.has(e.to)){level.set(e.to,Math.max(level.get(e.to)||0,level.get(from)+1));indegree.set(e.to,indegree.get(e.to)-1);if(indegree.get(e.to)===0)queue.push(e.to);}}
  for(const seed of state.nodes)if(!level.has(seed.id)){level.set(seed.id,Math.max(0,...level.values())+1);queue.push(seed.id);while(queue.length){const from=queue.shift();for(const e of state.edges)if(e.from===from&&!level.has(e.to)){level.set(e.to,level.get(from)+1);queue.push(e.to);}}}
  const grouped=new Map();for(const n of state.nodes){const key=level.get(n.id);if(!grouped.has(key))grouped.set(key,[]);grouped.get(key).push(n);}
  const p=new Map();let row=0;
  for(const key of Array.from(grouped.keys()).sort((a,b)=>a-b)){const group=grouped.get(key),cols=mobile?1:3;for(let offset=0;offset<group.length;offset+=cols){const members=group.slice(offset,offset+cols);members.forEach((n,i)=>p.set(n.id,{x:(i+1)*w/(members.length+1),y:row*110+55}));row++;}}
  const h=row*110+20;
  host.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+w+' '+h+'" role="img" aria-label="目前架構資料流"><defs><marker id="aw-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0 L8 4 L0 8Z" fill="currentColor"/></marker></defs>'+
   state.edges.map((e,edgeIndex)=>{const a=p.get(e.from),b=p.get(e.to);if(!a||!b)return'';let d;
    if(b.y>a.y&&b.y-a.y<=110){const mid=(a.y+b.y)/2;d='M '+a.x+' '+(a.y+25)+' C '+a.x+' '+mid+' '+b.x+' '+mid+' '+b.x+' '+(b.y-25);}
    else if(b.y===a.y){const below=a.y+43;d='M '+a.x+' '+(a.y+25)+' V '+below+' H '+b.x+' V '+(b.y+25);}
    else{const outside=w-12-(edgeIndex%3)*12;d='M '+a.x+' '+(a.y+25)+' V '+(a.y+43)+' H '+outside+' V '+(b.y-43)+' H '+b.x+' V '+(b.y-25);}
    return'<path d="'+d+'" fill="none" stroke="currentColor" stroke-width="2" marker-end="url(#aw-arrow)"/>';}).join('')+
   state.nodes.map(n=>{const a=p.get(n.id);return'<g><rect x="'+(a.x-110)+'" y="'+(a.y-25)+'" width="220" height="50" rx="7"/><text x="'+a.x+'" y="'+(a.y-2)+'" text-anchor="middle">'+esc(n.label.slice(0,16))+'</text><text class="aw-svg-detail" x="'+a.x+'" y="'+(a.y+16)+'" text-anchor="middle">'+esc(n.type)+' · '+n.replicas+' × '+rate(n.capacity)+' '+esc(nodeUnit(n,id))+'</text></g>';}).join('')+'</svg>';
 }
 function renderResult(){
  const host=container.querySelector('[data-aw-results]');if(!host)return;
  if(!result)return; if(!result.valid){host.innerHTML='<p role="alert">'+esc(result.error)+'</p>';return;}
  host.innerHTML='<div class="aw-verdict '+(result.passed?'is-pass':'')+'"><strong>'+(result.passed?'通過演練 · 架構與負載':'找到了可以修正的地方')+'</strong><span>'+result.checks.filter(c=>c.pass).length+' / '+result.checks.length+' 條件</span></div>'+
   '<div class="aw-playback"><button type="button" data-aw-prev aria-label="上一秒">上一秒</button><button type="button" data-aw-play>播放</button><button type="button" data-aw-next aria-label="下一秒">下一秒</button><label>時間<input type="range" min="0" max="119" value="'+frame+'" data-aw-time></label></div><div class="aw-frame"></div>'+
   '<ul class="aw-checks">'+result.checks.map(c=>'<li class="'+(c.pass?'is-pass':'is-revise')+'"><strong>'+ (c.pass?'✓ ':'需修改 · ')+esc(c.label)+'</strong><p>'+esc(c.detail)+'</p>'+(c.pass?'':'<p>'+esc(c.fix)+'</p>')+'</li>').join('')+'</ul><a href="#'+result.lesson+'">回到這個設計的原理</a>';
  host.querySelector('[data-aw-prev]').onclick=()=>{stop();frame=Math.max(0,frame-1);renderFrame();};
  host.querySelector('[data-aw-next]').onclick=()=>{stop();frame=Math.min(119,frame+1);renderFrame();};
  host.querySelector('[data-aw-time]').oninput=e=>{stop();frame=Number(e.target.value);renderFrame();};
  host.querySelector('[data-aw-play]').onclick=()=>{if(timer){stop();renderFrame();}else{if(frame===119)frame=0;timer=win.setInterval(()=>{frame=Math.min(119,frame+1);if(frame===119)stop();renderFrame();},250);renderFrame();}};
  renderFrame();
 }
 function renderFrame(){
  if(!result||!result.valid)return;const f=result.run.frames[frame],host=container.querySelector('.aw-frame');if(!host)return;
  const unit=spec(id).unit,countUnit=quantity(id),values=[['第幾秒',f.time],['事件',f.events.join('、')||'正常'],['進入 '+unit,rate(f.incoming)],['重送 '+unit,rate(f.retry)],['接納容量 '+unit,rate(f.admissionCapacity)],['新接受 '+unit,rate(f.accepted)],['實際處理 '+unit,rate(f.processed)],['容量 '+unit,rate(f.capacity)],['完成 '+unit,rate(f.completed)],['排隊 '+countUnit,rate(f.backlog)],['最老等待 / 秒',f.oldest],['累積遺失 '+countUnit,rate(f.lost)],['累積重複 '+countUnit,rate(f.duplicates)]];

  host.innerHTML='<dl>'+values.map(([k,v])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd></div>').join('')+'</dl>';
  container.querySelector('[data-aw-time]').value=frame;container.querySelector('[data-aw-play]').textContent=timer?'暫停':'播放';
 }
 function invalidated(){stop();save();const host=container.querySelector('[data-aw-results]');if(host)host.innerHTML='<p role="status">設計已更新，請重新執行演練查看最新結果。</p>';}
 function bind(){
  container.querySelector('[data-aw-challenge-index]').onchange=e=>{state.challenge={round:Number(e.target.value),answers:{}};save(false);render();};
  container.querySelectorAll('[data-aw-challenge-answer]').forEach(el=>el.oninput=()=>{state.challenge.answers[el.dataset.awChallengeAnswer]=el.value;if(state.challenge.result){state.challenge.result.answers=clone(state.challenge.answers);for(const item of state.challengeHistory||[])if(item.variant.round===state.challenge.round)item.answers=clone(state.challenge.answers);}save(false);});
  container.querySelector('[data-aw-challenge-run]').onclick=()=>{
   const evaluation=assessChallenge(state,id,state.challenge.round),host=container.querySelector('[data-aw-challenge-results]');
   if(!evaluation.valid){state.challenge.result=null;save(false);host.innerHTML='<p role="alert">'+esc(evaluation.error)+'</p>';return;}
   const record={variant:evaluation.variant,at:Date.now(),assisted:!!state.assisted,baseline:evaluation.baseline,changed:evaluation.changed,firstFailure:evaluation.firstFailure,newFailures:evaluation.newFailures,design:architectureCopy(state),answers:clone(state.challenge.answers)};
   state.challenge.result=record;state.challengeHistory=(state.challengeHistory||[]).filter(x=>x.variant.round!==record.variant.round);state.challengeHistory.push(record);save(false);renderChallenge();if(options.onAttempt)options.onAttempt(evaluation,state);
  };
  container.querySelector('[data-aw-challenge-export]').onclick=()=>{const blob=new win.Blob([exportChallenge(state,id)],{type:'text/markdown;charset=utf-8'}),url=win.URL.createObjectURL(blob),a=doc.createElement('a');a.href=url;a.download='architecture-review-'+id+'-'+(state.challenge.round+1)+'.md';a.click();win.setTimeout(()=>win.URL.revokeObjectURL(url),1000);};

  container.querySelectorAll('[data-aw-tab]').forEach(b=>b.onclick=()=>show(b.dataset.awTab));
  container.querySelectorAll('[data-aw-node]').forEach(el=>el.addEventListener('change',()=>{const n=state.nodes.find(n=>n.id===el.dataset.awNode),key=el.dataset.field;n[key]=['label','type'].includes(key)?el.value:Number(el.value);invalidated();diagram();}));
  container.querySelectorAll('[data-aw-remove-node]').forEach(b=>b.onclick=()=>{state.nodes=state.nodes.filter(n=>n.id!==b.dataset.awRemoveNode);state.edges=state.edges.filter(e=>e.from!==b.dataset.awRemoveNode&&e.to!==b.dataset.awRemoveNode);state.events.forEach(e=>{if(e.target===b.dataset.awRemoveNode)e.target='';});save();render();});
  container.querySelector('.aw-add-node').onsubmit=e=>{e.preventDefault();if(state.nodes.length>=24){container.querySelector('[data-aw-error]').textContent='最多 24 個節點。';return;}const form=e.currentTarget,type=form.elements.type.value,label=form.elements.label.value.trim();if(!label)return;let serial=1;while(state.nodes.some(n=>n.id===type+'-'+serial))serial++;const n=node(type+'-'+serial,type);n.label=label;state.nodes.push(n);save();render();};
  container.querySelector('.aw-add-edge').onsubmit=e=>{e.preventDefault();const f=e.currentTarget,from=f.elements.from.value,to=f.elements.to.value;if(from===to||state.edges.some(x=>x.from===from&&x.to===to)){container.querySelector('[data-aw-error]').textContent='請選擇不同節點，並避免重複連線。';return;}state.edges.push({from,to});save();render();};
  container.querySelectorAll('[data-aw-remove-edge]').forEach(b=>b.onclick=()=>{state.edges.splice(Number(b.dataset.awRemoveEdge),1);save();render();});
  container.querySelectorAll('[data-aw-contract]').forEach(el=>el.oninput=()=>{state.contracts[el.dataset.awContract]=el.value;invalidated();});
  container.querySelectorAll('[data-aw-policy]').forEach(el=>el.onchange=()=>{state.policies[el.dataset.awPolicy]=el.checked;invalidated();});
  container.querySelector('[data-aw-decisions]').oninput=e=>{state.decisions=e.target.value;save(false);};
  container.querySelectorAll('[data-aw-review]').forEach(el=>el.onchange=()=>{state.reviews[el.dataset.awReview]=el.checked;save(false);});
  container.querySelectorAll('[data-aw-setting]').forEach(el=>el.oninput=()=>{state[el.dataset.awSetting]=Number(el.value);invalidated();});
  container.querySelectorAll('[data-aw-event]').forEach(el=>el.onchange=()=>{const event=state.events[Number(el.dataset.awEvent)],key=el.dataset.field;event[key]=['time','duration'].includes(key)?Number(el.value):el.value;invalidated();});
  container.querySelectorAll('[data-aw-remove-event]').forEach(b=>b.onclick=()=>{state.events.splice(Number(b.dataset.awRemoveEvent),1);save();render();});
  container.querySelector('[data-aw-add-event]').onclick=()=>{if(state.events.length>=20)return;state.events.push({time:10,duration:10,type:'peak',target:''});save();render();};
  container.querySelector('[data-aw-run]').onclick=()=>{stop();result=analyze(state,id);frame=0;state.result=result.valid?{passed:result.passed,score:result.score,checks:result.checks,summary:{completed:result.run.completed,offered:result.run.offered,lost:result.run.lost,duplicates:result.run.duplicates},at:Date.now()}:null;save(false);renderResult();if(options.onAttempt)options.onAttempt(result,state);};
  container.querySelector('[data-aw-reset]').onclick=()=>{const assisted=state.assisted&&state.assistedOn===day();const history=state.challengeHistory||[];state=initial(id);state.challenge={round:0,answers:{}};state.challengeHistory=history;state.assisted=assisted;state.assistedOn=assisted?day():null;result=null;save();render();};
  container.querySelector('[data-aw-reference]').onclick=()=>{const history=state.challengeHistory||[];state=initial(id,true);state.challenge={round:0,answers:{}};state.challengeHistory=history;result=null;save();render();};
  container.querySelector('[data-aw-export]').onclick=()=>{const report={scenario:id,workload:{rateUnit:spec(id).unit,quantityUnit:quantity(id),normal:spec(id).rps,peak:spec(id).rps*spec(id).peak,current:state.rps,basis:spec(id).basis},architecture:state,evaluation:analyze(state,id)},blob=new win.Blob([JSON.stringify(report,null,2)],{type:'application/json'}),url=win.URL.createObjectURL(blob),a=doc.createElement('a');a.href=url;a.download='architecture-'+id+'.json';a.click();win.setTimeout(()=>win.URL.revokeObjectURL(url),1000);};
 }
 render();win.addEventListener('resize',diagram);
 return{snapshot:()=>clone(state),destroy(){stop();win.removeEventListener('resize',diagram);}};
}
return{types,faults,specs,initial,validate,reachable,capacityAt,throughput,simulate,analyze,mount,challengeCount,challengeFor,assessChallenge,challengeProgress,exportChallenge};
});
