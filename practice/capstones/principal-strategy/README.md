# Principal 工程工作坊

透過「岸線訂單平台」橫跨八季的模擬案例，把技術策略、投資取捨、資料遷移、平台治理與跨團隊交付整個走過一遍。先讀完 `lesson.html`，再把 `starter.py` 複製成 `learner.py`，補齊裡面的六個介面。

```powershell
Copy-Item starter.py learner.py
python evaluate.py --module learner --seed 1147 --report result.json
python scenario.py --module learner --output scenario.json
python migration_drill.py --module learner --output migration.json
python test_project.py
```

在 macOS／Linux 上的複製指令是 `cp starter.py learner.py`。本專案只使用 Python 3.10+ 標準函式庫。跑完測試後，可以把 `result.json` 匯入教材裡的「我的進展 → 兩課學習護照 → 匯入實作測試結果」。

## 六個介面

| 函式 | 輸入與結果 |
|---|---|
| `npv(cost, benefits, rate)` | 傳入當期成本、各季末增量現金流與季度折現率，回傳浮點數淨現值；如果現金流為空，就回傳負成本。 |
| `select_portfolio(projects, cash_budget, capacity, rate)` | 每個專案都帶有 id、cost、benefits、effort 與 depends，也可能有互斥的 exclusive 群組；回傳按字典序排好的 ID 清單。選擇時必須同時滿足現金上限、每季人力容量、完整前置依賴與互斥限制，並讓總 NPV 最大化（同分時取 ID 清單字典序較小者，也可以選空集合）。 |
| `apply_change(target, event)` | 原地更新以 `(tenant, id)` 當 key 的 dict。每筆 event 包含 tenant、id、version、amount 與 deleted；版本較舊回傳 stale、同版同內容回傳 duplicate、新版就套用並回傳 applied，同版但內容不同則丟出 ValueError。已刪除的資料要保留 tombstone。 |
| `cutover_blockers(metrics)` | 依序回報 cdc_lag、mismatches、pending_outbox、unowned_consumers 大於零的項目，最後補上還沒 source_fenced 以及 remaining_budget 不大於零的項目。 |
| `rollback_mode(has_new_writes, reverse_lag, old_accepts_schema)` | 如果舊 schema 不相容就回傳 roll-forward；若新系統已有獨有寫入且反向同步落後，則回傳 replay-first；其餘情況回傳 route-back。 |
| `release_action(slo, windows)` | windows 包含 30d、1h、5m、6h、30m 五個視窗，各有 total 與 bad 請求數。月度錯誤預算耗盡時回傳 freeze-features；1h 與 5m 的 burn 都 ≥ 14.4 回傳 page-and-halt；6h 與 30m 的 burn 都 ≥ 6 回傳 ticket-and-slow；其餘回傳 proceed。零流量的視窗 burn 算 0。 |

`select_portfolio` 裡的依賴欄位代表必須一起投資的基礎能力，而各季度的 effort 已經綁定了排程時點。想調整上線順序的話，記得連同 effort 與 benefits 所在的季度位置一起搬動。所有金額與人力輸入的單位都是新臺幣百萬元與團隊容量單位。

## 驗收怎麼跑

`checks.py` 會用獨立的全子集合 oracle，逐一檢查 140 組投資組合、120 組折現現金流、100 組亂序與重複 CDC 事件、64 種 cutover gate、12 種回退條件以及多視窗 SLO 邊界。`migration_drill.py` 還會實際拉起子程序，在 SQLite commit 前與 commit 後各自以 exit 17 強制中止，再開新程序接手續跑；這份報告的 stage 標記為 `decision-models`。

`test_project.py` 會跑三組不同的 seed，並確認兩個常見錯解會被攔下：一種是不管容量限制全選所有提案，另一種是直接拿最後到達的事件蓋掉新版本。還沒實作的 `starter.py` 應該會有七組測試失敗，而 `reference.py` 則會全數通過。

策略思考與跨團隊帶領的成果會依六個 checkpoint 審查。`rfc-example.md` 裡有一份完整示範，評分細節則寫在 `review-rubric.json`。審查時你需要把範例裡的參數換成新條件並端出自己的決策，評審則會針對文件裡的論證邏輯與程式跑出的結果提出追問。
