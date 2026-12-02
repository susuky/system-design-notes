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
const budget=(cost,limit)=>c('budget','每月預算',cost<=limit,'$'+fmt(cost),'≤ $'+fmt(limit),'比較故障後所需容量與單位成本，刪去不帶來有效吞吐的資源。','ch02-maintainability-security-cost');
const cap=(load,capacity,lesson='ch11-scale-consumption')=>c('capacity','吞吐餘裕',load<=capacity*.8,fmt(load)+' / '+fmt(capacity),'利用率 ≤ 80%','從尖峰工作量反推存活資源，保留 20% 餘裕。',lesson);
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
 brief:'平常 10 萬人在線、每秒 4,000 則訊息；尖峰 20 萬人、12,000 則／秒。同一聊天室依序顯示，斷線後從已讀游標補收，失去一個 AZ 仍可聊天。',
 assumptions:'Gateway 每台承載 25,000 條連線；訊息服務每台 5,000 則／秒。三個 AZ 平均分配，故障失去最多一區。Gateway 每月 $45、訊息節點 $80，持久儲存與游標 $120；預算 $1,500。',
 fields:[n('gateways','Gateway 數',4,1,40),n('nodes','訊息節點',2,1,24),o('sequence','聊天室排序',0,[[0,'依客戶端時鐘排序'],[1,'同一聊天室分區與服務端序號']]),o('ack','送達 ACK',0,[[0,'進入記憶體就回覆'],[1,'持久提交後回覆']]),o('resume','重新連線',0,[[0,'只接收新訊息'],[1,'游標補收並依 message_id 去重']])],
 reference:{gateways:14,nodes:6,sequence:1,ack:1,resume:1},
 architecture:v=>['WebSocket × '+v.gateways,'房間路由','訊息節點 × '+v.nodes,v.ack?'持久日誌／ACK':'記憶體 ACK',v.resume?'游標補收':'即時推播'],
 notes:['寫出 message_id、room_id、sequence 與 resume_cursor 的 API 契約。','讓兩台裝置的時鐘相差 5 分鐘，再重送相同訊息，預期畫面順序為何？','熱門聊天室獨占一個分區時，如何維持順序並擴充讀取廣播？'],sources:sources.kafka,
 run(v,s){const connections=rate(s,100000,200000),load=rate(s,4000,12000),g=alive(v.gateways,s),capacity=alive(v.nodes,s)*5000,cost=v.gateways*45+v.nodes*80+120;
 return{metrics:[m('在線連線',connections,'條'),m('可承載連線',g*25000,'條'),m('訊息速率',load,'則/s'),m('訊息處理容量',capacity,'則/s'),m('每月成本',cost,'USD')],checks:[c('connections','連線容量',connections<=g*25000,connections+' 條',g*25000+' 條','為重新連線風暴保留跨 AZ Gateway。','c08-large-push'),cap(load,capacity),binary('sequence','房間內順序',v.sequence,'在同一房間的有序分區產生序號；跨房間各自前進。','c04-acknowledgment'),binary('ack','接受後可恢復',v.ack,'持久提交成功後回 ACK，斷線時以相同訊息 ID 重送。','ch09-delivery-guarantees'),binary('resume','補收與去重',v.resume,'伺服器依游標補送，客戶端依訊息 ID 合併。','ch09-consumer-offsets'),budget(cost,1500)],formula:'存活節點 = 節點數 − ceil(節點數 / 3)；連線與訊息吞吐分別驗算。'};}
},
{
 id:'feed',title:'名人發文時，動態牆維持即時',category:'內容產品',chapter:'chapter-08',lesson:'c04-messaging-patterns',skill:'讀寫放大',minutes:30,
 brief:'平常每秒 200 篇普通貼文、3,000 次讀取；尖峰 600 篇、10,000 次讀取。普通作者平均 200 位追蹤者；尖峰另有一位百萬追蹤者作者每秒發一篇。動態牆 200 ms 內回應。',
 assumptions:'Fanout worker 每秒寫入 50,000 份收件匣；讀取節點每秒 1,000 requests。混合模式只 fanout 普通作者，讀取時合併名人貼文增加 30 ms。模型延遲為 20 + 合併時間 + 20 / (1 − 讀取利用率)。Worker 每月 $70、讀取節點 $35、儲存 $200；預算 $1,600。',
 fields:[n('workers','Fanout workers',2,1,40),n('readers','讀取節點',5,1,60),o('fanout','動態牆策略',0,[[0,'全部寫入每位追蹤者收件匣'],[1,'普通作者預寫，名人讀取時合併']]),o('cursor','分頁游標',0,[[0,'以可變 offset 分頁'],[1,'穩定時間與貼文 ID 游標']]),n('ttl','刪除傳播期限（秒）',120,1,300)],
 reference:{workers:6,readers:21,fanout:1,cursor:1,ttl:10},
 architecture:v=>['發文日誌',v.fanout?'普通／名人分流':'全量 Fanout','Workers × '+v.workers,'收件匣與作者時間軸','讀取合併 × '+v.readers],
 notes:['從名人貼文推導寫入放大，說明混合策略的切換門檻。','使用者滑到第二頁時有新貼文插入，游標如何避免重複與跳過？','刪文事件遇到落後副本時，回應層如何阻止舊內容曝光？'],sources:sources.kafka,
 run(v,s){const posts=rate(s,200,600),reads=rate(s,3000,10000),writes=posts*200+(s==='normal'||v.fanout?0:1000000),wc=alive(v.workers,s)*50000,rc=alive(v.readers,s)*1000,u=reads/rc,latency=u<1?20+(v.fanout?30:0)+20/(1-u):Infinity,cost=v.workers*70+v.readers*35+200;
 return{metrics:[m('收件匣寫入',writes,'份/s'),m('存活寫入容量',wc,'份/s'),m('讀取利用率',u*100,'%'),m('回應估計',latency,'ms'),m('每月成本',cost,'USD')],checks:[cap(writes,wc),c('latency','動態牆回應',latency<=200,fmt(latency)+' ms','≤ 200 ms','分開擴充寫入 Fanout 與讀取；名人以讀取合併消除爆量預寫。','c04-messaging-patterns'),binary('cursor','分頁穩定',v.cursor,'游標包含不可變排序欄位與唯一 ID，明定同分排序。','c07-index'),c('deletion','刪除生效',v.ttl<=10,v.ttl+' 秒','≤ 10 秒','撤銷事件更新收件匣，讀取端再檢查目前可見狀態。','c05-metadata-cache'),budget(cost,1600)],formula:'寫入 = 普通貼文率 × 200 + 全量 fanout 時的名人追蹤數；讀取與寫入有獨立容量。'};}
},
{
 id:'collab',title:'離線共同編輯後，內容仍能合併',category:'即時產品',chapter:'chapter-09',lesson:'c09-vector-clocks',skill:'並行更新與衝突',minutes:35,
 brief:'平常每秒 2,000 次編輯，尖峰 6,000 次；使用者可離線兩分鐘後重新連線。修改在 150 ms 內廣播，服務重啟後兩秒內恢復文件狀態。',
 assumptions:'每節點每秒 1,500 次編輯；三個 AZ。批次等待加上 15 / (1 − 利用率) ms 為廣播模型。每筆操作 replay 0.03 ms；固定載入快照 200 ms。每節點每月 $80，快照費用為 $600,000 / 快照間隔操作數；每月預算 $1,400。',
 fields:[n('nodes','協作節點',4,1,40),n('batch','批次等待（ms）',120,10,200,10),n('snapshot','快照間隔（操作數）',100000,1000,200000,1000),o('merge','並行修改',0,[[0,'整份文件最後寫入覆蓋'],[1,'具版本轉換的 OT'],[2,'具穩定操作 ID 的 CRDT']]),o('persist','操作保存',0,[[0,'只存在連線記憶體'],[1,'持久操作日誌與續傳游標']])],
 reference:{nodes:12,batch:40,snapshot:10000,merge:2,persist:1},
 architecture:v=>['本機編輯／離線佇列',v.merge===2?'CRDT 合併':v.merge===1?'OT 轉換':'整份覆寫','協作節點 × '+v.nodes,'操作日誌','快照每 '+v.snapshot+' 次'],
 notes:['舉出兩人同時插入同一位置的結果，列明因果順序與穩定識別。','選 OT 時說明伺服器版本、離線變更的轉換流程；選 CRDT 時說明刪除資訊與壓縮時機。','快照與後續操作必須從哪個版本銜接，才不會遺漏或重套？'],sources:sources.yjs,
 run(v,s){const load=rate(s,2000,6000),capacity=alive(v.nodes,s)*1500,u=load/capacity,latency=u<1?v.batch+15/(1-u):Infinity,recovery=200+v.snapshot*.03,cost=v.nodes*80+600000/v.snapshot;
 return{metrics:[m('編輯流量',load,'ops/s'),m('存活容量',capacity,'ops/s'),m('廣播估計',latency,'ms'),m('文件恢復',recovery,'ms'),m('每月成本',cost,'USD')],checks:[cap(load,capacity),c('latency','編輯廣播',latency<=150,fmt(latency)+' ms','≤ 150 ms','縮短批次等待並保留計算餘裕。','ch10-batching'),c('recovery','兩秒內恢復',recovery<=2000,fmt(recovery)+' ms','≤ 2,000 ms','縮短快照間隔，並保留快照之後的操作日誌。','c07-log'),c('merge','並行編輯可合併',v.merge===1||v.merge===2,v.merge===0?'整份覆寫':v.merge===1?'OT':'CRDT','OT 或 CRDT','明定並行操作的合併規則，離線更新需要保留因果資訊。','c09-vector-clocks'),binary('persist','重啟後操作可恢復',v.persist,'寫入持久操作日誌再確認接收，使用游標續傳。','ch09-consumer-offsets'),budget(cost,1400)],formula:'廣播延遲 = batch + 15 / (1 − utilization)；恢復 = 200 + 快照間隔 × 0.03 ms。'};}
},
{
 id:'search',title:'商品上架後三十秒內可搜尋',category:'內容產品',chapter:'chapter-07',lesson:'c07-index',skill:'索引與資料新鮮度',minutes:30,
 brief:'6,000 萬份商品文件；平常 200 queries/s，尖峰 1,200。回應 150 ms 內、商品更新 30 秒內可搜尋；刪除或權限撤銷立即由回應層攔截。',
 assumptions:'每個 shard copy 可服務 1,000 queries/s；查詢 fanout 到所有 shards。單份執行時間 = 12 + 每 shard 文件數 × 0.000002 ms。故障每 shard 停止一份 copy，索引管線額外落後 20 秒。每 shard copy 每月 $80，預算 $1,800。',
 fields:[n('shards','Primary shards',2,1,24),n('copies','每 shard copies',2,1,5),n('refresh','Refresh 間隔（秒）',30,1,60),o('acl','回應前權限檢查',0,[[0,'信任舊索引權限'],[1,'核對目前權限與撤銷表']]),o('version','索引更新順序',0,[[0,'依抵達順序覆寫'],[1,'拒絕較舊來源版本']])],
 reference:{shards:6,copies:3,refresh:5,acl:1,version:1},
 architecture:v=>['查詢／權限','Scatter 到 '+v.shards+' shards','每 shard '+v.copies+' copies','結果合併','目前可見性過濾'],
 notes:['設計 source_version 與 tombstone，重送舊更新時哪些文件應被保留？','增加 shards 如何同時影響掃描量、fanout 成本與索引維護？','寫入 ACK、durability 與可搜尋時間各由哪個事件決定？'],sources:sources.search,
 run(v,s){const q=rate(s,200,1200),copies=v.copies-(s==='failure'?1:0),capacity=copies*1000,u=q/capacity,latency=u<1?(12+60000000/v.shards*.000002)/(1-u):Infinity,lag=v.refresh+(s==='failure'?20:0),cost=v.shards*v.copies*80;
 return{metrics:[m('每 shard 查詢',q,'queries/s'),m('每 shard 存活容量',capacity,'queries/s'),m('回應估計',latency,'ms'),m('可搜尋延遲',lag,'秒'),m('每月成本',cost,'USD')],checks:[cap(q,capacity),c('latency','搜尋回應',latency<=150,fmt(latency)+' ms','≤ 150 ms','比較增加 shards 減少掃描與增加 copies 分擔查詢的成本。','c07-index'),c('freshness','索引新鮮度',lag<=30,lag+' 秒','≤ 30 秒','將 CDC 落後與 refresh 等待一起放進時效預算。','c09-saga-outbox-cdc'),binary('acl','撤銷即時生效',v.acl,'回應前查目前 ACL／撤銷表，再組合允許的結果。','c16-rbac-abac'),binary('version','舊事件不覆蓋新資料',v.version,'比較來源版本後寫入；刪除也使用相同版本序列。','c04-schema-evolution'),budget(cost,1800)],formula:'每次查詢會抵達每個 shard；單 shard 利用率以存活 copies 計算，增加 shards 不會減少每 shard QPS。'};}
},
{
 id:'pipeline',title:'資料管線重啟後不重複計入營收',category:'資料平台',chapter:'chapter-09',lesson:'ch09-consumer-offsets',skill:'串流處理語意',minutes:35,
 brief:'平常 10,000 events/s，尖峰 30,000，故障階段有 60 秒停頓。事件最多晚到 120 秒；恢復後兩分鐘內追平，營收總額不能因重播增加。',
 assumptions:'每 worker 每秒處理 8,000 事件；故障失去三分之一 worker。平時新流量維持 10,000/s；追平時間 = 停頓累積量 / (存活吞吐 − 平時流量)。每 worker 每月 $80，日誌保留每分鐘 $10；每月預算 $1,300。',
 fields:[n('workers','Workers',3,1,32),n('retention','日誌保留（分鐘）',2,1,120),n('lateness','允許晚到（秒）',30,0,600,10),n('batch','輸出批次（秒）',30,1,60),o('atomic','結果與消費進度',0,[[0,'先提交 offset，稍後更新總額'],[1,'同一交易提交結果與 offset，外部寫入依事件 ID 去重']])],
 reference:{workers:9,retention:30,lateness:120,batch:5,atomic:1},
 architecture:v=>['事件／事件時間','持久日誌 '+v.retention+' 分鐘','Workers × '+v.workers,'Watermark '+v.lateness+' 秒','交易式結果與 offset'],
 notes:['列出結果提交成功但 ACK 遺失時的復原步驟。','晚到 119 秒與 121 秒的事件分別走哪條路，如何修正已發布結果？','把輸出改成無交易能力的外部 API 時，哪個穩定識別負責去重？'],sources:sources.kafka,
 run(v,s){const load=rate(s,10000,30000),capacity=alive(v.workers,s)*8000,backlog=s==='failure'?load*60:Math.max(0,load-capacity)*60,drain=backlog===0?0:capacity>10000?backlog/(capacity-10000):Infinity,freshness=v.lateness+v.batch+drain,cost=v.workers*80+v.retention*10;
 return{metrics:[m('輸入流量',load,'events/s'),m('存活吞吐',capacity,'events/s'),m('恢復積壓',backlog,'events'),m('追平時間',drain,'秒'),m('結果延遲上界',freshness,'秒'),m('每月成本',cost,'USD')],checks:[cap(load,capacity),c('recovery','兩分鐘內追平',drain<=120,fmt(drain)+' 秒','≤ 120 秒','用淨吞吐扣除持續新流量，再估算追平所需時間。','c06-queue'),c('late','晚到資料可納入',v.lateness>=120,v.lateness+' 秒','≥ 120 秒','Watermark 需容納題面晚到範圍；更晚資料走修正流程。','c07-time-series'),c('retention','日誌覆蓋恢復窗口',v.retention*60>=60+drain+v.lateness,v.retention*60+' 秒','≥ '+fmt(60+drain+v.lateness)+' 秒','保存停頓、追平與晚到窗口需要的事件。','ch09-consumer-offsets'),c('freshness','結果時效',freshness<=240,fmt(freshness)+' 秒','≤ 240 秒','平衡晚到窗口、批次等待與恢復吞吐。','ch10-batching'),binary('atomic','重播不重複計入',v.atomic,'結果與 offset 原子提交；跨系統效果用事件識別去重。','ch09-delivery-guarantees'),budget(cost,1300)],formula:'故障積壓 = 尖峰到達率 × 60；追平時間使用容量減去持續新流量。'};}
},
{
 id:'video',title:'直播尖峰時，來源站不被打垮',category:'內容產品',chapter:'chapter-08',lesson:'c08-cdn',skill:'頻寬與快取設計',minutes:30,
 brief:'平常 10,000 人、尖峰 50,000 人看直播，平均串流至少 4 Mbps。端到端延遲不超過 10 秒；失去半數來源站仍能播放。',
 assumptions:'每來源站可提供 4 Gbps，保留 25% 餘裕。直播延遲採 3 個 segment 加故障切換 1 秒。每來源站每月 $150；以平常觀看量整月估流量，每 GB $0.008 是本題報價，預算 $120,000。',
 fields:[n('origins','來源站數',2,2,20,2),n('hit','CDN 命中率（%）',90,0,99),n('bitrate','平均串流（Mbps）',4,1,8),n('segment','Segment 長度（秒）',6,1,10),o('adaptive','播放器',0,[[0,'固定 bitrate 與來源'],[1,'自適應 bitrate 與來源切換']])],
 reference:{origins:4,hit:98,bitrate:4,segment:2,adaptive:1},
 architecture:v=>['編碼輸出 '+v.bitrate+' Mbps','Segment '+v.segment+' 秒','來源 × '+v.origins,'CDN '+v.hit+'%','播放器'],
 notes:['用 bitrate 推導總 egress 與回源頻寬，確認 Mbps、Gbps、GB 的換算。','CDN 命中率突然降到 90% 時，優先啟用哪個降級方案？','Segment 太短對請求數、快取與播放延遲各有何影響？'],sources:sources.video,
 run(v,s){const viewers=rate(s,10000,50000),total=viewers*v.bitrate/1000,origin=total*(1-v.hit/100),capacity=alive(v.origins,s,2)*4,latency=3*v.segment+(s==='failure'?1:0),gb=10000*v.bitrate/8*86400*30/1000,cost=gb*.008+v.origins*150;
 return{metrics:[m('觀眾',viewers,'人'),m('總 egress',total,'Gbps'),m('回源頻寬',origin,'Gbps'),m('來源容量',capacity,'Gbps'),m('直播延遲',latency,'秒'),m('每月成本',cost,'USD')],checks:[c('origin','回源餘裕',origin<=capacity*.75,fmt(origin)+' Gbps','≤ '+fmt(capacity*.75)+' Gbps','以故障存活來源與較低命中率重算回源。','c08-cdn'),c('quality','觀看品質',v.bitrate>=4,v.bitrate+' Mbps','≥ 4 Mbps','維持題面畫質承諾，另用自適應階梯處理個別慢連線。','c08-video-http'),c('latency','直播時效',latency<=10,latency+' 秒','≤ 10 秒','縮短 segment，並量測播放器緩衝與切換等待。','c08-video-http'),binary('player','來源失效可切換',v.adaptive,'播放器根據帶寬切換 rendition，來源逾時時切至可用端點。','ch03-regions-zones-datacenters-racks-servers'),budget(cost,120000)],formula:'總 Gbps = 觀看人數 × Mbps / 1000；回源 = 總頻寬 × (1 − hit)。月流量使用十進位 GB。'};}
},
{
 id:'filesync',title:'大檔續傳與多裝置衝突',category:'即時產品',chapter:'chapter-07',lesson:'c07-mvcc-isolation',skill:'版本與資料同步',minutes:30,
 brief:'平常 200 uploads/s，尖峰 600，平均檔案 20 MiB。某段上傳失敗時只重傳該段；兩台裝置同時編輯要保留衝突版本，完成前不可曝光半份檔案。',
 assumptions:'每上傳節點 2,000 MiB/s；故障失去三分之一節點。分段大小控制單次重傳量，上限 8 MiB；每節點每月 $80，儲存與 metadata $300，預算 $1,500。',
 fields:[n('nodes','上傳節點',4,1,40),n('part','分段大小（MiB）',20,1,32),o('resume','上傳續傳',0,[[0,'失敗後重傳整份'],[1,'依 upload_id 與 part_number 續傳']]),o('version','更新條件',0,[[0,'較晚抵達直接覆寫'],[1,'比對預期版本，衝突另存']]),o('publish','發布新版本',0,[[0,'每收到一段就更新目錄'],[1,'所有分段完成後原子更新 manifest']])],
 reference:{nodes:12,part:8,resume:1,version:1,publish:1},
 architecture:v=>['上傳工作階段','分段 '+v.part+' MiB','上傳節點 × '+v.nodes,'完成版本 manifest','條件式更新目錄'],
 notes:['完成 API 重送時，如何回傳同一版本而不建立第二份？','寫出 base_version 不符時的衝突回應與保留兩份內容流程。','使用者取消上傳後，如何回收未完成的分段？'],sources:sources.upload,
 run(v,s){const load=rate(s,200,600)*20,capacity=alive(v.nodes,s)*2000,retry=v.resume?Math.min(v.part,20):20,cost=v.nodes*80+300;
 return{metrics:[m('上傳流量',load,'MiB/s'),m('存活吞吐',capacity,'MiB/s'),m('單次重傳',retry,'MiB'),m('每月成本',cost,'USD')],checks:[cap(load,capacity),c('retry','重傳量',retry<=8,retry+' MiB','≤ 8 MiB','使用可恢復的分段工作階段，縮小單次失敗的重傳量。','c04-network-protocols'),binary('version','並行修改保留',v.version,'對目錄版本做條件式更新，版本不符時保留衝突內容。','c07-mvcc-isolation'),binary('publish','完整版本才可見',v.publish,'分段完成後再發布 manifest，讀者依已提交版本下載。','ch02-consistency'),budget(cost,1500)],formula:'輸入 MiB/s = uploads/s × 20；續傳模式單次失敗重傳一段，整檔模式重傳 20 MiB。'};}
},
{
 id:'rate-limit',title:'跨節點 API 配額與突發流量',category:'平台服務',chapter:'chapter-12',lesson:'c12-rate-limiting',skill:'過載控制',minutes:25,
 brief:'每租戶穩定 100 req/s，允許額外突發 200 次。平常整體 5,000 req/s、尖峰 20,000；單一租戶惡意送 5,000 req/s 時不得吃光其他租戶容量。',
 assumptions:'每配額節點可做 10,000 次原子判定／秒，三個 AZ。Token bucket 最多放行 rate × 秒數 + burst；四個 gateway 各自放完整配額會變成四倍。每節點每月 $80，其他成本 $100；每月預算 $900。',
 fields:[n('nodes','配額節點',2,1,24),n('rate','每租戶補充速率',100,10,500,10),n('burst','每租戶桶容量',1000,10,2000,10),o('scope','配額範圍',0,[[0,'每個 Gateway 各自完整配額'],[1,'共享原子計數或不重疊額度租約']]),o('failure','配額服務故障',0,[[0,'全量放行'],[1,'使用有界租約，耗盡後回 429']])],
 reference:{nodes:6,rate:100,burst:200,scope:1,failure:1},
 architecture:v=>['租戶 API Key','Gateway','原子配額 × '+v.nodes,'每秒 '+v.rate+'／突發 '+v.burst,'允許或 429'],
 notes:['畫出兩個 Gateway 同時消耗最後一枚 token 的執行順序。','選額度租約時，推導所有節點尚未使用額度之和的上限。','區分使用者配額、全服務入場上限與依賴逾時。'],sources:sources.redis,
 run(v,s){const load=rate(s,5000,20000),capacity=alive(v.nodes,s)*10000,factor=v.scope?1:4,maxSecond=(v.rate+v.burst)*factor,cost=v.nodes*80+100;
 return{metrics:[m('全域判定流量',load,'checks/s'),m('存活判定容量',capacity,'checks/s'),m('單租戶首秒上限',maxSecond,'requests'),m('穩定租戶額度',v.rate*factor,'req/s'),m('每月成本',cost,'USD')],checks:[cap(load,capacity),c('rate','穩定配額',v.rate*factor===100,v.rate*factor+' req/s','= 100 req/s','配額跨 Gateway 共用，且保留產品承諾的穩定速率。','c12-rate-limiting'),c('burst','突發額度',v.burst===200&&maxSecond===300,maxSecond+' 次／首秒','= 300 次','桶初始可用 200 次，加上首秒補充 100 次。','c12-rate-limiting'),binary('atomic','並行判定原子化',v.scope,'讀取、扣額度與更新到期必須原子完成，或使用不重疊額度。','c05-deduplication-cache'),binary('failure','故障時有界放行',v.failure,'用租約剩餘額度控制故障時放行量，超額回 429 與 Retry-After。','c12-load-shedding'),budget(cost,900)],formula:'單租戶首秒上限 = (rate + burst) × 獨立完整額度數。穩定速率與突發額度分別驗收。'};}
},
{
 id:'ticketing',title:'開賣瞬間，最後一張票只賣一次',category:'交易系統',chapter:'chapter-07',lesson:'c07-mvcc-isolation',skill:'交易與競爭條件',minutes:35,
 brief:'平常 100、尖峰 2,000 次保留座位／秒。10,000 張票要在五分鐘內處理完尖峰佇列；每座位只能有一個有效擁有者，付款最晚四分鐘完成。',
 assumptions:'每交易 shard 800 reservations/s；故障時每組三副本剩兩份、吞吐降為 70%。尖峰持續 60 秒；平時新流量 100/s。每 shard 三副本每月 $240，入口 $200；預算 $1,800。',
 fields:[n('shards','交易 shards',1,1,12),n('hold','座位保留（秒）',120,30,600,30),o('transaction','座位更新',0,[[0,'先讀剩餘，再無條件寫入'],[1,'條件式交易：空位或未過期擁有者']]),o('fence','逾時付款回來時',0,[[0,'仍把座位交給舊付款者'],[1,'核對 reservation_id 與版本，過期退款']]),o('admission','排隊入口',0,[[0,'直接壓向資料庫'],[1,'有界持久等待室與重試游標']])],
 reference:{shards:5,hold:300,transaction:1,fence:1,admission:1},
 architecture:v=>['等待室','座位路由','交易 shard × '+v.shards,'保留 '+v.hold+' 秒','付款核對版本'],
 notes:['讓兩個交易同時讀到最後一張票，指出哪一步保證只有一個成功。','保留期限過後座位已轉售，舊付款成功通知如何補償？','單一熱門座位的鎖競爭與全系統 shards 數有何關係？'],sources:sources.postgres,
 run(v,s){const load=rate(s,100,2000),capacity=v.shards*800*(s==='failure'?.7:1),backlog=Math.max(0,load-capacity)*60,drain=backlog===0?0:capacity>100?backlog/(capacity-100):Infinity,cost=v.shards*240+200;
 return{metrics:[m('保留流量',load,'req/s'),m('交易吞吐',capacity,'req/s'),m('尖峰積壓',backlog,'筆'),m('追平時間',drain,'秒'),m('每月成本',cost,'USD')],checks:[cap(load,capacity),c('drain','五分鐘內追平',drain<=300,fmt(drain)+' 秒','≤ 300 秒','等待室限制入場，吞吐增加後以淨處理率消化積壓。','c06-queue'),c('hold','付款保留期限',v.hold>=240&&v.hold<=300,v.hold+' 秒','240–300 秒','涵蓋四分鐘付款，同時在五分鐘內釋回未付款座位。','ch09-timeouts'),binary('transaction','座位不重賣',v.transaction,'在交易內檢查並修改座位狀態，失敗者收到已售出。','c07-mvcc-isolation'),binary('fence','舊付款不搶新座位',v.fence,'付款完成事件比對目前保留 ID 與版本，過期者進補償。','c09-saga-outbox-cdc'),binary('admission','入口可控',v.admission,'等待室保存位置，滿載回應可恢復的等待或拒絕。','c12-system-overload'),budget(cost,1800)],formula:'尖峰積壓 = max(0, 到達率 − 吞吐) × 60；追平需扣除每秒 100 筆新請求。'};}
},
{
 id:'payments',title:'轉帳逾時後，帳本仍然對得起來',category:'交易系統',chapter:'chapter-09',lesson:'c09-saga-outbox-cdc',skill:'帳本與冪等',minutes:35,
 brief:'平常每秒 100、尖峰 400 筆轉帳；任意一次回應可能逾時並重送。每筆轉帳借貸總和為零、同一操作只入帳一次；跨服務事件在十秒內送出。',
 assumptions:'每帳本 shard 每秒 200 transactions；故障時有效吞吐降為 75%。每 transaction 寫兩筆 entries 與 outbox。每 shard 每月 $180，事件服務 $150；預算 $1,400。',
 fields:[n('shards','帳本 shards',2,1,16),o('atomic','帳本交易',0,[[0,'先扣款，再另外加款'],[1,'借貸 entries 與操作結果同一交易']]),o('key','重送識別',0,[[0,'每次 HTTP 重試產生新 ID'],[1,'沿用業務操作 ID 並比對輸入']]),o('outbox','通知發布',0,[[0,'DB commit 後直接發網路請求'],[1,'同一交易寫 outbox，發布後依事件 ID 去重']]),n('poll','Outbox 掃描（秒）',30,1,60)],
 reference:{shards:4,atomic:1,key:1,outbox:1,poll:2},
 architecture:v=>['操作 ID','帳本 shard × '+v.shards,'借貸 entries／結果／outbox','發布事件','對帳與查詢狀態'],
 notes:['客戶端逾時後如何查詢同一操作結果？寫出 pending、completed、failed 的轉移。','同 ID 配上不同金額應回什麼結果？','DB 已提交、發布器尚未送出就停止時，哪些資料足以恢復？'],sources:sources.stripe,
 run(v,s){const load=rate(s,100,400),capacity=v.shards*200*(s==='failure'?.75:1),eventLag=v.poll+(s==='failure'?5:0),cost=v.shards*180+150;
 return{metrics:[m('轉帳流量',load,'transactions/s'),m('有效吞吐',capacity,'transactions/s'),m('帳本 entries',load*2,'entries/s'),m('事件延遲',eventLag,'秒'),m('每月成本',cost,'USD')],checks:[cap(load,capacity),binary('ledger','借貸原子提交',v.atomic,'在同一交易寫入成對 entries，拒絕不平衡帳本狀態。','c07-mvcc-isolation'),binary('idempotency','重送沿用操作 ID',v.key,'持久保存操作 ID 與結果，同 ID 異參數回衝突。','c05-deduplication-cache'),binary('outbox','提交與發布可恢復',v.outbox,'將 outbox 與帳本同交易提交，消費者按事件 ID 去重。','c09-saga-outbox-cdc'),c('event-lag','事件時效',eventLag<=10,eventLag+' 秒','≤ 10 秒','縮短掃描間隔，將故障恢復時間納入發布期限。','ch09-delivery-guarantees'),budget(cost,1400)],formula:'帳本吞吐以 transactions/s 計；每筆交易產生兩個 entries。事件延遲 = 掃描間隔 + 故障恢復等待。'};}
},
{
 id:'webhooks',title:'外部端點變慢，Webhook 仍可追平',category:'平台服務',chapter:'chapter-13',lesson:'c13-bulkhead',skill:'重試與隔離',minutes:30,
 brief:'平常 50 events/s、尖峰 150。10% 端點故障時回應需等 timeout，其他端點平均 0.2 秒；首次呼叫加最多兩次重試，恢復後兩分鐘內追平。',
 assumptions:'每 worker 同時有 10 個請求。故障階段失去三分之一 worker，10% 端點每事件共呼叫 3 次。平均服務秒數為 0.9 × 0.2 + 0.1 × 3 × timeout。每 worker 每月 $50，持久日誌 $100；每月預算 $1,000。',
 fields:[n('workers','Workers',3,1,30),n('timeout','每次逾時（秒）',10,1,20),o('isolate','慢端點隔離',0,[[0,'所有端點共用無界等待'],[1,'每端點上限與獨立排程']]),o('dedup','接收端效果',0,[[0,'收到就再次執行'],[1,'event_id 與效果原子去重']]),n('retention','事件保留（分鐘）',1,1,180),o('jitter','重試時機',0,[[0,'全部立即同步重試'],[1,'指數退避、jitter 與最大重試數']])],
 reference:{workers:12,timeout:1,isolate:1,dedup:1,retention:30,jitter:1},
 architecture:v=>['持久事件日誌','按端點排程','Workers × '+v.workers,'Timeout '+v.timeout+' 秒','確認／重送／失敗佇列'],
 notes:['每個端點已接受、已送出與已確認分別在哪個狀態保存？','端點回 2xx 之後回應遺失，如何避免第二次副作用？','重試耗盡後如何讓人重送指定事件，又不改變 event_id？'],sources:sources.webhook,
 run(v,s){const load=rate(s,50,150),service=s==='failure'?.18+.3*v.timeout:.2,capacity=alive(v.workers,s)*10/service,backlog=Math.max(0,load-capacity)*60,drain=backlog===0?0:capacity>50?backlog/(capacity-50):Infinity,cost=v.workers*50+100;
 return{metrics:[m('事件流量',load,'events/s'),m('每事件佔用',service,'slot-seconds'),m('有效吞吐',capacity,'events/s'),m('追平時間',drain,'秒'),m('每月成本',cost,'USD')],checks:[c('drain','兩分鐘內追平',drain<=120,fmt(drain)+' 秒','≤ 120 秒','以包含重試的 slot-seconds 計算有效吞吐；縮短故障 timeout。','ch09-timeouts'),binary('isolation','慢端點不拖垮其他端點',v.isolate,'每端點限制佔用槽位與排程份額。','c13-bulkhead'),binary('dedup','重送效果去重',v.dedup,'依穩定 event_id 原子提交效果與去重結果。','ch09-delivery-guarantees'),binary('retry','重試負載有界',v.jitter,'設定退避、jitter、期限與最多兩次重試。','ch09-how-retry'),c('retention','事件保留',v.retention*60>=180+drain,v.retention*60+' 秒','≥ '+fmt(180+drain)+' 秒','保存重試窗口及追平期間的事件。','c06-full-empty'),budget(cost,1000)],formula:'吞吐 = 存活 workers × 10 / 平均 slot-seconds；故障端點三次呼叫均消耗 timeout。'};}
},
{
 id:'observability',title:'監控資料不被高基數標籤吃光',category:'資料平台',chapter:'chapter-16',lesson:'c16-monitoring-system',skill:'可觀測性容量',minutes:30,
 brief:'1,000 台主機，每台 200 條基礎時序，尖峰主機數翻倍。新異常要在 60 秒內告警，原始資料至少保留 7 天；禁止把每個 request_id 當 metric label。',
 assumptions:'每時序記憶體 3 KiB，磁碟每 sample 2 bytes；每儲存節點 8 GiB RAM、500 GB 磁碟。故障失去三分之一節點；每節點每月 $100。告警評估最長額外 15 秒；每月預算 $1,200。',
 fields:[n('nodes','儲存節點',2,1,48),n('labels','每基礎時序標籤組合',100,1,1000),n('scrape','採樣間隔（秒）',60,5,120,5),n('days','原始資料保留（天）',7,1,30),o('alerts','告警來源',0,[[0,'只看平均 CPU'],[1,'錯誤率、延遲與可用性 SLO']])],
 reference:{nodes:6,labels:5,scrape:15,days:7,alerts:1},
 architecture:v=>['服務 metrics','標籤組合 × '+v.labels,'每 '+v.scrape+' 秒採樣','儲存 × '+v.nodes,'SLO 告警／追蹤連結'],
 notes:['分別用 user_id 與 endpoint_template 當標籤，推算時序數的差異。','低流量服務錯誤率如何避免單一失敗造成反覆叫醒？','告警如何直接連到服務、近期部署與對應 trace？'],sources:sources.metrics,
 run(v,s){const hosts=rate(s,1000,2000),series=hosts*200*v.labels,ram=series*3/1024/1024,disk=series*(86400/v.scrape)*v.days*2/1e9,active=alive(v.nodes,s),detect=v.scrape+15,cost=v.nodes*100;
 return{metrics:[m('時序數',series,'條'),m('所需 RAM',ram,'GiB'),m('原始資料',disk,'GB'),m('告警最長等待',detect,'秒'),m('每月成本',cost,'USD')],checks:[c('ram','記憶體餘裕',ram<=active*8*.8,fmt(ram)+' GiB','≤ '+fmt(active*8*.8)+' GiB','刪除無界標籤，將 request_id 放 trace 或 log。','c16-monitoring-system'),c('disk','保留期間容量',disk<=active*500*.8,fmt(disk)+' GB','≤ '+fmt(active*500*.8)+' GB','依 sample 數與保留天數估磁碟，必要時增加節點或分層。','c07-time-series'),c('detect','異常發現期限',detect<=60,detect+' 秒','≤ 60 秒','採樣與告警評估間隔相加後仍需落在期限內。','c16-monitoring-system'),c('retention','調查資料完整',v.days>=7,v.days+' 天','≥ 7 天','保留至少一週原始 samples，讓事件前後可比較。','c16-monitoring-system'),binary('slo','告警反映產品影響',v.alerts,'用錯誤率、延遲分位數與可用性對照使用者承諾。','ch02-performance'),budget(cost,1200)],formula:'時序 = 主機 × 200 × 標籤組合；磁碟 = 時序 × 每天 samples × 天數 × 2 bytes。'};}
},
{
 id:'scheduler',title:'排程器故障後，每個工作有明確結果',category:'平台服務',chapter:'chapter-06',lesson:'c06-thread-pool',skill:'排程與租約',minutes:30,
 brief:'平常每秒 5 個工作，整點尖峰每秒 50 個，持續一分鐘。每工作執行 10 秒，五分鐘內清空尖峰積壓；worker 停止後 60 秒內可接手，舊 worker 回來不得再提交。',
 assumptions:'每 worker 同時執行 10 個工作；三個 AZ。每 worker 每月 $35，排程日誌 $100；預算 $1,800。租約每 10 秒更新一次。',
 fields:[n('workers','Workers',10,1,80),n('lease','租約（秒）',120,10,180,10),o('fencing','提交權限',0,[[0,'持有舊鎖也可提交'],[1,'每次提交核對單調遞增租約 token']]),o('idempotent','重試效果',0,[[0,'每次執行都新增一筆'],[1,'工作 ID 與效果原子提交']]),o('misfire','錯過執行時間',0,[[0,'直接略過'],[1,'保存到期工作，依截止時間補跑']])],
 reference:{workers:45,lease:30,fencing:1,idempotent:1,misfire:1},
 architecture:v=>['到期工作表','租約 '+v.lease+' 秒','Workers × '+v.workers,'Fence token','工作結果與重試'],
 notes:['讓 worker 暫停超過租約後恢復，哪一個儲存層會拒絕舊 token？','區分 at-least-once 執行與一次副作用，寫出提交交易。','日光節約時間或服務停機錯過排程時，補跑與略過規則如何指定？'],sources:sources.cron,
 run(v,s){const load=rate(s,5,50),capacity=alive(v.workers,s),backlog=Math.max(0,load-capacity)*60,drain=backlog===0?0:capacity>5?backlog/(capacity-5):Infinity,cost=v.workers*35+100;
 return{metrics:[m('到期工作',load,'jobs/s'),m('有效吞吐',capacity,'jobs/s'),m('尖峰積壓',backlog,'jobs'),m('追平時間',drain,'秒'),m('接手等待',v.lease,'秒'),m('每月成本',cost,'USD')],checks:[c('drain','五分鐘內追平',drain<=300,fmt(drain)+' 秒','≤ 300 秒','並行槽位除以工作秒數得到吞吐，再扣除新工作量。','c06-thread-pool'),c('lease','租約可更新與接手',v.lease>=20&&v.lease<=60,v.lease+' 秒','20–60 秒','保留至少兩次更新間隔，並在接手期限前到期。','ch09-timeouts'),binary('fencing','舊 worker 不能提交',v.fencing,'由寫入端驗證最新 fencing token，拒絕已過期擁有者。','c09-consensus-quorum'),binary('idempotent','重跑效果去重',v.idempotent,'以穩定工作 ID 原子保存結果與副作用。','ch09-delivery-guarantees'),binary('misfire','到期工作可恢復',v.misfire,'保存排程游標、到期時間與補跑期限。','c07-log'),budget(cost,1800)],formula:'每 worker 吞吐 = 10 slots / 10 秒 = 1 job/s；追平以存活吞吐減去每秒 5 個新工作。'};}
},
{
 id:'geo',title:'附近搜尋跨格線仍找得到最近的人',category:'即時產品',chapter:'chapter-11',lesson:'ch11-partitioning-strategies',skill:'地理分區與熱點',minutes:30,
 brief:'平常 500、尖峰 2,000 次附近搜尋／秒；位置最多舊 10 秒，最遠移動速度 30 m/s，定位誤差上限 300 m。搜尋點靠近格線時也要涵蓋半徑內的人。',
 assumptions:'一般查詢每 shard 每秒 1,000 次；尖峰有 40% 查詢集中同一熱區。故障每 shard 停止一份讀取 copy；每 shard copy 每月 $80，預算 $1,300。網格預篩後，精確距離運算再排除圈外候選。',
 fields:[n('shards','地理 shards',4,1,24),n('copies','每 shard 讀取 copies',1,1,6),n('update','位置更新（秒）',30,1,60),o('neighbors','搜尋範圍',0,[[0,'只查目前格子'],[1,'查所有與半徑相交格子，再精確算距離']]),o('hotspot','熱區讀取',0,[[0,'全部集中單一 shard'],[1,'以查詢副本分攤熱區並保留一致版本']])],
 reference:{shards:4,copies:3,update:5,neighbors:1,hotspot:1},
 architecture:v=>['位置更新','地理網格 × '+v.shards,'相交格子查詢','精確距離與版本','最近候選'],
 notes:['用兩個分在格線兩側、相距 1 公尺的人檢查搜尋漏失。','熱點資料的讀取副本與寫入分區如何分開擴充？','採用經緯度時，哪些距離函式與單位可避免把 degree 當公尺？'],sources:sources.geo,
 run(v,s){const load=rate(s,500,2000),copies=v.copies-(s==='failure'?1:0),hot=load*.4,hotCapacity=(v.hotspot?copies:Math.min(copies,1))*1000,totalCapacity=v.shards*copies*1000,drift=v.update*30,cost=v.shards*v.copies*80;
 return{metrics:[m('總查詢',load,'queries/s'),m('熱區查詢',hot,'queries/s'),m('熱區讀取容量',hotCapacity,'queries/s'),m('位置最長位移',drift,'m'),m('每月成本',cost,'USD')],checks:[cap(load,totalCapacity),c('hotspot','熱區容量',hot<=hotCapacity*.8,fmt(hot)+' queries/s','≤ '+fmt(hotCapacity*.8)+' queries/s','讓熱區查詢分攤到存活讀取 copies，觀察每個 shard 的利用率。','ch11-real-world-partitioning'),c('freshness','位置時效',v.update<=10&&drift<=300,v.update+' 秒／'+drift+' m','≤ 10 秒／300 m','依最大移動速度反推更新頻率，讀取時淘汰過期位置。','c07-time-series'),binary('coverage','跨格線候選完整',v.neighbors,'查詢所有相交格子，再用正確單位計算精確距離。','ch11-partitioning-strategies'),budget(cost,1300)],formula:'熱區流量 = 總查詢 × 40%；位置誤差上界 = 更新秒數 × 30 m/s。'};}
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
 basis:(s.id==='video'?'使用參考設計的 2 秒 segment：10,000 位觀眾每 2 秒請求一次，平常 5,000 segments/s；尖峰為 25,000。':s.id==='observability'?'使用參考設計的 5 組標籤與 15 秒採樣：1,000 × 200 × 5 / 15 = 66,666.67 samples/s，尖峰主機數翻倍。':'此圖以 '+rps+' 個完整業務操作／秒為平常流量、'+(rps*peak)+' 為尖峰。')+'每個節點組的單副本容量先設為尖峰操作率，三份跨三區部署；延遲事件將該服務吞吐降為一半；請用實測瓶頸替換。上方參數模型另外計算本題的連線、扇出、頻寬、成本或資料時效。'};
}
architectureSpecs.search.syncDependencies=['database'];
architectureSpecs.search.basis+=' 回應前同步核對目前 ACL，權威資料庫支線也限制吞吐與延遲。';
return {scenarios,architectureSpecs};
});
