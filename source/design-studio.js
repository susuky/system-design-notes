/* Engineering scenarios: all performance figures are stated workload assumptions. */
(function(root,factory){
  const api=factory(typeof module==='object'&&module.exports?require('./design-scenarios.js'):root.DesignScenarios);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.DesignStudio=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(extra){
  'use strict';
  const storageKey='sd-design-studio-v1';
  let liveState=null,liveOpen=null,pendingScenario=null;
  function open(id){
    if(!scenarios.some(s=>s.id===id))return false;
    pendingScenario=id;
    return liveOpen?liveOpen(id):true;
  }
  function localDay(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
  function snapshot(){
    let state=liveState;
    if(!state){try{const stored=JSON.parse(globalThis.localStorage.getItem(storageKey)||'null');if(stored&&typeof stored==='object'&&!Array.isArray(stored)&&stored.drafts&&typeof stored.drafts==='object'&&!Array.isArray(stored.drafts)&&scenarios.some(s=>s.id===stored.selected))state=stored;}catch(e){}}
    return JSON.parse(JSON.stringify(state||{selected:'redirect',drafts:{}}));
  }
  const stages=[{id:'normal',title:'正常流量'},{id:'peak',title:'流量尖峰'},{id:'failure',title:'尖峰中故障'}];
  const field=(key,label,value,min,max,step=1)=>({key,label,value,min,max,step});
  const select=(key,label,value,options)=>({key,label,value,options:options.map(x=>({value:x[0],label:x[1]}))});
  const scenarios=[
    {
      id:'redirect',title:'讓短網址可以準時停用',chapter:'chapter-15',lesson:'c15-url-shortening',skill:'快取一致性',minutes:20,
      brief:'平常每秒 6,000 次跳轉，尖峰為兩倍。停用的網址要在 5 秒內停止跳轉，兩個 AZ 中任一個失效時仍需服務。',
      assumptions:'每台應用節點 6,000 req/s；每個 DB 讀取副本 1,500 reads/s。DB 讀取利用率保留 30% 餘裕。每月預算 $1,400。',
      fields:[field('replicas','應用節點',2,1,24),field('db','DB 讀取副本',1,1,8),field('hit','快取命中率（%）',80,0,99),field('ttl','TTL（秒）',60,1,120),select('invalidate','撤銷策略',0,[[0,'等 TTL 到期'],[1,'版本失效通知，1 秒內完成']])],
      reference:{replicas:6,db:3,hit:95,ttl:30,invalidate:1},
      architecture:v=>['跳轉請求','應用 × '+v.replicas,'快取 '+v.hit+'%','DB 讀取副本 × '+v.db,'撤銷版本檢查'],
      notes:['說明停用事件如何到達每個 AZ，以及節點漏接事件時的處理。','若提高命中率以減少 DB，請提出可量測的命中率假設。'],
      run(v,stage){
        const rps=6000*(stage==='normal'?1:2),lost=stage==='failure'?Math.ceil(v.replicas/2):0,active=v.replicas-lost;
        const dbActive=stage==='failure'?Math.floor(v.db/2):v.db;
        const miss=rps*(1-v.hit/100),dbCap=dbActive*1500,u=dbCap?miss/dbCap:Infinity;
        const latency=u<1?5*v.hit/100+30/(1-u)*(1-v.hit/100):Infinity;
        const revocation=v.invalidate?1:v.ttl,cost=v.replicas*80+v.db*180+150+(v.invalidate?30:0);
        return {metrics:[metric('入口流量',rps,'req/s'),metric('存活應用節點',active,'台'),metric('DB 讀取',miss,'reads/s'),metric('估計平均跳轉耗時',latency,'ms'),metric('撤銷上限',revocation,'秒'),metric('每月成本',cost,'USD')],
          checks:[
            check('app','應用容量',active*6000>=rps,rps+' req/s',active*6000+' req/s','增加應用節點，並預留失去一個 AZ 的容量。','ch03-regions-zones-datacenters-racks-servers'),
            check('db','DB 利用率',u<=.7,percent(u),'≤ 70%','提高可驗證的命中率，或增加跨 AZ 讀取副本。','c05-metadata-cache'),
            check('latency','平均跳轉耗時',latency<=80,fmt(latency)+' ms','≤ 80 ms','降低 DB miss 壓力；接近飽和時等待時間會上升。','ch02-performance'),
            check('revocation','停用生效',revocation<=5,revocation+' 秒','≤ 5 秒','使用版本失效通知，或把 TTL 降到 5 秒內再承擔額外回源。','c15-url-shortening'),
            check('budget','每月預算',cost<=1400,'$'+fmt(cost),'≤ $1,400','保留故障容量後，降低過多副本與不必要的服務支出。','ch02-maintainability-security-cost')
          ],formula:'DB reads = 流量 × (1 − hit ratio)。估計讀取等待採 30 / (1 − DB utilization) ms，作為本題的排隊模型。'
        };
      }
    },
    {
      id:'orders',title:'尖峰訂單不重複扣款',chapter:'chapter-09',lesson:'ch09-delivery-guarantees',skill:'可靠訊息',minutes:25,
      brief:'平常每秒 60 筆訂單，尖峰 180 筆／秒持續一分鐘。尖峰後兩分鐘內要消化積壓，扣款效果需可去重。',
      assumptions:'每個 worker 每秒完成 20 筆；每 partition 同時交給一個 worker。故障時失去三分之一 worker。每月預算 $800。',
      fields:[field('workers','Worker 數',3,1,24),field('partitions','Partitions',2,1,24),select('queue','入口行為',0,[[0,'佇列滿時丟棄'],[1,'持久佇列與背壓']]),select('copies','Broker 副本',1,[[1,'1 份'],[3,'3 份，跨故障域']]),select('dedup','扣款去重',0,[[0,'每次重送都扣款'],[1,'操作 ID 與扣款結果原子提交']]),field('retention','訊息保留（分鐘）',5,1,120)],
      reference:{workers:12,partitions:12,queue:1,copies:3,dedup:1,retention:10},
      architecture:v=>['訂單入口',v.queue?'持久佇列':'無保留入口','Partitions × '+v.partitions,'Workers × '+v.workers,v.dedup?'扣款 ID／結果交易':'扣款服務'],
      notes:['描述 DB commit 與 ACK 的先後順序，並處理 ACK 遺失。','說明拒絕、等待與重送各自回給客戶端的訊息。'],
      run(v,stage){
        const incoming=stage==='normal'?60:180,lost=stage==='failure'?Math.ceil(v.workers/3):0,workers=v.workers-lost;
        const capacity=Math.min(workers,v.partitions)*20,backlog=Math.max(0,incoming-capacity)*60;
        const drain=backlog===0?0:capacity>60?backlog/(capacity-60):Infinity;
        const oldest=capacity?backlog/capacity:Infinity,cost=v.workers*35+v.partitions*8+v.copies*30+(v.queue?40:0)+(v.dedup?15:0);
        return {metrics:[metric('到達率',incoming,'orders/s'),metric('處理能力',capacity,'orders/s'),metric('尖峰後積壓',backlog,'筆'),metric('回復時間',drain,'秒'),metric('最長預估排隊',oldest,'秒'),metric('每月成本',cost,'USD')],
          checks:[
            check('drain','兩分鐘內追平',drain<=120,fmt(drain)+' 秒','≤ 120 秒','增加有效 worker 與 partition，保留處理持續新流量的能力。','c06-queue'),
            check('durable','工作可恢復',v.queue===1&&v.copies===3,v.queue?'持久佇列，'+v.copies+' 副本':'可能丟棄','持久佇列、3 副本','將已接受的訂單持久化並跨故障域保存，滿載時回應可重試的拒絕。','ch09-delivery-guarantees'),
            check('dedup','扣款副作用去重',v.dedup===1,v.dedup?'原子去重':'會重複扣款','操作 ID 與結果原子提交','把扣款識別與效果綁在同一交易，重送時回傳既有結果。','ch09-when-retry'),
            check('retention','保留時間足夠',oldest+60<=v.retention*60,fmt(oldest+60)+' 秒',v.retention*60+' 秒內','延長訊息保留或減少積壓，讓最早的訊息在處理前仍存在。','c06-full-empty'),
            check('budget','每月預算',cost<=800,'$'+fmt(cost),'≤ $800','用吞吐與恢復期限反推最少資源，避免無效的閒置 worker。','ch11-scale-consumption')
          ],formula:'積壓 = max(0, 到達率 − 處理率) × 60；追平時間 = 積壓 / (處理率 − 平常到達率)。'
        };
      }
    },
    {
      id:'rag',title:'為企業文件建立可信 RAG',chapter:'chapter-20',lesson:'c20-rag-security-eval',skill:'檢索與排序',minutes:25,
      brief:'每題有 4 份必要證據，原始順位為 1、4、9、15。平常 20 queries/s，尖峰翻倍；輸出要完整引用四份證據，租戶資料不可互通。',
      assumptions:'每個檢索副本可服務 30 queries/s；輸入 token 單價 $2／百萬，重排每題 $0.002。固定 prompt 占 500 tokens。每千題成本上限 $8。',
      fields:[field('replicas','檢索副本',2,1,12),field('k','檢索候選數',12,4,64),field('chunk','每份證據 tokens',350,100,1000,50),field('context','可用 context tokens',4096,1024,16384,512),select('rerank','重排',0,[[0,'保留原始順位'],[1,'把相關證據移到最前']]),select('acl','權限過濾',0,[[0,'不過濾'],[1,'只在顯示答案時隱藏'],[2,'檢索時與組裝 context 時查目前 ACL']]),field('lag','更新／刪除延遲（秒）',60,1,300)],
      reference:{replicas:3,k:16,chunk:250,context:2048,rerank:1,acl:2,lag:10},
      architecture:v=>['使用者／租戶',v.acl===2?'目前 ACL 過濾':'檢索入口','Top '+v.k+' 候選',v.rerank?'證據重排':'原始排序','Context 預算 '+v.context,'附引用答案'],
      notes:['說明文件刪除如何同步到 chunk、索引、ACL 與快取。','為檢索失敗與生成失敗各寫一個可觀察的指標。'],
      run(v,stage){
        const rps=stage==='normal'?20:40,active=v.replicas-(stage==='failure'?1:0),capacity=active*30;
        const relevant=[1,4,9,15],found=relevant.filter(x=>x<=v.k).length,slots=Math.max(0,Math.floor((v.context-500)/v.chunk));
        const evidence=v.rerank?Math.min(slots,found):relevant.filter(x=>x<=Math.min(v.k,slots)).length;
        const used=(v.rerank?Math.min(v.k,slots,found):Math.min(v.k,slots))*v.chunk+500;
        const cost=used*.002+(v.rerank?2:0)+v.replicas*120/(20*86400*30)*1000;
        return {metrics:[metric('查詢流量',rps,'queries/s'),metric('存活檢索容量',capacity,'queries/s'),metric('召回證據',found,'/ 4'),metric('送入模型的證據',evidence,'/ 4'),metric('輸入 token',used,'tokens'),metric('每千題成本',cost,'USD')],
          checks:[
            check('capacity','檢索餘裕',rps<=capacity*.7,rps+' queries/s',fmt(capacity*.7)+' queries/s','增加副本，讓故障後仍有 30% 容量餘裕。','c12-autoscaling'),
            check('evidence','必要證據完整',evidence===4,evidence+' / 4','4 / 4','取回第 15 名證據，並以重排或足夠 context 保留四份相關內容。','c20-rag-retrieval'),
            check('acl','租戶隔離',v.acl===2,v.acl===2?'模型前已過濾':'未授權資料可能進入模型','檢索與 context 都確認 ACL','權限在模型讀到內容前生效，租戶快取也依相同邊界隔離。','c20-rag-security-eval'),
            check('fresh','文件撤銷時效',v.lag<=30,v.lag+' 秒','≤ 30 秒','縮短索引更新與刪除的端到端延遲，並對目前 ACL 做即時檢查。','c20-rag-index'),
            check('budget','每千題預算',cost<=8,'$'+fmt(cost),'≤ $8','減少無關 context；比較重排成本與節省的輸入 tokens。','c22-llm-economics')
          ],formula:'證據以完整 chunk 放入 context。重排模式挑選已召回的相關證據；本題固定這四份的相關性標記。'
        };
      }
    },
    {
      id:'llm',title:'百萬 DAU 的 LLM 助理',chapter:'chapter-24',lesson:'c24-capstone-requirements',skill:'LLM 容量設計',minutes:45,capstone:true,
      brief:'100 萬 DAU，每人每天 10 次請求，平均輸入 1,200、輸出 300 tokens。每個 replica 是一組 GPU，分散在三個 AZ，尖峰為平均的 5 倍；失去一個 AZ 時仍服務尖峰流量。',
      assumptions:'量測條件：每 replica prefill 30k tokens/s、decode 6k tokens/s、生成 40 tokens/s/序列。每組 GPU 的 KV 預算合計 128 GiB，模型每 token 為 128 KiB（FP16）；每組每天 $120，固定服務每天 $90。每日預算 $8,500。',
      fields:[field('replicas','GPU replicas',20,3,180),field('prefix','可共用 prefix（%）',20,0,60),field('context','每序列 KV 預留 tokens',8192,8192,32768,1024),select('kvbytes','KV 精度',2,[[2,'FP16／BF16：2 bytes'],[1,'經品質驗收的 1 byte KV']]),field('output','每請求輸出 tokens',300,100,1200,50),select('admission','入場政策',0,[[0,'無上限排隊'],[1,'租戶配額、期限與 token 預算']])],
      reference:{replicas:66,prefix:30,context:8192,kvbytes:2,output:300,admission:1},
      architecture:v=>['租戶／請求',v.admission?'配額與期限入場':'無界等待','Prefix cache '+v.prefix+'%','Prefill／Decode replicas × '+v.replicas,'KV '+v.context+' tokens／序列','串流回傳／追蹤'],
      notes:['寫出 TTFT 與 token 間隔的獨立 SLO，並設計可重現的混合長短請求壓測。','選一個 provider 故障或成本突升情境，交代替代模型、品質門檻及費用上限。','比較增加 replicas、縮短輸出、降低 KV 精度三種方案；指出哪一項會改變產品承諾。'],
      run(v,stage){
        const average=1e6*10/86400,rps=average*(stage==='normal'?1:5),lost=stage==='failure'?Math.ceil(v.replicas/3):0,active=v.replicas-lost;
        const input=rps*1200*(1-v.prefix/100),output=rps*v.output,prefill=active?input/(active*30000):Infinity,decode=active?output/(active*6000):Infinity;
        const kvGiB=128*1024*v.context*(v.kvbytes/2)/Math.pow(2,30),slots=Math.floor(128/kvGiB),concurrent=rps*(.3+v.output/40),needed=active?concurrent/active:Infinity;
        const cost=v.replicas*120+90;
        return {metrics:[metric('請求流量',rps,'req/s'),metric('存活 replicas',active,'台'),metric('Prefill 利用率',prefill*100,'%'),metric('Decode 利用率',decode*100,'%'),metric('每台在途序列',needed,'條'),metric('每台 KV 序列容量',slots,'條'),metric('每日成本',cost,'USD')],
          checks:[
            check('prefill','Prefill 餘裕',prefill<=.7,percent(prefill),'≤ 70%','增加 replicas，或以可共用且已驗證的 prefix 減少 prefill 工作。','c19-prefill-decode'),
            check('decode','Decode 餘裕',decode<=.7,percent(decode),'≤ 70%','以故障後存活節點反推部署量；prefix cache 不會減少輸出 token。','c24-capstone-requirements'),
            check('kv','KV 記憶體',needed<=slots,fmt(needed)+' 條／台',slots+' 條／台','降低每條保留長度、增加 replicas，或使用已通過品質驗收的 KV 精度。','c19-kv-cache'),
            check('contract','產品輸出承諾',v.output>=300,v.output+' tokens','≥ 300 tokens','本產品承諾 300 tokens；用足夠容量維持該承諾。','c24-capstone-requirements'),
            check('admission','過載可控制',v.admission===1,v.admission?'配額與期限已設定':'無界排隊','配額、期限、token 預算','明確限制入場與等待，讓資源不足時回應可重試狀態並保護其他租戶。','c24-capstone-failures'),
            check('budget','每日預算',cost<=8500,'$'+fmt(cost),'≤ $8,500','保留必要故障餘裕後，檢查是否超配；比較精度與 prefix 策略的效益。','c22-llm-economics')
          ],formula:'RPS = DAU × 每日請求 / 86400 × 尖峰倍率；prefill 與 decode 分別計算。每台在途序列用 RPS × (0.3 + output / 40) / 存活 replicas 估算。'
        };
      }
    },
    {
      id:'training',title:'讓 70B 訓練跑完也能恢復',chapter:'chapter-18',lesson:'c18-training-recovery',skill:'分散式訓練',minutes:30,
      brief:'70B 模型訓練 1T tokens，要在 60 天內完成；optimizer 等訓練狀態為 16 bytes/param。慢網路與機器故障也要列入計畫。',
      assumptions:'單 GPU 80 GB、峰值 300 TFLOP/s、每 GPU-hour $2；activations 與暫存預留 32 GB。慢網路時 MFU 減為四分之三；故障階段失去 1/8 GPU 且每天重啟兩次。總預算 $3M。',
      fields:[field('gpus','GPU 數量',512,32,2048,32),select('shards','每個分片群組 GPU',16,[[1,'1'],[2,'2'],[4,'4'],[8,'8'],[16,'16'],[32,'32'],[64,'64'],[128,'128'],[256,'256']]),field('mfu','正常 MFU（%）',40,10,60),field('interval','Checkpoint 間隔（分鐘）',60,10,120,5),field('bandwidth','Checkpoint 吞吐（GB/s）',2,1,20)],
      reference:{gpus:1024,shards:32,mfu:45,interval:30,bandwidth:10},
      architecture:v=>['資料分片／讀取游標','GPU × '+v.gpus,'分片群組 × '+v.shards,'Optimizer／RNG 狀態','Checkpoint 每 '+v.interval+' 分鐘','故障恢復／續訓'],
      notes:['指出 checkpoint 包含哪些狀態，以及如何確認所有分片來自同一步。','說明實測 MFU 應使用哪種 batch、sequence length 與網路拓樸。'],
      run(v,stage){
        const active=v.gpus-(stage==='failure'?Math.ceil(v.gpus/8):0),mfu=v.mfu/100*(stage==='peak'?.75:1),memory=70*16/v.shards+32;
        const checkpoint=70*16/v.bandwidth,failurePerDay=stage==='failure'?2:0;
        const overhead=checkpoint/(v.interval*60)+failurePerDay*(v.interval*30+checkpoint)/86400;
        const rawDays=6*70e9*1e12/(active*300e12*mfu)/86400,days=overhead<1?rawDays/(1-overhead):Infinity,cost=v.gpus*2*24*days;
        return {metrics:[metric('存活 GPU',active,'張'),metric('每 GPU 記憶體',memory,'GB'),metric('Checkpoint 寫入',checkpoint,'秒'),metric('Checkpoint／恢復開銷',overhead*100,'%'),metric('預估完成時間',days,'天'),metric('總算力成本',cost,'USD')],
          checks:[
            check('layout','分片配置',v.shards<=active&&active%v.shards===0,active+' GPU / '+v.shards+' shards','整數個分片群組','讓正常與故障後的存活 GPU 都能組成完整分片群組。','c18-parallelism'),
            check('memory','單卡記憶體',memory<=72,fmt(memory)+' GB','≤ 72 GB','增加狀態分片數，保留 10% 空間並包含 activations 與暫存。','c18-training-memory'),
            check('overhead','恢復開銷',overhead<=.15,percent(overhead),'≤ 15%','增加 checkpoint 吞吐，並平衡保存頻率與故障重算時間。','c18-training-recovery'),
            check('deadline','完成期限',days<=60,fmt(days)+' 天','≤ 60 天','增加有效算力或改善可實測的 MFU，連同 I/O 與恢復成本重算。','c18-training-recovery'),
            check('budget','算力總預算',cost<=3e6,'$'+fmt(cost),'≤ $3,000,000','比較 GPU 數量與完成時間的乘積，避免只看單日費用。','c18-training-memory')
          ],formula:'計算量採 6 × 參數量 × tokens。Checkpoint／恢復開銷 = 寫入時間 / 間隔 + 每日故障次數 × (半個間隔 + 載入時間) / 86400。'
        };
      }
    },
    {
      id:'recommendation',title:'推薦頁在特徵庫故障時繼續服務',chapter:'chapter-23',lesson:'c23-recommendation',skill:'檢索與排序',minutes:25,
      brief:'平常 1,000 req/s，尖峰 2,500 req/s。每次至少精排 1,000 個候選，估計回應需低於 150 ms。特徵庫變慢時也要回傳可用推薦。',
      assumptions:'每台 ranking replica 200 req/s；每候選 0.2 ms，其他工作 35 ms。故障時失去四分之一 replica，特徵庫額外等待 200 ms；啟用備選特徵時額外 10 ms。每月預算 $2,000。',
      fields:[field('replicas','Ranking replicas',8,1,48),field('candidates','精排候選',1000,500,5000,100),field('parallel','並行路數',10,1,100),field('freshness','備選特徵最大年齡（秒）',300,30,900,30),select('fallback','特徵庫逾時',0,[[0,'繼續等待'],[1,'使用有時效上限的備選特徵']])],
      reference:{replicas:20,candidates:1000,parallel:32,freshness:60,fallback:1},
      architecture:v=>['候選召回 ≥ '+v.candidates,v.fallback?'線上／備選特徵':'線上特徵庫','Ranking × '+v.replicas,'每次並行 '+v.parallel,'即時庫存過濾','推薦頁'],
      notes:['為 freshness 設定可監測的上限，說明備選資料超過上限時的行為。','提出候選縮減的品質指標，再比較延遲節省。'],
      run(v,stage){
        const rps=stage==='normal'?1000:2500,active=v.replicas-(stage==='failure'?Math.ceil(v.replicas/4):0),util=rps/(active*200);
        const rank=Math.ceil(v.candidates/v.parallel)*.2,feature=stage==='failure'?(v.fallback?10:200):0,latency=util<1?35+rank/(1-util)+feature:Infinity;
        const cost=v.replicas*70+v.parallel*2+6000/v.freshness;
        return {metrics:[metric('請求流量',rps,'req/s'),metric('存活 replicas',active,'台'),metric('服務利用率',util*100,'%'),metric('精排本身耗時',rank,'ms'),metric('估計回應時間',latency,'ms'),metric('每月成本',cost,'USD')],
          checks:[
            check('latency','回應期限',latency<=150,fmt(latency)+' ms','≤ 150 ms','增加 replicas 降低排隊，或在保留候選品質下調整並行度。','c23-search-ranking'),
            check('candidates','候選品質門檻',v.candidates>=1000,v.candidates+' 個','≥ 1,000 個','保留本情境要求的最低候選數，將改善集中在排程與容量。','c23-recommendation'),
            check('fallback','特徵故障可降級',v.fallback===1,v.fallback?'有界備選特徵':'依賴持續阻塞','啟用備選特徵','為特徵庫設 deadline，逾時後使用受新鮮度限制的備選資料。','c13-circuit-breaker'),
            check('freshness','備選特徵時效',v.freshness<=120,v.freshness+' 秒','≤ 120 秒','縮短備選特徵更新週期，並監測實際資料年齡。','c17-feature-store'),
            check('budget','每月預算',cost<=2000,'$'+fmt(cost),'≤ $2,000','比較並行度、節點數與更新成本，保留故障後必要餘裕。','c23-search-ranking')
          ],formula:'Rank 時間 = ceil(候選 / 並行路數) × 0.2 ms。回應估計 = 35 + rank / (1 − utilization) + 特徵等待。'
        };
      }
    }
  ];
  if(extra)scenarios.push(...extra.scenarios);
  const baseSources={
    redirect:[{title:'Redis：快取失效與 client-side caching',url:'https://redis.io/docs/latest/develop/clients/client-side-caching/'}],
    orders:[{title:'Apache Kafka：持久日誌與傳遞語意',url:'https://kafka.apache.org/design/'}],
    rag:[{title:'RAG 原始研究',url:'https://arxiv.org/abs/2005.11401'}],
    llm:[{title:'PagedAttention：KV cache 與推論服務',url:'https://arxiv.org/abs/2309.06180'}],
    training:[{title:'ZeRO：模型狀態分片',url:'https://arxiv.org/abs/1910.02054'}],
    recommendation:[{title:'Google：候選生成與推薦排序',url:'https://research.google/pubs/deep-neural-networks-for-youtube-recommendations/'}]
  };
  for(const s of scenarios)if(baseSources[s.id])s.sources=baseSources[s.id];
  const chapterMap={
    redirect:[1,2,3,5,15],orders:[4,6,9,10,11],rag:[5,16,20,22],llm:[2,3,12,19,22,24],training:[3,6,10,18],recommendation:[13,17,23],
    chat:[4,8,9,11],feed:[4,5,8,11],collab:[4,7,9],search:[7,9,16,23],pipeline:[6,7,9,10],video:[3,8,10],filesync:[4,7,9],
    'rate-limit':[5,12,13],ticketing:[2,7,9,12],payments:[5,7,9],webhooks:[4,9,13],observability:[2,7,14,16,22],scheduler:[6,9,12,21],geo:[7,11,17]
  };
  for(const s of scenarios)s.relatedChapters=[...new Set([s.chapter,...(chapterMap[s.id]||[]).map(n=>'chapter-'+String(n).padStart(2,'0'))])];
  const reasoningFields=[
    {key:'requirements',label:'需求與範圍',prompt:'誰會使用？寫出流量、延遲、資料正確性與成本門檻。',levels:['只列產品或技術名稱。','指出使用者與主要流程，但成功門檻仍模糊。','用流量、期限、正確性與成本定義可驗收的需求，說明範圍。','處理互相衝突的需求，指出誰決定優先順序及什麼證據會改變範圍。']},
    {key:'estimate',label:'估算與單位',prompt:'列出最關鍵的算式、單位與故障後存活容量。',levels:['只有結果，沒有算式與單位。','有主要算式，尚未處理尖峰或故障後的有效容量。','算式、單位、利用率和故障後存活容量都可重算。','做過敏感度分析，指出哪個不確定假設最值得先實測。']},
    {key:'decisions',label:'設計取捨',prompt:'為什麼選這個配置？比較另一個可行方案，說出代價。',levels:['只寫出選用的元件。','提出原因，尚未公平比較替代方案。','用相同工作負載比較至少兩個可行方案，說明成本與風險。','說明何時應改選另一方案，並設計小規模實驗驗證關鍵差異。']},
    {key:'failure',label:'故障與恢復',prompt:'選一個故障，寫出接受、持久化、回應與重試的順序。',levels:['只有「重試」或「備援」等名稱。','描述故障現象與初步處理。','推演接受、持久化、回應、重送及恢復順序，處理重複或遺失。','以反例攻擊流程，定義資料不變量、恢復上限與人工接手條件。']},
    {key:'validation',label:'實測與上線',prompt:'用什麼負載、指標與失敗門檻驗證？何時停止放量或回退？',levels:['只寫「測試」或「監控」。','有指標，尚未定義負載與停止門檻。','定義工作負載、觀察時間、成功與停止門檻，以及回退步驟。','安排故障注入、資料對帳與觀察責任，說明回退後如何驗證恢復。']}
  ];
  function portfolio(state=snapshot()){
    return scenarios.filter(s=>state.drafts&&state.drafts[s.id]).map(s=>{
      const d=state.drafts[s.id],reasoning=Object.assign({},d.reasoning||{});
      if(!reasoning.decisions&&d.notes)reasoning.decisions=d.notes;
      return {id:s.id,title:s.title,chapter:s.chapter,relatedChapters:s.relatedChapters.slice(),values:Object.assign({},d.values||{}),results:JSON.parse(JSON.stringify(d.results||{})),notes:d.notes||'',reasoning,reasoningReviews:JSON.parse(JSON.stringify(d.reasoningReviews||{})),assisted:!!d.assisted,updatedAt:d.updatedAt||0};
    });
  }
  function reviewLevel(value){return typeof value==='number'&&Number.isInteger(value)&&value>=0&&value<=3?value:typeof value==='string'&&/^[0-3]$/.test(value)?Number(value):-1;}
  function critique(id,values,results={},reasoning={},reviews={}){
    const s=find(id),tested=stages.filter(st=>results[st.id]&&results[st.id].valid);
    const failed=tested.flatMap(st=>evaluate(id,values,st.id).checks.filter(c=>!c.pass).map(c=>({stage:stageLabel(id,st.id),label:c.label,actual:c.actual,target:c.target,fix:c.fix,lesson:c.lesson})));
    const items=reasoningFields.map(f=>{const r=reviews[f.key]||{},level=reviewLevel(r.level),evidence=String(r.evidence||'').trim(),hasDraft=!!String(reasoning[f.key]||'').trim();return {key:f.key,label:f.label,level,evidence,hasDraft,reviewed:hasDraft&&level>=0&&!!evidence,ready:hasDraft&&level>=2&&!!evidence,next:f.levels[Math.min(3,level+1)],levels:f.levels.slice()};});
    const reasoningReview={kind:'self-review',items,reviewed:items.filter(x=>x.reviewed).length,total:items.length,ready:items.every(x=>x.ready)};
    return {tested:tested.length,totalStages:stages.length,failed,missing:reasoningFields.filter(f=>!String(reasoning[f.key]||'').trim()).map(f=>({key:f.key,label:f.label,prompt:f.prompt})),reasoningReview,readyForDiscussion:tested.length===stages.length&&failed.length===0&&reasoningReview.ready,prompts:s.notes.slice(),sources:(s.sources||[]).map(x=>({...x}))};
  }
  function fmt(n){return Number.isFinite(n)?Number(n.toFixed(2)).toLocaleString('en-US',{maximumFractionDigits:2}):'無法追平';}
  function percent(n){return Number.isFinite(n)?fmt(n*100)+'%':'容量不足';}
  function metric(label,value,unit){return {label,value,unit};}
  function check(id,label,pass,actual,target,fix,lesson){return {id,label,pass:!!pass,actual,target,fix,lesson};}
  function architecture(id,raw){const s=find(id),values=Object.fromEntries(s.fields.map(f=>[f.key,Number(raw&&raw[f.key])]));return s.architecture(values);}
  function defaults(id){const s=find(id);return Object.fromEntries(s.fields.map(f=>[f.key,f.value]));}
  function find(id){const s=scenarios.find(x=>x.id===id);if(!s)throw new Error('未知的設計情境。');return s;}
  function evaluate(id,raw,stage='normal'){
    const s=find(id);
    if(!stages.some(x=>x.id===stage))return {valid:false,error:'請選擇正常、尖峰或故障階段。',score:0,passed:false};
    const v={};
    for(const f of s.fields){
      const rawValue=raw&&raw[f.key];
      if(rawValue===null||rawValue===undefined||String(rawValue).trim()==='')return {valid:false,error:'請填寫「'+f.label+'」。',field:f.key,score:0,passed:false};
      const n=Number(rawValue);
      const allowed=f.options?f.options.some(x=>x.value===n):Number.isFinite(n)&&n>=f.min&&n<=f.max&&Math.abs((n-f.min)/f.step-Math.round((n-f.min)/f.step))<1e-8;
      if(!Number.isFinite(n)||!allowed)return {valid:false,error:'「'+f.label+'」請使用'+(f.options?'提供的選項。':f.min+'–'+f.max+'，間隔 '+f.step+'。'),field:f.key,score:0,passed:false};
      v[f.key]=n;
    }
    const r=s.run(v,stage),passCount=r.checks.filter(c=>c.pass).length;
    return Object.assign({valid:true,id,stage,values:v,passed:passCount===r.checks.length,score:passCount/r.checks.length},r);
  }
  function allStages(id,values){return Object.fromEntries(stages.map(s=>[s.id,evaluate(id,values,s.id)]));}
  function exportMarkdown(id,values,results,notes,reasoning={},reviews={}){
    const s=find(id);
    let out='# '+s.title+'\n\n'+s.brief+'\n\n## 工作負載與假設\n\n'+s.assumptions+'\n\n## 我的設計\n\n';
    for(const f of s.fields){const option=f.options&&f.options.find(o=>o.value===Number(values[f.key]));out+='- '+f.label+'：'+(option?option.label:values[f.key])+'\n';}
    out+='\n## 驗收\n\n| 階段 | 結果 | 通過條件 |\n|---|---|---|\n';
    for(const stage of stages){const r=results&&results[stage.id];out+='| '+stageLabel(s.id,stage.id)+' | '+(r?(r.passed?'通過':'需修改'):'尚未測試')+' | '+(r&&r.valid?r.checks.filter(c=>c.pass).length+' / '+r.checks.length:'—')+' |\n';}
    for(const stage of stages){const r=results&&results[stage.id];if(r&&r.valid){out+='\n### '+stageLabel(s.id,stage.id)+'\n\n';for(const c of r.checks)out+='- '+(c.pass?'通過':'需修改')+'：'+c.label+'，'+c.actual+'；目標 '+c.target+(c.pass?'':'。'+c.fix)+'\n';}}
    out+='\n## 設計取捨\n\n'+(notes&&notes.trim()?notes.trim():'尚未填寫。')+'\n\n## 延伸驗證\n\n'+s.notes.map(x=>'- '+x).join('\n')+'\n\n教材：#'+s.lesson+'\n';
    out+='\n## 設計推理\n\n'+reasoningFields.filter(f=>f.key!=='decisions').map(f=>'### '+f.label+'\n\n'+String(reasoning[f.key]||(f.key==='decisions'?notes:'')||'尚未填寫。')).join('\n\n')+'\n';
    out+='\n## 理由自評與證據\n\n'+reasoningFields.map(f=>{const r=reviews[f.key];return '- '+f.label+'：'+(r&&reviewLevel(r.level)>=0?'自評 '+r.level+' / 3；'+String(r.evidence||'尚未補上支持證據'):'尚未自評');}).join('\n')+'\n';
    if(s.sources&&s.sources.length)out+='\n## 原始資料\n\n'+s.sources.map(r=>'- ['+r.title+']('+r.url+')').join('\n')+'\n';
    return out;
  }
  function stageLabel(id,stage){if(id==='training')return {normal:'正常訓練',peak:'慢網路',failure:'故障與恢復'}[stage];return stages.find(x=>x.id===stage).title;}
  function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
  function mount(container){
    if(!container||container.dataset.designMounted)return;
    container.dataset.designMounted='true';
    container.classList.add('design-studio');
    const doc=container.ownerDocument,win=doc.defaultView;
    let saved={selected:'redirect',drafts:{}},storageIssue=false;
    try{const stored=JSON.parse(win.localStorage.getItem(storageKey)||'null');if(stored&&typeof stored==='object'&&stored.drafts&&typeof stored.drafts==='object')saved=stored;}catch(e){storageIssue=true;}
    let current=scenarios.some(s=>s.id===saved.selected)?saved.selected:'redirect';
    const requested=pendingScenario||new win.URLSearchParams(win.location.search).get('scenario');if(scenarios.some(s=>s.id===requested))current=requested;
    let result=null,architectureInstance=null;
    function draft(){if(!saved.drafts[current]||typeof saved.drafts[current]!=='object')saved.drafts[current]={values:defaults(current),stage:'normal',results:{},notes:'',assisted:false};
      const d=saved.drafts[current];d.values=Object.assign(defaults(current),d.values);if(!stages.some(s=>s.id===d.stage))d.stage='normal';if(!d.results||typeof d.results!=='object')d.results={};if(!d.reasoning||typeof d.reasoning!=='object'||Array.isArray(d.reasoning))d.reasoning={};if(!d.reasoningReviews||typeof d.reasoningReviews!=='object'||Array.isArray(d.reasoningReviews))d.reasoningReviews={};if(d.notes&&!d.reasoning.decisions)d.reasoning.decisions=d.notes;if(d.assisted&&!d.assistedOn)d.assistedOn=localDay();return d;}
    function save(touch=true){if(touch)draft().updatedAt=Date.now();saved.selected=current;liveState=saved;try{win.localStorage.setItem(storageKey,JSON.stringify(saved));storageIssue=false;}catch(e){storageIssue=true;}const status=container.querySelector('.ds-save-status');if(status)status.textContent=storageIssue?'草稿暫存於本頁；可匯出設計保存。':'草稿已保存';}
    function render(){
      if(architectureInstance){architectureInstance.destroy();architectureInstance=null;}
      const s=find(current),d=draft();
      for(const st of stages){if(d.results[st.id]&&d.results[st.id].valid)d.results[st.id]=evaluate(current,d.values,st.id);}
      const oldResult=d.results[d.stage];result=oldResult&&oldResult.valid?evaluate(current,d.values,d.stage):null;
      container.innerHTML='<div class="ds-heading"><div><p class="ds-eyebrow">工程專題</p><h2>設計、驗算、修到過關</h2></div><span class="ds-save-status" role="status">'+(storageIssue?'草稿暫存於本頁；可匯出設計保存。':'草稿已保存')+'</span></div>'+
        '<nav class="ds-quick-nav" aria-label="專題快速導覽"><button type="button" data-ds-jump="config">參數</button><button type="button" data-ds-jump="result">結果</button><button type="button" data-ds-jump="reasoning">設計推理</button><button type="button" data-ds-jump="architecture">自由架構</button></nav>'+
        '<label class="ds-picker-label" for="ds-scenario">選擇專題<select id="ds-scenario" class="ds-picker">'+[...new Set(scenarios.map(x=>x.category||'核心與 AI 系統'))].map(group=>'<optgroup label="'+esc(group)+'">'+scenarios.filter(x=>(x.category||'核心與 AI 系統')===group).map(x=>'<option value="'+x.id+'"'+(x.id===current?' selected':'')+'>'+esc(x.title)+(x.capstone?' · 綜合專題':'')+'</option>').join('')+'</optgroup>').join('')+'</select></label>'+
        '<section class="ds-brief" aria-labelledby="ds-project-title"><div class="ds-brief-top"><h3 id="ds-project-title">'+esc(s.title)+'</h3><span>'+s.minutes+' 分鐘</span></div><p>'+esc(s.brief)+'</p><details><summary>情境數據與模型</summary><p>'+esc(s.assumptions)+'</p></details><a class="ds-lesson" href="#'+s.lesson+'">閱讀相關知識</a>'+(s.sources&&s.sources.length?'<details class="ds-sources"><summary>原始資料</summary><ul>'+s.sources.map(r=>'<li><a href="'+esc(r.url)+'" target="_blank" rel="noopener noreferrer">'+esc(r.title)+'</a></li>').join('')+'</ul></details>':'')+'</section>'+
        '<nav class="ds-stages" aria-label="專題驗收階段">'+stages.map((st,i)=>'<button type="button" data-ds-stage="'+st.id+'"'+(d.stage===st.id?' aria-current="step"':'')+'><span>'+(i+1)+'</span>'+esc(stageLabel(current,st.id))+'<strong data-ds-stage-status="'+st.id+'">'+(d.results[st.id]&&d.results[st.id].passed?'通過':'待驗收')+'</strong></button>').join('')+'</nav>'+
        '<div class="ds-workspace"><section class="ds-design" aria-labelledby="ds-config-heading"><h4 id="ds-config-heading">配置</h4><form class="ds-form" novalidate>'+s.fields.map(f=>{
          const value=d.values[f.key];return '<label for="ds-field-'+f.key+'">'+esc(f.label)+(f.options?'<select id="ds-field-'+f.key+'" name="'+f.key+'">'+f.options.map(o=>'<option value="'+o.value+'"'+(Number(value)===o.value?' selected':'')+'>'+esc(o.label)+'</option>').join('')+'</select>':'<input id="ds-field-'+f.key+'" name="'+f.key+'" inputmode="decimal" type="number" min="'+f.min+'" max="'+f.max+'" step="'+f.step+'" value="'+esc(value)+'">')+'</label>';
        }).join('')+'<div class="ds-actions"><button class="button" type="submit">測試這個設計</button><button type="button" data-ds-action="reset">重新設計</button></div></form>'+
        '<div class="ds-architecture" aria-label="目前架構">'+architecture(current,d.values).map(x=>'<span>'+esc(x)+'</span>').join('')+'</div></section>'+
        '<section class="ds-results" aria-labelledby="ds-results-heading"><h4 id="ds-results-heading">驗收結果</h4><div class="ds-result-body"></div></section></div>'+
        '<section class="ds-notebook"><label for="ds-notes">設計取捨<textarea id="ds-notes" rows="4" placeholder="為什麼選這個配置？下一個要實測的假設是什麼？">'+esc(d.notes||'')+'</textarea></label><details><summary>追問與延伸驗證</summary><ul>'+s.notes.map(n=>'<li>'+esc(n)+'</li>').join('')+'</ul></details>'+
        '<details class="ds-reasoning"><summary>需求、估算與故障推演</summary><div class="ds-reasoning-fields">'+reasoningFields.filter(f=>f.key!=='decisions').map(f=>'<label for="ds-reasoning-'+f.key+'">'+esc(f.label)+'<textarea id="ds-reasoning-'+f.key+'" data-ds-reasoning="'+f.key+'" rows="3" placeholder="'+esc(f.prompt)+'">'+esc(d.reasoning[f.key]||'')+'</textarea></label>').join('')+'</div></details><details class="ds-rubric"><summary>理由自評與支持證據</summary>'+reasoningFields.map(f=>{const r=d.reasoningReviews[f.key]||{};return '<fieldset><legend>'+esc(f.label)+'</legend><ol start="0">'+f.levels.map(level=>'<li>'+esc(level)+'</li>').join('')+'</ol><label for="ds-review-level-'+f.key+'">目前做到哪一步<select id="ds-review-level-'+f.key+'" data-ds-review-level="'+f.key+'"><option value="">選擇自評</option>'+f.levels.map((level,i)=>'<option value="'+i+'"'+(reviewLevel(r.level)===i?' selected':'')+'>'+i+' · '+['尚未處理','提出方向','有理由與證據','能應對反例'][i]+'</option>').join('')+'</select></label><label for="ds-review-evidence-'+f.key+'">支持這個自評的段落、算式或實驗結果<textarea id="ds-review-evidence-'+f.key+'" data-ds-review-evidence="'+f.key+'" rows="2">'+esc(r.evidence||'')+'</textarea></label></fieldset>';}).join('')+'</details><button type="button" class="ds-review-button" data-ds-action="critique">檢視設計與追問</button><div class="ds-critique" aria-live="polite"></div>'+
        '<div class="ds-actions"><button type="button" data-ds-action="export">匯出設計與測試結果</button><button type="button" data-ds-action="baseline">設為比較基準</button></div><details class="ds-reference"><summary>參考設計與取捨</summary><p>將範例帶入三個階段，觀察每一項門檻。</p><dl>'+s.fields.map(f=>{const val=s.reference[f.key],opt=f.options&&f.options.find(o=>o.value===val);return '<div><dt>'+esc(f.label)+'</dt><dd>'+esc(opt?opt.label:val)+'</dd></div>';}).join('')+'</dl><button type="button" data-ds-action="reference">套用參考設計</button></details></section>';
      const architectureHost=doc.createElement('section');architectureHost.id='ds-open-architecture';container.append(architectureHost);
      if(win.ArchitectureWorkbench)architectureInstance=win.ArchitectureWorkbench.mount(architectureHost,{state:d.architecture,scenario:current,onChange:value=>{d.architecture=value;save();},onAttempt:(evaluation,value)=>{if(evaluation.valid)win.dispatchEvent(new win.CustomEvent('course:attempt',{detail:{id:'architecture-'+current,skill:find(current).skill,chapter:find(current).chapter,score:evaluation.score,passed:evaluation.passed,kind:'design',assisted:!!value.assisted}}));}});
      bind();renderResult();save(false);
    }
    function renderResult(message){
      const s=find(current),d=draft(),body=container.querySelector('.ds-result-body');
      for(const stage of stages){const el=container.querySelector('[data-ds-stage-status="'+stage.id+'"]');if(el)el.textContent=d.results[stage.id]&&d.results[stage.id].passed?'通過':'待驗收';}
      if(message){body.innerHTML='<p class="ds-pending" role="status">'+esc(message)+'</p>';return;}
      if(!result){body.innerHTML='<p class="ds-pending">調整配置後執行測試，再用理由自評檢查估算、取捨與恢復流程。</p>';return;}
      if(!result.valid){body.innerHTML='<p class="ds-error" role="alert">'+esc(result.error)+'</p>';return;}
      const complete=stages.every(st=>d.results[st.id]&&d.results[st.id].passed);
      const baseline=evaluate(current,d.baseline||defaults(current),d.stage);
      body.innerHTML='<div role="status" aria-live="polite" class="ds-verdict '+(result.passed?'is-pass':'is-revise')+'"><strong>'+(complete?'三階段數值通過':result.passed?'本階段通過':'繼續調整')+'</strong><span>'+result.checks.filter(c=>c.pass).length+' / '+result.checks.length+' 條件通過</span></div>'+
        '<div class="ds-metrics">'+result.metrics.map(m=>'<div><span>'+esc(m.label)+'</span><strong>'+fmt(m.value)+' <small>'+esc(m.unit)+'</small></strong></div>').join('')+'</div>'+
        '<ul class="ds-checks">'+result.checks.map(c=>'<li class="'+(c.pass?'is-pass':'is-revise')+'"><div><span class="ds-check-mark" aria-label="'+(c.pass?'通過':'需修改')+'">'+(c.pass?'✓':'!')+'</span><strong>'+esc(c.label)+'</strong></div><p>'+esc(c.actual)+' <span class="ds-target">目標 '+esc(c.target)+'</span></p>'+(c.pass?'':'<p>'+esc(c.fix)+' <a href="#'+c.lesson+'">回到原理</a></p>')+'</li>').join('')+'</ul>'+
        '<details class="ds-comparison"><summary>與起始配置比較</summary><div class="ds-table-wrap"><table><caption>'+esc(stageLabel(current,d.stage))+'</caption><thead><tr><th scope="col">指標</th><th scope="col">基準</th><th scope="col">目前</th></tr></thead><tbody>'+result.metrics.map((m,i)=>'<tr><th scope="row">'+esc(m.label)+'</th><td>'+(baseline.valid?fmt(baseline.metrics[i].value):'—')+'</td><td>'+fmt(m.value)+' '+esc(m.unit)+'</td></tr>').join('')+'</tbody></table></div></details>'+
        '<details><summary>計算方式</summary><p>'+esc(result.formula)+'</p></details>'+
        (result.passed&&!complete?'<button type="button" class="ds-next" data-ds-action="next">測試下一個階段</button>':'');
      const next=body.querySelector('[data-ds-action="next"]');if(next)next.addEventListener('click',()=>{const pending=stages.find(st=>!d.results[st.id]||!d.results[st.id].passed);d.stage=pending.id;save();render();container.querySelector('.ds-stages [aria-current]').focus();});
    }
    function clearReasoningReviews(key){const d=draft();if(key)delete d.reasoningReviews[key];else d.reasoningReviews={};container.querySelectorAll('[data-ds-review-level],[data-ds-review-evidence]').forEach(input=>{if(!key||(input.dataset.dsReviewLevel||input.dataset.dsReviewEvidence)===key)input.value='';});const box=container.querySelector('.ds-critique');if(box)box.textContent='設計已修改，請重新對照理由自評。';}
    function invalidate(){
      const d=draft();for(const field of find(current).fields){d.values[field.key]=container.querySelector('[name="'+field.key+'"]').value;}
      d.results={};result=null;clearReasoningReviews();save();
      container.querySelector('.ds-critique').textContent='';
      container.querySelector('.ds-architecture').innerHTML=architecture(current,d.values).map(x=>'<span>'+esc(x)+'</span>').join('');
      renderResult('配置已修改，重新測試後更新結果。');
    }
    function bind(){
      const d=draft();
      container.querySelectorAll('[data-ds-jump]').forEach(b=>b.onclick=()=>{const target=b.dataset.dsJump==='config'?container.querySelector('.ds-design'):b.dataset.dsJump==='result'?container.querySelector('.ds-results'):b.dataset.dsJump==='reasoning'?container.querySelector('.ds-notebook'):container.querySelector('#ds-open-architecture');if(target){target.scrollIntoView({block:'start'});const focus=target.querySelector('h3,h4,textarea,button,input,select,summary');if(focus){if(!focus.matches('textarea,button,input,select,summary'))focus.setAttribute('tabindex','-1');focus.focus({preventScroll:true});}}});
      container.querySelector('.ds-picker').addEventListener('change',e=>{current=e.target.value;save();render();});
      container.querySelectorAll('[data-ds-stage]').forEach(button=>button.addEventListener('click',()=>{d.stage=button.dataset.dsStage;save();render();}));
      const form=container.querySelector('.ds-form');
      form.addEventListener('input',invalidate);
      form.addEventListener('change',e=>{if(e.target.tagName==='SELECT')invalidate();});
      form.addEventListener('submit',e=>{
        e.preventDefault();result=evaluate(current,d.values,d.stage);
        if(!result.valid){delete d.results[d.stage];renderResult();const field=container.querySelector('[name="'+result.field+'"]');if(field)field.setAttribute('aria-invalid','true');save();return;}
        container.querySelectorAll('[aria-invalid]').forEach(el=>el.removeAttribute('aria-invalid'));
        d.results[d.stage]=result;save();renderResult();
        if(win.innerWidth<=1000)container.querySelector('.ds-results').scrollIntoView({block:'start'});
        const completed=stages.every(st=>d.results[st.id]&&d.results[st.id].passed);
        const aggregate=stages.reduce((sum,st)=>sum+(d.results[st.id]&&d.results[st.id].valid?d.results[st.id].score:0),0)/stages.length;
        win.dispatchEvent(new win.CustomEvent('course:attempt',{detail:{id:'design-'+current,skill:find(current).skill,chapter:find(current).chapter,score:aggregate,passed:completed,kind:'design',assisted:!!d.assisted,stage:d.stage,assessment:'simulation'}}));
      });
      container.querySelector('#ds-notes').addEventListener('input',e=>{d.notes=e.target.value;d.reasoning.decisions=d.notes;clearReasoningReviews('decisions');save();});
      container.querySelectorAll('[data-ds-reasoning]').forEach(input=>input.addEventListener('input',()=>{d.reasoning[input.dataset.dsReasoning]=input.value;clearReasoningReviews(input.dataset.dsReasoning);save();}));
      container.querySelectorAll('[data-ds-review-level],[data-ds-review-evidence]').forEach(input=>input.addEventListener(input.tagName==='SELECT'?'change':'input',()=>{const key=input.dataset.dsReviewLevel||input.dataset.dsReviewEvidence;if(!d.reasoningReviews[key])d.reasoningReviews[key]={level:-1,evidence:''};if(input.dataset.dsReviewLevel)d.reasoningReviews[key].level=input.value===''?-1:Number(input.value);else d.reasoningReviews[key].evidence=input.value;save();}));
      const reference=container.querySelector('.ds-reference');
      const markAssisted=()=>{d.assisted=true;d.assistedOn=localDay();save();};
      reference.querySelector('summary').addEventListener('click',()=>{if(!reference.open)markAssisted();});
      reference.addEventListener('toggle',e=>{if(e.target.open)markAssisted();});
      container.querySelectorAll('[data-ds-action]').forEach(button=>button.addEventListener('click',()=>{
        const action=button.dataset.dsAction;
        if(action==='reset'){const usedToday=d.assistedOn===localDay();d.values=defaults(current);d.results={};d.reasoningReviews={};d.stage='normal';d.assisted=usedToday;if(!usedToday)delete d.assistedOn;result=null;save();render();}
        if(action==='reference'){d.values=Object.assign({},find(current).reference);d.results={};d.reasoningReviews={};d.assisted=true;d.assistedOn=localDay();result=null;save();render();renderResult('參考配置已套用，請依序測試三個階段。');}
        if(action==='baseline'){
          const checked=evaluate(current,d.values,d.stage);
          if(!checked.valid){result=checked;renderResult();return;}
          d.baseline=Object.assign({},d.values);save();renderResult('比較基準已更新，修改配置後可查看差異。');
        }
        if(action==='critique'){
          const review=critique(current,d.values,d.results,d.reasoning,d.reasoningReviews),box=container.querySelector('.ds-critique');
          box.innerHTML='<h4>設計討論</h4><p>'+review.tested+' / 3 階段已有測試結果。</p>'+
            (review.failed.length?'<ul>'+review.failed.map(f=>'<li><strong>'+esc(f.stage+'・'+f.label)+'</strong>：'+esc(f.actual+'；目標 '+f.target)+'<p>'+esc(f.fix)+'</p></li>').join('')+'</ul>':review.tested===3?'<p>三個階段的數值門檻均通過。用下列追問檢查你的假設與恢復流程。</p>':'<p>先測試尚未完成的階段，確認流量與故障條件。</p>')+
            (review.missing.length?'<h5>補完整的推理</h5><ul>'+review.missing.map(f=>'<li><strong>'+esc(f.label)+'</strong>：'+esc(f.prompt)+'</li>').join('')+'</ul>':'')+
            '<h5>理由自評</h5><p>'+review.reasoningReview.reviewed+' / '+review.reasoningReview.total+' 面向已附支持證據。</p><ul>'+review.reasoningReview.items.map(item=>'<li><strong>'+esc(item.label)+'</strong>：'+(item.reviewed?'自評 '+item.level+' / 3':'尚未完成自評與證據')+'<p>'+esc(item.next)+'</p></li>').join('')+'</ul>'+(review.readyForDiscussion?'<p>這版設計已備妥數值結果與自評證據，可以邀請同事挑戰假設。</p>':'')+'<h5>架構追問</h5><ol>'+review.prompts.map(p=>'<li>'+esc(p)+'</li>').join('')+'</ol><p class="ds-review-note">將這份數值結果、取捨與自評證據一起帶進設計討論。</p>';
          box.scrollIntoView({block:'nearest'});
        }
        if(action==='export'){
          const markdown=exportMarkdown(current,d.values,d.results,d.notes,d.reasoning,d.reasoningReviews)+(d.architecture?'\n\n## 自由架構與故障演練\n\n```json\n'+JSON.stringify(d.architecture,null,2)+'\n```\n':'');
          const blob=new win.Blob([markdown],{type:'text/markdown;charset=utf-8'}),url=win.URL.createObjectURL(blob),link=doc.createElement('a');
          link.href=url;link.download='system-design-'+current+'.md';doc.body.append(link);link.click();link.remove();win.setTimeout(()=>win.URL.revokeObjectURL(url),1000);
        }
      }));
    }
    win.addEventListener('course:import',()=>{try{const restored=JSON.parse(win.localStorage.getItem(storageKey)||'null');saved=restored&&typeof restored==='object'&&restored.drafts?restored:{selected:'redirect',drafts:{}};current=scenarios.some(s=>s.id===saved.selected)?saved.selected:'redirect';result=null;render();}catch(e){storageIssue=true;render();}});
    liveOpen=id=>{current=id;save();render();return true;};
    render();
  }
  return {scenarios,stages,defaults,evaluate,allStages,exportMarkdown,mount,open,snapshot,storageKey,portfolio,critique,reasoningFields,architecture};
});
