/* Fresh, multi-step diagnostic cases shared by both courses. No network dependency. */
(function(root,factory){'use strict';const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.CourseSkillAssessment=api;})(typeof globalThis!=='undefined'?globalThis:this,function(root){
'use strict';
const DAY=86400000,copy=x=>JSON.parse(JSON.stringify(x)),courses=['dsa','sd'];
const sources={algorithms:['MIT 6.006 — Algorithms','https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/pages/syllabus/'],slo:['Google SRE — SLO','https://sre.google/workbook/slo-document/'],retry:['AWS — Timeouts, retries, and backoff','https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/'],gpu:['NVIDIA — GPU performance','https://docs.nvidia.com/deeplearning/performance/dl-performance-gpu-background/']};
const families={dsa:[
 {id:'work-count',title:'把程式換成工作量',chapter:1,skill:'複雜度',minutes:3},
 {id:'lower-bound',title:'重複值與搜尋邊界',chapter:9,skill:'二分搜尋',minutes:3},
 {id:'prefix-state',title:'負數也能查的區間',chapter:3,skill:'前綴狀態',minutes:4},
 {id:'window-condition',title:'視窗方法的成立條件',chapter:2,skill:'邊界與反例',minutes:4},
 {id:'weighted-route',title:'有負邊的服務路徑',chapter:6,skill:'圖與正確性',minutes:4},
 {id:'interval-plan',title:'有限資源的工作安排',chapter:8,skill:'貪心與交換論證',minutes:4},
 {id:'coin-state',title:'貪心失效後的最小解',chapter:11,skill:'動態規劃',minutes:4},
 {id:'components',title:'重複連線與群組合併',chapter:19,skill:'連通性',minutes:3},
 {id:'top-k',title:'串流裡留下前 k 名',chapter:7,skill:'堆積不變量',minutes:3},
 {id:'amortized',title:'擴容的真正總成本',chapter:21,skill:'攤銷分析',minutes:4}
],sd:[
 {id:'failure-capacity',title:'故障後仍能接住流量',chapter:3,skill:'容量與故障域',minutes:4},
 {id:'error-budget',title:'把可靠性換成發布決策',chapter:2,skill:'SLO 與錯誤預算',minutes:4},
 {id:'queue-recovery',title:'尖峰後何時追平',chapter:6,skill:'佇列與背壓',minutes:4},
 {id:'cache-origin',title:'快取平均值與來源壓力',chapter:5,skill:'快取與尾延遲',minutes:4},
 {id:'retry-load',title:'失敗時的重試放大',chapter:13,skill:'重試與冪等',minutes:4},
 {id:'quorum',title:'分割後誰能提交',chapter:9,skill:'一致性與可用性',minutes:4},
 {id:'critical-path',title:'並行依賴的延遲路徑',chapter:4,skill:'延遲與期限',minutes:3},
 {id:'kv-admission',title:'推論請求的記憶體准入',chapter:19,skill:'推論容量',minutes:4},
 {id:'paired-evaluation',title:'平均進步與關鍵切片',chapter:22,skill:'AI 評估與發布',minutes:4},
 {id:'retry-ledger',title:'ACK 遺失後的業務效果',chapter:16,skill:'交易與交付語意',minutes:4}
]};
const levels={foundation:'基礎推導',engineering:'工程實作',advanced:'跨系統取捨'};
const groups={dsa:{reasoning:'正確性與推理',structures:'資料結構',algorithms:'演算法策略',applied:'工程與 AI'},sd:{foundations:'服務基礎',data:'資料與交付',reliability:'容量與可靠性',ai:'AI 系統'}};
const additions={dsa:[
 ['linked-rewire','追蹤改線後還能走到哪裡',4,'鏈結與節點身分','structures','foundation'],
 ['monotonic-frontier','留下尚未被淘汰的候選',5,'堆疊與單調佇列','structures','foundation'],
 ['backtrack-state','搜尋分支與撤銷狀態',10,'回溯與剪枝','algorithms','engineering'],
 ['differential-witness','親手構造能打破程式的輸入',12,'反例與差分測試','reasoning','engineering'],
 ['difference-boundary','從區間變動還原每一格',13,'差分與端點','structures','foundation'],
 ['stable-order','同分資料的順序契約',14,'排序與穩定性','algorithms','engineering'],
 ['integer-reasoning','避開巨大中間數值',15,'整數與模運算','algorithms','engineering'],
 ['prefix-fallback','失配後保留已經比對的資訊',16,'字串與失配狀態','algorithms','engineering'],
 ['sampling-bias','從抽樣路徑推導公平性',17,'機率與串流抽樣','reasoning','engineering'],
 ['range-update','更新樹上真正受影響的節點',18,'動態區間查詢','structures','engineering'],
 ['sweep-geometry','把幾何邊界轉成整數事件',20,'掃描線與叉積','algorithms','engineering'],
 ['adversarial-state','留下對手無法獲勝的狀態',22,'對抗與不變量','reasoning','engineering'],
 ['execution-order','構造遺失更新的執行順序',23,'資料與並行語意','applied','engineering'],
 ['subset-transfer','在限制下交出可驗算的組合',24,'搜尋拆分與見證','algorithms','engineering'],
 ['ai-algorithm','推導檢索、取樣與切詞的輸出',25,'AI 基礎演算法','applied','advanced']
],sd:[
 ['durable-accept','把完成承諾排成可恢復的順序',1,'持久化與完成契約','foundations','foundation'],
 ['storage-recovery','從日誌與版本還原可見資料',7,'儲存與崩潰復原','data','engineering'],
 ['delivery-cursor','斷線後從正確位置接著交付',8,'游標與傳輸語意','data','engineering'],
 ['batch-deadline','找出吞吐量與等待的交界',10,'批次與期限','foundations','engineering'],
 ['ownership-fence','拒絕過期 owner 的延遲寫入',11,'分區與 fencing','data','advanced'],
 ['admission-fairness','讓准入量符合剩餘資源',12,'准入與資源隔離','reliability','engineering'],
 ['tail-fanout','依賴越多，成功條件如何改變',14,'尾延遲與依賴故障','reliability','advanced'],
 ['revocation-bound','計算撤銷生效的最晚時間',15,'快取與撤銷契約','data','engineering'],
 ['point-in-time','排除在預測時尚未出現的資料',17,'時間一致性與資料洩漏','ai','advanced'],
 ['training-budget','讓訓練配置符合記憶體與批次',18,'訓練平行化與容量','ai','advanced'],
 ['retrieval-acl','讓授權與版本跟著檢索結果走',20,'RAG 與授權邊界','ai','advanced'],
 ['agent-recovery','在工具效果與恢復狀態間找下一步',21,'Agent 工作流程','ai','advanced'],
 ['retrieval-funnel','找出召回漏失與排序的界線',23,'推薦與多階段檢索','ai','advanced'],
 ['capacity-plan','在服務承諾內選出可部署配置',24,'端到端容量與取捨','ai','advanced']
]};
const legacyMeta={dsa:{'work-count':['reasoning','foundation'],'lower-bound':['algorithms','foundation'],'prefix-state':['structures','foundation'],'window-condition':['reasoning','foundation'],'weighted-route':['algorithms','engineering'],'interval-plan':['reasoning','engineering'],'coin-state':['algorithms','engineering'],components:['structures','engineering'],'top-k':['structures','foundation'],amortized:['reasoning','engineering']},sd:{'failure-capacity':['reliability','foundation'],'error-budget':['reliability','foundation'],'queue-recovery':['reliability','foundation'],'cache-origin':['data','engineering'],'retry-load':['reliability','engineering'],quorum:['data','engineering'],'critical-path':['foundations','foundation'],'kv-admission':['ai','advanced'],'paired-evaluation':['ai','advanced'],'retry-ledger':['data','engineering']}};
for(const course of courses){
 for(const f of families[course]){const [group,level]=legacyMeta[course][f.id];Object.assign(f,{group,level,minutes:f.minutes});}
 for(const [id,title,chapter,skill,group,level]of additions[course])families[course].push({id,title,chapter,skill,group,level,minutes:5});
 families[course].sort((a,b)=>a.chapter-b.chapter);
}
const sequence=(id,label,answer,reason,rule='exact',data={})=>({id,label,type:'sequence',answer:Array.isArray(answer)?answer.join(', '):String(answer),reason,rule,data});
const sum=a=>a.reduce((a,b)=>a+b,0);
const gcd=(a,b)=>b?gcd(b,a%b):Math.abs(a);
function prefixTable(s){const pi=Array(s.length).fill(0);for(let i=1;i<s.length;i++){let j=pi[i-1];while(j&&s[i]!==s[j])j=pi[j-1];if(s[i]===s[j])j++;pi[i]=j;}return pi;}
function winningStates(n,moves){const win=Array(n+1).fill(false);for(let i=1;i<=n;i++)win[i]=moves.some(m=>m<=i&&!win[i-m]);return win;}
function parseSequence(raw){const stripped=raw.trim().replace(/^\[|\]$/g,'').trim();if(stripped==='∅'||stripped==='none'||stripped==='無')return [];if(!stripped)return null;const tokens=stripped.split(/[,，\s]+/).filter(Boolean);return tokens.length<=128?tokens:null;}
function sequenceCorrect(field,tokens){
 const d=field.data||{},nums=tokens.map(Number);
 if(field.rule==='exact')return tokens.join(',')===parseSequence(field.answer).join(',');
 if(field.rule==='counterexample'){
  if(nums.length<d.min||nums.length>d.max||nums.some(n=>!Number.isSafeInteger(n)||Math.abs(n)>20))return false;
  if(d.bug==='max-zero')return Math.max(...nums)<0;
  if(d.bug==='lis-equality')return nums.some((n,i)=>nums.indexOf(n)!==i)&&nums.every((n,i)=>!i||n>=nums[i-1]);
  if(d.bug==='positive-prune')return nums.length===2&&nums[0]>d.target&&sum(nums)===d.target;
 }
 if(field.rule==='topological')return tokens.length===d.nodes.length&&new Set(tokens).size===tokens.length&&tokens.every(t=>d.nodes.includes(t))&&d.edges.every(([a,b])=>tokens.indexOf(a)<tokens.indexOf(b));
 if(field.rule==='subset')return nums.every(i=>Number.isSafeInteger(i)&&i>=0&&i<d.values.length)&&new Set(nums).size===nums.length&&nums.length===d.count&&sum(nums.map(i=>d.values[i]))===d.target;
 if(field.rule==='lost-update'){
  if(tokens.length!==4||new Set(tokens).size!==4||!['Ar','Aw','Br','Bw'].every(t=>tokens.includes(t))||tokens.indexOf('Ar')>tokens.indexOf('Aw')||tokens.indexOf('Br')>tokens.indexOf('Bw'))return false;
  let value=d.initial;const local={};for(const t of tokens){const who=t[0];if(t[1]==='r')local[who]=value;else value=local[who]+d.delta;}return value===d.initial+d.delta;
 }
 if(field.rule==='winning-move')return nums.length===1&&d.moves.includes(nums[0])&&nums[0]<=d.n&&!winningStates(d.n,d.moves)[d.n-nums[0]];
 return false;
}
const labels={new:'尚未診斷',repair:'先補強',learning:'首次獨立通過',transfer:'延遲獨立通過',retained:'間隔複驗通過',due:'今天複驗'};
function courseOf(c){if(!courses.includes(c))throw new Error('課程必須是 dsa 或 sd。');return c;}
function random(seed){let x=(Math.abs(seed)+1)%2147483647||1;for(let i=0;i<7;i++)x=x*48271%2147483647;return function(a,b){x=x*48271%2147483647;return a+Math.floor(x/2147483647*(b-a+1));};}
const number=(id,label,answer,reason,unit='',tolerance=1e-7)=>({id,label,type:'number',answer,reason,unit,tolerance});
const choice=(id,label,answer,options,reason)=>({id,label,type:'choice',answer,options:options.map((x,i)=>({value:String(i),label:x})),reason});
function generate(course,family,seed=0){
 courseOf(course);const meta=families[course].find(x=>x.id===family);if(!meta)throw new Error('未知題族。');
 if(!Number.isSafeInteger(seed)||seed<0)throw new Error('題目編號必須是非負整數。');
 const r=random(seed),mode=seed%3,p={...meta,course,seed,mode,id:course+':'+family+':'+seed,context:'',fields:[],hint:'',source:course==='dsa'?sources.algorithms:null};
 if(family==='work-count'){
  const n=r(8,150),nested=mode!==1;
  p.context=nested?`令 n = ${n}。程式對 i = 1…n 執行一次外迴圈，內迴圈對 j = 0…i−1 各呼叫一次 visit。只計 visit 次數。`:`令 n = ${n}。程式先掃描全部 n 筆，再用獨立的第二個迴圈掃描 n 筆；每次只呼叫一次 visit。只計 visit 次數。`;
  p.fields=[number('calls','visit 共執行幾次？',nested?n*(n+1)/2:2*n,nested?`1 + … + ${n} = ${n*(n+1)/2}。外內迴圈並非每輪都跑 n 次。`:`兩次獨立掃描是 n + n = ${2*n}，不是 n × n。`,'次'),choice('growth','把 n 擴大，緊確的漸近工作量是？',nested?'2':'1',['Θ(1)','Θ(n)','Θ(n²)','Θ(log n)'],nested?'三角和的最高次項為 n²/2。':'常數次掃描仍是線性工作量。')];
  p.hint='先寫每輪呼叫次數，再求和；只有巢狀依賴才會把次數相乘。';
 }else if(family==='lower-bound'){
  const base=r(-9,3),a=Array.from({length:r(6,12)},(_,i)=>base+Math.floor(i/2)*r(1,2)).sort((x,y)=>x-y),target=mode===0?a[r(1,a.length-2)]:mode===1?a.at(-1)+r(1,4):a[0]-r(1,4);
  const index=a.findIndex(x=>x>=target),answer=index<0?a.length:index;
  p.context=`有序陣列 a = [${a.join(', ')}]，索引從 0 開始。要找第一個 a[i] ≥ ${target} 的位置；若不存在，回傳 a.length。使用半開區間 [lo, hi)。`;
  p.fields=[number('index','應回傳哪個索引？',answer,`在索引 ${answer} 左邊的元素全部 < ${target}；${answer===a.length?'所有元素都小於目標，所以回傳陣列長度。':`a[${answer}] = ${a[answer]} 是第一個符合條件的位置。`}`),choice('update','若 a[mid] ≥ target，下一步如何更新？','1',['lo = mid + 1','hi = mid','hi = mid − 1','直接回傳 mid'],'第一個符合的位置仍可能在 mid 左側；保留 mid 作為右邊界，維持 [lo, hi) 的不變量。')];
  p.hint='逐項標記「小於 target／至少等於 target」，答案是分界；注意所有元素都不符合的情況。';p.data={a,target};
 }else if(family==='prefix-state'){
  const a=Array.from({length:7},()=>r(-5,8)),left=r(1,3),right=r(4,6),target=r(-3,6);let count=0;
  for(let i=0;i<a.length;i++){let total=0;for(let j=i;j<a.length;j++){total+=a[j];if(total===target)count++;}}
  const total=a.slice(left,right+1).reduce((x,y)=>x+y,0);
  p.context=`事件變化量 a = [${a.join(', ')}]，索引從 0 開始，可能有負數。P[0] = 0，P[i+1] = P[i] + a[i]。`;
  p.fields=[number('sum',`閉區間 [${left}, ${right}] 的總和？`,total,`P[${right+1}] − P[${left}] = ${total}；右端的 prefix 索引要加一。`),number('count',`總和恰好 ${target} 的非空連續子陣列有幾個？`,count,`每到右端點，累加先前前綴值 P[right+1] − ${target} 的出現次數。保留重複前綴的頻率，總計 ${count} 個。`,'個')];
  p.hint='區間總和是兩個前綴之差。第二問可枚舉全部區間驗算，也可逐個記錄 prefix 的頻率。';p.data={a,left,right,target};
 }else if(family==='window-condition'){
  const k=r(5,18),a=Array.from({length:6},()=>r(mode===1?1:-4,mode===2?k+2:k-1));if(mode!==1)a[r(0,5)]=-r(1,5);let best=Infinity;
  for(let i=0;i<a.length;i++){let sum=0;for(let j=i;j<a.length;j++){sum+=a[j];if(sum>=k)best=Math.min(best,j-i+1);}}
  const negative=a.some(x=>x<0);
  p.context=`請求成本 a = [${a.join(', ')}]。找總和至少 ${k} 的最短非空連續區間；不存在時回傳 0。`;
  p.fields=[number('length','最短長度是多少？',Number.isFinite(best)?best:0,`逐一檢查連續區間，${Number.isFinite(best)?'最短可行長度為 '+best:'沒有符合門檻的區間，所以回傳 0'}。先用小輸入暴力驗算，有助於發現邊界反例。`),choice('method','面對這種輸入範圍，下列哪個條件成立？',negative?'1':'0',['元素皆為非負，移出左端不會增加總和，可用一般伸縮視窗','含負數，一般伸縮視窗的單調條件失效；改用 prefix + 單調佇列','只要 target 為正，任何整數輸入都能用一般伸縮視窗'],negative?'移出負數可能增加總和，縮小視窗的方向失去單調性。':'本例全部非負，擴右總和不減、移左總和不增。')];
  p.hint='先問「移出左邊一個值，總和一定變小嗎？」再選方法。';p.data={a,k};
 }else if(family==='weighted-route'){
  const ab=r(4,9),ac=r(1,3),bc=mode===1?r(1,4):-r(4,8),bd=r(3,7),cd=r(2,5),bestC=Math.min(ac,ab+bc),bestD=Math.min(ab+bd,bestC+cd);
  p.context=`有向無環圖只有以下邊：A→B=${ab}，A→C=${ac}，B→C=${bc}，B→D=${bd}，C→D=${cd}。權重可表示時間收益，沒有其他邊。求 A 出發的最小總權重。`;
  p.fields=[number('distance','到 D 的最小總權重？',bestD,`先得 dist(B)=${ab}，dist(C)=min(${ac}, ${ab}+${bc})=${bestC}，再算 dist(D)=min(${ab}+${bd}, ${bestC}+${cd})=${bestD}。`),choice('algorithm','哪個方法對題目允許的 DAG 權重皆成立？','1',['把已取出的節點永久定案的 Dijkstra（不限制負邊）','沿 A、B、C、D 的拓樸序逐邊鬆弛','只算邊數的 BFS'],'DAG 拓樸序確保前驅先處理；負邊不破壞這個順序。一般 Dijkstra 的永久定案論證要求非負邊。')];
  p.hint='寫下每個節點的所有前驅；到節點的最短值是各條前驅路線加邊權重的最小值。';p.data={edges:[[0,1,ab],[0,2,ac],[1,2,bc],[1,3,bd],[2,3,cd]]};
 }else if(family==='interval-plan'){
  const data=Array.from({length:5+mode},()=>{const s=r(0,12);return [s,s+r(1,7)];});let count=0,end=-Infinity;for(const [s,e] of [...data].sort((a,b)=>a[1]-b[1]))if(s>=end){count++;end=e;}
  p.context=`單一機器的工作時段為 ${data.map(([s,e],i)=>`${String.fromCharCode(65+i)}:[${s},${e})`).join('、')}。時段半開，前一份結束時可立刻開始下一份；每份價值相同。`;
  p.fields=[number('count','最多完成幾份互不重疊的工作？',count,`依結束時間升冪，選擇開始時間 ≥ 上次結束時間的工作，得到 ${count} 份。`,'份'),choice('reason','哪個交換理由支持這個貪心？','2',['最短工作一定屬於最優解','越早開始，後面就一定留下越多空間','把最優解第一份換成最早結束的可行工作，不會減少後續可用時間'],'比較結束時間才保留後續可排的區域；最早開始與最短長度都存在反例。')];
  p.hint='列出三種排序的第一選擇：最早開始、最短長度、最早結束。哪一種能保證留下最多後續時間？';p.data={intervals:data};
 }else if(family==='coin-state'){
  const c=r(3,14),coins=[1,c,c+(mode===0?1:r(1,c-1))],target=mode===0?2*c:r(c+1,5*c),dp=Array(target+1).fill(Infinity);dp[0]=0;for(let x=1;x<=target;x++)for(const coin of coins)if(x>=coin)dp[x]=Math.min(dp[x],dp[x-coin]+1);
  let rest=target,greedy=0;for(const coin of [...coins].reverse()){greedy+=Math.floor(rest/coin);rest%=coin;}
  p.context=`允許面額 [${coins.join(', ')}]，每種數量無限，要湊出 ${target}。一次取一枚；目標是最少枚數。`;
  p.fields=[number('optimal','最少需要幾枚？',dp[target],`dp[0]=0；dp[x]=min(dp[x−coin]+1)。逐個求到 dp[${target}]=${dp[target]}；保留最後選用的 coin 即可回推組合。`,'枚'),number('greedy','每次先拿最大可用面額，會拿幾枚？',greedy,`依 ${[...coins].reverse().join('、')} 的順序，反覆拿不超過剩額的最大面額，得到 ${greedy} 枚。與最優 ${dp[target]} 枚比較，才能判定這個輸入是否是反例。`,'枚'),choice('state','若每種面額改成只能用一次，一維 DP 如何避免重複用同一枚？','1',['每枚 coin 的總額迴圈由小到大','每枚 coin 的總額迴圈由大到小','只把 coins 排序即可'],'由大到小讀取的 dp[x−coin] 仍屬於上一輪；由小到大可能在同一輪重複使用當前 coin。')];
  p.hint='列出每個可達總額的最少枚數；同時手算最大面額貪心，觀察剩額是否讓它吃虧。';p.data={coins,target};
 }else if(family==='components'){
  const n=r(6,12),edges=Array.from({length:4+mode},()=>{const a=r(0,n-2);let b=r(0,n-2);if(a===b)b=(b+1)%(n-1);return [a,b];});if(mode===1)edges.push(edges[0].slice());const parent=Array.from({length:n},(_,i)=>i);const find=x=>parent[x]===x?x:(parent[x]=find(parent[x]));let merged=0;
  for(const [a,b]of edges){const x=find(a),y=find(b);if(x!==y){parent[x]=y;merged++;}}
  const count=n-merged;
  p.context=`節點編號 0…${n-1}，起初彼此分開，依序加無向連線 ${edges.map(e=>e.join('—')).join('、')}。重複邊與環不增加新的連通性。`;
  p.fields=[number('groups','最後有幾個連通群組？',count,`${n} 個初始群組，只有 ${merged} 次連線接到不同根節點，所以剩 ${count} 組。`,'組'),number('extra','至少再加幾條任意連線，就能連通所有節點？',count-1,`每條新跨群組連線最多減少一組；把 ${count} 組串成樹需要 ${count-1} 條。`,'條')];
  p.hint='畫出每個群組，保留沒有出現在任何邊的孤立節點。';p.data={n,edges};
 }else if(family==='top-k'){
  const k=r(2,4),a=Array.from({length:7},()=>r(1,30)),next=r(1,35),values=a.concat(next).sort((x,y)=>y-x),result=values[k-1];
  p.context=`串流已收到 [${a.join(', ')}]，接著收到 ${next}。要持續查詢第 ${k} 大的值；重複值各算一筆，只保留 ${k} 筆候選。`;
  p.fields=[number('value',`新資料加入後第 ${k} 大是多少？`,result,`由大到小前 ${k} 筆是 [${values.slice(0,k).join(', ')}]，第 ${k} 個是 ${result}。`),choice('heap','候選集合應維持什麼不變量？','0',[`大小最多 ${k} 的 min-heap，根是保留候選中最小的值`,`大小最多 ${k} 的 max-heap，根是保留候選中最大的值`,'只保留目前最大值'],'保留最大的 k 筆時，最小候選是下一個要被淘汰者。每筆更新 O(log k)，候選記憶體 O(k)。')];
  p.hint='把全部資料排序驗算一次；串流實作則只需要快速找到目前候選中「最該淘汰」的那筆。';p.data={a,next,k};
 }else if(family==='amortized'){
  const n=r(9,160);let capacity=1,size=0,copies=0;while(size<n){if(size===capacity){copies+=size;capacity*=2;}size++;}
  p.context=`動態陣列初始容量為 1，連續 append ${n} 次；容量滿時先配置兩倍容量並複製所有舊元素，再寫入新元素。只計擴容複製，普通寫入另計。`;
  p.fields=[number('copies','擴容總共複製幾個舊元素？',copies,`滿容量時複製 1、2、4…直到 ${capacity/2}；幾何和為 ${copies}，不含 ${n} 次普通寫入。`,'個'),choice('cost','單次 append 的最壞成本／整段攤銷成本是？','1',['最壞 Θ(1)／攤銷 Θ(1)','最壞 Θ(n)／攤銷 Θ(1)','最壞 Θ(n)／攤銷 Θ(n)'],'某次擴容會複製全部舊值；整段幾何和加 n 次寫入為 Θ(n)，除以 n 得 Θ(1)。')];
  p.hint='分開記錄「這一次很貴」與「前 n 次總共多貴」。擴容發生在 1、2、4、8… 筆已填滿時。';p.data={n};
 }else if(family==='failure-capacity'){
  const load=r(12,28)*100,rate=r(3,8)*100,limit=[0.5,0.6,0.75][mode],failed=mode===2?2:1,usable=rate*limit,n=Math.ceil(load/usable)+failed;
  p.context=`尖峰 ${load} requests/s。每副本在 100% 使用率時可處理 ${rate} requests/s；為符合延遲目標，故障期間使用率也須 ≤ ${limit*100}%。一次會失去 ${failed} 個副本，其他副本均分流量，沒有共享瓶頸。`;
  p.fields=[number('replicas','至少先部署幾個副本？',n,`每副本允許 ${rate}×${limit}=${usable} requests/s。存活數至少 ceil(${load}/${usable})=${n-failed}，再加 ${failed} 個可能故障副本。`,'個'),number('remaining','照這個配置，故障後剩餘可用容量是多少？',(n-failed)*usable,`存活 ${n-failed} 個 × ${usable} requests/s = ${(n-failed)*usable}。容量取整後再檢查。`,'requests/s')];
  p.hint='先把每副本額定容量乘使用率上限，再決定需要幾個「存活」副本。';p.data={load,rate,limit,failed};
 }else if(family==='error-budget'){
  const requests=r(2,9)*100000,slo=[99,99.5,99.9][mode],budget=Math.round(requests*(100-slo)/100),used=Math.round(budget*(mode===0?0.6:mode===1?1.2:0.9)),rate=mode===1?0.1:0.02,allowed=(100-slo)/100;
  p.context=`一個結算窗共有 ${requests} 次有效請求，成功率 SLO 為 ${slo}%。已發生 ${used} 次失敗；最後一小時的失敗率為 ${rate*100}%。團隊政策：整窗預算耗盡時暫停一般功能發布，保留修復工作。`;
  p.fields=[number('remaining','整窗還剩多少次失敗額度？可以是負數。',budget-used,`預算 ${requests}×${100-slo}%=${budget}；扣除 ${used}，剩 ${budget-used}。`,'次'),number('burn','最後一小時的 burn rate 是多少？',rate/allowed,`burn rate = 實際失敗率／允許失敗率 = ${rate}/${allowed}，約 ${(rate/allowed).toFixed(2)}。這是速率比例。`,'倍',0.01),choice('release','依題目給定政策，現在如何處理一般功能發布？',used>=budget?'1':'0',['整窗預算仍有餘額，按既定發布門檻評估','暫停一般功能發布，優先修復'],'以整窗剩餘預算判斷這條政策；短窗 burn rate 用於預警，不能拿來直接扣除整窗請求數。')];
  p.hint='先算「允許失敗次數」，再算「失敗速度是允許速度的幾倍」，兩者單位不同。';p.source=sources.slo;p.data={requests,slo,budget,used,rate};
 }else if(family==='queue-recovery'){
  const workers=r(3,6),each=r(4,8)*10,service=workers*each,normal=service-r(2,4)*10,burst=service+r(2,5)*20,seconds=r(2,5)*10,initial=r(0,3)*100,backlog=initial+(burst-service)*seconds;
  p.context=`可持久化佇列起初有 ${initial} 件。${workers} 個 worker，每個固定 ${each} jobs/s。尖峰 ${burst} jobs/s 持續 ${seconds} 秒；之後回到 ${normal} jobs/s。忽略啟動時間、故障與容量上限，服務率保持固定。`;
  p.fields=[number('backlog','尖峰結束時積壓多少件？',backlog,`總服務率 ${service} jobs/s；淨增加 (${burst}−${service})×${seconds}，再加原有 ${initial}，共 ${backlog}。`,'件'),number('drain','恢復正常流量後，至少預留幾個完整秒數清空積壓？請向上取整。',Math.ceil(backlog/(service-normal)),`新請求仍持續進來，淨清空速率是 ${service}−${normal}=${service-normal} jobs/s；精確時間為 ${backlog}/${service-normal} 秒，整秒預留需 ceil(${backlog}/${service-normal})=${Math.ceil(backlog/(service-normal))} 秒。`,'秒')];
  p.hint='用「流入 − 完成」更新積壓；恢復後也要先處理持續流入的新工作。';p.data={initial,service,normal,burst,seconds};
 }else if(family==='cache-origin'){
  const qps=r(10,30)*100,hit=r(75,96),cache=r(1,4),origin=r(6,15)*10,keys=r(1,6),perKey=r(8,20),burst=keys*perKey,coalesced=r(0,1)===1,miss=qps*(100-hit)/100,mean=cache+(100-hit)/100*origin;
  p.context=`總流量 ${qps} requests/s，穩定命中率 ${hit}%。每次查快取固定 ${cache} ms；miss 才額外查來源 ${origin} ms。另有 ${burst} 個同時到達的請求，平均分成 ${keys} 個不同的過期 key，每個 key 有 ${perKey} 個請求；全部 miss 在來源回應前發生。${coalesced?'已啟用「每個 key 只允許一個來源讀取，其餘等待」的 request coalescing。':'沒有 request coalescing，每個 miss 都獨立查來源。'}`;
  p.fields=[number('qps','穩定狀態來源需要處理多少 requests/s？',miss,`${qps}×${100-hit}%=${miss}。這是平均 miss 流量。`,'requests/s'),number('mean','穩定狀態平均延遲是多少？',mean,`每個請求都有快取 ${cache} ms；${100-hit}% 再花 ${origin} ms，平均 ${mean} ms。平均值沒有給出 p99。`,'ms'),number('burst','這批同時 miss 會觸發幾次來源讀取？',coalesced?keys:burst,coalesced?`合併以 key 為單位；${keys} 個不同 key 各一次來源讀取，共 ${keys} 次。`:`沒有合併，${keys} 個 key × 每 key ${perKey} 個 miss，共 ${burst} 次來源讀取。`,'次')];
  p.hint='畫出 hit 與 miss 的路徑，兩條都要查快取；再逐個 key 檢查是否合併同時 miss。';p.data={qps,hit,cache,origin,burst,keys,perKey,coalesced};
 }else if(family==='retry-load'){
  const layers=r(2,4),tries=r(2,4),rate=r(10,40),max=tries**layers,one=tries;
  p.context=`呼叫鏈共 ${layers} 層有重試邏輯。下游持續失敗，每層最多嘗試 ${tries} 次（包含第一次），每次上一層重試都重新執行下一層全部嘗試。入口每秒 ${rate} 個原始請求，沒有併發限制。`;
  p.fields=[number('amplification','每個入口請求，最底層最壞收到幾次呼叫？',max,`各層嘗試相乘：${tries}^${layers}=${max}，不是相加。`,'次'),number('centralized',`改成只有入口層嘗試 ${tries} 次後，最底層最壞流量是多少？`,rate*one,`只有一層重試，放大 ${one} 倍；${rate}×${one}=${rate*one}。`,'calls/s'),choice('timeout','若第一次呼叫逾時，能推得哪個結論？','2',['伺服器一定沒執行','業務效果一定已回滾','結果可能未知；對有副作用操作，重試需要穩定冪等鍵或查詢已提交結果'],'逾時只說明回應未按時抵達；副作用可能已提交。重試設計需要把效果去重與回應恢復放在一起。')];
  p.hint='從最底層開始：它每輪被叫幾次？再往上一層乘上嘗試次數。';p.source=sources.retry;p.data={layers,tries,rate};
 }else if(family==='quorum'){
  const n=[3,5,7][mode],w=Math.floor(n/2)+1,rd=r(1,n),alive=n-r(1,Math.floor(n/2)+1),overlap=Math.max(0,w+rd-n);
  p.context=`固定 ${n} 副本，寫入等待 W=${w} 個 ACK，讀取等待 R=${rd} 個回應。讀取會選擇回應中最高版本；先假設一筆已完成的寫入，無並行寫入與成員變更。分割後你所在一側可連到 ${alive} 個副本。`;
  p.fields=[number('overlap','任意一次完成的寫入集合與讀取集合，最少重疊幾個副本？',overlap,`集合大小下界 max(0,W+R−N)=max(0,${w}+${rd}−${n})=${overlap}。`,'個'),choice('availability','目前這側可以完成哪些操作？',alive>=w&&alive>=rd?'0':alive>=w?'1':alive>=rd?'2':'3',['讀、寫都可','只能寫','只能讀','讀、寫都不可'],`可讀要求 ${alive} ≥ R=${rd}；可寫要求 ${alive} ≥ W=${w}。需分別驗算，quorum 交集與當下可用副本數各有角色。`)];
  p.hint='用兩個集合在 N 個位置上最少能重疊多少個來算，再分別檢查讀門檻和寫門檻。';p.data={n,w,rd,alive};
 }else if(family==='critical-path'){
  const auth=r(1,4)*10,a=r(3,9)*10,b=r(3,9)*10,mergeTime=r(1,3)*10,network=r(1,3)*10,total=auth+Math.max(a,b)+mergeTime+network,deadline=total+r(-5,7)*5;
  p.context=`此請求的時間線：先驗證 ${auth} ms，再同時啟動搜尋 ${a} ms 與特徵 ${b} ms；兩者都完成後合併 ${mergeTime} ms，最後傳輸 ${network} ms。這些是本次實測耗時，沒有重疊的其他工作。期限為 ${deadline} ms，剛好等於期限算準時。`;
  p.fields=[number('latency','本次端到端耗時？',total,`串行部分相加，並行等待最慢分支：${auth}+max(${a},${b})+${mergeTime}+${network}=${total} ms。`,'ms'),number('slack','相對期限還有多少餘裕？可以是負數。',deadline-total,`${deadline}−${total}=${deadline-total} ms。這是本次 trace 的餘裕，不是把各服務 p99 相加。`,'ms')];
  p.hint='畫出先後依賴，只有必須前後等待的工作才相加；並行分支取最慢者。';p.data={auth,a,b,mergeTime,network,deadline};
 }else if(family==='kv-admission'){
  const layers=[16,24,32][mode],heads=[4,8,8][mode],dim=64,bytes=2,tokens=r(2,8)*512,perToken=2*layers*heads*dim*bytes,available=r(2,6)*1024*1024*1024,perRequest=perToken*tokens,reserved=Math.floor(available/perRequest);
  p.context=`某推論配置有 ${layers} 層、每層 ${heads} 個 KV heads、每個 head 維度 ${dim}，K 與 V 元素各 ${bytes} bytes。每個請求預留總長 ${tokens} tokens（prompt + 最大新輸出）。扣掉權重與 workspace 後，KV 可用記憶體為 ${available/1024**3} GiB；1 GiB = 2³⁰ bytes。忽略區塊碎片。`;
  p.fields=[number('perToken','每個 token 的 KV 大小？',perToken,`K、V 兩份 × ${layers} 層 × ${heads} heads × ${dim} 維 × ${bytes} bytes = ${perToken} bytes。`,'bytes'),number('admit','按最大長度預留，最多同時准入幾個請求？',reserved,`每請求 ${perToken}×${tokens}=${perRequest} bytes；floor(${available}/${perRequest})=${reserved}。每個請求要連同生成上限預留。`,'個')];
  p.hint='把 K/V、層數、KV heads、維度、每元素 bytes 逐項相乘，再乘每請求預留的 token 數。';p.data={layers,heads,dim,bytes,tokens,available};
 }else if(family==='paired-evaluation'){
  const count=r(6,10),base=Array.from({length:count},()=>r(45,82)),diff=base.map(()=>r(-6,12)),candidate=base.map((x,i)=>x+diff[i]),mean=diff.reduce((a,b)=>a+b,0)/count,meanThreshold=r(1,6)/2,criticalThreshold=r(-1,2),criticalCount=r(2,3),criticalIndices=[];
  while(criticalIndices.length<criticalCount){const index=r(0,count-1);if(!criticalIndices.includes(index))criticalIndices.push(index);}criticalIndices.sort((a,b)=>a-b);
  const criticalChanges=criticalIndices.map(i=>diff[i]),good=mean>=meanThreshold&&criticalChanges.every(d=>d>=criticalThreshold);
  p.context=`同 ${count} 個保留樣本，基準分數 [${base.join(', ')}]，候選分數 [${candidate.join(', ')}]；同位置是同樣本，越高越好。位置從 1 開始，第 ${criticalIndices.map(i=>i+1).join('、')} 筆屬於關鍵安全切片。事先約定這輪實驗門檻：平均配對提升 ≥ ${meanThreshold} 分，且關鍵切片每筆的候選−基準 ≥ ${criticalThreshold} 分，才進下一輪擴大評估。請用未取整的平均值判斷門檻。`;
  p.fields=[number('delta','平均配對提升是多少？四捨五入到小數點後兩位。',mean,`逐筆候選−基準得到 [${diff.join(', ')}]；總和 ${diff.reduce((a,b)=>a+b,0)} ÷ ${count}，平均 ${mean.toFixed(2)}。保留樣本配對關係。`,'分',0.01),choice('decision','依預先約定的門檻，下一步是？',good?'0':'1',['進入下一輪擴大評估','先修正或補實驗，這輪尚未過門檻'],`未取整平均值 ${mean}，門檻為 ${meanThreshold}；關鍵位置 ${criticalIndices.map(i=>i+1).join('、')} 的變化依序為 ${criticalChanges.join('、')}，每筆門檻為 ${criticalThreshold}。兩項都通過才進下一輪擴大評估。`)];
  p.hint='逐筆相減後再除以樣本數，同時按題目位置找出關鍵切片。把平均門檻與切片門檻分別驗算。';p.data={base,candidate,diff,criticalIndices,meanThreshold,criticalThreshold};
 }else if(family==='retry-ledger'){
  const amount=r(2,9)*100,calls=r(2,6),atomic=r(0,1)===1,crashes=r(1,calls-1);
  p.context=atomic?`扣款 ${amount} 元的同一訂單，${calls} 次請求都帶相同冪等鍵 k。資料庫以單一交易原子寫入「k 的唯一紀錄＋扣款＋結果」，重送時查回既有結果。第一次交易已提交，但 ACK 遺失。`:`扣款 ${amount} 元的同一訂單，${calls} 次請求都帶相同鍵 k。程式先扣款，再用另一個交易寫入去重紀錄。請求按順序執行；前 ${crashes} 次都在扣款提交後、寫去重紀錄前崩潰，第 ${crashes+1} 次才完整完成並留下去重紀錄，之後請求讀取既有結果。`;
  p.fields=[number('effects','所有請求結束後，實際扣款總額？',atomic?amount:(crashes+1)*amount,atomic?`第一次已原子提交效果與 k，後續 ${calls-1} 次讀既有結果，總扣 ${amount}。`:`前 ${crashes} 次的扣款已發生但沒有 k，第 ${crashes+1} 次再扣 ${amount} 後才留下 k；後續重送讀到 k。共 ${crashes+1} 次業務效果，總扣 ${(crashes+1)*amount}。`,'元'),choice('fix','要維持同一鍵只有一次業務效果，關鍵條件是？','1',['收到 ACK 才記錄鍵','去重鍵、業務效果與可恢復結果在同一原子提交中','客戶端永遠不要重送'],'把效果與去重分成兩個提交，中間就有崩潰窗口；原子提交讓重送可安全查回已發生的結果。')];
  p.hint='沿時間線標出每個已提交的資料庫效果，再看崩潰時去重紀錄是否也已提交。';p.source=sources.retry;p.data={amount,calls,atomic,crashes};
 }
 if(!p.fields.length)generateExtended(p,r);
 p.taskKind=p.taskKind||(p.fields.some(f=>f.type==='sequence'&&f.rule!=='exact')?'構造':p.fields.some(f=>f.type==='sequence')?'狀態追蹤':'推導與決策');
 return p;
}

function generateExtended(p,r){
 const mode=p.mode,family=p.id.split(':')[1];
 if(family==='linked-rewire'){
  const n=r(5,9),nodes=Array.from({length:n},(_,i)=>String.fromCharCode(65+i)),values=nodes.map(()=>r(1,4));let out=[...nodes];
  const left=r(1,n-3),right=r(left+1,n-1),removed=r(1,n-2);
  if(mode===0){out=nodes.slice(0,left).concat(nodes.slice(left,right+1).reverse(),nodes.slice(right+1));p.context=`單向串列 ${nodes.join(' → ')} → null。反轉索引 ${left} 到 ${right}（含兩端），其餘連結維持相同節點。索引從 0 起算。`;}
  else if(mode===1){for(let i=0;i+1<n;i+=2)[out[i],out[i+1]]=[out[i+1],out[i]];p.context=`串列 ${nodes.join(' → ')} → null。每兩個相鄰節點交換連結，最後落單的節點留在原尾端。`;}
  else{out.splice(removed,1);p.context=`節點身分與值依序為 ${nodes.map((x,i)=>x+'('+values[i]+')').join(' → ')}。只刪掉節點 ${nodes[removed]}，相同 value 的其他節點仍要保留。`;}
  p.fields=[sequence('order','從新 head 走到 null，依序經過哪些節點 ID？',out,`走訪結果為 ${out.join(' → ')}。ID 代表節點身分，值相等的節點仍須分別保留。`),choice('repair','逐節點反轉時，哪一組操作不會遺失原本剩餘串列？','1',['curr.next = prev；curr = curr.next','next = curr.next；curr.next = prev；prev = curr；curr = next','prev = curr；curr.next = prev；curr = curr.next'],'改寫 curr.next 前先保存原 next；否則下一步會走回已反轉區段或形成自環。')];
  p.hint='用節點 ID 畫箭頭，不用 value 代替身分。每次改線前，找出剩餘未處理串列的入口。';p.data={nodes,values,left,right,removed,mode};
 }else if(family==='monotonic-frontier'){
  const a=Array.from({length:r(6,9)},()=>r(1,9)),k=r(2,4);let out;
  if(mode<2){out=a.map((x,i)=>{const j=a.findIndex((v,j)=>j>i&&(mode===0?v>x:v>=x));return j;});p.context=`輸入 [${a.join(', ')}]，對每個位置找右側第一個${mode===0?'嚴格更大':'大於或等於'}的值之索引；索引從 0 起，找不到填 -1。`;}
  else{out=Array.from({length:a.length-k+1},(_,i)=>Math.max(...a.slice(i,i+k)));p.context=`輸入 [${a.join(', ')}]，視窗長度 ${k}，每次向右移一格。請依視窗順序輸出最大值。`;}
  p.fields=[sequence('values','依輸入順序填入完整結果，以逗號分隔。',out,`結果是 [${out.join(', ')}]。逐位置暴力掃描可以獨立驗算單調結構的輸出。`),choice('condition',mode===2?'視窗單調佇列為何保存索引？':'新值 v 進來時，哪些尚未找到答案的位置可以出棧？',mode===0?'0':mode===1?'1':'2',['棧頂值 < v','棧頂值 ≤ v','用索引淘汰已離開視窗的候選'],mode===2?'數值相等也可能在不同時間離開視窗；索引讓有效範圍可以檢查。':`題目要找${mode===0?'嚴格更大，所以相等不結案':'至少相等，所以相等也結案'}。比較式必須跟輸出契約一致。`)];
  p.hint='先替一個位置向右找答案，再檢查相等值與落單尾端。';p.data={a,k,mode};
 }else if(family==='backtrack-state'){
  const a=[r(1,4),r(5,8),r(9,12)],n=r(3,5);let count,context,fix,choices,explanation;
  if(mode===0){const items=Array(n).fill(a[0]).concat([a[1],a[1]]);count=(n+2)*(n+1)/2;context=`值的多重集合為 [${items.join(', ')}]。列出所有不同的完整排列；相同值不因原索引不同而算新答案。`;fix='0';choices=['同一深度跳過已選過的相同值，返回時撤銷 used 與 path','排序後把所有重複值永久刪掉','只用 path 的長度判斷某值是否使用過'];explanation='同一層去重只合併相同分支；保留每個值的數量，才能生成完整多重集合排列。';p.data={items,mode};}
  else if(mode===1){const target=a[0]+a[2],values=[...a,a[0]];count=0;for(let mask=0;mask<16;mask++)if(sum(values.filter((_,i)=>mask&(1<<i)))===target)count++;context=`以索引區分元素 [${values.join(', ')}]，每個索引最多用一次，找總和 ${target} 的子集合。空集合也需依相同總和規則判斷。`;fix='1';choices=['每層重新從索引 0 開始選','選 i 後下一層只考慮 i+1 以後','相等值只保留一個索引'];explanation='遞增索引讓每個索引子集合只走一次；相等值位於不同索引，仍可能構成不同答案。';p.data={values,target,mode};}
  else{const target=r(2,7),a0=target+r(1,5),values=[a0,target-a0];count=1;context=`子集合搜尋輸入 [${values.join(', ')}]，目標 ${target}。程式在選入第一個元素後因目前總和 > target 立即剪枝。`;fix='2';choices=['保留剪枝，因為 target 是正數','只要把輸入由大到小排即可保留原剪枝','移除這條無條件剪枝，或以剩餘可達上下界判斷'];explanation=`後面的 ${values[1]} 能把 ${values[0]} 拉回 ${target}；正數專用的單調剪枝在負數輸入失效。`;p.data={values,target,mode};}
  p.context=context;p.fields=[number('count',mode===2?'被錯誤剪掉、總和等於目標的子集合有幾個？':'符合定義的不同答案有幾個？',count,mode===0?`選出兩個 ${a[1]} 的位置，共 C(${n+2},2)=${count}。`:`枚舉每個索引選或不選，符合總和者共 ${count} 組。`),choice('fix','哪個分支規則保留正確的搜尋空間？',fix,choices,explanation)];p.hint='把答案的身分說清楚：是值的序列，還是索引集合？逐分支記下選擇與撤銷。';
 }else if(family==='differential-witness'){
  const max=r(4,8),target=r(1,8),bug=['max-zero','lis-equality','positive-prune'][mode],example=mode===0?[-r(1,9)]:mode===1?[r(1,8),0]:[target+2,-2];if(mode===1)example[1]=example[0];
  p.context=mode===0?`非空最大連續子陣列的程式把 best 初始化為 0，並允許回傳空集合的和。構造 1 到 ${max} 個整數、每個介於 -20 到 20 的輸入，讓它回傳的 0 與非空正解不同。`:mode===1?`嚴格遞增子序列的程式把條件 a[j] < a[i] 寫成 a[j] ≤ a[i]。構造 2 到 ${max} 個介於 -20 到 20 的非遞減整數，使錯誤程式的答案比正解大。`:`子集合目標為 ${target}，程式看到目前總和 > target 就立刻剪枝。構造恰好兩個 -20 到 20 的整數：選入第一個時觸發錯誤剪枝，兩個一起選卻剛好達到目標。`;
  p.fields=[sequence('witness','輸入你構造的反例；任何符合條件且能觸發錯誤的答案都接受。',example,`一個可驗算的反例是 [${example.join(', ')}]。評測會執行題目中的語意條件，並接受其他有效反例。`,'counterexample',{bug,min:mode===0?1:2,max:mode===2?2:max,target}),choice('cause','這個反例打破哪個假設？',String(mode),['空集合與非空答案混用','嚴格比較與允許相等混用','剩餘元素只能增加總和'],['非空問題的初始最佳值要來自合法非空候選，例如第一個元素。','嚴格遞增序列中，相同值不能延長長度。','加入負數可能讓目前超標的總和重新回到目標。'][mode])];
  p.hint='挑最小能讓錯誤分支被執行的資料，再手算規格要求的輸出。';p.taskKind='構造反例';p.data={mode,target,max};
 }else if(family==='difference-boundary'){
  const n=r(5,9),updates=Array.from({length:3},()=>{const l=r(0,n-2);return [l,r(l,n-1),r(-4,7)];}),a=Array(n).fill(0);for(const[l,h,d]of updates)for(let i=l;i<=h;i++)a[i]+=d;
  const diff=[a[0],...a.slice(1).map((x,i)=>x-a[i]),-a.at(-1)];
  p.context=`長度 ${n} 的陣列初始全為 0。依序執行閉區間加值 ${updates.map(([l,h,d])=>`[${l},${h}] += ${d}`).join('；')}。差分使用長度 n+1 的陣列，最後一格是邊界哨兵。`;
  p.fields=[sequence('values',mode===1?'輸出最終差分陣列，包含索引 n 的哨兵。':'輸出全部更新後的原陣列。',mode===1?diff:a,`還原陣列為 [${a.join(', ')}]，含哨兵的差分為 [${diff.join(', ')}]。每個區間加值在 left 開始、right+1 結束。`),choice('repair','若把 diff[right+1] -= delta 寫成 diff[right] -= delta，會出現什麼錯誤？','1',['區間左端多加一次','區間右端未收到這筆加值','只有 right=n−1 才會錯'],'在 right 位置先把增量取消，prefix 還原時該位置已失去應有的增量。')];
  p.hint='先用小陣列逐格更新一次，再比較差分的 prefix 還原。';p.data={n,updates,a,diff,mode};
 }else if(family==='stable-order'){
  const rows=Array.from({length:r(6,9)},(_,i)=>({id:String.fromCharCode(65+i),key:r(1,3),secondary:r(1,3)}));
  const sorted=[...rows].sort((a,b)=>mode===1?b.key-a.key:mode===2?a.key-b.key||a.secondary-b.secondary:a.key-b.key);
  p.context=`原始順序為 ${rows.map(x=>`${x.id}(priority=${x.key}, time=${x.secondary})`).join('、')}。${mode===2?'先按 priority 升冪，再按 time 升冪，兩者都相同時保留原順序':`依 priority ${mode===1?'降':'升'}冪排序，相同 priority 保留原順序`}。`;
  p.fields=[sequence('order','輸出排序後的 ID 順序。',sorted.map(x=>x.id),`穩定的結果為 ${sorted.map(x=>x.id).join(', ')}。相同排序鍵的紀錄維持原輸入次序。`),choice('fix','用穩定排序完成 priority 為主、time 為次的兩階段排序，正確順序是？','1',['先 priority，再 time','先 time，再 priority','任意順序都相同'],'最後一次穩定排序決定主鍵；在相同主鍵區內保留先前的次鍵順序。')];
  p.hint='先把相同 priority 分成群組，再處理題目要求的次鍵。';p.data={rows,mode};
 }else if(family==='integer-reasoning'){
  if(mode===0){const a=r(2,18),m=r(5,23),g=gcd(a,m);let inv=-1;for(let i=0;i<m;i++)if(a*i%m===1){inv=i;break;}
   p.context=`模數 m=${m}、a=${a}。找 x∈[0,m) 使 a×x ≡ 1 (mod m)，若不存在回傳 -1。`;
   p.fields=[number('gcd','gcd(a,m) 是多少？',g,`Euclid 重複取餘數可得 gcd(${a},${m})=${g}。`),number('inverse','模反元素 x 是多少？',inv,inv<0?`公因數 ${g} 不能整除 1，所以沒有反元素。`:`${a}×${inv} mod ${m}=1；gcd=1，反元素存在且在此範圍唯一。`)];p.data={a,m,g,mode};
  }else if(mode===1){const n=r(25,150),terms=[];for(let d=5;d<=n;d*=5)terms.push(Math.floor(n/d));p.context=`要算 ${n}! 的十進位尾端 0。程式只回傳 floor(n/5)，沒有直接展開階乘。`;p.fields=[number('zeros','正確的尾端 0 有幾個？',sum(terms),`${terms.join(' + ')} = ${sum(terms)}。25、125 等數含不只一個因數 5。`),number('missing','原程式少算幾個？',sum(terms)-terms[0],`少了 5²、5³… 的額外因數，合計 ${sum(terms)-terms[0]}。`)];p.data={n,mode};
  }else{const a=r(2,9),e=r(5,15),m=r(7,31);let ans=1;for(let i=0;i<e;i++)ans=ans*a%m;p.context=`計算 ${a}^${e} mod ${m}。中間值可逐次取模；指數以二進位平方乘法處理。`;p.fields=[number('residue','餘數是多少？',ans,`從 1 開始每步乘 ${a} 再 mod ${m}，可獨立驗算得到 ${ans}。`),choice('rule','為何每步取模仍保留最終答案？','0',['乘法與同餘相容：(ab) mod m = ((a mod m)(b mod m)) mod m','因為模數必須是質數','因為指數必須是偶數'],'同餘與整數乘法相容，不要求質數模數；這讓中間數值維持有限。')];p.data={a,e,m,mode};}
  p.hint='模運算先看整除與餘數；階乘尾零則數每一個因數 5 的來源。';
 }else if(family==='prefix-fallback'){
  const alphabet='abcd',a=alphabet[r(0,3)]+alphabet[r(0,3)],repeat=r(2,4),tail=Array.from({length:r(1,3)},()=>alphabet[r(0,3)]).join(''),pattern=a.repeat(repeat)+tail,text=a.repeat(repeat+1)+tail+a.repeat(repeat)+tail,pi=prefixTable(pattern),matches=[];
  for(let i=0;i+pattern.length<=text.length;i++)if(text.slice(i,i+pattern.length)===pattern)matches.push(i);
  p.context=mode===2?`文字為 ${text}，pattern 為 ${pattern}。索引從 0 起，重疊匹配都要列出。`:`pattern 為 ${pattern}。pi[i] 表示 pattern[0…i] 的最長「真前綴且同時為後綴」長度。`;
  p.fields=[sequence('values',mode===2?'輸出所有匹配起點；沒有則填「無」。':'輸出完整 pi 陣列。',mode===2?(matches.length?matches:'無'):pi,mode===2?`逐起點核對字串，匹配起點為 ${matches.length?matches.join(', '):'無'}。`:`逐前綴枚舉真 border，得到 [${pi.join(', ')}]。`),choice('fallback','已匹配 j>0 個字元後失配，下一個候選 j 是？','1',['j−1','pi[j−1]','pi[j]','0，永遠從頭開始'],'pi[j−1] 是已匹配區段的最長真 border；它保留已知能重用的字元，文字指標不倒退。')];p.hint='對每個前綴，列出比它短的字首與字尾，找出最長相同者。';p.data={pattern,text,mode};
 }else if(family==='sampling-bias'){
  const n=r(5,20),t=r(2,n-1);
  if(mode===0){p.context=`串流到第 ${n} 筆時結束，只保留一個樣本。第 t 筆以 1/t 機率取代目前樣本；每次隨機選擇獨立。追蹤第 ${t} 筆資料。`;p.fields=[number('probability','第 t 筆最後留下的機率？可填小數。',1/n,`第 ${t} 筆先以 1/${t} 入選，之後存活機率為 ${t}/${t+1} × … × ${n-1}/${n}，相消後為 1/${n}。`,'',0.00001),choice('fix','若改成固定 1/2 機率取代，哪個方向會偏？','1',['較早的資料較容易留下','較晚的資料較容易留下','每筆仍同機率'],'越早的資料需要經過更多次 1/2 的存活試驗，因此較晚項目機率更高。')];p.data={n,t,mode};
  }else if(mode===1){const size=r(3,5),paths=size**size;let permutations=1;for(let i=2;i<=size;i++)permutations*=i;p.context=`錯誤洗牌對 ${size} 個位置各做一次：每次均勻從全部 ${size} 個位置選交換對象。所有選擇序列等機率。`;p.fields=[number('paths','等機率的隨機選擇序列有幾條？',paths,`${size} 次，每次 ${size} 選一，共 ${size}^${size}=${paths}。`),number('remainder','路徑數除以排列數 n! 的餘數？',paths%permutations,`${paths} mod ${permutations}=${paths%permutations}；非零表示無法把所有等機率路徑平均分給全部排列。`),choice('repair','Fisher–Yates 到索引 i 時應抽哪個範圍？','0',['0…i 均勻抽一個','0…n−1 均勻抽一個','0…i−1，排除自己'],'從尚未固定的位置 0…i 均勻選擇，包含自己，才能讓每個剩餘元素都有相同機率。')];p.data={size,mode};
  }else{const weights=[r(1,5),r(1,5),r(1,5)],total=sum(weights),draw=r(0,total-1),selected=draw<weights[0]?0:draw<weights[0]+weights[1]?1:2;p.context=`A、B、C 權重依序 ${weights.join(', ')}。均勻抽整數 x∈[0,${total})，用相鄰半開區間按權重長度分配；本次 x=${draw}。`;p.fields=[number('selected','選到的索引？A=0、B=1、C=2。',selected,`累積邊界為 0、${weights[0]}、${weights[0]+weights[1]}、${total}；x=${draw} 落在索引 ${selected} 的半開區間。`),number('probability','B 被選到的機率？',weights[1]/total,`B 佔 ${weights[1]} 個等機率整數，共 ${total} 個，所以機率 ${weights[1]}/${total}。`,'',0.00001)];p.data={weights,draw,mode};}p.hint='每條隨機路徑的機率與同一結果有幾條路徑，要分開數。';
 }else if(family==='range-update'){
  const n=16,a=Array.from({length:n},()=>r(-3,9)),index=r(1,n),delta=r(-4,7),right=r(index,n),visited=[];let result;
  if(mode===0){for(let i=index;i<=n;i+=i&-i)visited.push(i);result=sum(a.slice(0,right))+delta;p.context=`1-based Fenwick tree 對應原陣列 [${a.join(', ')}]。把第 ${index} 格增加 ${delta}，再查前 ${right} 格總和。`;}
  else if(mode===1){for(let i=right;i>0;i-=i&-i)visited.push(i);result=sum(a.slice(0,right));p.context=`1-based Fenwick tree 對應 [${a.join(', ')}]。查詢 prefix(${right})，每次讀 tree[i] 後令 i -= lowbit(i)。`;}
  else{for(let i=index;i<=right;i++)visited.push(i);result=sum(a.slice(index-1,right))+(right-index+1)*delta;p.context=`Segment tree 的一個節點恰好代表閉區間 [${index},${right}]。原陣列 [${a.join(', ')}]，整段每格增加 ${delta}。節點保存 sum 與 lazy-add。`;}
  p.fields=[sequence('visited',mode===2?'這個節點代表哪些原陣列索引？':'依序會讀或更新哪些 tree 索引？',visited,mode===2?`閉區間含 ${right-index+1} 格。`:`lowbit 每次清除或跨過最低有效位，索引依序為 ${visited.join(', ')}。`),number('sum',mode===2?'加值後此節點 sum 應是多少？':'查詢回傳的總和是多少？',result,mode===2?`原區間和 ${sum(a.slice(index-1,right))} + 長度 ${right-index+1} × ${delta} = ${result}；lazy 標記只加 ${delta}。`:`直接對原陣列相應範圍求和，可獨立驗算為 ${result}。`)];p.hint='Fenwick 的更新走父區段，prefix 查詢拆掉末端區段；lazy sum 要乘涵蓋長度。';p.data={n,a,index,delta,right,mode};
 }else if(family==='sweep-geometry'){
  if(mode===1){const o=[r(-4,4),r(-4,4)],a=[o[0]+r(1,6),o[1]+r(-3,4)],b=[o[0]+r(-3,6),o[1]+r(-4,6)],cross=(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);p.context=`O=(${o})，A=(${a})，B=(${b})。沿 O→A 前進，使用整數叉積判斷 B 在哪側。`;p.fields=[number('cross','cross(O,A,B) 是多少？',cross,`(${a[0]}−${o[0]})(${b[1]}−${o[1]}) − (${a[1]}−${o[1]})(${b[0]}−${o[0]}) = ${cross}。`),choice('side','B 在哪側？',cross>0?'0':cross<0?'1':'2',['左側','右側','共線'],'叉積的符號提供方向；共線時是否位於線段內還要比較端點範圍。')];p.data={o,a,b,mode};
  }else{const intervals=Array.from({length:4},()=>{const l=r(0,10);return[l,l+r(1,5)];}),point=r(0,14),covered=new Set();for(const[l,h]of intervals)for(let i=l;i<h;i++)covered.add(i);const active=intervals.filter(([l,h])=>l<=point&&point<h).length;p.context=`整數端點的半開區間 ${intervals.map(x=>'['+x+')').join('、')}。求聯集長度，並觀察時間 t=${point}。相鄰端點只接觸，不算重疊持續時間。`;p.fields=[number('length','聯集總長度？',covered.size,`把相鄰整數間的單位小段只計一次，共 ${covered.size}。重疊區域不可重複累加。`),number('active','此時間同時活躍的區間數？',active,`依 left ≤ ${point} < right 檢查，有 ${active} 段仍活躍。`),choice('tie','同一時刻有結束與開始事件，查詢該時刻活躍集合時如何處理？','1',['保留已結束區間，延後到下一時刻移除','移除結束區間並加入開始區間後查詢','兩者都忽略'],'半開區間包含開始、不包含結束；同一時間點先套用該時間全部端點變化。')];p.data={intervals,point,mode};}p.hint='區間先定義端點是否包含；幾何先平移到 O，再計算整數叉積。';
 }else if(family==='adversarial-state'){
  const moves=mode===0?[1,2,3]:mode===1?[1,3,4]:[2,3],n=r(7,25),win=winningStates(n,moves),good=moves.filter(m=>m<=n&&!win[n-m]);
  p.context=`桌上 ${n} 顆石子，每次可拿 ${moves.join('、')} 顆。無合法步驟者輸，兩人都採最優策略。狀態只由剩餘石子數決定。`;
  p.fields=[number('winning','這是必勝狀態填 1，必敗填 0。',win[n]?1:0,`從剩 0 顆向上建立狀態；存在一步走到必敗狀態即必勝。win[${n}]=${win[n]}。`),good.length?sequence('move','構造一個必勝首步，填拿走的顆數；任何有效首步都接受。',[good[0]],`可拿 ${good.join('、')} 顆，分別把對手送到必敗狀態。`,'winning-move',{n,moves}):choice('move','沒有必勝首步時，最優對手如何回應合法移動？','1',['至少有一步會讓對手必敗','每個合法後繼都是對手的必勝狀態','隨便挑最大步伐就一定贏'],'必敗狀態的每個合法後繼均為必勝；必勝狀態至少有一個必敗後繼。')];
  p.hint='不要只問拿最多是否划算；列出每個後繼，問對手是否有必勝回應。';p.data={moves,n,mode};
 }else if(family==='execution-order'){
  const initial=r(1,30),delta=r(1,6);
  if(mode!==2){p.context=`共享 x=${initial}。執行緒 A、B 各做一次「讀 x 到本地變數，再寫回本地值+${delta}」。事件 Ar、Aw、Br、Bw 分別代表讀／寫；同一執行緒必須先讀後寫。${mode===1?'排程器可在任何兩個事件之間切換執行緒。':''}`;p.fields=[sequence('schedule','構造只增加一次 delta 的遺失更新順序；以事件代號填四項。',['Ar','Br','Aw','Bw'],`Ar, Br, Aw, Bw 是一個有效見證：兩次讀到 ${initial}，兩次都寫入 ${initial+delta}。其他符合局部先後且產生相同錯誤的交錯也接受。`,'lost-update',{initial,delta}),number('expected','若兩次更新各自原子完成，最後 x 是多少？',initial+2*delta,`序列化兩次加法，${initial}+2×${delta}=${initial+2*delta}。`)];
  }else{const amounts=[r(5,20),r(5,20)],tags=r(2,4);p.context=`訂單 A 有兩筆明細，金額 ${amounts.join('、')}，另有 ${tags} 筆標籤。SQL 先將明細和標籤都依 order_id JOIN，再 SUM(amount)。每個明細會配上每個標籤。`;p.fields=[number('wrong','這個 JOIN 後的 SUM 會得到多少？',sum(amounts)*tags,`${amounts.length} 個明細各重複 ${tags} 次，總額 ${sum(amounts)}×${tags}。`),number('correct','訂單的正確總額是多少？',sum(amounts),`先在明細表按 order_id 聚合，合計 ${sum(amounts)}，再與標籤關聯。`),choice('repair','可保留不同明細相同金額的正確修正是？','1',['SUM(DISTINCT amount)','各子表先按需要的粒度聚合，再 JOIN','JOIN 後只取第一列'],'DISTINCT 金額會錯刪不同明細的相同金額；聚合粒度要與一列所代表的實體一致。')];p.data={amounts,tags,mode};}
  p.hint='把每一次讀到的版本記在執行緒旁邊；JOIN 則畫出每一筆原始資料被配對幾次。';p.data=p.data||{initial,delta,mode};p.taskKind=mode===2?'除錯':'構造執行序';
 }else if(family==='subset-transfer'){
  const values=Array.from({length:mode===2?10:8},()=>r(-5,15)),chosen=[r(0,2),r(3,5),r(6,7)],target=sum(chosen.map(i=>values[i])),valid=[];
  for(let mask=1;mask<2**values.length;mask++){const indices=values.map((_,i)=>i).filter(i=>mask&(1<<i));if(sum(indices.map(i=>values[i]))===target&&(mode!==1||indices.length===3))valid.push(indices);}
  valid.sort((a,b)=>a.length-b.length);const count=mode===1?3:valid[0].length;
  p.context=`輸入 [${values.join(', ')}]，索引從 0 起，每個索引最多選一次，總和目標 ${target}。${mode===1?'恰好選三個索引。':'至少選一個索引，並使所選數量最少。'}${mode===2?'資料量放大時可拆成兩半，配對互補的子集合總和。':''}`;
  p.fields=[number('count','符合限制的最少索引數？',count,`枚舉小輸入的所有非空子集合後，最少需要 ${count} 個索引。`),sequence('indices','交出一組符合該數量與目標總和的索引；順序不限。',valid.find(x=>x.length===count),`其中一組為 ${valid.find(x=>x.length===count).join(', ')}；評測以原陣列值重新求和，接受所有有效組合。`,'subset',{values,target,count})];p.hint='先檢查一個元素能否達到，再找兩個、三個。拆半法把每半部的和連同原索引保存。';p.data={values,target,count,mode};p.taskKind='構造解';
 }else if(family==='ai-algorithm'){
  if(mode===0){const q=[r(-2,4),r(-2,4)],docs=Array.from({length:5},(_,i)=>({id:String.fromCharCode(65+i),v:[r(-3,5),r(-3,5)]})),k=r(2,3),scored=docs.map(d=>({...d,score:sum(d.v.map((x,i)=>x*q[i]))})).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));p.context=`查詢向量 q=[${q}]。文件向量 ${docs.map(d=>d.id+'=['+d.v+']').join('；')}。以內積降冪取前 ${k} 個，相同分數按 ID 字母順序。`;p.fields=[sequence('ids','輸出精確 top-k ID。',scored.slice(0,k).map(x=>x.id),`內積 ${scored.map(x=>x.id+'='+x.score).join('、')}，先依分數，再依平手規則取 ${k} 個。`),choice('metric','若改要求 cosine similarity，還需要哪個步驟？','1',['只把 q 排序','以向量長度正規化，並定義零向量規則','所有分數一律加 1'],'內積同時受到方向與長度影響；cosine 需除以兩向量範數，零向量要另定規格。')];p.data={q,docs,k,mode};
  }else if(mode===1){const weights=[r(25,40),r(15,24),r(7,14),r(2,6)],total=sum(weights),threshold=[0.6,0.75,0.9][r(0,2)],ids=['A','B','C','D'];let running=0,count=0;while(running/total<threshold)running+=weights[count++];p.context=`四個 token A、B、C、D 的未正規化機率權重為 ${weights.join(', ')}，已由大到小排序。top-p 門檻為 ${threshold}，取累積機率至少達到 p 的最短前綴。`;p.fields=[sequence('ids','哪些 token 被保留？依原排序填 ID。',ids.slice(0,count),`權重總和 ${total}；最短前綴累積 ${running}/${total} ≥ ${threshold}，保留 ${count} 個。`),number('normalized','篩選後 A 的重新正規化機率？',weights[0]/running,`只在保留集合內重新除以權重和 ${running}，得到 ${weights[0]}/${running}。`,'',0.00001)];p.data={weights,threshold,mode};
  }else{const repeats=r(2,5),tokens='ab'.repeat(repeats).split(''),out=Array(repeats).fill('ab');p.context=`tokens=[${tokens.join(', ')}]。套用一次 pair 規則 a+b → ab，由左到右、互不重疊地合併；本輪不再把新 token 與鄰居重新合併。`;p.fields=[sequence('tokens','輸出這輪結束後的 token 序列。',out,`每個相鄰 a,b 合成一個 ab，共 ${repeats} 個；一輪操作先固定使用規則。`),number('pairs','原序列中 b,a 這個相鄰 pair 出現幾次？',repeats-1,`相鄰的 ab 區塊之間各有一個 b,a，${repeats} 個區塊共有 ${repeats-1} 個邊界。`)];p.data={tokens,mode};}
  p.hint='先明確寫出排名指標、正規化分母與平手規則，再逐項計算。';
 }
 if(family==='durable-accept'){
  const job=r(100,999),nodes=mode===0?['S','Q','A','R','D']:mode===1?['T','O','A','P','D']:['C','E','A','N'],edges=mode===0?[['S','Q'],['Q','A'],['Q','R'],['R','D']]:mode===1?[['T','O'],['O','A'],['O','P'],['P','D']]:[['C','E'],['E','A'],['E','N']];
  let description=mode===0?'S=原件持久化，Q=可恢復的任務紀錄持久化，A=回覆已接受，R=結果持久化，D=標記完成':mode===1?'T=準備業務變更，O=原子提交業務與 outbox，A=回覆成功，P=relay 送達，D=消費端完成效果':'C=準備內容，E=持久化可恢復任務，A=回覆已接受，N=供應商收到通知';
  const extra=r(1,3),edgeText=[];for(let i=0;i<extra;i++){const id='X'+(i+1),position=r(0,nodes.length-2),before=nodes[position],after=nodes[position+1];nodes.splice(position+1,0,id);edges.push([before,id],[id,after]);description+=`，${id}=第 ${i+1} 項產品必要檢查`;edgeText.push(`${id} 必須在 ${before} 後、${after} 前`);}
  const serial=r(0,1)===1;if(serial){const effect=mode===0?'R':mode===1?'P':'N';edges.push(['A',effect]);edgeText.push(`worker 在回覆 A 後才可開始 ${effect}`);}
  // The displayed dependency contract is the assessment input; topological evaluation accepts every valid ordering.
  const order=[];while(order.length<nodes.length){const candidate=nodes.find(n=>!order.includes(n)&&edges.filter(e=>e[1]===n).every(e=>order.includes(e[0])));if(!candidate)throw new Error('Invalid generated dependency order');order.push(candidate);}
  p.context=`持久化表示程序重啟後仍能讀回資料；「已接受」承諾工作可恢復，「完成」則承諾結果已備妥。工作 ${job} 的事件：${description}。必要先後關係 ${edges.map(e=>e.join('→')).join('、')}。除此之外的事件可以並行；請排出一個可執行的完整順序。`;
  p.fields=[sequence('order','構造一個合法的完整事件順序；每個代號使用一次。',order,`合法順序需滿足 ${edges.map(x=>x.join(' → ')).join('、')}；彼此無依賴的事件可交換。`,'topological',{nodes,edges}),choice('crash','已回覆接受後，程序重啟，哪份狀態支撐恢復？','1',['原程序的記憶體 queue','接受前已提交的持久化任務／outbox','瀏覽器的載入動畫'],'恢復工作從已持久化的任務狀態取得；成功回覆的位置要對應使用者收到的完成承諾。')];p.hint='把箭頭當成先做完才能往下的條件。例如先保存訂單，再回覆訂單已受理；程序重啟後，工作者從已保存的任務紀錄（outbox）接續。先找沒有前置條件的事件，再逐個放入。';p.data={nodes,edges,mode};p.taskKind='構造執行序';
 }else if(family==='storage-recovery'){
  if(mode===0){const base=r(20,80),a=r(2,20),b=r(2,20),c=r(2,20);p.context=`頁面最後已刷入磁碟的餘額為 ${base}。WAL 中依序有 T1:+${a}, COMMIT T1；T2:−${b}（沒有 COMMIT）；T3:+${c}, COMMIT T3。題目模型以 redo-only 已提交交易復原；commit 回覆前日誌均已持久化。`;p.fields=[number('balance','復原後可見餘額？',base+a+c,`只重做已提交的 T1、T3，${base}+${a}+${c}=${base+a+c}；T2 未提交。`),choice('order','要讓已回覆提交的資料在崩潰後可恢復，哪個順序符合此模型？','0',['先持久化對應 WAL 與 commit，再回覆提交','先回覆提交，等下一次批次再寫日誌','只要更新記憶體頁面就回覆'],'回覆提交之前，持久化日誌必須足以重建已承諾的效果。')];p.data={base,a,b,c,mode};
  }else if(mode===1){const v=r(10,30),old=r(1,9),newer=r(31,50);p.context=`LSM 查詢 key K。最高序號的新 memtable 有 (K,seq=${newer}, tombstone)；L0 有 (K,seq=${v},value=7)；L1 有 (K,seq=${old},value=3)。讀取最新狀態，沒有 snapshot 讀者。`;p.fields=[choice('read','此時 K 的查詢結果？','2',['7','3','不存在'],'最高序號的 tombstone 代表刪除，必須遮蔽較舊層的值。'),choice('compact','何時可以在 compaction 丟掉這個 tombstone？','1',['只要 tombstone 已經存在一秒','已涵蓋可能含舊值的所有相關層，且沒有需要舊版本的讀者','只要任一層找不到 K'],'過早丟掉 tombstone 會讓更舊層的值重新出現。題目的無 snapshot 條件移除了舊讀者的保留需求。')];p.data={v,old,newer,mode};
  }else{const height=r(3,5),rows=r(200,800),perPage=r(20,50),cached=r(0,height-1),pages=Math.ceil(rows/perPage);p.context=`B+ tree 從 root 到第一個 leaf 共 ${height} 層，前 ${cached} 層已快取。範圍查詢命中 ${rows} 筆，leaf 每頁最多 ${perPage} 筆，起點剛好在第一頁開頭。後續 leaf 用鏈結依序讀。`;p.fields=[number('reads','本次至少讀取幾個未快取頁？',height-cached-1+pages,`定位第一頁的內部節點讀取 ${height-cached-1} 次，加 ${pages} 個 leaf 頁，共 ${height-cached-1+pages}；第一個 leaf 只算一次。`),choice('access','為什麼不用每筆重新從 root 查找？','1',['因為每個值都一定在同一頁','有序 leaf 鏈結可繼續向右掃描範圍','因為 B-tree 沒有索引'],'定位起點後沿 leaf 掃描，能把範圍輸出成本與每筆重新查找成本分開。')];p.data={height,rows,perPage,cached,mode};}p.hint='先分清已承諾的交易、最新版本、以及真正會讀到的磁碟頁。';
 }else if(family==='delivery-cursor'){
  const start=r(20,100),count=r(5,9),cursor=start+r(0,3),last=start+count-1;
  if(mode===0){const ids=Array.from({length:count},(_,i)=>start+i).filter(x=>x>cursor);p.context=`事件日誌仍保有 ID ${start}…${last}，ID 單調遞增且每個 ID 唯一。客戶端已完成 ID=${cursor} 的業務效果並持久化游標；重新連線送出 Last-Event-ID=${cursor}。`;p.fields=[sequence('ids','應重播哪些 ID？依序填入。',ids,`只重播 ID > ${cursor}，即 ${ids.join(', ')}。游標代表已完成效果的最後位置。`),choice('atomic','若游標與本地效果能用同一交易提交，哪個次序避免遺失已跳過的效果？','1',['先持久化游標，再執行效果','效果與游標一起原子提交','收到事件就推進游標，效果稍後再做'],'游標提前移動，崩潰後會跳過尚未完成的效果；原子提交使重播可接回一致狀態。')];p.data={start,count,cursor,last,mode};
  }else if(mode===1){const oldCursor=start-r(2,6);p.context=`事件只保留 ${start}…${last}；重新連線帶來已完成游標 ${oldCursor}。服務有可原子讀出的「目前完整 snapshot＋對應日誌位置 ${last}」。`;p.fields=[number('gap','中間缺失、已無法重播的事件 ID 有幾個？',start-oldCursor-1,`缺的是 ${oldCursor+1}…${start-1}，共 ${start-oldCursor-1} 個。`),choice('recover','完整恢復的下一步？','0',['讀取同一一致位置的 snapshot 與游標，再從其後接續','直接跳到目前第一個保留事件，假設缺口沒有影響','把舊游標設為 0 然後要求已刪除的事件'],'一致位置的 snapshot 覆蓋被清掉的歷史效果，之後再由該游標後接續事件。')];p.data={start,last,oldCursor,mode};
  }else{const ttl=r(30,120),elapsed=r(1,ttl-1);p.context=`DNS resolver 在 t=0 快取地址 A，TTL=${ttl} 秒；t=${elapsed} 秒服務切到 B，resolver 沒有 push 失效機制，並嚴格遵守 TTL。`;p.fields=[number('stale','切換後舊地址最多還可能被使用幾秒？',ttl-elapsed,`既有快取在 t=${ttl} 到期，切換發生在 ${elapsed}，還剩 ${ttl-elapsed} 秒。`),choice('prepare','要縮短下次切換時既有快取的最長殘留，何時調低 TTL？','1',['切換後才調低，既有 resolver 會立即跟著更新','切換前調低，並等舊 TTL 的快取週期走完','只改 origin 的 IP，TTL 沒有作用'],'已快取的回應帶著舊 TTL；預先縮短並等待舊週期，才能讓切換時的快取期限確實變短。')];p.data={ttl,elapsed,mode};}p.hint='游標要對齊「完成效果」的時刻；有缺口時找能覆蓋缺失歷史的一致 snapshot。';
 }else if(family==='batch-deadline'){
  const n=r(3,10),interval=r(2,8),fixed=r(2,6),per=r(1,3);
  if(mode===0){p.context=`每 ${interval} ms 到一筆，第一筆在 t=0。累積 ${n} 筆立即送出一批；服務時間固定 ${fixed} ms 加每筆 ${per} ms，整批完成時一起回覆。忽略其他 queue。`;p.fields=[number('first','第一筆從抵達到完成共幾 ms？',(n-1)*interval+fixed+n*per,`湊批等 (${n}−1)×${interval}，再加服務 ${fixed}+${n}×${per}。`),number('average','這一批的平均端到端延遲？',(n-1)*interval/2+fixed+n*per,`湊批等待從 ${(n-1)*interval} 到 0，平均 ${(n-1)*interval/2}；每筆都再等待整批服務。`)];p.data={n,interval,fixed,per,mode};
  }else if(mode===1){const deadline=r(30,70),max=Math.floor((deadline+interval-fixed)/(interval+per));p.context=`請求每 ${interval} ms 抵達，第一筆在 t=0。累積 n 筆開始服務，耗時 ${fixed}+${per}n ms。第一筆的端到端期限為 ${deadline} ms，等於期限算準時。`;p.fields=[number('max','最多能湊幾筆？',max,`(n−1)×${interval}+${fixed}+${per}n ≤ ${deadline}，所以 n ≤ (${deadline}+${interval}−${fixed})/(${interval}+${per})，向下取整 ${max}。`),number('latency','採此批量，第一筆實際延遲？',(max-1)*interval+fixed+per*max,`代回 n=${max}，得到 ${(max-1)*interval+fixed+per*max} ms；再多一筆就超過期限。`)];p.data={interval,fixed,per,deadline,mode};
  }else{const size=r(20,60),bandwidth=r(2,6),ratio=0.5,cpu=r(2,10),raw=size/bandwidth,compressed=cpu+size*ratio/bandwidth;p.context=`單批 ${size} MB，傳輸速率 ${bandwidth} MB/ms。壓縮可減半，先花 ${cpu} ms CPU 才開始傳；本次無計算傳輸重疊，也不計解壓縮。`;p.fields=[number('raw','不壓縮需要幾 ms？',raw,`${size}/${bandwidth}=${raw} ms。`,'ms',0.01),number('compressed','先壓縮再傳需要幾 ms？',compressed,`${cpu}+(${size}×0.5)/${bandwidth}=${compressed} ms。`,'ms',0.01),choice('decision','就這次延遲而言，選哪條路？',compressed<raw?'1':compressed>raw?'0':'2',['不壓縮','壓縮後傳','兩者相同'],'壓縮的 CPU 成本與省下的傳輸時間要在相同時間線比較。')];p.data={size,bandwidth,ratio,cpu,mode};}p.hint='把第一筆湊批等待、整批服務與傳輸依賴排在同一時間線，再解不等式。';
 }else if(family==='ownership-fence'){
  const old=r(10,90),current=old+1,writes=mode===0?[[old+1,7],[old,3],[old+1,9]]:mode===1?[[old,3],[old+1,7],[old,9]]:[[old+1,7],[old+2,4],[old+1,9]],accepted=[];let fence=mode===1?old:current,value=0;
  for(let i=0;i<writes.length;i++){const[token,next]=writes[i];if(token>=fence){fence=token;value=next;accepted.push(i+1);}}
  p.context=`儲存端初始 fence=${mode===1?old:current}、值=0。依序收到寫入 ${writes.map(([t,v],i)=>`${i+1}:(token=${t},value=${v})`).join('；')}。規則：只有 token≥目前 fence 才接受，接受時原子更新 fence 與 value；相同 token 的寫入依到達順序處理。${mode===2?'這次發生兩次 owner 交接。':'舊 owner 可能停頓後才送達。'}`;
  p.fields=[sequence('accepted','哪些寫入會被接受？填入請求編號。',accepted,`儲存端逐筆比較，接受 ${accepted.join(', ')}，拒絕低於當下 fence 的過期寫入。`),number('value','最後的 value 是多少？',value,`最後被接受寫入的值為 ${value}，最終 fence=${fence}。`),choice('enforcement','fence 檢查放在哪裡才能阻擋已過期 owner 的延遲請求？','1',['只放在發送者記憶體','放在真正提交效果的儲存端，與寫入原子檢查','只檢查租約開始時'],'舊程序恢復後仍能送封包，提交端要拒絕過期 token；發送端自覺遵守不足以完成此規則。')];p.hint='維護一個單調不減的 fence；每接受一次就立刻更新，再看下一筆。';p.data={old,current,writes,initialFence:mode===1?old:current,mode};
 }else if(family==='admission-fairness'){
  if(mode===0){const capacity=r(3,7),rate=r(1,3),events=Array.from({length:6},(_,i)=>({t:i*r(1,2),cost:r(1,5)})).sort((a,b)=>a.t-b.t);let tokens=capacity,last=0;const admitted=[];for(let i=0;i<events.length;i++){const e=events[i];tokens=Math.min(capacity,tokens+(e.t-last)*rate);last=e.t;if(e.cost<=tokens){tokens-=e.cost;admitted.push(i+1);}}
   p.context=`Token bucket 容量 ${capacity}，初始滿桶，每秒補 ${rate} tokens，上限不變。依序到達 ${events.map((e,i)=>`${i+1}:(t=${e.t}s,cost=${e.cost})`).join('；')}。同時刻按列出順序；token 不足即拒絕且不扣 token。`;p.fields=[sequence('admitted','填入全部獲准請求編號；沒有則填「無」。',admitted.length?admitted:'無',`依到達時間先補 token，再檢查成本，獲准編號為 ${admitted.length?admitted.join(', '):'無'}。`),number('remaining','最後剩幾個 tokens？',tokens,`補充每次受容量 ${capacity} 截斷，拒絕不扣額度，最後剩 ${tokens}。`)];p.data={capacity,rate,events,mode};
  }else if(mode===1){const capacity=r(8,16),reserve=r(2,5),a=r(capacity,capacity+6),b=r(1,8),giveB=Math.min(b,reserve),giveA=Math.min(a,capacity-giveB);p.context=`一輪共 ${capacity} 個 worker slots。B 的保留額度 ${reserve}，本輪需求 ${b}；A 本輪需求 ${a}。政策：先滿足 B 的 min(需求,保留額度)，剩餘全部給 A；B 超過保留額度的需求留到下一輪。`;p.fields=[number('b','B 本輪取得幾個 slots？',giveB,`min(${b},${reserve})=${giveB}。`),number('a','A 本輪取得幾個 slots？',giveA,`總額度扣掉 B 後尚有 ${capacity-giveB}，A 最多取得需求與餘額的較小者。`),choice('isolation','A 的流量持續增加，這個政策保留哪個性質？','1',['B 的所有需求都立刻完成','B 的保留額度在有需求時不會被 A 吃掉','總容量會自動增加'],'保留份額提供隔離；題目明定的剩餘容量配置可由逐輪排程驗算。')];p.data={capacity,reserve,a,b,mode};
  }else{const memory=r(8,20)*100,per=r(2,8)*10,active=r(3,8),free=memory-active*per,limit=Math.floor(free/per),arrivals=r(5,20);p.context=`服務總記憶體預算 ${memory} MB，每個在途請求固定預留 ${per} MB，已有 ${active} 個在處理。現在同時進來 ${arrivals} 個，沒有 waiting queue；先到先服務，記憶體不足就拒絕。`;p.fields=[number('admit','新請求最多獲准幾個？',Math.min(arrivals,limit),`可用 ${memory}−${active}×${per}=${free} MB，可放 floor(${free}/${per})=${limit} 個，再與抵達數 ${arrivals} 取小。`),number('reject','應拒絕幾個？',Math.max(0,arrivals-limit),`抵達 ${arrivals} 減去准入 ${Math.min(arrivals,limit)}，拒絕 ${Math.max(0,arrivals-limit)}。`)];p.data={memory,per,active,arrivals,mode};}p.hint='每個請求會消耗哪個有限資源？把每次補充、占用與拒絕逐項記帳。';
 }else if(family==='tail-fanout'){
  if(mode===0){const n=r(3,12),fail=r(1,5)/100,ok=(1-fail)**n;p.context=`頁面平行呼叫 ${n} 個依賴，全部在期限內成功才算成功。每個依賴逾時機率 ${fail*100}%，本題各事件相互獨立。`;p.fields=[number('success','整頁成功機率？請填 0 到 1。',ok,`所有成功機率為 (1−${fail})^${n}=${ok.toFixed(6)}。`,'',0.00001),number('timeout','至少一個逾時的機率？',1-ok,`以補事件計算 1−${ok.toFixed(6)}=${(1-ok).toFixed(6)}。`,'',0.00001)];p.data={n,fail,mode};
  }else if(mode===1){const shared=r(1,5)/100,conditional=r(1,4)/100,n=r(4,12),ok=(1-shared)*(1-conditional)**n;p.context=`${n} 個依賴共用同一網路。網路整體故障機率 ${shared*100}%，故障時全部失敗；網路正常的條件下，各依賴獨立失敗機率 ${conditional*100}%。整頁要求全部成功。`;p.fields=[number('success','整頁成功機率？請填 0 到 1。',ok,`先要求共用網路正常，再乘條件下各依賴成功：(1−${shared})(1−${conditional})^${n}=${ok.toFixed(6)}。`,'',0.00001),choice('model','為何不能把每個依賴的無條件成功率直接相乘？','1',['因為機率不能相乘','共用網路故障使事件相關，需先對共因條件化','因為依賴數超過三個'],'共享故障會同時影響全部依賴；題目只在網路正常的條件下給出獨立性。')];p.data={shared,conditional,n,mode};
  }else{const times=Array.from({length:6},()=>r(2,12)*10),k=r(2,5),deadline=r(5,10)*10,sorted=[...times].sort((a,b)=>a-b),finish=sorted[k-1];p.context=`平行發出六個無錯誤子請求，完成時間為 ${times.join(', ')} ms。產品允許拿到任意 ${k} 份結果就回覆，期限 ${deadline} ms。`;p.fields=[number('finish','最早可回覆的時間？',finish,`等待第 ${k} 早完成者，排序後為 [${sorted.join(', ')}]，所以 ${finish} ms。`),choice('deadline','是否在期限內？',finish<=deadline?'0':'1',['是','否'],`完成 ${finish} ms 與期限 ${deadline} ms 比較，等於期限也算通過。`)];p.data={times,k,deadline,mode};}p.hint='先寫清楚成功事件是全部、至少一個或任意 k 個，再選對機率或順序統計量。';
 }else if(family==='revocation-bound'){
  const ttl=r(30,120),elapsed=r(1,ttl-1),push=r(2,30),browser=r(5,50);let bound;
  if(mode===0){bound=Math.min(ttl-elapsed,push);p.context=`短網址在 t=0 回填 CDN，TTL=${ttl}s，t=${elapsed}s 被停用。CDN 最晚於停用後 ${push}s 收到失效事件；到期或收到失效就停止提供舊轉址。無瀏覽器快取。`;}
  else if(mode===1){bound=ttl-elapsed;p.context=`不存在的短碼在 t=0 被 negative-cache 為 404，TTL=${ttl}s；t=${elapsed}s 建立此短碼。建立流程沒有送失效事件，快取嚴格按 TTL 到期。求新短碼被舊 404 遮住的最長剩餘時間。`;}
  else{bound=Math.max(Math.min(ttl-elapsed,push),browser);p.context=`短網址停用當下，CDN 舊值還有 ${ttl-elapsed}s TTL，失效訊息最晚 ${push}s 到；部分瀏覽器已有舊轉址，還能獨立快取 ${browser}s。CDN 與瀏覽器舊快取都自停用當下起算，之後不續期；要等所有位置都停止舊轉址。`;}
  p.fields=[number('bound','變更後最晚還有幾秒會讀到舊狀態？',bound,mode===2?`CDN 為 min(${ttl-elapsed},${push})；瀏覽器為 ${browser}，兩條可獨立提供舊值的路徑取 max，得到 ${bound}s。`:mode===1?`原 TTL 還剩 ${ttl}−${elapsed}=${bound}s。`:`TTL 到期與失效訊息取較早：min(${ttl-elapsed},${push})=${bound}s。`),choice('contract','若產品要求下一次請求必須看到撤銷，讀路徑應採哪個契約？','1',['延長所有 TTL','回覆前查可信的撤銷／版本狀態，驗證失敗時依撤銷政策拒絕','只在寫入端標記，所有既有快取永久有效'],'撤銷時效要由讀路徑的權威狀態檢查支撐；可接受短暫舊值時，才用明確的 TTL 與失效界線。')];p.hint='找出所有仍可提供舊值的位置；同一路徑有兩種失效機制取較早，不同路徑要等最晚者。';p.data={ttl,elapsed,push,browser,mode};
 }else if(family==='point-in-time'){
  const cutoff=r(30,60),prediction=cutoff+2,rows=Array.from({length:6},(_,i)=>{const event=cutoff+r(-10,5);return{id:String.fromCharCode(65+i),event,available:event+r(0,10),value:r(1,30)};});rows[0]={id:'A',event:cutoff-10,available:cutoff-8,value:r(1,30)};let eligible=rows.filter(x=>x.event<=cutoff&&x.available<=prediction).sort((a,b)=>a.event-b.event||a.id.localeCompare(b.id));const latest=eligible.at(-1);
  p.context=`預測使用事件截止 t=${cutoff}、實際預測執行 t=${prediction}。特徵紀錄（event_time, available_time, value）：${rows.map(x=>`${x.id}=(${x.event},${x.available},${x.value})`).join('；')}。只用事件不晚於截止、且預測當時已可見的紀錄，取最新 event_time；同時間按 ID 最大者。${mode===1?'稍後的 backfill 不能回到過去讓線上服務提早知道資料。':mode===2?'離線重建需模擬當時可見的同一狀態。':''}`;
  p.fields=[sequence('eligible','哪些 ID 在當時可用？按 ID 字母排序。',eligible.map(x=>x.id).sort(),`同時檢查 event_time ≤ ${cutoff} 與 available_time ≤ ${prediction}，可用 ${eligible.map(x=>x.id).sort().join(', ')}。`),number('value','依題目規則，實際選用的特徵值？',latest.value,`可用集合中最新事件為 ${latest.id}，event_time=${latest.event}、value=${latest.value}。`),choice('leak','只按 event_time 過濾會漏掉哪種問題？','1',['字母順序無法排序','事件雖早發生，資料實際較晚才抵達，當時無法使用','所有歷史資料都無法使用'],'available_time 決定服務當時能知道什麼；backfill 的舊事件時間不能掩蓋較晚可見的事實。')];p.hint='先畫兩道門：事件截止與當時可見時間。通過兩道門後才比較新舊。';p.data={cutoff,prediction,rows,mode};
 }else if(family==='training-budget'){
  if(mode===0){const params=r(2,9)*1000000000,bytes=16,gpus=[2,4,8][r(0,2)],activation=r(2,6)*1024**3;const state=params*bytes/gpus;p.context=`模型有 ${params/1e9}B 參數，每參數完整訓練狀態共 ${bytes} bytes（已合計權重、梯度、optimizer）。題目採理想完整分片，均分在 ${gpus} 個 GPU；每個 GPU 另需 ${activation/1024**3} GiB activation，不分片。忽略其他 workspace。`;p.fields=[number('state','每個 GPU 的模型狀態 bytes？',state,`${params}×${bytes}/${gpus}=${state} bytes。`),number('total','每個 GPU 至少需幾 GiB？保留兩位小數。',(state+activation)/1024**3,`(${state}+${activation})/2³⁰=${((state+activation)/1024**3).toFixed(2)} GiB。`,'GiB',0.01)];p.data={params,bytes,gpus,activation,mode};
  }else if(mode===1){const replicas=r(2,8),micro=r(1,4),accum=r(2,8),tokens=r(1,4)*512;const global=replicas*micro*accum;p.context=`${replicas} 個 data-parallel replicas，每 replica 每個 microbatch 為 ${micro} 條序列，累積 ${accum} 步才做一次 optimizer update，每序列 ${tokens} tokens。各 replica 使用不重複資料。`;p.fields=[number('batch','一次 optimizer update 的 global batch 是幾條序列？',global,`${replicas}×${micro}×${accum}=${global}。`),number('tokens','一次更新處理多少 tokens？',global*tokens,`${global}×${tokens}=${global*tokens}。`),choice('scale','固定 global batch，data-parallel replicas 加倍，其他條件可行時如何維持？','0',['把 gradient accumulation steps 減半','把 accumulation 加倍','保持 accumulation，global batch 自動不變'],'global batch 為 replicas×microbatch×accumulation；固定乘積時，一項加倍需另一項減半。')];p.data={replicas,micro,accum,tokens,mode};
  }else{const bytes=r(2,9)*1000000000,gpus=[2,4,8][r(0,2)],bandwidth=r(2,8)*1000000000,traffic=2*(gpus-1)/gpus*bytes;p.context=`Ring all-reduce 梯度大小 ${bytes} bytes，${gpus} 個 ranks。題目模型為 reduce-scatter＋all-gather，每個 rank 各階段送 (p−1)/p 倍完整梯度；有效單向頻寬 ${bandwidth} bytes/s，忽略啟動延遲與重疊。`;p.fields=[number('traffic','每 rank 送出總 bytes？',traffic,`兩階段共 2×(${gpus}−1)/${gpus}×${bytes}=${traffic}。`),number('seconds','模型下通訊至少幾秒？',traffic/bandwidth,`bytes ÷ 有效 bytes/s = ${traffic/bandwidth}s。`,'s',0.00001)];p.data={bytes,gpus,bandwidth,mode};}p.hint='先標出每個數字是全域、每 replica 還是每 GPU；不要混用十進位 B 與二進位 GiB。';p.source=sources.gpu;
 }else if(family==='retrieval-acl'){
  const tenant=['A','B'][r(0,1)],k=r(2,3),docs=Array.from({length:7},(_,i)=>({id:'D'+i,tenant:['A','B'][r(0,1)],score:r(20,99),indexed:r(1,4),current:r(1,4),deleted:r(0,5)===0}));docs[0]={...docs[0],tenant,deleted:false,current:docs[0].indexed};
  const safe=docs.filter(d=>d.tenant===tenant&&!d.deleted&&(mode===0||d.indexed===d.current)).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id)).slice(0,k);
  p.context=`使用者屬租戶 ${tenant}，最多送 ${k} 份文件進模型。候選 ${docs.map(d=>`${d.id}(tenant=${d.tenant},score=${d.score},index-v=${d.indexed},current-v=${d.current},deleted=${d.deleted?'是':'否'})`).join('；')}。依 score 降冪、同分按 ID 升冪；${mode===0?'此題只要求租戶相同且未刪除':'還要求 index-v 等於 current-v，過期索引先排除'}。允許少於 k 份。`;
  p.fields=[sequence('docs','真正允許送進模型的 ID 順序？',safe.map(d=>d.id),`先套用租戶、刪除${mode===0?'':'與版本'}條件，再排名，得到 ${safe.map(d=>d.id).join(', ')}。`),choice('boundary','授權過濾最晚必須在何時完成？','0',['文件內容送入模型之前','生成完成後再刪掉引用','只在搜尋首頁登入時做一次'],'送進 context 前就要完成資料邊界判斷，避免內容先被模型使用。')];p.hint='先把不符合資格的候選劃掉，再從剩下的排名；品質分數不會改變授權。';p.data={tenant,k,docs,mode};
 }else if(family==='agent-recovery'){
  const amount=r(2,9)*100,cost=r(2,7),budget=r(12,30),spent=r(3,10);
  if(mode===0){p.context=`Agent 對訂單執行 ${amount} 元退款，工具以穩定操作鍵 k 原子提交退款與結果。效果已提交，回應遺失。Agent 恢復時，持久化記錄為 tool_started(k)，尚無 tool_completed。`;p.fields=[choice('next','恢復後應如何取得結果？','1',['建立新鍵再退款','以同一 k 查結果或重送同一操作','把工作標成成功，填入猜測結果'],'同一 k 的工具契約會回傳已提交結果；恢復流程要接回原操作。'),number('effects','依此操作鍵契約，恢復後累計退款多少元？',amount,`效果與 k 已原子提交，同一 k 不新增業務效果，累計 ${amount}。`)];p.data={amount,mode};
  }else if(mode===1){p.context=`Agent 計畫退款 ${amount} 元。政策規定退款前需人工同意；目前持久化狀態為 awaiting_approval，工具尚未呼叫。原進程重啟後重新收到相同任務。`;p.fields=[choice('next','下一個合法狀態變化？','0',['保留原待核准任務，取得明確 approval 事件後才進入 tool_started','重啟代表先前核准已被隱含給予，直接呼叫','新增另一個任務並立即執行'],'恢復使用持久化狀態；核准是工作流程的顯式事件，要能對應同一操作。'),number('effects','目前已執行的退款金額？',0,'尚未呼叫工具，累計效果為 0；計畫金額與實際效果需分開記錄。')];p.data={amount,mode};
  }else{const can=Math.floor((budget-spent)/cost);p.context=`Agent 工作的硬預算為 ${budget} 點，已扣 ${spent} 點。每次工具呼叫前需原子預留 ${cost} 點；全部呼叫都使用相同成本，失敗也收費，沒有退款。到門檻即停止。`;p.fields=[number('calls','最多還可啟動幾次呼叫？',can,`剩 ${budget-spent} 點，floor((${budget}−${spent})/${cost})=${can}。`),number('remaining','啟動這些呼叫後剩多少點？',budget-spent-can*cost,`扣掉 ${can}×${cost}，剩 ${budget-spent-can*cost}，不足再啟動一次。`),choice('race','多個分支同時啟動時，如何維持硬預算？','1',['各自讀一次餘額後都呼叫','呼叫前原子扣預留額度，失敗取得額度者停止','月底才彙總所有成本'],'准入與額度預留是同一原子決策，才不會多個分支同時花掉同一份餘額。')];p.data={budget,spent,cost,mode};}p.hint='分別標記目前已提交的效果、恢復狀態、核准事件與剩餘預算，再找合法下一步。';
 }else if(family==='retrieval-funnel'){
  const relevant=Array.from({length:r(4,7)},(_,i)=>'D'+i),candidates=Array.from({length:r(4,8)},()=> 'D'+r(0,9)).filter((x,i,a)=>a.indexOf(x)===i),captured=candidates.filter(x=>relevant.includes(x)),k=r(2,4),maxHits=Math.min(k,captured.length),union=Array.from(new Set(candidates.concat(['D'+r(0,relevant.length-1)])));
  p.context=`人工標註的相關文件集合為 {${relevant.join(', ')}}；第一階段候選為 {${candidates.join(', ')}}。第二階段只能重排候選，最後顯示 ${k} 份，不足時全顯示。${mode===1?`另一路召回提供 ${union.filter(x=>!candidates.includes(x)).join(', ')||'相同候選'}，本題先評估原第一階段。`:mode===2?'評估單位是一個查詢的完整相關集合。':''}`;
  p.fields=[number('recall','第一階段 recall 是多少？請填 0 到 1。',captured.length/relevant.length,`命中 ${captured.length} 份相關文件，標註相關共 ${relevant.length}，recall=${captured.length}/${relevant.length}。`,'',0.00001),number('maxHits',`再完美的重排，top-${k} 最多能出現幾份相關文件？`,maxHits,`候選只有 ${captured.length} 份相關文件，展示最多 ${k} 份，所以上限 min(${captured.length},${k})=${maxHits}。`),sequence('missing','哪些相關文件已在召回階段漏掉？按 ID 排序；沒有則填「無」。',relevant.filter(x=>!candidates.includes(x)).length?relevant.filter(x=>!candidates.includes(x)):'無',`集合差 relevant − candidates 為 ${relevant.filter(x=>!candidates.includes(x)).join(', ')||'無'}；要補這些文件需改善候選生成。`)];p.hint='先畫 relevant 與 candidates 的集合交集；recall 的分母是全部 relevant。';p.data={relevant,candidates,k,mode};
 }else if(family==='capacity-plan'){
  const load=r(5,15)*100,failed=mode===1?2:1,quality=r(80,90),deadline=r(8,14)*10,configs=[{id:'A',rate:r(3,6)*100,quality:quality-2,latency:deadline-10,cost:r(3,5)},{id:'B',rate:r(3,6)*100,quality:quality+r(0,3),latency:deadline-r(0,20),cost:r(5,8)},{id:'C',rate:r(5,9)*100,quality:quality+r(0,3),latency:deadline+(mode===2?10:-r(0,15)),cost:r(7,12)}];
  const candidates=configs.map(c=>({...c,replicas:Math.ceil(load/c.rate)+failed})).filter(c=>c.quality>=quality&&c.latency<=deadline).map(c=>({...c,total:c.cost*c.replicas})).sort((a,b)=>a.total-b.total||a.id.localeCompare(b.id)),best=candidates[0];
  p.context=`尖峰 ${load} 單位工作/s，需承受 ${failed} 副本故障；各副本能力可相加且無共享瓶頸。品質門檻 ${quality}，延遲上限 ${deadline} ms。候選單副本配置 ${configs.map(c=>`${c.id}(容量=${c.rate}/s,品質=${c.quality},延遲=${c.latency}ms,每小時成本=${c.cost})`).join('；')}。只用同一配置部署，最小化全部已部署副本的每小時總成本；同成本按 ID 字母順序。`;
  p.fields=[choice('config','哪個配置符合門檻且總成本最低？',String(configs.findIndex(c=>c.id===best.id)),configs.map(c=>c.id),`符合品質與延遲者：${candidates.map(c=>`${c.id} 需 ${c.replicas} 副本，成本 ${c.total}`).join('；')}，選 ${best.id}。`),number('replicas','這個配置至少部署幾個副本？',best.replicas,`ceil(${load}/${best.rate})+${failed}=${best.replicas}；故障後存活容量仍覆蓋尖峰。`),number('cost','每小時總成本？',best.total,`${best.replicas}×${best.cost}=${best.total}，故障備援副本也算已部署成本。`)];p.hint='先排除品質與延遲未過門檻者，再各自取整副本數並加入故障餘裕，最後比較總成本。';p.data={load,failed,quality,deadline,configs,mode};p.taskKind='跨系統取捨';
 }
}

function answerExplanation(field,value,correct){
 if(correct)return field.reason;
 if(field.type==='sequence'&&field.rule==='topological'&&Array.isArray(value)){
  const {nodes,edges}=field.data,missing=nodes.filter(n=>!value.includes(n)),unknown=value.filter(n=>!nodes.includes(n)),duplicates=value.filter((n,i)=>value.indexOf(n)!==i);
  let difference='';
  if(unknown.length)difference=`代號 ${[...new Set(unknown)].join('、')} 不在題目的事件中。`;
  else if(duplicates.length)difference=`${[...new Set(duplicates)].join('、')} 出現超過一次；每個事件只需排一次。`;
  else if(missing.length)difference=`還缺少事件 ${missing.join('、')}，請把全部事件放入順序。`;
  else{
   const violated=edges.filter(([before,after])=>value.indexOf(before)>value.indexOf(after)).sort((a,b)=>value.indexOf(a[1])-value.indexOf(b[1]));
   if(violated.length){const [before,after]=violated[0];difference=`你把 ${after} 排在第 ${value.indexOf(after)+1} 步、${before} 排在第 ${value.indexOf(before)+1} 步；依賴 ${before} → ${after} 要先完成 ${before}，再執行 ${after}。先把 ${before} 移到 ${after} 之前，再檢查其他依賴。`;}
  }
  return `${difference}一個合法的完整順序是 ${parseSequence(field.answer).join(' → ')}。彼此無依賴的事件可以交換。`;
 }
 if(field.type==='sequence'&&field.rule==='exact'&&Array.isArray(value)){
  const expected=parseSequence(field.answer),at=expected.findIndex((n,i)=>n!==value[i]);
  const difference=at>=0?`第 ${at+1} 個位置，你填 ${value[at]??'空白'}，這裡應是 ${expected[at]}。`:value.length>expected.length?`前 ${expected.length} 個值已符合；後面多了 ${value.length-expected.length} 個值。`:'';
  return difference+field.reason;
 }
 return field.reason;
}
function grade(problem,answers){
 const rows=problem.fields.map(field=>{const raw=String(answers?.[field.id]??'').trim();let valid,value;
  if(field.type==='number'){valid=raw!==''&&/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(raw)&&Number.isFinite(Number(raw));value=Number(raw);}
  else if(field.type==='sequence'){value=parseSequence(raw);valid=!!value;}else{valid=field.options.some(x=>x.value===raw);value=raw;}
  const correct=!!valid&&(field.type==='number'?Math.abs(value-field.answer)<=field.tolerance:field.type==='sequence'?sequenceCorrect(field,value):value===field.answer);
  return {id:field.id,label:field.label,valid:!!valid,correct,value:valid?value:null,expected:field.answer,explanation:answerExplanation(field,value,correct)};});
 const valid=rows.every(x=>x.valid),correct=rows.filter(x=>x.correct).length;
 return {valid,passed:valid&&correct===rows.length,correct,total:rows.length,score:correct/rows.length,rows,message:valid?'':'請先完成每個步驟；數值欄可輸入小數或科學記號。'};
}
function initial(course){return {version:1,course:courseOf(course),updatedAt:0,attempts:[],nextSeeds:{},session:null,settings:{minutes:15,scope:'all'},serial:0};}
function normalize(value,course=value?.course){
 const out=initial(course);if(!value||value.course!==course||value.version!==1)return out;
 out.updatedAt=Number(value.updatedAt)||0;out.serial=Math.max(0,Number(value.serial)||0);
 if([5,15,30].includes(value.settings?.minutes))out.settings.minutes=value.settings.minutes;
 if(scopeOptions(course).some(x=>x.value===value.settings?.scope))out.settings.scope=value.settings.scope;
 const known=new Set(families[course].map(x=>x.id)),attempts=new Map();
 for(const item of value.attempts||[]){if(!item||!known.has(item.family)||!Number.isSafeInteger(item.seed)||item.seed<0||!Number.isFinite(item.at??item.when)||!item.id)continue;const a=copy(item);a.at=a.when=Number(item.at??item.when);a.assisted=!!item.assisted;attempts.set(a.id,a);}
 out.attempts=[...attempts.values()].sort((a,b)=>a.at-b.at||a.id.localeCompare(b.id));
 for(const f of families[course])out.nextSeeds[f.id]=Math.max(0,Math.floor(Number(value.nextSeeds?.[f.id])||0),...out.attempts.filter(a=>a.family===f.id).map(a=>a.seed+1));
 const s=value.session;if(s&&Array.isArray(s.tasks)&&s.tasks.length&&s.tasks.every(t=>known.has(t.family)&&Number.isSafeInteger(t.seed)&&t.seed>=0)){
  out.session=copy(s);out.session.cursor=Math.max(0,Math.min(s.tasks.length,Number(s.cursor)||0));out.session.drafts=out.session.drafts||{};out.session.hinted=out.session.hinted||{};out.session.results=out.session.results||{};
  for(const t of s.tasks)out.nextSeeds[t.family]=Math.max(out.nextSeeds[t.family],t.seed+1);
 }
 return out;
}
function merge(a,b,course=a?.course||b?.course){
 a=normalize(a,course);b=normalize(b,course);const latest=b.updatedAt>=a.updatedAt?b:a,out=copy(latest);out.attempts=[...a.attempts,...b.attempts];out.serial=Math.max(a.serial,b.serial);
 for(const f of families[course])out.nextSeeds[f.id]=Math.max(a.nextSeeds[f.id]||0,b.nextSeeds[f.id]||0);
 if(a.session&&b.session&&a.session.id===b.session.id){const old=latest===a?b.session:a.session;out.session.hinted={...old.hinted,...out.session.hinted};for(const k of Object.keys(old.hinted||{}))if(old.hinted[k])out.session.hinted[k]=true;out.session.results={...old.results,...out.session.results};out.session.drafts={...old.drafts,...out.session.drafts};out.session.cursor=Math.max(a.session.cursor,b.session.cursor);}
 return normalize(out,course);
}
function familySummary(state,family,now=Date.now()){
 const events=state.attempts.filter(a=>a.family===family).sort((a,b)=>a.at-b.at||a.id.localeCompare(b.id)),seen=new Set(),independent=[],credited=[];let currentCredits=[],last=null,dueAt=0,stage=0,repair=false;
 for(const event of events){const question=generate(state.course,family,event.seed).context,fresh=!seen.has(question);seen.add(question);if(!fresh)continue;last=event;
  if(event.passed&&!event.assisted){independent.push(event);if(event.at>=dueAt){credited.push(event);currentCredits.push(event);stage++;dueAt=event.at+[1,3,7,14,30][Math.min(stage-1,4)]*DAY;repair=false;}}
  else{stage=0;currentCredits=[];dueAt=event.at+DAY;repair=true;}
 }
 const span=currentCredits.length>1?currentCredits.at(-1).at-currentCredits[0].at:0,modes=new Set(currentCredits.map(a=>a.seed%3)).size,retained=!repair&&stage>=3&&span>=7*DAY&&modes>=2;
 const status=!last?'new':repair?'repair':retained?'retained':currentCredits.length>=2?'transfer':'learning';
 return {family,attempts:events.length,independent:independent.length,credited:credited.length,stage,modes,span,dueAt,due:!!last&&dueAt<=now,lastAt:last?.at||0,status,label:labels[status],retained,assisted:events.filter(a=>a.assisted).length,latest:last};
}
function summary(state,now=Date.now()){
 state=normalize(state,state.course);const rows=families[state.course].map(f=>({...f,...familySummary(state,f.id,now)})),first=new Map();for(const a of state.attempts)if(!first.has(a.family+':'+a.seed))first.set(a.family+':'+a.seed,a);const events=[...first.values()],independent=events.filter(a=>!a.assisted);
 const breakdown=key=>Object.fromEntries([...new Set(rows.map(r=>r[key]))].map(value=>{const part=rows.filter(r=>r[key]===value);return [value,{total:part.length,diagnosed:part.filter(r=>r.attempts).length,retained:part.filter(r=>r.retained).length,due:part.filter(r=>r.due).length}];}));
 return {course:state.course,rows,byGroup:breakdown('group'),byLevel:breakdown('level'),coverage:{chapters:[...new Set(rows.map(r=>r.chapter))],totalChapters:state.course==='dsa'?25:24},total:rows.length,diagnosed:rows.filter(r=>r.attempts).length,new:rows.filter(r=>!r.attempts).length,repair:rows.filter(r=>r.status==='repair').length,due:rows.filter(r=>r.due).length,retained:rows.filter(r=>r.retained).length,independentPassed:events.filter(a=>a.passed&&!a.assisted).length,assisted:events.filter(a=>a.assisted).length,accuracy:independent.length?Math.round(100*independent.filter(a=>a.passed).length/independent.length):null,activeDays:new Set(events.map(a=>new Date(a.at).toLocaleDateString('en-CA'))).size,inProgress:!!state.session&&state.session.cursor<state.session.tasks.length};
}
function recommend(state,now=Date.now()){
 const rows=summary(state,now).rows,rank=x=>x.status==='repair'?0:x.due?1:x.status==='new'?2:3;
 rows.sort((a,b)=>rank(a)-rank(b)||a.dueAt-b.dueAt||a.chapter-b.chapter);
 return rows.map(r=>({...r,href:'#chapter-'+String(r.chapter).padStart(2,'0'),reason:r.status==='repair'?'先重看關鍵推導，再做未見過的變體':r.due?'用新情境檢查是否仍能獨立推導':r.status==='new'?'先完成一次多步診斷':'已有獨立證據；等到期再複驗',eligible:r.status==='new'||r.due}));
}
function scopeOptions(course){return [{value:'all',label:'全部能力'},...Object.entries(groups[course]).map(([key,label])=>({value:'group:'+key,label})),...Object.entries(levels).map(([key,label])=>({value:'level:'+key,label}))];}
function filterScope(rows,scope){if(!scope||scope==='all')return rows;const[k,v]=scope.split(':');return rows.filter(r=>r[k]===v);}
function startSession(state,options={},now=Date.now()){
 state=normalize(state,state.course);if(state.session&&state.session.cursor<state.session.tasks.length&&!options.replace)return state;
 const minutes=[5,15,30].includes(Number(options.minutes))?Number(options.minutes):state.settings.minutes,ranked=recommend(state,now);let pool=options.family?ranked.filter(r=>r.id===options.family):filterScope(ranked,options.scope||state.settings.scope);
 if(options.group)pool=pool.filter(r=>r.group===options.group);if(options.level)pool=pool.filter(r=>r.level===options.level);
 if(!pool.length)throw new Error('沒有這個題族。');const tasks=[];let budget=0;
 for(const f of pool){if(tasks.length&&budget+f.minutes>minutes)continue;const used=new Set(state.attempts.filter(a=>a.family===f.id).map(a=>generate(state.course,f.id,a.seed).context));let seed=state.nextSeeds[f.id]||0;for(let tries=0;tries<1000&&used.has(generate(state.course,f.id,seed).context);tries++)seed++;tasks.push({family:f.id,seed});state.nextSeeds[f.id]=seed+1;budget+=f.minutes;if(options.family)break;}
 state.serial++;state.settings.minutes=minutes;if(options.scope&&scopeOptions(state.course).some(x=>x.value===options.scope))state.settings.scope=options.scope;state.session={id:state.course+'-'+now+'-'+state.serial,startedAt:now,updatedAt:now,cursor:0,tasks,drafts:{},hinted:{},results:{}};state.updatedAt=now;return state;
}
function record(state,problem,answers,assisted=false,now=Date.now()){
 const result=grade(problem,answers);if(!result.valid)return {state,result};state=normalize(state,state.course);
 if(problem.course!==state.course)throw new Error('題目不屬於本課程。');
 const family=problem.id.split(':')[1],revealed=state.attempts.some(a=>a.family===family&&generate(state.course,family,a.seed).context===problem.context);
 const attempt={id:(state.session?.id||state.course+'-'+now)+'-'+family+'-'+problem.seed+'-'+state.attempts.length,family,seed:problem.seed,mode:problem.mode,at:now,when:now,answers:copy(answers),assisted:!!assisted||revealed,passed:result.passed,score:result.score,correct:result.correct,total:result.total,firstAttempt:!revealed};
 state.attempts.push(attempt);state.nextSeeds[family]=Math.max(state.nextSeeds[family]||0,problem.seed+1);state.updatedAt=now;return {state,result,attempt};
}
function exportMarkdown(state){const stats=summary(state),lines=['# '+(state.course==='dsa'?'演算法':'系統設計')+'能力診斷','','| 能力 | 證據狀態 | 獨立新變體 | 到期日 |','|---|---|---:|---|'];for(const row of stats.rows)lines.push(`| ${row.skill} | ${row.label} | ${row.independent} | ${row.dueAt?new Date(row.dueAt).toLocaleDateString('zh-TW'):'—'} |`);lines.push('','## 作答紀錄','');for(const a of state.attempts){const p=generate(state.course,a.family,a.seed),result=grade(p,a.answers);lines.push(`### ${p.title} · 變體 ${a.seed+1}`,`${new Date(a.at).toISOString()} · ${a.assisted?'使用提示／已看解析':'首次無提示'} · ${result.correct}/${result.total} 步驟`,'',p.context,'');for(const f of p.fields)lines.push(`- ${f.label} 作答：${a.answers[f.id]??''}；${result.rows.find(r=>r.id===f.id).correct?'正確':'待補強'}。`);lines.push('');}return lines.join('\n');}
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function create(options={}){
 const course=courseOf(options.course||'dsa'),storageKey=course+'-skill-assessment-v1';let state=initial(course),container=null,status='',destroyed=false,saveTimer=null;
 try{state=normalize(JSON.parse(root.localStorage?.getItem(storageKey)||'null'),course);}catch(_){}
 function emit(){const stats=summary(state);options.onChange?.(stats,copy(state));if(root.dispatchEvent&&root.CustomEvent)root.dispatchEvent(new root.CustomEvent('course:saved',{detail:{source:'skill-assessment',storageKey}}));}
 function save(renderAfter=false){state.updatedAt=Date.now();let stored=null;try{stored=JSON.parse(root.localStorage?.getItem(storageKey)||'null');state=merge(stored,state,course);root.localStorage?.setItem(storageKey,JSON.stringify(state));status='';}catch(_){status='目前無法寫入瀏覽器儲存；請匯出這份紀錄後再離開。';}emit();if(renderAfter)render();}
 function focusTitle(){container?.querySelector('[data-sa-focus]')?.focus();}
 function start(opts={}){state=startSession(state,opts);save(true);focusTitle();return copy(state.session);}
 function refresh(){try{state=merge(state,JSON.parse(root.localStorage?.getItem(storageKey)||'null'),course);}catch(_){}render();return copy(state);}
 function restore(value,opts={}){if(value?.course!==course||value?.version!==1)throw new Error('這份診斷紀錄不屬於本課程。');state=opts.replace?normalize(value,course):merge(state,value,course);save(true);return copy(state);}
 function download(){const blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=root.document.createElement('a');a.href=url;a.download=course+'-skill-assessment.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 function fieldsHTML(problem,draft,locked){return problem.fields.map(f=>`<fieldset class="sa-field"><legend>${esc(f.label)}${f.unit?` <span class="sa-unit">${esc(f.unit)}</span>`:''}</legend>${f.type!=='choice'?`<label class="sa-sr-only" for="sa-${course}-${f.id}">${esc(f.label)}</label><input id="sa-${course}-${f.id}" name="${f.id}" type="text" ${f.type==='number'?'inputmode="decimal"':'class="sa-sequence" placeholder="以逗號分隔；空集合填無"'} autocomplete="off" value="${esc(draft[f.id]??'')}" ${locked?'disabled':''}>`:f.options.map(o=>`<label class="sa-option"><input type="radio" name="${f.id}" value="${o.value}" ${String(draft[f.id]??'')===o.value?'checked':''} ${locked?'disabled':''}><span>${esc(o.label)}</span></label>`).join('')}</fieldset>`).join('');}
 function render(){if(!container||destroyed)return;const mapOpen=!!container.querySelector('.sa-map')?.open,s=state.session,stats=summary(state),hasSession=s&&s.cursor<s.tasks.length,allFinished=s&&s.cursor>=s.tasks.length;
  container.classList.add('skill-assessment');container.innerHTML=`<div class="sa-heading"><h3 tabindex="-1" data-sa-focus>新情境能力診斷</h3><div class="sa-actions"><button type="button" data-sa-export>匯出</button></div></div><p class="sa-summary">${stats.diagnosed?`已診斷 ${stats.diagnosed}/${stats.total} 項 · 待補強 ${stats.repair} · 間隔複驗通過 ${stats.retained}`:'從多步問題看出下一個該練什麼。每回合使用新情境，作答後才展開推導。'}</p><div role="status" class="sa-status">${esc(status)}</div><div class="sa-content"></div><details class="sa-map" ${mapOpen?'open':''}><summary>能力圖譜 · ${stats.total} 章與下一次複驗</summary><ul>${filterScope(stats.rows,state.settings.scope).map(r=>`<li><span><strong><a href="#chapter-${String(r.chapter).padStart(2,'0')}">${esc(r.skill)}</a></strong><small>第 ${r.chapter} 章 · ${esc(groups[course][r.group])} · ${esc(levels[r.level])}</small><small>${esc(r.label)}${r.due?' · 今天複驗':r.dueAt?' · '+esc(new Date(r.dueAt).toLocaleDateString('zh-TW'))+' 複驗':''}</small></span><button type="button" data-sa-family="${r.id}">${r.status==='new'?'診斷':'新變體'}</button></li>`).join('')}</ul><p>首次獨立通過後，於第 1、4、11 天用未見過的題目複驗。錯誤或使用提示會重排補強。分類表示題目練習範圍；每一項保留自己的作答與到期紀錄。</p></details>`;
  const body=container.querySelector('.sa-content');container.querySelector('[data-sa-export]').addEventListener('click',download);
  for(const button of container.querySelectorAll('[data-sa-family]'))button.addEventListener('click',()=>{if(hasSession){status='先完成目前回合，或按「結束這回合」保存已完成紀錄後選新變體。';render();return;}start({family:button.dataset.saFamily});});
  if(!hasSession){
   if(allFinished){const attempts=state.attempts.filter(a=>a.id.startsWith(s.id)),passed=attempts.filter(a=>a.passed&&!a.assisted).length;body.innerHTML=`<div class="sa-finished"><h4>這回合完成</h4><p>${attempts.length} 個新情境中，${passed} 個首次無提示全對。${stats.repair?'下一次優先補強下列能力。':'新變體複驗已排入到期日。'}</p><ul>${recommend(state).slice(0,3).map(r=>`<li><a href="${r.href}">${esc(r.skill)}</a> · ${esc(r.reason)}</li>`).join('')}</ul></div>`;}
   body.insertAdjacentHTML('beforeend',`<div class="sa-start"><label><span class="sa-sr-only">練習範圍</span><select data-sa-scope>${scopeOptions(course).map(x=>`<option value="${x.value}" ${state.settings.scope===x.value?'selected':''}>${esc(x.label)}</option>`).join('')}</select></label><label>這回合 <select data-sa-minutes>${[5,15,30].map(n=>`<option value="${n}" ${state.settings.minutes===n?'selected':''}>${n} 分鐘</option>`).join('')}</select></label><button type="button" class="sa-primary" data-sa-start>${stats.diagnosed?'開始新情境':'開始診斷'}</button></div>`);body.querySelector('[data-sa-start]').addEventListener('click',()=>start({minutes:Number(body.querySelector('[data-sa-minutes]').value),scope:body.querySelector('[data-sa-scope]').value}));body.querySelector('[data-sa-scope]').addEventListener('change',event=>{state.settings.scope=event.target.value;save(true);});return;
  }
  const spec=s.tasks[s.cursor],problem=generate(course,spec.family,spec.seed),draft=s.drafts[s.cursor]||{},result=s.results[s.cursor];
  body.innerHTML=`<div class="sa-round"><span>${s.cursor+1} / ${s.tasks.length} · ${esc(problem.skill)} · ${esc(levels[problem.level])}</span><button type="button" data-sa-end>結束這回合</button></div><h4>${esc(problem.title)}</h4><p class="sa-context">${esc(problem.context)}</p><form data-sa-form novalidate>${fieldsHTML(problem,draft,!!result)}<div class="sa-form-error" role="alert"></div>${!result?`<div class="sa-controls"><button type="submit" class="sa-primary">檢查推導</button><a href="#chapter-${String(problem.chapter).padStart(2,'0')}" data-sa-study>讀第 ${problem.chapter} 章</a><button type="button" data-sa-hint ${s.hinted[s.cursor]?'disabled':''}>${s.hinted[s.cursor]?'已使用提示':'給一個提示'}</button></div>`:''}</form>${s.hinted[s.cursor]?`<p class="sa-hint">${esc(problem.hint)}</p>`:''}<div class="sa-result" aria-live="polite"></div>`;
  body.querySelector('[data-sa-end]').addEventListener('click',()=>{state.session.cursor=state.session.tasks.length;save(true);focusTitle();});
  const form=body.querySelector('form');form.addEventListener('input',()=>{if(result)return;const values={};for(const f of problem.fields){const el=f.type==='choice'?form.querySelector(`input[name="${f.id}"]:checked`):form.querySelector(`input[name="${f.id}"]`);values[f.id]=el?.value??'';}state.session.drafts[s.cursor]=values;clearTimeout(saveTimer);saveTimer=setTimeout(()=>save(),180);});
  body.querySelector('[data-sa-study]')?.addEventListener('click',()=>{state.session.hinted[s.cursor]=true;save();});
  body.querySelector('[data-sa-hint]')?.addEventListener('click',()=>{state.session.hinted[s.cursor]=true;save(true);});
  form.addEventListener('submit',event=>{event.preventDefault();const values={};for(const f of problem.fields){const el=f.type==='choice'?form.querySelector(`input[name="${f.id}"]:checked`):form.querySelector(`input[name="${f.id}"]`);values[f.id]=el?.value??'';}const graded=record(state,problem,values,!!state.session.hinted[s.cursor]);if(!graded.result.valid){form.querySelector('.sa-form-error').textContent=graded.result.message;return;}state=graded.state;state.session.drafts[s.cursor]=values;state.session.results[s.cursor]={...graded.result,assisted:graded.attempt.assisted};clearTimeout(saveTimer);save(true);container.querySelector('.sa-result h4')?.focus();});
  if(result){const panel=body.querySelector('.sa-result');panel.innerHTML=`<h4 tabindex="-1">${result.passed?'所有步驟正確':'找到下一個補強點'} · ${result.correct}/${result.total}</h4><p>${result.assisted?'這次使用提示，紀錄為輔助完成。下次新情境再驗證獨立推導。':result.passed?'已記下首次無提示的結果。到期再用另一個新情境複驗。':'先用下列推導找出差異，再回到對應章節。'}</p><ol>${result.rows.map(row=>`<li><strong>${row.correct?'✓ 正確':'待補強'} · ${esc(row.label)}</strong><p>${esc(row.explanation)}</p></li>`).join('')}</ol><div class="sa-controls"><button type="button" class="sa-primary" data-sa-next>${s.cursor+1===s.tasks.length?'查看本回合成果':'下一個情境'}</button><a href="#chapter-${String(problem.chapter).padStart(2,'0')}">回到第 ${problem.chapter} 章</a>${problem.source?`<a href="${esc(problem.source[1])}" target="_blank" rel="noopener">${esc(problem.source[0])}</a>`:''}</div>`;panel.querySelector('[data-sa-next]').addEventListener('click',()=>{state.session.cursor++;save(true);focusTitle();});}
 }
 const onStorage=event=>{if(event.key===storageKey)refresh();},onPageHide=()=>{if(saveTimer){clearTimeout(saveTimer);saveTimer=null;save();}};
 root.addEventListener?.('storage',onStorage);root.addEventListener?.('pagehide',onPageHide);
 const api={storageKey,snapshot:()=>copy(state),merge:(a,b)=>merge(a,b,course),restore,exportMarkdown:()=>exportMarkdown(state),summary:now=>summary(state,now),recommend:now=>recommend(state,now),start,open(opts={}){if(!state.session||state.session.cursor>=state.session.tasks.length)start(opts);else render();container?.scrollIntoView?.({block:'start',behavior:'smooth'});focusTitle();return api;},mount(target){container=typeof target==='string'?root.document?.querySelector(target):target;if(!container)throw new Error('找不到能力診斷容器。');render();return api;},refresh,destroy(){destroyed=true;clearTimeout(saveTimer);root.removeEventListener?.('storage',onStorage);root.removeEventListener?.('pagehide',onPageHide);}};
 return api;
}
function mount(container,options){return create(options).mount(container);}
return {DAY,families,sources,labels,levels,groups,scopeOptions,filterScope,generate,grade,initial,normalize,merge,familySummary,summary,recommend,startSession,record,exportMarkdown,create,mount};
});
