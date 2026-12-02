# Principal 工程工作坊

用「岸線訂單平台」八季案例，完成技術策略、投資取捨、資料遷移、平台治理與跨團隊交付。先讀 `lesson.html`，再將 `starter.py` 複製成 `learner.py`，實作六個介面。

```powershell
Copy-Item starter.py learner.py
python evaluate.py --module learner --seed 1147 --report result.json
python scenario.py --module learner --output scenario.json
python migration_drill.py --module learner --output migration.json
python test_project.py
```

macOS／Linux 的複製命令是 `cp starter.py learner.py`。本專案使用 Python 3.10+ 標準函式庫。把 `result.json` 匯入教材的「我的進展 → 兩課學習護照 → 匯入實作測試結果」。

## 六個介面

| 函式 | 輸入與結果 |
|---|---|
| `npv(cost, benefits, rate)` | 當期成本、各季末增量現金流、季度折現率；傳回浮點淨現值。空現金流回傳負成本。 |
| `select_portfolio(projects, cash_budget, capacity, rate)` | 每個專案含 id、cost、benefits、effort、depends，可有 exclusive 群組；傳回按字典排序的 ID 清單。遵守現金、每季容量、完整依賴及互斥。最大化總 NPV；同值採 ID 清單字典序；可選空集合。 |
| `apply_change(target, event)` | 原地更新 `(tenant,id)` 為 key 的 dict。event 包含 tenant/id/version/amount/deleted；較舊回傳 stale，同版本同內容回傳 duplicate，新版回傳 applied；同版本異值丟 ValueError。保留刪除的 tombstone。 |
| `cutover_blockers(metrics)` | 依序回傳 cdc_lag、mismatches、pending_outbox、unowned_consumers 大於零的項目，再加未 source_fenced、remaining_budget 不大於零的項目。 |
| `rollback_mode(has_new_writes, reverse_lag, old_accepts_schema)` | 舊 schema 不相容回 roll-forward；有獨有寫入且反向落後回 replay-first；其餘 route-back。 |
| `release_action(slo, windows)` | windows 含 30d/1h/5m/6h/30m，各有 total/bad。月預算耗盡：freeze-features；1h+5m burn≥14.4：page-and-halt；6h+30m burn≥6：ticket-and-slow；其餘 proceed。零流量視窗 burn=0。 |

`select_portfolio` 的依賴表示共同投資的基礎能力；各季度 effort 已包含時程設定。若要改上線順序，也要修改 effort 與 benefits 的時間位置。輸入單位是新臺幣百萬元與團隊容量單位。

## 驗收怎麼跑

`checks.py` 使用獨立的全子集合 oracle，檢查 140 組投資組合、120 組折現現金流、100 組亂序與重複 CDC、64 種 cutover gate、12 種回退條件及多視窗 SLO 邊界。`migration_drill.py` 另外啟動真正的程序，在 SQLite commit 前／後以 exit 17 結束，再啟動新程序續跑。報告 stage 為 `decision-models`。

`test_project.py` 跑三個 seed，並確認兩個常見錯解會被拒絕：無視容量全選所有提案，以及用最後到達事件覆蓋新版本。未完成的 starter 應有七組失敗，reference 應全部通過。

策略與帶領的成果使用六個 checkpoint 審查。`rfc-example.md` 提供完整示範；`review-rubric.json` 指定具體評分依據。你要將參數換成新條件並提出自己的決策，評審則針對文件中的論證和操作結果提出追問。
