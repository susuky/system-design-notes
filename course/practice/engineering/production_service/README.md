# 上線、觀測與值班：追出延遲，做出可驗證的回復

這套報價服務有一個 `/quote` 端點，每次請求都會呼叫價格查詢。你會從客戶端實際體感出發訂定 SLO，手動注入錯誤與延遲，沿著 trace 追出變慢的依賴，最後用新流量驗證系統是否真正恢復。服務本體、壓測工具、故障控制與 OTLP 匯出器都只使用 Python 標準函式庫。

## 跑一場六秒的事故

環境需要 Python 3.8 以上版本，請在本目錄執行：

```powershell
python test_service.py
python test_exercises.py --reference
python drill.py --output drill-output
```

`drill.py` 會啟動一個獨立的服務行程，在隨機挑選的本機連接埠上送出四組流量，跑完後自動關閉服務：

| 階段 | 注入 | 你應看見的變化 |
|---|---|---|
| baseline | 價格查詢 10 ms | 30 次 HTTP 200；客戶端延遲接近服務與排程開銷 |
| dependency_errors | 每 5 次回傳 503 | 30 次中 6 次失敗，失敗比例 20% |
| slow_dependency | 價格查詢 180 ms | 仍回 200，但 30 次都超過 100 ms 的 SLI 門檻 |
| recovered | 恢復 10 ms 且關閉錯誤 | 30 次回 200，新的延遲樣本恢復 |

`drill-output` 目錄裡收錄了每次請求的 JSON、四個階段的彙總結果、Prometheus 格式的 metrics 以及 JSONL traces。建議先打開 `summary.json`，挑一筆慢請求的 `trace_id`，再到 `traces.jsonl` 裡搜尋同一條 trace。如果本機剛好忙碌，baseline 階段的 p99 也可能跟著拉高；由於 `elapsed_ms` 從預定發送時間就開始計算，這正好能讓你看清壓測器自己排隊的成本。

## 從使用者承諾訂 SLI

本課「好事件」的定義是：`/quote` 回傳 200，而且客戶端從預定發送時間到收完回應不超過 100 ms。任何錯誤、逾時、排隊等待或過慢的成功回應，都會消耗錯誤額度。服務內部另外會記錄自己的 `learning_slo_good_total`；把它拿來跟客戶端結果比對，就能拆出網路傳輸、排隊與回應送出佔了多少時間。

假設 SLO 設定為 99%，在一個觀測期間內共收到 10,000 次請求：

```
允許壞事件 = 10,000 × (1 − 0.99) = 100
若壞事件為 40：SLI = 99.6%，剩餘 60 次額度，burn rate = 0.4
若壞事件為 200：SLI = 98%，剩餘 −100 次額度，burn rate = 2
```

這種算法讓每次請求的權重完全相同。如果產品承諾的是「每個月所有分鐘都要可用」，就應該改訂以分鐘為分母的 SLI，不過這樣一來尖峰與離峰時段的權重就會不同。千萬別把 client timeout 從分母剔除——對使用者來說，逾時往往就是最明確的失敗體驗。

`load.py` 採用 nearest-rank 計算百分位數，因此只有 30 筆樣本時，p99 等同於最大值。做效能判斷前必須先檢視樣本量與流量形狀，把請求數拉到數千次，並分開比較尖峰與離峰時段，才能看清真正的尾端分布。

## 指標告訴你範圍，trace 告訴你路徑

`/metrics` 裡的 counter 只使用固定的 route 與 status 標籤，刻意不把 user ID 或 trace ID 放進 label。如果每筆請求都產生一組新標籤，time series 數量會跟著流量一路膨脹。Trace ID 應該留在 trace 資料與單次請求紀錄裡，等到要追特定個案時再去查詢。

每條 trace 都由 `GET /quote` 父 span 與 `price.lookup` 子 span 組成。負載器會在請求裡帶入 W3C `traceparent`，服務接到後沿用同一組 trace ID、產生自己的 span ID，同時記下上游的 parent ID。當價格查詢被注入 180 ms 延遲時，子 span 會占據幾乎整條父 span；相反地，如果 trace 本身很短、客戶端卻等得很久，就該往負載器排隊、TCP 連線建立與回應傳送路徑追查。

`export_traces.py` 會把這些紀錄轉成 OTLP/HTTP JSON，送往 Collector 的 `/v1/traces`。服務的請求執行緒只負責把 trace 寫進本機檔案，匯出動作則拆到另一道指令執行，這樣才方便單獨量測觀測資料處理帶來的額外開銷。

```powershell
# 已安裝 OpenTelemetry Collector 時：
otelcol --config collector.yaml
# 另一個終端：
python export_traces.py --file drill-output/traces.jsonl
```

Collector 的 debug exporter 會印出收到的 span，記得核對父子 ID、時間區間、status 與 `service.name`。`test_service.py` 也會在測試裡啟動真實的 HTTP receiver，檢查匯出的格式與關聯性是否正確。

## 手動事故演練

在第一個終端機啟動服務：

```powershell
python service.py --port 8090 --traces traces.jsonl
```

在第二個終端機依序跑完基準、故障注入與恢復驗證：

```powershell
python load.py --count 200 --rps 30 --workers 8 --output baseline.json
Invoke-RestMethod http://127.0.0.1:8090/fault -Method Post -ContentType application/json -Body '{"delay_ms":180,"fail_every":0}'
python load.py --count 200 --rps 30 --workers 8 --output incident.json
Invoke-RestMethod http://127.0.0.1:8090/metrics
Invoke-RestMethod http://127.0.0.1:8090/fault -Method Post -ContentType application/json -Body '{"delay_ms":10,"fail_every":0}'
python load.py --count 200 --rps 30 --workers 8 --output recovery.json
```

接著把 `workers` 調降成 `2`，維持每秒 30 次請求與每次依賴 180 ms。依 Little's Law 估算，平均需要 `λW = 30 × 0.18 = 5.4` 個並行處理能力；只有兩個 worker 時，壓測器的等待佇列會不斷膨脹。正因為 `elapsed_ms` 從預定發送時間起算，這段排隊延遲會完整浮現出來，不會被「請求真正送出後才計時」的假象掩蓋。同時比對 offered rate、總執行時長與單筆 latency，才能準確辨認瓶頸位置。

## 值班時先做什麼？

收到高 burn rate 告警時，先確認目前較短的觀測窗口是否還在持續失敗。如果長窗口仍在燃燒、短窗口已經降回正常，代表情勢已經止血，這時應該進行追蹤與事後分析，不必再反覆發告警叫醒值班人員。`exercises.py` 會要你實作這套雙窗口判斷條件，並妥善處理完全沒有流量的邊界狀態。

一場完整的事故報告，必須交代受影響的請求範圍與時間區間、第一個可信的告警訊號、實際執行的回復動作、恢復後的新流量實測結果，以及下次能提早偵測的具體改動。你可以參考這個範例：

> 14:03 開始，價格查詢延遲升至 180 ms，報價端點雖然持續回傳 HTTP 200，但每一筆都超過 100 ms 門檻。團隊先關閉該次查詢的延遲設定，到了 14:07 打入的 200 次新請求全部回傳 200，尾端延遲也恢復正常。後續在監控裡補上「成功但過慢」的客戶端 SLI，並把依賴延遲注入納入常態發布演練。

以上只是教學用的示範案例；實際交付時，請換成你自己實驗跑出來的樣本量、時間點與數據。

## 四個工程交付

### A. 把 SLO 寫成可以執行的函式

完成 `exercises.py` 後執行 `python test_exercises.py`。說明你是如何處理無流量、503 錯誤、慢速 200 與逾時的判斷，並解釋為什麼短窗口恢復後就不再觸發 page。參考答案放在 `reference_exercises.py`。

### B. 從 trace 找到根因

交出一組包含 baseline、incident 與 recovery 的測試輸出檔，並挑出三條真實的 trace ID。利用父子 span 的時間比例解釋依賴耗時占比；接著把壓測器調成兩個 worker 刻意製造排隊，比較「服務內部處理變慢」與「服務外部排隊等待」在數據形狀上有什麼差異。

### C. 部署並演練回復

如果本機裝有 Docker，可以用隨附的 Dockerfile 實際包成映像檔執行：

```powershell
docker build -t learning-quote:lab .
docker run --rm --name learning-quote -p 127.0.0.1:8090:8090 learning-quote:lab
```

容器會以 UID 10001 的非 root 身分運行，健康檢查端點是 `/healthz`，trace 則會寫入容器內的 `/tmp/traces.jsonl`。可以用 `docker cp learning-quote:/tmp/traces.jsonl ./traces-container.jsonl` 把觀測資料複製出來。把容器停掉之後，用同一份映像檔重新啟動並打入相同負載，確認整套啟動與回復流程可以穩定重現。

在設計審查中，請回答這幾個關鍵問題：readiness probe 到底該檢查哪些依賴？萬一某個非關鍵依賴變慢，讓整個實例直接退出流量池，會不會反而把流量推給更少實例而造成雪崩？請把健康檢查訊號、業務 SLI 與回復條件之間的界線寫清楚。

### D. 決定能不能擴大發布

假設 baseline 跑了 1,000 次成功 995 次，canary 跑了 1,000 次成功 998 次，練習裡附的最小 gate 會讓這次發布通過。但如果把 canary 改成只跑了 2 次而且全數成功，gate 就應該要求繼續等待更多樣本。進一步地，請在決策裡加入業務切片（例如地區、請求大小、付費方案），避免全站平均值掩蓋了單一重要客群的指標退化。

Principal 延伸題：明確寫出誰有權限喊停發布、錯誤額度耗盡後還有哪些變更允許上線、跨團隊依賴故障時由誰動手回復，以及下週要用哪一項實驗驗證改善真的有效。審閱者應該只要拿著你的數字與操作步驟，就能獨立重現相同的發布判斷。

## 原始資料與延伸閱讀

- [Google SRE Workbook：Alerting on SLOs](https://sre.google/workbook/alerting-on-slos/)：說明 burn rate 的推導與多窗口告警設計。
- [OpenTelemetry：Traces](https://opentelemetry.io/docs/concepts/signals/traces/)：介紹 span、context propagation 與 trace 的基本結構。
- [OTLP 規格](https://opentelemetry.io/docs/specs/otlp/)：定義 HTTP JSON 編碼方式與 trace ID 格式。
- [OpenTelemetry Collector 設定](https://opentelemetry.io/docs/collector/configuration/)：說明 receiver、exporter 與 pipeline 的串接方式。
- [Google SRE Workbook：Canarying Releases](https://sre.google/workbook/canarying-releases/)：示範如何比較新舊版本指標並做出發布決策。

這套專題的測試程式會透過真實 HTTP 連線、實際服務行程、故障恢復後的新請求，以及 Collector 接收格式來驗證整條流程。`drill-output/` 屬於個人執行實驗時產生的資料，已經排除在 Git 追蹤之外。
