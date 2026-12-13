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
      brief:'平常每秒 6,000 次跳轉，尖峰會拉到兩倍。停用的網址必須在 5 秒內停止導向，而且兩個 AZ 裡就算壞掉任一個，服務還是得照常運作。',
      assumptions:'每台應用節點可撐 6,000 req/s，每個 DB 讀取副本可處理 1,500 reads/s，DB 讀取利用率必須保留 30% 安全餘裕；每月總預算 $1,400。',
      fields:[field('replicas','應用節點',2,1,24),field('db','DB 讀取副本',1,1,8),field('hit','快取命中率（%）',80,0,99),field('ttl','TTL（秒）',60,1,120),select('invalidate','撤銷策略',0,[[0,'等 TTL 到期'],[1,'版本失效通知，1 秒內完成']])],
      reference:{replicas:6,db:3,hit:95,ttl:30,invalidate:1},
      architecture:v=>['跳轉請求','應用 × '+v.replicas,'快取 '+v.hit+'%','DB 讀取副本 × '+v.db,'撤銷版本檢查'],
      notes:['說明停用事件怎麼派送到每個 AZ，萬一有節點漏接事件又該怎麼補救。','如果想靠拉高快取命中率來幫 DB 減壓，請提出一個可以實際量測的命中率假設。'],
      run(v,stage){
        const rps=6000*(stage==='normal'?1:2),lost=stage==='failure'?Math.ceil(v.replicas/2):0,active=v.replicas-lost;
        const dbActive=stage==='failure'?Math.floor(v.db/2):v.db;
        const miss=rps*(1-v.hit/100),dbCap=dbActive*1500,u=dbCap?miss/dbCap:Infinity;
        const latency=u<1?5*v.hit/100+30/(1-u)*(1-v.hit/100):Infinity;
        const revocation=v.invalidate?1:v.ttl,cost=v.replicas*80+v.db*180+150+(v.invalidate?30:0);
        return {metrics:[metric('入口流量',rps,'req/s'),metric('存活應用節點',active,'台'),metric('DB 讀取',miss,'reads/s'),metric('估計平均跳轉耗時',latency,'ms'),metric('撤銷上限',revocation,'秒'),metric('每月成本',cost,'USD')],
          checks:[
            check('app','應用容量',active*6000>=rps,rps+' req/s',active*6000+' req/s','多補幾台應用節點，預留失去一個 AZ 後仍撐得住的容量。','ch03-regions-zones-datacenters-racks-servers'),
            check('db','DB 利用率',u<=.7,percent(u),'≤ 70%','把快取命中率拉到可驗證的水準，或者補上跨 AZ 的讀取副本。','c05-metadata-cache'),
            check('latency','平均跳轉耗時',latency<=80,fmt(latency)+' ms','≤ 80 ms','把 DB miss 的壓力降下來；快取一旦逼近飽和，讀取排隊延遲就會急劇拉高。','ch02-performance'),
            check('revocation','停用生效',revocation<=5,revocation+' 秒','≤ 5 秒','改用版本失效通知，或者硬把 TTL 壓到 5 秒以內再自行吸收多出來的回源流量。','c15-url-shortening'),
            check('budget','每月預算',cost<=1400,'$'+fmt(cost),'≤ $1,400','先保住故障後的存活容量，再把多餘的副本跟不必要的服務開銷砍掉。','ch02-maintainability-security-cost')
          ],formula:'DB reads = 總流量 × (1 − hit ratio)。讀取等待時間採用 30 / (1 − DB utilization) ms 作為這題的排隊估算模型。'
        };
      }
    },
    {
      id:'orders',title:'尖峰訂單不重複扣款',chapter:'chapter-09',lesson:'ch09-delivery-guarantees',skill:'可靠訊息',minutes:25,
      brief:'平常每秒 60 筆訂單，尖峰會衝到每秒 180 筆並持續一分鐘。尖峰過後兩分鐘內必須把積壓消化完畢，而且重送訂單時絕不能重複扣款。',
      assumptions:'每個 worker 每秒能處理 20 筆訂單，每個 partition 同時只能交給一個 worker 消費；故障時會失去三分之一的 worker。每月預算 $800。',
      fields:[field('workers','Worker 數',3,1,24),field('partitions','Partitions',2,1,24),select('queue','入口行為',0,[[0,'佇列滿時丟棄'],[1,'持久佇列與背壓']]),select('copies','Broker 副本',1,[[1,'1 份'],[3,'3 份，跨故障域']]),select('dedup','扣款去重',0,[[0,'每次重送都扣款'],[1,'操作 ID 與扣款結果原子提交']]),field('retention','訊息保留（分鐘）',5,1,120)],
      reference:{workers:12,partitions:12,queue:1,copies:3,dedup:1,retention:10},
      architecture:v=>['訂單入口',v.queue?'持久佇列':'無保留入口','Partitions × '+v.partitions,'Workers × '+v.workers,v.dedup?'扣款 ID／結果交易':'扣款服務'],
      notes:['寫清楚 DB commit 跟回傳 ACK 的先後順序，並交代萬一 ACK 在半路遺失要怎麼處理。','分別說明「直接拒絕」、「進入排隊」與「請求重送」三種情況下，各自要回給客戶端什麼訊息與狀態碼。'],
      run(v,stage){
        const incoming=stage==='normal'?60:180,lost=stage==='failure'?Math.ceil(v.workers/3):0,workers=v.workers-lost;
        const capacity=Math.min(workers,v.partitions)*20,backlog=Math.max(0,incoming-capacity)*60;
        const drain=backlog===0?0:capacity>60?backlog/(capacity-60):Infinity;
        const oldest=capacity?backlog/capacity:Infinity,cost=v.workers*35+v.partitions*8+v.copies*30+(v.queue?40:0)+(v.dedup?15:0);
        return {metrics:[metric('到達率',incoming,'orders/s'),metric('處理能力',capacity,'orders/s'),metric('尖峰後積壓',backlog,'筆'),metric('回復時間',drain,'秒'),metric('最長預估排隊',oldest,'秒'),metric('每月成本',cost,'USD')],
          checks:[
            check('drain','兩分鐘內追平',drain<=120,fmt(drain)+' 秒','≤ 120 秒','同時補上足夠的 worker 與 partition，確保系統在消化積壓的同時，還有餘力處理持續進來的新訂單。','c06-queue'),
            check('durable','工作可恢復',v.queue===1&&v.copies===3,v.queue?'持久佇列，'+v.copies+' 副本':'可能丟棄','持久佇列、3 副本','把已經接受的訂單寫入持久儲存並跨故障域備份，滿載時明確回傳可重試的拒絕訊息。','ch09-delivery-guarantees'),
            check('dedup','扣款副作用去重',v.dedup===1,v.dedup?'原子去重':'會重複扣款','操作 ID 與結果原子提交','把扣款識別跟扣款結果綁進同一個交易，遇到重送就直接回傳之前記下來的既有結果。','ch09-when-retry'),
            check('retention','保留時間足夠',oldest+60<=v.retention*60,fmt(oldest+60)+' 秒',v.retention*60+' 秒內','拉長訊息保留時間，或想辦法縮小尖峰積壓，別讓還沒輪到處理的舊訂單先被清掉。','c06-full-empty'),
            check('budget','每月預算',cost<=800,'$'+fmt(cost),'≤ $800','從目標吞吐量與恢復期限反推最少需要的資源，避免養一堆用不到的閒置 worker。','ch11-scale-consumption')
          ],formula:'積壓 = max(0, 到達率 − 處理率) × 60；追平時間 = 積壓 / (處理率 − 平常到達率)。'
        };
      }
    },
    {
      id:'rag',title:'為企業文件建立可信 RAG',chapter:'chapter-20',lesson:'c20-rag-security-eval',skill:'檢索與排序',minutes:25,
      brief:'每道問題都需要 4 份關鍵證據，它們在原始檢索結果的順位分別是第 1、4、9、15 名。平常流量 20 queries/s，尖峰會翻倍；系統回答必須完整引用這四份證據，且不同租戶的資料絕對不能互相外洩。',
      assumptions:'每個檢索副本可服務 30 queries/s；輸入 token 單價為每百萬 $2，重排（rerank）每題另計 $0.002，固定系統 prompt 佔用 500 tokens。檢索副本每台每月 $120，依平均 20 queries/s、每日 86,400 秒、每月 30 天攤入每千題成本。每千題總成本上限為 $8。',
      fields:[field('replicas','檢索副本',2,1,12),field('k','檢索候選數',12,4,64),field('chunk','每份證據 tokens',350,100,1000,50),field('context','可用 context tokens',4096,1024,16384,512),select('rerank','重排',0,[[0,'保留原始順位'],[1,'把相關證據移到最前']]),select('acl','權限過濾',0,[[0,'不過濾'],[1,'只在顯示答案時隱藏'],[2,'檢索時與組裝 context 時查目前 ACL']]),field('lag','更新／刪除延遲（秒）',60,1,300)],
      reference:{replicas:3,k:16,chunk:250,context:2048,rerank:1,acl:2,lag:10},
      architecture:v=>['使用者／租戶',v.acl===2?'目前 ACL 過濾':'檢索入口','Top '+v.k+' 候選',v.rerank?'證據重排':'原始排序','Context 預算 '+v.context,'附引用答案'],
      notes:['說明當一份文件被刪除時，這個異動怎麼同步清掉對應的 chunk、索引、ACL 與快取。','替「檢索階段失敗」與「生成階段失敗」各自設計一個可以實際監控的可觀察指標。'],
      run(v,stage){
        const rps=stage==='normal'?20:40,active=v.replicas-(stage==='failure'?1:0),capacity=active*30;
        const relevant=[1,4,9,15],found=relevant.filter(x=>x<=v.k).length,slots=Math.max(0,Math.floor((v.context-500)/v.chunk));
        const evidence=v.rerank?Math.min(slots,found):relevant.filter(x=>x<=Math.min(v.k,slots)).length;
        const used=(v.rerank?Math.min(v.k,slots,found):Math.min(v.k,slots))*v.chunk+500;
        const cost=used*.002+(v.rerank?2:0)+v.replicas*120/(20*86400*30)*1000;
        return {metrics:[metric('查詢流量',rps,'queries/s'),metric('存活檢索容量',capacity,'queries/s'),metric('召回證據',found,'/ 4'),metric('送入模型的證據',evidence,'/ 4'),metric('輸入 token',used,'tokens'),metric('每千題成本',cost,'USD')],
          checks:[
            check('capacity','檢索餘裕',rps<=capacity*.7,rps+' queries/s',fmt(capacity*.7)+' queries/s','多加幾個檢索副本，確保故障發生後依然保有 30% 的容量餘裕。','c12-autoscaling'),
            check('evidence','必要證據完整',evidence===4,evidence+' / 4','4 / 4','候選數至少要撈到第 15 名的證據，再靠重排或開大 context 預算把四份關鍵內容都塞進去。','c20-rag-retrieval'),
            check('acl','租戶隔離',v.acl===2,v.acl===2?'模型前已過濾':'未授權資料可能進入模型','檢索與 context 都確認 ACL','權限過濾必須在把內容丟給模型之前就先執行，租戶專屬的快取也要守住同一條隔離邊界。','c20-rag-security-eval'),
            check('fresh','文件撤銷時效',v.lag<=30,v.lag+' 秒','≤ 30 秒','壓低索引更新與刪除的端到端延遲，並在組裝回答前即時檢查最新的 ACL。','c20-rag-index'),
            check('budget','每千題預算',cost<=8,'$'+money(cost),'≤ $8','別把沒關聯的 context 一起餵給模型；算算看多花一點重排費用能不能省下更多輸入 tokens。','c22-llm-economics')
          ],formula:'證據以完整 chunk 放入 context。重排模式挑選已召回的相關證據；本題固定這四份的相關性標記。'
        };
      }
    },
    {
      id:'llm',title:'百萬 DAU 的 LLM 助理',chapter:'chapter-24',lesson:'c24-capstone-requirements',skill:'LLM 容量設計',minutes:45,capstone:true,
      brief:'系統有 100 萬 DAU，每人每天平均發送 10 次請求，每次輸入 1,200 tokens、輸出 300 tokens。每個 replica 是一組 GPU，平均分散在三個 AZ 裡，尖峰流量會衝到平均的 5 倍；就算掉了一個 AZ，還是得撐住全部尖峰流量。',
      assumptions:'量測基準：每組 replica 的 prefill 吞吐量為 30k tokens/s、decode 為 6k tokens/s、單序列生成速度為 40 tokens/s。每組 GPU 合計提供 128 GiB 的 KV cache 空間，模型在 FP16 下每個 token 佔 128 KiB；每組 GPU 每天租金 $120，其餘固定服務每天 $90，每日總預算 $8,500。',
      fields:[field('replicas','GPU replicas',20,3,180),field('prefix','可共用 prefix（%）',20,0,60),field('context','每序列 KV 預留 tokens',8192,8192,32768,1024),select('kvbytes','KV 精度',2,[[2,'FP16／BF16：2 bytes'],[1,'經品質驗收的 1 byte KV']]),field('output','每請求輸出 tokens',300,100,1200,50),select('admission','入場政策',0,[[0,'無上限排隊'],[1,'租戶配額、期限與 token 預算']])],
      reference:{replicas:66,prefix:30,context:8192,kvbytes:2,output:300,admission:1},
      architecture:v=>['租戶／請求',v.admission?'配額與期限入場':'無界等待','Prefix cache '+v.prefix+'%','Prefill／Decode replicas × '+v.replicas,'KV '+v.context+' tokens／序列','串流回傳／追蹤'],
      notes:['替 TTFT 與 token 輸出間隔（TPOT）訂出各自的 SLO，並設計一組可以重現的混合長短請求壓測。','挑選一個模型供應商故障或算力成本暴漲的情境，交代替代模型的選擇、品質門檻以及費用上限。','比較「加開 replicas」、「縮短輸出上限」與「壓低 KV cache 精度」這三種方案，指出哪一種會直接改到對使用者的產品承諾。'],
      run(v,stage){
        const average=1e6*10/86400,rps=average*(stage==='normal'?1:5),lost=stage==='failure'?Math.ceil(v.replicas/3):0,active=v.replicas-lost;
        const input=rps*1200*(1-v.prefix/100),output=rps*v.output,prefill=active?input/(active*30000):Infinity,decode=active?output/(active*6000):Infinity;
        const kvGiB=128*1024*v.context*(v.kvbytes/2)/Math.pow(2,30),slots=Math.floor(128/kvGiB),concurrent=rps*(.3+v.output/40),needed=active?concurrent/active:Infinity;
        const cost=v.replicas*120+90;
        return {metrics:[metric('請求流量',rps,'req/s'),metric('存活 replicas',active,'台'),metric('Prefill 利用率',prefill*100,'%'),metric('Decode 利用率',decode*100,'%'),metric('每台在途序列',needed,'條'),metric('每台 KV 序列容量',slots,'條'),metric('每日成本',cost,'USD')],
          checks:[
            check('prefill','Prefill 餘裕',prefill<=.7,percent(prefill),'≤ 70%','多配幾組 replicas，或把經過驗證的可共用 prefix 放進快取來省下 prefill 算力。','c19-prefill-decode'),
            check('decode','Decode 餘裕',decode<=.7,percent(decode),'≤ 70%','用失去一個 AZ 後剩下的存活節點反推該部署多少量；別忘了 prefix cache 幫不了輸出 token 的 decode 算力。','c24-capstone-requirements'),
            check('kv','KV 記憶體',needed<=slots,fmt(needed)+' 條／台',slots+' 條／台','調低每條序列的保留長度、增加 replicas，或改用通過品質驗收的 KV cache 量化精度。','c19-kv-cache'),
            check('contract','產品輸出承諾',v.output>=300,v.output+' tokens','≥ 300 tokens','這項產品對使用者承諾了 300 tokens 的輸出空間，請用足夠的算力守住這個承諾。','c24-capstone-requirements'),
            check('admission','過載可控制',v.admission===1,v.admission?'配額與期限已設定':'無界排隊','配額、期限、token 預算','把入場規則跟排隊上限訂清楚，算力吃緊時明確回傳可重試狀態，避免拖垮其他租戶。','c24-capstone-failures'),
            check('budget','每日預算',cost<=8500,'$'+fmt(cost),'≤ $8,500','先把故障後的必要餘裕留足，再檢查是不是開過頭了；拿精度調整跟 prefix 快取的省錢效果來比較看看。','c22-llm-economics')
          ],formula:'RPS = DAU × 每日請求 / 86400 × 尖峰倍率；prefill 與 decode 分別計算。每台在途序列用 RPS × (0.3 + output / 40) / 存活 replicas 估算。'
        };
      }
    },
    {
      id:'training',title:'讓 70B 訓練跑完也能恢復',chapter:'chapter-18',lesson:'c18-training-recovery',skill:'分散式訓練',minutes:30,
      brief:'要幫 70B 模型訓練 1T tokens，目標在 60 天內跑完；optimizer 與相關訓練狀態合計每個參數佔 16 bytes。規劃時也得把網路變慢與機器當機算進去。',
      assumptions:'單張 GPU 記憶體為 80 GB、峰值算力 300 TFLOP/s、每小時租金 $2；activations 與暫存區預留 32 GB。遇到慢網路時 MFU 會掉到原本的四分之三；故障階段會失去 1/8 的 GPU 且每天重啟兩次。總算力預算 $3M。',
      fields:[field('gpus','GPU 數量',512,32,2048,32),select('shards','每個分片群組 GPU',16,[[1,'1'],[2,'2'],[4,'4'],[8,'8'],[16,'16'],[32,'32'],[64,'64'],[128,'128'],[256,'256']]),field('mfu','正常 MFU（%）',40,10,60),field('interval','Checkpoint 間隔（分鐘）',60,10,120,5),field('bandwidth','Checkpoint 吞吐量（GB/s）',2,1,20)],
      reference:{gpus:1024,shards:32,mfu:45,interval:30,bandwidth:10},
      architecture:v=>['資料分片／讀取游標','GPU × '+v.gpus,'分片群組 × '+v.shards,'Optimizer／RNG 狀態','Checkpoint 每 '+v.interval+' 分鐘','故障恢復／續訓'],
      notes:['列出一次 checkpoint 裡包含哪些訓練狀態，以及怎麼確保所有分片都對齊同一個訓練步數。','說明你所假設的實測 MFU，是在什麼樣的 batch size、sequence length 與網路拓樸下量出來的。'],
      run(v,stage){
        const active=v.gpus-(stage==='failure'?Math.ceil(v.gpus/8):0),mfu=v.mfu/100*(stage==='peak'?.75:1),memory=70*16/v.shards+32;
        const checkpoint=70*16/v.bandwidth,failurePerDay=stage==='failure'?2:0;
        const overhead=checkpoint/(v.interval*60)+failurePerDay*(v.interval*30+checkpoint)/86400;
        const rawDays=6*70e9*1e12/(active*300e12*mfu)/86400,days=overhead<1?rawDays/(1-overhead):Infinity,cost=v.gpus*2*24*days;
        return {metrics:[metric('存活 GPU',active,'張'),metric('每 GPU 記憶體',memory,'GB'),metric('Checkpoint 寫入',checkpoint,'秒'),metric('Checkpoint／恢復開銷',overhead*100,'%'),metric('預估完成時間',days,'天'),metric('總算力成本',cost,'USD')],
          checks:[
            check('layout','分片配置',v.shards<=active&&active%v.shards===0,active+' GPU / '+v.shards+' shards','整數個分片群組','確保無論是正常情況或故障少了一批 GPU 後，剩下的卡數都還能剛好湊成整數個分片群組。','c18-parallelism'),
            check('memory','單卡記憶體',memory<=72,fmt(memory)+' GB','≤ 72 GB','拉高狀態分片數來分攤權重與 optimizer 記憶體，同時把 activations 與暫存加上 10% 安全空間算進去。','c18-training-memory'),
            check('overhead','恢復開銷',overhead<=.15,percent(overhead),'≤ 15%','拉高 checkpoint 寫入吞吐量，並在儲存頻率與故障重算浪費的時間之間找平衡點。','c18-training-recovery'),
            check('deadline','完成期限',days<=60,fmt(days)+' 天','≤ 60 天','加開有效算力或把實測 MFU 拉上來，並記得連同 I/O 與故障恢復時間一起重算。','c18-training-recovery'),
            check('budget','算力總預算',cost<=3e6,'$'+fmt(cost),'≤ $3,000,000','看總預算要算「GPU 數量 × 總訓練天數」，別只盯著單日租金看。','c18-training-memory')
          ],formula:'計算量採 6 × 參數量 × tokens。Checkpoint／恢復開銷 = 寫入時間 / 間隔 + 每日故障次數 × (半個間隔 + 載入時間) / 86400。'
        };
      }
    },
    {
      id:'recommendation',title:'推薦頁在特徵庫故障時繼續服務',chapter:'chapter-23',lesson:'c23-recommendation',skill:'檢索與排序',minutes:25,
      brief:'平常流量 1,000 req/s，尖峰來到 2,500 req/s。每次推薦至少要精排 1,000 個候選項目，估計回應時間必須壓在 150 ms 以內。就算特徵庫突然變慢，系統還是要能吐出可用的推薦結果。',
      assumptions:'每台 ranking replica 可處理 200 req/s；每個候選項目耗時 0.2 ms，其餘固定流程 35 ms。故障時會失去四分之一的 replica，而且特徵庫會額外卡住 200 ms；若改用備選特徵則只多花 10 ms。每月預算 $2,000。',
      fields:[field('replicas','Ranking replicas',8,1,48),field('candidates','精排候選',1000,500,5000,100),field('parallel','並行路數',10,1,100),field('freshness','備選特徵最大年齡（秒）',300,30,900,30),select('fallback','特徵庫逾時',0,[[0,'繼續等待'],[1,'使用有時效上限的備選特徵']])],
      reference:{replicas:20,candidates:1000,parallel:32,freshness:60,fallback:1},
      architecture:v=>['候選召回 ≥ '+v.candidates,v.fallback?'線上／備選特徵':'線上特徵庫','Ranking × '+v.replicas,'每次並行 '+v.parallel,'即時庫存過濾','推薦頁'],
      notes:['替備選特徵的資料新鮮度訂一個可監控的上限，並交代超過期限時系統該怎麼降級。','先定出縮減候選數對推薦品質的影響指標，再拿來跟省下的延遲做取捨。'],
      run(v,stage){
        const rps=stage==='normal'?1000:2500,active=v.replicas-(stage==='failure'?Math.ceil(v.replicas/4):0),util=rps/(active*200);
        const rank=Math.ceil(v.candidates/v.parallel)*.2,feature=stage==='failure'?(v.fallback?10:200):0,latency=util<1?35+rank/(1-util)+feature:Infinity;
        const cost=v.replicas*70+v.parallel*2+6000/v.freshness;
        return {metrics:[metric('請求流量',rps,'req/s'),metric('存活 replicas',active,'台'),metric('服務利用率',util*100,'%'),metric('精排本身耗時',rank,'ms'),metric('估計回應時間',latency,'ms'),metric('每月成本',cost,'USD')],
          checks:[
            check('latency','回應期限',latency<=150,fmt(latency)+' ms','≤ 150 ms','加開 replicas 來縮短排隊等待，或者在不犧牲候選品質的前提下提高並行路數。','c23-search-ranking'),
            check('candidates','候選品質門檻',v.candidates>=1000,v.candidates+' 個','≥ 1,000 個','至少要保住題目規定的最低候選數量，把最佳化的力氣花在並行排程跟擴充容量上。','c23-recommendation'),
            check('fallback','特徵故障可降級',v.fallback===1,v.fallback?'有界備選特徵':'依賴持續阻塞','啟用備選特徵','替特徵庫加上嚴格的 deadline，一旦逾時就立刻切換成受新鮮度限制的備選特徵。','c13-circuit-breaker'),
            check('freshness','備選特徵時效',v.freshness<=120,v.freshness+' 秒','≤ 120 秒','縮短備選特徵的更新週期，並持續監測線上實際吃到的資料年齡。','c17-feature-store'),
            check('budget','每月預算',cost<=2000,'$'+fmt(cost),'≤ $2,000','把並行路數、節點數量與特徵更新的成本放在一起比，並記得留出故障後的必要餘裕。','c23-search-ranking')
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
      return {id:s.id,title:s.title,chapter:s.chapter,relatedChapters:s.relatedChapters.slice(),values:Object.assign({},d.values||{}),results:JSON.parse(JSON.stringify(d.results||{})),notes:d.notes||'',reasoning,reasoningReviews:JSON.parse(JSON.stringify(d.reasoningReviews||{})),assisted:!!d.assisted,architecture:d.architecture?JSON.parse(JSON.stringify(d.architecture)):null,updatedAt:d.updatedAt||0};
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
  function money(n){return Number.isFinite(n)?n.toLocaleString('en-US',{minimumFractionDigits:Math.abs(n)<10?4:2,maximumFractionDigits:Math.abs(n)<10?4:2}):'無法追平';}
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
    out+='\n## 理由自評與證據\n\n'+reasoningFields.map(f=>{const r=reviews[f.key];return '- '+f.label+'：'+(r&&reviewLevel(r.level)>=0?'自評 '+r.level+' / 3；'+String(r.evidence||'尚未補上佐證資料'):'尚未自評');}).join('\n')+'\n';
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
    function save(touch=true){if(touch)draft().updatedAt=Date.now();saved.selected=current;liveState=saved;try{win.localStorage.setItem(storageKey,JSON.stringify(saved));storageIssue=false;}catch(e){storageIssue=true;}const status=container.querySelector('.ds-save-status');if(status)status.textContent=storageIssue?'草稿暫存於本頁；記得匯出設計以免遺失。':'草稿已保存';}
    function render(){
      if(architectureInstance){architectureInstance.destroy();architectureInstance=null;}
      const s=find(current),d=draft();
      for(const st of stages){if(d.results[st.id]&&d.results[st.id].valid)d.results[st.id]=evaluate(current,d.values,st.id);}
      const oldResult=d.results[d.stage];result=oldResult&&oldResult.valid?evaluate(current,d.values,d.stage):null;
      container.innerHTML='<div class="ds-heading"><div><p class="ds-eyebrow">工程專題</p><h2>設計、驗算、修到過關</h2></div><span class="ds-save-status" role="status">'+(storageIssue?'草稿暫存於本頁；記得匯出設計以免遺失。':'草稿已保存')+'</span></div>'+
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
        '<details class="ds-reasoning"><summary>需求、估算與故障推演</summary><div class="ds-reasoning-fields">'+reasoningFields.filter(f=>f.key!=='decisions').map(f=>'<label for="ds-reasoning-'+f.key+'">'+esc(f.label)+'<textarea id="ds-reasoning-'+f.key+'" data-ds-reasoning="'+f.key+'" rows="3" placeholder="'+esc(f.prompt)+'">'+esc(d.reasoning[f.key]||'')+'</textarea></label>').join('')+'</div></details><details class="ds-rubric"><summary>理由自評與佐證資料</summary>'+reasoningFields.map(f=>{const r=d.reasoningReviews[f.key]||{};return '<fieldset><legend>'+esc(f.label)+'</legend><ol start="0">'+f.levels.map(level=>'<li>'+esc(level)+'</li>').join('')+'</ol><label for="ds-review-level-'+f.key+'">目前做到哪一步<select id="ds-review-level-'+f.key+'" data-ds-review-level="'+f.key+'"><option value="">選擇自評</option>'+f.levels.map((level,i)=>'<option value="'+i+'"'+(reviewLevel(r.level)===i?' selected':'')+'>'+i+' · '+['尚未處理','提出方向','有理由與證據','能應對反例'][i]+'</option>').join('')+'</select></label><label for="ds-review-evidence-'+f.key+'">能佐證這項自評的段落、算式或實驗結果<textarea id="ds-review-evidence-'+f.key+'" data-ds-review-evidence="'+f.key+'" rows="2">'+esc(r.evidence||'')+'</textarea></label></fieldset>';}).join('')+'</details><button type="button" class="ds-review-button" data-ds-action="critique">檢視設計與追問</button><div class="ds-critique" aria-live="polite"></div>'+
        '<div class="ds-actions"><button type="button" data-ds-action="export">匯出設計與測試結果</button><button type="button" data-ds-action="baseline">設為比較基準</button></div><details class="ds-reference"><summary>參考設計與取捨</summary><p>將範例帶入三個階段，觀察每一項門檻。</p><dl>'+s.fields.map(f=>{const val=s.reference[f.key],opt=f.options&&f.options.find(o=>o.value===val);return '<div><dt>'+esc(f.label)+'</dt><dd>'+esc(opt?opt.label:val)+'</dd></div>';}).join('')+'</dl><button type="button" data-ds-action="reference">套用參考設計</button></details></section>';
      const architectureHost=doc.createElement('section');architectureHost.id='ds-open-architecture';container.append(architectureHost);
      if(win.ArchitectureWorkbench)architectureInstance=win.ArchitectureWorkbench.mount(architectureHost,{state:d.architecture,scenario:current,onChange:value=>{d.architecture=value;save();},onAttempt:(evaluation,value)=>{if(evaluation.valid)win.dispatchEvent(new win.CustomEvent('course:attempt',{detail:{id:'architecture-'+current+(evaluation.assessment==='transfer'?'-variant-'+evaluation.variant.round:''),skill:find(current).skill,chapter:find(current).chapter,score:evaluation.score,passed:evaluation.passed,kind:'design',assisted:!!value.assisted,assessment:evaluation.assessment||'simulation',variant:evaluation.variant?evaluation.variant.id:null}}));}});
      bind();renderResult();save(false);
    }
    function renderResult(message){
      const s=find(current),d=draft(),body=container.querySelector('.ds-result-body');
      for(const stage of stages){const el=container.querySelector('[data-ds-stage-status="'+stage.id+'"]');if(el)el.textContent=d.results[stage.id]&&d.results[stage.id].passed?'通過':'待驗收';}
      if(message){body.innerHTML='<p class="ds-pending" role="status">'+esc(message)+'</p>';return;}
      if(!result){body.innerHTML='<p class="ds-pending">調整配置後按一下測試，接著用理由自評檢查估算、取捨與故障恢復流程。</p>';return;}
      if(!result.valid){body.innerHTML='<p class="ds-error" role="alert">'+esc(result.error)+'</p>';return;}
      const complete=stages.every(st=>d.results[st.id]&&d.results[st.id].passed);
      const baseline=evaluate(current,d.baseline||defaults(current),d.stage);
      body.innerHTML='<div role="status" aria-live="polite" class="ds-verdict '+(result.passed?'is-pass':'is-revise')+'"><strong>'+(complete?'三階段數值通過':result.passed?'本階段通過':'繼續調整')+'</strong><span>'+result.checks.filter(c=>c.pass).length+' / '+result.checks.length+' 條件通過</span></div>'+
        '<div class="ds-metrics">'+result.metrics.map(m=>'<div><span>'+esc(m.label)+'</span><strong>'+(m.unit==='USD'?money(m.value):fmt(m.value))+' <small>'+esc(m.unit)+'</small></strong></div>').join('')+'</div>'+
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
      renderResult('配置已修改，重新測試後就會更新結果。');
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
        if(action==='reference'){d.values=Object.assign({},find(current).reference);d.results={};d.reasoningReviews={};d.assisted=true;d.assistedOn=localDay();result=null;save();render();renderResult('已套用參考配置，請依序測試三個階段。');}
        if(action==='baseline'){
          const checked=evaluate(current,d.values,d.stage);
          if(!checked.valid){result=checked;renderResult();return;}
          d.baseline=Object.assign({},d.values);save();renderResult('比較基準已更新，之後修改配置就能直接看前後差異。');
        }
        if(action==='critique'){
          const review=critique(current,d.values,d.results,d.reasoning,d.reasoningReviews),box=container.querySelector('.ds-critique');
          box.innerHTML='<h4>設計討論</h4><p>'+review.tested+' / 3 個階段已有測試結果。</p>'+
            (review.failed.length?'<ul>'+review.failed.map(f=>'<li><strong>'+esc(f.stage+'・'+f.label)+'</strong>：'+esc(f.actual+'；目標 '+f.target)+'<p>'+esc(f.fix)+'</p></li>').join('')+'</ul>':review.tested===3?'<p>三個階段的數值門檻都過關了，接著用下面的追問檢查你的假設與恢復流程有沒有漏洞。</p>':'<p>先把還沒跑完的階段測一遍，確認流量與故障條件都撐得住。</p>')+
            (review.missing.length?'<h5>待補齊的推理</h5><ul>'+review.missing.map(f=>'<li><strong>'+esc(f.label)+'</strong>：'+esc(f.prompt)+'</li>').join('')+'</ul>':'')+
            '<h5>理由自評</h5><p>'+review.reasoningReview.reviewed+' / '+review.reasoningReview.total+' 個面向已附上佐證。</p><ul>'+review.reasoningReview.items.map(item=>'<li><strong>'+esc(item.label)+'</strong>：'+(item.reviewed?'自評 '+item.level+' / 3':'尚未完成自評與佐證')+'<p>'+esc(item.next)+'</p></li>').join('')+'</ul>'+(review.readyForDiscussion?'<p>這版設計的數值結果跟佐證都準備齊了，可以拿去邀請同事一起挑戰假設。</p>':'')+'<h5>架構追問</h5><ol>'+review.prompts.map(p=>'<li>'+esc(p)+'</li>').join('')+'</ol><p class="ds-review-note">把這份數值結果、取捨跟佐證資料一起帶進設計討論吧。</p>';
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
