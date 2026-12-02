# 上線、觀測與值班：追出延遲，做出可驗證的回復

你的報價服務有一個 `/quote` 端點，會呼叫價格查詢。練習從客戶看到的結果訂 SLO，注入錯誤與延遲，沿著 trace 找到慢的依賴，再用新流量驗證回復。服務、壓測、故障控制與 OTLP 匯出都用 Python 標準函式庫。

## 跑一場六秒的事故

Python 3.8 以上，在本目錄執行：

```powershell
python test_service.py
python test_exercises.py --reference
python drill.py --output drill-output
```

`drill.py` 會開啟獨立服務程序，在隨機本機連接埠送出四組流量，再關閉服務：

| 階段 | 注入 | 你應看見的變化 |
|---|---|---|
| baseline | 價格查詢 10 ms | 30 次 HTTP 200；客戶端延遲接近服務與排程開銷 |
| dependency_errors | 每 5 次回傳 503 | 30 次中 6 次失敗，失敗比例 20% |
| slow_dependency | 價格查詢 180 ms | 仍回 200，但 30 次都超過 100 ms 的 SLI 門檻 |
| recovered | 恢復 10 ms 且關閉錯誤 | 30 次回 200，新的延遲樣本恢復 |

`drill-output` 內有每次請求的 JSON、四階段彙總、Prometheus 格式 metrics 與 JSONL traces。先看 `summary.json`，挑一筆慢請求的 `trace_id`，再到 `traces.jsonl` 找同一條 trace。機器忙碌時 baseline 的 p99 會變高；`elapsed_ms` 包含客戶端等待，正好能讓你看到壓測器本身排隊的成本。

## 從使用者承諾訂 SLI

本課的好事件是「`/quote` 回傳 200，而且客戶端從預定發送時間到收完回應不超過 100 ms」。錯誤、逾時、排隊與慢成功都會消耗額度。服務內部還有自己的 `learning_slo_good_total`；將它和客戶端結果比對，可以找出網路、排隊與回應傳送的成本。

假設 SLO 是 99%，一個觀測期間有 10,000 次請求：

```
允許壞事件 = 10,000 × (1 − 0.99) = 100
若壞事件為 40：SLI = 99.6%，剩餘 60 次額度，burn rate = 0.4
若壞事件為 200：SLI = 98%，剩餘 −100 次額度，burn rate = 2
```

每次請求的事件權重相同。若產品要承諾「每月所有分鐘都可用」，應另定以分鐘為分母的 SLI；尖峰與低流量期間的權重會因此改變。不要把 client timeout 從分母刪掉：它恰好是使用者最明確的失敗體驗。

`load.py` 使用 nearest-rank percentile。30 筆樣本的 p99 是最大值；分析前要看樣本量與流量形狀，將資料拉到數千次、分開比較峰離時段，才能看清尾端分布。

## 指標告訴你範圍，trace 告訴你路徑

`/metrics` 的 counter 使用固定 route/status 標籤，沒有把 user ID 或 trace ID 放進 label。每個請求若都產生新的標籤組合，time series 數量會跟流量一起膨脹。Trace ID 留在 trace 和單次請求結果裡，追特定問題時再使用。

每條 trace 有 `GET /quote` 父 span 與 `price.lookup` 子 span。負載器送入 W3C `traceparent`，服務沿用 trace ID，建立自己的 span ID，並保存上游 parent ID。注入 180 ms 後，價格查詢占據幾乎整條父 span；若 trace 很短但客戶端很慢，則從負載器排隊、連線與傳送路徑查起。

`export_traces.py` 將這些資料轉成 OTLP/HTTP JSON，送往 Collector 的 `/v1/traces`。服務的請求執行緒寫本機 trace 檔；匯出在另一個命令完成，便於測量觀測資料處理帶來的成本。

```powershell
# 已安裝 OpenTelemetry Collector 時：
otelcol --config collector.yaml
# 另一個終端：
python export_traces.py --file drill-output/traces.jsonl
```

Collector 的 debug exporter 會印出 span；檢查父子 ID、時間、status 與 `service.name`。`test_service.py` 也會啟動真實 HTTP receiver，確認匯出的內容與相關性。

## 手動事故演練

終端一：

```powershell
python service.py --port 8090 --traces traces.jsonl
```

終端二：

```powershell
python load.py --count 200 --rps 30 --workers 8 --output baseline.json
Invoke-RestMethod http://127.0.0.1:8090/fault -Method Post -ContentType application/json -Body '{"delay_ms":180,"fail_every":0}'
python load.py --count 200 --rps 30 --workers 8 --output incident.json
Invoke-RestMethod http://127.0.0.1:8090/metrics
Invoke-RestMethod http://127.0.0.1:8090/fault -Method Post -ContentType application/json -Body '{"delay_ms":10,"fail_every":0}'
python load.py --count 200 --rps 30 --workers 8 --output recovery.json
```

現在把 `workers` 改成 2，保持每秒 30 次、每次依賴耗時 180 ms。需要的平均並行數約為 λW = 30 × 0.18 = 5.4；只有兩個 worker，壓測器佇列會持續變長。`elapsed_ms` 從預定發送時間算起，因此會暴露這個排隊，而不是只呈現請求真正送出後的短時間。比較 offered rate、總時長與 latency，才能辨認瓶頸位置。

## 值班時先做什麼？

看到高 burn rate，先確認目前短窗口也持續失敗。長窗口還在燃燒、短窗口已恢復，通常需要追蹤與事後分析，不必再次把同一事件叫醒。`exercises.py` 要你實作雙窗口條件，並處理沒有流量時的狀態。

一場事故的交付內容應包含：受影響的請求與時間範圍、第一個可信訊號、實際採取的回復動作、恢復後的新流量結果，以及下次能提早發現的具體改動。範例：

> 14:03 開始，價格查詢延遲升至 180 ms，報價仍回傳 200，但每次都超過 100 ms。先關閉該次查詢延遲設定，14:07 的 200 次新請求都回傳 200，尾延遲恢復。後續加入「成功但太慢」的客戶端 SLI，並用依賴延遲注入作為發版演練。

這是一個教學事故案例。你的交付要換成自己實驗的樣本量、時間與結果。

## 四個工程交付

### A. 把 SLO 寫成可以執行的函式

完成 `exercises.py`，執行 `python test_exercises.py`。解釋無流量、503、慢 200、timeout 的處理，以及為什麼短窗口恢復後不再 page。參考答案在 `reference_exercises.py`。

### B. 從 trace 找到根因

交出一組 baseline／incident／recovery 的測試檔，列出三個真實 trace ID。從父子 span 的時間關係解釋依賴佔比；再用兩個 worker 製造壓測器排隊，比較「服務內部慢」和「服務外部等待」的形狀。

### C. 部署並演練回復

有 Docker 的環境可使用附帶 Dockerfile：

```powershell
docker build -t learning-quote:lab .
docker run --rm --name learning-quote -p 127.0.0.1:8090:8090 learning-quote:lab
```

容器以 UID 10001 執行，健康檢查呼叫 `/healthz`；trace 寫入容器 `/tmp/traces.jsonl`。用 `docker cp learning-quote:/tmp/traces.jsonl ./traces-container.jsonl` 取出觀測資料。停止容器後，以同一個映像重新啟動，跑相同負載，確認你的啟動與回復流程可重現。

在設計審查中回答：readiness 應該檢查哪些依賴？若非關鍵依賴變慢，整個實例退出流量池會不會把負載推給更少的實例？將健康訊號、業務 SLI 與回復條件寫清楚。

### D. 決定能不能擴大發版

假設 baseline 有 1000 次成功 995 次，canary 有 1000 次成功 998 次。練習的最小 gate 會讓它通過。把 canary 改成只有 2 次都成功，gate 要等更多樣本。再加入業務切片：地區、請求大小、付費方案，避免全站平均掩蓋單一重要群體的回歸。

Principal 延伸：寫出誰能停止發版、錯誤額度耗盡後哪些變更仍可上線、跨團隊依賴由誰回復，以及下週用哪個實驗判斷改善有效。評閱者應能用你的數字與操作步驟重現判斷。

## 原始資料與延伸閱讀

- [Google SRE Workbook：Alerting on SLOs](https://sre.google/workbook/alerting-on-slos/)：burn rate 與多窗口告警。
- [OpenTelemetry：Traces](https://opentelemetry.io/docs/concepts/signals/traces/)：span、context propagation 與 trace 結構。
- [OTLP 規格](https://opentelemetry.io/docs/specs/otlp/)：HTTP JSON 編碼與 trace ID 格式。
- [OpenTelemetry Collector 設定](https://opentelemetry.io/docs/collector/configuration/)：receiver、exporter 與 pipeline。
- [Google SRE Workbook：Canarying Releases](https://sre.google/workbook/canarying-releases/)：比較新舊版本與發版決策。

測試程式以真實 HTTP、實際服務程序、故障後的新請求，以及 Collector 接收格式檢查流程。`drill-output/` 為個人實驗資料，已排除於 Git。
