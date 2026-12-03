/* Applied design cases. Numerical rates and prices are explicit exercise assumptions. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.DesignScenarios=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const n=(key,label,value,min,max,step=1)=>({key,label,value,min,max,step});
const o=(key,label,value,options)=>({key,label,value,options:options.map(x=>({value:x[0],label:x[1]}))});
const m=(label,value,unit)=>({label,value,unit});
const fmt=x=>Number.isFinite(x)?Number(x.toFixed(2)).toLocaleString('en-US'):'容量不足';
const c=(id,label,pass,actual,target,fix,lesson)=>({id,label,pass:!!pass,actual:String(actual),target,fix,lesson});
const alive=(count,stage,domains=3)=>stage==='failure'?count-Math.ceil(count/domains):count;
const rate=(stage,base,peak)=>stage==='normal'?base:peak;
const budget=(cost,limit)=>c('budget','每月預算',cost<=limit,'$'+fmt(cost),'≤ $'+fmt(limit),'對照故障後所需的容量與單位成本，砍掉對實際吞吐量沒有幫助的資源。','ch02-maintainability-security-cost');
const cap=(load,capacity,lesson='ch11-scale-consumption')=>c('capacity','吞吐量餘裕',load<=capacity*.8,fmt(load)+' / '+fmt(capacity),'利用率 ≤ 80%','從尖峰負載反推所需的存活資源，至少預留 20% 餘裕。',lesson);
const binary=(id,label,value,fix,lesson)=>c(id,label,value===1,value===1?'已配置':'需補齊','已配置',fix,lesson);
const sources={
 kafka:[{title:'Apache Kafka：傳遞語意與分區',url:'https://kafka.apache.org/design/'}],
 yjs:[{title:'Yjs：可交換、可重複套用的文件更新',url:'https://docs.yjs.dev/api/document-updates'}],
 postgres:[{title:'PostgreSQL：交易隔離',url:'https://www.postgresql.org/docs/current/transaction-iso.html'},{title:'PostgreSQL：資料列鎖',url:'https://www.postgresql.org/docs/current/explicit-locking.html'}],
 stripe:[{title:'Stripe：冪等請求',url:'https://docs.stripe.com/api/idempotent_requests'}],
 webhook:[{title:'Stripe：Webhook 重送、亂序與快速回應',url:'https://docs.stripe.com/webhooks'}],
 search:[{title:'Elasticsearch：索引 refresh 與可搜尋時間',url:'https://www.elastic.co/guide/en/elasticsearch/reference/8.19/near-real-time.html'}],
 redis:[{title:'Redis：原子計數與限流',url:'https://redis.io/docs/latest/commands/incr/'}],
 metrics:[{title:'Prometheus：標籤基數與資源成本',url:'https://prometheus.io/docs/practices/instrumentation/'}],
 cron:[{title:'Kubernetes：CronJob 排程與冪等工作',url:'https://kubernetes.io/docs/concepts/workloads/controllers/cron-jobs/'}],
 geo:[{title:'PostGIS：ST_DWithin 與距離單位',url:'https://postgis.net/docs/ST_DWithin.html'}],
 upload:[{title:'Amazon S3：分段上傳與續傳',url:'https://docs.aws.amazon.com/AmazonS3/latest/userguide/mpuoverview.html'}],
 video:[{title:'Apple：HTTP Live Streaming',url:'https://developer.apple.com/documentation/http-live-streaming'}]
};
const scenarios=[
{
 id:'chat',title:'二十萬人在線，聊天訊息不漏接',category:'即時產品',chapter:'chapter-04',lesson:'c04-acknowledgment',skill:'訊息順序與恢復',minutes:30,
 brief:'平常有 10 萬人在線、每秒產生 4,000 則訊息；尖峰會拉到 20 萬人、每秒 12,000 則。同一個聊天室裡的訊息必須照順序顯示，斷線重連後能從已讀游標補收，而且就算掉了一個 AZ 也要能繼續聊天。',
 assumptions:'每台 Gateway 可承載 25,000 條連線，每台訊息服務節點可處理每秒 5,000 則訊息；三個 AZ 平均部署，單一故障最多損失一個區。費用方面，Gateway 每月 $45、訊息節點 $80，持久儲存與游標共 $120；每月總預算為 $1,500。',
 fields:[n('gateways','Gateway 數',4,1,40),n('nodes','訊息節點',2,1,24),o('sequence','聊天室排序',0,[[0,'依客戶端時鐘排序'],[1,'同聊天室固定分區，由伺服器給序號']]),o('ack','送達 ACK',0,[[0,'寫進記憶體就回 ACK'],[1,'寫入持久儲存並提交後再回 ACK']]),o('resume','重新連線',0,[[0,'重連後只收新訊息'],[1,'依游標補收並用 message_id 去重']])],
 reference:{gateways:14,nodes:6,sequence:1,ack:1,resume:1},
 architecture:v=>['WebSocket × '+v.gateways,'房間路由','訊息節點 × '+v.nodes,v.ack?'持久日誌／ACK':'記憶體 ACK',v.resume?'游標補收':'即時推播'],
 notes:['列出 message_id、room_id、sequence 與 resume_cursor 的 API 契約。','如果兩台裝置的時鐘相差 5 分鐘，而且又重送了同一則訊息，預期畫面上會呈現什麼順序？','熱門聊天室只靠單一分區撐不住時，要怎麼維持訊息順序同時擴充讀取廣播？'],sources:sources.kafka,
 run(v,s){const connections=rate(s,100000,200000),load=rate(s,4000,12000),g=alive(v.gateways,s),capacity=alive(v.nodes,s)*5000,cost=v.gateways*45+v.nodes*80+120;
 return{metrics:[m('在線連線',connections,'條'),m('可承載連線',g*25000,'條'),m('訊息速率',load,'則/s'),m('訊息處理容量',capacity,'則/s'),m('每月成本',cost,'USD')],checks:[c('connections','連線容量',connections<=g*25000,connections+' 條',g*25000+' 條','為重連風暴預留跨 AZ 的 Gateway 容量。','c08-large-push'),cap(load,capacity),binary('sequence','房間內順序',v.sequence,'在同一房間的有序分區產生序號；各房間之間各自推進。','c04-acknowledgment'),binary('ack','接受後可恢復',v.ack,'等到持久儲存提交成功再回 ACK，斷線重送時沿用原本的訊息 ID。','ch09-delivery-guarantees'),binary('resume','補收與去重',v.resume,'伺服器端依游標補送遺漏訊息，客戶端再依訊息 ID 合併去重。','ch09-consumer-offsets'),budget(cost,1500)],formula:'存活節點 = 節點數 − ceil(節點數 / 3)；連線數與訊息吞吐量分開驗算。'};}
},
{
 id:'feed',title:'名人發文時，動態牆維持即時',category:'內容產品',chapter:'chapter-08',lesson:'c04-messaging-patterns',skill:'讀寫放大',minutes:30,
 brief:'平常每秒有 200 篇一般貼文、3,000 次動態牆讀取；尖峰會來到 600 篇、10,000 次讀取。一般作者平均有 200 位追蹤者，尖峰時段還有一位百萬追蹤者的名人每秒發一篇文。整體動態牆必須在 200 ms 內回應。',
 assumptions:'Fanout worker 每秒可寫入 50,000 份收件匣，讀取節點每秒可處理 1,000 個 requests。採用混合模式時只會預先 fanout 一般作者，名人貼文改在讀取時合併（會增加 30 ms）。延遲模型為 20 + 合併時間 + 20 / (1 − 讀取利用率) ms。Worker 每月 $70、讀取節點 $35、儲存 $200，每月預算 $1,600。',
 fields:[n('workers','Fanout workers',2,1,40),n('readers','讀取節點',5,1,60),o('fanout','動態牆策略',0,[[0,'全部寫入每位追蹤者收件匣'],[1,'一般作者預寫，名人改在讀取時合併']]),o('cursor','分頁游標',0,[[0,'以可變的 offset 分頁'],[1,'採用穩定的時間與貼文 ID 游標']]),n('ttl','刪除傳播期限（秒）',120,1,300)],
 reference:{workers:6,readers:21,fanout:1,cursor:1,ttl:10},
 architecture:v=>['發文日誌',v.fanout?'普通／名人分流':'全量 Fanout','Workers × '+v.workers,'收件匣與作者時間軸','讀取合併 × '+v.readers],
 notes:['從名人發文的案例推導寫入放大效應，說明混合策略的切換門檻該怎麼訂。','使用者滑到第二頁時剛好有新貼文插進來，游標要怎麼設計才不會重複或漏掉貼文？','當刪文事件遇到同步落後的副本時，回應層要怎麼擋掉已經刪除的舊內容？'],sources:sources.kafka,
 run(v,s){const posts=rate(s,200,600),reads=rate(s,3000,10000),writes=posts*200+(s==='normal'||v.fanout?0:1000000),wc=alive(v.workers,s)*50000,rc=alive(v.readers,s)*1000,u=reads/rc,latency=u<1?20+(v.fanout?30:0)+20/(1-u):Infinity,cost=v.workers*70+v.readers*35+200;
 return{metrics:[m('收件匣寫入',writes,'份/s'),m('存活寫入容量',wc,'份/s'),m('讀取利用率',u*100,'%'),m('回應估計',latency,'ms'),m('每月成本',cost,'USD')],checks:[cap(writes,wc),c('latency','動態牆回應',latency<=200,fmt(latency)+' ms','≤ 200 ms','把寫入 Fanout 跟讀取服務分開擴充；名人貼文改在讀取時合併，避開爆量的預寫壓力。','c04-messaging-patterns'),binary('cursor','分頁穩定',v.cursor,'游標要包含不可變的排序欄位跟唯一 ID，並把同分時的排序規則定死。','c07-index'),c('deletion','刪除生效',v.ttl<=10,v.ttl+' 秒','≤ 10 秒','撤銷事件一面非同步更新收件匣，讀取端在組裝回應前也要再確認一次目前的可見狀態。','c05-metadata-cache'),budget(cost,1600)],formula:'寫入量 = 一般貼文率 × 200 +（全量 fanout 時的名人追蹤數）；讀取與寫入各有獨立容量。'};}
},
{
 id:'collab',title:'離線共同編輯後，內容仍能合併',category:'即時產品',chapter:'chapter-09',lesson:'c09-vector-clocks',skill:'並行更新與衝突',minutes:35,
 brief:'平常每秒 2,000 次編輯，尖峰會衝到每秒 6,000 次；使用者離線兩分鐘後也能重新連線同步。線上編輯要在 150 ms 內廣播給協作者，服務重啟後也得在兩秒內恢復文件狀態。',
 assumptions:'每台節點每秒可處理 1,500 次編輯，跨三個 AZ 部署。廣播延遲模型為「批次等待時間 + 15 / (1 − 利用率) ms」。重播每筆操作耗時 0.03 ms，載入基礎快照固定花 200 ms。每台節點每月 $80，快照成本為 $600,000 / 快照間隔操作數；每月預算 $1,400。',
 fields:[n('nodes','協作節點',4,1,40),n('batch','批次等待（ms）',120,10,200,10),n('snapshot','快照間隔（操作數）',100000,1000,200000,1000),o('merge','並行修改',0,[[0,'整份文件最後寫入者直接覆蓋'],[1,'具備版本轉換的 OT'],[2,'具備穩定操作 ID 的 CRDT']]),o('persist','操作保存',0,[[0,'只暫存在連線記憶體中'],[1,'寫入持久操作日誌並記錄續傳游標']])],
 reference:{nodes:12,batch:40,snapshot:10000,merge:2,persist:1},
 architecture:v=>['本機編輯／離線佇列',v.merge===2?'CRDT 合併':v.merge===1?'OT 轉換':'整份覆寫','協作節點 × '+v.nodes,'操作日誌','快照每 '+v.snapshot+' 次'],
 notes:['舉一個兩個人同時在同一個位置插入文字的例子，列清楚因果順序與穩定識別怎麼運作。','如果選 OT，說明伺服器版本號與離線變更的轉換流程；如果選 CRDT，說明刪除標記（tombstone）的處理與壓縮時機。','快照跟後續的操作日誌必須從哪個版本號銜接，才不會發生遺漏或重複套用？'],sources:sources.yjs,
 run(v,s){const load=rate(s,2000,6000),capacity=alive(v.nodes,s)*1500,u=load/capacity,latency=u<1?v.batch+15/(1-u):Infinity,recovery=200+v.snapshot*.03,cost=v.nodes*80+600000/v.snapshot;
 return{metrics:[m('編輯流量',load,'ops/s'),m('存活容量',capacity,'ops/s'),m('廣播估計',latency,'ms'),m('文件恢復',recovery,'ms'),m('每月成本',cost,'USD')],checks:[cap(load,capacity),c('latency','編輯廣播',latency<=150,fmt(latency)+' ms','≤ 150 ms','縮短批次等待時間，並保留足夠的運算餘裕。','ch10-batching'),c('recovery','兩秒內恢復',recovery<=2000,fmt(recovery)+' ms','≤ 2,000 ms','縮短快照間隔，並保留快照時間點之後的操作日誌。','c07-log'),c('merge','並行編輯可合併',v.merge===1||v.merge===2,v.merge===0?'整份覆寫':v.merge===1?'OT':'CRDT','OT 或 CRDT','先定好並行操作的合併規則，離線期間的更新也必須保留因果資訊。','c09-vector-clocks'),binary('persist','重啟後操作可恢復',v.persist,'先寫入持久操作日誌再回覆確認，斷線重連時用游標續傳。','ch09-consumer-offsets'),budget(cost,1400)],formula:'廣播延遲 = batch + 15 / (1 − utilization)；恢復時間 = 200 + 快照間隔 × 0.03 ms。'};}
},
{
 id:'search',title:'商品上架後三十秒內可搜尋',category:'內容產品',chapter:'chapter-07',lesson:'c07-index',skill:'索引與資料新鮮度',minutes:30,
 brief:'商品總數 6,000 萬筆；平常每秒 200 次查詢，尖峰來到 1,200 queries/s。搜尋回應要壓在 150 ms 內，商品異動後 30 秒內就要搜得到；若商品被刪除或權限遭撤銷，回應層必須立刻攔截。',
 assumptions:'每個 shard copy 可服務 1,000 queries/s，每次查詢都會 fanout 到全部 shards。單次執行時間為 12 + 每 shard 文件數 × 0.000002 ms。故障時每個 shard 會少一份 copy，且索引管線會額外落後 20 秒。每份 shard copy 每月 $80，總預算 $1,800。',
 fields:[n('shards','Primary shards',2,1,24),n('copies','每 shard copies',2,1,5),n('refresh','Refresh 間隔（秒）',30,1,60),o('acl','回應前權限檢查',0,[[0,'信任舊索引權限'],[1,'核對目前權限與撤銷表']]),o('version','索引更新順序',0,[[0,'依抵達順序覆寫'],[1,'拒絕較舊來源版本']])],
 reference:{shards:6,copies:3,refresh:5,acl:1,version:1},
 architecture:v=>['查詢／權限','Scatter 到 '+v.shards+' shards','每 shard '+v.copies+' copies','結果合併','目前可見性過濾'],
 notes:['設計 source_version 與 tombstone 欄位，並說明當舊的更新事件重送時，哪些文件狀態必須保留下來？','增加 shards 數量會怎麼同時影響掃描範圍、fanout 成本與索引維護負擔？','寫入 ACK、資料持久性（durability）與「可被搜尋到」的時間點，各自是由哪個事件決定的？'],sources:sources.search,
 run(v,s){const q=rate(s,200,1200),copies=v.copies-(s==='failure'?1:0),capacity=copies*1000,u=q/capacity,latency=u<1?(12+60000000/v.shards*.000002)/(1-u):Infinity,lag=v.refresh+(s==='failure'?20:0),cost=v.shards*v.copies*80;
 return{metrics:[m('每 shard 查詢',q,'queries/s'),m('每 shard 存活容量',capacity,'queries/s'),m('回應估計',latency,'ms'),m('可搜尋延遲',lag,'秒'),m('每月成本',cost,'USD')],checks:[cap(q,capacity),c('latency','搜尋回應',latency<=150,fmt(latency)+' ms','≤ 150 ms','衡量一下是要多切 shards 來減少單份掃描量，還是多加 copies 來分擔查詢流量，挑成本效益較好的做法。','c07-index'),c('freshness','索引新鮮度',lag<=30,lag+' 秒','≤ 30 秒','把 CDC 落後的時間跟索引 refresh 的等待時間一起算進時效預算裡。','c09-saga-outbox-cdc'),binary('acl','撤銷即時生效',v.acl,'回傳結果前先查一遍最新的 ACL 與撤銷表，過濾掉沒權限的項目再輸出。','c16-rbac-abac'),binary('version','舊事件不覆蓋新資料',v.version,'寫入前先比對來源版本號，拒絕較舊的事件；刪除操作也要共用同一套版本序列。','c04-schema-evolution'),budget(cost,1800)],formula:'每次查詢都會發散到每個 shard；單 shard 的利用率是依存活的 copies 計算，所以單純增加 shards 並不會降低每個 shard 收到的 QPS。'};}
},
{
 id:'pipeline',title:'資料管線重啟後不重複計入營收',category:'資料平台',chapter:'chapter-09',lesson:'ch09-consumer-offsets',skill:'串流處理語意',minutes:35,
 brief:'平常每秒 10,000 筆事件，尖峰來到 30,000 events/s，且故障階段會停頓 60 秒。資料允許最多晚到 120 秒；服務恢復後必須在兩分鐘內追平積壓，最重要的是，營收總額絕不能因為重播而重複計算。',
 assumptions:'每個 worker 每秒處理 8,000 筆事件，故障時會失去三分之一的 worker。恢復期間平時新流量仍維持每秒 10,000 筆，追平時間 = 停頓累積量 / (存活吞吐量 − 平時流量)。每個 worker 每月 $80，日誌每保留一分鐘多 $10；每月預算 $1,300。',
 fields:[n('workers','Workers',3,1,32),n('retention','日誌保留（分鐘）',2,1,120),n('lateness','允許晚到（秒）',30,0,600,10),n('batch','輸出批次（秒）',30,1,60),o('atomic','結果與消費進度',0,[[0,'先提交 offset，稍後更新總額'],[1,'同一交易提交結果與 offset，外部寫入依事件 ID 去重']])],
 reference:{workers:9,retention:30,lateness:120,batch:5,atomic:1},
 architecture:v=>['事件／事件時間','持久日誌 '+v.retention+' 分鐘','Workers × '+v.workers,'Watermark '+v.lateness+' 秒','交易式結果與 offset'],
 notes:['列出「計算結果已經提交成功，但 ACK 卻遺失」時的復原步驟。','晚到 119 秒跟晚到 121 秒的事件分別會走哪條處理路徑？已經發布出去的結果要怎麼修正？','如果輸出目標換成不支援交易的外部 API，要靠哪個穩定識別欄位來做去重？'],sources:sources.kafka,
 run(v,s){const load=rate(s,10000,30000),capacity=alive(v.workers,s)*8000,backlog=s==='failure'?load*60:Math.max(0,load-capacity)*60,drain=backlog===0?0:capacity>10000?backlog/(capacity-10000):Infinity,freshness=v.lateness+v.batch+drain,cost=v.workers*80+v.retention*10;
 return{metrics:[m('輸入流量',load,'events/s'),m('存活吞吐量',capacity,'events/s'),m('恢復積壓',backlog,'events'),m('追平時間',drain,'秒'),m('結果延遲上界',freshness,'秒'),m('每月成本',cost,'USD')],checks:[cap(load,capacity),c('recovery','兩分鐘內追平',drain<=120,fmt(drain)+' 秒','≤ 120 秒','計算追平時間時，記得先從存活總吞吐量扣掉持續進來的新流量，再用淨吞吐量來估算。','c06-queue'),c('late','晚到資料可納入',v.lateness>=120,v.lateness+' 秒','≥ 120 秒','Watermark 必須涵蓋題目允許的晚到時間；超過期限才到的資料則走延遲修正流程。','c07-time-series'),c('retention','日誌覆蓋恢復窗口',v.retention*60>=60+drain+v.lateness,v.retention*60+' 秒','≥ '+fmt(60+drain+v.lateness)+' 秒','日誌保留時間至少要涵蓋停頓、追平與晚到窗口所需的全部事件。','ch09-consumer-offsets'),c('freshness','結果時效',freshness<=240,fmt(freshness)+' 秒','≤ 240 秒','在晚到窗口、批次等待時間與恢復吞吐量之間取得平衡。','ch10-batching'),binary('atomic','重播不重複計入',v.atomic,'把計算結果與 offset 放進同一個交易原子提交；寫往跨系統的外部副作用則靠事件識別去重。','ch09-delivery-guarantees'),budget(cost,1300)],formula:'故障積壓 = 尖峰到達率 × 60；追平時間是拿存活總容量減去持續湧入的新流量來算。'};}
},
{
 id:'video',title:'直播尖峰時，來源站不被打垮',category:'內容產品',chapter:'chapter-08',lesson:'c08-cdn',skill:'頻寬與快取設計',minutes:30,
 brief:'直播平常有 10,000 人同時觀看，尖峰衝到 50,000 人，平均串流位元率至少要維持 4 Mbps。端到端延遲不能超過 10 秒，而且就算掉了一半的來源站，觀眾還是要能正常播放。',
 assumptions:'每台來源站可提供 4 Gbps 頻寬，且須保留 25% 安全餘裕。直播延遲以 3 個 segment 長度加上故障切換 1 秒估算。每台來源站每月 $150；月流量以平常觀看人數估算，每 GB $0.008 為本題報價基準，每月總預算 $120,000。',
 fields:[n('origins','來源站數',2,2,20,2),n('hit','CDN 命中率（%）',90,0,99),n('bitrate','平均串流（Mbps）',4,1,8),n('segment','Segment 長度（秒）',6,1,10),o('adaptive','播放器',0,[[0,'固定 bitrate 與來源'],[1,'自適應 bitrate 與來源切換']])],
 reference:{origins:4,hit:98,bitrate:4,segment:2,adaptive:1},
 architecture:v=>['編碼輸出 '+v.bitrate+' Mbps','Segment '+v.segment+' 秒','來源 × '+v.origins,'CDN '+v.hit+'%','播放器'],
 notes:['用 bitrate 推算總 egress 與回源頻寬，確認過程中 Mbps、Gbps 與 GB 的單位換算沒出錯。','如果 CDN 命中率突然掉到 90%，你會優先啟用哪個降級手段來保護來源站？','把 Segment 切得太短，對請求數量、快取效率與播放端延遲分別會帶來什麼影響？'],sources:sources.video,
 run(v,s){const viewers=rate(s,10000,50000),total=viewers*v.bitrate/1000,origin=total*(1-v.hit/100),capacity=alive(v.origins,s,2)*4,latency=3*v.segment+(s==='failure'?1:0),gb=10000*v.bitrate/8*86400*30/1000,cost=gb*.008+v.origins*150;
 return{metrics:[m('觀眾',viewers,'人'),m('總 egress',total,'Gbps'),m('回源頻寬',origin,'Gbps'),m('來源容量',capacity,'Gbps'),m('直播延遲',latency,'秒'),m('每月成本',cost,'USD')],checks:[c('origin','回源餘裕',origin<=capacity*.75,fmt(origin)+' Gbps','≤ '+fmt(capacity*.75)+' Gbps','用故障後存活的來源站數量，搭配較保守的快取命中率重算一次回源頻寬。','c08-cdn'),c('quality','觀看品質',v.bitrate>=4,v.bitrate+' Mbps','≥ 4 Mbps','維持題目要求的畫質底線，同時透過自適應階梯照顧網速較慢的觀眾。','c08-video-http'),c('latency','直播時效',latency<=10,latency+' 秒','≤ 10 秒','縮短 segment 長度，並實際量測播放器的緩衝區與切換等待時間。','c08-video-http'),binary('player','來源失效可切換',v.adaptive,'播放器依當下頻寬自動切換 rendition，當來源站逾時就立刻切到其他可用端點。','ch03-regions-zones-datacenters-racks-servers'),budget(cost,120000)],formula:'總 Gbps = 觀看人數 × Mbps / 1000；回源頻寬 = 總頻寬 × (1 − hit)。月流量以十進位 GB 計算。'};}
},
{
 id:'filesync',title:'大檔續傳與多裝置衝突',category:'即時產品',chapter:'chapter-07',lesson:'c07-mvcc-isolation',skill:'版本與資料同步',minutes:30,
 brief:'平常每秒 200 次上傳，尖峰 600 uploads/s，平均檔案大小 20 MiB。某個分段上傳失敗時只能重傳該段；兩台裝置同時修改同一份檔案時必須保留衝突版本，而且檔案還沒完整上傳前，不能讓其他人看到半成品。',
 assumptions:'每台上傳節點處理量為 2,000 MiB/s，故障時會失去三分之一節點。分段大小會決定單次重傳的資料量，題目要求上限為 8 MiB。每節點每月 $80，儲存與 metadata 費用 $300，每月預算 $1,500。',
 fields:[n('nodes','上傳節點',4,1,40),n('part','分段大小（MiB）',20,1,32),o('resume','上傳續傳',0,[[0,'失敗後重傳整份'],[1,'依 upload_id 與 part_number 續傳']]),o('version','更新條件',0,[[0,'較晚抵達直接覆寫'],[1,'比對預期版本，衝突另存']]),o('publish','發布新版本',0,[[0,'每收到一段就更新目錄'],[1,'所有分段完成後原子更新 manifest']])],
 reference:{nodes:12,part:8,resume:1,version:1,publish:1},
 architecture:v=>['上傳工作階段','分段 '+v.part+' MiB','上傳節點 × '+v.nodes,'完成版本 manifest','條件式更新目錄'],
 notes:['當「完成上傳」的 API 請求重送時，伺服器怎麼直接回傳同一版結果，而不會多建出第二份檔案？','寫出 base_version 不符合時的衝突回應格式，以及把兩個版本都保留下來的處理流程。','如果使用者在中途取消上傳，系統要如何安全回收那些還沒組裝的分段？'],sources:sources.upload,
 run(v,s){const load=rate(s,200,600)*20,capacity=alive(v.nodes,s)*2000,retry=v.resume?Math.min(v.part,20):20,cost=v.nodes*80+300;
 return{metrics:[m('上傳流量',load,'MiB/s'),m('存活吞吐量',capacity,'MiB/s'),m('單次重傳',retry,'MiB'),m('每月成本',cost,'USD')],checks:[cap(load,capacity),c('retry','重傳量',retry<=8,retry+' MiB','≤ 8 MiB','採用可續傳的分段工作階段，把單次失敗需要重傳的資料量壓下來。','c04-network-protocols'),binary('version','並行修改保留',v.version,'更新目錄時必須檢查版本條件，一旦發現版本不符就把衝突內容另存一份。','c07-mvcc-isolation'),binary('publish','完整版本才可見',v.publish,'等所有分段都上傳完成再原子更新 manifest，讀取端永遠只依已提交的版本下載。','ch02-consistency'),budget(cost,1500)],formula:'輸入 MiB/s = uploads/s × 20；續傳模式單次失敗只重傳一段，整檔模式得重傳全部 20 MiB。'};}
},
{
 id:'rate-limit',title:'跨節點 API 配額與突發流量',category:'平台服務',chapter:'chapter-12',lesson:'c12-rate-limiting',skill:'過載控制',minutes:25,
 brief:'每個租戶的穩定配額為 100 req/s，並允許額外突發 200 次請求。系統平常總流量為 5,000 req/s，尖峰來到 20,000 req/s；即使單一租戶惡意灌入每秒 5,000 次請求，也不能拖垮其他租戶的可用容量。',
 assumptions:'每台配額節點每秒可做 10,000 次原子判定，跨三個 AZ 部署。Token bucket 最多放行 rate × 秒數 + burst；如果讓四台 Gateway 各自獨立計算完整配額，實際放行上限就會放大成四倍。每節點每月 $80，其餘固定成本 $100；每月預算 $900。',
 fields:[n('nodes','配額節點',2,1,24),n('rate','每租戶補充速率',100,10,500,10),n('burst','每租戶桶容量',1000,10,2000,10),o('scope','配額範圍',0,[[0,'每個 Gateway 各自完整配額'],[1,'共享原子計數或不重疊額度租約']]),o('failure','配額服務故障',0,[[0,'全量放行'],[1,'使用有界租約，耗盡後回 429']])],
 reference:{nodes:6,rate:100,burst:200,scope:1,failure:1},
 architecture:v=>['租戶 API Key','Gateway','原子配額 × '+v.nodes,'每秒 '+v.rate+'／突發 '+v.burst,'允許或 429'],
 notes:['畫出兩個 Gateway 同時來搶最後一枚 token 時的執行順序。','如果採用本地額度租約，推導一下所有節點手上未使用額度的總和上限。','區分「單一租戶配額」、「全服務入場上限」與「下游依賴逾時」這三種保護機制的觸發時機。'],sources:sources.redis,
 run(v,s){const load=rate(s,5000,20000),capacity=alive(v.nodes,s)*10000,factor=v.scope?1:4,maxSecond=(v.rate+v.burst)*factor,cost=v.nodes*80+100;
 return{metrics:[m('全域判定流量',load,'checks/s'),m('存活判定容量',capacity,'checks/s'),m('單租戶首秒上限',maxSecond,'requests'),m('穩定租戶額度',v.rate*factor,'req/s'),m('每月成本',cost,'USD')],checks:[cap(load,capacity),c('rate','穩定配額',v.rate*factor===100,v.rate*factor+' req/s','= 100 req/s','配額必須跨 Gateway 共享計算，並守住產品承諾的穩定速率。','c12-rate-limiting'),c('burst','突發額度',v.burst===200&&maxSecond===300,maxSecond+' 次／首秒','= 300 次','桶子初始可用 200 次，加上第一秒補充的 100 次，首秒上限就是 300 次。','c12-rate-limiting'),binary('atomic','並行判定原子化',v.scope,'讀取、扣減額度與更新到期時間必須原子完成，或者改用互不重疊的額度租約。','c05-deduplication-cache'),binary('failure','故障時有界放行',v.failure,'當配額服務失效時，只能用租約剩下的額度放行，超額就回傳 429 並附上 Retry-After。','c12-load-shedding'),budget(cost,900)],formula:'單租戶首秒上限 = (rate + burst) × 獨立完整額度數。穩定速率與突發額度分開驗收。'};}
},
{
 id:'ticketing',title:'開賣瞬間，最後一張票只賣一次',category:'交易系統',chapter:'chapter-07',lesson:'c07-mvcc-isolation',skill:'交易與競爭條件',minutes:35,
 brief:'平常每秒 100 次保留座位請求，開賣尖峰會暴衝到 2,000 req/s。10,000 張票的尖峰佇列必須在五分鐘內消化完畢；每個座位只能有一位有效持有者，且買家最晚要在四分鐘內完成付款。',
 assumptions:'每個交易 shard 每秒可處理 800 筆保留請求；故障時每組三副本會剩兩份，有效吞吐量降為 70%。尖峰持續 60 秒，之後平時新流量維持每秒 100 筆。每組三副本 shard 每月 $240，排隊入口 $200，每月預算 $1,800。',
 fields:[n('shards','交易 shards',1,1,12),n('hold','座位保留（秒）',120,30,600,30),o('transaction','座位更新',0,[[0,'先讀剩餘，再無條件寫入'],[1,'條件式交易：空位或未過期擁有者']]),o('fence','逾時付款回來時',0,[[0,'仍把座位交給舊付款者'],[1,'核對 reservation_id 與版本，過期退款']]),o('admission','排隊入口',0,[[0,'直接壓向資料庫'],[1,'有界持久等待室與重試游標']])],
 reference:{shards:5,hold:300,transaction:1,fence:1,admission:1},
 architecture:v=>['等待室','座位路由','交易 shard × '+v.shards,'保留 '+v.hold+' 秒','付款核對版本'],
 notes:['假設兩個交易同時讀到最後一張空票，指出流程中哪一步能確保只有一個人搶到。','如果買家的保留期限過了、座位也轉賣給別人，這時舊的付款成功通知才回來，系統要怎麼做補償？','單一熱門座位的鎖競爭問題，跟整體系統切了幾個 shards 有什麼關聯？'],sources:sources.postgres,
 run(v,s){const load=rate(s,100,2000),capacity=v.shards*800*(s==='failure'?.7:1),backlog=Math.max(0,load-capacity)*60,drain=backlog===0?0:capacity>100?backlog/(capacity-100):Infinity,cost=v.shards*240+200;
 return{metrics:[m('保留流量',load,'req/s'),m('交易吞吐量',capacity,'req/s'),m('尖峰積壓',backlog,'筆'),m('追平時間',drain,'秒'),m('每月成本',cost,'USD')],checks:[cap(load,capacity),c('drain','五分鐘內追平',drain<=300,fmt(drain)+' 秒','≤ 300 秒','用等待室控管入場流量，並拉高交易吞吐量，讓淨處理速率能把積壓消化掉。','c06-queue'),c('hold','付款保留期限',v.hold>=240&&v.hold<=300,v.hold+' 秒','240–300 秒','保留時間要涵蓋四分鐘付款期限，同時確保未付款的座位能在五分鐘內釋回。','ch09-timeouts'),binary('transaction','座位不重賣',v.transaction,'在同一個交易裡檢查並修改座位狀態，讓搶輸的請求直接收到「已售出」。','c07-mvcc-isolation'),binary('fence','舊付款不搶新座位',v.fence,'收到付款完成事件時要核對目前的保留 ID 與版本號，已過期的就直接進入退款補償。','c09-saga-outbox-cdc'),binary('admission','入口可控',v.admission,'用等待室記住排隊順位，滿載時回傳可恢復的排隊狀態或明確拒絕，不要直接打穿資料庫。','c12-system-overload'),budget(cost,1800)],formula:'尖峰積壓 = max(0, 到達率 − 吞吐量) × 60；計算追平時間時需扣除每秒 100 筆新請求。'};}
},
{
 id:'payments',title:'轉帳逾時後，帳本仍然對得起來',category:'交易系統',chapter:'chapter-09',lesson:'c09-saga-outbox-cdc',skill:'帳本與冪等',minutes:35,
 brief:'平常每秒 100 筆轉帳，尖峰 400 筆／秒，且任何一次請求回應都可能逾時並被客戶端重送。每筆轉帳的借貸總和必須為零、同一個操作絕不能重複入帳，跨服務通知事件也要在十秒內送出。',
 assumptions:'每個帳本 shard 每秒可處理 200 筆交易，故障時有效吞吐量降為 75%。每筆交易會寫入兩筆 entries 與一筆 outbox 紀錄。每個 shard 每月 $180，事件發布服務 $150，總預算 $1,400。',
 fields:[n('shards','帳本 shards',2,1,16),o('atomic','帳本交易',0,[[0,'先扣款，再另外加款'],[1,'借貸 entries 與操作結果同一交易']]),o('key','重送識別',0,[[0,'每次 HTTP 重試產生新 ID'],[1,'沿用業務操作 ID 並比對輸入']]),o('outbox','通知發布',0,[[0,'DB commit 後直接發網路請求'],[1,'同一交易寫 outbox，發布後依事件 ID 去重']]),n('poll','Outbox 掃描（秒）',30,1,60)],
 reference:{shards:4,atomic:1,key:1,outbox:1,poll:2},
 architecture:v=>['操作 ID','帳本 shard × '+v.shards,'借貸 entries／結果／outbox','發布事件','對帳與查詢狀態'],
 notes:['客戶端逾時後該如何查詢同一筆操作的結果？請畫出 pending、completed、failed 三種狀態的轉移。','如果客戶端拿同一個操作 ID 重送，但金額卻改了，系統應該回傳什麼結果？','當資料庫已經提交、但事件發布器還沒把訊息送出就當機時，靠哪些持久化資料就能完整恢復？'],sources:sources.stripe,
 run(v,s){const load=rate(s,100,400),capacity=v.shards*200*(s==='failure'?.75:1),eventLag=v.poll+(s==='failure'?5:0),cost=v.shards*180+150;
 return{metrics:[m('轉帳流量',load,'transactions/s'),m('有效吞吐量',capacity,'transactions/s'),m('帳本 entries',load*2,'entries/s'),m('事件延遲',eventLag,'秒'),m('每月成本',cost,'USD')],checks:[cap(load,capacity),binary('ledger','借貸原子提交',v.atomic,'把成對的借貸 entries 放進同一個交易寫入，從結構上拒絕不平衡的帳本狀態。','c07-mvcc-isolation'),binary('idempotency','重送沿用操作 ID',v.key,'把業務操作 ID 與結果一起持久化保存；若發現同 ID 卻帶了不同參數，直接回傳衝突錯誤。','c05-deduplication-cache'),binary('outbox','提交與發布可恢復',v.outbox,'讓 outbox 與帳本在同一個交易裡提交，下游消費者再依事件 ID 做去重。','c09-saga-outbox-cdc'),c('event-lag','事件時效',eventLag<=10,eventLag+' 秒','≤ 10 秒','縮短掃描間隔，並把故障恢復的等待時間一併算進發布期限。','ch09-delivery-guarantees'),budget(cost,1400)],formula:'帳本吞吐量以 transactions/s 計算；每筆交易會寫入兩個 entries。事件延遲 = 掃描間隔 + 故障恢復等待。'};}
},
{
 id:'webhooks',title:'外部端點變慢，Webhook 仍可追平',category:'平台服務',chapter:'chapter-13',lesson:'c13-bulkhead',skill:'重試與隔離',minutes:30,
 brief:'平常每秒 50 筆事件，尖峰 150 events/s。當 10% 的外部端點故障時，每次呼叫會卡到 timeout 才結束，其餘正常端點平均 0.2 秒回應；每個事件最多允許首次呼叫加上兩次重試，且故障恢復後必須在兩分鐘內追平積壓。',
 assumptions:'每個 worker 同時開 10 個請求槽位。故障時會失去三分之一 worker，且那 10% 故障端點的每個事件會各呼叫 3 次。平均每個事件佔用的服務秒數為 0.9 × 0.2 + 0.1 × 3 × timeout。每個 worker 每月 $50，持久事件日誌 $100，預算 $1,000。',
 fields:[n('workers','Workers',3,1,30),n('timeout','每次逾時（秒）',10,1,20),o('isolate','慢端點隔離',0,[[0,'所有端點共用無界等待'],[1,'每端點上限與獨立排程']]),o('dedup','接收端效果',0,[[0,'收到就再次執行'],[1,'event_id 與效果原子去重']]),n('retention','事件保留（分鐘）',1,1,180),o('jitter','重試時機',0,[[0,'全部立即同步重試'],[1,'指數退避、jitter 與最大重試數']])],
 reference:{workers:12,timeout:1,isolate:1,dedup:1,retention:30,jitter:1},
 architecture:v=>['持久事件日誌','按端點排程','Workers × '+v.workers,'Timeout '+v.timeout+' 秒','確認／重送／失敗佇列'],
 notes:['針對每個外部端點，已接受、已送出與已確認這三個狀態分別保存在哪裡？','如果對方端點已經回傳 2xx、但回應在半路遺失，你要怎麼避免重試時造成第二次副作用？','當重試次數耗盡進入死信佇列後，人工或排程重送指定事件時，要怎麼確保沿用原本的 event_id？'],sources:sources.webhook,
 run(v,s){const load=rate(s,50,150),service=s==='failure'?.18+.3*v.timeout:.2,capacity=alive(v.workers,s)*10/service,backlog=Math.max(0,load-capacity)*60,drain=backlog===0?0:capacity>50?backlog/(capacity-50):Infinity,cost=v.workers*50+100;
 return{metrics:[m('事件流量',load,'events/s'),m('每事件佔用',service,'slot-seconds'),m('有效吞吐量',capacity,'events/s'),m('追平時間',drain,'秒'),m('每月成本',cost,'USD')],checks:[c('drain','兩分鐘內追平',drain<=120,fmt(drain)+' 秒','≤ 120 秒','把重試也算進 slot-seconds 來估算有效吞吐量，並縮短單次逾時時間以免拖垮整體槽位。','ch09-timeouts'),binary('isolation','慢端點不拖垮其他端點',v.isolate,'替每個端點設定可用槽位上限與獨立排程，不讓慢端點把整台 worker 卡死。','c13-bulkhead'),binary('dedup','重送效果去重',v.dedup,'接收端依穩定的 event_id 原子提交業務效果與去重紀錄。','ch09-delivery-guarantees'),binary('retry','重試負載有界',v.jitter,'明確設定指數退避、jitter、總期限與最多兩次重試的上限。','ch09-how-retry'),c('retention','事件保留',v.retention*60>=180+drain,v.retention*60+' 秒','≥ '+fmt(180+drain)+' 秒','事件日誌必須保留足夠長的時間，涵蓋整個重試窗口與追平期間。','c06-full-empty'),budget(cost,1000)],formula:'吞吐量 = 存活 workers × 10 / 平均 slot-seconds；故障端點的三次呼叫都會完整吃掉 timeout。'};}
},
{
 id:'observability',title:'監控資料不被高基數標籤吃光',category:'資料平台',chapter:'chapter-16',lesson:'c16-monitoring-system',skill:'可觀測性容量',minutes:30,
 brief:'系統有 1,000 台主機，每台產生 200 條基礎時序，尖峰時段主機數會翻倍。新發生的異常必須在 60 秒內觸發告警，原始監控資料至少保留 7 天，且嚴禁把每個 request_id 放進 metric label。',
 assumptions:'每條時序佔用 3 KiB 記憶體，磁碟上每個 sample 佔 2 bytes；每台儲存節點配有 8 GiB RAM 與 500 GB 磁碟。故障時會失去三分之一節點；每節點每月 $100。告警評估最長還會多花 15 秒，每月預算 $1,200。',
 fields:[n('nodes','儲存節點',2,1,48),n('labels','每基礎時序標籤組合',100,1,1000),n('scrape','取樣間隔（秒）',60,5,120,5),n('days','原始資料保留（天）',7,1,30),o('alerts','告警來源',0,[[0,'只看平均 CPU'],[1,'錯誤率、延遲與可用性 SLO']])],
 reference:{nodes:6,labels:5,scrape:15,days:7,alerts:1},
 architecture:v=>['服務 metrics','標籤組合 × '+v.labels,'每 '+v.scrape+' 秒取樣','儲存 × '+v.nodes,'SLO 告警／追蹤連結'],
 notes:['試著分別用 user_id 與 endpoint_template 當標籤，算算看總時序數會差多少倍。','低流量的服務如果只發生單一一次失敗，要怎麼設計錯誤率告警才不會半夜反覆誤報？','從告警通知要怎麼直接連回對應的服務、近期部署紀錄以及出錯的 trace？'],sources:sources.metrics,
 run(v,s){const hosts=rate(s,1000,2000),series=hosts*200*v.labels,ram=series*3/1024/1024,disk=series*(86400/v.scrape)*v.days*2/1e9,active=alive(v.nodes,s),detect=v.scrape+15,cost=v.nodes*100;
 return{metrics:[m('時序數',series,'條'),m('所需 RAM',ram,'GiB'),m('原始資料',disk,'GB'),m('告警最長等待',detect,'秒'),m('每月成本',cost,'USD')],checks:[c('ram','記憶體餘裕',ram<=active*8*.8,fmt(ram)+' GiB','≤ '+fmt(active*8*.8)+' GiB','砍掉無界限的高基數標籤，把 request_id 這類追蹤識別放進 trace 或 log。','c16-monitoring-system'),c('disk','保留期間容量',disk<=active*500*.8,fmt(disk)+' GB','≤ '+fmt(active*500*.8)+' GB','照 sample 總數跟保留天數估算磁碟空間，必要時擴充節點或改做降取樣分層。','c07-time-series'),c('detect','異常發現期限',detect<=60,detect+' 秒','≤ 60 秒','取樣間隔加上告警評估延遲後，總時間還是要壓在 60 秒以內。','c16-monitoring-system'),c('retention','調查資料完整',v.days>=7,v.days+' 天','≥ 7 天','至少保留一週的原始 samples，出事時才有辦法比對事件前後的變化。','c16-monitoring-system'),binary('slo','告警反映產品影響',v.alerts,'改用錯誤率、延遲分位數與可用性來告警，才能真正對應使用者的體驗。','ch02-performance'),budget(cost,1200)],formula:'時序數 = 主機數 × 200 × 標籤組合；磁碟空間 = 時序數 × 每天 samples × 天數 × 2 bytes。'};}
},
{
 id:'scheduler',title:'排程器故障後，每個工作有明確結果',category:'平台服務',chapter:'chapter-06',lesson:'c06-thread-pool',skill:'排程與租約',minutes:30,
 brief:'平常每秒有 5 個排程工作，整點尖峰會一口氣湧入每秒 50 個、持續一分鐘。每個工作執行 10 秒，尖峰積壓要在五分鐘內清空；如果 worker 掛掉，60 秒內必須能由其他節點接手，且原本卡住的舊 worker 恢復後不能再把舊結果寫入。',
 assumptions:'每個 worker 同時可跑 10 個工作，跨三個 AZ 部署。每台 worker 每月 $35，排程狀態日誌 $100，預算 $1,800。租約每 10 秒續約一次。',
 fields:[n('workers','Workers',10,1,80),n('lease','租約（秒）',120,10,180,10),o('fencing','提交權限',0,[[0,'持有舊鎖也可提交'],[1,'每次提交核對單調遞增租約 token']]),o('idempotent','重試效果',0,[[0,'每次執行都新增一筆'],[1,'工作 ID 與效果原子提交']]),o('misfire','錯過執行時間',0,[[0,'直接略過'],[1,'保存到期工作，依截止時間補跑']])],
 reference:{workers:45,lease:30,fencing:1,idempotent:1,misfire:1},
 architecture:v=>['到期工作表','租約 '+v.lease+' 秒','Workers × '+v.workers,'Fence token','工作結果與重試'],
 notes:['假設有個 worker 暫停超過租約期限才恢復運作，儲存層要靠什麼機制擋下它的舊 token？','區分「至少執行一次（at-least-once）」與「只產生一次副作用」的差別，寫出你的提交交易設計。','遇到日光節約時間切換或服務停機導致錯過排程時，補跑與略過的規則該怎麼明確定義？'],sources:sources.cron,
 run(v,s){const load=rate(s,5,50),capacity=alive(v.workers,s),backlog=Math.max(0,load-capacity)*60,drain=backlog===0?0:capacity>5?backlog/(capacity-5):Infinity,cost=v.workers*35+100;
 return{metrics:[m('到期工作',load,'jobs/s'),m('有效吞吐量',capacity,'jobs/s'),m('尖峰積壓',backlog,'jobs'),m('追平時間',drain,'秒'),m('接手等待',v.lease,'秒'),m('每月成本',cost,'USD')],checks:[c('drain','五分鐘內追平',drain<=300,fmt(drain)+' 秒','≤ 300 秒','用並行槽位除以單一工作秒數算出吞吐量，再扣掉持續湧入的新工作來估追平時間。','c06-thread-pool'),c('lease','租約可更新與接手',v.lease>=20&&v.lease<=60,v.lease+' 秒','20–60 秒','租約至少要預留兩次續約間隔的緩衝，同時確保能在接手期限前到期。','ch09-timeouts'),binary('fencing','舊 worker 不能提交',v.fencing,'由寫入端驗證最新的 fencing token，只要發現租約已過期就直接拒絕提交。','c09-consensus-quorum'),binary('idempotent','重跑效果去重',v.idempotent,'用穩定的工作 ID 把執行結果與業務副作用放進同一個交易原子保存。','ch09-delivery-guarantees'),binary('misfire','到期工作可恢復',v.misfire,'把排程游標、到期時間與允許補跑的期限都持久化存好。','c07-log'),budget(cost,1800)],formula:'每 worker 吞吐量 = 10 slots / 10 秒 = 1 job/s；追平計算時要從存活吞吐量減去每秒 5 個新工作。'};}
},
{
 id:'geo',title:'附近搜尋跨格線仍找得到最近的人',category:'即時產品',chapter:'chapter-11',lesson:'ch11-partitioning-strategies',skill:'地理分區與熱點',minutes:30,
 brief:'平常每秒 500 次附近搜尋，尖峰來到 2,000 queries/s。位置資訊最多只能舊 10 秒，對象最高移動速度 30 m/s，定位誤差上限 300 m；搜尋點就算剛好落在網格線旁邊，也不能漏掉半徑範圍內的人。',
 assumptions:'一般查詢每個 shard 每秒可處理 1,000 次，尖峰時有 40% 的查詢會集中在同一個熱區。故障時每個 shard 會少一份讀取 copy；每份 shard copy 每月 $80，預算 $1,300。網格預篩之後，系統會再算一次精確距離來踢掉圓圈外的候選。',
 fields:[n('shards','地理 shards',4,1,24),n('copies','每 shard 讀取 copies',1,1,6),n('update','位置更新（秒）',30,1,60),o('neighbors','搜尋範圍',0,[[0,'只查目前格子'],[1,'查所有與半徑相交格子，再精確算距離']]),o('hotspot','熱區讀取',0,[[0,'全部集中單一 shard'],[1,'以查詢副本分攤熱區並保留一致版本']])],
 reference:{shards:4,copies:3,update:5,neighbors:1,hotspot:1},
 architecture:v=>['位置更新','地理網格 × '+v.shards,'相交格子查詢','精確距離與版本','最近候選'],
 notes:['用兩個分別站在格線兩側、實際距離只有 1 公尺的人當反例，檢查搜尋邏輯會不會漏撈。','當某個區域變成大熱點時，讀取副本跟寫入分區要怎麼拆開擴充？','如果採用經緯度座標，用哪些距離函式與單位轉換才不會誤把 degree 當成公尺？'],sources:sources.geo,
 run(v,s){const load=rate(s,500,2000),copies=v.copies-(s==='failure'?1:0),hot=load*.4,hotCapacity=(v.hotspot?copies:Math.min(copies,1))*1000,totalCapacity=v.shards*copies*1000,drift=v.update*30,cost=v.shards*v.copies*80;
 return{metrics:[m('總查詢',load,'queries/s'),m('熱區查詢',hot,'queries/s'),m('熱區讀取容量',hotCapacity,'queries/s'),m('位置最長位移',drift,'m'),m('每月成本',cost,'USD')],checks:[cap(load,totalCapacity),c('hotspot','熱區容量',hot<=hotCapacity*.8,fmt(hot)+' queries/s','≤ '+fmt(hotCapacity*.8)+' queries/s','讓熱區查詢平均分攤到存活的讀取 copies，同時盯緊每個 shard 的實際利用率。','ch11-real-world-partitioning'),c('freshness','位置時效',v.update<=10&&drift<=300,v.update+' 秒／'+drift+' m','≤ 10 秒／300 m','依最大移動速度反推需要的位置更新頻率，讀取時也要直接淘汰過期的位置資料。','c07-time-series'),binary('coverage','跨格線候選完整',v.neighbors,'先撈出所有跟搜尋半徑相交的網格，再用正確的單位算出精確距離。','ch11-partitioning-strategies'),budget(cost,1300)],formula:'熱區流量 = 總查詢 × 40%；位置誤差上界 = 更新秒數 × 30 m/s。'};}
}
];
const architectureSpecs={};
for(const s of scenarios){
 const config={
 chat:[4000,3,['api','queue','worker','database'],true],feed:[200,3,['api','queue','worker','database'],true],
 collab:[2000,3,['api','queue','worker','database'],true],search:[200,6,['api','search'],false],
 pipeline:[10000,3,['api','queue','worker','database'],true],video:[5000,5,['api','cache'],false],
 filesync:[200,3,['api','worker','database'],true],'rate-limit':[5000,4,['api','database'],true],
 ticketing:[100,20,['api','queue','worker','database'],true],payments:[100,4,['api','database'],true],
 webhooks:[50,3,['api','queue','worker','database'],true],observability:[1000*200*5/15,2,['api','queue','worker','database'],true],
 scheduler:[5,10,['api','queue','worker','database'],true],geo:[500,4,['api','search'],false]
 }[s.id];
 const [rps,peak,required,writes]=config,profile={},each=rps*peak;
 for(const type of new Set([...required,'database']))profile[type]=[each,3,3];
 architectureSpecs[s.id]={title:s.title,required,sink:required[required.length-1],rps,peak,peakSeconds:20,unit:s.id==='video'?'segments/s':s.id==='observability'?'samples/s':s.id==='pipeline'?'events/s':s.id==='chat'?'messages/s':s.id==='scheduler'?'jobs/s':'req/s',quantity:s.id==='video'?'片段':s.id==='observability'?'樣本':s.id==='pipeline'?'事件':s.id==='chat'?'訊息':s.id==='scheduler'?'工作':'請求',lagFactor:.5,lagTarget:required.includes('worker')?'worker':required.includes('search')?'search':undefined,writes,tenant:true,lesson:s.lesson,profile,
 basis:(s.id==='video'?'使用參考設計的 2 秒 segment：10,000 位觀眾每 2 秒請求一次，平常 5,000 segments/s；尖峰為 25,000。':s.id==='observability'?'使用參考設計的 5 組標籤與 15 秒取樣：1,000 × 200 × 5 / 15 = 66,666.67 samples/s，尖峰主機數翻倍。':'此圖以每秒 '+rps+' 個完整業務操作為平常流量、'+(rps*peak)+' 為尖峰。')+'每個節點組的單副本容量先套用尖峰操作率，三份跨三區部署；延遲事件會讓該服務的吞吐量砍半，實作時請換成你實測到的瓶頸值。上方的參數模型另外負責驗算本題的連線數、扇出、頻寬、成本或資料時效。'};
}
architectureSpecs.search.syncDependencies=['database'];
architectureSpecs.search.basis+=' 回應前會同步核對最新的 ACL，因此權威資料庫支線也會直接限制整體吞吐量與延遲。';
return {scenarios,architectureSpecs};
});
