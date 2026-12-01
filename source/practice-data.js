/* Original, application-focused system design practice. */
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
    }
  ]
};});
