# 把工作佇列做成可恢復的服務

在真實的線上服務裡，工作送進佇列後什麼都可能發生：client 會重送請求、worker 可能被強制砍掉，甚至連過期的舊 worker 都可能在新 worker 接手後才突然跑回來寫資料。這個專題要求你親手實作四個交易邊界，並透過真實的程序中止、HTTP 呼叫與多程序搶工來驗證系統不會出錯。

整套實驗只用 Python 3.9 以上的標準函式庫就能跑，建議拆成五次、每次約一小時完成。

```powershell
Copy-Item starter.py learner.py
python evaluate.py --module learner --report result.json
python test_project.py
```

`evaluate.py` 會針對你的模組逐一跑六組檢查並輸出結果；`test_project.py` 則會同時確認參考解通過測試，而且還沒動工的 `starter.py` 確實會失敗。參考實作放在 `reference.py`，你的程式則寫在 `learner.py`。

## 1．先寫下四個不變量

每份 job 由 `(tenant, id)` 唯一識別：同一筆請求重送要拿到原本的結果，換了 payload 則回傳 Conflict。每份 job 最多只能有一份已提交的 effect。只有持有目前 generation 且還沒到期的 lease，才有資格完成工作；每次失敗或 lease 到期都會消耗一次已經開始的 attempt，超過三次就直接進 dead-letter。

`queue.db` 裡有 `jobs` 與 `effects` 兩張表。payload 存成 JSON，入庫前會先照固定的鍵順序序列化，所以物件裡鍵的順序不同依然算同一筆請求。這裡的運算內容故意簡化成加總 `payload.values`，好讓你把注意力全放在狀態轉移與交易邊界上。

你要在 `learner.py` 補上 `enqueue`、`claim`、`complete`、`fail` 四個方法；父類別已經準備好資料表、查詢方法、metrics 與 transaction context manager。

## 2．用同一個交易完成「檢查再修改」

要是兩個 worker 都先 `SELECT` 再各自跑 `UPDATE`，兩邊很可能同時領到同一份 job。因此 `claim` 必須把檢查與更新包進同一個寫入交易：確認狀態是 pending 或已經到期的 leased，順手把 generation、attempts 與 lease_until 改好才回傳。SQLite 會用 `BEGIN IMMEDIATE` 先搶下寫入鎖，其他 worker 等鎖釋放後就會看到更新後的狀態。

由於同一份資料庫檔案一次只容許一個寫入者，交易範圍必須縮到只包含狀態切換，千萬別在交易裡面跑耗時的工作。標準節奏是先 claim 並 commit、在交易外執行 payload 運算，算完再做 complete 並 commit——做過這個設計後，你就能體會為什麼「把交易包越大越安全」反而會把整個系統的吞吐量壓死。詳細機制可參考 [SQLite transaction 語義](https://www.sqlite.org/lang_transaction.html)。

任務的就緒時間由初始的 `available` 決定，而 `claim` 會依照 `available`、`tenant`、`id` 排序領取。這份規格挑選了一致且可重現的順序；若之後有公平佇列的需求，可以再改成按租戶輪替，不過改完後測試得同時驗證不會餓死以及吞吐量成本。

## 3．Lease 到期後，舊 worker 還能寫嗎？

假設 worker A 在 t=0 領到 generation=1 的任務，租約到 t=1 為止；到了 t=1，worker B 接手這份任務，generation 變成 2；結果 A 直到 t=1.5 才算完回來回報。這時 `complete` 一定要拒絕 generation=1 的寫入，只有 B 的 generation=2 可以順利提交。

因此 `complete` 必須在同一個交易內重新核對目前狀態、generation 與 lease_until，確認無誤才寫入 effect 並把任務標記為 done。期限判斷採嚴格的 `now < lease_until`，剛好壓線到期就輪到下一次 `claim` 接手。寫入 effect 與標記 done 會在同一筆交易 commit，就算程序在交易寫入半途被砍掉，兩邊也會一起回滾。

一旦把這裡的 effect 換成外部付款或寄信，資料庫交易就跨越了單一服務的邊界。延伸任務可以試著加上 outbox：先在本地交易裡記下一筆待發送事件，下游服務則用穩定的業務 ID 做好去重，完成後再回報送達。試著請 reviewer 指出哪幾個故障時間點還是可能重送，並把那些場景寫成可重跑的測試案例。

## 4．失敗、重試和死信

`fail` 同樣得先驗證 lease generation 與到期時間。第一次失敗會延後 1 秒重試，第二次延後 2 秒，第三次就直接標成 dead。注意重試次數是在 `claim` 時就往上加，因為只要開始執行，就已經有可能產生副作用了。

`worker.py` 的 `--crash-after-claim` 參數會在領到任務後直接以 exit code 17 強制結束程序。測試會等 lease 到期，再拉起新程序處理同一份資料庫檔案；跑完後這筆 job 必須是 `done`、attempts=2，而且 effect 恰好只有一份。這樣就能用作業系統真實的程序退出，來檢驗故障恢復是不是真的紮實。

你也可以自己多插幾個故障注入點：領取前、領取後、寫入 effect 前，以及 commit 完了但還沒回覆 client 之前。針對每個位置都問清楚三件事：client 端會看到什麼、資料庫裡留下什麼，以及下一次重送進來會發生什麼事。

## 5．HTTP 入口和三個競爭者

打開第一個終端機視窗啟動 API server：

```powershell
python server.py --module learner --db queue.db --port 8091
```

再開第二個視窗啟動 worker：

```powershell
python worker.py --module learner --db queue.db --watch
```

接著送入測試工作：

```powershell
$body = '{"tenant":"alpha","id":"job-001","payload":{"values":[3,7,11]}}'
Invoke-RestMethod http://127.0.0.1:8091/jobs -Method Post -ContentType application/json -Body $body
Invoke-RestMethod 'http://127.0.0.1:8091/jobs?tenant=alpha&id=job-001'
Invoke-RestMethod http://127.0.0.1:8091/metrics
```

新工作會回 202、相同請求重送回 200、同一個 ID 卻換了 payload 則回 409；換成另一個 tenant 的相同 ID 則視為完全不同的工作。這裡直接從請求讀取 tenant 只是本機練習的分區設計；接到正式環境的身分系統時，務必改由驗證後的 principal 決定 tenant，並寫測試檢查跨租戶越權存取。

測試套件會直接用真實 HTTP 呼叫這幾條路徑，再同時拉起三個 worker 程序搶 40 份工作。最後每份 job 的加總結果都會被讀出來核對，而且 effects 總數必須不多不少剛好等於 40。

## 6．量的是使用者等多久

```powershell
python drill.py --module learner --jobs 80 --workers 1 --target 2 --report one-worker.json
python drill.py --module learner --jobs 80 --workers 3 --target 2 --report three-workers.json
```

這次壓測的 SLI 定義為「進入佇列後 2 秒內完成的工作比例」，SLO 目標則是 99%。計算分母會把全部送進來的工作都算進去，不管是沒做完還是逾時，全都會消耗 error budget。報告會輸出 p50／p95／p99、good ratio、burn rate、attempts、effects 與 pending age。

舉例來說，當 good ratio=0.96 時，失敗比例為 0.04、允許失敗比例為 0.01，算下來 burn rate 就是 4，代表這批流量燒掉預算的速度是目標的四倍。面對這個數字，解方可能是壓低重試放大、改善資料庫鎖競爭，或是把過大的工作拆細——永遠先看實測數據找瓶頸，再決定是不是要多開 worker。

要注意這支 drill 在本機是用輪詢來確認任務完成，所以測出的 latency 會夾帶輪詢間隔的誤差。想把排隊的 queue time 跟實際執行的 service time 拆開的話，可以在 job 裡補上 `started_at` 與 `completed_at`，讓負載工具直接讀出狀態轉移的精確時刻。Google SRE 的 [Implementing SLOs](https://sre.google/workbook/implementing-slos/) 與 [Error Budget Policy](https://sre.google/workbook/error-budget-policy/) 進一步說明了服務目標該怎麼連回團隊的交付政策。

## 7．部署與維運變更

專案內附了 `Dockerfile` 與 `compose.yaml`。動手前先把 compose 裡的 `--module starter` 改成 `learner`，再執行：

```powershell
docker compose up --build --scale worker=3
```

API 入口只會綁定在本機 `127.0.0.1:8091`，worker 與 ingress 共用同一個 `queue-data` volume。重啟 worker 後資料依然留在 volume 裡，先前領走還沒做完的任務會照著 lease 機制交給新 worker 接手。想暫停環境執行 `docker compose down`，真的要清空練習資料再加 `--volumes`。

SQLite 檔案只能部署在同一台主機；如果要進階擴充成跨主機版本，得改用伺服器型資料庫搭配原子 claim。這時請先把 `Queue` 介面保留下來，拿同一套 fencing、idempotency 與 crash 測試去驗證新 backend，才不會重寫底層儲存時順便把上層業務契約也改歪了。

`rollout.md` 會要求你替三個準備接入的團隊安排 dual-write／shadow／canary／切流的推進順序，並寫明每個階段的通過門檻與回退觸發數字。建議主動請 reviewer 拿「已經有一部分工作跑完了，現在要怎麼回退？」這題來挑戰你的方案；另外只要動到 schema 或 lease 策略，也必須寫清楚新舊版 worker 並存時會怎麼互動。

## 交付

最後要交出 `learner.py`、六項行為測試結果、兩種 worker 數量的 drill report、一次真實中止與恢復的紀錄、`rollout.md` 與 `incident.md`。審查的重點是看你能不能從一條業務不變量一路往下貫穿到 SQL 交易邊界、多程序交錯時序、實際壓測數據與上線決策。
