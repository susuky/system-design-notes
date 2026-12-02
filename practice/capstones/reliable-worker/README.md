# 把工作佇列做成可恢復的服務

你的服務接受工作後，client 可能重送、worker 可能被強制結束，舊 worker 也可能在新 worker 接手後才回來。這個專案要求你親手實作四個交易邊界，並用真正的程序中止、HTTP 與多程序競爭確認結果。

使用 Python 3.9 以上，標準函式庫即可執行。建議五次，每次約一小時。

```powershell
Copy-Item starter.py learner.py
python evaluate.py --module learner --report result.json
python test_project.py
```

evaluate.py 執行你指定的模組，六組檢查逐一提供結果；test_project.py 同時確認參考解通過、starter 確實需要實作。參考解放在 reference.py，學員程式放 learner.py。

## 1．先寫下四個不變量

每個 job 由 (tenant,id) 唯一識別；同一請求重送得到原決定，換 payload 回 Conflict。每個 job 最多一份已提交的 effect。只有目前 generation 且尚未到期的 lease 才能完成工作。每次失敗或 lease 到期都消耗已開始的 attempt，超過三次進 dead-letter。

queue.db 有 jobs 與 effects 兩張表。payload 是 JSON，入庫前用一致鍵順序序列化，因此相同物件的不同鍵順序仍視為同一請求。這裡工作內容是加總 payload.values，方便把注意力放在狀態與交易。

你要實作 enqueue、claim、complete、fail。父類別只提供資料表、查詢、metrics 和 transaction context manager。

## 2．用同一個交易完成「檢查再修改」

如果兩個 worker 都先 SELECT 再分別 UPDATE，兩邊可能領到同一份 job。claim 必須在寫入交易內檢查 pending 或已到期 leased，更新 generation、attempts 和 lease_until 後才回傳。SQLite 使用 BEGIN IMMEDIATE 取得寫入交易；其他 worker 等待後會看到新的狀態。

同一份資料檔有一個寫入者，因此把交易縮到狀態變更，不在交易裡做慢工作。先 claim／commit，執行 payload，再 complete／commit。此設計可以直接看出為什麼「交易越大越安全」會把整個吞吐壓住。[SQLite transaction 語義](https://www.sqlite.org/lang_transaction.html)。

初始 available 決定就緒時間，claim 依 available、tenant、id 排序。這份規格選一致且可重現的順序；公平佇列可以在後續需求改成按租戶輪替，測試要同時驗證不會餓死和吞吐成本。

## 3．Lease 到期後，舊 worker 還能寫嗎？

假設 worker A 在 t=0 領到 generation=1，lease 到 t=1。t=1 時 worker B 接手，generation=2。A 在 t=1.5 才算完，complete 必須拒絕 generation=1；B 的 generation=2 可以提交。

complete 在同一個交易中確認目前狀態、generation、lease_until，再寫 effect 並標記 done。完成期限採嚴格 now < lease_until；恰好到期時由下一次 claim 接手。資料庫 effect 與 done 一起 commit，程序在交易中被中止時會一起回滾。

把 effect 改成外部付款或寄信時，資料庫交易會跨到服務邊界。延伸任務是加入 outbox：在本地交易裡寫入待發送事件，下游以穩定業務 ID 去重，再回報送達。讓 reviewer 指出哪個失敗時刻可能重送，並把它變成可重跑測例。

## 4．失敗、重試和死信

fail 也要驗證 lease generation 和期限。第一次失敗延後 1 秒，第二次延後 2 秒，第三次標為 dead。重試次數在 claim 增加，因為真正可能產生副作用的是已開始的執行。

worker.py 的 --crash-after-claim 會在領取後直接以 exit code 17 中止程序。測試等 lease 到期，再開新程序處理同一份資料檔；最後 job 必須 done、attempts=2、effect 恰好一份。這讓故障恢復由作業系統的程序退出來檢驗。

你可以加上可注入的失敗位置：領取前、領取後、effect 寫入前、commit 後但回覆前。每次都回答 client 看到了什麼、資料庫留下什麼、下一次重送會做什麼。

## 5．HTTP 入口和三個競爭者

第一個視窗：

```powershell
python server.py --module learner --db queue.db --port 8091
```

第二個視窗：

```powershell
python worker.py --module learner --db queue.db --watch
```

送入工作：

```powershell
$body = '{"tenant":"alpha","id":"job-001","payload":{"values":[3,7,11]}}'
Invoke-RestMethod http://127.0.0.1:8091/jobs -Method Post -ContentType application/json -Body $body
Invoke-RestMethod 'http://127.0.0.1:8091/jobs?tenant=alpha&id=job-001'
Invoke-RestMethod http://127.0.0.1:8091/metrics
```

新工作回 202、相同重送回 200、相同 ID 換 payload 回 409。另一個 tenant 的相同 ID 是不同工作。請求中的 tenant 是此本機練習的分區欄位；接到正式身分系統時，應改由驗證後的 principal 決定 tenant，並測跨租戶存取。

tests 會用真實 HTTP 呼叫這幾條路徑，再啟動三個 worker 程序競爭 40 份工作。每份 job 的加總結果都會被讀回，effects 數量必須等於 40。

## 6．量的是使用者等多久

```powershell
python drill.py --module learner --jobs 80 --workers 1 --target 2 --report one-worker.json
python drill.py --module learner --jobs 80 --workers 3 --target 2 --report three-workers.json
```

本次 drill 的 SLI 是「入列後 2 秒內完成的工作比例」，SLO 為 99%。分母包含全部提交工作，未完成和超時都消耗 error budget。報告提供 p50／p95／p99、good ratio、burn rate、attempts、effects 和 pending age。

若 good ratio=0.96，失敗比例 0.04，允許比例 0.01，burn rate=4。這個批次耗用預算速度是目標的四倍。決策可能是降低重試放大、改善資料庫鎖競爭或拆分工作量；先看實際測量，再選擇擴充 worker。

這份 drill 在本機輪詢完成狀態，latency 包含輪詢粒度。需要細分 queue time 和 service time 時，在 job 中加入 started_at 與 completed_at，讓負載工具讀取實際狀態轉移時刻。Google SRE 的 [Implementing SLOs](https://sre.google/workbook/implementing-slos/) 與 [Error Budget Policy](https://sre.google/workbook/error-budget-policy/) 提供服務目標和交付政策的連結。

## 7．部署與維運變更

專案包含 Dockerfile 和 compose.yaml。先把 compose 裡的 --module starter 改為 learner，再執行：

```powershell
docker compose up --build --scale worker=3
```

入口只映射到本機 127.0.0.1:8091，worker 和 ingress 共用 queue-data volume。重啟 worker 後資料留在 volume，已領取的工作依 lease 恢復。停止這次環境用 docker compose down；要清除練習資料才加 --volumes。

SQLite 檔案部署在同一台主機，跨主機版本的進階任務改用伺服器型資料庫與原子 claim。先把 Queue 介面保留，再對同一組 fencing、idempotency 和 crash 測試跑新 backend，避免重寫上層業務時同時改變契約。

rollout.md 要求你替三個接入團隊安排 dual-write／shadow／canary／切換的順序，列出每階段採用條件與回退觸發值。請 reviewer 用「已有部分工作完成，如何回退」挑戰方案。schema 或 lease 策略更新時，需要說明新舊 worker 同時存在會如何互動。

## 交付

提交 learner.py、六項行為結果、兩種 worker 數量的 drill report、一次中止與恢復紀錄、rollout.md 和 incident.md。作品審查要能從一個業務不變量走到 SQL 交易、程序交錯、實際測試和 rollout 決策。
