# Release Ledger：持續維護同一作品

把既有主線的程式、模型或感測資料管線保留下來，讓每版的實驗進入同一個 SQLite 資料庫。你會逐版改進資料契約、交易、成本量測、版本相容、發布決策與交接。每月沿用原作品與資料，新的需求要保留先前行為。

## 第一天：先看到真正的失敗

需要 Python 3.10+，全部使用標準函式庫。解壓後在有 `run.py` 的目錄執行：

```sh
python run.py --target learner --milestone 1 --output report.json
```

初始 `learner.py` 的四個檢查會失敗，報告列出 `NotImplementedError`。開啟 `learner.py`，先實作 `normalize_event`、`append`。保留失敗輸出，修好後再用同一指令檢查；目前階段的測試會包含所有先前階段。

```sh
python run.py --target learner --milestone 2 --output report.json
python run.py --target reference --milestone 6
```

`reference.py` 是可走讀的完整解法，第二個指令會得到 23 個通過項及 `target: reference`。教材只接受 `target: learner` 作為學員本版的執行報告。寫完自己的版本後，把 learner 報告附在已提交的作品中；程式檢查、自評及 AI 評審各自顯示。

## 這個服務怎麼運作

每次實驗的「一次執行嘗試」產生一個事件。重送同一事件使用相同 `event_id`；重試工作而真的花掉另一份成本，產生新的事件。原始 trace、seed、資料切片與效能 profiler 結果留在你的專案，`release` 對應那個版本。

```json
{"event_id":"try-001","tenant":"short-prompts","release":"v1","latency_ms":1.5,"cost_micros":100,"success":true}
```

`tenant` 可以是使用團隊、工作負載或事先定義的評估切片。ML／研究路線先固定品質通過條件，再寫 `success`；保留連續分數及每個 seed 的原始結果來做研究分析。成本單位在同一比較內固定：`cost_micros` 是某一貨幣單位的百萬分之一，含失敗嘗試。

### 輸入與輸出契約

| 欄位 | 規則 |
|---|---|
| `schema` | 省略時為 `1`；接受整數 `1` 或 `2` |
| `event_id`, `tenant`, `release` | 非空白字串，原樣保留；事件 ID 全資料庫唯一 |
| `latency_ms` | schema 1 使用；非負有限數值，換算成整數微秒 |
| `duration_us` | schema 2 使用；非負有限整數微秒；若兩種時間欄位都有，以 schema 指定者為準 |
| `cost_micros` | 非負整數，含失敗嘗試成本；不接受布林值 |
| `success` | 僅接受 `true` 或 `false` |

正規化後的 `latency_us` 與 `cost_micros` 都使用 SQLite signed 64-bit 整數，可接受的範圍為 **0 至 9,223,372,036,854,775,807（含兩端）**；負數及上限加 1 均須拒絕。`cost_micros` 必須是整數型別，`True`、`False`、`1.0` 與字串 `"1"` 都須拒絕。schema 1 的 `0.001 ms` 是有效的 `1 us`，`0.0001 ms` 含次微秒精度，須拒絕。schema 2 的 `duration_us` 必須表達整數微秒；`0.5`、`1.5`、布林值、字串、NaN 與無窮大均須拒絕。schema 2 缺少 `duration_us` 時，不能以 `latency_ms` 補值。

無效輸入一律 `ValueError`。未知額外欄位可忽略。`normalize_event` 回傳 `event_id, tenant, release, latency_us, cost_micros, success`，不保留輸入 schema。schema 1 的 `1.5 ms` 與 schema 2 的 `1500 us` 因此是等價事件。

`append` 新增時回傳 `True`；等價重送回傳 `False`。相同 ID 但任一正規化欄位不同時丟出 `ValueError`，舊資料保持原樣。`append_batch` 是一個交易，回傳實際新增數；其中任一事件錯誤，整批新增都要回退，先前已提交資料保留。`events` 依 `event_id` 排序。

`summarize(release)` 回傳以 tenant 為鍵的字典；沒有符合資料時回傳 `{}`。每組包含 `count`、`successes`、`success_rate`、`p95_ms`、`cost_micros`、`cost_per_success_micros`。所有嘗試都進分母及延遲排序；P95 用最近秩法：排序後第 `ceil(0.95*n)` 筆。零成功時單次成功成本為 `None`。

`release_gate(baseline,candidate,budgets)` 檢查三者租戶聯集。規則如下，每個失敗項都回報，依 `(tenant, metric)` 排序：

| metric | 拒絕條件 |
|---|---|
| `missing` | 任一租戶缺 baseline、candidate 或 policy；這個租戶不繼續算其他項。三者都空也拒絕，tenant 為 `*` |
| `samples` | 任一版本樣本數小於 `min_samples` |
| `quality` | candidate 成功率小於 baseline 成功率與 `min_success_rate` 的較大者 |
| `tail` | candidate P95 大於 `p95_ms` |
| `cost` | 任一版本沒有成功，或 candidate 單次成功成本大於 baseline × `max_cost_ratio` |

Policy 由操作者事先提供完整的非負門檻，`min_samples` 至少 1、成功率在 0–1。格式是 `{"ready": false, "reasons": [{"tenant":"small","metric":"tail"}]}`。只有沒有任何失敗項才 `ready: true`。

`export_events` 產生可獨立重建的 schema 2 事件，使用 `duration_us`，依 ID 排序。改動匯出字典不得改變資料庫。

## 六個版本、6 或 12 個月

| 里程碑 | 6 個月 | 12 個月 | 同一作品的新要求 | 程式驗收 |
|---|---:|---:|---|---|
| 接手與契約 | 1 | 1–2 | 先重現現有 bug，保留 baseline 與 README | 4：合法、非法、重送、衝突 |
| 重啟與交易 | 2 | 3–4 | 加入中止、批次及重試；沿用第一版資料庫 | 累計 7：原子性、重啟、失敗重送 |
| 成本與尾延遲 | 3 | 5–6 | 接入至少兩種真實工作負載，以切片做比較 | 累計 11：隔離、P95、失敗成本、空資料 |
| 混合版本遷移 | 4 | 7–8 | 新舊 consumer 共存；保留舊資料可讀性 | 累計 14：新舊 schema、等價重送、舊資料 |
| 事故與發布 | 5 | 9–10 | 從失敗切片調整 gate、回退及投資 | 累計 20：發布、缺資料、品質、尾延遲、成本、樣本 |
| 採用與交接 | 6 | 11–12 | 新 owner 在空環境重建；追蹤第二次採用修訂 | 累計 23：重建、版本、獨立操作 |

每個月以四次循環推進：第一週重現與量測，第二週改一個最小變更，第三週注入改題／故障，第四週提交比較、英文答辯與下一版決策。12 個月節奏把同樣循環重做於不同負載或第二位使用者。每天挑一個 25–45 分鐘可完成的小交付：補一個反例、重跑一組參數、修正一個 runbook 步驟或答一個追問。日曆提供節奏；進度由提交的實際證據推進。

## 把真實結果接進來

先完成 learner 的對應里程碑。然後用這些命令維護同一資料庫：

```sh
python cli.py --db ledger.sqlite3 ingest events.jsonl
python cli.py --db ledger.sqlite3 summary v1
python cli.py --db ledger.sqlite3 gate v1 v2 --policy budgets.json
python cli.py --db ledger.sqlite3 export handover.jsonl
python cli.py --db handover.sqlite3 ingest handover.jsonl
python cli.py --db handover.sqlite3 gate v1 v2 --policy budgets.json
```

示例 fixture 的 v2 成本下降，P95 從 30 ms 變成 60 ms；policy 上限 40 ms。`gate` 應回報 small/tail 並以 exit code 2 結束。對照實作可在 `cli.py` 加 `--target reference`；保留在另一個資料庫以便比較。

| 職務 | 作品主線 | 本專案如何接入 |
|---|---|---|
| 軟體／平台 | 既有 reliable-worker、production-service、遷移與領導案例 | 每次工作嘗試的延遲、成功與成本；跟同一服務的 incident、migration、owner 變更一起演進 |
| ML 系統 | Autograd → research stack → inference engine → parallel training | 同品質門檻下的請求／工作負載切片；保存 profiler、TTFT／TPOT、checkpoint 原始資料並比較尾延遲／單位成本 |
| 研究工程 | 同一假說的 baseline → paired study → ablation → replication | 每個事先定義的任務／seed 執行；持續保留負面結果、協定變更與未見資料結果 |
| 原生／即時 | C++ ring → Rust lease → Go workers → runtime profile | 同一感測管線每次處理的 deadline 結果；在目標硬體量記憶體、最壞路徑、時鐘與功耗，報告附實際硬體條件 |

## 每次提交留什麼

使用 `JOURNAL.md`，每次版本保留作品位置、重跑指令、前後原始結果、決策、改題結果與英文答辯。選 Junior 需能逐步解釋反例；Mid 需獨立修復與交付；Senior 需比較可行方案與故障結果；Staff 需兩個團隊的契約與採用修訂；Principal 需投資停止條件、接班人獨立決策與持續採用結果。這些職級規準套在你目前的實際工作範圍，不按月份自動升級。

AI 導師可先檢查每個規準並追問，離線自評也可持續往下一版。採用紀錄標出「AI 模擬」或「實際試用」、操作者、日期、卡點、修訂；Principal 階段以實際接班與組織決策做作品證據。英文面試會依上一輪回答要求數值、反例、職務限制與修訂後結論，逐字稿一併匯出。
