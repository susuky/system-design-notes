/* Exact, offline teaching examples for the AI systems chapters. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AdvancedVisuals = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fmt = (value, digits = 1) => Number(value.toFixed(digits)).toLocaleString('en-US');
  const percent = value => fmt(value * 100) + '%';
  const number = (key, label, value, min, max, step = 1) => ({key, label, value, min, max, step, type:'number'});
  const select = (key, label, value, options) => ({key, label, value, options, type:'select'});
  const metric = (label, value) => ({label, value});

  function visibleFeatures(replayedAt = 4, rule = 'available') {
    const events = [{id:'A', event:-3, available:-2}, {id:'B', event:-1, available:3}, {id:'C', event:1, available:1}];
    const records = events.map(event => ({...event, present:event.available <= replayedAt,
      used:event.available <= replayedAt && event.event > -5 && event.event <= 0 && (rule === 'event' || event.available <= 0)}));
    return {records, count:records.filter(event => event.used).length, replayedAt, rule};
  }
  function parallelism(mode = 'hybrid') {
    const sizes = {dp:[1,1,8], tp:[8,1,1], pp:[1,8,1], hybrid:[2,2,2]}[mode];
    if (!sizes) throw new Error('請選擇 DP、TP、PP 或混合配置。');
    const [tp, pp, dp] = sizes, ranks = [];
    for (let d = 0; d < dp; d++) for (let p = 0; p < pp; p++) for (let t = 0; t < tp; t++) {
      ranks.push({rank:ranks.length, d, p, t, layers:[p*8/pp+1, (p+1)*8/pp]});
    }
    return {mode, tp, pp, dp, ranks, perReplica:tp*pp, perRankWeights:80/(tp*pp)};
  }
  function pipeline(microbatches = 4, stages = 4) {
    const slots = microbatches + stages - 1;
    return {microbatches, stages, slots, utilization:microbatches/slots,
      cells:Array.from({length:stages}, (_,stage) => Array.from({length:slots}, (_,slot) => {
        const batch = slot-stage;
        return batch >= 0 && batch < microbatches ? batch+1 : null;
      }))};
  }
  function tokenTimeline(queue = 100, tokens = 6, tpot = 30) {
    const tokenize = 20, prefill = 480, ttft = queue+tokenize+prefill;
    return {queue, tokenize, prefill, tokens, tpot:tokens > 1 ? tpot : null,
      ttft, end:ttft+(tokens-1)*tpot, emissions:Array.from({length:tokens}, (_,i) => ttft+i*tpot)};
  }
  const firstPages = () => ({a:6,b:5,activeA:true,activeB:true});
  function pageSnapshot(state = firstPages()) {
    const a = state.activeA ? [2,5,3].slice(0,Math.ceil(state.a/4)) : [];
    const b = state.activeB ? [2,0].slice(0,Math.ceil(state.b/4)) : [];
    const refs = Array.from({length:6},(_,physical) => a.filter(x=>x===physical).length+b.filter(x=>x===physical).length);
    const blocks = refs.filter(Boolean).length;
    const uniqueTokens = (state.activeA?state.a:0)+(state.activeB?state.b:0)-(state.activeA&&state.activeB?4:0);
    return {...state, aMap:a, bMap:b, refs, blocks, unused:blocks*4-uniqueTokens};
  }
  function pageAction(state, action) {
    const next = {...state}, before = pageSnapshot(state);
    if (action === 'append' && next.activeA) next.a = Math.min(12,next.a+1);
    if (action === 'cancel-a') next.activeA = false;
    if (action === 'cancel-b') next.activeB = false;
    const result = pageSnapshot(next);
    return {...result, freed:before.blocks-result.blocks, state:next};
  }
  function retrieval(budget = 1600, revoked = 'yes') {
    const candidates = [
      {id:'B',tokens:500,score:0.99,document:'B',evidence:false,allowed:revoked!=='yes'},
      {id:'A',tokens:600,score:0.96,document:'A',evidence:true,allowed:true},
      {id:'A′',tokens:600,score:0.94,document:'A',evidence:true,allowed:true},
      {id:'D',tokens:900,score:0.90,document:'D',evidence:true,allowed:true},
      {id:'E',tokens:700,score:0.85,document:'E',evidence:false,allowed:true}
    ];
    let remaining = budget;
    const seen = new Set();
    const rows = candidates.map(row => {
      let reason = '送入模型';
      if (!row.allowed) reason = '權限已撤銷';
      else if (seen.has(row.document)) reason = '與 A 重複';
      else if (row.tokens+40 > remaining) reason = '超出剩餘預算';
      const used = reason === '送入模型';
      if (used) {seen.add(row.document); remaining -= row.tokens+40;}
      return {...row,used,reason,remaining};
    });
    return {rows,budget,revoked,remaining,selected:rows.filter(row=>row.used),evidence:rows.filter(row=>row.used&&row.evidence).length};
  }
  function refund(action = 'query') {
    const choices = {
      query:{refunds:1,status:'Succeeded',reply:'查到 op-42 原先的退款結果，確認已成功，任務直接結束。'},
      same:{refunds:1,status:'Succeeded',reply:'支付服務認出是同一組 op-42 與相同參數，直接回傳先前的退款結果。'},
      new:{refunds:2,status:'重複退款',reply:'op-43 會被當成另一筆全新的退款意圖，支付服務因此多退了一次款。'},
      cancel:{refunds:1,status:'已提交',reply:'款項已經發出去了。這時應該停下後續動作、向使用者回報退款已完成；如果這筆款不該退，得另外走補償流程追回。'}
    };
    if (!choices[action]) throw new Error('請選擇恢復動作。');
    return {action,...choices[action]};
  }
  function paired(slice = 'all') {
    const [both,loss,gain,neither] = slice === 'risk' ? [70,20,5,5] : [740,60,110,90];
    const n = both+loss+gain+neither;
    return {slice,both,loss,gain,neither,n,baseline:(both+loss)/n,candidate:(both+gain)/n,delta:100*(gain-loss)/n};
  }
  function fanout(shards = 100, timely = 99) {
    return {shards,timely,all:(timely/100)**shards,late:1-(timely/100)**shards};
  }
  function servicePath(scenario = 'normal') {
    const demand = 1e6*10/86400*5, replicas = scenario==='gpu' ? 29 : 42;
    const admitted = Math.min(demand,replicas*6000*.7/300);
    const cases = {
      normal:{focus:'serve',label:'正常請求',decision:'先驗證目前權限再讀取參考資料，接著送到固定版本的模型推論。',check:'用同一個 request ID 把引用來源、模型版本與完整回覆串起來追蹤。'},
      gpu:{focus:'serve',label:'失去 30% GPU',decision:'存活的 29 個 replicas 一樣得留 30% 容量緩衝；大約 406 RPS 能繼續進原本的模型池，剩下的 173 RPS 則延後處理或導向備援路由。',check:'盯緊被接受、延後與拒收的請求比例，並確認 TTFT 沒有飄移。'},
      acl:{focus:'retrieve',label:'索引尚未同步撤權',decision:'抓取原文時直接攔下權限已撤銷的文件，改從其他有權限的段落回答；要是證據不夠，就直接回覆缺少資料。',check:'確認最後送進模型的 context 裡沒有任何已撤權文件。'},
      tool:{focus:'tool',label:'退款回應遺失',decision:'拿原本的 op-42 去查支付狀態，查到後補寫回 task state，再把既有退款結果回給使用者。',check:'外部實際退款筆數維持 1 筆，任務也能順利恢復成 Succeeded。'}
    };
    return {scenario,demand,replicas,admitted,...cases[scenario]};
  }

  function svgFrame(key,width,height,title,description,body) {
    const id = 'av-'+key+'-'+Math.round(width);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="${id}-title ${id}-desc"><title id="${id}-title">${esc(title)}</title><desc id="${id}-desc">${esc(description)}</desc>${body}</svg>`;
  }
  const text = (x,y,value,cls='',anchor='start') => `<text x="${x}" y="${y}" class="av-svg-text ${cls}" text-anchor="${anchor}">${esc(value)}</text>`;
  const line = (x1,y1,x2,y2,cls='') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="av-svg-line ${cls}"/>`;
  const box = (x,y,w,h,cls='') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" class="av-svg-box ${cls}"/>`;
  const dot = (x,y,cls='') => `<circle cx="${x}" cy="${y}" r="5" class="av-svg-dot ${cls}"/>`;
  function arrow(x1,y1,x2,y2,cls='') {
    const horizontal=Math.abs(x2-x1)>Math.abs(y2-y1), sign=horizontal?Math.sign(x2-x1):Math.sign(y2-y1);
    const head=horizontal?`${x2-sign*6},${y2-4} ${x2},${y2} ${x2-sign*6},${y2+4}`:`${x2-4},${y2-sign*6} ${x2},${y2} ${x2+4},${y2-sign*6}`;
    return line(x1,y1,x2,y2,cls)+`<polyline points="${head}" class="av-svg-line ${cls}"/>`;
  }
  function featureDiagram(r,w) {
    const left=42,right=w-24, x=t=>left+(t+4)/8*(right-left), y0=66;
    let body=text(8,20,'同一次預測：10:00','av-svg-strong');
    [-4,0,4].forEach(t=>body+=text(x(t),43,t===0?'10:00':t<0?'09:56':'10:04','av-svg-small',t===-4?'start':t===4?'end':'middle'));
    body+=line(x(0),52,x(0),228,'av-svg-dashed');
    r.records.forEach((event,i)=>{const y=y0+i*62;
      body+=text(8,y+5,event.id,'av-svg-strong')+line(x(event.event),y,x(event.available),y,event.used?'av-svg-active':'av-svg-compare')+dot(x(event.event),y)+box(x(event.available)-5,y-5,10,10,event.used?'av-svg-active':'av-svg-compare');
      body+=text(left,y+25,`${event.id}：${event.event<=0?'預測前發生':'預測後發生'}；${event.available<=0?'當時已到達':'之後才到達'}`,'av-svg-small');
    });
    body+=text(8,266,'圓點：發生時間　方塊：可讀時間','av-svg-small');
    return svgFrame('feature-time',w,286,'發生時間與可讀時間',r.records.map(e=>`${e.id} ${e.used?'納入':'排除'}`).join('，'),body);
  }
  function parallelDiagram(r,w) {
    const cols=w<480?2:4,gap=12,cw=(w-gap*(cols-1))/cols,cellH=94;
    let body=text(0,20,`8 GPU = TP ${r.tp} × PP ${r.pp} × DP ${r.dp}`,'av-svg-strong');
    r.ranks.forEach((rank,i)=>{const x=(i%cols)*(cw+gap),y=42+Math.floor(i/cols)*(cellH+12);
      body+=box(x,y,cw,cellH,rank.d%2?'av-svg-compare':'av-svg-active');
      body+=text(x+12,y+23,`GPU ${rank.rank}`,'av-svg-strong')+text(x+12,y+46,`資料 ${rank.d+1} · S${rank.p+1}`,'av-svg-small')+text(x+12,y+68,`L${rank.layers[0]}–${rank.layers[1]} · T${rank.t+1}/${r.tp}`,'av-svg-small');
    });
    const bottom=42+Math.ceil(8/cols)*(cellH+12);
    body+=text(0,bottom+10,`每組 ${r.perReplica} GPU · ${r.dp} 組完整模型`,'av-svg-small');
    return svgFrame('parallelism',w,bottom+32,'TP、PP、DP 怎麼分配這八張 GPU',`模型共八層，每組模型切出 ${r.tp} 份張量切片與 ${r.pp} 個階段，共 ${r.dp} 組各自處理不同批次資料。`,body);
  }
  function pipelineDiagram(r,w) {
    const narrow=w<480,left=narrow?32:58,top=56,cw=(w-left-4)/r.slots,ch=34;
    let body=text(0,20,'一次 forward：每格同樣長','av-svg-strong');
    for(let s=0;s<r.slots;s++) if(!narrow||s%2===0||s===r.slots-1)body+=text(left+(s+.5)*cw,42,s+1,'av-svg-small','middle');
    r.cells.forEach((row,i)=>{body+=text(left-8,top+i*(ch+8)+22,`S${i+1}`,'av-svg-small','end');
      row.forEach((batch,j)=>{body+=box(left+j*cw,top+i*(ch+8),cw-3,ch,batch?'av-svg-active':'av-svg-empty');if(batch)body+=text(left+(j+.5)*cw-1,top+i*(ch+8)+22,cw>=24?`m${batch}`:batch,'av-svg-small','middle');});});
    body+=text(0,top+r.stages*(ch+8)+18,'實格＝microbatch；虛線空格＝等待','av-svg-small');
    return svgFrame('pipeline',w,top+r.stages*(ch+8)+38,'Microbatch 如何跑過四個 pipeline stages',`${r.microbatches} 個 microbatches 經過 ${r.stages} 個等速 stage，總共 ${r.slots} 個時間格，GPU 利用率為 ${percent(r.utilization)}。`,body);
  }
  function tokenDiagram(r,w) {
    const left=14,right=w-14, span=right-left, x=t=>left+t/Math.max(r.end,1)*span;
    let body=text(0,20,'請求送出 → 最後一個輸出 token','av-svg-strong');
    const phases=[['排隊',0,r.queue],['Tokenize',r.queue,r.queue+r.tokenize],['Prefill',r.queue+r.tokenize,r.ttft],['Decode',r.ttft,r.end]];
    phases.forEach((phase,i)=>{const y=54+i*51;body+=text(0,y,phase[0]+' · '+(phase[2]-phase[1])+' ms','av-svg-small');body+=line(left,y+18,right,y+18,'av-svg-grid');if(phase[2]>phase[1])body+=box(x(phase[1]),y+8,Math.max(2,x(phase[2])-x(phase[1])),20,i===3?'av-svg-compare':'av-svg-active');});
    const ty=281;body+=line(left,ty,right,ty);
    r.emissions.forEach((time,i)=>{body+=dot(x(time),ty,'av-svg-compare');if(i===0||i===r.tokens-1)body+=text(x(time),ty+(i===0?-15:25),`${i===0?'首':'末'} token ${time} ms`,'av-svg-small',i===0?'end':'end');});
    body+=text(left,ty+25,'0 ms','av-svg-small');
    return svgFrame('tokens',w,329,'Prefill 到 Decode 的時間軸',`第一個 token 在 ${r.ttft} 毫秒送出，總共 ${r.tokens} 個輸出 token 於 ${r.end} 毫秒全部完成。`,body);
  }
  function pagesDiagram(r,w) {
    const small=w<480,cols=small?3:6,gap=8,bw=(w-gap*(cols-1))/cols;
    let body=text(0,20,'Logical block → Physical block','av-svg-strong');
    const mappings=[['請求 A',r.aMap,r.a],['請求 B',r.bMap,r.b]];
    mappings.forEach(([name,map,tokens],i)=>{const y=52+i*80;
      body+=text(0,y,`${name} · ${map.length?tokens+' tokens':'已取消'}`,'av-svg-small');
      if(!map.length)body+=text(0,y+28,'沒有持有 block','av-svg-muted');
      map.forEach((physical,j)=>{const cw=Math.min(110,(w-16)/3),x=j*(cw+6);body+=box(x,y+10,cw,35,physical===2?'av-svg-compare':'av-svg-active')+text(x+cw/2,y+33,`L${j} → P${physical}`,'av-svg-small','middle');});
    });
    body+=text(0,219,'GPU 記憶體池（每個 block 4 tokens）','av-svg-small');
    r.refs.forEach((refs,i)=>{const x=(i%cols)*(bw+gap),y=239+Math.floor(i/cols)*77;
      body+=box(x,y,bw,65,refs?(i===2?'av-svg-compare':'av-svg-active'):'av-svg-empty')+text(x+bw/2,y+23,`P${i}`,'av-svg-strong','middle')+text(x+bw/2,y+46,refs?`引用 ${refs}`:'可用','av-svg-small','middle');
    });
    return svgFrame('pages',w,239+Math.ceil(6/cols)*77,'分頁式 KV 的邏輯與實體對照',`A 對應 ${r.aMap.join(',')}，B 對應 ${r.bMap.join(',')}，共${r.blocks}個實體block；P2 目前有 ${r.refs[2]} 個引用。`,body);
  }
  function retrievalDiagram(r,w) {
    const small=w<480,rowH=small?80:64;
    let body=text(0,20,'照排名掃描：授權 → 去重 → 預算','av-svg-strong');
    r.rows.forEach((row,i)=>{const y=40+i*rowH;
      body+=box(0,y,w,rowH-8,row.used?'av-svg-active':'av-svg-empty');
      body+=text(12,y+24,`${i+1}. ${row.id} · ${row.tokens}+40 tokens`,'av-svg-strong');
      if(small)body+=text(12,y+49,row.reason,'av-svg-small');
      else body+=text(w-12,y+24,row.reason,'av-svg-small','end');
      if(!small)body+=text(12,y+46,'剩餘 '+row.remaining+' tokens','av-svg-small');
    });
    return svgFrame('retrieval',w,40+5*rowH,'同時通過授權與預算檢查的證據才會送進 context',`總預算 ${r.budget} tokens，最終選入 ${r.selected.map(row=>row.id).join('、')||'無'}，還剩 ${r.remaining} tokens。`,body);
  }
  function refundDiagram(r,w) {
    const bw=w,steps=[['持久任務狀態','op-42 · Running'],['支付服務已提交','退款 1 筆；回應遺失'],['恢復動作',({query:'查詢 op-42',same:'重送 op-42',new:'改送 op-43',cancel:'取消任務'})[r.action]],['對外結果',`${r.status} · 退款 ${r.refunds} 筆`]];
    let body='';steps.forEach(([title,detail],i)=>{const y=i*91;body+=box(0,y,bw,68,i===3&&r.refunds>1?'av-svg-warning':i===2?'av-svg-compare':'av-svg-active')+text(14,y+25,title,'av-svg-strong')+text(14,y+49,detail,'av-svg-small');if(i<3)body+=arrow(w/2,y+70,w/2,y+87);});
    return svgFrame('refund',w,354,'退款送出卻沒收到回應時的恢復路徑',r.reply,body);
  }
  function pairedDiagram(r,w) {
    const left=w<480?54:100,top=59,cw=(w-left-12)/2,ch=95;
    let body=text(0,20,`同一批 ${r.n} 題，每題保留兩版結果`,'av-svg-strong')+text(left+cw/2,44,'新版對','av-svg-small','middle')+text(left+1.5*cw,44,'新版錯','av-svg-small','middle');
    body+=text(left-8,top+50,'舊版對','av-svg-small','end')+text(left-8,top+ch+58,'舊版錯','av-svg-small','end');
    [[r.both,'都答對',''],[r.loss,'退步','av-svg-warning'],[r.gain,'改善','av-svg-active'],[r.neither,'都答錯','']].forEach(([count,label,cls],i)=>{const x=left+(i%2)*cw,y=top+Math.floor(i/2)*(ch+8);body+=box(x,y,cw-8,ch,cls)+text(x+(cw-8)/2,y+41,count,'av-svg-number','middle')+text(x+(cw-8)/2,y+68,label,'av-svg-small','middle');});
    body+=text(left,top+2*(ch+8)+21,`淨改善 = ${r.gain} − ${r.loss} = ${r.gain-r.loss} 題`,'av-svg-small');
    return svgFrame('paired',w,top+2*(ch+8)+45,'同一批題目配對評估的四格對照',`總計改善 ${r.gain} 題、退步 ${r.loss} 題，整體成功率差 ${fmt(r.delta)} 個百分點。`,body);
  }
  function fanoutDiagram(r,w) {
    const left=44,right=w-16,top=36,bottom=229,x=n=>left+(n-1)/99*(right-left),y=p=>bottom-p*(bottom-top);
    let body=text(0,18,'等齊所有 shards 的準時機率','av-svg-strong');
    [0,.5,1].forEach(p=>body+=line(left,y(p),right,y(p),'av-svg-grid')+text(left-7,y(p)+4,percent(p),'av-svg-small','end'));
    [1,50,100].forEach(n=>body+=text(x(n),bottom+23,n,'av-svg-small',n===1?'start':n===100?'end':'middle'));
    body+=`<path d="${Array.from({length:100},(_,i)=>(i?'L':'M')+x(i+1)+','+y((r.timely/100)**(i+1))).join(' ')}" class="av-svg-curve"/>`;
    body+=line(x(r.shards),y(r.all),x(r.shards),bottom,'av-svg-dashed')+dot(x(r.shards),y(r.all));
    body+=text(right,top+18,`${r.shards} shards：${percent(r.all)}`,'av-svg-small','end')+text((left+right)/2,bottom+48,'同時等候的 shards','av-svg-small','middle');
    return svgFrame('fanout',w,290,'Fan-out 如何放大尾端延遲',`每個 shard 準時機率為 ${r.timely}%，彼此獨立時，等齊 ${r.shards} 個 shards 的準時機率只剩 ${percent(r.all)}。`,body);
  }
  function architectureDiagram(r,w) {
    const small=w<520, gap=16,bw=small?w:(w-2*gap)/3;
    const positions=small?{gateway:[0,0],retrieve:[0,94],serve:[0,188],reply:[0,282],control:[0,400],tool:[0,494]}:
      {gateway:[0,116],retrieve:[bw+gap,116],serve:[2*(bw+gap),116],reply:[2*(bw+gap),244],control:[bw+gap,0],tool:[bw+gap,244]};
    const nodes={gateway:['Gateway / Auth','租戶、配額、deadline'],retrieve:['RAG / ACL',r.scenario==='acl'?'排除撤權文件':'取得授權證據'],serve:['Router / GPU',`${r.replicas} replicas · 固定版本`],reply:['串流回覆','request ID / 引用'],control:['Registry / Eval','版本晉升與回滾'],tool:['Task state / Executor',r.scenario==='tool'?'查詢 op-42':'已授權工具與提交結果']};
    let body='';
    const edges=small?[['gateway','retrieve'],['retrieve','serve'],['serve','reply']]:[['gateway','retrieve'],['retrieve','serve'],['serve','reply']];
    edges.forEach(([a,b])=>{const [ax,ay]=positions[a],[bx,by]=positions[b];body+=small||ax===bx?arrow(ax+bw/2,ay+68,bx+bw/2,by-5):arrow(ax+bw+2,ay+34,bx-5,by+34);});
    if(!small){body+=arrow(positions.control[0]+bw/2,68,positions.serve[0]+bw/2,111,'av-svg-dashed')+arrow(positions.serve[0]+bw/2,186,positions.tool[0]+bw/2,239,'av-svg-compare')+arrow(positions.tool[0]+bw+2,278,positions.reply[0]-5,278,'av-svg-compare');}
    Object.entries(nodes).forEach(([key,[title,detail]])=>{const [x,y]=positions[key];body+=box(x,y,bw,68,key===r.focus?'av-svg-active':key==='control'?'av-svg-empty':'')+text(x+10,y+25,title,'av-svg-strong')+text(x+10,y+49,detail,'av-svg-small');});
    if(small)body+=text(0,382,'Registry → GPU；Router → 工具 → 回覆','av-svg-small');
    return svgFrame('architecture',w,small?575:330,'企業助理的請求、控制與工具路徑',r.label+'。'+r.decision,body);
  }

  const definitions = {
    'feature-time': {
      chapter:17, title:'10:04 重播，10:00 的特徵會改變嗎？',
      intro:'事件 A 在 09:58 就寫進系統可以讀取了，事件 B 則拖到 10:03 才送達。我們現在要重建 10:00 那一次的預測特徵；就算重播查詢的時間已經來到 10:04，系統在 10:00 當下看得到的資料依然得凍結在那一刻。',
      fields:[select('replay','重播時間',4,[[0,'10:00'],[4,'10:04']]),select('rule','篩選條件','available',[['available','發生時間＋可讀時間'],['event','只看發生時間']])],
      question:'預測：五分鐘特徵會計入幾筆事件？', unit:'筆',
      calculate(v){const r=visibleFeatures(Number(v.replay),v.rule);return {...r,answer:r.count,metrics:[metric('計入事件',r.records.filter(e=>e.used).map(e=>e.id).join('、')||'無'),metric('特徵計數',r.count)],explanation:r.count===2?'B 是在 10:00 預測之後才送達系統的。如果只篩選發生時間，重播時就會把 B 誤塞回 10:00 的紀錄裡，導致離線特徵計數從 1 筆變成 2 筆。':'在 10:00 當下已經到達且可讀的只有 A；B 那時候還沒送達，C 甚至還沒發生。所以就算 10:04 回頭重播，算出來還是 1 筆。'};},
      draw:featureDiagram, worked:'在 (09:55, 10:00] 之間發生、而且 available_at 不晚於 10:00 的只有 A。到了 10:04 重播時，要是只檢查 event_time，已經遲到的 B 就會偷偷混進這筆歷史特徵裡。',
      source:['Feast：point-in-time joins','https://docs.feast.dev/getting-started/concepts/point-in-time-joins']
    },
    parallelism:{
      chapter:18,title:'同樣八張 GPU，切的是資料、矩陣還是層？',
      intro:'把模型想成八層、共 80 GB 權重。DP 會讓每組各自保留一份完整模型；TP 是把同一層的矩陣切開分給多張卡；PP 則是把不同層交給不同 stage 接力。採用混合配置時，每張 GPU 都會對應到這三個維度的座標。',
      fields:[select('mode','八張 GPU 的分工','hybrid',[['hybrid','TP 2 × PP 2 × DP 2'],['dp','純 DP：8 組資料'],['tp','純 TP：8 份矩陣切片'],['pp','純 PP：8 個層階段']])],
      question:'預測：每張 GPU 持有幾 GB 權重？',unit:'GB',
      calculate(v){const r=parallelism(v.mode);return {...r,answer:r.perRankWeights,metrics:[metric('每組完整模型',r.perReplica+' GPU'),metric('資料 replicas',r.dp),metric('每卡權重',r.perRankWeights+' GB')],explanation:`80 ÷ (TP ${r.tp} × PP ${r.pp}) = ${r.perRankWeights} GB。DP 這 ${r.dp} 組持有相同的模型切分方式，各自讀進不同批次的資料運算，最後再同步梯度。這裡算的只是均分後的模型權重，實際上還得另加 optimizer state、activation 與通訊 buffer 的記憶體。`};},
      draw:parallelDiagram,worked:'以 TP=2、PP=2、DP=2 的八卡配置來說，一組完整模型需要 4 張卡，總共開出 2 組並行處理資料。每張卡分到 80 ÷ (2×2) = 20 GB 權重；DP 負責複製這套切片來跑不同資料，不會把單卡上的 20 GB 再切半。',
      source:['PyTorch：Tensor Parallelism','https://docs.pytorch.org/docs/stable/distributed.tensor.parallel.html']
    },
    pipeline:{
      chapter:18,title:'把 microbatch 一格一格排進 pipeline',
      intro:'這裡先單純走一次 forward，假設四個 stage 各花一個時間格、且忽略通訊開銷。m1 先進 S1，下一格往下交給 S2，同時讓 S1 接手 m2。因為開頭得等前面填滿、結尾得等最後一批跑完，管線頭尾都會空出等待的氣泡格。',
      fields:[select('microbatches','Microbatches',4,[[2,'2'],[4,'4'],[8,'8']])],
      question:'預測：GPU 時間格的利用率約多少？',unit:'%',
      calculate(v){const r=pipeline(Number(v.microbatches));return {...r,answer:100*r.utilization,metrics:[metric('全部時間格',r.slots),metric('有效 GPU 格數',r.microbatches*r.stages),metric('利用率',percent(r.utilization))],explanation:`${r.microbatches} 個 microbatches 走完 4 個 stages，總共花了 ${r.microbatches*4} 個有效工作格；四張卡各自歷經 ${r.slots} 個時間格，算下來的硬體利用率就是 ${r.microbatches*4}/(4×${r.slots}) = ${percent(r.utilization)}。多切幾個 microbatch 能把頭尾等待的浪費攤薄，不過真實訓練還得把 backward 排程和 activation 的記憶體佔用時間算進來。`};},
      draw:pipelineDiagram,worked:'四個 microbatches 走過四個 stage，需要 4+4−1=7 個時間格。實際工作量是 4×4=16 格，總可用格數是 4×7=28 格，利用率為 57.1%；如果把 microbatch 增到八批，利用率就會拉高到 8/11 = 72.7%。',
      source:['PyTorch：Pipeline Parallelism','https://docs.pytorch.org/tutorials/intermediate/pipelining_tutorial.html']
    },
    tokens:{
      chapter:19,title:'第一個 token 到了，回答還剩多少時間？',
      intro:'這組示範把 tokenize 固定成 20 ms、prefill 固定成 480 ms。Prefill 算完最後一個位置時會吐出第一個輸出 token；之後每多生成一個字，才需要多花一次 decode 間隔。要是排隊時間拉長，整條輸出時間軸就會跟著一起往右平移。',
      fields:[number('queue','排隊時間（ms）',100,0,500,50),select('tokens','輸出 tokens',6,[[1,'1'],[6,'6'],[12,'12']]),number('tpot','後續間隔（ms）',30,10,100,10)],
      question:'預測：最後一個 token 在幾 ms 出現？',unit:'ms',
      calculate(v){const r=tokenTimeline(v.queue,Number(v.tokens),v.tpot);return {...r,answer:r.end,metrics:[metric('TTFT',r.ttft+' ms'),metric('後續間隔',r.tpot===null?'單 token，無間隔':r.tpot+' ms'),metric('E2E',r.end+' ms')],explanation:`TTFT = ${v.queue}+20+480 = ${r.ttft} ms。${r.tokens===1?'這次只輸出一個 token，所以總耗時 E2E 就等於 TTFT，沒有後續間隔可以算 TPOT。':`總共生成 ${r.tokens} 個字，中間其實只有 ${r.tokens-1} 段 decode 間隔，因此 E2E = ${r.ttft}+${r.tokens-1}×${v.tpot} = ${r.end} ms。`}`};},
      draw:tokenDiagram,worked:'預設情況下 TTFT = 100+20+480 = 600 ms。六個輸出 token 分別在 600、630、660、690、720、750 ms 送出，所以整趟 E2E 是 750 ms。常犯的錯是直接乘上 6 個間隔，平白多算了一次 30 ms。',
      source:['vLLM：Serving metrics','https://docs.vllm.ai/en/stable/usage/metrics/']
    },
    pages:{
      chapter:19,title:'請求結束時，哪一個 KV block 能歸還？',
      intro:'為了方便看清對照關係，這裡設定每個 block 存四個 tokens。請求 A 與 B 的前四個 tokens 完全一致，而且模型跟快取隔離條件都相容，所以可以共用實體頁 P2；後面的 tokens 再各自配置獨立的 block，實體位置不一定要相鄰。',
      fields:[select('action','下一個動作','append',[['append','A 再生成 1 個 token'],['cancel-a','取消 A'],['cancel-b','取消 B']])],
      question:'預測：操作後佔用幾個實體 blocks？',unit:'個',initialState:firstPages,
      initial(){const r=pageSnapshot();return {...r,answer:r.blocks,metrics:[metric('實體 blocks',r.blocks),metric('P2 引用數',r.refs[2])],explanation:'A 用了 P2 和 P5，B 用了 P2 和 P0，目前一共佔用 3 個實體 blocks。'};},
      calculate(v,state){const r=pageAction(state||firstPages(),v.action);return {...r,answer:r.blocks,metrics:[metric('實體 blocks',r.blocks),metric('P2 引用數',r.refs[2]),metric('本次歸還',Math.max(0,r.freed)+' blocks')],explanation:`目前 A ${r.activeA?'有 '+r.a+' 個 tokens':'已經取消'}，B ${r.activeB?'有 '+r.b+' 個 tokens':'已經取消'}。P2 還有 ${r.refs[2]} 個引用；${r.refs[2]?'因為還有其他請求正在讀取，P2 得繼續留著。':'引用數已經歸零，這個 block 可以放回空閒池重用。'} ${r.freed<0?'A 剛好跨過四個 tokens 的頁界，系統只好再配一塊新 block。':r.freed>0?'這次歸還的，都是已經沒有任何請求持有的實體 blocks。':'這一步直接沿用原本配好的 blocks，沒有新增也沒有歸還。'}`};},
      draw:pagesDiagram,worked:'一開始 A 有六個 tokens、B 有五個 tokens：A 對應 [P2, P5]，B 對應 [P2, P0]。取消 A 之後只會先釋放 P5，這時 P2 的引用數從 2 降成 1；要等到 B 也結束了，P2 和 P0 才會一起歸還回記憶體池。',
      source:['PagedAttention 論文','https://arxiv.org/abs/2309.06180']
    },
    retrieval:{
      chapter:20,title:'排名第一，也可能不進入模型',
      intro:'候選段落已經照相關性分數排好順序。組裝器會從頭掃描，依序檢查目前權限、內容是否重複，以及剩餘 token 預算夠不夠；每挑進一份還得多抓 40 tokens 給引用標記。這題真正需要的證據是 A 和 D，而 A′ 只是內容重複的複本。',
      fields:[number('budget','證據預算（tokens）',1600,600,3000,100),select('revoked','B 的目前權限','yes',[['yes','已撤銷'],['no','仍可讀']])],
      question:'預測：最後會選入幾份證據段落？',unit:'份',
      calculate(v){const r=retrieval(v.budget,v.revoked);return {...r,answer:r.selected.length,metrics:[metric('選入段落',r.selected.map(x=>x.id).join('、')||'無'),metric('題目證據',r.evidence+'/2'),metric('使用預算',v.budget-r.remaining+' tokens')],explanation:`最後依序送入模型的段落是 ${r.selected.map(x=>x.id).join('、')||'零份'}，預算還剩 ${r.remaining} tokens。${r.revoked==='yes'?'B 的權限已經被撤銷，第一關授權檢查就直接擋掉。':'B 目前還有權限讀取，所以會先吃掉 540 tokens 的預算。'} A′ 跟 A 重複因此跳過；之後只要碰到剩餘空間塞不下一整份段落加引用標記的候選，組裝器就會繼續往後找還放得下的內容。`};},
      draw:retrievalDiagram,worked:'B 被撤權後直接略過；A 吃掉 600+40 = 640 tokens，接著 A′ 因重複被過濾。輪到 D 時需要 900+40 = 940 tokens，加起來 1580 ≤ 1600，剛好把 A 和 D 兩份關鍵證據都收齊。但要是把預算壓到 1500，D 就塞不進去了，組裝器反而會挑進排在後面的 E，導致題目證據只剩 A 一份。',
      source:['Microsoft：文件層級存取控制','https://learn.microsoft.com/azure/search/search-document-level-access-overview']
    },
    refund:{
      chapter:21,title:'回應遺失後，從同一筆意圖恢復',
      intro:'使用者已經確認要退款 500 元。Worker 帶著 op-42 送出請求，支付服務其實已經成功扣退了，只是回傳封包在半路丟失，導致任務資料庫還卡在 Running 狀態。選一個恢復動作，看看外部金流最後會多出幾筆退款。',
      fields:[select('action','恢復動作','query',[['query','查詢原 op-42'],['same','相同參數重送 op-42'],['new','另建 op-43 再送一次'],['cancel','將任務取消']])],
      question:'預測：支付服務最後有幾筆退款？',unit:'筆',
      calculate(v){const r=refund(v.action);return {...r,answer:r.refunds,metrics:[metric('外部退款',r.refunds+' 筆'),metric('恢復狀態',r.status)],explanation:r.reply};},
      draw:refundDiagram,worked:'直接拿 op-42 去查狀態，就能找回支付服務已經提交的結果；用同一個操作 ID 與完全相同的參數重送一次，對方也會辨識出來並回傳原結果。反過來說，只要另外產生 op-43，金流端就會認成第二筆新交易；至於單純把本地任務取消，並不會把已經匯出去的款項自動退回來。',
      source:['AWS：冪等重試','https://aws.amazon.com/builders-library/making-retries-safe-with-idempotent-APIs/']
    },
    paired:{
      chapter:22,title:'同樣是 +5 pp，退步發生在哪裡？',
      intro:'這組示範沿用正文的 1,000 題評測結果，裡頭包含 100 題高風險任務。我們把同一題的新舊版本結果配對放進同一格，試著切到高風險子集看看，表面上的淨改善背後藏了哪些退步。',
      fields:[select('slice','任務切片','all',[['all','全部 1000 題'],['risk','其中高風險 100 題']])],
      question:'預測：新版成功率差多少百分點？',unit:'pp',predictionMin:-100,
      calculate(v){const r=paired(v.slice);return {...r,answer:r.delta,metrics:[metric('Baseline',percent(r.baseline)),metric('Candidate',percent(r.candidate)),metric('配對差',fmt(r.delta)+' pp')],explanation:`整體淨變化來自 ${r.gain} 題改善減掉 ${r.loss} 題退步，除以 ${r.n} 題後剛好是 ${fmt(r.delta)} pp。${r.slice==='all'?'試著切到高風險切片，看看原本那 60 題退步裡有多少都擠在同一類高風險案例上。':'高風險子集的成功率從 90% 掉到 75%。只要上線規範要求高風險任務零退步，這一版就得先打回來修好這個切片才能發布。'}`};},
      draw:pairedDiagram,worked:'看全部題目時，舊版是 (740+60)/1000 = 80%，新版是 (740+110)/1000 = 85%。但單看高風險那 100 題，舊版原本有 (70+20)/100 = 90%，新版卻跌到 (70+5)/100 = 75%，一口氣退步了 −15 pp。做配對重抽樣時必須以「整題」為單位，同時把該題的新舊結果一起抽出來。',
      source:['SciPy：paired bootstrap','https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.bootstrap.html']
    },
    fanout:{
      chapter:23,title:'每台都很快，為什麼等齊很難？',
      intro:'先假設每個 shard 互相獨立，且都在固定時間內維持相同的 40 ms 達標率。因為搜尋服務必須等齊全部 shard 的回傳才算完成，每多加一個 shard，系統就多了一關得同時準時的機率乘法。',
      fields:[number('shards','同時等候的 shards',100,1,100),number('timely','單一 shard 準時率（%）',99,90,100,.1)],
      question:'預測：全部在 40 ms 內完成的機率？',unit:'%',
      calculate(v){const r=fanout(v.shards,v.timely);return {...r,answer:100*r.all,metrics:[metric('全部準時',percent(r.all)),metric('至少一個遲到',percent(r.late))],explanation:`P(全部準時) = (${v.timely}/100)^${v.shards} = ${percent(r.all)}。單一 shard 的 40 ms 達標率，跟整趟查詢能等齊的達標率，兩者的分母本來就不一樣。實務上如果各 shard 共用同一條網路或同時撞上流量尖峰，獨立假設就會失效，下一步應該拿同一次請求的多個 shard traces 一起重播驗證。`};},
      draw:fanoutDiagram,worked:'就算單台有 99% 準時，等十台全部準時的機率只剩 0.99^10 = 90.4%；拉到一百台更直接掉到 0.99^100 = 36.6%。如果打算在 deadline 一到就先回傳部分結果，記得用同一批 query 檢查漏掉的候選段落對 nDCG 造成多大的折損。',
      source:['Google Research：The Tail at Scale','https://research.google/pubs/the-tail-at-scale/']
    },
    architecture:{
      chapter:24,title:'沿著故障位置，走一遍恢復路徑',
      intro:'靠同一個 request ID，系統把權限資料、模型推論與工具執行結果全串起來。控制平面負責決定哪些版本能上線，而使用者請求則沿著資料與推論路徑往前走。切換不同的故障情境，看看哪個元件得站出來做關鍵決策。',
      fields:[select('scenario','請求情境','normal',[['normal','正常請求'],['gpu','42 replicas 失去 30%'],['acl','撤權了，索引仍是舊版'],['tool','退款成功，回應遺失']])],
      question:'預測：這個情境的關鍵決策在哪裡？',unit:'',predictionOptions:[['serve','推論入口'],['retrieve','原文授權'],['tool','工具與任務狀態']],
      calculate(v){const r=servicePath(v.scenario);return {...r,answer:r.focus,metrics:[metric('存活 replicas',r.replicas),metric('決策位置',({serve:'推論入口',retrieve:'原文授權',tool:'工具與任務狀態'})[r.focus])],explanation:r.decision+' '+r.check};},
      draw:architectureDiagram,worked:'42 個 replicas 掛掉 30% 後只剩 29 個；一樣保留 30% 緩衝來算，最多能接住大約 29×6000×0.7/300 = 406 RPS。碰到撤權延遲時，由原文授權服務在讀取端直接攔下；遇到工具回應遺失，則靠原本的操作 ID 查回已經提交的結果。',
      source:['Google SRE：Implementing SLOs','https://sre.google/workbook/implementing-slos/']
    }
  };

  function defaults(key) {return Object.fromEntries(definitions[key].fields.map(field=>[field.key,field.value]));}
  function evaluate(key,values,state) {
    const def=definitions[key]; if(!def)throw new Error('找不到這個圖解。');
    const valid={};
    for(const field of def.fields){const value=values[field.key];
      if(field.type==='select'){if(!field.options.some(([option])=>String(option)===String(value)))throw new Error('請選擇'+field.label+'。');valid[field.key]=value;}
      else {const n=Number(value);if(value===''||value==null||!Number.isFinite(n)||n<field.min||n>field.max||Math.abs((n-field.min)/field.step-Math.round((n-field.min)/field.step))>1e-7)throw new Error(field.label+'請輸入 '+field.min+'–'+field.max+'，間隔 '+field.step+'。');valid[field.key]=n;}
    }
    return def.calculate(valid,state);
  }
  function initialResult(key) {const def=definitions[key];return def.initial?def.initial():evaluate(key,defaults(key));}
  function staticPanel(key) {
    const def=definitions[key],r=initialResult(key);
    return `<div class="advanced-visual" data-advanced-visual="${key}" id="av-${key}"><h4>${esc(def.title)}</h4><p>${esc(def.intro)}</p><figure class="av-figure"><div class="av-plot"><div class="av-static-wide">${def.draw(r,720)}</div><div class="av-static-narrow">${def.draw(r,280)}</div></div><figcaption>${esc(def.question)}</figcaption></figure><div class="av-interaction"></div><details class="av-worked"><summary>看這組數字的推導</summary><p>${esc(def.worked)}</p></details><p class="av-source"><a href="${esc(def.source[1])}">${esc(def.source[0])}</a></p></div>`;
  }
  function mount(doc) {
    if(!doc)return;
    for(const panel of doc.querySelectorAll('[data-advanced-visual]')){
      if(panel.dataset.avMounted)continue;
      const key=panel.dataset.advancedVisual,def=definitions[key];if(!def)continue;
      panel.dataset.avMounted='true';
      let state=def.initialState?.(),result=initialResult(key),renderedWidth=0;
      const node=(tag,cls,label)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(label!==undefined)n.textContent=label;return n;};
      const plot=panel.querySelector('.av-plot'),slot=panel.querySelector('.av-interaction');
      const form=node('form','av-controls'),fields=node('div','av-fields'),inputs={};
      for(const field of def.fields){
        const label=node('label','av-field'),caption=node('span','',field.label),input=node(field.type==='select'?'select':'input');
        input.name=field.key;input.id=`av-${key}-${field.key}`;
        if(field.type==='select')for(const [value,title]of field.options){const option=node('option','',title);option.value=value;input.append(option);}
        else {input.type='number';input.min=field.min;input.max=field.max;input.step=field.step;input.required=true;}
        input.value=field.value;inputs[field.key]=input;label.append(caption,input);fields.append(label);
      }
      const predictionLabel=node('label','av-prediction'),prediction=node(def.predictionOptions?'select':'input');prediction.name='prediction';
      if(def.predictionOptions){const empty=node('option','','選一個位置');empty.value='';prediction.append(empty);for(const [value,label]of def.predictionOptions){const option=node('option','',label);option.value=value;prediction.append(option);}}
      else {prediction.type='number';prediction.step='any';prediction.min=def.predictionMin??0;prediction.inputMode='decimal';prediction.placeholder='先估一個數字';}
      predictionLabel.append(node('span','',def.question),prediction,node('span','av-unit',def.unit));
      const actions=node('div','av-actions'),submit=node('button','av-submit',key==='pages'?'執行這一步':'驗證預測'),reset=node('button','av-reset','重設');
      submit.type='submit';reset.type='button';actions.append(submit,reset);
      const error=node('p','av-error');error.setAttribute('role','alert');error.hidden=true;
      const feedback=node('div','av-feedback');feedback.setAttribute('aria-live','polite');feedback.hidden=true;
      form.append(fields,predictionLabel,actions,error);slot.replaceChildren(form,feedback);
      const caption=panel.querySelector('figcaption');
      function draw(){const width=Math.floor(plot.getBoundingClientRect().width);if(width<180)return;renderedWidth=width;plot.innerHTML=def.draw(result,width);}
      function describe(guess){
        const grid=node('dl','av-metrics');
        for(const item of result.metrics){const cell=node('div');cell.append(node('dt','',item.label),node('dd','',String(item.value)));grid.append(cell);}
        const answer=def.predictionOptions?(guess?`你選${def.predictionOptions.find(([value])=>value===guess)[1]}；這次由${def.predictionOptions.find(([value])=>value===result.answer)[1]}處理。`:''):(Number.isFinite(guess)?`你估 ${fmt(guess)} ${def.unit}；結果為 ${fmt(result.answer)} ${def.unit}。`:'');
        feedback.replaceChildren(grid,node('p','av-explanation',answer+result.explanation));feedback.hidden=false;
        caption.textContent=key==='pages'?`目前映射：A ${result.activeA?result.a+' tokens':'已取消'}，B ${result.activeB?result.b+' tokens':'已取消'}。`:'圖中條件：'+def.fields.map(field=>field.type==='select'?field.options.find(([value])=>String(value)===String(inputs[field.key].value))[1]:field.label+' '+inputs[field.key].value).join('；')+'。';
      }
      form.addEventListener('submit',event=>{event.preventDefault();
        try {result=evaluate(key,Object.fromEntries(Object.entries(inputs).map(([name,input])=>[name,input.value])),state);if(result.state)state=result.state;error.hidden=true;draw();describe(def.predictionOptions?prediction.value:prediction.value===''?NaN:Number(prediction.value));}
        catch(e){error.textContent=e.message;error.hidden=false;}
      });
      reset.addEventListener('click',()=>{for(const field of def.fields)inputs[field.key].value=field.value;prediction.value='';state=def.initialState?.();result=initialResult(key);feedback.hidden=true;error.hidden=true;caption.textContent=def.question;draw();});
      draw();
      if(doc.defaultView.ResizeObserver){const observer=new doc.defaultView.ResizeObserver(()=>{const width=Math.floor(plot.getBoundingClientRect().width);if(width>=180&&width!==renderedWidth)draw();});observer.observe(plot);}
    }
  }
  return {definitions,defaults,evaluate,initialResult,staticPanel,mount,visibleFeatures,parallelism,pipeline,tokenTimeline,pageSnapshot,pageAction,firstPages,retrieval,refund,paired,fanout,servicePath};
});
