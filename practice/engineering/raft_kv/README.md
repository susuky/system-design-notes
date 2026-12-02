# 三程序 Raft：把一致性放進會故障的系統

你要做一個能承受 leader 中斷的 key-value service。三個 Python 程序各有獨立記憶體、HTTP 連線與磁碟檔；選舉、日誌複寫、網路隔離與恢復都會真的發生。每次測試結束會關閉它啟動的程序。

## 15 分鐘跑完第一個故障

需要 Python 3.8 以上；只用標準函式庫。在這個目錄開啟 PowerShell：

```powershell
python test_raft.py
python test_exercises.py --reference
python cluster.py demo
```

`demo` 應依序顯示：選出 leader、成功寫入 `stock=7`、隔離 leader、少數派寫入回傳 504、多數派選出新 leader、成功寫入 `stock=6`、恢復連線後三份已提交狀態相同、殺掉 leader、重新選舉、讀到 `stock=6`、重啟原程序。

數字 1、2、3 哪個當選會改變；檢查的是成功回應、提交順序與資料，不是指定誰當 leader。504 的操作結果需要用同一個 `request_id` 重試；客戶端逾時後，伺服器可能稍後才達成提交。

保留日誌並自行操作：

```powershell
python cluster.py serve --directory runtime
```

另一個終端：

```powershell
$peers = Get-Content runtime/peers.json | ConvertFrom-Json
Invoke-RestMethod "$($peers.'1')/status"
# 從回應的 leader 欄位選擇目的節點，例如 leader 是 2：
$url = $peers.'2'
$body = @{op='put'; key='seat'; value=42; request_id='booking-42'} | ConvertTo-Json
Invoke-RestMethod "$url/command" -Method Post -Body $body -ContentType application/json
```

`/status` 是除錯快照；業務讀取使用 `POST /command`，內容為 `op=read`、`key`、新的 `request_id`。讀取會經過多數派日誌屏障。關掉多數派時，舊 leader 的業務讀取應逾時。

## 為什麼複製三份還會讀錯？

想像 A 已經把值 7 回給客戶，B 也收到了，C 還停在 6。A 與其他節點斷線後，B、C 可以選出新 leader 並寫入 8。此時 A 的記憶體確實有 7，它也可能仍認為自己是 leader；直接從 A 回傳 7，就破壞了「寫入 8 完成後的讀取要看見 8」這個契約。

我們把讀取也排進日誌。每個成功回覆都必須越過多數派：只有 A 的網路分區無法完成這一步。這個做法容易檢查，代價是讀取增加磁碟與複寫成本。完成本實驗後，再研究 ReadIndex：新 leader 先提交自己任期的項目，讀取時確認法定多數仍承認自己、等待本地 `lastApplied` 到達讀取索引，便可省下每次讀取的日誌項目。

### 三條規則，對應三種反例

| 規則 | 如果省略 | 程式與測試 |
|---|---|---|
| 同任期只投一票，投票在回應前落盤 | 重啟後又投另一個 candidate，同任期可能有兩個 leader | `Node.vote`、`test_vote_survives_process_state_recreation` |
| 比日誌新舊時，先比最後任期，再比索引 | 長但過時的日誌贏得選舉，已提交資料可能消失 | `up_to_date`、`test_log_freshness_orders_term_before_length` |
| 用副本數直接推進 commit 時，該項目必須屬於當前任期 | 舊任期項目即使暫時有多數份，仍可能被未來 leader 改寫 | `Node.replicate`、`test_leader_does_not_count_old_term_to_advance_commit` |

多數派的交集是安全性推理的起點：三個節點的任何兩個多數派至少共享一個成員。搭配候選人的日誌新舊限制，已提交項目才能延續到未來任期。單看「有兩份相同資料」會漏掉時間與任期。

## 跟著一筆寫入走

1. HTTP handler 確認本機是 leader，在 `log` 尾端加入 `(term, command)` 並持久化。
2. 背景執行緒發出 `AppendEntries`，包含前一項的 index/term、剩下的 entries 與 leader 的 commit index。
3. follower 核對前綴。若任期衝突，刪掉未提交的衝突後綴並接上 leader 的資料；沒有衝突時保留尚未被這次 RPC 談到的後綴。
4. leader 看到多數派匹配當前任期的項目，推進 commit；狀態機按順序套用指令，才喚醒等待中的客戶端。
5. 後續心跳把新的 commit index 傳給 followers。

`term`、`voted_for`、`log` 會寫入磁碟，檔案先 flush/fsync 再取代舊版本。這份實作也保存 commit index，重啟後重播已提交的狀態。以記憶體開關模擬故障很難抓出重啟錯誤；`test_raft.py` 會殺掉程序並重新啟動。

### 重試與重複執行

相同業務操作重試時沿用同一個 `request_id` 與內容。狀態機保存該 request 的第一次結果；重複日誌項目不再套用。新業務操作使用新 ID。`test_leader_crash_retry_and_complete_cluster_restart` 會在換 leader 後重試，確認回傳第一次操作的 index，然後讓整個叢集關機再恢復。

## 四個交付階段

### A. 自己寫出選舉與提交判準

填完 `exercises.py` 的三個函式，再跑 `python test_exercises.py`。先畫出反例：候選人 `(lastTerm=2, lastIndex=100)` 對上本機 `(3,2)`；四節點有兩份資料；當前 term=4 的 leader 看見 term=3 的項目已有三份。每個例子都要說明通過或拒絕的理由。

完成標準：練習測試全過，能解釋比較的先後順序，且不把「多數副本」省略成唯一條件。參考解答在 `reference_exercises.py`。

### B. 做出可重現的故障時間線

跑 `python cluster.py demo --directory runtime`，檢查三份 `state.json`。挑一個被隔離的 leader，對照它未提交的日誌與恢復後的日誌。寫出「收到請求、寫本地、拿到多數、回應、被隔離、新 leader 提交、修復」的事件順序。

完成標準：指出哪筆寫入得到成功回覆，哪筆結果未知；三份共同已提交前綴相同；隔離 leader 的讀寫都無法憑本地狀態宣告成功。

### C. 用有因果關係的測試抓錯

先複製工作目錄。把 `entry.term == currentTerm` 條件移除，再跑 reference 測試；或把日誌新舊比較改成 index 優先。說明哪個測試應失敗、失敗如何對應到協定錯誤。接著恢復程式。

完成標準：除了通過測試，也交出一個能抓到刻意錯誤的測試。並行測試會送出 24 筆寫入，核對成功回應的索引形成單一順序，最後讀取符合最大提交索引的值。

### D. 寫一份設計審查

選一項延伸：批次落盤、ReadIndex、InstallSnapshot、節點成員異動。說明它改動了哪個不變量、儲存格式、故障窗口，以及要增加哪個 crash test。以 snapshot 為例，必須同時保存 `lastIncludedIndex`、`lastIncludedTerm`、狀態機資料與去重結果，並處理快照與後續日誌的銜接。

完成標準：另一位工程師能從你的故障步驟重現問題，並從測試判定設計是否保住成功回覆的資料。準備接受追問：fsync 成本過高怎麼辦？多數派慢磁碟會如何影響 p99？五節點是否一定比三節點更快？

## 除錯順序

選不出 leader 時，先看 `term` 是否持續增加，再看 `blocked` 與三個程序的 `.log`；任期只增加但票數不足，通常是隔離沒有解除。請求逾時時比對 leader 的 log length 與 commit：有日誌但沒有 commit，表示尚未取得足夠副本。恢復後讀錯值時比對共同已提交前綴與 request ID 的使用方式。

這個實驗使用固定三節點、單一 key-value 狀態機與可控制的雙向分區。下一階段用持續負載測試不同 timeout、磁碟延遲、程序重啟次數，再加入快照與成員變更。

## 原始資料與延伸閱讀

- [Raft 論文（Ongaro、Ousterhout）](https://raft.github.io/raft.pdf)：Figure 2 對照程式，§5.4 對照安全性反例，§8 對照客戶端與讀取。
- [Raft 官方首頁與互動教材](https://raft.github.io/)：選舉、日誌與作者提供的進階資料。
- [Python subprocess](https://docs.python.org/3/library/subprocess.html)：程序生命週期與測試清理。

執行後的 `runtime/` 為本機實驗資料，已排除於 Git；原始碼、題目與測試留在版本控制中。
