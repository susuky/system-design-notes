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
      "prompt": "PDF 轉檔 API 回覆 202，任務稍後才完成。產品的「完成率」應計算哪個事件？",
      "choices": [
        {
          "text": "收到 202 的請求比例",
          "feedback": "202 表示系統接收工作，還要觀察輸出是否成功交付。"
        },
        {
          "text": "在期限內產生可下載且有效的 PDF 的任務比例",
          "feedback": "完成事件包含使用者真正要拿到的結果與期限。"
        },
        {
          "text": "worker CPU 低於 70% 的比例",
          "feedback": "CPU 是容量訊號，無法顯示使用者是否拿到成品。"
        }
      ],
      "answer": 1,
      "explanation": "先把提交成功、處理成功、結果可讀分成事件；產品驗收以可用成品及期限判定。",
      "hint": "沿著使用者從上傳到下載的路徑想。",
      "minutes": 3
    },
    {
      "id": "sd-01-tradeoff",
      "chapter": "chapter-01",
      "lesson": "ch01-course-overview",
      "skill": "需求與驗收",
      "difficulty": 2,
      "type": "choice",
      "prompt": "原設計只接受每日一次報表，現在改為兩秒內回傳互動查詢。哪個改動最先影響架構？",
      "choices": [
        {
          "text": "把 batch job 的佇列優先權拉高，保留原本每小時一次的資料更新",
          "feedback": "較高優先權不能提供兩秒內的資料準備與回覆期限。"
        },
        {
          "text": "把報表服務拆成微服務，沿用原本批次處理的驗收標準",
          "feedback": "服務切分沒有重新定義查詢延遲與資料新鮮度。"
        },
        {
          "text": "重算排隊、計算及資料新鮮度預算，決定預計算與線上路徑",
          "feedback": "期限會改變資料準備方式與同步等待的上限。"
        }
      ],
      "answer": 2,
      "explanation": "兩秒需求會限制排隊與計算時間；昂貴處理可能要搬到離線預計算。",
      "hint": "找出會直接改變使用者等待時間的決策。",
      "minutes": 3
    },
    {
      "id": "sd-02-availability",
      "chapter": "chapter-02",
      "lesson": "ch02-high-availability",
      "skill": "可靠性",
      "difficulty": 1,
      "type": "number",
      "prompt": "30 天、每天 24 小時的月份，99.9% 可用性允許多少分鐘不可用？",
      "answer": 43.2,
      "tolerance": 0.01,
      "explanation": "30 × 24 × 60 × (1 − 0.999) = 43.2 分鐘。",
      "hint": "先算整月的總分鐘數。",
      "minutes": 3
    },
    {
      "id": "sd-02-little",
      "chapter": "chapter-02",
      "lesson": "ch02-performance",
      "skill": "容量估算",
      "difficulty": 2,
      "type": "number",
      "prompt": "穩態下平均每秒完成 120 個請求，平均端到端耗時 0.4 秒。依 Little's law，平均有多少個請求在系統內？",
      "answer": 48,
      "tolerance": 0.01,
      "explanation": "L = λW = 120 × 0.4 = 48；排隊與處理中的請求都計入。",
      "hint": "把每秒流量乘上平均停留秒數。",
      "minutes": 3
    },
    {
      "id": "sd-03-zone",
      "chapter": "chapter-03",
      "lesson": "ch03-regions-zones-datacenters-racks-servers",
      "skill": "故障容量",
      "difficulty": 2,
      "type": "number",
      "prompt": "均勻分散在三個 AZ 的服務，要在失去一個 AZ 後保留 18 台容量。至少共部署幾台？",
      "answer": 27,
      "tolerance": 0.01,
      "explanation": "三個 AZ 平均分配，剩餘比例為 2/3；18 ÷ (2/3) = 27。",
      "hint": "從故障後所需容量反推。",
      "minutes": 3
    },
    {
      "id": "sd-03-state",
      "chapter": "chapter-03",
      "lesson": "ch03-physical-vm-container-serverless",
      "skill": "故障容量",
      "difficulty": 2,
      "type": "choice",
      "prompt": "有狀態 worker 的容器重建後，工作必須接續。哪個設計提供可恢復的依據？",
      "choices": [
        {
          "text": "將完成進度與重試狀態寫入持久儲存，重新取得租約後接手",
          "feedback": "容器生命週期外的狀態能讓新程序判斷做到哪裡。"
        },
        {
          "text": "提高容器記憶體，程序結束前再一次寫出進度",
          "feedback": "突發當機不會等待結束處理，進度需在工作過程中保存。"
        },
        {
          "text": "把所有檔案留在容器可寫層",
          "feedback": "容器被替換時，可寫層通常也會消失。"
        }
      ],
      "answer": 0,
      "explanation": "工作進度、結果及持有者必須可重建；接手流程還要阻止過期 worker 寫入。",
      "hint": "換一個全新程序，它從哪裡知道已完成的步驟？",
      "minutes": 3
    },
    {
      "id": "sd-04-ack",
      "chapter": "chapter-04",
      "lesson": "c04-acknowledgment",
      "skill": "可靠訊息",
      "difficulty": 2,
      "type": "choice",
      "prompt": "worker 先 ACK，再提交資料庫，兩步之間當機。最直接的結果是？",
      "choices": [
        {
          "text": "資料庫一定會重做交易",
          "feedback": "訊息已確認，佇列通常不再提供這次重送。"
        },
        {
          "text": "工作可能遺失；應提交後 ACK，並處理重送造成的重複",
          "feedback": "提交前確認會讓未完成的工作失去重送機會。"
        },
        {
          "text": "訊息一定會重送兩次",
          "feedback": "ACK 已經成功時，無法依賴重送救回工作。"
        }
      ],
      "answer": 1,
      "explanation": "把 durable commit 放在 ACK 前。提交後 ACK 遺失時可能重送，因此消費端也需要去重或冪等效果。",
      "hint": "想像 ACK 已被 broker 收到，資料尚未落盤。",
      "minutes": 3
    },
    {
      "id": "sd-04-inflight",
      "chapter": "chapter-04",
      "lesson": "c04-blocking-io",
      "skill": "容量估算",
      "difficulty": 2,
      "type": "number",
      "prompt": "一個 HTTP client 每秒送出 300 次 RPC，每次平均等待 2 秒。沒有額外排隊時，平均多少 RPC 尚未完成？",
      "answer": 600,
      "tolerance": 0.01,
      "explanation": "300 × 2 = 600。改用非同步 I/O 後，仍要為這些在途請求保留連線與狀態。",
      "hint": "非同步改變執行緒使用方式，等待的工作仍然存在。",
      "minutes": 3
    },
    {
      "id": "sd-05-race",
      "chapter": "chapter-05",
      "lesson": "c05-metadata-cache",
      "skill": "快取一致性",
      "difficulty": 3,
      "type": "choice",
      "prompt": "讀者從 DB 讀到舊值後暫停；寫者更新 DB 並刪除快取；讀者恢復並回填舊值。哪個方案直接處理這個競爭？",
      "choices": [
        {
          "text": "寫者更新 DB 後只刪快取一次，讀者照原結果回填",
          "feedback": "題目中的競爭正是刪除後又被舊讀者回填。"
        },
        {
          "text": "把 TTL 設為一天",
          "feedback": "會延長錯誤值可見的時間。"
        },
        {
          "text": "回填時比較資料版本，拒絕比最新失效版本更舊的值",
          "feedback": "版本檢查能阻止已被更新淘汰的值重新出現。"
        }
      ],
      "answer": 2,
      "explanation": "更新事件攜帶單調版本；回填及失效都依版本判斷，避免刪除後又寫入舊版本。",
      "hint": "要辨認的是資料新舊，並非請求先後到達快取的時間。",
      "minutes": 3
    },
    {
      "id": "sd-05-cache",
      "chapter": "chapter-05",
      "lesson": "c05-metadata-cache",
      "skill": "容量估算",
      "difficulty": 1,
      "type": "number",
      "prompt": "讀流量 12,000 次／秒，快取命中率 95%，每次 miss 讀一次 DB。DB 每秒收到多少讀取？",
      "answer": 600,
      "tolerance": 0.01,
      "explanation": "12,000 × (1 − 0.95) = 600 次／秒。",
      "hint": "只把未命中的部分送到 DB。",
      "minutes": 3
    },
    {
      "id": "sd-06-backlog",
      "chapter": "chapter-06",
      "lesson": "c06-queue",
      "skill": "佇列與背壓",
      "difficulty": 2,
      "type": "number",
      "prompt": "尖峰每秒進入 180 件工作，處理能力 120 件／秒，持續 60 秒。從空佇列開始，尖峰結束時累積多少件？",
      "answer": 3600,
      "tolerance": 0.01,
      "explanation": "(180 − 120) × 60 = 3,600 件。",
      "hint": "使用淨流入率，不是總流入率。",
      "minutes": 3
    },
    {
      "id": "sd-06-drain",
      "chapter": "chapter-06",
      "lesson": "c06-queue",
      "skill": "佇列與背壓",
      "difficulty": 2,
      "type": "number",
      "prompt": "佇列已有 3,600 件，尖峰後持續流入 60 件／秒，worker 處理 120 件／秒。追平需要幾秒？",
      "answer": 60,
      "tolerance": 0.01,
      "explanation": "追平速度為 120 − 60 = 60 件／秒，3,600 ÷ 60 = 60 秒。",
      "hint": "新工作仍會占用一部分處理能力。",
      "minutes": 3
    },
    {
      "id": "sd-07-wal",
      "chapter": "chapter-07",
      "lesson": "c07-log",
      "skill": "儲存與索引",
      "difficulty": 2,
      "type": "choice",
      "prompt": "資料頁尚未寫回磁碟，資料庫卻已回覆提交成功。要從斷電恢復這筆交易，哪個順序合理？",
      "choices": [
        {
          "text": "先把對應的 WAL 提交紀錄持久化，再回覆成功",
          "feedback": "恢復時可依 WAL 重播尚未寫回資料頁的交易。"
        },
        {
          "text": "先回覆成功，下一分鐘再同步所有資料",
          "feedback": "回覆到同步之間可能遺失已承諾的資料。"
        },
        {
          "text": "只更新程序的 page cache",
          "feedback": "程序或機器故障後，尚未持久化的快取可能消失。"
        }
      ],
      "answer": 0,
      "explanation": "WAL 在資料頁之前持久化，讓提交與資料頁落盤可以分開安排。",
      "hint": "成功承諾必須有程序之外的恢復依據。",
      "minutes": 3
    },
    {
      "id": "sd-07-index",
      "chapter": "chapter-07",
      "lesson": "c07-index",
      "skill": "儲存與索引",
      "difficulty": 2,
      "type": "choice",
      "prompt": "查詢固定為 tenant_id = ?，再依 created_at DESC 取最近 100 筆。哪個索引最貼近這個存取模式？",
      "choices": [
        {
          "text": "(created_at, tenant_id) 且每次掃描所有租戶",
          "feedback": "排序在前可能要跳過大量其他租戶資料。"
        },
        {
          "text": "(status, created_at)，先掃出最近資料再依 tenant_id 篩選",
          "feedback": "沒有利用 tenant_id 縮小掃描範圍，可能讀過大量其他租戶。"
        },
        {
          "text": "(tenant_id, created_at)",
          "feedback": "先定位租戶範圍，再按時間讀前 100 筆。"
        }
      ],
      "answer": 2,
      "explanation": "複合索引的前綴支援租戶等值過濾，接著使用時間順序取得前幾筆。",
      "hint": "先縮小哪一段資料，再在其中排序？",
      "minutes": 3
    },
    {
      "id": "sd-08-cdn",
      "chapter": "chapter-08",
      "lesson": "c08-cdn",
      "skill": "資料分發",
      "difficulty": 1,
      "type": "number",
      "prompt": "影片流量為 80 Gbit/s，CDN byte hit ratio 為 90%。忽略協定額外負擔，原站要供應多少 Gbit/s？",
      "answer": 8,
      "tolerance": 0.01,
      "explanation": "80 × 10% = 8 Gbit/s；這裡使用位元組命中率而非請求命中率。",
      "hint": "用未被邊緣節點供應的流量比例。",
      "minutes": 3
    },
    {
      "id": "sd-08-resume",
      "chapter": "chapter-08",
      "lesson": "c08-large-push",
      "skill": "資料分發",
      "difficulty": 2,
      "type": "choice",
      "prompt": "SSE 客戶端收到事件 105 後斷線。重新連線時怎麼避免漏掉中間事件？",
      "choices": [
        {
          "text": "要求伺服器只送最新畫面",
          "feedback": "如果需要每個事件，直接送最新畫面會丟失中間變更。"
        },
        {
          "text": "帶回最後處理成功的事件 ID，從可重播日誌補送，客戶端容忍重複",
          "feedback": "可重播序號與去重能處理連線中斷造成的不確定位置。"
        },
        {
          "text": "重連後以伺服器目前時間作為游標，接收之後的新事件",
          "feedback": "會跳過斷線期間已寫入日誌但客戶端未處理的事件。"
        }
      ],
      "answer": 1,
      "explanation": "持續事件串流要有游標與保留範圍。游標過期時，改走完整快照後再接續。",
      "hint": "連線本身記不住已處理到哪一個業務事件。",
      "minutes": 3
    },
    {
      "id": "sd-09-idempotency",
      "chapter": "chapter-09",
      "lesson": "ch09-when-retry",
      "skill": "可靠訊息",
      "difficulty": 2,
      "type": "choice",
      "prompt": "付款 RPC 逾時，客戶端要重試同一次購買。冪等鍵應如何使用？",
      "choices": [
        {
          "text": "每次重試產生新鍵",
          "feedback": "新鍵會被當成另一個購買意圖。"
        },
        {
          "text": "以當下時間秒數作為所有客戶共用的鍵",
          "feedback": "會把不同購買錯誤地合併。"
        },
        {
          "text": "同一購買意圖重用同一鍵，伺服器保存處理結果",
          "feedback": "伺服器才能找回同一操作的進度或結果。"
        }
      ],
      "answer": 2,
      "explanation": "鍵代表業務意圖；驗證同鍵的 payload 一致，並把結果保存到可涵蓋重試的期間。",
      "hint": "逾時後未知的是結果，購買意圖沒有改變。",
      "minutes": 3
    },
    {
      "id": "sd-09-offset",
      "chapter": "chapter-09",
      "lesson": "ch09-consumer-offsets",
      "skill": "可靠訊息",
      "difficulty": 3,
      "type": "choice",
      "prompt": "同一 partition 的 offset 101 尚未完成，102 已完成。此時把連續完成位置提交到 102，當機後可能發生什麼？",
      "choices": [
        {
          "text": "101 被跳過；應只推進到連續完成區間的尾端",
          "feedback": "重啟從提交位置之後繼續，未完成的前洞可能永遠不再處理。"
        },
        {
          "text": "102 一定回滾",
          "feedback": "offset 提交不會自動回滾其他資料庫效果。"
        },
        {
          "text": "broker 會自動辨認 101 尚未處理",
          "feedback": "broker 不知道消費端每筆業務交易的完成狀態。"
        }
      ],
      "answer": 0,
      "explanation": "平行消費要追蹤完成集合，只有前面的缺口都補上，才推進可安全恢復的位置。",
      "hint": "檢查重啟後的第一筆會是哪一筆。",
      "minutes": 3
    },
    {
      "id": "sd-10-batch",
      "chapter": "chapter-10",
      "lesson": "ch10-batching",
      "skill": "效能與批次",
      "difficulty": 2,
      "type": "number",
      "prompt": "請求等間隔每 2 ms 到達，累積 10 筆即送出。第一筆為湊滿這一批要等幾 ms？",
      "answer": 18,
      "tolerance": 0.01,
      "explanation": "還要等其餘 9 筆，9 × 2 = 18 ms。",
      "hint": "第一筆已經在批次裡。",
      "minutes": 3
    },
    {
      "id": "sd-10-compress",
      "chapter": "chapter-10",
      "lesson": "ch10-compression",
      "skill": "效能與批次",
      "difficulty": 2,
      "type": "number",
      "prompt": "傳送 1 MB（十進位）資料，連線為 100 Mbit/s。壓縮到 0.25 MB 需要 4 ms，忽略解壓縮及其他延遲。總共省下幾 ms？",
      "answer": 56,
      "tolerance": 0.01,
      "explanation": "原傳輸 80 ms；壓縮後 20 + 4 = 24 ms，節省 56 ms。",
      "hint": "MB 轉成 Mbit 要乘 8。",
      "minutes": 3
    },
    {
      "id": "sd-11-fence",
      "chapter": "chapter-11",
      "lesson": "ch11-rebalancing",
      "skill": "分區與協調",
      "difficulty": 3,
      "type": "choice",
      "prompt": "worker A 租約過期，B 已接手；A 從暫停恢復後仍想寫入。下游應用什麼判斷拒絕舊擁有者？",
      "choices": [
        {
          "text": "只看 A 的機器名稱",
          "feedback": "同一台機器可能持有過去的不同租約。"
        },
        {
          "text": "檢查單調遞增的 fencing token，拒絕較舊的世代",
          "feedback": "儲存端可依世代辨認過期擁有者。"
        },
        {
          "text": "要求 A 再等一秒",
          "feedback": "等待時間無法證明舊寫入已停止。"
        }
      ],
      "answer": 1,
      "explanation": "新租約取得更高世代；真正接受副作用的儲存端也要檢查該世代。",
      "hint": "鎖失效後，舊程序仍可能繼續執行。",
      "minutes": 3
    },
    {
      "id": "sd-11-partitions",
      "chapter": "chapter-11",
      "lesson": "ch11-scale-consumption",
      "skill": "分區與協調",
      "difficulty": 2,
      "type": "number",
      "prompt": "單一 consumer group 有 8 個 partition，每個 partition 同時最多一個活躍 consumer。啟動 12 個 consumer，最多幾個能同時拿到工作？",
      "answer": 8,
      "tolerance": 0.01,
      "explanation": "活躍並行度受 8 個 partition 限制，額外 4 個 consumer 會閒置。",
      "hint": "比較 consumer 數與 partition 數。",
      "minutes": 3
    },
    {
      "id": "sd-12-bucket",
      "chapter": "chapter-12",
      "lesson": "c12-rate-limiting",
      "skill": "過載控制",
      "difficulty": 2,
      "type": "number",
      "prompt": "Token bucket 容量 50，初始已滿，每秒補 20 tokens。一開始同時來 70 個需各 1 token 的請求，立刻可接受幾個？",
      "answer": 50,
      "tolerance": 0.01,
      "explanation": "瞬間可用量是桶中現有的 50 tokens，後續才按每秒 20 補入。",
      "hint": "區分瞬間突發容量與長期速率。",
      "minutes": 3
    },
    {
      "id": "sd-12-scale",
      "chapter": "chapter-12",
      "lesson": "c12-autoscaling",
      "skill": "過載控制",
      "difficulty": 2,
      "type": "choice",
      "prompt": "突發流量一分鐘就結束，擴容啟動需要兩分鐘。哪個措施直接保護這一分鐘？",
      "choices": [
        {
          "text": "只提高擴容目標值",
          "feedback": "新機器來不及處理當下尖峰。"
        },
        {
          "text": "立刻關閉所有容量上限",
          "feedback": "啟動時間依然存在，並可能導致過量擴容。"
        },
        {
          "text": "預留容量，搭配有界佇列與入場限制",
          "feedback": "現有資源與可控等待能在新機器尚未到位時保護服務。"
        }
      ],
      "answer": 2,
      "explanation": "擴容有反應時間；突發保護依賴現有餘裕、等待上限及適量拒絕。",
      "hint": "新容量何時才會真的開始服務？",
      "minutes": 3
    },
    {
      "id": "sd-13-bulkhead",
      "chapter": "chapter-13",
      "lesson": "c13-bulkhead",
      "skill": "故障隔離",
      "difficulty": 2,
      "type": "choice",
      "prompt": "寄信服務變慢占滿共用連線池，連查訂單也逾時。最直接的隔離手段是？",
      "choices": [
        {
          "text": "寄信與查詢各自設連線／並行預算",
          "feedback": "慢依賴只能耗盡自己的配額，其他路徑可繼續。"
        },
        {
          "text": "共用池維持不變，只為寄信增加重試次數",
          "feedback": "慢路徑會保留更多請求並占用共用資源。"
        },
        {
          "text": "無上限地增加連線",
          "feedback": "下游及記憶體負擔會一起上升。"
        }
      ],
      "answer": 0,
      "explanation": "依工作類型切分資源池並限制排隊長度，讓失敗集中在受影響的路徑。",
      "hint": "哪些工作現在共用同一個有限資源？",
      "minutes": 3
    },
    {
      "id": "sd-13-halfopen",
      "chapter": "chapter-13",
      "lesson": "c13-circuit-breaker",
      "skill": "故障隔離",
      "difficulty": 2,
      "type": "choice",
      "prompt": "Circuit breaker 開啟後等待冷卻，應如何試探恢復？",
      "choices": [
        {
          "text": "同時放進所有積壓請求",
          "feedback": "可能在剛恢復時再次壓垮下游。"
        },
        {
          "text": "只放少量探測請求，觀察成功後逐步恢復",
          "feedback": "有限探測能用小成本確認下游是否可服務。"
        },
        {
          "text": "固定等五分鐘後直接關閉 breaker，恢復全部流量",
          "feedback": "時間過去沒有證明下游已恢復，仍應用小量探測確認。"
        }
      ],
      "answer": 1,
      "explanation": "Half-open 階段限制探測並行量，成功才回到正常流量；失敗則再冷卻。",
      "hint": "恢復試探的流量也要有上限。",
      "minutes": 3
    },
    {
      "id": "sd-14-fanout",
      "chapter": "chapter-14",
      "lesson": "c14-the-end",
      "skill": "可靠性",
      "difficulty": 3,
      "type": "number",
      "prompt": "一個頁面必須等 10 個相互獨立的依賴全部成功，每個成功率 99%。頁面成功率約為多少百分比？答案到小數點後兩位。",
      "answer": 90.44,
      "tolerance": 0.02,
      "explanation": "0.99 的 10 次方約 0.904382，所以頁面成功率約 90.44%。",
      "hint": "全部成功的獨立事件需要相乘。",
      "minutes": 3
    },
    {
      "id": "sd-14-degrade",
      "chapter": "chapter-14",
      "lesson": "c14-the-end",
      "skill": "故障隔離",
      "difficulty": 2,
      "type": "choice",
      "prompt": "推薦卡片故障卻讓整個訂單頁無法開啟。哪個驗收條件最適合改善這個問題？",
      "choices": [
        {
          "text": "每個 API 都回 HTTP 200",
          "feedback": "可能把內容錯誤藏進成功狀態。"
        },
        {
          "text": "先提高共用 HTTP client 的逾時，讓推薦多等十秒",
          "feedback": "會延長訂單核心頁面的等待，未建立可選功能的隔離。"
        },
        {
          "text": "推薦逾時時顯示預設備選，訂單核心操作仍可完成",
          "feedback": "把可選依賴與核心成功條件切開。"
        }
      ],
      "answer": 2,
      "explanation": "先識別核心路徑，再設各依賴期限與降級內容，避免可選功能決定整頁可用性。",
      "hint": "哪些功能可以延後，哪些功能必須完成？",
      "minutes": 3
    },
    {
      "id": "sd-15-revoke",
      "chapter": "chapter-15",
      "lesson": "c15-url-shortening",
      "skill": "快取一致性",
      "difficulty": 2,
      "type": "choice",
      "prompt": "短網址停用必須在 5 秒內生效，現有 TTL 為 60 秒。哪個修改直接滿足這個契約？",
      "choices": [
        {
          "text": "將撤銷版本送到服務節點，讀取時拒絕舊版本，並驗證傳播上限",
          "feedback": "停用事件要有受控的傳播期限及舊版本拒絕規則。"
        },
        {
          "text": "只將 TTL 從 60 秒改成 10 秒",
          "feedback": "10 秒的最壞過期時間仍超過停用後 5 秒的期限。"
        },
        {
          "text": "只清除寫入區域的快取，其他區域等下一次更新",
          "feedback": "其他區域仍可能繼續依舊值跳轉，撤銷期限需涵蓋所有服務區域。"
        }
      ],
      "answer": 0,
      "explanation": "撤銷有硬期限時，快取策略要包含失效傳播、版本判斷與逾期節點處理。",
      "hint": "用戶期待停止的是實際跳轉行為。",
      "minutes": 3
    },
    {
      "id": "sd-15-base62",
      "chapter": "chapter-15",
      "lesson": "c15-guidelines",
      "skill": "需求與驗收",
      "difficulty": 2,
      "type": "number",
      "prompt": "固定 6 字元、每字元有 62 種選擇的短碼，共有多少種不同組合？",
      "answer": 56800235584,
      "tolerance": 0,
      "explanation": "62⁶ = 56,800,235,584。這是碼空間大小；隨機發碼的碰撞要另外處理。",
      "hint": "每個位置的選擇數相乘。",
      "minutes": 3
    },
    {
      "id": "sd-16-precision",
      "chapter": "chapter-16",
      "lesson": "c16-fraud-detection",
      "skill": "模型品質",
      "difficulty": 2,
      "type": "number",
      "prompt": "詐騙偵測標出 10,000 筆，其中 800 筆確實詐騙。Precision 是多少百分比？",
      "answer": 8,
      "tolerance": 0.01,
      "explanation": "Precision = 真陽性 ÷ 全部標記陽性 = 800 / 10,000 = 8%。",
      "hint": "分母是系統標出的全部案件。",
      "minutes": 3
    },
    {
      "id": "sd-16-auth",
      "chapter": "chapter-16",
      "lesson": "c16-auth-system",
      "skill": "權限與資料治理",
      "difficulty": 2,
      "type": "choice",
      "prompt": "JWT 簽章正確且未過期，使用者剛被移出某文件的群組。讀取該文件時還應檢查什麼？",
      "choices": [
        {
          "text": "只要 JWT 有效就回傳文件",
          "feedback": "身分憑證有效不表示目前仍擁有這份文件的權限。"
        },
        {
          "text": "文件目前的授權關係及撤銷策略",
          "feedback": "存取判斷需要把已識別的身分與最新資源權限連起來。"
        },
        {
          "text": "只查 JWT 內登入時保存的群組清單",
          "feedback": "群組已被撤銷，登入時的舊清單可能不符合目前權限。"
        }
      ],
      "answer": 1,
      "explanation": "以使用者、資源及目前授權狀態決定存取；群組撤銷的傳播期限要符合產品需求。",
      "hint": "身分通過後，還要回答能否讀這一份資料。",
      "minutes": 3
    },
    {
      "id": "sd-17-pit",
      "chapter": "chapter-17",
      "lesson": "c17-feature-store",
      "skill": "ML 資料工程",
      "difficulty": 3,
      "type": "choice",
      "prompt": "預測 10:00 是否下單的訓練資料，join 到 10:05 才到達的使用者特徵。這會造成什麼問題？",
      "choices": [
        {
          "text": "保留這個 join，因為特徵的事件時間仍早於下單",
          "feedback": "實際可取得時間也要符合預測時點，晚到資料仍可能洩漏未來資訊。"
        },
        {
          "text": "改成隨機切分 train/test，讓兩邊都有晚到特徵",
          "feedback": "兩邊都洩漏資訊會讓離線結果更樂觀，無法重現線上條件。"
        },
        {
          "text": "時間洩漏；應使用預測當下可取得的特徵版本",
          "feedback": "離線訓練用了線上決策當時無法知道的資訊。"
        }
      ],
      "answer": 2,
      "explanation": "Point-in-time join 要尊重事件時間與可用時間，重建當時能做出的決策。",
      "hint": "站在 10:00 的服務視角，它已經知道什麼？",
      "minutes": 3
    },
    {
      "id": "sd-17-features",
      "chapter": "chapter-17",
      "lesson": "c17-feature-store",
      "skill": "ML 資料工程",
      "difficulty": 2,
      "type": "number",
      "prompt": "每秒 2,000 次推論，每次讀 5 個特徵，特徵快取命中率 90%。每秒遠端 feature lookup 是多少次？",
      "answer": 1000,
      "tolerance": 0.01,
      "explanation": "2,000 × 5 × 10% = 1,000。批次讀取可讓 RPC 數比 lookup 數更少。",
      "hint": "先算邏輯特徵讀取，再乘 miss 比例。",
      "minutes": 3
    },
    {
      "id": "sd-18-memory",
      "chapter": "chapter-18",
      "lesson": "c18-training-memory",
      "skill": "分散式訓練",
      "difficulty": 2,
      "type": "number",
      "prompt": "70B 模型每參數訓練狀態占 16 bytes，以十進位 GB 計，理想平均分片到 32 張 GPU，每張承擔多少 GB 訓練狀態？",
      "answer": 35,
      "tolerance": 0.01,
      "explanation": "70 × 16 ÷ 32 = 35 GB；activations 與暫時 buffer 需再加到單卡預算。",
      "hint": "十億參數乘每參數 bytes 就得到十進位 GB。",
      "minutes": 3
    },
    {
      "id": "sd-18-restart",
      "chapter": "chapter-18",
      "lesson": "c18-training-recovery",
      "skill": "分散式訓練",
      "difficulty": 3,
      "type": "choice",
      "prompt": "訓練恢復後 loss 走勢異常，checkpoint 只有權重。要延續 Adam 訓練軌跡，還需要保存哪一組狀態？",
      "choices": [
        {
          "text": "Optimizer、scheduler、step、隨機狀態與資料讀取位置",
          "feedback": "這些狀態共同決定後續梯度更新與樣本順序。"
        },
        {
          "text": "保存權重與 step，但重新初始化 Adam 和 sampler",
          "feedback": "動量、二階矩與資料順序改變，後續訓練軌跡也會改變。"
        },
        {
          "text": "保存 optimizer 與 scheduler，但重啟時從資料集第一筆開始",
          "feedback": "會重新訓練已看過的資料，進度與隨機狀態仍需恢復。"
        }
      ],
      "answer": 0,
      "explanation": "完整重啟要還原模型更新、隨機性及資料進度，並確認分片的 checkpoint 是同一個一致版本。",
      "hint": "下一個訓練步驟除了權重，還依賴哪些值？",
      "minutes": 3
    },
    {
      "id": "sd-19-kv",
      "chapter": "chapter-19",
      "lesson": "c19-kv-cache",
      "skill": "LLM 推論",
      "difficulty": 2,
      "type": "number",
      "prompt": "模型有 32 層、8 個 KV heads、head dimension 128、每元素 2 bytes。K 和 V 都儲存，每 token 的 KV cache 是多少 KiB？",
      "answer": 128,
      "tolerance": 0.01,
      "explanation": "2 × 32 × 8 × 128 × 2 = 131,072 bytes = 128 KiB。",
      "hint": "最前面的 2 對應 K 與 V。",
      "minutes": 3
    },
    {
      "id": "sd-19-scheduling",
      "chapter": "chapter-19",
      "lesson": "c19-llm-scheduler",
      "skill": "LLM 推論",
      "difficulty": 3,
      "type": "choice",
      "prompt": "短聊天的 token 間隔被幾個長 prompt 的 prefill 拉高。哪個排程調整直接緩解這種干擾？",
      "choices": [
        {
          "text": "所有新 prompt 都一次完整 prefill",
          "feedback": "長 prefill 會繼續占住連續服務時間。"
        },
        {
          "text": "限制每輪 prefill token 預算並分塊，保留 decode 服務機會",
          "feedback": "可切開長輸入工作，讓已開始生成的請求持續前進。"
        },
        {
          "text": "只提高最大 context 長度",
          "feedback": "會增加可能的長工作與 KV 壓力。"
        }
      ],
      "answer": 1,
      "explanation": "Chunked prefill 與有界 token 排程可以調整 TTFT 與 token 間延遲的取捨，需一起觀察兩個指標。",
      "hint": "哪一種工作現在連續占用太久？",
      "minutes": 3
    },
    {
      "id": "sd-20-access",
      "chapter": "chapter-20",
      "lesson": "c20-rag-security-eval",
      "skill": "權限與資料治理",
      "difficulty": 3,
      "type": "choice",
      "prompt": "RAG 檢索命中其他租戶的文件，UI 把引用隱藏，內容已經送進模型。應在哪裡修正？",
      "choices": [
        {
          "text": "只把模型 temperature 降到 0",
          "feedback": "生成隨機性不會提供資料存取隔離。"
        },
        {
          "text": "只在答案完成後，依 ACL 把引用與文件名稱遮住",
          "feedback": "模型已讀到未授權的內容，仍可能在答案中洩露文字。"
        },
        {
          "text": "在檢索與 context 組裝時依目前權限過濾，隔離租戶快取",
          "feedback": "未授權內容應在模型讀到前就被排除。"
        }
      ],
      "answer": 2,
      "explanation": "權限條件要跟著文件、chunk、向量索引與快取傳遞；送入模型前再次確認目前版本。",
      "hint": "檢查資料第一次離開授權範圍的位置。",
      "minutes": 3
    },
    {
      "id": "sd-20-recall",
      "chapter": "chapter-20",
      "lesson": "c20-rag-retrieval",
      "skill": "檢索與排序",
      "difficulty": 2,
      "type": "number",
      "prompt": "測試問題共有 4 份相關文件，top-10 找到其中 3 份。Recall@10 是多少百分比？",
      "answer": 75,
      "tolerance": 0.01,
      "explanation": "3 ÷ 4 = 75%。分母是所有已知相關文件，不是取回的 10 份。",
      "hint": "召回率問的是應該找到的資料找回了多少。",
      "minutes": 3
    },
    {
      "id": "sd-21-success",
      "chapter": "chapter-21",
      "lesson": "c21-agent-budget",
      "skill": "Agent 工作流",
      "difficulty": 2,
      "type": "number",
      "prompt": "每一步成功率 95%，8 步都成功才完成，假設各步獨立且不重試。端到端成功率約為多少百分比？",
      "answer": 66.34,
      "tolerance": 0.02,
      "explanation": "0.95⁸ ≈ 0.66342，即 66.34%。",
      "hint": "必要步驟的成功率相乘。",
      "minutes": 3
    },
    {
      "id": "sd-21-tool",
      "chapter": "chapter-21",
      "lesson": "c21-agent-permissions",
      "skill": "Agent 工作流",
      "difficulty": 3,
      "type": "choice",
      "prompt": "模型提議退款，工具呼叫在網路逾時後重試。最合理的執行設計是？",
      "choices": [
        {
          "text": "由服務端驗證退款權限與金額，綁定同一操作 ID，再回查或重試",
          "feedback": "權限與副作用由受控服務判斷，操作 ID 讓重試能找回同一結果。"
        },
        {
          "text": "只驗證模型輸出的 JSON schema，金額符合型別就執行",
          "feedback": "型別正確仍需驗證使用者是否有權執行這筆退款。"
        },
        {
          "text": "逾時後每次換一個退款 ID",
          "feedback": "會讓同一意圖被視為多次退款。"
        }
      ],
      "answer": 0,
      "explanation": "工具服務同時檢查授權、預算及操作識別；狀態機保存提案、批准、執行與結果。",
      "hint": "把模型提案與會產生金錢效果的動作接起來時，要有哪些依據？",
      "minutes": 3
    },
    {
      "id": "sd-22-cost",
      "chapter": "chapter-22",
      "lesson": "c22-llm-economics",
      "skill": "LLMOps",
      "difficulty": 2,
      "type": "number",
      "prompt": "一天全部模型呼叫與重試共花 240 美元，成功完成 600 個任務。每成功任務成本是多少美元？",
      "answer": 0.4,
      "tolerance": 0.001,
      "explanation": "240 ÷ 600 = 0.40 美元；分子包含失敗與重試造成的花費。",
      "hint": "使用總支出除以成功完成的任務數。",
      "minutes": 3
    },
    {
      "id": "sd-22-release",
      "chapter": "chapter-22",
      "lesson": "c22-llm-evaluation",
      "skill": "LLMOps",
      "difficulty": 3,
      "type": "choice",
      "prompt": "新版整體答題率提高，但付費客戶最常用的財務問題錯誤增加。哪個發布門檻最合理？",
      "choices": [
        {
          "text": "只看整體平均分數",
          "feedback": "平均值可能被大量容易問題拉高。"
        },
        {
          "text": "對關鍵切片設門檻，配對比較同一批問題，並保留回滾路徑",
          "feedback": "可辨認重要任務退步，並把發布與使用者真正需求對齊。"
        },
        {
          "text": "先讓所有客戶使用再收集資料",
          "feedback": "已知的核心場景退步可在全面發布前攔下。"
        }
      ],
      "answer": 1,
      "explanation": "評估集應涵蓋實際任務與重要切片；總分、關鍵退步、延遲與成本一起形成發布門檻。",
      "hint": "錯誤集中在哪一種高價值任務？",
      "minutes": 3
    },
    {
      "id": "sd-23-rank",
      "chapter": "chapter-23",
      "lesson": "c23-search-ranking",
      "skill": "檢索與排序",
      "difficulty": 2,
      "type": "number",
      "prompt": "500 個候選，每候選 0.2 ms，可同時處理 10 個，其他階段共 100 ms。按整批波次計算，總延遲是多少 ms？",
      "answer": 110,
      "tolerance": 0.01,
      "explanation": "ceil(500 ÷ 10) × 0.2 + 100 = 110 ms。",
      "hint": "先算需要幾個波次。",
      "minutes": 3
    },
    {
      "id": "sd-23-freshness",
      "chapter": "chapter-23",
      "lesson": "c23-recommendation",
      "skill": "ML 資料工程",
      "difficulty": 3,
      "type": "choice",
      "prompt": "推薦服務要立即排除已售完商品，向量索引每小時更新一次。哪個設計最直接？",
      "choices": [
        {
          "text": "召回後用即時庫存服務過濾，必要時補候選",
          "feedback": "慢更新的召回索引與快變動的可售狀態可分工。"
        },
        {
          "text": "只清空結果快取，每小時才更新索引中的庫存",
          "feedback": "清空快取後仍會讀到尚未更新的舊庫存資料。"
        },
        {
          "text": "把召回 top-k 加倍，仍直接顯示索引中的可售狀態",
          "feedback": "召回更多候選沒有修正過期的可售狀態。"
        }
      ],
      "answer": 0,
      "explanation": "把高頻變動且有硬限制的狀態放在線上檢查路徑，並為候選不足設補取策略。",
      "hint": "庫存正確性應在哪個時間點驗證？",
      "minutes": 3
    },
    {
      "id": "sd-24-replicas",
      "chapter": "chapter-24",
      "lesson": "c24-capstone-requirements",
      "skill": "LLM 容量設計",
      "difficulty": 3,
      "type": "number",
      "prompt": "尖峰需 168,000 output tokens/s，每 replica 在目標 SLO 下可處理 6,000 tokens/s，最多使用 70% 容量。至少需要幾個 replica？",
      "answer": 40,
      "tolerance": 0,
      "explanation": "ceil(168,000 ÷ (6,000 × 0.7)) = 40。",
      "hint": "把可使用容量先扣掉 30% 餘裕，再向上取整。",
      "minutes": 3
    },
    {
      "id": "sd-24-outage",
      "chapter": "chapter-24",
      "lesson": "c24-capstone-failures",
      "skill": "LLM 容量設計",
      "difficulty": 3,
      "type": "choice",
      "prompt": "LLM 服務失去一個 AZ，剩餘 decode 容量不足。當下哪個策略可讓承諾內的請求繼續完成？",
      "choices": [
        {
          "text": "讓所有請求無限排隊",
          "feedback": "等待會不斷增長，逾時與重試又會增加負載。"
        },
        {
          "text": "每個逾時都同時重試三個 provider",
          "feedback": "相關失敗時容易放大流量與費用。"
        },
        {
          "text": "以期限、租戶配額與 token 預算控制入場，按預設策略路由或降級",
          "feedback": "把有限容量分配給可在期限內完成的工作，並清楚回應超量請求。"
        }
      ],
      "answer": 2,
      "explanation": "故障預案要涵蓋剩餘容量、入場政策、替代模型品質及費用，演練時一起驗證。",
      "hint": "剩餘資源能完成多少承諾，應如何分配？",
      "minutes": 3
    },
    {
      "id": "sd-review-number-1",
      "chapter": "chapter-02",
      "lesson": "ch02-system-requirements",
      "skill": "容量估算",
      "difficulty": 2,
      "type": "number",
      "prompt": "轉檔任務的期限是300秒，p95排隊45秒、處理210秒、上傳25秒。剩下多少秒可供其他步驟使用？",
      "answer": 20,
      "tolerance": 0.01,
      "explanation": "300−45−210−25=20秒；期限預算要包含排隊與交付。",
      "hint": "先把三段耗時相加。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-2",
      "chapter": "chapter-02",
      "lesson": "ch02-scalability",
      "skill": "容量估算",
      "difficulty": 2,
      "type": "number",
      "prompt": "程式有20%的時間必須串行，其餘80%可完美分給4台。依 Amdahl 定律，加速倍率是多少？",
      "answer": 2.5,
      "tolerance": 0.01,
      "explanation": "加速倍率=1/(0.2+0.8/4)=2.5。串行部分限制整體擴充收益。",
      "hint": "先算原工作量現在還需要多少比例的時間。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-3",
      "chapter": "chapter-02",
      "lesson": "ch02-durability",
      "skill": "可靠性",
      "difficulty": 2,
      "type": "number",
      "prompt": "服務每秒接受80筆寫入，非同步副本落後4秒。若主區域與未複寫資料同時遺失，估計有多少筆已接受寫入處於風險中？",
      "answer": 320,
      "tolerance": 0.01,
      "explanation": "80×4=320筆。這個估算將寫入率與實際複寫落後時間連起來。",
      "hint": "乘上尚未複寫的時間窗口。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-4",
      "chapter": "chapter-02",
      "lesson": "ch02-references",
      "skill": "容量估算",
      "difficulty": 2,
      "type": "number",
      "prompt": "用 Little's law 審查壓測報告：平均在途600筆、完成率200筆/秒，平均端到端耗時應是多少秒？",
      "answer": 3,
      "tolerance": 0.01,
      "explanation": "W=L/λ=600/200=3秒；三個值必須來自相同穩態窗口。",
      "hint": "把在途量除以完成率。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-5",
      "chapter": "chapter-03",
      "lesson": "ch03-references",
      "skill": "故障容量",
      "difficulty": 2,
      "type": "number",
      "prompt": "一個服務均分在4個故障域，要在任一故障域停機後保留3000 req/s。每個故障域至少要有多少 req/s 容量？",
      "answer": 1000,
      "tolerance": 0.01,
      "explanation": "故障後剩3域，所以每域至少3000/3=1000 req/s。",
      "hint": "從仍存活的故障域反推。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-6",
      "chapter": "chapter-06",
      "lesson": "c06-thread-pool",
      "skill": "佇列與背壓",
      "difficulty": 2,
      "type": "number",
      "prompt": "8條worker執行緒，每件工作耗時0.5秒，忽略其他開銷。穩態最大處理率是多少件/秒？",
      "answer": 16,
      "tolerance": 0.01,
      "explanation": "每條每秒完成2件，8×2=16。無界等待佇列不會提高這個上限。",
      "hint": "先算單一worker的服務率。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-7",
      "chapter": "chapter-06",
      "lesson": "c06-big-compute",
      "skill": "效能與批次",
      "difficulty": 2,
      "type": "number",
      "prompt": "4份平行子工作耗時10、12、15、80秒，合併耗時5秒。全部必須完成的結果最早在第幾秒可交付？",
      "answer": 85,
      "tolerance": 0.01,
      "explanation": "平行階段由最慢的80秒決定，再加5秒合併，合計85秒。",
      "hint": "聚合等待的是最慢子工作。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-8",
      "chapter": "chapter-07",
      "lesson": "c07-time-series",
      "skill": "儲存與索引",
      "difficulty": 2,
      "type": "number",
      "prompt": "一個指標有100個host、20個endpoint、5個status，所有組合都出現。最多有多少條時間序列？",
      "answer": 10000,
      "tolerance": 0.01,
      "explanation": "100×20×5=10000條。增加高基數標籤會把儲存與查詢工作量一起放大。",
      "hint": "標籤組合數相乘。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-9",
      "chapter": "chapter-07",
      "lesson": "c07-btree",
      "skill": "儲存與索引",
      "difficulty": 2,
      "type": "number",
      "prompt": "一棵理想滿 B+ tree 每個內部節點有100個子節點，每個葉節點100筆資料。從根走兩條邊到葉時可存幾筆？",
      "answer": 1000000,
      "tolerance": 0.01,
      "explanation": "100²個葉×100筆=1000000筆，根、內部、葉共三層。",
      "hint": "分清楚邊的層數與每葉筆數。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-10",
      "chapter": "chapter-07",
      "lesson": "c07-rocksdb",
      "skill": "儲存與索引",
      "difficulty": 2,
      "type": "number",
      "prompt": "應用每秒寫20 MB，測得寫入放大為6，裝置持續寫能力100 MB/s。為維持穩態，至少還差多少 MB/s 寫頻寬？",
      "answer": 20,
      "tolerance": 0.01,
      "explanation": "20×6=120 MB/s，大於100，短缺20 MB/s；長期會累積 compaction 債務。",
      "hint": "先把邏輯寫入轉成裝置實際寫入。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-11",
      "chapter": "chapter-08",
      "lesson": "c08-video-http",
      "skill": "資料分發",
      "difficulty": 2,
      "type": "number",
      "prompt": "10萬人同時觀看平均4 Mbit/s的影片，忽略額外開銷，總邊緣輸出是幾 Gbit/s？",
      "answer": 400,
      "tolerance": 0.01,
      "explanation": "100000×4/1000=400 Gbit/s；估算原站還要乘未命中的位元組比例。",
      "hint": "先算 Mbit/s，再轉 Gbit/s。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-12",
      "chapter": "chapter-08",
      "lesson": "c08-references",
      "skill": "資料分發",
      "difficulty": 2,
      "type": "number",
      "prompt": "資料每秒產生50個事件，重播日誌保留120秒。客戶端斷線150秒後回來，最少有幾秒的事件已超過保留範圍？",
      "answer": 30,
      "tolerance": 0.01,
      "explanation": "150−120=30秒；游標已過期時要取得完整快照，再從快照版本接續。",
      "hint": "比較斷線時間與保留窗口。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-13",
      "chapter": "chapter-11",
      "lesson": "ch11-real-world-partitioning",
      "skill": "分區與協調",
      "difficulty": 2,
      "type": "number",
      "prompt": "256個邏輯桶平均交給8台worker；擴充成16台後，平均每台負責幾個桶？",
      "answer": 16,
      "tolerance": 0.01,
      "explanation": "256/16=16個桶。固定邏輯桶使重新分配不必改所有key的雜湊規則。",
      "hint": "桶數固定，改變的是owner數。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-14",
      "chapter": "chapter-11",
      "lesson": "ch11-consistent-hashing",
      "skill": "分區與協調",
      "difficulty": 2,
      "type": "number",
      "prompt": "一致性雜湊在理想均勻且等權重時，從4台擴充到5台，新節點預期接手原資料的百分之多少？",
      "answer": 20,
      "tolerance": 0.01,
      "explanation": "新節點占1/5=20%。實際分布還要看虛擬節點與key偏斜。",
      "hint": "新節點在新叢集裡的份額是多少？",
      "minutes": 3
    },
    {
      "id": "sd-review-number-15",
      "chapter": "chapter-12",
      "lesson": "c12-system-overload",
      "skill": "佇列與背壓",
      "difficulty": 2,
      "type": "number",
      "prompt": "入口持續500 req/s，服務能力400 req/s，從空佇列開始120秒後有多少排隊請求？",
      "answer": 12000,
      "tolerance": 0.01,
      "explanation": "(500−400)×120=12000。持續超載下，單純增加佇列會增加等待。",
      "hint": "使用淨流入量。留意題目給定的單位與條件。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-16",
      "chapter": "chapter-13",
      "lesson": "c13-sync-async-clients",
      "skill": "容量估算",
      "difficulty": 2,
      "type": "number",
      "prompt": "非同步client每秒發出1000個請求，每個平均等2秒，平均在途2000個。每個在途狀態占4 KiB，總共占幾 KiB？",
      "answer": 8000,
      "tolerance": 0.01,
      "explanation": "2000×4=8000 KiB。非同步I/O減少阻塞執行緒，仍要配置在途狀態。",
      "hint": "題目已給在途量，乘每筆狀態大小。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-17",
      "chapter": "chapter-13",
      "lesson": "c13-shuffle-sharding",
      "skill": "故障容量",
      "difficulty": 2,
      "type": "number",
      "prompt": "8台機器中不重複選2台作為租戶的shard，不計順序，共有多少種組合？",
      "answer": 28,
      "tolerance": 0.01,
      "explanation": "C(8,2)=8×7/2=28；不同租戶共享部分機器時仍可能受同一故障影響。",
      "hint": "選完兩台後，把順序重複的配對除掉。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-18",
      "chapter": "chapter-18",
      "lesson": "c18-parallelism",
      "skill": "分散式訓練",
      "difficulty": 2,
      "type": "number",
      "prompt": "64張GPU，TP=4、PP=2，各群組不重疊且沒有其他平行維度，DP是多少？",
      "answer": 8,
      "tolerance": 0.01,
      "explanation": "DP=64/(4×2)=8。先把每份模型占用的TP×PP算出來。",
      "hint": "總GPU數除以一份模型所需GPU。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-19",
      "chapter": "chapter-19",
      "lesson": "c19-prefill-decode",
      "skill": "LLM 容量設計",
      "difficulty": 2,
      "type": "number",
      "prompt": "TTFT=0.4秒，第一個token之後每隔0.025秒再出一個token，共輸出101個tokens。端到端生成時間是多少秒？",
      "answer": 2.9,
      "tolerance": 0.01,
      "explanation": "0.4+(101−1)×0.025=2.9秒。第一個token已包含在TTFT。",
      "hint": "後續間隔的數量比token數少一。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-20",
      "chapter": "chapter-23",
      "lesson": "c23-multimodal",
      "skill": "容量估算",
      "difficulty": 2,
      "type": "number",
      "prompt": "10分鐘影片以每秒2幀抽樣，每幀預處理20 ms，單worker串行處理，忽略解碼時間。至少需幾秒？",
      "answer": 24,
      "tolerance": 0.01,
      "explanation": "10×60×2=1200幀，1200×0.020=24秒。影音pipeline還要另算解碼與模型推論。",
      "hint": "先算抽樣幀數。留意題目給定的單位與條件。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-21",
      "chapter": "chapter-03",
      "lesson": "c03-multi-region",
      "skill": "故障容量",
      "difficulty": 2,
      "type": "number",
      "prompt": "故障偵測20秒、隔離舊主10秒、提升副本25秒、路由與重連15秒，四步串行時RTO是多少秒？",
      "answer": 70,
      "tolerance": 0.01,
      "explanation": "20+10+25+15=70秒。能重疊的工作才從關鍵路徑扣除。",
      "hint": "沿著必須依序完成的恢復步驟計算。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-22",
      "chapter": "chapter-18",
      "lesson": "c18-nccl-topology",
      "skill": "分散式訓練",
      "difficulty": 2,
      "type": "number",
      "prompt": "8個rank做ring AllReduce，每rank梯度1 GB，有效頻寬25 GB/s。用2(p−1)G/(pB)估算頻寬項，是多少ms？",
      "answer": 70,
      "tolerance": 0.01,
      "explanation": "2×7/8×1/25=0.07秒=70 ms。這裡使用十進位GB且忽略啟動延遲。",
      "hint": "先得到秒，再轉成毫秒。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-23",
      "chapter": "chapter-09",
      "lesson": "c09-consensus-quorum",
      "skill": "分區與協調",
      "difficulty": 2,
      "type": "number",
      "prompt": "7個投票節點的多數派共識叢集，至少要有幾個彼此可通訊的投票節點才能形成多數？",
      "answer": 4,
      "tolerance": 0.01,
      "explanation": "floor(7/2)+1=4。三個節點無法形成投票多數。",
      "hint": "多數必須嚴格超過一半。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-24",
      "chapter": "chapter-09",
      "lesson": "c09-saga-outbox-cdc",
      "skill": "可靠訊息",
      "difficulty": 2,
      "type": "number",
      "prompt": "outbox每秒產生120個事件，CDC每秒傳80個，持續30秒且初始無積壓。積壓有幾個事件？",
      "answer": 1200,
      "tolerance": 0.01,
      "explanation": "(120−80)×30=1200個。之後還要保留處理新流入的容量才能追平。",
      "hint": "計算每秒累積量。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-25",
      "chapter": "chapter-03",
      "lesson": "c03-multi-region",
      "skill": "故障容量",
      "difficulty": 2,
      "type": "number",
      "prompt": "跨區域複寫落後2.5秒，寫入率每秒400筆，估計尚未抵達副本的寫入有多少筆？",
      "answer": 1000,
      "tolerance": 0.01,
      "explanation": "400×2.5=1000筆。要縮小可能遺失窗口，可降低複寫落後或增加同步提交範圍。",
      "hint": "用流量乘未送達時間。",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-50",
      "chapter": "chapter-24",
      "lesson": "c24-capstone-architecture",
      "skill": "LLM 容量設計",
      "difficulty": 2,
      "type": "choice",
      "prompt": "訓練排程器控制面暫時故障時，已在提供推論的資料平面應如何設計？",
      "choices": [
        {
          "text": "每個token都同步呼叫排程器",
          "feedback": "控制面處理配置與部署，資料平面要能在約定時間內獨立服務；不可把每次推論綁到配置中心可用性。"
        },
        {
          "text": "立即刪除所有已載入模型",
          "feedback": "控制面處理配置與部署，資料平面要能在約定時間內獨立服務；不可把每次推論綁到配置中心可用性。"
        },
        {
          "text": "保留已驗證配置並繼續服務，限制配置有效期限與安全邊界",
          "feedback": "控制面處理配置與部署，資料平面要能在約定時間內獨立服務；不可把每次推論綁到配置中心可用性。"
        }
      ],
      "answer": 2,
      "explanation": "控制面處理配置與部署，資料平面要能在約定時間內獨立服務；不可把每次推論綁到配置中心可用性。",
      "hint": "每個請求真正需要即時讀取哪些狀態？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-51",
      "chapter": "chapter-07",
      "lesson": "c07-mvcc-isolation",
      "skill": "儲存與索引",
      "difficulty": 2,
      "type": "choice",
      "prompt": "兩位值班醫師在同一快照都看到有人值班，各自把自己的列改休假並提交，最後零人值班。哪個修正直接保護規則？",
      "choices": [
        {
          "text": "把讀取副本增加到十台",
          "feedback": "副本數量改變讀取容量，沒有協調兩個交易判斷同一個跨列不變量。"
        },
        {
          "text": "鎖共同班別資料列後檢查，或Serializable交易並重試",
          "feedback": "不變量跨兩列，需共同協調點或序列化衝突偵測；不同列的寫入鎖擋不住write skew。"
        },
        {
          "text": "只鎖各自要改的那一列",
          "feedback": "兩個交易寫不同列，彼此不會爭用這些列鎖，跨列的值班人數仍可能降為零。"
        }
      ],
      "answer": 1,
      "explanation": "不變量跨兩列，需共同協調點或序列化衝突偵測；不同列的寫入鎖擋不住write skew。",
      "hint": "兩個交易必須在哪個共同條件上競爭？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-52",
      "chapter": "chapter-09",
      "lesson": "c09-consensus-quorum",
      "skill": "分區與協調",
      "difficulty": 2,
      "type": "choice",
      "prompt": "五個Raft投票節點分成3與2，兩側都能收到client請求。哪些節點可以承諾新的提交？",
      "choices": [
        {
          "text": "取得合法leader且日誌符合規則的3節點多數側",
          "feedback": "提交需要投票多數與協定安全條件；少數側停止寫入承諾，避免產生兩份互斥已提交歷史。"
        },
        {
          "text": "兩側各自提交後再靠時間戳合併",
          "feedback": "互不相交的兩側會產生互斥承諾；Raft要求多數提交來保留單一已提交歷史。"
        },
        {
          "text": "2節點側只要CPU更快就可以",
          "feedback": "投票數由成員配置決定，硬體速度無法把兩票變成五台中的多數。"
        }
      ],
      "answer": 0,
      "explanation": "提交需要投票多數與協定安全條件；少數側停止寫入承諾，避免產生兩份互斥已提交歷史。",
      "hint": "兩個互不相交集合能否都取得五台中的三票？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-53",
      "chapter": "chapter-09",
      "lesson": "c09-vector-clocks",
      "skill": "分區與協調",
      "difficulty": 2,
      "type": "choice",
      "prompt": "兩個版本的向量時鐘為(3,1)與(2,2)，應如何判讀？",
      "choices": [
        {
          "text": "第一個總和較大所以一定較新",
          "feedback": "兩個向量總和其實同為4，而且總和會丟失是哪個節點觀察到哪些更新的資訊。"
        },
        {
          "text": "第二個第二欄較大所以一定完全取代第一個",
          "feedback": "第二個向量的第一欄較小；它沒有包含第一個版本在節點A的全部更新。"
        },
        {
          "text": "互不支配，是並行版本，需要資料型態定義的合併",
          "feedback": "第一欄與第二欄的大小方向不同，沒有逐項支配；因果關係不能靠總和判斷。"
        }
      ],
      "answer": 2,
      "explanation": "第一欄與第二欄的大小方向不同，沒有逐項支配；因果關係不能靠總和判斷。",
      "hint": "比較每一個分量。",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-54",
      "chapter": "chapter-09",
      "lesson": "c09-saga-outbox-cdc",
      "skill": "可靠訊息",
      "difficulty": 2,
      "type": "choice",
      "prompt": "訂單與outbox同交易提交，CDC發送後保存來源游標前當機。恢復時消費端要準備處理什麼？",
      "choices": [
        {
          "text": "所有訂單自動獲得全球exactly-once",
          "feedback": "CDC可能從尚未保存的來源位置重送，消費端要依同一event_id去重。"
        },
        {
          "text": "相同event_id重送，原子去重後回既有結果",
          "feedback": "來源日誌重播可能重送已發訊息，outbox解決提交與事件的連動，消費端仍依穩定event_id保存結果。"
        },
        {
          "text": "訂單交易一定已回滾",
          "feedback": "訂單與outbox已經提交；後來CDC程序當機不會撤銷那筆資料庫交易。"
        }
      ],
      "answer": 1,
      "explanation": "來源日誌重播可能重送已發訊息，outbox解決提交與事件的連動，消費端仍依穩定event_id保存結果。",
      "hint": "當機前哪一步已發生，哪一步尚未保存？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-55",
      "chapter": "chapter-04",
      "lesson": "c04-schema-evolution",
      "skill": "可靠訊息",
      "difficulty": 2,
      "type": "choice",
      "prompt": "把欄位full_name改成display_name，新舊服務會同時上線且需回退。最合理順序是？",
      "choices": [
        {
          "text": "先加可選新欄位與相容讀取，回填/雙寫，等舊版本退出後移除舊欄位",
          "feedback": "Expand-migrate-contract讓新舊reader與writer在過渡期互通，移除要涵蓋回退與歷史重播窗口。"
        },
        {
          "text": "直接刪full_name，要求所有流量同時更新",
          "feedback": "滾動發布期間舊reader仍在讀full_name，回退後也會遇到缺欄位。"
        },
        {
          "text": "把舊欄位編號重用成另一種意義",
          "feedback": "舊資料依原編號解碼，新語意會把歷史欄位讀成不同內容。"
        }
      ],
      "answer": 0,
      "explanation": "Expand-migrate-contract讓新舊reader與writer在過渡期互通，移除要涵蓋回退與歷史重播窗口。",
      "hint": "過渡期同時存在哪些版本？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-56",
      "chapter": "chapter-16",
      "lesson": "c16-rbac-abac",
      "skill": "安全與授權",
      "difficulty": 2,
      "type": "choice",
      "prompt": "兩個不同租戶的使用者都是editor，快取只用document_id作key。最重要的修正是？",
      "choices": [
        {
          "text": "把角色名稱改為super_editor",
          "feedback": "換角色名稱沒有加入資源所屬租戶與目前授權條件。"
        },
        {
          "text": "只在前端隱藏文件按鈕",
          "feedback": "直接呼叫API或命中快取仍可能取得內容；授權必須在服務端資料使用點生效。"
        },
        {
          "text": "查詢與快取納入伺服器確認的租戶及授權版本，存取前評估ACL/屬性",
          "feedback": "RBAC角色不含所有資源邊界，ABAC/ACL要對目前身分與物件判斷，快取也要保留這個隔離。"
        }
      ],
      "answer": 2,
      "explanation": "RBAC角色不含所有資源邊界，ABAC/ACL要對目前身分與物件判斷，快取也要保留這個隔離。",
      "hint": "同角色是否就能讀到別人的資源？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-57",
      "chapter": "chapter-07",
      "lesson": "c07-mvcc-isolation",
      "skill": "儲存與索引",
      "difficulty": 2,
      "type": "choice",
      "prompt": "PostgreSQL Serializable交易收到serialization_failure後，正確重試單位是？",
      "choices": [
        {
          "text": "忽略錯誤直接回成功",
          "feedback": "該交易已中止，回成功會讓使用者以為尚未提交的變更生效。"
        },
        {
          "text": "從讀取和判斷開始重跑整個交易，重新計算決策",
          "feedback": "衝突表示原快照上的決策需要重新檢查；重跑整個交易才能依新狀態維持規則。"
        },
        {
          "text": "只重送最後一個UPDATE並沿用舊查詢結果",
          "feedback": "舊查詢結果可能已失效；單獨重送寫入會沿用造成衝突的舊決策。"
        }
      ],
      "answer": 1,
      "explanation": "衝突表示原快照上的決策需要重新檢查；重跑整個交易才能依新狀態維持規則。",
      "hint": "失效的是哪一次讀取所依賴的決策？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-58",
      "chapter": "chapter-09",
      "lesson": "c09-vector-clocks",
      "skill": "分區與協調",
      "difficulty": 2,
      "type": "choice",
      "prompt": "版本X=(2,1)、Y=(2,3)，哪個關係正確？",
      "choices": [
        {
          "text": "X是Y的因果前身，Y逐項不小於X",
          "feedback": "逐項比較且至少一項嚴格增加，Y支配X。相等分量不妨礙其他分量表達更新。"
        },
        {
          "text": "兩者一定並行，因為向量不相等",
          "feedback": "不相等也可能有因果先後；只要逐項支配，就能辨認後繼版本。"
        },
        {
          "text": "X比較新，因為第一項相等",
          "feedback": "第一項相等只表示那一維沒有新增資訊，Y第二項增加仍能表達較晚的因果版本。"
        }
      ],
      "answer": 0,
      "explanation": "逐項比較且至少一項嚴格增加，Y支配X。相等分量不妨礙其他分量表達更新。",
      "hint": "檢查是否存在任何一項Y小於X。",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-59",
      "chapter": "chapter-04",
      "lesson": "c04-schema-evolution",
      "skill": "可靠訊息",
      "difficulty": 2,
      "type": "choice",
      "prompt": "Protobuf刪除欄位編號7後，下一版新增完全不同的欄位，編號該怎麼選？",
      "choices": [
        {
          "text": "直接重用7，讓二進位訊息更小",
          "feedback": "重用既有編號會讓舊訊息的欄位7被誤認成新欄位。"
        },
        {
          "text": "所有新欄位都用7",
          "feedback": "同一訊息的不同欄位需要不同編號，否則無法辨認傳來的是哪個欄位。"
        },
        {
          "text": "保留7為reserved，新欄位用未使用過的編號",
          "feedback": "欄位編號是傳輸識別，重用可能讓舊資料被當成新欄位；reserved能防止誤用。"
        }
      ],
      "answer": 2,
      "explanation": "欄位編號是傳輸識別，重用可能讓舊資料被當成新欄位；reserved能防止誤用。",
      "hint": "歷史二進位資料靠什麼識別欄位？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-60",
      "chapter": "chapter-16",
      "lesson": "c16-rbac-abac",
      "skill": "安全與授權",
      "difficulty": 2,
      "type": "choice",
      "prompt": "ACL撤銷已提交，答案快取仍存舊結果。要讓新讀取立即符合目前權限，該怎麼做？",
      "choices": [
        {
          "text": "只要求模型不要提敏感字",
          "feedback": "內容已進入資料處理路徑，文字過濾沒有執行誰可存取哪份文件的政策。"
        },
        {
          "text": "回傳快取前確認目前政策/版本，撤銷者被拒絕並清理衍生副本",
          "feedback": "授權在回傳資料前判斷，快取命中也不能跳過目前政策；版本可協助失效與診斷。"
        },
        {
          "text": "只等待所有快取TTL自然到期",
          "feedback": "TTL到期前仍可能把已撤銷內容回傳，無法滿足立即依目前權限處理新讀取。"
        }
      ],
      "answer": 1,
      "explanation": "授權在回傳資料前判斷，快取命中也不能跳過目前政策；版本可協助失效與診斷。",
      "hint": "快取結果被使用前是否又跨過了一次授權邊界？",
      "minutes": 3
    },
    {
      "id": "sd-review-number-26",
      "chapter": "chapter-18",
      "lesson": "c18-nccl-topology",
      "skill": "分散式訓練",
      "difficulty": 2,
      "type": "number",
      "prompt": "計算100ms、通訊70ms，每步有50ms的通訊與計算重疊，總步時是多少ms？",
      "answer": 120,
      "tolerance": 0.01,
      "explanation": "100+70−50=120ms。應比較暴露在關鍵路徑上的通訊時間。",
      "hint": "重疊部分只算一次。",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-1",
      "chapter": "chapter-01",
      "lesson": "ch01-who-will-benefit",
      "skill": "需求與驗收",
      "difficulty": 2,
      "type": "choice",
      "prompt": "把單機上傳API改為多worker後，哪些狀態必須離開程序記憶體才能接手未完成工作？",
      "choices": [
        {
          "text": "任務ID、已完成步驟、結果位置與工作持有世代",
          "feedback": "新worker要能查到工作進度並拒絕過期持有者；access log和CPU都無法重建業務步驟。"
        },
        {
          "text": "只有HTTP access log",
          "feedback": "新worker要能查到工作進度並拒絕過期持有者；access log和CPU都無法重建業務步驟。"
        },
        {
          "text": "只保存CPU利用率",
          "feedback": "新worker要能查到工作進度並拒絕過期持有者；access log和CPU都無法重建業務步驟。"
        }
      ],
      "answer": 0,
      "explanation": "新worker要能查到工作進度並拒絕過期持有者；access log和CPU都無法重建業務步驟。",
      "hint": "新程序接手時需要回答做到哪裡。",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-2",
      "chapter": "chapter-01",
      "lesson": "ch01-references",
      "skill": "需求與驗收",
      "difficulty": 2,
      "type": "choice",
      "prompt": "讀到一篇文章說「換成非同步可以提高吞吐」，你要把它用到轉檔服務，哪個實驗最能驗證？",
      "choices": [
        {
          "text": "只比較程式碼行數",
          "feedback": "測量整段工作完成才能看出瓶頸是否移到佇列或worker；202只覆蓋接收階段。"
        },
        {
          "text": "只看HTTP 202回覆變快多少",
          "feedback": "測量整段工作完成才能看出瓶頸是否移到佇列或worker；202只覆蓋接收階段。"
        },
        {
          "text": "固定工作與流量，比較完成率、排隊時間、在途資源與錯誤",
          "feedback": "測量整段工作完成才能看出瓶頸是否移到佇列或worker；202只覆蓋接收階段。"
        }
      ],
      "answer": 2,
      "explanation": "測量整段工作完成才能看出瓶頸是否移到佇列或worker；202只覆蓋接收階段。",
      "hint": "從使用者拿到結果的整條路徑設計量測。",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-3",
      "chapter": "chapter-02",
      "lesson": "ch02-functional-requirements",
      "skill": "需求與驗收",
      "difficulty": 2,
      "type": "choice",
      "prompt": "任務完成與取消同時發生，怎麼讓兩個處理器得到一致的結果？",
      "choices": [
        {
          "text": "最後到達的HTTP請求一律覆寫資料",
          "feedback": "明確定義running→completed或running→cancelled，CAS成功的一方決定終態；失敗者回傳目前結果。"
        },
        {
          "text": "以版本條件式更新狀態機，只有合法轉移可以提交",
          "feedback": "明確定義running→completed或running→cancelled，CAS成功的一方決定終態；失敗者回傳目前結果。"
        },
        {
          "text": "兩者都寫success，畫面自己決定",
          "feedback": "明確定義running→completed或running→cancelled，CAS成功的一方決定終態；失敗者回傳目前結果。"
        }
      ],
      "answer": 1,
      "explanation": "明確定義running→completed或running→cancelled，CAS成功的一方決定終態；失敗者回傳目前結果。",
      "hint": "把競爭縮成一次受條件約束的狀態轉移。",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-4",
      "chapter": "chapter-02",
      "lesson": "ch02-fault-tolerance-resilience-reliability",
      "skill": "可靠性",
      "difficulty": 2,
      "type": "choice",
      "prompt": "worker租約過期後新worker接手，舊worker稍後恢復。如何阻止舊worker覆寫新結果？",
      "choices": [
        {
          "text": "儲存端比較遞增的fencing token，只接受目前世代",
          "feedback": "新worker取得更高世代，儲存端拒絕舊token。只靠舊worker自律，長暫停與網路分割會留下漏洞。"
        },
        {
          "text": "讓舊worker自行看本機時間就夠了",
          "feedback": "新worker取得更高世代，儲存端拒絕舊token。只靠舊worker自律，長暫停與網路分割會留下漏洞。"
        },
        {
          "text": "所有worker共用同一個固定token",
          "feedback": "新worker取得更高世代，儲存端拒絕舊token。只靠舊worker自律，長暫停與網路分割會留下漏洞。"
        }
      ],
      "answer": 0,
      "explanation": "新worker取得更高世代，儲存端拒絕舊token。只靠舊worker自律，長暫停與網路分割會留下漏洞。",
      "hint": "誰能在最後寫入點拒絕過期持有者？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-5",
      "chapter": "chapter-02",
      "lesson": "ch02-consistency",
      "skill": "可靠性",
      "difficulty": 2,
      "type": "choice",
      "prompt": "使用者更新名稱後立即讀到舊副本，你要提供read-your-writes，哪種做法直接可行？",
      "choices": [
        {
          "text": "把副本的CPU加倍就一定看見新值",
          "feedback": "使用者的寫入版本成為最低讀取位置；副本不足時等待或換節點，避免讀取倒退。"
        },
        {
          "text": "允許客戶端隨機改名直到讀到正確",
          "feedback": "使用者的寫入版本成為最低讀取位置；副本不足時等待或換節點，避免讀取倒退。"
        },
        {
          "text": "攜帶已提交版本，讀取副本追到該版本或路由至主節點",
          "feedback": "使用者的寫入版本成為最低讀取位置；副本不足時等待或換節點，避免讀取倒退。"
        }
      ],
      "answer": 2,
      "explanation": "使用者的寫入版本成為最低讀取位置；副本不足時等待或換節點，避免讀取倒退。",
      "hint": "把這次讀取需要的最低版本說清楚。",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-6",
      "chapter": "chapter-02",
      "lesson": "ch02-maintainability-security-cost",
      "skill": "需求與驗收",
      "difficulty": 2,
      "type": "choice",
      "prompt": "大型租戶的報表耗盡worker，其他租戶查詢變慢。哪個方案同時處理隔離與成本歸屬？",
      "choices": [
        {
          "text": "只用總CPU平均值分攤帳單",
          "feedback": "租戶預算能限制單一來源的資源占用，成功工作成本能把重試和失敗浪費也算入。"
        },
        {
          "text": "按租戶設定併發與資源預算，分開量測每成功工作成本",
          "feedback": "租戶預算能限制單一來源的資源占用，成功工作成本能把重試和失敗浪費也算入。"
        },
        {
          "text": "把所有租戶工作塞進更大的無界佇列",
          "feedback": "租戶預算能限制單一來源的資源占用，成功工作成本能把重試和失敗浪費也算入。"
        }
      ],
      "answer": 1,
      "explanation": "租戶預算能限制單一來源的資源占用，成功工作成本能把重試和失敗浪費也算入。",
      "hint": "資源競爭發生在哪個身分邊界？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-7",
      "chapter": "chapter-02",
      "lesson": "ch02-summary-system-requirements",
      "skill": "需求與驗收",
      "difficulty": 2,
      "type": "choice",
      "prompt": "需求頁只有「快速、可靠、便宜」。開始比較架構前最有用的補充是？",
      "choices": [
        {
          "text": "目標流量、延遲分位數、成功定義、故障範圍與每月預算",
          "feedback": "量化條件讓方案能比較，尤其是正常與故障流量下的服務承諾。"
        },
        {
          "text": "先決定使用五種雲端服務",
          "feedback": "量化條件讓方案能比較，尤其是正常與故障流量下的服務承諾。"
        },
        {
          "text": "把三個形容詞各寫成一百字",
          "feedback": "量化條件讓方案能比較，尤其是正常與故障流量下的服務承諾。"
        }
      ],
      "answer": 0,
      "explanation": "量化條件讓方案能比較，尤其是正常與故障流量下的服務承諾。",
      "hint": "哪些數字能讓兩個方案分出是否達標？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-8",
      "chapter": "chapter-04",
      "lesson": "c04-sync-async",
      "skill": "可靠訊息",
      "difficulty": 2,
      "type": "choice",
      "prompt": "API已回202與job_id，worker後來失敗。客戶端如何取得可行動的結果？",
      "choices": [
        {
          "text": "把202視為處理完成，不再更新狀態",
          "feedback": "非同步契約需要可查詢終態，回呼也可搭配查詢補救漏送。"
        },
        {
          "text": "只等原HTTP連線自己重新出現",
          "feedback": "非同步契約需要可查詢終態，回呼也可搭配查詢補救漏送。"
        },
        {
          "text": "用job_id查詢持久狀態，回傳錯誤與可重試資訊",
          "feedback": "非同步契約需要可查詢終態，回呼也可搭配查詢補救漏送。"
        }
      ],
      "answer": 2,
      "explanation": "非同步契約需要可查詢終態，回呼也可搭配查詢補救漏送。",
      "hint": "202之後需要哪個可持續追蹤的識別？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-9",
      "chapter": "chapter-04",
      "lesson": "c04-messaging-patterns",
      "skill": "可靠訊息",
      "difficulty": 2,
      "type": "choice",
      "prompt": "同一事件需要寄信、更新搜尋、計費各做一次；每種功能有3個worker。應如何分配？",
      "choices": [
        {
          "text": "讓broker隨機挑一個功能處理",
          "feedback": "功能間是發布訂閱，每個功能都要收到；同功能內再使用工作佇列分攤。"
        },
        {
          "text": "每種功能各有獨立訂閱或consumer group，組內分工",
          "feedback": "功能間是發布訂閱，每個功能都要收到；同功能內再使用工作佇列分攤。"
        },
        {
          "text": "全部worker在同一consumer group競爭一份訊息",
          "feedback": "功能間是發布訂閱，每個功能都要收到；同功能內再使用工作佇列分攤。"
        }
      ],
      "answer": 1,
      "explanation": "功能間是發布訂閱，每個功能都要收到；同功能內再使用工作佇列分攤。",
      "hint": "先分清每個功能要一份，還是每台機器要一份。",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-10",
      "chapter": "chapter-04",
      "lesson": "c04-network-protocols",
      "skill": "可靠訊息",
      "difficulty": 2,
      "type": "choice",
      "prompt": "TCP已確認位元組送達，付款RPC卻逾時。最合理的處理是？",
      "choices": [
        {
          "text": "以原操作ID查詢或冪等重試付款結果",
          "feedback": "傳輸確認沒有說明應用交易提交到哪裡，穩定操作ID讓重試找回既有結果。"
        },
        {
          "text": "直接認定付款失敗並換新ID再扣款",
          "feedback": "傳輸確認沒有說明應用交易提交到哪裡，穩定操作ID讓重試找回既有結果。"
        },
        {
          "text": "直接認定交易已提交並出貨",
          "feedback": "傳輸確認沒有說明應用交易提交到哪裡，穩定操作ID讓重試找回既有結果。"
        }
      ],
      "answer": 0,
      "explanation": "傳輸確認沒有說明應用交易提交到哪裡，穩定操作ID讓重試找回既有結果。",
      "hint": "用業務操作結果回答是否完成。",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-11",
      "chapter": "chapter-04",
      "lesson": "c04-encoding",
      "skill": "可靠訊息",
      "difficulty": 2,
      "type": "choice",
      "prompt": "舊reader忽略未知欄位，新writer要加入可選的currency欄位。發布前必測哪一組？",
      "choices": [
        {
          "text": "只測新reader讀新事件",
          "feedback": "滾動發布與歷史重播同時存在兩個相容方向，預設值還必須符合業務語意。"
        },
        {
          "text": "只測JSON語法可以parse",
          "feedback": "滾動發布與歷史重播同時存在兩個相容方向，預設值還必須符合業務語意。"
        },
        {
          "text": "新reader讀舊事件與舊reader讀新事件，含重播及預設值",
          "feedback": "滾動發布與歷史重播同時存在兩個相容方向，預設值還必須符合業務語意。"
        }
      ],
      "answer": 2,
      "explanation": "滾動發布與歷史重播同時存在兩個相容方向，預設值還必須符合業務語意。",
      "hint": "想像舊服務尚未全部退出。",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-12",
      "chapter": "chapter-05",
      "lesson": "c05-deduplication-cache",
      "skill": "可靠訊息",
      "difficulty": 2,
      "type": "choice",
      "prompt": "相同冪等鍵再次送來，但payload的金額從100改成1000，伺服器應如何回應？",
      "choices": [
        {
          "text": "把兩筆金額相加後扣款",
          "feedback": "冪等鍵代表同一意圖，payload不一致需被攔下；相同payload才回傳已有結果。"
        },
        {
          "text": "拒絕同鍵不同意圖，回傳明確衝突",
          "feedback": "冪等鍵代表同一意圖，payload不一致需被攔下；相同payload才回傳已有結果。"
        },
        {
          "text": "直接扣1000，覆寫之前結果",
          "feedback": "冪等鍵代表同一意圖，payload不一致需被攔下；相同payload才回傳已有結果。"
        }
      ],
      "answer": 1,
      "explanation": "冪等鍵代表同一意圖，payload不一致需被攔下；相同payload才回傳已有結果。",
      "hint": "同一識別是否還代表同一個業務動作？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-13",
      "chapter": "chapter-06",
      "lesson": "c06-full-empty",
      "skill": "佇列與背壓",
      "difficulty": 2,
      "type": "choice",
      "prompt": "佇列滿載且請求無法在期限內完成，入口應採取什麼行為？",
      "choices": [
        {
          "text": "在接受前回覆可重試拒絕與等待建議，保護已接受工作",
          "feedback": "接受工作就是承諾處理；容量不足要在承諾前拒絕並控制重試。"
        },
        {
          "text": "回成功再默默丟棄",
          "feedback": "接受工作就是承諾處理；容量不足要在承諾前拒絕並控制重試。"
        },
        {
          "text": "繼續無界配置記憶體",
          "feedback": "接受工作就是承諾處理；容量不足要在承諾前拒絕並控制重試。"
        }
      ],
      "answer": 0,
      "explanation": "接受工作就是承諾處理；容量不足要在承諾前拒絕並控制重試。",
      "hint": "把容量檢查放在何時承諾成功？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-14",
      "chapter": "chapter-06",
      "lesson": "c06-start-simple",
      "skill": "佇列與背壓",
      "difficulty": 2,
      "type": "choice",
      "prompt": "兩個worker同時從jobs表挑一筆pending工作，如何避免都當成自己擁有？",
      "choices": [
        {
          "text": "先SELECT，十秒後無條件UPDATE為running",
          "feedback": "領取必須原子化；可使用資料庫支援的鎖定跳過已鎖列方式，租約支援當機接手。"
        },
        {
          "text": "只靠worker名稱不同就足夠",
          "feedback": "領取必須原子化；可使用資料庫支援的鎖定跳過已鎖列方式，租約支援當機接手。"
        },
        {
          "text": "在交易內鎖定並領取，保存租約與世代",
          "feedback": "領取必須原子化；可使用資料庫支援的鎖定跳過已鎖列方式，租約支援當機接手。"
        }
      ],
      "answer": 2,
      "explanation": "領取必須原子化；可使用資料庫支援的鎖定跳過已鎖列方式，租約支援當機接手。",
      "hint": "讀取與取得所有權之間有競爭窗口。",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-15",
      "chapter": "chapter-06",
      "lesson": "c06-blocking-producer-consumer",
      "skill": "佇列與背壓",
      "difficulty": 2,
      "type": "choice",
      "prompt": "condition variable喚醒consumer後，為何通常用while重新檢查佇列是否非空？",
      "choices": [
        {
          "text": "while只是為了降低CPU頻率",
          "feedback": "醒來表示應重新競爭鎖與檢查條件；狀態才是可取資料的依據。"
        },
        {
          "text": "可能是假喚醒，或另一個consumer已先取走工作",
          "feedback": "醒來表示應重新競爭鎖與檢查條件；狀態才是可取資料的依據。"
        },
        {
          "text": "喚醒保證佇列一定永久非空",
          "feedback": "醒來表示應重新競爭鎖與檢查條件；狀態才是可取資料的依據。"
        }
      ],
      "answer": 1,
      "explanation": "醒來表示應重新競爭鎖與檢查條件；狀態才是可取資料的依據。",
      "hint": "喚醒通知與共享狀態之間可能發生什麼？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-16",
      "chapter": "chapter-07",
      "lesson": "c07-learning-goals",
      "skill": "儲存與索引",
      "difficulty": 2,
      "type": "choice",
      "prompt": "應用write()成功後立即斷電，你要確認提交可恢復，最關鍵的問題是？",
      "choices": [
        {
          "text": "對應提交紀錄是否已通過所需的持久化邊界",
          "feedback": "頁面快取成功與持久化是不同步驟；提交承諾依WAL或資料檔的持久化條件。"
        },
        {
          "text": "目前程序的buffer有沒有印出成功文字",
          "feedback": "頁面快取成功與持久化是不同步驟；提交承諾依WAL或資料檔的持久化條件。"
        },
        {
          "text": "讀取第二次是不是變快",
          "feedback": "頁面快取成功與持久化是不同步驟；提交承諾依WAL或資料檔的持久化條件。"
        }
      ],
      "answer": 0,
      "explanation": "頁面快取成功與持久化是不同步驟；提交承諾依WAL或資料檔的持久化條件。",
      "hint": "斷電後哪個儲存層還存在？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-17",
      "chapter": "chapter-07",
      "lesson": "c07-simple-kv",
      "skill": "儲存與索引",
      "difficulty": 2,
      "type": "choice",
      "prompt": "append-only KV日誌依序出現a=1、b=2、a=3、delete b。重播後應得到？",
      "choices": [
        {
          "text": "a=1與b=2",
          "feedback": "依順序套用覆寫與刪除；記憶體索引指向每個key最新的有效紀錄。"
        },
        {
          "text": "a=3與b=2",
          "feedback": "依順序套用覆寫與刪除；記憶體索引指向每個key最新的有效紀錄。"
        },
        {
          "text": "只有a=3",
          "feedback": "依順序套用覆寫與刪除；記憶體索引指向每個key最新的有效紀錄。"
        }
      ],
      "answer": 2,
      "explanation": "依順序套用覆寫與刪除；記憶體索引指向每個key最新的有效紀錄。",
      "hint": "相同key後面的操作會改變哪些可見狀態？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-18",
      "chapter": "chapter-07",
      "lesson": "c07-embedded",
      "skill": "儲存與索引",
      "difficulty": 2,
      "type": "choice",
      "prompt": "把SQLite嵌入每個無狀態容器後，容器被替換導致資料消失。要維持這個部署選擇，應補哪一項？",
      "choices": [
        {
          "text": "只把資料庫檔名改成shared.db",
          "feedback": "嵌入式資料庫的持久性依檔案生命週期；多副本還需明確的資料擁有與複寫策略。"
        },
        {
          "text": "明確持久卷、擁有者與備份恢復流程",
          "feedback": "嵌入式資料庫的持久性依檔案生命週期；多副本還需明確的資料擁有與複寫策略。"
        },
        {
          "text": "只增加容器副本就會自動合併資料",
          "feedback": "嵌入式資料庫的持久性依檔案生命週期；多副本還需明確的資料擁有與複寫策略。"
        }
      ],
      "answer": 1,
      "explanation": "嵌入式資料庫的持久性依檔案生命週期；多副本還需明確的資料擁有與複寫策略。",
      "hint": "資料檔的生命週期是否長於容器？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-19",
      "chapter": "chapter-07",
      "lesson": "c07-lsm-btree",
      "skill": "儲存與索引",
      "difficulty": 2,
      "type": "choice",
      "prompt": "寫入密集的LSM系統出現大量tombstone，範圍掃描變慢，優先檢查什麼？",
      "choices": [
        {
          "text": "compaction積壓、層級重疊與讀取放大",
          "feedback": "刪除標記需等安全條件才可清理；compaction落後會增加需要合併與跳過的資料。"
        },
        {
          "text": "只看API服務的執行緒名稱",
          "feedback": "刪除標記需等安全條件才可清理；compaction落後會增加需要合併與跳過的資料。"
        },
        {
          "text": "立刻把所有tombstone刪掉而不看舊版本",
          "feedback": "刪除標記需等安全條件才可清理；compaction落後會增加需要合併與跳過的資料。"
        }
      ],
      "answer": 0,
      "explanation": "刪除標記需等安全條件才可清理；compaction落後會增加需要合併與跳過的資料。",
      "hint": "一個範圍查詢要跨過多少份排序資料？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-20",
      "chapter": "chapter-07",
      "lesson": "c07-page-cache",
      "skill": "儲存與索引",
      "difficulty": 2,
      "type": "choice",
      "prompt": "第二次讀檔從20ms降到0.2ms，最合理的下一個驗證是？",
      "choices": [
        {
          "text": "認定磁碟永久變快100倍",
          "feedback": "熱快取能解釋讀取速度；持久提交要用落盤與恢復行為驗證。"
        },
        {
          "text": "把熱讀延遲直接當作斷電恢復時間",
          "feedback": "熱快取能解釋讀取速度；持久提交要用落盤與恢復行為驗證。"
        },
        {
          "text": "分別量測冷熱快取，另查提交時的fsync與恢復測試",
          "feedback": "熱快取能解釋讀取速度；持久提交要用落盤與恢復行為驗證。"
        }
      ],
      "answer": 2,
      "explanation": "熱快取能解釋讀取速度；持久提交要用落盤與恢復行為驗證。",
      "hint": "讀取路徑變快的是哪一層？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-21",
      "chapter": "chapter-07",
      "lesson": "c07-capstone",
      "skill": "儲存與索引",
      "difficulty": 2,
      "type": "choice",
      "prompt": "搜尋索引全部遺失，重建進度要從哪裡取得？",
      "choices": [
        {
          "text": "用每台worker的CPU圖重建",
          "feedback": "快照提供起始內容，日誌補上快照之後變更；版本與游標避免漏掉或倒退。"
        },
        {
          "text": "權威資料快照加上有游標的變更日誌",
          "feedback": "快照提供起始內容，日誌補上快照之後變更；版本與游標避免漏掉或倒退。"
        },
        {
          "text": "從搜尋索引自己的空資料開始猜",
          "feedback": "快照提供起始內容，日誌補上快照之後變更；版本與游標避免漏掉或倒退。"
        }
      ],
      "answer": 1,
      "explanation": "快照提供起始內容，日誌補上快照之後變更；版本與游標避免漏掉或倒退。",
      "hint": "找出可重建衍生視圖的持久來源。",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-22",
      "chapter": "chapter-07",
      "lesson": "c07-references",
      "skill": "儲存與索引",
      "difficulty": 2,
      "type": "choice",
      "prompt": "依資料庫WAL文件設計故障測試，哪個注入點最能檢查已承諾交易的恢復？",
      "choices": [
        {
          "text": "提交已回覆、資料頁尚未全部刷回時強制停止，再重啟讀取",
          "feedback": "這個時點讓恢復真正依靠已持久化的WAL，能檢查提交承諾。"
        },
        {
          "text": "只在程式啟動前關閉資料庫",
          "feedback": "這個時點讓恢復真正依靠已持久化的WAL，能檢查提交承諾。"
        },
        {
          "text": "只測SELECT是否會回一個字串",
          "feedback": "這個時點讓恢復真正依靠已持久化的WAL，能檢查提交承諾。"
        }
      ],
      "answer": 0,
      "explanation": "這個時點讓恢復真正依靠已持久化的WAL，能檢查提交承諾。",
      "hint": "選一個需要用到恢復機制的故障窗口。",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-23",
      "chapter": "chapter-08",
      "lesson": "c08-learning-goals",
      "skill": "資料分發",
      "difficulty": 2,
      "type": "choice",
      "prompt": "同一產品有檔案上傳、單向進度通知與雙向協作。合理的通道配置是？",
      "choices": [
        {
          "text": "所有資料塞在DNS查詢",
          "feedback": "不同流的方向、資料量與重連語意不同；協定選擇要對準互動模式。"
        },
        {
          "text": "全改成每秒下載完整影片",
          "feedback": "不同流的方向、資料量與重連語意不同；協定選擇要對準互動模式。"
        },
        {
          "text": "上傳HTTP，進度SSE，協作WebSocket，分別定義恢復方式",
          "feedback": "不同流的方向、資料量與重連語意不同；協定選擇要對準互動模式。"
        }
      ],
      "answer": 2,
      "explanation": "不同流的方向、資料量與重連語意不同；協定選擇要對準互動模式。",
      "hint": "各流量是單次、單向持續，還是雙向持續？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-24",
      "chapter": "chapter-08",
      "lesson": "c08-push-pull",
      "skill": "資料分發",
      "difficulty": 2,
      "type": "choice",
      "prompt": "consumer處理變慢時，pull模式如何自然形成流量控制？",
      "choices": [
        {
          "text": "要求producer加倍發送",
          "feedback": "拉取節奏由消費速度決定，仍需限制預取大小與保留時間。"
        },
        {
          "text": "完成目前批次後再拉下一批，限制在途量",
          "feedback": "拉取節奏由消費速度決定，仍需限制預取大小與保留時間。"
        },
        {
          "text": "不停預取所有未來資料",
          "feedback": "拉取節奏由消費速度決定，仍需限制預取大小與保留時間。"
        }
      ],
      "answer": 1,
      "explanation": "拉取節奏由消費速度決定，仍需限制預取大小與保留時間。",
      "hint": "誰決定下一批何時進來？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-25",
      "chapter": "chapter-08",
      "lesson": "c08-host-discovery",
      "skill": "資料分發",
      "difficulty": 2,
      "type": "choice",
      "prompt": "DNS已更新到新IP，仍有部分請求到舊IP。合理解釋與處理是？",
      "choices": [
        {
          "text": "快取TTL與既有長連線仍有效，安排連線汰換及舊站退場窗口",
          "feedback": "解析快取和已建立連線有各自生命週期；退場要等待或主動排空。"
        },
        {
          "text": "DNS變更保證所有連線立即中斷",
          "feedback": "解析快取和已建立連線有各自生命週期；退場要等待或主動排空。"
        },
        {
          "text": "只要新主機改名流量就會清空",
          "feedback": "解析快取和已建立連線有各自生命週期；退場要等待或主動排空。"
        }
      ],
      "answer": 0,
      "explanation": "解析快取和已建立連線有各自生命週期；退場要等待或主動排空。",
      "hint": "DNS何時被查詢，連線何時被重建？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-26",
      "chapter": "chapter-08",
      "lesson": "c08-service-discovery",
      "skill": "故障容量",
      "difficulty": 2,
      "type": "choice",
      "prompt": "新節點程序已啟動但模型尚未載入，何時應加入流量？",
      "choices": [
        {
          "text": "程序PID出現就立即滿載",
          "feedback": "存活與可服務是不同檢查，新節點要完成預熱才能接請求。"
        },
        {
          "text": "等到記憶體用光才加入",
          "feedback": "存活與可服務是不同檢查，新節點要完成預熱才能接請求。"
        },
        {
          "text": "readiness確認模型和必要依賴可服務後再註冊",
          "feedback": "存活與可服務是不同檢查，新節點要完成預熱才能接請求。"
        }
      ],
      "answer": 2,
      "explanation": "存活與可服務是不同檢查，新節點要完成預熱才能接請求。",
      "hint": "使用者請求在這台機器上能完成了嗎？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-27",
      "chapter": "chapter-08",
      "lesson": "c08-peer-discovery",
      "skill": "分區與協調",
      "difficulty": 2,
      "type": "choice",
      "prompt": "DHT節點收到不屬於自己區間的key，通常怎麼找owner？",
      "choices": [
        {
          "text": "每次都把全部資料複製給所有節點",
          "feedback": "路由表將查找逐步導向負責區間，過期路由要能更新或重試。"
        },
        {
          "text": "依路由表往更接近key位置的節點轉送並限制跳數",
          "feedback": "路由表將查找逐步導向負責區間，過期路由要能更新或重試。"
        },
        {
          "text": "任意回覆不存在",
          "feedback": "路由表將查找逐步導向負責區間，過期路由要能更新或重試。"
        }
      ],
      "answer": 1,
      "explanation": "路由表將查找逐步導向負責區間，過期路由要能更新或重試。",
      "hint": "如何讓每一步距離目標更近？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-28",
      "chapter": "chapter-08",
      "lesson": "c08-choose-protocol",
      "skill": "資料分發",
      "difficulty": 2,
      "type": "choice",
      "prompt": "瀏覽器只需要持續接收後端轉檔進度，偶爾用HTTP取消工作，優先選哪種持續通道？",
      "choices": [
        {
          "text": "SSE，並定義事件ID與斷線重播",
          "feedback": "單向事件適合SSE，取消仍可走普通HTTP；事件游標支援接續。"
        },
        {
          "text": "只接受UDP broadcast",
          "feedback": "單向事件適合SSE，取消仍可走普通HTTP；事件游標支援接續。"
        },
        {
          "text": "必須開十條WebSocket才可單向通知",
          "feedback": "單向事件適合SSE，取消仍可走普通HTTP；事件游標支援接續。"
        }
      ],
      "answer": 0,
      "explanation": "單向事件適合SSE，取消仍可走普通HTTP；事件游標支援接續。",
      "hint": "這條持續連線需要雙向嗎？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-29",
      "chapter": "chapter-08",
      "lesson": "c08-real-protocols",
      "skill": "可靠訊息",
      "difficulty": 2,
      "type": "choice",
      "prompt": "上傳已完成、進度推送斷線，客戶端最合理的恢復路徑是？",
      "choices": [
        {
          "text": "重新上傳一次並產生新job_id",
          "feedback": "查詢提供目前狀態，事件通道恢復後提供後續變更；上傳不應因通知斷線重做。"
        },
        {
          "text": "畫面永久停在0%",
          "feedback": "查詢提供目前狀態，事件通道恢復後提供後續變更；上傳不應因通知斷線重做。"
        },
        {
          "text": "以job_id查詢權威狀態，再從有效事件游標接續",
          "feedback": "查詢提供目前狀態，事件通道恢復後提供後續變更；上傳不應因通知斷線重做。"
        }
      ],
      "answer": 2,
      "explanation": "查詢提供目前狀態，事件通道恢復後提供後續變更；上傳不應因通知斷線重做。",
      "hint": "哪個API能確認同一份工作的真實進度？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-30",
      "chapter": "chapter-08",
      "lesson": "c08-push-technologies",
      "skill": "資料分發",
      "difficulty": 2,
      "type": "choice",
      "prompt": "每個使用者每秒輪詢一次，10萬人同時在線，多數狀態十分鐘才變。哪個變更直接減少空查詢？",
      "choices": [
        {
          "text": "把回覆文字改短一個字就足夠",
          "feedback": "事件只在變更時送出，連線容量與重連尖峰也需納入規畫。"
        },
        {
          "text": "改為事件通知並保留查詢補救與重連游標",
          "feedback": "事件只在變更時送出，連線容量與重連尖峰也需納入規畫。"
        },
        {
          "text": "把輪詢頻率提高到每秒10次",
          "feedback": "事件只在變更時送出，連線容量與重連尖峰也需納入規畫。"
        }
      ],
      "answer": 1,
      "explanation": "事件只在變更時送出，連線容量與重連尖峰也需納入規畫。",
      "hint": "目前大部分請求是否都拿到一樣的狀態？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-31",
      "chapter": "chapter-08",
      "lesson": "c08-real-push-pull",
      "skill": "可靠訊息",
      "difficulty": 2,
      "type": "choice",
      "prompt": "推送訊息說job_id=7的狀態已更新，通知亂序送達時怎麼避免畫面倒退？",
      "choices": [
        {
          "text": "依版本判斷新舊，或收到通知後查詢權威最新狀態",
          "feedback": "同一job需要自己的版本序列，推送可只負責提醒重新讀取。"
        },
        {
          "text": "按照通知到達順序無條件覆寫",
          "feedback": "同一job需要自己的版本序列，推送可只負責提醒重新讀取。"
        },
        {
          "text": "把較大的job_id當較新版本",
          "feedback": "同一job需要自己的版本序列，推送可只負責提醒重新讀取。"
        }
      ],
      "answer": 0,
      "explanation": "同一job需要自己的版本序列，推送可只負責提醒重新讀取。",
      "hint": "通知到達順序與狀態提交順序是否相同？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-32",
      "chapter": "chapter-08",
      "lesson": "c08-capstone",
      "skill": "可靠訊息",
      "difficulty": 2,
      "type": "choice",
      "prompt": "完成事件重送3次，使用者應只收到一次業務通知。哪個識別適合去重？",
      "choices": [
        {
          "text": "每次送達產生的隨機UUID",
          "feedback": "同一業務事件在重送時必須保留識別，消費端原子保存處理結果。"
        },
        {
          "text": "worker目前的CPU核心ID",
          "feedback": "同一業務事件在重送時必須保留識別，消費端原子保存處理結果。"
        },
        {
          "text": "持久的完成event_id或(job_id,完成版本)",
          "feedback": "同一業務事件在重送時必須保留識別，消費端原子保存處理結果。"
        }
      ],
      "answer": 2,
      "explanation": "同一業務事件在重送時必須保留識別，消費端原子保存處理結果。",
      "hint": "三次傳輸背後是哪一個相同的業務事件？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-33",
      "chapter": "chapter-09",
      "lesson": "ch09-reliable-systems",
      "skill": "可靠性",
      "difficulty": 2,
      "type": "choice",
      "prompt": "服務回200，但下載URL指向不存在的檔案。哪個成功條件應調整？",
      "choices": [
        {
          "text": "只把狀態文字改成完成中",
          "feedback": "成功要對應使用者可用的成品；物件版本及狀態提交順序要能恢復。"
        },
        {
          "text": "結果物件與權威任務狀態都可讀後才標成完成",
          "feedback": "成功要對應使用者可用的成品；物件版本及狀態提交順序要能恢復。"
        },
        {
          "text": "只要HTTP回200就算成功",
          "feedback": "成功要對應使用者可用的成品；物件版本及狀態提交順序要能恢復。"
        }
      ],
      "answer": 1,
      "explanation": "成功要對應使用者可用的成品；物件版本及狀態提交順序要能恢復。",
      "hint": "使用者要拿到的結果究竟在哪裡？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-34",
      "chapter": "chapter-09",
      "lesson": "ch09-timeouts",
      "skill": "可靠訊息",
      "difficulty": 2,
      "type": "choice",
      "prompt": "扣款請求10秒逾時，後端可能已提交。此刻已知的是？",
      "choices": [
        {
          "text": "客戶端尚未得知結果，應用原操作ID查詢或重試",
          "feedback": "逾時界定等待上限，持久操作狀態才回答副作用是否發生。"
        },
        {
          "text": "後端一定回滾",
          "feedback": "逾時界定等待上限，持久操作狀態才回答副作用是否發生。"
        },
        {
          "text": "後端一定成功兩次",
          "feedback": "逾時界定等待上限，持久操作狀態才回答副作用是否發生。"
        }
      ],
      "answer": 0,
      "explanation": "逾時界定等待上限，持久操作狀態才回答副作用是否發生。",
      "hint": "把等待結束與業務完成的觀察位置分清。",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-35",
      "chapter": "chapter-09",
      "lesson": "ch09-failed-requests",
      "skill": "可靠訊息",
      "difficulty": 2,
      "type": "choice",
      "prompt": "信用卡被明確回覆餘額不足，同一張卡立即重試100次最可能帶來什麼？",
      "choices": [
        {
          "text": "必定有一次變成功",
          "feedback": "永久或業務拒絕需要改變輸入；暫時故障才適用受預算控制的重試。"
        },
        {
          "text": "保證觸發資料庫回滾",
          "feedback": "永久或業務拒絕需要改變輸入；暫時故障才適用受預算控制的重試。"
        },
        {
          "text": "增加無效負載，應顯示可處理的拒絕並讓使用者改付款方式",
          "feedback": "永久或業務拒絕需要改變輸入；暫時故障才適用受預算控制的重試。"
        }
      ],
      "answer": 2,
      "explanation": "永久或業務拒絕需要改變輸入；暫時故障才適用受預算控制的重試。",
      "hint": "錯誤會因為等待一小段時間自動消失嗎？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-36",
      "chapter": "chapter-09",
      "lesson": "ch09-how-retry",
      "skill": "可靠性",
      "difficulty": 2,
      "type": "choice",
      "prompt": "1萬個client在同一秒逾時，固定1秒後重試會形成什麼問題？",
      "choices": [
        {
          "text": "固定等待能讓服務容量增加1萬倍",
          "feedback": "jitter打散時間，退避減少頻率，預算避免無限放大原始流量。"
        },
        {
          "text": "同步重試尖峰；加入指數退避、jitter與總重試預算",
          "feedback": "jitter打散時間，退避減少頻率，預算避免無限放大原始流量。"
        },
        {
          "text": "所有重試自動平均分散",
          "feedback": "jitter打散時間，退避減少頻率，預算避免無限放大原始流量。"
        }
      ],
      "answer": 1,
      "explanation": "jitter打散時間，退避減少頻率，預算避免無限放大原始流量。",
      "hint": "下一波流量何時抵達？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-37",
      "chapter": "chapter-09",
      "lesson": "ch09-delivery-guarantees",
      "skill": "可靠訊息",
      "difficulty": 2,
      "type": "choice",
      "prompt": "扣款提交成功但ACK遺失，broker重送同訊息。如何維持一次扣款效果？",
      "choices": [
        {
          "text": "在同一交易保存event_id與扣款效果，重送時回既有結果",
          "feedback": "至少一次交付允許重複，業務效果靠原子去重與結果保存。"
        },
        {
          "text": "ACK前先刪除所有去重資料",
          "feedback": "至少一次交付允許重複，業務效果靠原子去重與結果保存。"
        },
        {
          "text": "只要求網路永遠不丟封包",
          "feedback": "至少一次交付允許重複，業務效果靠原子去重與結果保存。"
        }
      ],
      "answer": 0,
      "explanation": "至少一次交付允許重複，業務效果靠原子去重與結果保存。",
      "hint": "提交之後重送時，需要哪份已完成證據？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-38",
      "chapter": "chapter-11",
      "lesson": "ch11-partitioning-strategies",
      "skill": "分區與協調",
      "difficulty": 2,
      "type": "choice",
      "prompt": "一個租戶占80%流量，依tenant_id分區造成單區熱點。哪個調整有機會分散負載？",
      "choices": [
        {
          "text": "把tenant_id字串改長",
          "feedback": "熱鍵要拆成多個可分配單位，代價是聚合與一致性處理。"
        },
        {
          "text": "增加完全不接該租戶的空節點",
          "feedback": "熱鍵要拆成多個可分配單位，代價是聚合與一致性處理。"
        },
        {
          "text": "將大租戶按子鍵或時間桶分片，重算跨片查詢與順序需求",
          "feedback": "熱鍵要拆成多個可分配單位，代價是聚合與一致性處理。"
        }
      ],
      "answer": 2,
      "explanation": "熱鍵要拆成多個可分配單位，代價是聚合與一致性處理。",
      "hint": "雜湊再均勻也無法拆開哪一種工作單位？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-39",
      "chapter": "chapter-11",
      "lesson": "ch11-request-routing",
      "skill": "分區與協調",
      "difficulty": 2,
      "type": "choice",
      "prompt": "資料從A搬到B後，舊路由仍送到A，怎麼安全過渡？",
      "choices": [
        {
          "text": "遇到舊路由就回成功但丟資料",
          "feedback": "遷移需要明確owner世代與重試語意，避免雙寫分裂與遺失。"
        },
        {
          "text": "使用路由版本與轉送/重導，確認新owner後重試同一操作ID",
          "feedback": "遷移需要明確owner世代與重試語意，避免雙寫分裂與遺失。"
        },
        {
          "text": "讓A、B無條件各寫一份",
          "feedback": "遷移需要明確owner世代與重試語意，避免雙寫分裂與遺失。"
        }
      ],
      "answer": 1,
      "explanation": "遷移需要明確owner世代與重試語意，避免雙寫分裂與遺失。",
      "hint": "在遷移期間誰有權提交這筆key的更新？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-40",
      "chapter": "chapter-12",
      "lesson": "c12-autoscaling-system-design",
      "skill": "故障容量",
      "difficulty": 2,
      "type": "choice",
      "prompt": "兩個控制器同時觀察到需要總共20台，當下10台。怎麼避免各加10台變30台？",
      "choices": [
        {
          "text": "協調desired replicas=20，使用版本化狀態與單一生效決策",
          "feedback": "控制迴路應寫期望總量並觀察實際狀態，冪等收斂避免重複增量。"
        },
        {
          "text": "兩者各自無條件執行add10",
          "feedback": "控制迴路應寫期望總量並觀察實際狀態，冪等收斂避免重複增量。"
        },
        {
          "text": "每秒把目標數再加20",
          "feedback": "控制迴路應寫期望總量並觀察實際狀態，冪等收斂避免重複增量。"
        }
      ],
      "answer": 0,
      "explanation": "控制迴路應寫期望總量並觀察實際狀態，冪等收斂避免重複增量。",
      "hint": "控制指令應表達目標狀態還是一次性的加法？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-41",
      "chapter": "chapter-12",
      "lesson": "c12-load-shedding",
      "skill": "佇列與背壓",
      "difficulty": 2,
      "type": "choice",
      "prompt": "工作期限剩1秒，預計排隊3秒且處理需0.5秒，入口怎麼回覆較符合契約？",
      "choices": [
        {
          "text": "接受後先回已完成",
          "feedback": "等待加處理已超過期限，提前拒絕能保護可在期限內完成的工作。"
        },
        {
          "text": "放入佇列並假裝期限重新開始",
          "feedback": "等待加處理已超過期限，提前拒絕能保護可在期限內完成的工作。"
        },
        {
          "text": "拒絕或降級，提供明確可重試結果",
          "feedback": "等待加處理已超過期限，提前拒絕能保護可在期限內完成的工作。"
        }
      ],
      "answer": 2,
      "explanation": "等待加處理已超過期限，提前拒絕能保護可在期限內完成的工作。",
      "hint": "這筆工作現在是否還有完成的可能？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-42",
      "chapter": "chapter-13",
      "lesson": "c13-fail-fast",
      "skill": "需求與驗收",
      "difficulty": 2,
      "type": "choice",
      "prompt": "20 MB上傳缺少必填tenant_id，何時拒絕最省資源？",
      "choices": [
        {
          "text": "先為它建立三份GPU副本",
          "feedback": "便宜且確定的檢查應放前面，錯誤回覆還要明確說明可修正欄位。"
        },
        {
          "text": "驗證授權與必要metadata後，在昂貴轉檔前拒絕",
          "feedback": "便宜且確定的檢查應放前面，錯誤回覆還要明確說明可修正欄位。"
        },
        {
          "text": "全部轉檔完成才檢查",
          "feedback": "便宜且確定的檢查應放前面，錯誤回覆還要明確說明可修正欄位。"
        }
      ],
      "answer": 1,
      "explanation": "便宜且確定的檢查應放前面，錯誤回覆還要明確說明可修正欄位。",
      "hint": "哪一步已能確定無法合法完成？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-43",
      "chapter": "chapter-16",
      "lesson": "c16-guidelines",
      "skill": "需求與驗收",
      "difficulty": 2,
      "type": "choice",
      "prompt": "商品推薦慢5秒與付款授權慢5秒，為何可能選不同降級？",
      "choices": [
        {
          "text": "推薦可回熱門清單，付款要維持交易語意並回可查詢狀態",
          "feedback": "降級要保留業務核心承諾；付款的不確定副作用需要查詢與冪等控制。"
        },
        {
          "text": "任何API都回成功就好",
          "feedback": "降級要保留業務核心承諾；付款的不確定副作用需要查詢與冪等控制。"
        },
        {
          "text": "兩者都永久關閉資料庫",
          "feedback": "降級要保留業務核心承諾；付款的不確定副作用需要查詢與冪等控制。"
        }
      ],
      "answer": 0,
      "explanation": "降級要保留業務核心承諾；付款的不確定副作用需要查詢與冪等控制。",
      "hint": "各操作最不能破壞的承諾是什麼？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-44",
      "chapter": "chapter-16",
      "lesson": "c16-monitoring-system",
      "skill": "可靠性",
      "difficulty": 2,
      "type": "choice",
      "prompt": "錯誤率圖表歸零，但心跳與請求計數同時消失，應如何告警？",
      "choices": [
        {
          "text": "直接判定服務完全正常",
          "feedback": "沒有觀測資料時分母與錯誤都消失，必須用獨立心跳或抓取失敗偵測。"
        },
        {
          "text": "把空值一律補零後關閉告警",
          "feedback": "沒有觀測資料時分母與錯誤都消失，必須用獨立心跳或抓取失敗偵測。"
        },
        {
          "text": "把資料缺失和零錯誤分開，檢查telemetry pipeline及服務存活",
          "feedback": "沒有觀測資料時分母與錯誤都消失，必須用獨立心跳或抓取失敗偵測。"
        }
      ],
      "answer": 2,
      "explanation": "沒有觀測資料時分母與錯誤都消失，必須用獨立心跳或抓取失敗偵測。",
      "hint": "零值與沒有樣本的意義相同嗎？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-45",
      "chapter": "chapter-17",
      "lesson": "c17-ml-lifecycle",
      "skill": "機器學習系統",
      "difficulty": 2,
      "type": "choice",
      "prompt": "離線評估表現很好，上線後特徵卻拿到事件發生後才知道的結果。優先修什麼？",
      "choices": [
        {
          "text": "只把測試集的答案混進特徵",
          "feedback": "未來資訊洩漏會讓離線分數過高，特徵必須符合當時可知範圍。"
        },
        {
          "text": "依事件時間建立point-in-time正確的訓練資料與線上特徵契約",
          "feedback": "未來資訊洩漏會讓離線分數過高，特徵必須符合當時可知範圍。"
        },
        {
          "text": "把模型參數加倍",
          "feedback": "未來資訊洩漏會讓離線分數過高，特徵必須符合當時可知範圍。"
        }
      ],
      "answer": 1,
      "explanation": "未來資訊洩漏會讓離線分數過高，特徵必須符合當時可知範圍。",
      "hint": "推論當下真的拿得到這個欄位嗎？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-46",
      "chapter": "chapter-17",
      "lesson": "c17-ml-serving",
      "skill": "機器學習系統",
      "difficulty": 2,
      "type": "choice",
      "prompt": "新模型延遲正常但重要客群品質下降，合理發布流程是？",
      "choices": [
        {
          "text": "分客群看品質與業務指標，達停損門檻時回滾並保留模型/資料版本",
          "feedback": "模型發布要同時驗證系統服務與預測品質，版本讓問題能重現。"
        },
        {
          "text": "只看全體CPU，忽略品質",
          "feedback": "模型發布要同時驗證系統服務與預測品質，版本讓問題能重現。"
        },
        {
          "text": "直接刪掉舊模型與所有版本",
          "feedback": "模型發布要同時驗證系統服務與預測品質，版本讓問題能重現。"
        }
      ],
      "answer": 0,
      "explanation": "模型發布要同時驗證系統服務與預測品質，版本讓問題能重現。",
      "hint": "平均指標是否掩蓋受影響的客群？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-47",
      "chapter": "chapter-20",
      "lesson": "c20-rag-index",
      "skill": "檢索與排序",
      "difficulty": 2,
      "type": "choice",
      "prompt": "原文件刪除後，向量索引尚未更新，如何阻止已撤銷內容進模型？",
      "choices": [
        {
          "text": "只在答案畫面遮住文件標題",
          "feedback": "模型讀取前就要確認目前授權與文件有效性，衍生索引清理則追蹤端到端延遲。"
        },
        {
          "text": "等向量索引下週重建前照常使用",
          "feedback": "模型讀取前就要確認目前授權與文件有效性，衍生索引清理則追蹤端到端延遲。"
        },
        {
          "text": "以目前權威ACL/刪除版本過濾候選，並追蹤索引刪除進度",
          "feedback": "模型讀取前就要確認目前授權與文件有效性，衍生索引清理則追蹤端到端延遲。"
        }
      ],
      "answer": 2,
      "explanation": "模型讀取前就要確認目前授權與文件有效性，衍生索引清理則追蹤端到端延遲。",
      "hint": "權限應在哪個資料使用點生效？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-48",
      "chapter": "chapter-21",
      "lesson": "c21-agent-state",
      "skill": "Agent 系統",
      "difficulty": 2,
      "type": "choice",
      "prompt": "Agent已成功建立工單，寫入下一步狀態前當機。恢復後怎麼避免再建一張？",
      "choices": [
        {
          "text": "只依模型回憶猜工單是否存在",
          "feedback": "持久操作ID連接工具結果與狀態機，崩潰窗口透過查詢或冪等重試恢復。"
        },
        {
          "text": "工具呼叫用穩定操作ID，先查既有結果再推進狀態",
          "feedback": "持久操作ID連接工具結果與狀態機，崩潰窗口透過查詢或冪等重試恢復。"
        },
        {
          "text": "每次恢復都用新UUID重做全部工具",
          "feedback": "持久操作ID連接工具結果與狀態機，崩潰窗口透過查詢或冪等重試恢復。"
        }
      ],
      "answer": 1,
      "explanation": "持久操作ID連接工具結果與狀態機，崩潰窗口透過查詢或冪等重試恢復。",
      "hint": "不可重複的副作用是否有可找回的識別？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-49",
      "chapter": "chapter-22",
      "lesson": "c22-llm-observability",
      "skill": "LLMOps",
      "difficulty": 2,
      "type": "choice",
      "prompt": "同一問題今天開始錯答，要追到哪組資料才容易重現？",
      "choices": [
        {
          "text": "prompt版本、模型版本、檢索文件版本、路由與工具結果",
          "feedback": "生成結果由多個可變元件共同決定，版本與trace讓比較有相同條件。"
        },
        {
          "text": "只保存回答字數",
          "feedback": "生成結果由多個可變元件共同決定，版本與trace讓比較有相同條件。"
        },
        {
          "text": "只保存每月總帳單",
          "feedback": "生成結果由多個可變元件共同決定，版本與trace讓比較有相同條件。"
        }
      ],
      "answer": 0,
      "explanation": "生成結果由多個可變元件共同決定，版本與trace讓比較有相同條件。",
      "hint": "哪些輸入在兩次發布之間可能改變？",
      "minutes": 3
    }
  ]
};});
