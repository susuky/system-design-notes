(function(root,factory){const data=factory();if(typeof module==='object'&&module.exports)module.exports=data;else root.CoursePractice=data;})(typeof globalThis!=='undefined'?globalThis:this,function(){'use strict';return {
  "course": "sd",
  "title": "系統設計訓練",
  "questions": [
    {
      "id": "sd-01-goal",
      "chapter": "chapter-01",
      "lesson": "ch01-course-introduction",
      "skill": "需求與驗收",
      "difficulty": 1,
      "type": "choice",
      "prompt": "PDF 轉檔 API 會先回覆 202，任務稍後才會在背景執行完畢。產品指標要算「完成率」時，應該以哪個事件為準？",
      "choices": [
        {
          "text": "API 回傳 202 的請求比例",
          "feedback": "202 只代表系統已經收下請求，實際有沒有產出檔案還不知道。"
        },
        {
          "text": "在時限內產出可下載、內容有效的 PDF 的任務比例",
          "feedback": "這才把使用者真正要拿到的成品跟時間限制都算進去了。"
        },
        {
          "text": "worker CPU 使用率低於 70% 的時間比例",
          "feedback": "CPU 只能反映機器忙不忙，看不出使用者最後有沒有拿到檔案。"
        }
      ],
      "answer": 1,
      "explanation": "設計指標時，建議把「成功送單」、「處理完成」、「結果可讀取」拆成不同事件來追蹤。產品驗收的完成率，則要看使用者能不能在期限內拿到可用的成品。",
      "hint": "順著使用者從上傳檔案到成功下載的整個流程來想。",
      "minutes": 3
    },
    {
      "id": "sd-01-tradeoff",
      "chapter": "chapter-01",
      "lesson": "ch01-course-overview",
      "skill": "需求與驗收",
      "difficulty": 2,
      "type": "choice",
      "prompt": "系統原本每天只產一次報表，現在產品改成兩秒內要回傳互動查詢結果。哪一項調整會最先牽動整體架構？",
      "choices": [
        {
          "text": "拉高批次工作的佇列優先權，資料維持每小時更新一次",
          "feedback": "就算優先權調高，每小時才更新一次的批次流程還是趕不上兩秒內回覆。"
        },
        {
          "text": "把報表功能拆成微服務，但繼續沿用原本的批次驗收標準",
          "feedback": "單純拆服務不會改變底層的查詢延遲，也沒有把資料新鮮度納入設計。"
        },
        {
          "text": "重新盤點排隊、運算與資料新鮮度的時間預算，決定哪些要預先計算、哪些走線上查詢",
          "feedback": "兩秒的回覆期限會直接限制同步等待的上限，也決定資料得提前算好還是即時運算。"
        }
      ],
      "answer": 2,
      "explanation": "一旦要求兩秒內回覆，排隊加上即時運算的時間就非常緊，原本耗時的聚合計算通常得移到離線預先算好。",
      "hint": "先找出哪個決定會直接縮短使用者的等待時間。",
      "minutes": 3
    },
    {
      "id": "sd-02-availability",
      "chapter": "chapter-02",
      "lesson": "ch02-high-availability",
      "skill": "可靠性",
      "difficulty": 1,
      "type": "number",
      "prompt": "以一個 30 天、每天 24 小時的月份來算，99.9% 的可用性最多允許幾分鐘的不可用時間？",
      "answer": 43.2,
      "tolerance": 0.01,
      "explanation": "先算出一個月的總分鐘數，再乘上允許失敗的比例：30 × 24 × 60 × (1 − 0.999) = 43.2 分鐘。",
      "hint": "先把 30 天換算成總分鐘數。",
      "minutes": 3
    },
    {
      "id": "sd-02-little",
      "chapter": "chapter-02",
      "lesson": "ch02-performance",
      "skill": "容量估算",
      "difficulty": 2,
      "type": "number",
      "prompt": "在穩態下，系統平均每秒完成 120 個請求，每個請求的端到端耗時平均為 0.4 秒。根據 Little's law，系統內平均同時有多少個請求？",
      "answer": 48,
      "tolerance": 0.01,
      "explanation": "套用公式 L = λW = 120 × 0.4 = 48 個。這個數字同時包含了正在排隊與正在處理的請求。",
      "hint": "把每秒處理量乘上請求在系統裡的平均停留秒數。",
      "minutes": 3
    },
    {
      "id": "sd-03-zone",
      "chapter": "chapter-03",
      "lesson": "ch03-regions-zones-datacenters-racks-servers",
      "skill": "故障容量",
      "difficulty": 2,
      "type": "number",
      "prompt": "一個服務平均部署在三個 AZ，假設要在其中一個 AZ 整個失效後，仍能保留 18 台的服務容量，總共至少要部署幾台？",
      "answer": 27,
      "tolerance": 0.01,
      "explanation": "三個 AZ 平均分擔流量，掉一個 AZ 後只剩 2/3 的機器能用，所以總台數至少要 18 ÷ (2/3) = 27 台。",
      "hint": "從故障後還需要幾台反推回去。",
      "minutes": 3
    },
    {
      "id": "sd-03-state",
      "chapter": "chapter-03",
      "lesson": "ch03-physical-vm-container-serverless",
      "skill": "故障容量",
      "difficulty": 2,
      "type": "choice",
      "prompt": "有狀態 worker 的容器被重建後，原本做到一半的工作必須能接續下去。哪種設計才能提供可靠的恢復依據？",
      "choices": [
        {
          "text": "把完成進度與重試狀態寫入持久儲存，新容器重新取得租約後接手",
          "feedback": "把進度保存在容器生命週期之外，新實例啟動後才能接著往下做。"
        },
        {
          "text": "加大容器記憶體，等到行程準備結束前再一次把進度寫出去",
          "feedback": "機器突發當機或被強制終止時根本來不及收尾，進度必須在處理過程中就寫好。"
        },
        {
          "text": "把所有狀態檔案都留在容器自己的可寫層",
          "feedback": "容器一旦重建或被替換，本機可寫層的資料就會一起消失。"
        }
      ],
      "answer": 0,
      "explanation": "只要把進度、中間結果跟目前持有者資訊都存在外部持久儲存，新實例就能重建狀態；交接時也要擋掉舊的過期 worker 繼續寫入。",
      "hint": "換成一個全新的容器實例時，它要從哪裡知道前面已經做完哪些步驟？",
      "minutes": 3
    },
    {
      "id": "sd-04-ack",
      "chapter": "chapter-04",
      "lesson": "c04-acknowledgment",
      "skill": "可靠訊息",
      "difficulty": 2,
      "type": "choice",
      "prompt": "如果 worker 先對訊息佇列送出 ACK，接著才去 commit 資料庫，偏偏就在這兩步之間當機，最直接會發生什麼事？",
      "choices": [
        {
          "text": "資料庫會自動把剛才那筆交易重做一次",
          "feedback": "訊息已經 ACK 掉了，佇列不會再重送，資料庫也沒收到 commit，根本不會重做。"
        },
        {
          "text": "這筆工作可能會直接遺失。正確順序應該是先 commit 再 ACK，並在消費端處理重複訊息",
          "feedback": "資料還沒確定寫進資料庫就先 ACK，一旦當機就會失去重送機會。"
        },
        {
          "text": "訊息佇列一定會再重送兩次",
          "feedback": "Broker 收到 ACK 後就認為這筆已經做完了，不會主動重送。"
        }
      ],
      "answer": 1,
      "explanation": "務必把資料庫的持久提交（durable commit）放在送出 ACK 之前。這樣就算提交後 ACK 搞丟而觸發重送，只要消費端做好去重或冪等設計，就能確保結果正確。",
      "hint": "想像一下，broker 已經收到 ACK 把訊息刪了，但資料卻還沒寫入磁碟。",
      "minutes": 3
    },
    {
      "id": "sd-04-inflight",
      "chapter": "chapter-04",
      "lesson": "c04-blocking-io",
      "skill": "容量估算",
      "difficulty": 2,
      "type": "number",
      "prompt": "一個 HTTP client 每秒送出 300 個 RPC 請求，每次平均需要等 2 秒才收到回覆。假設沒有額外排隊，系統裡平均同時有多少個請求還沒完成？",
      "answer": 600,
      "tolerance": 0.01,
      "explanation": "300 × 2 = 600 個。就算改成非同步 I/O 省下執行緒，系統還是得為這 600 個處理中（in-flight）的請求保留連線與記憶體狀態。",
      "hint": "非同步改變的是執行緒的等待方式，還在等待外部回覆的工作數量並沒有少。",
      "minutes": 3
    },
    {
      "id": "sd-05-race",
      "chapter": "chapter-05",
      "lesson": "c05-metadata-cache",
      "skill": "快取一致性",
      "difficulty": 3,
      "type": "choice",
      "prompt": "讀取端從資料庫讀到舊值後剛好暫停；這時寫入端更新了資料庫並把快取刪掉；隨後讀取端恢復執行，又把舊值寫回快取。哪個做法能直接防住這個競爭條件？",
      "choices": [
        {
          "text": "寫入端更新資料庫後刪一次快取，讀取端照常把讀到的結果回填",
          "feedback": "題目發生的問題就是快取剛被刪掉，馬上又被慢半拍的讀取端用舊資料蓋回去。"
        },
        {
          "text": "把快取 TTL 拉長到一天",
          "feedback": "TTL 設更長只會讓卡在快取裡的舊資料錯更久。"
        },
        {
          "text": "回填快取時比對資料版本號，拒絕寫入比最新失效版本還舊的值",
          "feedback": "加上版本檢查後，已經被新寫入淘汰掉的舊資料就無法再寫進快取。"
        }
      ],
      "answer": 2,
      "explanation": "讓每次資料更新都帶上單調遞增的版本號，無論是回填快取或失效快取都依版本號來判斷，就能徹底擋掉舊值覆寫新快取的問題。",
      "hint": "關鍵在於辨認資料本身的新舊版本，光靠請求抵達快取的時間先後判斷很容易出錯。",
      "minutes": 3
    },
    {
      "id": "sd-05-cache",
      "chapter": "chapter-05",
      "lesson": "c05-metadata-cache",
      "skill": "容量估算",
      "difficulty": 1,
      "type": "number",
      "prompt": "系統每秒有 12,000 次讀取請求，快取命中率為 95%，每次 cache miss 會去讀一次資料庫。資料庫每秒會收到幾次讀取請求？",
      "answer": 600,
      "tolerance": 0.01,
      "explanation": "只有 5% 的未命中請求會打到資料庫：12,000 × (1 − 0.95) = 600 次／秒。",
      "hint": "只算沒有命中快取的那一部分請求。",
      "minutes": 3
    },
    {
      "id": "sd-06-backlog",
      "chapter": "chapter-06",
      "lesson": "c06-queue",
      "skill": "佇列與背壓",
      "difficulty": 2,
      "type": "number",
      "prompt": "尖峰時段每秒會進來 180 件工作，但後端每秒只能消化 120 件，這波尖峰持續 60 秒。從空佇列開始算，尖峰結束時會累積多少件待處理工作？",
      "answer": 3600,
      "tolerance": 0.01,
      "explanation": "每秒淨累積 60 件，持續 60 秒就是 (180 − 120) × 60 = 3,600 件。",
      "hint": "要用淨累積速率（流入減去處理量）來算，別直接拿總流入量去乘。",
      "minutes": 3
    },
    {
      "id": "sd-06-drain",
      "chapter": "chapter-06",
      "lesson": "c06-queue",
      "skill": "佇列與背壓",
      "difficulty": 2,
      "type": "number",
      "prompt": "現在佇列裡已經累積了 3,600 件工作。尖峰過後，每秒還是會進來 60 件新工作，而 worker 每秒能處理 120 件。要花幾秒才能把積壓消化完？",
      "answer": 60,
      "tolerance": 0.01,
      "explanation": "扣掉每秒新進來的 60 件，淨消化速度是 120 − 60 = 60 件／秒，所以需要 3,600 ÷ 60 = 60 秒才能追平。",
      "hint": "別忘了尖峰過後持續進來的新工作也會占用一部分處理能力。",
      "minutes": 3
    },
    {
      "id": "sd-07-wal",
      "chapter": "chapter-07",
      "lesson": "c07-log",
      "skill": "儲存與索引",
      "difficulty": 2,
      "type": "choice",
      "prompt": "資料頁還沒寫回磁碟，資料庫就先回覆交易成功了。為了確保斷電重啟後能救回這筆交易，寫入順序應該怎麼安排才合理？",
      "choices": [
        {
          "text": "先把對應的 WAL 提交紀錄寫入磁碟持久化，之後才回覆成功",
          "feedback": "只要 WAL 已經持久化，重啟恢復時就能重播紀錄，補回還沒寫進資料頁的交易。"
        },
        {
          "text": "先回覆交易成功，等下一分鐘再一次把資料同步進磁碟",
          "feedback": "在回覆成功到同步磁碟這段空窗期只要斷電，已經承諾成功的交易就會直接遺失。"
        },
        {
          "text": "只先寫進作業系統或程序的 page cache",
          "feedback": "Page cache 還在記憶體裡，機器斷電後還沒刷進磁碟的資料照樣會不見。"
        }
      ],
      "answer": 0,
      "explanation": "先讓 WAL 寫入磁碟再回覆提交成功，這樣就不用每次交易都等隨機分散的資料頁寫完，兼顧資料安全性與寫入效能。",
      "hint": "既然承諾了成功，記憶體之外一定要留有能用來恢復的證據。",
      "minutes": 3
    },
    {
      "id": "sd-07-index",
      "chapter": "chapter-07",
      "lesson": "c07-index",
      "skill": "儲存與索引",
      "difficulty": 2,
      "type": "choice",
      "prompt": "系統有個固定查詢會先用 tenant_id = ? 過濾，再依 created_at DESC 取出最新的 100 筆。哪種複合索引最貼合這個存取模式？",
      "choices": [
        {
          "text": "(created_at, tenant_id)，每次先按時間掃過所有租戶再挑",
          "feedback": "把時間欄位放最前面，查詢時得掃過並跳過大量其他租戶的最新資料。"
        },
        {
          "text": "(status, created_at)，先撈出最近資料再回頭篩選 tenant_id",
          "feedback": "這個索引沒用上 tenant_id 來縮小範圍，一樣會讀進大量無關租戶的資料列。"
        },
        {
          "text": "(tenant_id, created_at)",
          "feedback": "先精準定位到指定租戶的區段，就能直接照時間順序拿前 100 筆，完全不用多掃。"
        }
      ],
      "answer": 2,
      "explanation": "複合索引把等值查詢的 tenant_id 放在前綴欄位，先限縮出該租戶的範圍，就能直接順著排好序的 created_at 取出前 100 筆。",
      "hint": "想一下應該先用哪個條件切出小範圍，再在裡面做排序？",
      "minutes": 3
    },
    {
      "id": "sd-08-cdn",
      "chapter": "chapter-08",
      "lesson": "c08-cdn",
      "skill": "資料分發",
      "difficulty": 1,
      "type": "number",
      "prompt": "影片總對外流量是 80 Gbit/s，CDN 的位元組命中率（byte hit ratio）為 90%。忽略協定額外負擔，原站（origin）需要供應多少 Gbit/s 的頻寬？",
      "answer": 8,
      "tolerance": 0.01,
      "explanation": "原站只需要負擔沒被 CDN 命中的 10% 流量：80 × 10% = 8 Gbit/s。注意這裡算頻寬要用位元組命中率，跟請求命中率不同。",
      "hint": "抓出沒有從邊緣節點直接回覆的那一部分流量比例。",
      "minutes": 3
    },
    {
      "id": "sd-08-resume",
      "chapter": "chapter-08",
      "lesson": "c08-large-push",
      "skill": "資料分發",
      "difficulty": 2,
      "type": "choice",
      "prompt": "SSE 客戶端收到第 105 號事件後不小心斷線了。重新連線時該怎麼設計，才不會漏掉斷線期間產生的事件？",
      "choices": [
        {
          "text": "請伺服器重連後直接傳目前的最新畫面",
          "feedback": "如果業務上需要逐筆處理事件，只送最新狀態會讓中間的變更全部漏掉。"
        },
        {
          "text": "重連時帶上最後處理成功的事件 ID，讓伺服器從可重播的日誌補送，客戶端則處理重複事件",
          "feedback": "靠事件序號重播加上客戶端去重，就能穩穩接上斷線期間的不確定狀態。"
        },
        {
          "text": "重連後改用伺服器當下的時間點當作起點，只收之後的新事件",
          "feedback": "這樣會直接跳過斷線那段空窗期裡伺服器已經產生的事件。"
        }
      ],
      "answer": 1,
      "explanation": "事件串流必須設計游標（例如 Last-Event-ID）並訂好日誌保留時間。要是斷線太久導致游標過期，就先抓一份完整快照，再從該版本繼續接續串流。",
      "hint": "HTTP 連線斷了就沒了，連線本身記不住業務端到底處理到第幾個事件。",
      "minutes": 3
    },
    {
      "id": "sd-09-idempotency",
      "chapter": "chapter-09",
      "lesson": "ch09-when-retry",
      "skill": "可靠訊息",
      "difficulty": 2,
      "type": "choice",
      "prompt": "付款 RPC 呼叫逾時，客戶端準備重試同一筆購買請求。這時冪等鍵（idempotency key）該怎麼用才對？",
      "choices": [
        {
          "text": "每次重試都重新產生一個新的冪等鍵",
          "feedback": "換了新鍵，伺服器就會把它當成另一筆全新的購買，造成重複扣款。"
        },
        {
          "text": "用當下的時間秒數當成所有用戶共用的鍵",
          "feedback": "同一秒內會有不同用戶下單，共用時間戳會讓彼此的請求誤判成重複。"
        },
        {
          "text": "同一筆購買意圖重試時沿用同一個鍵，伺服器端把該鍵的處理結果存起來",
          "feedback": "沿用同一個鍵，伺服器才能查出這筆交易之前做到哪裡並回傳原結果。"
        }
      ],
      "answer": 2,
      "explanation": "冪等鍵代表單一購買意圖。伺服器收到相同鍵時，除了確認 payload 內容一致，還要確保處理結果的保留時間足以涵蓋整個重試窗口。",
      "hint": "逾時代表我們不確定後端做完沒，但使用者要買的那筆訂單意圖從頭到尾沒變。",
      "minutes": 3
    },
    {
      "id": "sd-09-offset",
      "chapter": "chapter-09",
      "lesson": "ch09-consumer-offsets",
      "skill": "可靠訊息",
      "difficulty": 3,
      "type": "choice",
      "prompt": "同一個 partition 裡，offset 101 還在處理中，102 已經先跑完了。如果這時直接把已完成的 offset 提交成 102，接著剛好當機，重啟後會發生什麼事？",
      "choices": [
        {
          "text": "101 會被永遠跳過。正確做法是只把 offset 推進到連續已完成區間的尾端",
          "feedback": "Consumer 重啟後會從已提交的位置繼續往後讀，卡在中間還沒做完的 101 就再也不會被重送了。"
        },
        {
          "text": "102 的處理結果一定會自動回滾",
          "feedback": "Commit offset 只是更新佇列進度，不會自動回滾已經寫進資料庫的副作用。"
        },
        {
          "text": "Broker 會自己發現 101 還沒做完並補送",
          "feedback": "Broker 只認你提交上來的單一 offset 數字，不知道消費端內部哪些個別訊息其實沒做完。"
        }
      ],
      "answer": 0,
      "explanation": "同一個 partition 內如果開多執行緒平行處理，必須自己追蹤完成的集合，等前面的缺口（例如 101）都補齊了，才能安全往前推進 commit offset。",
      "hint": "想一下，重啟後 consumer 會從哪一個 offset 開始抓下一筆訊息？",
      "minutes": 3
    },
    {
      "id": "sd-10-batch",
      "chapter": "chapter-10",
      "lesson": "ch10-batching",
      "skill": "效能與批次",
      "difficulty": 2,
      "type": "number",
      "prompt": "請求每 2 ms 等間隔到達一次，系統設定每累積滿 10 筆就整批送出。這一批的第一筆請求為了等齊整批，要等幾 ms？",
      "answer": 18,
      "tolerance": 0.01,
      "explanation": "第一筆到的時候就已經算進去了，只需再等後面 9 筆到齊：9 × 2 = 18 ms。",
      "hint": "第一筆進來時自己已經在車上了，只需算後面還差幾筆。",
      "minutes": 3
    },
    {
      "id": "sd-10-compress",
      "chapter": "chapter-10",
      "lesson": "ch10-compression",
      "skill": "效能與批次",
      "difficulty": 2,
      "type": "number",
      "prompt": "要傳送 1 MB（十進位）的資料，網路頻寬為 100 Mbit/s。如果花 4 ms 可以把它壓縮成 0.25 MB，忽略解壓縮與其他延遲，總共省下幾 ms？",
      "answer": 56,
      "tolerance": 0.01,
      "explanation": "原本 1 MB = 8 Mbit，傳輸要 80 ms；壓縮成 0.25 MB = 2 Mbit 後只需 20 ms，加上壓縮花掉的 4 ms 共 24 ms，總共省下 80 − 24 = 56 ms。",
      "hint": "先把 MB 乘以 8 換算成 Mbit，再除以頻寬算傳輸時間。",
      "minutes": 3
    },
    {
      "id": "sd-11-fence",
      "chapter": "chapter-11",
      "lesson": "ch11-rebalancing",
      "skill": "分區與協調",
      "difficulty": 3,
      "type": "choice",
      "prompt": "Worker A 的租約已經過期，由 B 接手處理；但 A 經歷長時間暫停後恢復，不知道自己過期而繼續送出寫入請求。下游儲存端該靠什麼機制來拒絕這個舊的擁有者？",
      "choices": [
        {
          "text": "只檢查請求是不是來自 A 的主機名稱",
          "feedback": "機器名稱不會隨租約換屆而改變，同一台機器可能拿過過去好幾任的租約。"
        },
        {
          "text": "要求寫入攜帶單調遞增的 fencing token，儲存端拒絕所有小於目前最新世代的請求",
          "feedback": "透過單調遞增的世代編號，儲存端就能明確認出 A 拿的是過期憑證。"
        },
        {
          "text": "規定 A 寫入前自己先檢查本機時鐘再等一秒",
          "feedback": "本機時鐘可能漂移，而且多等一秒也攔不住網路延遲到達的舊請求。"
        }
      ],
      "answer": 1,
      "explanation": "每次發放新租約時同時遞增 fencing token，並且一定要由真正落地寫入的儲存端來驗證世代大小，才能徹底擋掉延遲到達的過期寫入。",
      "hint": "鎖雖然過期了，但沒人通知被暫停的舊程序，它醒來後還是會照常往下送請求。",
      "minutes": 3
    },
    {
      "id": "sd-11-partitions",
      "chapter": "chapter-11",
      "lesson": "ch11-scale-consumption",
      "skill": "分區與協調",
      "difficulty": 2,
      "type": "number",
      "prompt": "同一個 consumer group 訂閱了 8 個 partition，而且規定每個 partition 同時最多只能分配給一個活躍的 consumer。如果你一口氣啟動 12 個 consumer，最多有幾個能同時拿到工作？",
      "answer": 8,
      "tolerance": 0.01,
      "explanation": "一個 partition 不能同時拆給兩個 consumer，所以最大並行度卡在 8，多開的那 4 個 consumer 只能待命閒置。",
      "hint": "對比一下 consumer 數量跟 partition 數量，誰是瓶頸？",
      "minutes": 3
    },
    {
      "id": "sd-12-bucket",
      "chapter": "chapter-12",
      "lesson": "c12-rate-limiting",
      "skill": "過載控制",
      "difficulty": 2,
      "type": "number",
      "prompt": "一個 Token bucket 的容量上限是 50，初始時是滿桶狀態，之後每秒固定補充 20 個 tokens。如果一開始瞬間湧入 70 個各需消耗 1 個 token 的請求，當下立刻可以放行幾個？",
      "answer": 50,
      "tolerance": 0.01,
      "explanation": "瞬間突發能接多少，看的是桶裡當下存了幾個 token，也就是滿桶的 50 個；剩下的要等之後每秒補 20 個再消化。",
      "hint": "分清楚桶子大小（瞬間可承受的突發量）跟補水速率（長期平均速率）。",
      "minutes": 3
    },
    {
      "id": "sd-12-scale",
      "chapter": "chapter-12",
      "lesson": "c12-autoscaling",
      "skill": "過載控制",
      "difficulty": 2,
      "type": "choice",
      "prompt": "這波突發流量大概 1 分鐘就退掉了，但自動擴容開新機器需要花兩分鐘才起得來。哪個做法能直接保護這關鍵的 1 分鐘？",
      "choices": [
        {
          "text": "把自動擴容的目標台數拉高",
          "feedback": "擴容目標設再高，新機器兩分鐘後才進得來，根本救不到眼前這一分鐘。"
        },
        {
          "text": "直接把系統的並行與容量上限關掉",
          "feedback": "拿掉上限只會讓現有機器被過載壓垮，新機器啟動慢的問題依然存在。"
        },
        {
          "text": "平時預留一定餘裕容量，並搭配有界佇列與入場限流（admission control）",
          "feedback": "靠現有的預留餘裕撐住前端，超過上限就透過有界佇列與限流擋掉，才能在新機器就位前保住服務。"
        }
      ],
      "answer": 2,
      "explanation": "自動擴容一定有啟動延遲，遇到短時間突發流量，必須靠平時預留的餘裕、限制排隊上限，以及必要時的適量拒絕來保護系統。",
      "hint": "算算看新擴出來的機器真正能接流量是什麼時候。",
      "minutes": 3
    },
    {
      "id": "sd-13-bulkhead",
      "chapter": "chapter-13",
      "lesson": "c13-bulkhead",
      "skill": "故障隔離",
      "difficulty": 2,
      "type": "choice",
      "prompt": "外部寄信服務突然變慢，把整個應用的共用連線池占滿，害得連查詢訂單這種核心功能也跟著逾時。最直接的隔離手段是什麼？",
      "choices": [
        {
          "text": "幫寄信和訂單查詢各自切分獨立的連線池與並行上限",
          "feedback": "隔離之後，寄信服務變慢頂多用光它自己的配額，訂單查詢完全不受影響。"
        },
        {
          "text": "維持共用連線池，只替寄信請求多加幾次重試",
          "feedback": "加了重試反而讓慢請求在共用池裡待更久，把其他正常請求擠死。"
        },
        {
          "text": "把共用連線池上限無限調大",
          "feedback": "無限制開連線只會把下游跟本機記憶體一起拖垮。"
        }
      ],
      "answer": 0,
      "explanation": "這就是艙壁隔離（Bulkhead）的概念：依業務關鍵度與依賴類型切分資源池並限制排隊上限，把慢依賴的影響關在自己的小房間裡。",
      "hint": "找找看現在是哪幾條不同的業務路徑正在搶同一個有限的連線池。",
      "minutes": 3
    },
    {
      "id": "sd-13-halfopen",
      "chapter": "chapter-13",
      "lesson": "c13-circuit-breaker",
      "skill": "故障隔離",
      "difficulty": 2,
      "type": "choice",
      "prompt": "斷路器（circuit breaker）跳開並經過一段冷卻時間後，應該怎麼試探下游是否已經恢復？",
      "choices": [
        {
          "text": "冷卻時間一到就把所有積壓的請求一次全放過去",
          "feedback": "下游剛喘過氣就被瞬間暴量請求淹沒，很容易馬上又死一次。"
        },
        {
          "text": "進入半開（half-open）狀態只放少量探測請求，確認都成功後再逐步放寬流量",
          "feedback": "用有限的探測流量做安全檢查，代價最小，也能確定下游真的站穩了再全開。"
        },
        {
          "text": "固定等五分鐘後直接關閉斷路器，全面恢復原本流量",
          "feedback": "等滿五分鐘只能代表時間過了，不代表下游真的修好了，沒先探測直接全開風險太高。"
        }
      ],
      "answer": 1,
      "explanation": "斷路器會先切到 half-open 狀態，只放少數探測請求過去試水溫。確認連續成功才恢復正常導流；只要失敗就立刻切回開啟狀態繼續冷卻。",
      "hint": "試探下游有沒有恢復時，放過去的流量本身也必須設好上限。",
      "minutes": 3
    },
    {
      "id": "sd-14-fanout",
      "chapter": "chapter-14",
      "lesson": "c14-the-end",
      "skill": "可靠性",
      "difficulty": 3,
      "type": "number",
      "prompt": "一個頁面必須等背後 10 個彼此獨立的服務全部呼叫成功才能顯示，假設每個服務的成功率都是 99%。這個頁面的整體成功率大約是多少百分比？答案請算到小數點後兩位。",
      "answer": 90.44,
      "tolerance": 0.02,
      "explanation": "10 個獨立服務必須同時成功，整體成功率是 0.99¹⁰ ≈ 0.904382，換算下來大約是 90.44%。這也是為什麼扇出（fan-out）越深，整體可用率掉得越快。",
      "hint": "每個獨立依賴都要成功才算過關，要把它們的成功率連乘起來。",
      "minutes": 3
    },
    {
      "id": "sd-14-degrade",
      "chapter": "chapter-14",
      "lesson": "c14-the-end",
      "skill": "故障隔離",
      "difficulty": 2,
      "type": "choice",
      "prompt": "頁面上的推薦商品卡片壞掉了，結果導致整個訂單頁都打不開。哪個驗收條件最適合用來修正這個設計問題？",
      "choices": [
        {
          "text": "規定所有後端 API 不管成功失敗都回傳 HTTP 200",
          "feedback": "硬回 200 只是把錯誤藏起來，並沒有解決推薦故障會拖垮頁面的問題，還會干擾監控。"
        },
        {
          "text": "把共用 HTTP client 的逾時時間調高，讓推薦服務多等十秒",
          "feedback": "多等十秒只會拖慢整個訂單頁的載入時間，依然沒有把非核心功能隔離開。"
        },
        {
          "text": "推薦服務逾時或失敗時改顯示預設備選內容，確保訂單核心操作照常完成",
          "feedback": "這樣才能把「非必要的加分功能」跟「核心交易路徑」徹底切開。"
        }
      ],
      "answer": 2,
      "explanation": "設計頁面時要先分清楚什麼是核心路徑、什麼是可選功能。替每個依賴訂好嚴格逾時與降級方案，才不會讓次要元件拖垮整頁的可用性。",
      "hint": "分清楚畫面上哪些資料沒拿到也沒關係，哪些操作是使用者非完成不可的。",
      "minutes": 3
    },
    {
      "id": "sd-15-revoke",
      "chapter": "chapter-15",
      "lesson": "c15-url-shortening",
      "skill": "快取一致性",
      "difficulty": 2,
      "type": "choice",
      "prompt": "產品規定短網址一旦停用，必須在 5 秒內讓所有跳轉失效，但目前快取的 TTL 是 60 秒。哪個改法能直接滿足這個條件？",
      "choices": [
        {
          "text": "把撤銷事件與最新版本主動推到各服務節點，讀取時比對並拒絕舊版本，同時監控傳播時間上限",
          "feedback": "主動推送失效加上版本號擋關，才能把停用生效的延遲穩穩壓在 5 秒內。"
        },
        {
          "text": "單純把快取 TTL 從 60 秒縮短成 10 秒",
          "feedback": "TTL 改成 10 秒，最壞情況還是會讓失效的短網址多活 10 秒，超過 5 秒限制。"
        },
        {
          "text": "只清掉寫入所在區域的快取，其他區域等它自然過期",
          "feedback": "別的區域還沒清到，使用者連過去還是會照舊值跳轉；5 秒上限必須涵蓋全部區域。"
        }
      ],
      "answer": 0,
      "explanation": "當業務對資料撤銷有嚴格的時限要求（例如 5 秒內生效），光調 TTL 通常不夠，必須搭配主動失效廣播、版本驗證，以及同步逾期節點的保護機制。",
      "hint": "站在使用者的角度，他們要的是 5 秒內連這個網址都跳不過去，而不只是資料庫狀態改了。",
      "minutes": 3
    },
    {
      "id": "sd-15-base62",
      "chapter": "chapter-15",
      "lesson": "c15-guidelines",
      "skill": "需求與驗收",
      "difficulty": 2,
      "type": "number",
      "prompt": "短網址固定使用 6 個字元，每個位置有 62 種字元可選，總共能產出幾種不同的短碼組合？",
      "answer": 56800235584,
      "tolerance": 0,
      "explanation": "組合總數為 62⁶ = 56,800,235,584 種。這是理論上的編碼空間上限；如果採用隨機發號，實務上還要另外考慮碰撞檢查與重試。",
      "hint": "6 個位置各有 62 種選法，直接相乘即可。",
      "minutes": 3
    },
    {
      "id": "sd-16-precision",
      "chapter": "chapter-16",
      "lesson": "c16-fraud-detection",
      "skill": "模型品質",
      "difficulty": 2,
      "type": "number",
      "prompt": "詐騙偵測系統一共標出了 10,000 筆可疑交易，事後人工複查發現裡面有 800 筆真的是詐騙。請問精確率（Precision）是多少百分比？",
      "answer": 8,
      "tolerance": 0.01,
      "explanation": "Precision = 真陽性 ÷ 模型標記為陽性的總數 = 800 ÷ 10,000 = 8%。",
      "hint": "Precision 的分母是系統「標記出來」的所有案件數。",
      "minutes": 3
    },
    {
      "id": "sd-16-auth",
      "chapter": "chapter-16",
      "lesson": "c16-auth-system",
      "skill": "權限與資料治理",
      "difficulty": 2,
      "type": "choice",
      "prompt": "使用者帶來的 JWT 簽章完全正確且還沒過期，但他一分鐘前剛被管理員移出某份機密文件的群組。這時他來讀取該文件，後端還應該檢查什麼？",
      "choices": [
        {
          "text": "只要 JWT 驗簽通過且沒過期，就直接回傳文件內容",
          "feedback": "JWT 只能證明「他是誰」，無法保證他這一秒還擁有存取這份文件的權限。"
        },
        {
          "text": "查詢該文件當下的最新授權關係，並套用權限撤銷策略",
          "feedback": "每次存取資源時，都得把驗明後的身分拿去跟最新的資源授權清單比對。"
        },
        {
          "text": "只看 JWT payload 裡登入當下寫進去的群組清單",
          "feedback": "使用者是被移出群組後才來讀的，JWT 裡寫死的舊群組資訊已經過時了。"
        }
      ],
      "answer": 1,
      "explanation": "權限判斷必須同時看「目前的使用者」、「目標資源」以及「當下的授權狀態」。把靜態的群組權限寫死在長效 JWT 裡，很容易在撤銷後出現安全空窗。",
      "hint": "驗證完身分只是第一關，接下來還得回答：他現在到底能不能看這份資料？",
      "minutes": 3
    },
    {
      "id": "sd-17-pit",
      "chapter": "chapter-17",
      "lesson": "c17-feature-store",
      "skill": "ML 資料工程",
      "difficulty": 3,
      "type": "choice",
      "prompt": "我們要訓練模型預測使用者在 10:00 當下會不會下單，結果訓練資料卻 join 到一筆 10:05 才抵達系統的使用者特徵。這樣做會造成什麼問題？",
      "choices": [
        {
          "text": "保留這個 join，只要特徵的事件時間仍早於 10:00 就沒問題",
          "feedback": "10:00 預測當下系統還沒收到這筆晚到的資料，硬加進去等於用到了當時根本看不到的資訊。"
        },
        {
          "text": "把訓練集跟測試集改成隨機切分，讓兩邊都包含晚到特徵",
          "feedback": "這樣只會讓離線訓練跟測試集雙雙失真、指標虛高，一上線推論效果馬上露餡。"
        },
        {
          "text": "會造成時間洩漏。訓練時應該只取在 10:00 預測當下已經可取得的特徵版本",
          "feedback": "線上服務在 10:00 做決策時不可能未卜先知，訓練資料必須嚴格還原當時的資訊邊界。"
        }
      ],
      "answer": 2,
      "explanation": "做 point-in-time join 時，必須同時卡住事件時間（event time）跟實際可用時間（availability time），才能精準還原模型在線上預測當下真正看得到的資料。",
      "hint": "把自己想像成 10:00 正在跑的線上推論服務，那一刻系統裡已經有這筆資料了嗎？",
      "minutes": 3
    },
    {
      "id": "sd-17-features",
      "chapter": "chapter-17",
      "lesson": "c17-feature-store",
      "skill": "ML 資料工程",
      "difficulty": 2,
      "type": "number",
      "prompt": "推論服務每秒收到 2,000 次請求，每次需要讀取 5 個特徵，本機特徵快取的命中率是 90%。請問每秒會發起幾次遠端 feature lookup？",
      "answer": 1000,
      "tolerance": 0.01,
      "explanation": "每秒總共要查 2,000 × 5 = 10,000 個特徵，其中 10% 未命中快取，所以遠端 lookup 次數是 10,000 × 10% = 1,000 次／秒。實務上可以把同一次推論的多個 miss 合併成批次讀取，進一步壓低實際 RPC 數量。",
      "hint": "先算出每秒總共要讀幾個特徵，再乘上 10% 的未命中比例。",
      "minutes": 3
    },
    {
      "id": "sd-18-memory",
      "chapter": "chapter-18",
      "lesson": "c18-training-memory",
      "skill": "分散式訓練",
      "difficulty": 2,
      "type": "number",
      "prompt": "一個 70B 參數的模型，每個參數的訓練狀態需要占 16 bytes。若以十進位 GB 計算，並理想均勻地分片到 32 張 GPU 上，每張 GPU 要承擔多少 GB 的訓練狀態？",
      "answer": 35,
      "tolerance": 0.01,
      "explanation": "70B × 16 bytes = 1,120 GB，平均分給 32 張卡就是 70 × 16 ÷ 32 = 35 GB。估算單卡顯存上限時，還要另外加上 activations 跟暫存 buffer 的空間。",
      "hint": "70B 代表 70 × 10⁹，直接把 70 乘上每參數的 bytes 數，剛好就是十進位的 GB 數。",
      "minutes": 3
    },
    {
      "id": "sd-18-restart",
      "chapter": "chapter-18",
      "lesson": "c18-training-recovery",
      "skill": "分散式訓練",
      "difficulty": 3,
      "type": "choice",
      "prompt": "分散式訓練從 checkpoint 恢復後，loss 曲線突然走歪了，檢查發現 checkpoint 裡只存了模型權重。如果要無縫延續 Adam 的訓練軌跡，還必須保存哪一組狀態？",
      "choices": [
        {
          "text": "Optimizer 狀態、scheduler、目前 step 數、隨機狀態與資料讀取位置",
          "feedback": "少了 optimizer 的動量或資料讀取位置，接續跑下去的梯度方向跟樣本順序都會跟著跑掉。"
        },
        {
          "text": "只存權重跟 step 數，Adam 和 sampler 重新初始化",
          "feedback": "把 Adam 的一階動量與二階矩清零，加上資料順序重排，訓練軌跡一定會劇烈震盪。"
        },
        {
          "text": "存好 optimizer 跟 scheduler，但重啟時讓資料集從頭第一筆重新讀",
          "feedback": "從頭讀會讓模型重複學同一批看過的資料，進度跟隨機狀態沒一起接上還是會歪掉。"
        }
      ],
      "answer": 0,
      "explanation": "想要從斷點平滑接續訓練，必須完整保存權重、optimizer、scheduler、隨機狀態與資料讀取位置，並且確保分散式分片存下來的是同一個一致的 step 版本。",
      "hint": "想一想，執行下一個訓練步驟時，除了模型權重本身之外還會用到哪些數值？",
      "minutes": 3
    },
    {
      "id": "sd-19-kv",
      "chapter": "chapter-19",
      "lesson": "c19-kv-cache",
      "skill": "LLM 推論",
      "difficulty": 2,
      "type": "number",
      "prompt": "一個語言模型共有 32 層、8 個 KV heads、head dimension 為 128，每個元素占 2 bytes。K 跟 V 都要存下來，請問每多 1 個 token 會占掉多少 KiB 的 KV cache？",
      "answer": 128,
      "tolerance": 0.01,
      "explanation": "總位元組數是 2（K 與 V）× 32（層數）× 8（KV heads）× 128（維度）× 2（bytes）= 131,072 bytes，除以 1,024 剛好等於 128 KiB。",
      "hint": "別漏掉 K 跟 V 要各算一份（乘以 2），最後記得除以 1,024 換算成 KiB。",
      "minutes": 3
    },
    {
      "id": "sd-19-scheduling",
      "chapter": "chapter-19",
      "lesson": "c19-llm-scheduler",
      "skill": "LLM 推論",
      "difficulty": 3,
      "type": "choice",
      "prompt": "線上短聊天的使用者覺得吐字間隔變得很卡，查一下發現是被幾個超長 prompt 的 prefill 階段拖慢了。哪個排程調整能直接緩解這種干擾？",
      "choices": [
        {
          "text": "維持所有新進來的 prompt 都一口氣做完完整 prefill",
          "feedback": "不切塊的話，長 prompt 一進來就會把 GPU 計算時間整段獨占。"
        },
        {
          "text": "限制每一輪排程的 prefill token 預算並把長 prompt 分塊，保留 decode 請求的服務機會",
          "feedback": "把長 prefill 拆成小塊分批算，已經在生成階段的短請求就不用乾等，吐字間隔會穩定很多。"
        },
        {
          "text": "把模型支援的最大 context 長度調高",
          "feedback": "拉長 context 上限只會引來更長的 prompt，讓 prefill 阻塞跟 KV cache 壓力變得更嚴重。"
        }
      ],
      "answer": 1,
      "explanation": "採用 chunked prefill 搭配每輪 token 預算上限，就能避免長輸入卡死正在吐字的 decode 請求；調整塊大小時要同時盯著首字延遲（TTFT）跟 token 間延遲的取捨。",
      "hint": "現在是哪一種計算步驟一口氣霸占了 GPU 太長時間？",
      "minutes": 3
    },
    {
      "id": "sd-20-access",
      "chapter": "chapter-20",
      "lesson": "c20-rag-security-eval",
      "skill": "權限與資料治理",
      "difficulty": 3,
      "type": "choice",
      "prompt": "RAG 系統檢索時誤撈了別家租戶的文件，雖然前端 UI 把參考來源連結藏起來了，但文件內文早就已經塞進模型裡。這個漏洞應該在哪一層修？",
      "choices": [
        {
          "text": "把模型的 temperature 調降到 0",
          "feedback": "調低 temperature 只是讓輸出較固定，無法防止模型把讀進來的跨租戶內容講出來。"
        },
        {
          "text": "等模型生成完答案後，再根據 ACL 把引用來源跟文件名稱遮罩掉",
          "feedback": "只要模型讀過未授權的文字，回答內容本身就已經洩密了，光遮掉檔名沒用。"
        },
        {
          "text": "在向量檢索與組裝 context 時就依當下權限嚴格過濾，同時把各租戶的快取隔離",
          "feedback": "必須在文字送進模型之前就把關擋掉，才不會讓機密混進生成的答案或跨租戶快取裡。"
        }
      ],
      "answer": 2,
      "explanation": "權限隔離必須一路貫穿文件、chunk、向量索引與快取鍵設計，並在把資料送入模型前一刻再次確認最新的存取權限。",
      "hint": "沿著資料流追蹤，看看跨租戶的資料是在哪一步第一次溜進不該進的地方。",
      "minutes": 3
    },
    {
      "id": "sd-20-recall",
      "chapter": "chapter-20",
      "lesson": "c20-rag-retrieval",
      "skill": "檢索與排序",
      "difficulty": 2,
      "type": "number",
      "prompt": "針對某個測試問題，知識庫裡總共有 4 份正確相關的文件，檢索系統取回的 top-10 結果裡命中了其中 3 份。請問 Recall@10 是多少百分比？",
      "answer": 75,
      "tolerance": 0.01,
      "explanation": "Recall@10 = 3 ÷ 4 = 75%。注意召回率的分母是知識庫裡全部相關的文件數（4 份），別錯用成取回的 10 份。",
      "hint": "Recall 衡量的核心問題是：應該撈出來的正確資料，到底撈回來了幾成？",
      "minutes": 3
    },
    {
      "id": "sd-21-success",
      "chapter": "chapter-21",
      "lesson": "c21-agent-budget",
      "skill": "Agent 工作流",
      "difficulty": 2,
      "type": "number",
      "prompt": "一個 Agent 任務要連續跑完 8 個步驟才算成功，假設每一步的獨立成功率都是 95% 且完全不重試，整個任務端到端的成功率大約是多少百分比？",
      "answer": 66.34,
      "tolerance": 0.02,
      "explanation": "把每一步的成功率連乘：0.95⁸ ≈ 0.66342，也就是大約 66.34%。這也是長流程 Agent 若缺乏單步重試與檢查點，整體可靠度會掉很快的原因。",
      "hint": "8 個步驟缺一不可，把每一步的成功率相乘起來。",
      "minutes": 3
    },
    {
      "id": "sd-21-tool",
      "chapter": "chapter-21",
      "lesson": "c21-agent-permissions",
      "skill": "Agent 工作流",
      "difficulty": 3,
      "type": "choice",
      "prompt": "Agent 模型決定要呼叫退款工具，結果在網路逾時後觸發了重試。這個退款工具的執行層該怎麼設計才安全？",
      "choices": [
        {
          "text": "由後端服務自己驗證退款權限與金額上限，每次意圖綁定同一個操作 ID，重試時先回查或冪等執行",
          "feedback": "真正會動到錢的檢查不能交給模型自律，必須由後端驗證權限並靠穩定操作 ID 防止重複退款。"
        },
        {
          "text": "只檢查模型輸出的 JSON schema，只要金額符合型別就執行退款",
          "feedback": "JSON 格式對了不代表合法，還是得由服務端核對使用者權限、訂單狀態跟額度限制。"
        },
        {
          "text": "每次逾時重試都重新產生一個新的退款 ID",
          "feedback": "每次重試都換新 ID，後端就會認不出是同一件事，最後直接退兩次錢。"
        }
      ],
      "answer": 0,
      "explanation": "凡是會產生實際副作用的 Agent 工具，執行服務都必須自己驗證授權、額度與操作 ID，並用狀態機把提案、核准、執行與結果串起來記錄。",
      "hint": "要把模型的文字提案真正變成金錢交易時，後端服務一定要把守哪些安全依據？",
      "minutes": 3
    },
    {
      "id": "sd-22-cost",
      "chapter": "chapter-22",
      "lesson": "c22-llm-economics",
      "skill": "LLMOps",
      "difficulty": 2,
      "type": "number",
      "prompt": "系統一天內所有模型呼叫（包含失敗跟重試的請求）總共花了 240 美元，最後成功交付了 600 個任務。平均每個成功任務的實際成本是多少美元？",
      "answer": 0.4,
      "tolerance": 0.001,
      "explanation": "240 ÷ 600 = 0.40 美元。算單位成本時，分子一定要把失敗跟重試燒掉的費用也算進去，才不會低估真實帳單。",
      "hint": "直接拿整天的總帳單金額，除以真正成功完成的任務數量。",
      "minutes": 3
    },
    {
      "id": "sd-22-release",
      "chapter": "chapter-22",
      "lesson": "c22-llm-evaluation",
      "skill": "LLMOps",
      "difficulty": 3,
      "type": "choice",
      "prompt": "新版模型在整體答題率上表現更好，但付費客戶最常問的財務類問題錯誤率反而上升。哪個發布門檻設計得最合理？",
      "choices": [
        {
          "text": "只看整體平均分數有沒有進步就放行",
          "feedback": "大量簡單題的分數上升會把關鍵高價值場景的退步掩蓋過去。"
        },
        {
          "text": "替核心業務切片單獨設門檻，拿同一批測試題做配對比較，並準備好快速回滾機制",
          "feedback": "分切片檢查才抓得出關鍵任務有沒有退步，讓上線標準真正貼合付費客戶的需求。"
        },
        {
          "text": "先全面推給所有客戶使用，再慢慢收集線上資料",
          "feedback": "既然離線評測已經抓到核心財務問題變差了，就應該在上線前先攔下來，別拿客戶當白老鼠。"
        }
      ],
      "answer": 1,
      "explanation": "模型的評估集必須包含真實任務與關鍵業務切片，把總分、關鍵切片退步、延遲與單位成本合起來當成發布門檻。",
      "hint": "看看這次變差的題目是不是剛好集中在某種高價值任務上？",
      "minutes": 3
    },
    {
      "id": "sd-23-rank",
      "chapter": "chapter-23",
      "lesson": "c23-search-ranking",
      "skill": "檢索與排序",
      "difficulty": 2,
      "type": "number",
      "prompt": "排序階段共有 500 個候選項目，每個項目算分要 0.2 ms，系統每次可同時平行處理 10 個，加上其他前後階段固定耗時 100 ms。若按整批波次來算，總延遲是多少 ms？",
      "answer": 110,
      "tolerance": 0.01,
      "explanation": "500 個項目分成 50 個波次（ceil(500 ÷ 10) = 50），排序共花 50 × 0.2 = 10 ms，加上其餘階段 100 ms，總延遲為 110 ms。",
      "hint": "先算出 500 個候選項目共需跑幾批波次。",
      "minutes": 3
    },
    {
      "id": "sd-23-freshness",
      "chapter": "chapter-23",
      "lesson": "c23-recommendation",
      "skill": "ML 資料工程",
      "difficulty": 3,
      "type": "choice",
      "prompt": "推薦系統必須在商品售完後立刻停止推薦，但底層的向量索引每小時才更新一次。哪個設計改動最直接有效？",
      "choices": [
        {
          "text": "向量召回之後，透過即時庫存服務過濾掉已售完商品，候選不夠時再補齊",
          "feedback": "讓更新慢的向量索引負責語意召回，變動快的庫存狀態交給即時服務在線上把關，分工最乾淨。"
        },
        {
          "text": "商品賣完時只清掉結果快取，向量索引維持每小時更新一次庫存",
          "feedback": "就算清掉快取，重新查詢還是會從每小時更新一次的向量索引裡撈到過期的庫存狀態。"
        },
        {
          "text": "把召回的 top-k 數量加倍，但一樣直接信任索引裡的可售狀態",
          "feedback": "撈再多候選出來，只要索引裡的庫存沒更新，一樣會把已售完商品推給使用者。"
        }
      ],
      "answer": 0,
      "explanation": "像庫存這種高頻變動又有嚴格限制的欄位，最適合放在線上召回後的過濾步驟即時檢查，並為過度過濾預留補取候選的策略，免得塞進定期更新的大索引裡跟不上變化。",
      "hint": "要在哪個時間點檢查商品還有沒有庫存，才不會受每小時更新一次的限制？",
      "minutes": 3
    },
    {
      "id": "sd-24-replicas",
      "chapter": "chapter-24",
      "lesson": "c24-capstone-requirements",
      "skill": "LLM 容量設計",
      "difficulty": 3,
      "type": "number",
      "prompt": "尖峰時段系統需要每秒產出 168,000 個 output tokens，每個模型 replica 在目標 SLO 下每秒可處理 6,000 個 tokens，但為了安全只用到 70% 容量上限。請問至少需要幾個 replica？",
      "answer": 40,
      "tolerance": 0,
      "explanation": "每個副本實際能承擔的安全產量是 6,000 × 0.7 = 4,200 tokens/s，因此至少需要 ceil(168,000 ÷ 4,200) = 40 個 replica。",
      "hint": "先把單個 replica 的可用產能打七折（扣掉 30% 餘裕），再去無條件進位算台數。",
      "minutes": 3
    },
    {
      "id": "sd-24-outage",
      "chapter": "chapter-24",
      "lesson": "c24-capstone-failures",
      "skill": "LLM 容量設計",
      "difficulty": 3,
      "type": "choice",
      "prompt": "LLM 推論叢集突然失去一個 AZ，導致剩下的 decode 容量不夠應付全部流量。當下應該採取哪個策略，才能保住承諾範圍內的請求順利跑完？",
      "choices": [
        {
          "text": "把所有進來的請求全部塞進佇列無限排隊",
          "feedback": "無限排隊會讓等待時間暴增，前端逾時後開始狂重試，最後把剩下的機器也壓垮。"
        },
        {
          "text": "只要請求一逾時，就同時平行重試三個不同的 provider",
          "feedback": "這等於把原本的流量瞬間放大三倍，在相關失敗時不但費用暴衝，還可能把備援一起打掛。"
        },
        {
          "text": "依據期限、租戶配額與 token 預算執行入場管制，超過的部分依預設策略路由到備援或降級拒絕",
          "feedback": "把有限算力優先留給趕得上期限、符合配額的請求，超載部分明確拒絕或降級，才能保住整體服務水準。"
        }
      ],
      "answer": 2,
      "explanation": "故障預案必須事前算好剩餘容量、設定好入場管制與限流規則，並評估替代模型的品質跟成本，平時演練時就要實際測過。",
      "hint": "當算力確定不夠大家分的時候，該怎麼把有限資源分配給真正能做完的請求？",
      "minutes": 3
    },
    {
      "id": "sd-review-number-1",
      "chapter": "chapter-02",
      "lesson": "ch02-system-requirements",
      "skill": "容量估算",
      "difficulty": 2,
      "type": "number",
      "prompt": "轉檔任務的整體期限是 300 秒，目前 p95 排隊要 45 秒、實際處理 210 秒、結果上傳 25 秒。還剩下幾秒可以留給其他步驟？",
      "answer": 20,
      "tolerance": 0.01,
      "explanation": "300 − 45 − 210 − 25 = 20 秒。設計期限預算時，排隊等待與最後交付的時間都要算進去。",
      "hint": "先把已知的三段耗時加起來。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-2",
      "chapter": "chapter-02",
      "lesson": "ch02-scalability",
      "skill": "容量估算",
      "difficulty": 2,
      "type": "number",
      "prompt": "程式中有 20% 的時間必須循序執行，其餘 80% 可以完美平行分給 4 台機器跑。根據 Amdahl 定律，整體的加速倍率是多少？",
      "answer": 2.5,
      "tolerance": 0.01,
      "explanation": "加速倍率 = 1 / (0.2 + 0.8 / 4) = 2.5 倍。無法平行的循序部分會限制整體的擴充上限。",
      "hint": "先算出加到 4 台機器後，原本的工作量還需要原本幾分之幾的時間。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-3",
      "chapter": "chapter-02",
      "lesson": "ch02-durability",
      "skill": "可靠性",
      "difficulty": 2,
      "type": "number",
      "prompt": "服務每秒接受 80 筆寫入，非同步副本的複寫延遲落後 4 秒。要是主區域連同還沒複寫出去的資料一起遺失，估計有多少筆已經回報成功的寫入會面臨遺失風險？",
      "answer": 320,
      "tolerance": 0.01,
      "explanation": "80 × 4 = 320 筆。這就是把寫入速率跟實際複寫落後時間串起來的風險估算。",
      "hint": "用每秒寫入筆數乘上還沒來得及複寫的時間窗口。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-4",
      "chapter": "chapter-02",
      "lesson": "ch02-references",
      "skill": "容量估算",
      "difficulty": 2,
      "type": "number",
      "prompt": "用 Little's law 檢視一份壓測報告：系統內平均處理中有 600 筆請求，完成率是每秒 200 筆，請問平均端到端耗時應該是多少秒？",
      "answer": 3,
      "tolerance": 0.01,
      "explanation": "W = L / λ = 600 / 200 = 3 秒。注意這三個數字必須取自同一段穩態觀測期間才準。",
      "hint": "把系統內平均停留的請求數，除以每秒完成率。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-5",
      "chapter": "chapter-03",
      "lesson": "ch03-references",
      "skill": "故障容量",
      "difficulty": 2,
      "type": "number",
      "prompt": "一個服務均勻部署在 4 個故障域，要求在任一個故障域整區停機後，剩下的機器還能撐住 3,000 req/s。原本每個故障域至少要有多少 req/s 的容量？",
      "answer": 1000,
      "tolerance": 0.01,
      "explanation": "少掉一個故障域後只剩 3 個可用，所以每域至少要有 3,000 ÷ 3 = 1,000 req/s 的容量。",
      "hint": "從故障後還活著的故障域數量反推回去。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-6",
      "chapter": "chapter-06",
      "lesson": "c06-thread-pool",
      "skill": "佇列與背壓",
      "difficulty": 2,
      "type": "number",
      "prompt": "一個執行緒池有 8 條 worker 執行緒，處理每件工作固定要 0.5 秒，忽略其他額外負擔。穩態下的最大處理率是每秒幾件？",
      "answer": 16,
      "tolerance": 0.01,
      "explanation": "每條執行緒每秒可做完 2 件，8 × 2 = 16 件／秒。就算把等待佇列拉長到無限大，也無法提高這個處理上限。",
      "hint": "先算單一條 worker 執行緒每秒能做完幾件。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-7",
      "chapter": "chapter-06",
      "lesson": "c06-big-compute",
      "skill": "效能與批次",
      "difficulty": 2,
      "type": "number",
      "prompt": "一個工作拆成 4 份平行執行的子任務，耗時分別是 10、12、15 與 80 秒，最後合併結果要花 5 秒。要等全部都做完才能交付結果，最早第幾秒可以交出成品？",
      "answer": 85,
      "tolerance": 0.01,
      "explanation": "平行階段的耗時卡在最慢的那個 80 秒，再加上最後 5 秒合併，一共 85 秒。",
      "hint": "全部合併之前，必須等最慢的那個子任務跑完。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-8",
      "chapter": "chapter-07",
      "lesson": "c07-time-series",
      "skill": "儲存與索引",
      "difficulty": 2,
      "type": "number",
      "prompt": "某個監控指標有 100 個 host、20 個 endpoint、5 種 status，而且每種組合都會出現。這樣最多會產生幾條時間序列？",
      "answer": 10000,
      "tolerance": 0.01,
      "explanation": "100 × 20 × 5 = 10,000 條。標籤維度越多或基數越高，儲存空間與查詢負擔就會這樣乘上去。",
      "hint": "把三個標籤各自的不同取值數量乘起來。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-9",
      "chapter": "chapter-07",
      "lesson": "c07-btree",
      "skill": "儲存與索引",
      "difficulty": 2,
      "type": "number",
      "prompt": "一棵理想滿載的 B+ tree，每個內部節點都有 100 個子節點，每個葉節點可以存 100 筆資料。從根節點走過兩條邊到達葉節點時，整棵樹共可存幾筆資料？",
      "answer": 1000000,
      "tolerance": 0.01,
      "explanation": "走兩條邊代表有根、內部、葉共三層，葉節點數量為 100² = 10,000 個，乘上每葉 100 筆就是 1,000,000 筆資料。",
      "hint": "先數清楚走過兩條邊後共有幾個葉節點，再乘以每個葉節點能存的筆數。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-10",
      "chapter": "chapter-07",
      "lesson": "c07-rocksdb",
      "skill": "儲存與索引",
      "difficulty": 2,
      "type": "number",
      "prompt": "應用程式每秒邏輯寫入 20 MB，實測底層系統的寫入放大倍率是 6，但儲存裝置的持續寫入極限只有 100 MB/s。為了維持穩態不積壓，至少還缺多少 MB/s 的寫入頻寬？",
      "answer": 20,
      "tolerance": 0.01,
      "explanation": "實際對磁碟的寫入量是 20 × 6 = 120 MB/s，已經超過硬體的 100 MB/s，短缺了 20 MB/s。長期跑下去會累積越來越重的 compaction 債務。",
      "hint": "先把邏輯寫入量乘上寫入放大倍率，換算成儲存裝置實際承受的寫入流量。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-11",
      "chapter": "chapter-08",
      "lesson": "c08-video-http",
      "skill": "資料分發",
      "difficulty": 2,
      "type": "number",
      "prompt": "有 10 萬人同時在線觀看平均碼率為 4 Mbit/s 的影片，忽略協定額外負擔，CDN 邊緣節點的總輸出頻寬是幾 Gbit/s？",
      "answer": 400,
      "tolerance": 0.01,
      "explanation": "100,000 × 4 ÷ 1,000 = 400 Gbit/s。若要進一步估原站出口頻寬，還得再乘上未命中快取的位元組比例。",
      "hint": "先算出總共有多少 Mbit/s，再除以 1,000 換算成 Gbit/s。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-12",
      "chapter": "chapter-08",
      "lesson": "c08-references",
      "skill": "資料分發",
      "difficulty": 2,
      "type": "number",
      "prompt": "事件串流每秒產生 50 個事件，重播日誌只保留最近 120 秒的資料。有個客戶端斷線 150 秒後才回來重連，至少有幾秒的事件已經超出保留範圍、補不回來了？",
      "answer": 30,
      "tolerance": 0.01,
      "explanation": "150 − 120 = 30 秒。一旦游標過期追不到歷史日誌，就得先拿一份完整快照，再從快照當下的版本接續串流。",
      "hint": "拿斷線總秒數跟日誌保留秒數比一下就知道了。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-13",
      "chapter": "chapter-11",
      "lesson": "ch11-real-world-partitioning",
      "skill": "分區與協調",
      "difficulty": 2,
      "type": "number",
      "prompt": "系統把資料切進 256 個固定邏輯桶，原本平均交給 8 台 worker 負責。現在擴充到 16 台 worker，平均每台要扛幾個桶？",
      "answer": 16,
      "tolerance": 0.01,
      "explanation": "256 ÷ 16 = 16 個桶。採用固定數量的邏輯桶，擴容時只需要搬移部分桶的所有權，不用重算所有 key 的雜湊規則。",
      "hint": "邏輯桶的總數不變，變動的只是來分攤的 worker 數量。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-14",
      "chapter": "chapter-11",
      "lesson": "ch11-consistent-hashing",
      "skill": "分區與協調",
      "difficulty": 2,
      "type": "number",
      "prompt": "在理想均勻且等權重的一致性雜湊環上，叢集從 4 台節點擴充到 5 台，新加入的那台節點預期會接手原本總資料量的百分之多少？",
      "answer": 20,
      "tolerance": 0.01,
      "explanation": "擴充成 5 台後，每台平均各占 1/5 = 20%，所以新節點大約接手 20% 的資料。實務上的均勻度還得看虛擬節點數量與 key 分佈是否偏斜。",
      "hint": "算一下新節點在擴充後的 5 台叢集裡占了多少份額。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-15",
      "chapter": "chapter-12",
      "lesson": "c12-system-overload",
      "skill": "佇列與背壓",
      "difficulty": 2,
      "type": "number",
      "prompt": "系統入口持續湧入 500 req/s 的流量，但後端處理能力只有 400 req/s。從空佇列開始撐了 120 秒後，佇列裡總共會積壓幾個請求？",
      "answer": 12000,
      "tolerance": 0.01,
      "explanation": "(500 − 400) × 120 = 12,000 個請求。在持續超載的情況下，單純把佇列開大隻會讓等待時間越來越長。",
      "hint": "算出每秒淨累積多少個請求，再乘上時間。留意題目給的單位與條件。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-16",
      "chapter": "chapter-13",
      "lesson": "c13-sync-async-clients",
      "skill": "容量估算",
      "difficulty": 2,
      "type": "number",
      "prompt": "非同步 client 每秒發出 1,000 個請求，每個請求平均等 2 秒才回覆，因此平均同時有 2,000 個請求處於處理中。如果每個在途請求的狀態要占 4 KiB 記憶體，總共會用掉幾 KiB？",
      "answer": 8000,
      "tolerance": 0.01,
      "explanation": "2,000 × 4 = 8,000 KiB。非同步 I/O 雖然省下了阻塞的執行緒，系統還是得為每個尚未完成的請求配置狀態記憶體。",
      "hint": "題目已經算出平均在途數量了，直接乘上每筆狀態的大小即可。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-17",
      "chapter": "chapter-13",
      "lesson": "c13-shuffle-sharding",
      "skill": "故障容量",
      "difficulty": 2,
      "type": "number",
      "prompt": "從 8 台機器中不重複選出 2 台作為某個租戶的專屬分片（shard），不計順序，共有多少種不同的配對組合？",
      "answer": 28,
      "tolerance": 0.01,
      "explanation": "C(8, 2) = 8 × 7 ÷ 2 = 28 種。就算不同租戶之間還是可能重疊到部分機器，同時被同一波故障波及的機率已經大幅下降。",
      "hint": "先算依序選兩台的排列數，再除以 2 把順序重複的配對消掉。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-18",
      "chapter": "chapter-18",
      "lesson": "c18-parallelism",
      "skill": "分散式訓練",
      "difficulty": 2,
      "type": "number",
      "prompt": "訓練叢集共有 64 張 GPU，設定 TP = 4、PP = 2，各平行群組互不重疊且沒有其他平行維度，請問 DP 是多少？",
      "answer": 8,
      "tolerance": 0.01,
      "explanation": "單份完整模型實例需要用到 TP × PP = 4 × 2 = 8 張 GPU，所以 DP = 64 ÷ 8 = 8。",
      "hint": "用總 GPU 數量除以跑一份模型所需的 GPU 數。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-19",
      "chapter": "chapter-19",
      "lesson": "c19-prefill-decode",
      "skill": "LLM 容量設計",
      "difficulty": 2,
      "type": "number",
      "prompt": "一次 LLM 生成任務的首字延遲 TTFT = 0.4 秒，吐出第一個 token 之後，每隔 0.025 秒再出下一個 token，整段回答總共輸出 101 個 tokens。請問端到端的總生成時間是多少秒？",
      "answer": 2.9,
      "tolerance": 0.01,
      "explanation": "0.4 + (101 − 1) × 0.025 = 2.9 秒。第一個 token 的時間已經算在 TTFT 裡了，後面只需要再等 100 次間隔。",
      "hint": "第一個 token 不需要再算一次間隔，所以間隔數量比總 token 數少 1。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-20",
      "chapter": "chapter-23",
      "lesson": "c23-multimodal",
      "skill": "容量估算",
      "difficulty": 2,
      "type": "number",
      "prompt": "一段 10 分鐘的影片以每秒 2 幀的速度取樣，每幀前處理需要 20 ms，目前只靠單一 worker 循序處理，先忽略影片解碼時間。全部處理完至少需要幾秒？",
      "answer": 24,
      "tolerance": 0.01,
      "explanation": "總共取出 10 × 60 × 2 = 1,200 幀，乘上每幀 0.020 秒等於 24 秒。實務上規劃影音管線時，還得另外加上解碼跟模型推論的時間。",
      "hint": "先把 10 分鐘換算成總共取樣幾幀，再注意毫秒跟秒的單位轉換。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-21",
      "chapter": "chapter-03",
      "lesson": "c03-multi-region",
      "skill": "故障容量",
      "difficulty": 2,
      "type": "number",
      "prompt": "資料庫主節點故障切換有四個步驟：偵測故障 20 秒、隔離舊主節點 10 秒、提升副本為主 25 秒、更新路由並重連 15 秒。若四步必須循序執行，RTO 是多少秒？",
      "answer": 70,
      "tolerance": 0.01,
      "explanation": "20 + 10 + 25 + 15 = 70 秒。只有確定能重疊平行執行的步驟，才能從這條關鍵路徑上扣除。",
      "hint": "把這串必須依序跑完的恢復步驟全部加起來。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-22",
      "chapter": "chapter-18",
      "lesson": "c18-nccl-topology",
      "skill": "分散式訓練",
      "difficulty": 2,
      "type": "number",
      "prompt": "有 8 個 rank 一起做 ring AllReduce，每個 rank 要同步的梯度大小 G 為 1 GB，有效網路頻寬 B 為 25 GB/s。用公式 2(p − 1)G / (pB) 來估算純頻寬傳輸耗時，答案是多少 ms？",
      "answer": 70,
      "tolerance": 0.01,
      "explanation": "代入公式：2 × 7 / 8 × 1 / 25 = 0.07 秒 = 70 ms。這裡採用十進位 GB，且先忽略每次通訊的啟動延遲。",
      "hint": "代入公式先算出幾秒，最後別忘了乘以 1,000 轉成毫秒。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-23",
      "chapter": "chapter-09",
      "lesson": "c09-consensus-quorum",
      "skill": "分區與協調",
      "difficulty": 2,
      "type": "number",
      "prompt": "一個採用多數派共識演算法的叢集共有 7 個投票節點，至少要有幾個彼此還能互相通訊的投票節點，才能順利達成多數決？",
      "answer": 4,
      "tolerance": 0.01,
      "explanation": "floor(7 / 2) + 1 = 4 個。如果網路切割後只剩 3 個節點，就湊不到過半數，無法形成投票多數。",
      "hint": "多數決的門檻必須嚴格大於總數的一半。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-24",
      "chapter": "chapter-09",
      "lesson": "c09-saga-outbox-cdc",
      "skill": "可靠訊息",
      "difficulty": 2,
      "type": "number",
      "prompt": "寫入交易同時寫進 outbox 表，每秒產生 120 個事件，但負責往外送的 CDC 元件每秒只能送出 80 個。如果持續 30 秒且原本沒有積壓，最後會積壓幾個事件？",
      "answer": 1200,
      "tolerance": 0.01,
      "explanation": "(120 − 80) × 30 = 1,200 個。後續還要保留大於每秒新流入量的處理能力，才能追平這段積壓。",
      "hint": "先算出每秒多累積下來幾個事件。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-25",
      "chapter": "chapter-03",
      "lesson": "c03-multi-region",
      "skill": "故障容量",
      "difficulty": 2,
      "type": "number",
      "prompt": "跨區域複寫的平均延遲落後 2.5 秒，主區域的寫入速率是每秒 400 筆。這段時間估計有多少筆寫入還沒送到異地副本？",
      "answer": 1000,
      "tolerance": 0.01,
      "explanation": "400 × 2.5 = 1,000 筆。想縮小災難時可能遺失的資料窗口，就得壓低複寫落後時間，或是把關鍵寫入改成跨區同步提交。",
      "hint": "拿寫入速率乘上還沒送到副本的時間長度。",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-50",
      "chapter": "chapter-24",
      "lesson": "c24-capstone-architecture",
      "skill": "LLM 容量設計",
      "difficulty": 2,
      "type": "choice",
      "prompt": "當訓練與模型排程器的控制面（control plane）暫時故障時，已經在線上提供推論服務的資料平面（data plane）應該怎麼設計？",
      "choices": [
        {
          "text": "每個 token 生成時都同步呼叫一次排程器",
          "feedback": "把即時推論的每個步驟都綁死在控制面上，控制面一掛，整條推論服務就跟著癱瘓。"
        },
        {
          "text": "馬上卸載所有已經載入記憶體的模型",
          "feedback": "控制面只是暫時連不上，直接把現有模型刪掉等於主動讓線上服務斷線。"
        },
        {
          "text": "保留最後驗證過的配置繼續服務，同時替配置設好有效期限與安全邊界",
          "feedback": "控制面管部署與設定，資料平面能靠已驗證的本機配置獨立撐過短暫斷線，才是標準的故障隔離。"
        }
      ],
      "answer": 2,
      "explanation": "控制面負責設定下發與部署管理，資料平面則要能在約定時間內靠本機快取獨立服務，千萬別把每次線上推論都綁在配置中心的可用性上。",
      "hint": "想一下，一個正在跑的推論請求，當下真的需要即時讀取哪些狀態？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-51",
      "chapter": "chapter-07",
      "lesson": "c07-mvcc-isolation",
      "skill": "儲存與索引",
      "difficulty": 2,
      "type": "choice",
      "prompt": "兩位值班醫師在同一個資料庫快照下都看到「目前還有人值班」，於是各自把自己的班別列改成休假並提交，結果最後變成都沒人值班。哪個修正能直接守住「至少一人值班」的規則？",
      "choices": [
        {
          "text": "把讀取副本擴充到十台",
          "feedback": "多開讀取副本只會增加讀取處理量，並無法協調兩個寫入交易去檢查同一條跨列規則。"
        },
        {
          "text": "先鎖住共同的班表主資料列再檢查，或改用 Serializable 隔離等級並搭配衝突重試",
          "feedback": "這個規則跨越兩筆不同的資料列，必須有共同的鎖定點或序列化衝突偵測，才能擋住 write skew。"
        },
        {
          "text": "在交易裡各自鎖住自己要改的那一列",
          "feedback": "兩個人修改的是不同列，各自鎖自己的列根本不會互斥，最後值班人數還是會歸零。"
        }
      ],
      "answer": 1,
      "explanation": "因為不變量跨越了兩筆不同資料列，只鎖單列擋不住 write skew，必須靠共同的協調鎖或 Serializable 隔離等級來偵測衝突。",
      "hint": "兩個交易必須在哪一個共同的檢查點上競爭或互鎖？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-52",
      "chapter": "chapter-09",
      "lesson": "c09-consensus-quorum",
      "skill": "分區與協調",
      "difficulty": 2,
      "type": "choice",
      "prompt": "一個 5 節點的 Raft 投票叢集因為網路切割分成 3 台與 2 台兩邊，而且兩邊都還能收到 client 的寫入請求。哪一邊的節點可以合法承諾新的提交？",
      "choices": [
        {
          "text": "擁有合法 leader 且日誌符合規則的那 3 個節點（多數側）",
          "feedback": "只有取得多數票且滿足協定安全條件的那一側才能提交；少數側必須拒絕寫入，才不會長出兩份互相衝突的歷史。"
        },
        {
          "text": "兩邊各自先提交，等網路恢復後再靠時間戳合併",
          "feedback": "兩邊各自提交會造成腦裂，產生互相矛盾的已提交紀錄；Raft 規定必須靠過半數投票才能保住單一歷史。"
        },
        {
          "text": "只要 2 個節點那一側的 CPU 比較快就可以",
          "feedback": "能不能形成多數看的是投票節點數，硬體跑得再快也無法把 2 票變成 5 票裡的多數。"
        }
      ],
      "answer": 0,
      "explanation": "Raft 要求寫入必須取得多數節點同意才能提交，少數側就算收得到請求也只能停止承諾寫入，避免腦裂出現兩份已提交歷史。",
      "hint": "兩個互不相交的群體，有可能同時各自湊到 5 台裡的 3 票嗎？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-53",
      "chapter": "chapter-09",
      "lesson": "c09-vector-clocks",
      "skill": "分區與協調",
      "difficulty": 2,
      "type": "choice",
      "prompt": "兩個資料版本的向量時鐘分別是 (3, 1) 與 (2, 2)，應該怎麼判讀它們的先後關係？",
      "choices": [
        {
          "text": "第一個版本分量總和比較大，所以它一定比較新",
          "feedback": "其實兩個向量的總和都是 4，而且就算總和不同，把各節點計數加起來也會弄丟各自獨立更新的因果資訊。"
        },
        {
          "text": "第二個版本的第二欄較大，所以它一定能完全取代第一個",
          "feedback": "第二個版本的第一欄是 2，比第一個的 3 還小，代表它還沒看過節點 A 上的第 3 次更新，不能直接覆蓋。"
        },
        {
          "text": "兩者互不支配、屬於並行版本，需要交由資料型態定義的規則來合併",
          "feedback": "第一欄 3 > 2、第二欄 1 < 2，兩邊各有領先，沒有誰完全涵蓋誰，必須靠應用層邏輯或資料型態規則來合併。"
        }
      ],
      "answer": 2,
      "explanation": "比較向量時鐘要逐欄檢查大小。這兩個版本各有分量較大，互不支配，代表是並行產生的衝突版本，必須依資料型態定義的規則合併。",
      "hint": "把兩個向量的每一個分量分開逐項比大小看看。",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-54",
      "chapter": "chapter-09",
      "lesson": "c09-saga-outbox-cdc",
      "skill": "可靠訊息",
      "difficulty": 2,
      "type": "choice",
      "prompt": "訂單與 outbox 事件已經在同一個資料庫交易中提交成功，CDC 元件把訊息發出去之後，還沒來得及保存讀取游標就當機了。重啟恢復時，消費端必須準備好面對什麼狀況？",
      "choices": [
        {
          "text": "所有訂單都會自動獲得全域的 exactly-once 保證",
          "feedback": "CDC 沒存到游標，重啟後會從上一個已存的位置再重送一次，消費端還是會收到重複訊息。"
        },
        {
          "text": "同一個 event_id 可能會被重送，消費端要透過原子去重回傳既有結果",
          "feedback": "Outbox 確保了資料庫提交跟事件產生的一致性，但 CDC 重播還是可能重送同一筆，所以消費端得靠穩定的 event_id 去重。"
        },
        {
          "text": "那筆訂單的資料庫交易一定會跟著回滾",
          "feedback": "訂單跟 outbox 早就 commit 進資料庫了，後面 CDC 程序當機不會撤銷那筆交易。"
        }
      ],
      "answer": 1,
      "explanation": "Outbox 模式解決的是寫入與發事件之間的一致性，但 CDC 重啟重播仍會造成重複送達，因此消費端依然要依賴穩定的 event_id 做好去重。",
      "hint": "檢查當機前哪一步已經寫死，哪一步還沒來得及存檔？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-55",
      "chapter": "chapter-04",
      "lesson": "c04-schema-evolution",
      "skill": "可靠訊息",
      "difficulty": 2,
      "type": "choice",
      "prompt": "系統準備把欄位名稱從 full_name 改成 display_name，過渡期間新舊版服務會同時在線上跑，而且必須支援隨時回退。最安全的上線順序是什麼？",
      "choices": [
        {
          "text": "先加上可選的新欄位並讓讀取相容兩者，接著回填與雙寫，等舊版完全退場後再移除舊欄位",
          "feedback": "這就是 Expand-Migrate-Contract 流程，讓新舊讀寫端在過渡期都能互通，等確定不會回退或重播歷史資料後再刪舊欄位。"
        },
        {
          "text": "直接刪掉 full_name，要求所有前後端服務同時更新",
          "feedback": "滾動發布期間舊版程式還在讀 full_name，直接刪欄位會讓線上一片報錯，真要回退時也沒辦法救。"
        },
        {
          "text": "直接把舊欄位的傳輸編號拿來改成新語意",
          "feedback": "歷史資料還是照舊編號解碼，硬改欄位語意會讓新舊程式把同一筆資料讀成完全不同的意思。"
        }
      ],
      "answer": 0,
      "explanation": "透過 Expand-Migrate-Contract 三階段演進，先相容再雙寫遷移，最後才安全清理舊欄位，確保整個過渡期跟回退窗口都能無痛運作。",
      "hint": "想一想，在滾動更新與可能需要回退的這段時間裡，線上同時存在哪些版本？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-56",
      "chapter": "chapter-16",
      "lesson": "c16-rbac-abac",
      "skill": "安全與授權",
      "difficulty": 2,
      "type": "choice",
      "prompt": "兩個不同租戶的使用者角色都是 editor，結果系統的文件快取只拿 document_id 當成 cache key。最關鍵的修正是什麼？",
      "choices": [
        {
          "text": "把其中一方的角色名稱改為 super_editor",
          "feedback": "改角色名字並沒有把文件屬於哪個租戶，以及當下有沒有權限這件事納入判斷。"
        },
        {
          "text": "只在前端畫面上把那份文件的按鈕藏起來",
          "feedback": "只要繞過 UI 直接打 API 或剛好命中共用快取，一樣拿得到別家資料，授權一定要在後端把關。"
        },
        {
          "text": "在查詢與快取鍵都納入伺服器驗證過的租戶與授權版本，回傳前先檢查 ACL 或屬性",
          "feedback": "單靠 RBAC 的角色名稱切不出跨租戶邊界，必須用 ABAC 或 ACL 針對當下身分跟資源做檢查，快取也要維持隔離。"
        }
      ],
      "answer": 2,
      "explanation": "RBAC 角色本身不含資源歸屬邊界，後端每次存取前都必須依據伺服器確認的租戶與最新 ACL 或屬性做判斷，快取鍵也不能漏掉這些隔離維度。",
      "hint": "同一個「editor」角色，難道就能跨去讀別家公司的文件嗎？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-57",
      "chapter": "chapter-07",
      "lesson": "c07-mvcc-isolation",
      "skill": "儲存與索引",
      "difficulty": 2,
      "type": "choice",
      "prompt": "PostgreSQL 在 Serializable 隔離等級下執行交易時遇到 serialization_failure 錯誤，正確的重試單位應該是什麼？",
      "choices": [
        {
          "text": "忽略這個錯誤，直接對外回傳成功",
          "feedback": "資料庫已經把這筆交易中止回滾了，硬回成功會讓使用者以為變更生效，實際上根本沒存進去。"
        },
        {
          "text": "從頭重跑整個交易，包含重新讀取資料並重算決策",
          "feedback": "遇到衝突代表當初讀到的快照前提已經被別人改掉了，必須整筆交易重來、用最新狀態重新判斷。"
        },
        {
          "text": "只重送最後一句 UPDATE，沿用剛剛查出來的舊結果",
          "feedback": "既然發生序列化衝突，代表之前查到的資料已經過時，只重送 UPDATE 會把錯誤的舊決策寫進資料庫。"
        }
      ],
      "answer": 1,
      "explanation": "Serializable 衝突代表原交易快照上的邏輯假設已不成立，唯一正確的處理方式是從頭重跑整筆交易，根據新快照重新計算決策。",
      "hint": "既然是「可序列化」衝突，代表哪一次讀取所依賴的前提已經失效了？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-58",
      "chapter": "chapter-09",
      "lesson": "c09-vector-clocks",
      "skill": "分區與協調",
      "difficulty": 2,
      "type": "choice",
      "prompt": "已知兩個向量時鐘版本分別為 X = (2, 1) 與 Y = (2, 3)，哪一個因果關係的判斷正確？",
      "choices": [
        {
          "text": "X 是 Y 的因果前身，因為 Y 的每一項都不小於 X",
          "feedback": "Y 的每個分量都大於或等於 X，且至少有一項嚴格較大，代表 Y 完全包含了 X 並在其後更新。"
        },
        {
          "text": "兩者一定屬於並行衝突，因為兩個向量沒有完全相等",
          "feedback": "向量不相等也可能有先後因果；只要其中一方逐項都不小於另一方，就分得出前後繼承關係。"
        },
        {
          "text": "X 比較新，因為第一項兩者相等",
          "feedback": "第一項都是 2 只代表第一個節點期間沒有新寫入，但第二項 Y 已經前進到 3，所以是 Y 較晚。"
        }
      ],
      "answer": 0,
      "explanation": "只要 Y 的所有分量都大於等於 X 且至少有一項嚴格大於，就代表 Y 支配 X（X 發生在 Y 之前）。相等的分量不會影響其他維度往前推進因果。",
      "hint": "檢查一下，有沒有任何一個位置是 Y 比 X 小的？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-59",
      "chapter": "chapter-04",
      "lesson": "c04-schema-evolution",
      "skill": "可靠訊息",
      "difficulty": 2,
      "type": "choice",
      "prompt": "Protobuf 規格裡已經把欄位編號 7 刪掉了，下一版要新增一個完全不同的欄位，編號應該怎麼選？",
      "choices": [
        {
          "text": "直接重複使用編號 7，這樣編碼後的二進位訊息比較小",
          "feedback": "直接沿用舊編號會讓新舊版互通時，把歷史資料裡的欄位 7 誤認成新欄位，造成資料錯亂。"
        },
        {
          "text": "所有新欄位都統一用編號 7",
          "feedback": "同一份訊息裡不同欄位必須有各自唯一的編號，撞號了根本無法解碼。"
        },
        {
          "text": "把 7 標記為 reserved 保留起來，新欄位改用從沒用過的編號",
          "feedback": "Protobuf 在傳輸時只認編號不認欄位名稱，把刪掉的編號列為 reserved 才能防止未來誤用撞號。"
        }
      ],
      "answer": 2,
      "explanation": "二進位傳輸格式靠欄位編號識別資料，重用已刪除的編號會讓舊訊息被錯誤解碼，因此必須加上 reserved 保護，新欄位一律開新編號。",
      "hint": "歷史留下來的二進位序列化資料，當初是靠什麼來認得各個欄位的？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-60",
      "chapter": "chapter-16",
      "lesson": "c16-rbac-abac",
      "skill": "安全與授權",
      "difficulty": 2,
      "type": "choice",
      "prompt": "文件 ACL 權限撤銷已經提交成功，但答案快取裡還留著這份文件的舊結果。如果要讓接下來的讀取立刻反映最新權限，該怎麼設計？",
      "choices": [
        {
          "text": "只靠 prompt 要求模型不要提到敏感字眼",
          "feedback": "未授權資料都已經進到處理管線了，靠文字過濾根本無法落實存取權限控管。"
        },
        {
          "text": "回傳快取結果前先確認最新權限政策與版本，遭撤銷者直接拒絕並清理衍生副本",
          "feedback": "就算命中快取也不能跳過當下的授權檢查，搭配權限版本號還能協助精準失效與除錯。"
        },
        {
          "text": "什麼都不做，只等所有快取的 TTL 自然到期",
          "feedback": "在 TTL 到期之前，被撤銷權限的人還是能從快取讀到內容，沒辦法滿足「立即生效」的要求。"
        }
      ],
      "answer": 1,
      "explanation": "授權檢查一定要放在資料回傳前的最後防線，就算快取命中也不能略過目前的權限狀態；加上版本號更能快速清掉過期的衍生快取。",
      "hint": "快取結果拿出來交給使用者之前，是不是又跨過了一次授權邊界？",
      "minutes": 3
    },
    {
      "id": "sd-review-number-26",
      "chapter": "chapter-18",
      "lesson": "c18-nccl-topology",
      "skill": "分散式訓練",
      "difficulty": 2,
      "type": "number",
      "prompt": "訓練每一步的純計算時間是 100 ms、通訊時間是 70 ms，透過非同步重疊技術，每步有 50 ms 的通訊能跟計算同時進行。請問實際的單步總耗時是多少 ms？",
      "answer": 120,
      "tolerance": 0.01,
      "explanation": "100 + 70 − 50 = 120 ms。評估重疊成效時，要看的是真正暴露在關鍵路徑上、沒被計算蓋掉的那段通訊時間。",
      "hint": "重疊同時跑的那 50 ms 只要算一次就好，別重複加總。",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-1",
      "chapter": "chapter-01",
      "lesson": "ch01-who-will-benefit",
      "skill": "需求與驗收",
      "difficulty": 2,
      "type": "choice",
      "prompt": "把原本單機執行的上傳 API 擴充成多台 worker 共同處理後，哪些狀態必須搬出單機程序記憶體，新接手的 worker 才接得上未完成的工作？",
      "choices": [
        {
          "text": "任務 ID、已完成步驟、結果存放位置與目前工作持有世代",
          "feedback": "有了這些持久化資訊，新接手的 worker 才能知道做到哪裡，也能擋掉過期持有者的舊寫入。"
        },
        {
          "text": "只有 HTTP access log",
          "feedback": "Access log 只記了當初收過什麼請求，看不出任務內部執行到哪一步或結果放哪裡。"
        },
        {
          "text": "只保存機器 CPU 使用率",
          "feedback": "CPU 使用率只是硬體監控指標，完全無法用來重建任何業務進度。"
        }
      ],
      "answer": 0,
      "explanation": "新接手的 worker 必須能查到任務做到哪一步、結果存在哪裡，並靠持有世代擋掉過期的舊 worker；單靠 access log 或 CPU 監控都無法恢復業務狀態。",
      "hint": "如果換一台全新的 worker 接手，它需要哪些資訊才能知道前面做到哪裡？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-2",
      "chapter": "chapter-01",
      "lesson": "ch01-references",
      "skill": "需求與驗收",
      "difficulty": 2,
      "type": "choice",
      "prompt": "你讀到一篇文章寫說「改成非同步架構可以提高處理量」，現在想套用到轉檔服務上。哪個實驗設計最能驗證這個說法到底有沒有效？",
      "choices": [
        {
          "text": "只比較改版前後的程式碼行數",
          "feedback": "程式碼行數跟實際效能與處理量無關，沒辦法驗證架構改造的成效。"
        },
        {
          "text": "只量測 HTTP 202 回覆速度變快多少",
          "feedback": "HTTP 202 只量到「收單」那一步變快，後面的轉檔任務說不定全部卡在佇列裡沒動。"
        },
        {
          "text": "固定輸入工作量與流量，完整量測實際完成率、排隊時間、在途資源與錯誤率",
          "feedback": "把整個端到端交付過程都量進來，才看得出效能瓶頸是真的解決了，還是只是從 API 移到佇列跟 worker。"
        }
      ],
      "answer": 2,
      "explanation": "驗證非同步架構不能只看 API 收單回 202 有多快，必須在相同流量下追蹤端到端的完成率、排隊延遲與資源消耗，才能看清瓶頸是不是真的改善了。",
      "hint": "從使用者最後真正拿到轉檔結果的整條路徑來設計量測指標。",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-3",
      "chapter": "chapter-02",
      "lesson": "ch02-functional-requirements",
      "skill": "需求與驗收",
      "difficulty": 2,
      "type": "choice",
      "prompt": "任務「回報完成」跟使用者「送出取消」這兩個請求剛好同時發生，要怎麼設計才能確保兩個處理器最後看到一致的結果？",
      "choices": [
        {
          "text": "規定最後到達的 HTTP 請求一律直接覆寫資料庫",
          "feedback": "無條件覆寫會讓狀態在完成跟取消之間反覆覆蓋，外部看到的事實會互相打架。"
        },
        {
          "text": "用版本號對狀態機做條件式更新，只允許符合規則的狀態轉移成功提交",
          "feedback": "明確定義好 running → completed 或 running → cancelled，讓 CAS 成功的那一方決定最終狀態，失敗者就回傳該終態。"
        },
        {
          "text": "兩邊都對外回傳 success，交給前端畫面自己決定怎麼顯示",
          "feedback": "後端資料已經不一致了，把問題丟給前端只會讓不同頁面看到不同結果。"
        }
      ],
      "answer": 1,
      "explanation": "把狀態轉移定義成嚴謹的狀態機（running → completed 或 running → cancelled），並透過版本條件式更新（CAS）搶下唯一的終態；沒搶贏的一方就讀取並回傳最新結果。",
      "hint": "把兩個並行請求的競爭，收斂成一次受條件保護的原子狀態轉移。",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-4",
      "chapter": "chapter-02",
      "lesson": "ch02-fault-tolerance-resilience-reliability",
      "skill": "可靠性",
      "difficulty": 2,
      "type": "choice",
      "prompt": "原本持有租約的 worker 因為停頓過久導致租約過期，新 worker 已經接手執行；偏偏舊 worker 稍後恢復運作又想寫入。該怎麼擋住舊 worker 覆寫新結果？",
      "choices": [
        {
          "text": "儲存端每次寫入都比對單調遞增的 fencing token，只接受最新世代",
          "feedback": "新 worker 接手時會拿到更大的世代編號，儲存端只要拒絕舊 token，就能在最後關頭擋掉過期寫入。"
        },
        {
          "text": "讓舊 worker 在寫入前先檢查一下本機時間就夠了",
          "feedback": "單靠舊 worker 自律太危險了，檢查完本機時間後還是可能發生長暫停或網路延遲，封包晚到一樣會蓋壞資料。"
        },
        {
          "text": "所有 worker 共用同一個固定的驗證 token",
          "feedback": "大家拿同一把鑰匙，儲存端根本分不出誰是上一任過期持有者、誰是現任合法持有者。"
        }
      ],
      "answer": 0,
      "explanation": "必須由新 worker 取得更高的 fencing token 世代，並由最後真正寫入資料的儲存端來檢查比對；只靠舊 worker 自己看本機時鐘，遇到長暫停或網路延遲還是會出漏洞。",
      "hint": "誰才有能力在資料寫下去的最後一刻，把過期的持有者攔下來？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-5",
      "chapter": "chapter-02",
      "lesson": "ch02-consistency",
      "skill": "可靠性",
      "difficulty": 2,
      "type": "choice",
      "prompt": "使用者剛改完顯示名稱，重新整理卻又讀到讀取副本裡的舊名稱。如果要保證 read-your-writes（讀到自己剛寫入的資料），哪種做法直接可行？",
      "choices": [
        {
          "text": "只要把讀取副本的 CPU 加倍，就一定看得到新值",
          "feedback": "副本複寫延遲通常卡在網路傳輸與日誌套用順序，單純加 CPU 無法消除非同步複寫的時間差。"
        },
        {
          "text": "讓客戶端不停隨機重試讀取，直到讀到新名字為止",
          "feedback": "這等於在碰運氣，不但浪費大量請求，在負載高時一樣很容易讀到舊資料。"
        },
        {
          "text": "寫入成功時記下已提交的版本號，之後讀取時確認副本追到該版本，否則直接導回主節點",
          "feedback": "把剛寫入的版本號當成讀取的最低門檻，副本沒追上就等一下或改查主節點，就能保證不會看到舊資料倒退。"
        }
      ],
      "answer": 2,
      "explanation": "把使用者剛提交的寫入版本號帶在請求或 session 上，當作讀取時必須滿足的最低版本線；只要副本進度落後於這個版本，就短暫等待或直接路由到主節點讀取。",
      "hint": "試著把這次讀取「至少要新到哪一個版本」明確傳遞下去。",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-6",
      "chapter": "chapter-02",
      "lesson": "ch02-maintainability-security-cost",
      "skill": "需求與驗收",
      "difficulty": 2,
      "type": "choice",
      "prompt": "某個大客戶的報表任務把所有共用的 worker 都吃光了，連帶害其他租戶的正常查詢變慢。哪個方案能同時處理好資源隔離與成本歸屬？",
      "choices": [
        {
          "text": "只拿全系統的平均 CPU 使用率來平攤帳單",
          "feedback": "平均攤帳單既沒限制大客戶占滿機器，也沒把各自造成的資源浪費分算清楚。"
        },
        {
          "text": "針對各租戶設定同時處理數與資源預算上限，並分開量測每個成功工作的實際成本",
          "feedback": "設好租戶配額能把單一吵鬧鄰居關在預算內，同時把重試和失敗耗費算進各租戶的單位成功成本，帳目才清楚。"
        },
        {
          "text": "把所有租戶的工作全塞進一個更大的無界佇列",
          "feedback": "無界佇列只會讓大租戶的任務越排越長，把其他租戶的請求通通卡在後面逾時。"
        }
      ],
      "answer": 1,
      "explanation": "要解決資源搶占問題，必須依租戶邊界設定同時執行數與資源配額，並且把失敗跟重試燒掉的算力計入該租戶每筆成功工作的成本裡。",
      "hint": "現在大家是在哪一個身分邊界上搶資源？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-7",
      "chapter": "chapter-02",
      "lesson": "ch02-summary-system-requirements",
      "skill": "需求與驗收",
      "difficulty": 2,
      "type": "choice",
      "prompt": "拿到的需求規格只寫了「系統要快速、可靠、便宜」這幾個字。在開始比較各種架構方案之前，最該先補齊哪一項資訊？",
      "choices": [
        {
          "text": "具體的目標流量、延遲分位數、成功定義、故障容忍範圍與每月預算上限",
          "feedback": "有了這些可量化的指標，特別是正常期與故障期各自要守住的服務水準，才能客觀比出不同架構誰達標。"
        },
        {
          "text": "先拍板要用哪五種特定的雲端託管服務",
          "feedback": "連流量規模跟延遲要求都不知道就急著選工具，很容易過度設計或買錯規格。"
        },
        {
          "text": "把那三個形容詞各自擴寫成一百字的願景說明",
          "feedback": "字寫得再漂亮還是無法驗收，工程架構需要的是邊界條件跟明確數字。"
        }
      ],
      "answer": 0,
      "explanation": "形容詞沒辦法拿來設計系統，動工前一定要把需求轉成具體的量化指標：流量多少、延遲上限、什麼叫成功、允許哪種故障以及預算天花板在哪。",
      "hint": "哪些具體數字能讓兩個架構方案直接分出「達標」或「不達標」？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-8",
      "chapter": "chapter-04",
      "lesson": "c04-sync-async",
      "skill": "可靠訊息",
      "difficulty": 2,
      "type": "choice",
      "prompt": "非同步 API 已經先回傳 202 與 job_id，但後端 worker 在執行過程中失敗了。客戶端要怎麼拿到明確且能接續處理的結果？",
      "choices": [
        {
          "text": "既然收過 202 就代表處理完成，後端不必再更新狀態",
          "feedback": "202 只代表任務收進去了，任務最後成功還是失敗、失敗原因為何，客戶端根本無從得知。"
        },
        {
          "text": "呆呆守著原本那條已經關閉的 HTTP 連線等結果自己出現",
          "feedback": "HTTP 回傳 202 後那次請求週期就結束了，連線不可能憑空自己再吐結果回來。"
        },
        {
          "text": "提供用 job_id 查詢持久狀態的端點，清楚回傳錯誤原因與是否可重試",
          "feedback": "非同步契約一定要有可查詢的最終狀態；就算有回呼通知，也得保留查詢端點來補救漏送。"
        }
      ],
      "answer": 2,
      "explanation": "設計非同步 API 時，拿到 202 與 job_id 只是起點，必須提供持久化且可查詢的任務狀態端點（就算搭配 webhook 回呼，也少不了查詢介面當保底），才能在失敗時告訴客戶端原因與下一步。",
      "hint": "回完 202 之後，客戶端手上唯一握著哪個追蹤線索？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-9",
      "chapter": "chapter-04",
      "lesson": "c04-messaging-patterns",
      "skill": "可靠訊息",
      "difficulty": 2,
      "type": "choice",
      "prompt": "同一筆事件進來後，需要分別觸發寄信、更新搜尋索引、計費這三種功能各做一次，而且每種功能背後都有 3 台 worker。訊息佇列應該怎麼配置？",
      "choices": [
        {
          "text": "讓 broker 隨機挑其中一個功能來處理就好",
          "feedback": "這樣每次事件都只會做三件事裡的其中一件，另外兩個功能完全漏掉。"
        },
        {
          "text": "三種功能各自建立獨立的訂閱或 consumer group，同一個 group 內的 3 台 worker 再分工搶工作",
          "feedback": "功能之間走發布／訂閱確保每個人都收到一份；同一功能內部則走工作佇列，讓 3 台機器分攤不重複做。"
        },
        {
          "text": "把全部 9 台 worker 全部放進同一個 consumer group 搶同一份訊息",
          "feedback": "同一份訊息只會被 9 台裡面的某 1 台拿走，其他兩種功能永遠收不到這筆事件。"
        }
      ],
      "answer": 1,
      "explanation": "這裡混用了兩種模式：不同業務功能之間需要扇出複製（pub/sub，每種功能各拿一份），而同一種功能的 3 台 worker 之間則是競爭消費（同一個 consumer group 內分攤工作）。",
      "hint": "先分清楚：是「每種功能」都要拿一份，還是「每台機器」都要拿一份？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-10",
      "chapter": "chapter-04",
      "lesson": "c04-network-protocols",
      "skill": "可靠訊息",
      "difficulty": 2,
      "type": "choice",
      "prompt": "TCP 層已經確認封包位元組都送達伺服器了，但緊接著這筆付款 RPC 還是等到了逾時。最合理的後續處理是什麼？",
      "choices": [
        {
          "text": "拿原本的操作 ID 去查詢交易狀態，或執行冪等重試來確認結果",
          "feedback": "底層 TCP ACK 只保證封包到對面網卡，完全看不出應用層交易有沒有 commit，只能靠穩定的操作 ID 去查或安全重試。"
        },
        {
          "text": "直接當成付款失敗，馬上換一個新 ID 再重新扣一次款",
          "feedback": "萬一剛剛那筆其實已經在後端扣成功、只是回傳封包掉了，換新 ID 再送一次就直接雙重扣款了。"
        },
        {
          "text": "既然封包都送到了，就直接認定交易已成功並安排出貨",
          "feedback": "伺服器收到封包後可能在驗證或寫資料庫時當機了，沒拿到應用層的確認前絕不能當作交易成功。"
        }
      ],
      "answer": 0,
      "explanation": "傳輸層（TCP）的送達確認只代表封包有送到對方的作業系統緩衝區，後端業務交易到底有沒有寫進資料庫還是未知數。遇到 RPC 逾時，必須拿原本的操作 ID 向後端查詢或做冪等重試。",
      "hint": "TCP 層的確認跟業務交易是否完成，兩者講的是同一件事嗎？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-11",
      "chapter": "chapter-04",
      "lesson": "c04-encoding",
      "skill": "可靠訊息",
      "difficulty": 2,
      "type": "choice",
      "prompt": "舊版 reader 會自動忽略不認識的新欄位，現在新版 writer 要在事件裡多加一個可選的 currency 欄位。正式上線前最該測好哪一組相容性？",
      "choices": [
        {
          "text": "只測試新版 reader 能不能讀懂新版事件",
          "feedback": "滾動發布過程中會同時存在新舊版本，只測「新讀新」完全抓不到版本交錯時的相容問題。"
        },
        {
          "text": "只測試事件的 JSON 語法能不能被正常 parse",
          "feedback": "語法合法不代表業務欄位處理正確，還得確認讀不到欄位時的預設邏輯對不對。"
        },
        {
          "text": "同時測試「新版 reader 讀舊事件」與「舊版 reader 讀新事件」，並驗證歷史重播與預設值行為",
          "feedback": "雙向相容測試才能涵蓋滾動發布跟重播歷史資料的場景，同時確保缺欄位時的預設值符合業務語意。"
        }
      ],
      "answer": 2,
      "explanation": "線上滾動更新與歷史事件重播一定會遇上新舊版本混跑的過渡期，因此上線前必須把向前相容（舊讀新）與向後相容（新讀舊）兩個方向連同預設值邏輯一起測完。",
      "hint": "想像一下滾動部署到一半、舊版服務還沒全部下線的那段時間會發生什麼事。",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-12",
      "chapter": "chapter-05",
      "lesson": "c05-deduplication-cache",
      "skill": "可靠訊息",
      "difficulty": 2,
      "type": "choice",
      "prompt": "同一個冪等鍵再次送過來重試，但這次 payload 裡的扣款金額卻從 100 改成 1,000，伺服器應該怎麼回應？",
      "choices": [
        {
          "text": "把兩筆金額加起來扣 1,100",
          "feedback": "這樣不但違反冪等性，還憑空製造出一筆誰都沒要求過的金額。"
        },
        {
          "text": "明確拒絕同鍵不同內容的請求，並回傳衝突錯誤",
          "feedback": "同一個冪等鍵只能代表同一個業務意圖；只有 payload 一模一樣才回傳既有結果，內容變了就該直接攔下報錯。"
        },
        {
          "text": "直接扣 1,000 元，順便蓋掉之前的交易結果",
          "feedback": "默默覆寫會掩蓋客戶端重複使用鍵值的嚴重 Bug，讓系統的扣款紀錄完全錯亂。"
        }
      ],
      "answer": 1,
      "explanation": "冪等鍵綁定的是單一固定的業務意圖。後端在比對冪等鍵時，應該一併檢查請求的 payload 內容：完全相同才直接回傳快取結果；鍵同但內容不同，則必須當成衝突拒絕。",
      "hint": "同一個識別鍵現在還代表原本那個一模一樣的業務動作嗎？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-13",
      "chapter": "chapter-06",
      "lesson": "c06-full-empty",
      "skill": "佇列與背壓",
      "difficulty": 2,
      "type": "choice",
      "prompt": "系統佇列已經滿載，新進來的請求肯定沒辦法在期限內處理完，入口層應該怎麼回應才算合理？",
      "choices": [
        {
          "text": "在接受進佇列之前就直接回覆可重試的拒絕並附上等待建議，保護已經收下的工作",
          "feedback": "一旦把工作收進來就等於承諾要處理；既然確定來不及了，在門口直接拒絕並引導客戶端退避重試，才能保住系統裡現有請求的成功率。"
        },
        {
          "text": "先對外回傳成功，背後再把請求默默丟掉",
          "feedback": "對客戶端撒謊回傳成功卻沒處理，會直接造成無聲的資料遺失，是最糟糕的處理方式。"
        },
        {
          "text": "把佇列改成無界，繼續無限配置記憶體塞進去",
          "feedback": "無界佇列最終只會讓全部請求一起排到逾時，甚至把整個服務的記憶體吃光。"
        }
      ],
      "answer": 0,
      "explanation": "答應收下請求就是對使用者的承諾。當系統已經確認沒辦法在期限內消化新流量時，入口就應該在承諾之前果斷拒絕，並回傳重試建議，把資源留給已經在跑的工作。",
      "hint": "容量檢查應該放在「承諾成功之前」還是「承諾成功之後」？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-14",
      "chapter": "chapter-06",
      "lesson": "c06-start-simple",
      "skill": "佇列與背壓",
      "difficulty": 2,
      "type": "choice",
      "prompt": "有兩個 worker 同時去 jobs 資料表撈 pending 狀態的工作，怎麼做才能避免兩邊都以為自己搶到同一筆任務？",
      "choices": [
        {
          "text": "先 SELECT 查出工作，過十秒後再無條件 UPDATE 成 running",
          "feedback": "SELECT 跟 UPDATE 分開執行中間有一大段空窗期，兩台機器都會同時查到同一筆 pending 然後雙雙覆寫成 running。"
        },
        {
          "text": "只要每台 worker 的主機名稱設定成不一樣就夠了",
          "feedback": "名稱不同還是會搶到同一列資料，沒有原子性的領取操作一樣會重複執行。"
        },
        {
          "text": "在同一個資料庫交易內原子鎖定並領取任務，同時寫入租約期限與世代版本",
          "feedback": "把查詢跟搶占包進原子鎖定（例如資料庫支援的跳過已鎖列寫法）才能防止重複領取，租約跟世代則用來支援當機後的接手。"
        }
      ],
      "answer": 2,
      "explanation": "讀取任務跟標記所有權必須合為一個原子操作（例如搭配資料庫支援的鎖定跳過已鎖列方式），並加上租約時間與世代版本，才能同時解決搶重複與 worker 當機接手的問題。",
      "hint": "分開做「讀取」跟「取得所有權」之間，藏了一段競爭空窗期。",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-15",
      "chapter": "chapter-06",
      "lesson": "c06-blocking-producer-consumer",
      "skill": "佇列與背壓",
      "difficulty": 2,
      "type": "choice",
      "prompt": "在多執行緒程式中，condition variable 把等待中的 consumer 喚醒後，為什麼標準寫法會用 while 迴圈重新檢查佇列是否仍有資料？",
      "choices": [
        {
          "text": "用 while 只是為了順便降低 CPU 頻率",
          "feedback": "while 檢查是為了保證並行邏輯正確，跟調整硬體 CPU 頻率毫無關係。"
        },
        {
          "text": "因為可能發生假喚醒，或是醒來搶到鎖之前工作已經被別的 consumer 拿走了",
          "feedback": "被喚醒只代表可以重新去搶鎖、看狀態，真正能不能取資料，還是得看搶到鎖當下佇列裡到底有沒有東西。"
        },
        {
          "text": "只要收到喚醒通知，系統就保證佇列一定永久保持非空",
          "feedback": "系統不會幫你保留那筆資料直到你醒來拿取，其他搶先一步拿到鎖的執行緒隨時可能把它取走。"
        }
      ],
      "answer": 1,
      "explanation": "收到喚醒通知並不保證條件依然成立：除了系統可能出現假喚醒，從喚醒到重新取得鎖之間，資料也可能早被其他 consumer 搶先抽走，所以一定要用 while 重新確認。",
      "hint": "從「送出喚醒通知」到「真正搶到鎖去看共享狀態」這中間，可能會發生什麼事？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-16",
      "chapter": "chapter-07",
      "lesson": "c07-learning-goals",
      "skill": "儲存與索引",
      "difficulty": 2,
      "type": "choice",
      "prompt": "應用程式呼叫 write() 回傳成功後，下一秒機器就斷電了。如果想確認這筆資料提交後真的救得回來，最關鍵要追問的問題是什麼？",
      "choices": [
        {
          "text": "對應的提交紀錄是否已經真正通過持久化邊界",
          "feedback": "寫進作業系統的 page cache 就回傳成功，跟真正刷寫到非揮發性磁碟是兩回事；資料保不保得住全看 WAL 或資料檔有沒有完成持久化。"
        },
        {
          "text": "原本程式裡的記憶體 buffer 有沒有把成功字樣印出來",
          "feedback": "記憶體裡印得出成功字樣只表示執行流程跑過了，機器一斷電，還沒進磁碟的資料一樣憑空消失。"
        },
        {
          "text": "重啟後第二次讀取同一筆資料是不是有變快",
          "feedback": "第二次讀取變快通常只是因為剛讀進快取，跟斷電前那筆寫入到底有沒有安全存進磁碟沒有關係。"
        }
      ],
      "answer": 0,
      "explanation": "系統呼叫 write() 成功通常只代表資料交給了作業系統的 page cache，還沒真正寫入磁碟。要能從斷電中恢復，關鍵在於確認提交紀錄確實通過了 WAL 或資料檔所需的持久化邊界。",
      "hint": "把電源拔掉之後，電腦裡哪一層儲存空間的資料還會留著？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-17",
      "chapter": "chapter-07",
      "lesson": "c07-simple-kv",
      "skill": "儲存與索引",
      "difficulty": 2,
      "type": "choice",
      "prompt": "一個 append-only 的 KV 儲存日誌裡，依序寫入了 a=1、b=2、a=3、delete b。當系統重啟並從頭重播這份日誌後，記憶體裡應該還原出什麼狀態？",
      "choices": [
        {
          "text": "a=1 與 b=2",
          "feedback": "這樣忽略了後面對 a 的覆寫跟對 b 的刪除，會把已經過期的歷史狀態當成最新值。"
        },
        {
          "text": "a=3 與 b=2",
          "feedback": "雖然正確覆寫了 a=3，但漏掉最後一筆 delete b 的標記，會讓已刪除的資料死灰復燃。"
        },
        {
          "text": "只剩下 a=3",
          "feedback": "照順序套用覆寫與刪除後，a 會更新成 3，b 則會被移除，記憶體索引只保留每個 key 最後的有效紀錄。"
        }
      ],
      "answer": 2,
      "explanation": "重播 append-only 日誌時，必須嚴格依照寫入順序覆寫與套用刪除標記，最後記憶體索引裡就只會留下每個 key 最新且仍有效的紀錄。",
      "hint": "對同一個 key 來說，排在後面的操作會怎麼改寫前面的狀態？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-18",
      "chapter": "chapter-07",
      "lesson": "c07-embedded",
      "skill": "儲存與索引",
      "difficulty": 2,
      "type": "choice",
      "prompt": "團隊把 SQLite 直接嵌入每個無狀態容器裡，結果容器只要被替換，資料就跟著全不見。如果還是想維持這個部署選擇，至少要補上哪一項設計？",
      "choices": [
        {
          "text": "單純把資料庫檔名從 app.db 改成 shared.db",
          "feedback": "只改檔名不會改變檔案存放在容器本機暫存層的事實，容器一重建檔案一樣不見。"
        },
        {
          "text": "明確掛載獨立的持久儲存卷、定義好寫入擁有者，並補齊備份與恢復流程",
          "feedback": "嵌入式資料庫的持久性綁在實體檔案生命週期上，掛好獨立持久卷並釐清單一擁有者或複寫策略，才能扛住容器替換。"
        },
        {
          "text": "把無狀態容器的副本數調高，資料就會自動同步合併",
          "feedback": "各自掛在容器裡的 SQLite 是完全獨立的檔案，多開副本只會讓每個容器各自擁有一份互不相同的零散資料。"
        }
      ],
      "answer": 1,
      "explanation": "嵌入式資料庫的持久性完全依賴底層檔案的生命週期。如果要在容器環境使用，必須明確配置持久卷、釐清資料擁有者與複寫策略，並建好備份與恢復流程。",
      "hint": "想一下，這個資料庫檔案本身的生命週期，現在有沒有比外面的容器更長？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-19",
      "chapter": "chapter-07",
      "lesson": "c07-lsm-btree",
      "skill": "儲存與索引",
      "difficulty": 2,
      "type": "choice",
      "prompt": "一個寫入頻繁的 LSM 儲存系統累積了大量刪除標記（tombstone），結果範圍掃描查詢突然變得很慢。除錯時最優先該檢查什麼？",
      "choices": [
        {
          "text": "檢查背景 compaction 是否積壓、各層檔案重疊程度與讀取放大倍率",
          "feedback": "刪除標記必須等到安全的條件才可清理；如果 compaction 落後，範圍查詢就得一路合併並跳過大量已刪除的紀錄。"
        },
        {
          "text": "只檢查前端 API 服務的執行緒名稱",
          "feedback": "API 執行緒名稱只是程式識別，跟底層 LSM 儲存引擎範圍掃描變慢毫無關係。"
        },
        {
          "text": "直接把最上層的 tombstone 全刪掉，不管底層還有沒有舊版本",
          "feedback": "還沒跟底層合併就直接抹掉 tombstone，會讓已經被刪除的舊版本資料重新浮出來被查到。"
        }
      ],
      "answer": 0,
      "explanation": "在 LSM 系統中，刪除只是先寫入一筆 tombstone 標記，必須等安全條件滿足才能清理。如果背景 compaction 追不上寫入速度，就會增加需要合併與跳過的資料，拖慢範圍掃描。",
      "hint": "現在執行一次範圍查詢時，底層到底要跨過多少份還沒合併的排序檔案？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-20",
      "chapter": "chapter-07",
      "lesson": "c07-page-cache",
      "skill": "儲存與索引",
      "difficulty": 2,
      "type": "choice",
      "prompt": "壓測時發現第二次讀取同一個檔案的延遲從 20 ms 暴降到 0.2 ms，接下來最合理的驗證步驟是什麼？",
      "choices": [
        {
          "text": "直接下結論說這顆磁碟從此永久變快 100 倍",
          "feedback": "0.2 ms 跑出來的是熱快取的速度，完全不能代表底層磁碟的實際效能。"
        },
        {
          "text": "把熱讀取的 0.2 ms 延遲直接拿來當作斷電恢復的時間依據",
          "feedback": "熱讀快取的速度跟寫入持久性、斷電重啟恢復完全是兩碼子事，拿來推估恢復時間會嚴重誤判風險。"
        },
        {
          "text": "把冷快取與熱快取的讀取分開量測，另外獨立驗證提交時的 fsync 與斷電恢復行為",
          "feedback": "熱快取只能解釋為什麼重複讀取變快；想確認持久提交與故障恢復的表現，必須靠實際的寫入磁碟與恢復測試來驗證。"
        }
      ],
      "answer": 2,
      "explanation": "第二次讀變快往往只是命中了熱快取。測試時必須嚴格區分冷快取與熱快取，而資料持久性與恢復能力更要靠實際驗證提交時的 fsync 寫入磁碟與斷電恢復行為。",
      "hint": "第二次讀取速度暴增，到底是幫你加快了哪一層的讀取路徑？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-21",
      "chapter": "chapter-07",
      "lesson": "c07-capstone",
      "skill": "儲存與索引",
      "difficulty": 2,
      "type": "choice",
      "prompt": "線上的搜尋索引全部遺失了，如果要從零開始安全地把整份搜尋索引重建回來，進度應該從哪裡銜接？",
      "choices": [
        {
          "text": "拿每台 worker 過去的 CPU 使用率圖表來重建",
          "feedback": "CPU 圖表裡沒有任何業務資料內容，根本不可能還原出搜尋索引。"
        },
        {
          "text": "拿作為基準的權威資料快照，接上帶有明確游標的變更日誌",
          "feedback": "快照負責提供起始內容，變更日誌接著補齊快照之後的異動，靠版本與游標銜接才不會漏掉或倒退。"
        },
        {
          "text": "直接從搜尋索引自己空掉的資料裡開始猜",
          "feedback": "衍生索引本來就已經丟光了，自身沒有任何權威資料可以還原。"
        }
      ],
      "answer": 1,
      "explanation": "搜尋索引屬於衍生視圖，重建時必須回到權威資料來源：先載入一致的快照當起點，再照游標接續重播快照之後的變更日誌，確保不漏也不倒退。",
      "hint": "找一下整套系統裡，哪裡才存著真正可以拿來還原衍生視圖的持久來源。",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-22",
      "chapter": "chapter-07",
      "lesson": "c07-references",
      "skill": "儲存與索引",
      "difficulty": 2,
      "type": "choice",
      "prompt": "你想依資料庫的 WAL 文件來設計故障測試，哪個故障注入點最能驗證「已承諾的交易真的救得回來」？",
      "choices": [
        {
          "text": "提交已回覆成功、但資料頁還沒全部寫回磁碟時強制停止，再重啟讀取驗證",
          "feedback": "把故障點精準插在這個時點，重啟時才會真正依賴已持久化的 WAL 來恢復，能實際驗收提交承諾。"
        },
        {
          "text": "只在測試程式還沒寫入前先正常關閉資料庫",
          "feedback": "正常關機程序本來就會把快取全部寫回磁碟，根本測不到異常停止時的 WAL 恢復流程。"
        },
        {
          "text": "只測試啟動後下 SELECT 會不會回傳一個字串",
          "feedback": "這只測到資料庫能正常查詢，完全沒驗證到剛才承諾成功的交易有沒有保住。"
        }
      ],
      "answer": 0,
      "explanation": "要驗證 WAL 恢復機制，必須挑在「系統已回覆提交成功、但資料頁尚未全部寫回磁碟」這個窗口強制中止行程，重啟後再檢查資料是否完好。",
      "hint": "挑選一個非得靠 WAL 恢復機制出手才救得回資料的故障時間窗口。",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-23",
      "chapter": "chapter-08",
      "lesson": "c08-learning-goals",
      "skill": "資料分發",
      "difficulty": 2,
      "type": "choice",
      "prompt": "同一個產品裡同時有「檔案上傳」、「單向進度通知」與「雙向即時協作」這三種互動。哪種通道配置最合理？",
      "choices": [
        {
          "text": "把這三種資料全部硬塞進 DNS 查詢裡傳",
          "feedback": "DNS 封包空間極小而且不適合雙向大量傳輸，完全不符這三種流量的需求。"
        },
        {
          "text": "全部改設計成每秒重新下載一支完整影片",
          "feedback": "把互動與通知全改成每秒重抓大檔案，只會浪費海量頻寬並讓畫面嚴重延遲。"
        },
        {
          "text": "上傳走 HTTP、進度通知走 SSE、協作走 WebSocket，並各自定義好恢復方式",
          "feedback": "不同資料流的方向、資料量與重連語意差很多，讓協定對準各自的互動模式，架構最乾淨好維護。"
        }
      ],
      "answer": 2,
      "explanation": "不同業務的資料方向、傳輸量與重連語意各不相同：單次傳檔用 HTTP、伺服器單向推送用 SSE、雙向協作再上 WebSocket，各自配上清楚的恢復機制。",
      "hint": "先幫這三種流量分類：誰是單次請求、誰是單向持續推送、誰需要雙向持續溝通？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-24",
      "chapter": "chapter-08",
      "lesson": "c08-push-pull",
      "skill": "資料分發",
      "difficulty": 2,
      "type": "choice",
      "prompt": "當 consumer 處理速度變慢時，為什麼 pull（拉取）模式能自然形成流量控制？",
      "choices": [
        {
          "text": "因為 consumer 變慢時會要求 producer 加倍發送",
          "feedback": "處理都來不及了還加倍發送，只會讓 consumer 更快被淹沒。"
        },
        {
          "text": "因為 consumer 等目前批次處理完才會再去拉下一批，自然限制了在途量",
          "feedback": "拉取的節奏由消費速度決定，只要再限制好預取大小與保留時間，就能穩穩控制負載。"
        },
        {
          "text": "因為 pull 模式會不停把未來所有資料一次預取進來",
          "feedback": "無限制預取就把 pull 該有的流量控制優勢全毀了，一樣會把記憶體撐爆。"
        }
      ],
      "answer": 1,
      "explanation": "Pull 模式的節奏由消費端的處理速度決定：做完這批再去拉下一批，自然把在途資料量壓在可控上限內；實務上只需再管好預取大小與佇列保留時間。",
      "hint": "在這個模式裡，到底是誰決定「下一批資料什麼時候進來」？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-25",
      "chapter": "chapter-08",
      "lesson": "c08-host-discovery",
      "skill": "資料分發",
      "difficulty": 2,
      "type": "choice",
      "prompt": "DNS 紀錄已經更新到新 IP 了，為什麼線上還有一部分請求持續打到舊 IP？該怎麼解釋並處理？",
      "choices": [
        {
          "text": "因為快取 TTL 還沒過期，加上既有的長連線仍然有效，應該事前安排連線汰換與舊站退場窗口",
          "feedback": "DNS 解析快取跟已經建立好的連線各有各的生命週期，舊站退場前必須等待排空或主動汰換長連線。"
        },
        {
          "text": "只要 DNS 一變更，全世界的現有連線就會瞬間全部中斷",
          "feedback": "DNS 只決定新連線要連去哪個 IP，對已經建起來的長連線完全沒有中斷效果。"
        },
        {
          "text": "只要把新主機改個名稱，舊主機的流量就會一秒清空",
          "feedback": "改新主機內部名稱跟已經發出去的舊解析快取毫無關聯，客戶端一樣會照舊紀錄連到舊 IP。"
        }
      ],
      "answer": 0,
      "explanation": "DNS 解析快取有 TTL，而且已經建立的長連線會繼續沿用原本的 IP。因此切換流量時要同步設定連線最大存活時間，並留出舊站退場的排空窗口。",
      "hint": "DNS 是在什麼時候被查詢的？建好一條長連線之後還會每筆重查嗎？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-26",
      "chapter": "chapter-08",
      "lesson": "c08-service-discovery",
      "skill": "故障容量",
      "difficulty": 2,
      "type": "choice",
      "prompt": "一台新開出來的節點已經啟動行程，但大型模型還沒載入記憶體。這個節點應該在什麼時機加入流量？",
      "choices": [
        {
          "text": "只要看到行程 PID 出現就立刻灌進滿載流量",
          "feedback": "行程剛起來但模型都還沒讀好，這時候灌流量進來只會造成大量報錯或嚴重逾時。"
        },
        {
          "text": "等到整台機器的記憶體都用光再加入",
          "feedback": "記憶體用光通常是即將當機的警訊，並代表不了服務已經準備好。"
        },
        {
          "text": "等 readiness 探針確認模型與必要依賴都載入完畢、可正常服務後再註冊進去",
          "feedback": "「行程存活」跟「可以接流量服務」是兩件不同的檢查，新節點完成預熱再上線才安全。"
        }
      ],
      "answer": 2,
      "explanation": "必須區分存活檢查（liveness）與就緒檢查（readiness）：新節點要等到模型與必要依賴都完成預熱、確定能正常回應請求後，才放進流量池。",
      "hint": "使用者請求現在送到這台機器上，真的已經算得出來了嗎？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-27",
      "chapter": "chapter-08",
      "lesson": "c08-peer-discovery",
      "skill": "分區與協調",
      "difficulty": 2,
      "type": "choice",
      "prompt": "DHT 節點收到一個不屬於自己區間的 key 請求，通常會怎麼找到真正負責的 owner？",
      "choices": [
        {
          "text": "每次收到不認識的 key 就把全部資料複製給所有節點",
          "feedback": "把全量資料廣播給所有節點，就直接毀掉分散式分片原本想省下的儲存與頻寬優勢。"
        },
        {
          "text": "依照路由表，往更接近該 key 位置的節點轉送，並限制轉發跳數",
          "feedback": "路由表會把查詢一步步導向負責區間，限制跳數並搭配過期路由更新或重試機制，就能穩定收斂。"
        },
        {
          "text": "只要自己區間裡沒有，就直接任意回覆不存在",
          "feedback": "DHT 的資料本來就分散在叢集各處，自己沒有不代表整個系統沒有。"
        }
      ],
      "answer": 1,
      "explanation": "DHT 節點會依局部路由表把查詢一步步轉往更接近目標 key 區間的節點，同時限制最大跳數，遇到過期路由則更新並重試。",
      "hint": "怎麼讓查詢每轉一手，距離真正的目標位置就更近一點？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-28",
      "chapter": "chapter-08",
      "lesson": "c08-choose-protocol",
      "skill": "資料分發",
      "difficulty": 2,
      "type": "choice",
      "prompt": "瀏覽器只需要持續接收後端傳來的轉檔進度，偶爾用 HTTP 發個取消工作的請求，這種場景優先選哪種持續連線通道？",
      "choices": [
        {
          "text": "使用 SSE，並定義好事件 ID 與斷線重播機制",
          "feedback": "單向事件推送用 SSE 剛剛好，取消操作照樣走普通 HTTP 即可，搭配事件游標就能斷線接續。"
        },
        {
          "text": "只接受 UDP broadcast 接收進度",
          "feedback": "瀏覽器環境不支援直接接 UDP broadcast，也缺少可靠傳輸跟點對點隔離機制。"
        },
        {
          "text": "必須開十條 WebSocket 連線才可做單向通知",
          "feedback": "開十條 WebSocket 既浪費連線資源又增加管理複雜度，單向進度推播根本用不到。"
        }
      ],
      "answer": 0,
      "explanation": "伺服器對瀏覽器的單向持續推播用 SSE 最輕量合適，偶爾的取消控制一樣走標準 HTTP，再靠事件 ID 游標支援斷線接續。",
      "hint": "這條持續連線真的需要雙向互傳資料嗎？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-29",
      "chapter": "chapter-08",
      "lesson": "c08-real-protocols",
      "skill": "可靠訊息",
      "difficulty": 2,
      "type": "choice",
      "prompt": "檔案已經上傳完了，但在接收進度推送時連線剛好斷掉，客戶端最合理的恢復路徑是什麼？",
      "choices": [
        {
          "text": "重新再上傳一次檔案，並產生新的 job_id",
          "feedback": "通知斷線不代表後端任務死掉了，重傳一次大檔案只會浪費頻寬又重複做同一份工。"
        },
        {
          "text": "讓前端畫面永久卡在 0% 不動",
          "feedback": "明明工作已經在後端進行或完成了，畫面停死會讓使用者誤以為失敗。"
        },
        {
          "text": "拿原本的 job_id 查詢權威狀態，再從有效的事件游標接續串流",
          "feedback": "主動查詢能先拉回當下的最新狀態，通知通道恢復後再從最後游標接續後續變更，不必重做上傳。"
        }
      ],
      "answer": 2,
      "explanation": "查詢端點提供當下的權威狀態，事件通道恢復後則接手後續變更；千萬別因為推播通知斷線就讓使用者重新上傳檔案。",
      "hint": "哪一支 API 能幫你確認同一份工作的真實進度？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-30",
      "chapter": "chapter-08",
      "lesson": "c08-push-technologies",
      "skill": "資料分發",
      "difficulty": 2,
      "type": "choice",
      "prompt": "目前有 10 萬人同時在線，每個使用者每秒輪詢一次狀態，但多數狀態每十分鐘才變動一次。哪個改動能直接砍掉這些空轉查詢？",
      "choices": [
        {
          "text": "維持每秒輪詢，只把回覆文字改短一個字",
          "feedback": "就算少回一個字，每秒 10 萬次的連線與請求壓力依然原封不動壓在後端。"
        },
        {
          "text": "改為事件通知推播，同時保留主動查詢補救與重連游標",
          "feedback": "改成事件驅動只在變更時送出資料，就能大幅減少空轉查詢；不過轉成長連線後，連線容量與重連尖峰也要納入規劃。"
        },
        {
          "text": "把輪詢頻率提高到每秒 10 次",
          "feedback": "提高輪詢頻率只會把無意義的空查詢直接放大十倍，更快把後端打掛。"
        }
      ],
      "answer": 1,
      "explanation": "當狀態很少變動時，改用事件通知推播並搭配查詢補救與重連游標，能消滅大量無效輪詢；同時也要記得把長連線容量與重連尖峰算進系統規劃。",
      "hint": "現在每秒送來的大量輪詢請求裡，是不是絕大部分都拿到一模一樣的狀態？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-31",
      "chapter": "chapter-08",
      "lesson": "c08-real-push-pull",
      "skill": "可靠訊息",
      "difficulty": 2,
      "type": "choice",
      "prompt": "後端推送通知說 job_id=7 的狀態已更新，但通知在網路上亂序送達了。怎麼做才不會讓前端畫面上的狀態倒退？",
      "choices": [
        {
          "text": "依狀態版本號判斷新舊，或是收到通知後去後端查詢最新權威狀態",
          "feedback": "同一份 job 需要有自己的版本序列來擋掉遲到的舊訊息；若想更單純，也可以把推送單純當成提醒，由前端自己去拉最新狀態。"
        },
        {
          "text": "不管順序，完全按照通知到達的先後無條件覆寫",
          "feedback": "網路亂序送達時，遲到的舊通知就會把已經更新好的新進度直接蓋回舊狀態。"
        },
        {
          "text": "把較大的 job_id 當成比較新的版本",
          "feedback": "job_id 是不同任務的編號，無法用來分辨同一個任務多次狀態更新的先後順序。"
        }
      ],
      "answer": 0,
      "explanation": "網路推送可能會亂序到達，因此同一份 job 必須維護自己的版本序列來丟棄舊更新，或把推送當成純提醒，收到後再查詢權威最新狀態。",
      "hint": "通知抵達客戶端的順序，跟後端實際提交狀態的順序一定相同嗎？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-32",
      "chapter": "chapter-08",
      "lesson": "c08-capstone",
      "skill": "可靠訊息",
      "difficulty": 2,
      "type": "choice",
      "prompt": "某筆任務完成事件因為網路重送了 3 次，但使用者應該只收到一次業務通知。消費端適合拿哪個識別來做去重？",
      "choices": [
        {
          "text": "每次送達時現場產生的隨機 UUID",
          "feedback": "每次重送都換成新的隨機 UUID，消費端每次都當成全新事件，完全無法去重。"
        },
        {
          "text": "worker 當下的 CPU 核心 ID",
          "feedback": "CPU 核心編號跟具體哪一筆業務事件無關，沒辦法用來辨識重複。"
        },
        {
          "text": "持久不變的完成 event_id，或 (job_id, 完成版本) 複合鍵",
          "feedback": "同一個業務事件在重送之間必須保留相同識別，消費端就能原子檢查並保存處理結果，確保只通知一次。"
        }
      ],
      "answer": 2,
      "explanation": "同一個業務事件在多次重送時必須帶著不變的識別碼（如持久的 event_id 或 job_id 搭配完成版本），消費端才能把去重狀態跟處理結果一起原子保存。",
      "hint": "這 3 次重複傳輸背後，對應著哪一個相同且不變的業務事件？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-33",
      "chapter": "chapter-09",
      "lesson": "ch09-reliable-systems",
      "skill": "可靠性",
      "difficulty": 2,
      "type": "choice",
      "prompt": "服務對這筆任務回傳了 200，但裡面的下載 URL 卻指向一個不存在的檔案。系統的哪個成功條件應該調整？",
      "choices": [
        {
          "text": "只把狀態文字改成「完成中」",
          "feedback": "只改字眼沒辦法解決檔案其實根本沒存好或網址打不開的問題。"
        },
        {
          "text": "必須確認結果物件與權威任務狀態都已經安全寫入且可讀取後，才把任務標成完成",
          "feedback": "成功必須對應到使用者真正拿得到可用成品，而且物件版本跟任務狀態的提交順序要能經得起故障恢復。"
        },
        {
          "text": "只要 HTTP 回傳 200 就算成功",
          "feedback": "檔案打不開卻硬算成功，只會讓監控一片正常，使用者卻拿不到成品。"
        }
      ],
      "answer": 1,
      "explanation": "業務成功必須對齊使用者拿得到可用成品，因此要確保結果物件已經落地可讀、權威任務狀態最後才提交完成，並讓兩者順序可從故障中恢復。",
      "hint": "使用者這趟操作最後真正要帶走的結果究竟在哪裡？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-34",
      "chapter": "chapter-09",
      "lesson": "ch09-timeouts",
      "skill": "可靠訊息",
      "difficulty": 2,
      "type": "choice",
      "prompt": "扣款請求等了 10 秒發生逾時，但後端其實有可能已經提交成功了。在逾時發生的這一刻，客戶端真正確定的事實是什麼？",
      "choices": [
        {
          "text": "客戶端目前還不知道結果，必須用原本的操作 ID 查詢狀態或做冪等重試",
          "feedback": "逾時只界定了發起端的等待上限，唯有後端持久化的操作狀態才能回答副作用到底有沒有發生。"
        },
        {
          "text": "後端一定已經把這筆交易回滾了",
          "feedback": "後端可能早就執行完扣款了，只是回覆封包在網路上太晚送達。"
        },
        {
          "text": "後端一定自動扣款成功兩次",
          "feedback": "單次請求逾時不會自己變成兩次成功，重複扣款通常是沒帶冪等鍵又盲目重試造成的。"
        }
      ],
      "answer": 0,
      "explanation": "逾時只是發起端設定的等待時間上限，此時還無法確定後端到底有沒有回滾。要確認副作用是否發生，必須憑原本的操作 ID 向後端查詢或執行冪等重試。",
      "hint": "把「客戶端停止等待」跟「後端業務有沒有完成」這兩件事的觀察位置分清楚。",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-35",
      "chapter": "chapter-09",
      "lesson": "ch09-failed-requests",
      "skill": "可靠訊息",
      "difficulty": 2,
      "type": "choice",
      "prompt": "信用卡扣款已經明確回覆「餘額不足」，這時拿同一張卡立即連續重試 100 次，最可能會帶來什麼結果？",
      "choices": [
        {
          "text": "只要重試次數夠多，必定有一次會變成功",
          "feedback": "餘額不足屬於明確的業務拒絕，不改變付款條件的話，短時間內重試一百次一樣會失敗。"
        },
        {
          "text": "保證會觸發資料庫回滾",
          "feedback": "這筆扣款本來就沒通過被拒絕了，反覆重送只會一直撞牆，談不上回滾。"
        },
        {
          "text": "只會製造大量無效負載；應該顯示清楚的拒絕原因並讓使用者更換付款方式",
          "feedback": "永久性失敗或業務規則拒絕必須靠改變輸入來解決；只有暫時性故障才適合在預算控制下重試。"
        }
      ],
      "answer": 2,
      "explanation": "重試只適用於可恢復的暫時性故障。遇到餘額不足這類明確的業務拒絕，繼續重試只會放大無效負載，應直接回報並請使用者修改輸入或付款方式。",
      "hint": "這類錯誤會因為你多等一小段時間就自己消失嗎？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-36",
      "chapter": "chapter-09",
      "lesson": "ch09-how-retry",
      "skill": "可靠性",
      "difficulty": 2,
      "type": "choice",
      "prompt": "有 1 萬個 client 在同一秒同時逾時，如果全部設定「固定等 1 秒後重試」，接下來會形成什麼問題？",
      "choices": [
        {
          "text": "固定等 1 秒能讓後端服務容量瞬間增加 1 萬倍",
          "feedback": "等 1 秒不會增加任何機器容量，反而會讓下一秒瞬間撞進齊發流量。"
        },
        {
          "text": "會形成同步重試尖峰，應該加入指數退避、隨機 jitter 與總重試預算",
          "feedback": "用 jitter 把重試時間打散、指數退避降低重試頻率，再用總預算避免在故障期間無限放大原始流量。"
        },
        {
          "text": "這 1 萬筆重試會自己平均分散開來",
          "feedback": "大家都固定等 1 秒，時間一到全部人還是會在同一秒一起送出請求。"
        }
      ],
      "answer": 1,
      "explanation": "固定間隔重試會引發同步重試尖峰（驚群效應），把剛要喘氣的服務再度壓垮。標準做法是搭配指數退避、隨機 jitter 以及整體的重試預算上限。",
      "hint": "如果大家都固定等 1 秒，下一波流量會在什麼時候撞在一起？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-37",
      "chapter": "chapter-09",
      "lesson": "ch09-delivery-guarantees",
      "skill": "可靠訊息",
      "difficulty": 2,
      "type": "choice",
      "prompt": "消費端已經把扣款交易提交成功，但 ACK 還沒送到就斷線了，結果 broker 又重送同一則訊息。要怎麼維持「只扣款一次」的效果？",
      "choices": [
        {
          "text": "在同一個資料庫交易裡同時保存 event_id 與扣款變更，重送進來時直接回傳既有結果",
          "feedback": "至少一次交付（at-least-once）本來就允許重複送達，靠原子去重與結果保存就能守住單次扣款效果。"
        },
        {
          "text": "在送出 ACK 之前先把所有去重紀錄刪掉",
          "feedback": "把去重紀錄先刪了，萬一後面發生重送就會認不出已扣款，直接導致重複扣款。"
        },
        {
          "text": "單純要求底層網路永遠不准丟失任何封包",
          "feedback": "分散式系統無法保證網路永不中斷或掉包，業務正確性不能建立在這個假設上。"
        }
      ],
      "answer": 0,
      "explanation": "在至少一次交付的模型下，訊息重送是常態。要確保業務效果只發生一次，就把去重識別（event_id）跟實際變更包進同一個原子交易，重送時直接回傳既有結果。",
      "hint": "提交成功之後又遇到訊息重送時，系統需要哪一份「已經做過了」的證據？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-38",
      "chapter": "chapter-11",
      "lesson": "ch11-partitioning-strategies",
      "skill": "分區與協調",
      "difficulty": 2,
      "type": "choice",
      "prompt": "某一個大租戶就占了 80% 的流量，系統原本依 tenant_id 分區，結果把那一個分區打成嚴重熱點。哪個調整有機會把這股負載分散開？",
      "choices": [
        {
          "text": "把這個大租戶的 tenant_id 字串刻意改長",
          "feedback": "就算鍵名變長，同一個 tenant_id 算出來的雜湊值一樣只會落進同一個分區。"
        },
        {
          "text": "多開幾台完全不接該租戶資料的空節點",
          "feedback": "那 80% 的請求還是全部打向原本那個分區，旁邊多開再多空機器也分攤不到。"
        },
        {
          "text": "把大租戶再細拆成多個子鍵或時間桶來分片，並重新處理跨片查詢與順序聚合需求",
          "feedback": "打散熱鍵（hot key）就得把它拆成多個可分散調度的子單位，同時承擔並在應用層處理跨分片聚合與一致性的代價。"
        }
      ],
      "answer": 2,
      "explanation": "雜湊演算法再均勻，也拆不開單一熱鍵的集中流量。想打散熱點，必須把大租戶按子鍵或時間桶拆片，並對應調整跨分片查詢與順序聚合邏輯。",
      "hint": "如果分區鍵還是單一的 tenant_id，雜湊再怎麼均勻有辦法把同一個 key 拆開嗎？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-39",
      "chapter": "chapter-11",
      "lesson": "ch11-request-routing",
      "skill": "分區與協調",
      "difficulty": 2,
      "type": "choice",
      "prompt": "資料分區已經從節點 A 搬到節點 B 了，但外面還有帶著舊路由的請求持續送到 A。怎麼做才能安全過渡？",
      "choices": [
        {
          "text": "遇到拿舊路由來的請求就直接回成功，背後把資料丟掉",
          "feedback": "對外假裝成功卻偷偷丟掉資料，會造成嚴重且難以追查的資料遺失。"
        },
        {
          "text": "搭配路由版本檢查與轉送或重導機制，確認新 owner 後用同一個操作 ID 冪等重試",
          "feedback": "遷移期間必須有明確的 owner 世代與重試語意，才能避免兩邊雙寫分裂或請求遺失。"
        },
        {
          "text": "讓 A 跟 B 在過渡期間無條件各寫一份",
          "feedback": "兩邊各自收寫入沒有單一權威，很快就會長出互不相容的分歧資料。"
        }
      ],
      "answer": 1,
      "explanation": "分區遷移時必須靠路由世代版本加上轉送或重導（redirect），讓請求只對唯一合法的 owner 生效，並搭配穩定操作 ID 重試，防止雙寫分裂與遺失。",
      "hint": "在遷移交接的那段期間，到底誰才有權提交這筆 key 的更新？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-40",
      "chapter": "chapter-12",
      "lesson": "c12-autoscaling-system-design",
      "skill": "故障容量",
      "difficulty": 2,
      "type": "choice",
      "prompt": "兩個自動擴縮容控制器同時觀察到「整體共需要 20 台」，而當下線上只有 10 台。怎麼設計才不會兩個各加 10 台，結果最後變 30 台？",
      "choices": [
        {
          "text": "讓控制器只宣告期望總目標（desired replicas = 20），並搭配版本化狀態與單一生效決策",
          "feedback": "控制迴路應該對齊期望總量並持續觀察實際狀態，用冪等收斂的方式取代重複增量指令。"
        },
        {
          "text": "讓兩個控制器各自無條件執行 add 10 台",
          "feedback": "相對增量指令不具冪等性，兩個一起送就會變成 10 + 10 + 10 = 30 台。"
        },
        {
          "text": "規定每秒再把目標台數往上加 20",
          "feedback": "目標數持續往上漂移只會讓資源瞬間暴衝失控。"
        }
      ],
      "answer": 0,
      "explanation": "控制迴路應該以「宣告期望總量」加上版本化狀態與單一決策點來驅動，觀察實際台數慢慢收斂過去，避免各自送出重複增量造成過量擴容。",
      "hint": "控制指令應該表達「最後的目標總數」，還是一次性的「往上加多少」？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-41",
      "chapter": "chapter-12",
      "lesson": "c12-load-shedding",
      "skill": "佇列與背壓",
      "difficulty": 2,
      "type": "choice",
      "prompt": "這筆工作的期限只剩 1 秒，但目前光排隊預計就要等 3 秒，加上實際處理還需 0.5 秒。入口處怎麼回覆比較符合系統契約？",
      "choices": [
        {
          "text": "收進來後先對外回傳已完成",
          "feedback": "還沒做就先回傳已完成，直接違反系統契約的真實性。"
        },
        {
          "text": "照樣放進佇列，並擅自假裝期限重新起算",
          "feedback": "呼叫端的期限早就到了，後端自己重算期限只是白做無效工作。"
        },
        {
          "text": "直接拒絕或執行降級，並回傳明確的可重試結果",
          "feedback": "排隊加上處理已經確定超過期限，提早拒絕才能把有限資源留給趕得上期限的其他工作。"
        }
      ],
      "answer": 2,
      "explanation": "既然等待時間加上處理時間已經超出剩餘期限，這筆工作肯定趕不上了，入口就應該提早拒絕或降級，保護其他還有機會準時完成的工作。",
      "hint": "比對一下剩餘的 1 秒跟預計需要的 3.5 秒，這筆工作現在還有完成的可能嗎？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-42",
      "chapter": "chapter-13",
      "lesson": "c13-fail-fast",
      "skill": "需求與驗收",
      "difficulty": 2,
      "type": "choice",
      "prompt": "一個 20 MB 的上傳請求漏填了必填的 tenant_id 欄位。在哪個時間點擋下拒絕它最省資源？",
      "choices": [
        {
          "text": "先為這筆請求開好三份 GPU 副本",
          "feedback": "連基本必填欄位都沒驗過就先配昂貴 GPU 資源，只會白白燒掉成本。"
        },
        {
          "text": "先驗證授權與必要 metadata，確定不缺欄位後再放行；缺漏就在昂貴轉檔前拒絕",
          "feedback": "把便宜又確定的檢查擺在最前面，同時在錯誤回覆裡說清楚缺了哪個欄位，最省資源也最好除錯。"
        },
        {
          "text": "等整份 20 MB 檔案都轉檔完成後再來檢查",
          "feedback": "算力跟時間全花光了才發現資料不合法，所有資源都白白浪費了。"
        }
      ],
      "answer": 1,
      "explanation": "把成本低、結果確定的檢查（例如權限與必填 metadata）往前擺，確定不合規定就提早拒絕並給出明確可修正的欄位提示，才不會把昂貴的後端算力浪費在無效請求上。",
      "hint": "沿著處理流程看，最早在哪一步我們就已經確定這筆請求不可能合法完成？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-43",
      "chapter": "chapter-16",
      "lesson": "c16-guidelines",
      "skill": "需求與驗收",
      "difficulty": 2,
      "type": "choice",
      "prompt": "「商品推薦慢 5 秒」跟「付款授權慢 5 秒」，面對一樣的 5 秒延遲，為什麼通常會選擇截然不同的降級策略？",
      "choices": [
        {
          "text": "推薦服務可以安全改回熱門清單；付款則必須守住交易語意，只能回傳可查詢的中間狀態",
          "feedback": "降級的原則是守住核心業務承諾：推薦改熱門清單不影響交易正確性，但付款帶有不確定的金流副作用，必須靠查詢與冪等控制來善後。"
        },
        {
          "text": "不管哪種 API，只要慢了就一律回傳成功就好",
          "feedback": "推薦用備案還能接受，付款沒確認就回成功會直接造成帳務與出貨大亂。"
        },
        {
          "text": "兩者都在變慢時直接把整個資料庫永久關閉",
          "feedback": "局部服務變慢就把整家店的資料庫關掉，等於讓全站陷入完全癱瘓。"
        }
      ],
      "answer": 0,
      "explanation": "降級必須保留各業務最核心的承諾。推薦系統可以為了速度改給通用的熱門清單；但付款牽涉不可逆的金流副作用，絕對不能猜測成功，只能進入可查詢與冪等保護的安全狀態。",
      "hint": "這兩種操作各自最不能被破壞掉的業務承諾是什麼？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-44",
      "chapter": "chapter-16",
      "lesson": "c16-monitoring-system",
      "skill": "可靠性",
      "difficulty": 2,
      "type": "choice",
      "prompt": "監控圖表上的錯誤率突然歸零，但同時伺服器的心跳跟總請求計數器也一起消失了。告警系統應該怎麼判斷才對？",
      "choices": [
        {
          "text": "直接判定服務完全健康正常",
          "feedback": "分母跟錯誤同時消失才讓錯誤率變成零，這往往代表機器掛了或監控管線斷掉，是最危險的假象。"
        },
        {
          "text": "把所有空值一律補成 0 後關閉告警",
          "feedback": "把「沒有觀測資料」硬補成「零錯誤」，會讓真正的大當機被徹底掩蓋。"
        },
        {
          "text": "把「資料缺失」與「真正零錯誤」分開處理，另外檢查遙測管線與獨立的服務心跳存活",
          "feedback": "沒有樣本進來時錯誤率分母已經歸零了，必須靠獨立的心跳或指標抓取失敗偵測來發告警。"
        }
      ],
      "answer": 2,
      "explanation": "「沒有資料」跟「零錯誤」是完全不同的兩件事。沒有樣本時分母與錯誤都會一起消失，監控必須拆開這兩種狀態，並用獨立心跳或遙測管線健康度來告警。",
      "hint": "數值等於「0」跟「根本沒收到任何樣本」，在監控上的意義一樣嗎？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-45",
      "chapter": "chapter-17",
      "lesson": "c17-ml-lifecycle",
      "skill": "機器學習系統",
      "difficulty": 2,
      "type": "choice",
      "prompt": "一個模型在離線評估時表現非常好，上線後卻發現特徵欄位裡拿到的是「事件發生之後才知道的結果」。最優先該修哪裡？",
      "choices": [
        {
          "text": "把測試集的答案也順便混進特徵裡訓練",
          "feedback": "這只會讓未來資訊洩漏得更嚴重，離線分數再高上線一樣失靈。"
        },
        {
          "text": "依事件時間建立 point-in-time 正確的訓練資料，並對齊線上特徵的可用時間契約",
          "feedback": "未來資訊洩漏會把離線分數虛高拉上去，唯有確保訓練特徵嚴格落在推論當下可知的範圍內，模型表現才真實。"
        },
        {
          "text": "把模型參數量加倍",
          "feedback": "訓練資料本身就洩漏了未來答案，模型再大也只是在記作弊訊號。"
        }
      ],
      "answer": 1,
      "explanation": "未來資訊洩漏會讓離線評估嚴重失真。必須依照事件時間與實際可用時間做 point-in-time 對齊，確保訓練資料跟線上推論當下能取得的資訊範圍完全一致。",
      "hint": "回到線上推論當下那一刻，模型真的拿得到這個欄位嗎？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-46",
      "chapter": "chapter-17",
      "lesson": "c17-ml-serving",
      "skill": "機器學習系統",
      "difficulty": 2,
      "type": "choice",
      "prompt": "新上線的模型延遲表現正常，但某個重要客群的預測品質卻明顯下降。哪個模型發布流程最合理？",
      "choices": [
        {
          "text": "分客群監控品質與業務指標，觸及停損門檻時立刻回滾，並完整保留模型與資料版本",
          "feedback": "模型發布要同時盯緊系統效能跟分群業務品質，事前留好模型與資料版本，出事才回滾得快、也重現得了現場。"
        },
        {
          "text": "只看整體 CPU 負載是否正常，忽略分群品質變化",
          "feedback": "系統資源看起來很正常不代表預測正確，放任重要客群品質下滑會直接傷害業務。"
        },
        {
          "text": "新模型一上線就直接刪掉舊模型與所有歷史版本",
          "feedback": "把舊模型跟版本紀錄刪光了，出問題時連快速退回上一版的路都沒有。"
        }
      ],
      "answer": 0,
      "explanation": "模型發布不能只看整體平均指標與系統延遲，必須分客群驗證預測品質與業務指標，訂好停損自動回滾線，並保留模型與資料版本方便日後重現問題。",
      "hint": "整體平均指標看起來正常，是不是掩蓋了某個關鍵客群已經變差的事實？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-47",
      "chapter": "chapter-20",
      "lesson": "c20-rag-index",
      "skill": "檢索與排序",
      "difficulty": 2,
      "type": "choice",
      "prompt": "原文件已經被刪除了，但向量索引還沒來得及同步更新。這段空窗期怎麼防止已被撤銷的文件內容還是被送進模型裡？",
      "choices": [
        {
          "text": "只在答案畫面上把這份文件的標題遮住",
          "feedback": "只要內容被撈出來送進模型，答案文字本身還是可能洩漏已刪除的資料。"
        },
        {
          "text": "等向量索引下週例行重建前，這幾天先照常使用",
          "feedback": "放任已刪除或撤銷權限的文件繼續被檢索好幾天，會留下明顯的資料安全漏洞。"
        },
        {
          "text": "在檢索候選送進模型前，依目前權威的 ACL 與刪除狀態即時過濾，並追蹤索引刪除進度",
          "feedback": "在模型讀取前的最後關卡先核對權威授權與文件有效性，就能擋掉衍生索引延遲造成的漏洞，同時追蹤端到端清理延遲。"
        }
      ],
      "answer": 2,
      "explanation": "衍生索引一定存在更新延遲。為了在空窗期守住權限安全，候選資料送進模型前必須再依權威 ACL 與刪除狀態即時過濾，並持續追蹤端到端的索引清理延遲。",
      "hint": "既然索引會慢半拍，那最後的權限把關應該放在資料流程的哪一個使用點？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-48",
      "chapter": "chapter-21",
      "lesson": "c21-agent-state",
      "skill": "Agent 系統",
      "difficulty": 2,
      "type": "choice",
      "prompt": "Agent 已經成功呼叫工具開了一張工單，結果在寫入下一步狀態前當機了。重啟恢復後，怎麼避免它又多開一張重複的工單？",
      "choices": [
        {
          "text": "只靠模型自己回憶對話紀錄，猜工單是不是已經存在",
          "feedback": "當機前那一步還沒寫進狀態機，模型光看對話紀錄無法確定外部工具到底執行成功沒。"
        },
        {
          "text": "工具呼叫一律帶上穩定的操作 ID，恢復時先拿操作 ID 回查既有結果，確認沒有才執行，再推進狀態",
          "feedback": "靠持久的操作 ID 把工具結果跟狀態機接起來，就算在當機空窗期重啟，透過回查或冪等重試也能安全恢復。"
        },
        {
          "text": "每次重啟恢復都換一個全新的 UUID，把前面工具全部重跑一遍",
          "feedback": "每次恢復都用新 UUID 重跑，等於主動重做一次開單，一定會多開出重複的工單。"
        }
      ],
      "answer": 1,
      "explanation": "對於不可重複執行的外部副作用，呼叫工具前就要先綁定持久穩定的操作 ID，把外部結果跟內部狀態機串起來；當機空窗期重啟後先回查或冪等重試，就不怕重複開單。",
      "hint": "對於這種不能重複的外部副作用，操作本身有沒有留下一個可以找回結果的識別碼？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-49",
      "chapter": "chapter-22",
      "lesson": "c22-llm-observability",
      "skill": "LLMOps",
      "difficulty": 2,
      "type": "choice",
      "prompt": "同一個問題昨天還答對，今天突然開始答錯。要追到哪一組資料，才最容易在測試環境重現相同狀況？",
      "choices": [
        {
          "text": "完整記錄 prompt 版本、模型版本、檢索文件版本、路由與工具呼叫結果",
          "feedback": "生成結果是由這幾個可變元件共同決定的，有齊全的版本資訊與完整 trace，才能在相同條件下做比較與重現。"
        },
        {
          "text": "只保存最後輸出回答的總字數",
          "feedback": "回答字數看不出背後用了哪版 prompt、哪份檢索文件或哪個模型，完全無助於重現問題。"
        },
        {
          "text": "只保存每個月的總帳單金額",
          "feedback": "月帳單只能看總花費，沒辦法幫你定位單一請求為什麼今天突然答錯。"
        }
      ],
      "answer": 0,
      "explanation": "LLM 系統的輸出由多個可變元件共同決定，想在事後重現問題並找出哪裡變了，就必須把 prompt 版本、模型版本、檢索文件版本、路由與工具結果連同 trace 一起保存下來。",
      "hint": "從昨天到今天這兩次發布或執行之間，哪些輸入元件可能悄悄改變了？",
      "minutes": 3
    }
  ]
};});
