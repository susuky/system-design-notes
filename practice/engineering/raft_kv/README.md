# 三行程 Raft：把一致性放進會故障的系統

這個專題要你打造一個能承受 leader 故障的 key-value 服務。三個獨立執行的 Python 行程各自擁有記憶體、HTTP 連線與磁碟檔案；選舉、日誌複寫、網路隔離與恢復都會真實發生，而且每次測試結束後會自動清理並關閉它所啟動的行程。

## 15 分鐘跑完第一個故障

執行環境需要 Python 3.8 以上版本，只使用標準函式庫即可。請在這個目錄開啟 PowerShell 並執行：

```powershell
python test_raft.py
python test_exercises.py --reference
python cluster.py demo
```

執行 `demo` 時，畫面會依序呈現這些動作：選出 leader、成功寫入 `stock=7`、隔離目前的 leader、少數分區寫入回傳 `504`、多數分區選出新 leader、成功寫入 `stock=6`、恢復連線後三個節點的已提交狀態同步成一致、強制終止新 leader、重新選主並讀到 `stock=6`，最後重啟原本的行程。

節點 1、2、3 當中誰會當選每次都不一定；我們要檢查的是成功回應、提交順序與資料正確性，而不是特定某個節點當 leader。遇到 `504` 時，客戶端必須沿用原本的 `request_id` 重試，因為伺服器在回應逾時之後，仍有可能已經達成提交。

如果想保留日誌檔案並手動操作叢集，可以執行：

```powershell
python cluster.py serve --directory runtime
```

接著在另一個終端機送出請求：

```powershell
$peers = Get-Content runtime/peers.json | ConvertFrom-Json
Invoke-RestMethod "$($peers.'1')/status"
# 從回應的 leader 欄位選擇目的節點，例如 leader 是 2：
$url = $peers.'2'
$body = @{op='put'; key='seat'; value=42; request_id='booking-42'} | ConvertTo-Json
Invoke-RestMethod "$url/command" -Method Post -Body $body -ContentType application/json
```

`/status` 只是除錯用的狀態快照；正式的業務讀取必須走 `POST /command`，帶上 `op=read`、`key` 以及新的 `request_id`。這類讀取會經過多數派日誌屏障，因此當多數節點被關掉時，舊 leader 上的業務讀取應該要逾時失敗。

## 為什麼複製三份還會讀錯？

想像 A 已經把數值 `7` 回覆給客戶端，B 也已經收到，但 C 還停留在 `6`。這時 A 與其他節點斷線，B 和 C 會另外選出新 leader 並寫入 `8`。A 的記憶體裡確實留著 `7`，它自己甚至還以為自己是 leader；如果 A 直接拿本地記憶體回覆 `7`，就會打破「寫入 `8` 完成後的讀取必須看到 `8`」這個線性一致契約。

這套實作選擇把讀取也排進日誌裡，讓每一次成功回覆都必須越過多數派門檻，只剩 A 自己的少數分區就絕對過不了關。這個設計很容易驗證，代價則是讀取也會消耗磁碟寫入與網路複寫成本。做完這個實驗後，你可以進一步研究 ReadIndex：新 leader 先在自己任期內提交一筆項目，之後處理讀取時只要確認法定多數仍承認自己、並等本地 `lastApplied` 追上讀取索引，就能省掉逐筆寫入日誌的負擔。

### 三條規則，對應三種反例

| 規則 | 如果省略 | 程式與測試 |
|---|---|---|
| 同一任期只投一票，且投票結果在回應前寫入磁碟 | 重啟後又改投另一位候選人，同一任期可能出現兩個 leader | `Node.vote`、`test_vote_survives_process_state_recreation` |
| 比較日誌新舊時，先比最後一筆任期，再比索引長度 | 長但過時的日誌反而贏得選舉，已提交資料可能遺失 | `up_to_date`、`test_log_freshness_orders_term_before_length` |
| 依副本數直接推進 commit 時，該項目必須屬於目前任期 | 舊任期項目就算暫時湊滿多數份，仍可能被未來 leader 改寫 | `Node.replicate`、`test_leader_does_not_count_old_term_to_advance_commit` |

多數派的交集是安全性推理的起點：在三個節點的叢集中，任意兩個多數派至少會共享一個節點。搭配候選人的日誌新舊限制，已經提交的項目才能一路延續到未來的任期。如果只盯著「已經有兩份相同資料」，就會漏掉時間順序與任期切換帶來的風險。

## 跟著一筆寫入走

1. HTTP handler 確認本機是 leader 後，在 `log` 尾端加入 `(term, command)` 並寫入磁碟持久化。
2. 背景執行緒發出 `AppendEntries`，帶上前一筆的 index 與 term、待複寫的 entries，以及 leader 目前的 commit index。
3. follower 核對前綴。如果遇到任期衝突，就刪掉尚未提交的衝突後綴並接上 leader 的資料；如果沒有衝突，則保留這趟 RPC 尚未涵蓋到的後續紀錄。
4. leader 確認多數派都匹配目前任期的項目後，便推進 `commitIndex`；狀態機依序套用指令後，才喚醒正在等待回覆的客戶端。
5. 後續的心跳訊息會把更新後的 `commitIndex` 同步給各個 follower。

`term`、`voted_for` 與 `log` 都會寫入磁碟，檔案先經過 flush／fsync 再取代舊版。這份實作同時保存 `commitIndex`，讓節點重啟後能重播已經提交的狀態。只用記憶體開關模擬斷線很難抓出重啟時的持久化漏洞，所以 `test_raft.py` 會真的終止行程並重新啟動。

### 重試與重複執行

同一筆業務操作在重試時，必須沿用相同的 `request_id` 與內容。狀態機會記住該 `request_id` 第一次執行的結果，因此就算日誌裡出現重複項目也不會再次套用；新的業務操作則要換上新的 ID。`test_leader_crash_retry_and_complete_cluster_restart` 會在切換 leader 後重送請求，確認回傳的是第一次操作的索引，最後還會讓整個叢集關機重啟並再次驗證。

## 四個交付階段

### A. 自己寫出選舉與提交判準

完成 `exercises.py` 裡的三個函式後，執行 `python test_exercises.py`。動手寫程式前，先畫出這三個反例並寫下通過或拒絕的理由：候選人 `(lastTerm=2, lastIndex=100)` 對上本機 `(3, 2)`；四節點叢集裡出現兩份副本；目前在 `term=4` 的 leader 看見 `term=3` 的項目已經有三份副本。

完成標準：所有練習測試通過，而且你能講清楚比較的先後順序，不會把「多數副本」誤當成唯一的提交條件。參考解答在 `reference_exercises.py`。

### B. 做出可重現的故障時間線

執行 `python cluster.py demo --directory runtime`，接著檢查三份 `state.json`。挑出其中一個被隔離的 leader，比對它尚未提交的日誌內容與網路恢復後的最終日誌，寫出從「收到請求、寫入本地、取得多數、回覆、被隔離、新 leader 提交、修復完成」的完整事件順序。

完成標準：明確指出哪一筆寫入拿到了成功回覆、哪一筆的結果處於未知；確認三個節點恢復後的共同已提交前綴一致；並驗證被隔離的 leader 無論讀寫，都無法單靠本地狀態回報成功。

### C. 用有因果關係的測試抓錯

先複製一份工作目錄來做破壞性實驗：把 `entry.term == currentTerm` 的條件拿掉再跑一次 reference 測試，或者把日誌新舊比較改成索引長度優先。說明哪一個測試應該失敗，以及這個失敗對應到哪一條協定錯誤；驗證完畢後再把程式復原。

完成標準：除了讓既有測試全數通過，還要交出一個能抓到上述刻意錯誤的測試案例。並行測試會一次送出 24 筆寫入，檢查所有成功回應的索引是否形成單一連續順序，且最後讀到的值必須符合最大提交索引。

### D. 寫一份設計審查

從批次寫入磁碟、ReadIndex、InstallSnapshot 或節點成員異動中挑選一項來做延伸設計。說明這項改動會影響哪個不變量、儲存格式、故障窗口，以及對應需要補上哪一種 crash test。以 snapshot 為例，你必須同時保存 `lastIncludedIndex`、`lastIncludedTerm`、狀態機資料與去重表，並妥善處理快照與後續日誌之間的銜接。

完成標準：另一位工程師只看你的故障重現步驟就能做出相同現場，並靠測試判斷設計是否真的保住了已成功回覆的資料。同時準備回答幾個進階追問：`fsync` 成本過高時怎麼處理？多數派裡出現慢速磁碟時，會怎麼影響寫入的 p99 延遲？五節點真的會比三節點更快嗎？

## 除錯順序

當叢集選不出 leader 時，先確認 `term` 有沒有持續往上跳，再去翻 `blocked` 狀態與三個行程的 `.log` 檔；如果任期一直增加卻始終湊不齊選票，通常代表網路隔離還沒解除。遇到請求逾時，先比對 leader 的 `log length` 與 `commitIndex`：日誌已經寫入卻沒有推進提交，表示還沒拿到足夠的副本確認。如果恢復後讀到舊值，則回頭檢查共同已提交前綴與 `request_id` 的去重邏輯。

這個實驗限定在固定的三節點、單一 key-value 狀態機與可控制的雙向網路分區。進入下一階段後，你可以用持續負載測試不同的 timeout、磁碟延遲與行程重啟次數，再把快照與成員變更接進來。

## 原始資料與延伸閱讀

- [Raft 論文（Ongaro、Ousterhout）](https://raft.github.io/raft.pdf)：Figure 2 可對照主程式實作，§5.4 對照安全性反例，§8 則說明客戶端重試與讀取語義。
- [Raft 官方首頁與互動教材](https://raft.github.io/)：提供選舉與日誌複寫的視覺化操作與進階資料。
- [Python subprocess](https://docs.python.org/3/library/subprocess.html)：了解行程生命週期管理與測試後的資源清理。

執行後產生的 `runtime/` 屬於本機實驗資料，已排除在 Git 追蹤之外；原始碼、題目與測試檔案則保留於版本控制中。
