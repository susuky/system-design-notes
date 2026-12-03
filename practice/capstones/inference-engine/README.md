# 從 KV 分頁寫出連續批次推論引擎

實作三個核心介面，讓長度不同、隨時抵達或中途取消的請求共用同一塊固定大小的 KV 記憶體，同時確保每個請求都算出正確結果。模型權重會直接由 seed 產生，跑起來不需要另外下載模型。

## 開始實作

需要 Python 3.10+ 與 PyTorch 2.0+。在這個資料夾執行：

```powershell
Copy-Item starter.py learner.py
python evaluate.py --module learner --seed 17 --report result.json
```

`starter.py` 保留了三個待完成的介面，`reference.py` 則是完整解法。建議先打開 `lesson.html`，照著 cache → ragged attention → scheduler 的順序逐步實作；每補完一個介面，就能用 `checks.py` 裡對應的函式快速定位錯誤。

```powershell
python evaluate.py --module reference --seed 71 --report reference-result.json
python test_project.py
python benchmark.py --module learner --requests 12 --repeats 5 --output latency.json
```

## 檔案與驗收

| 檔案 | 用途 |
|---|---|
| `model.py` | 可完整追蹤的一層 causal attention，用來當完整重算的基準（oracle） |
| `engine.py` | 實際執行 token step、處理動態抵達、取消、EOS、保留額度與計時 |
| `starter.py` | 你要實作的分頁記憶體、ragged decode 與准入策略介面 |
| `checks.py` | 驗證頁面隔離、數值對齊、請求生命週期與超額處理的獨立測試案例 |
| `benchmark.py` | 負責 warmup、重複量測、逐 token 對齊與產出延遲報告 |

五組驗收測試會檢查分頁跨界寫入、釋放後重用、請求間的資料隔離、不同長度的 padding mask、完整模型的 logits 對齊，以及連續抵達、取消與 EOS 等生命週期。測試也會切換多組 seed 來改變權重與生成序列，避免程式只針對特定固定答案過擬合。

## 實驗：把長請求的等待壓下來

請建立兩份工作負載：一份讓長 prompt 占比 10%，另一份拉高到 60%。在固定總請求數與生成長度分布的前提下，比較原本的保留額度策略與你提出的新策略。實驗數據需保留 TTFT、TPOT、tokens/s、完成率與 peak blocks，並利用 `trace` 畫出各請求進出 batch 的時間軸，找出拖慢延遲的主因。

提交 `learner.py`、兩組未用過 seed 的測試結果、`latency.json` 與一頁分析報告。報告裡要指出你的策略在哪種負載分布會吃虧，並附上一個能推翻原假說的工作負載。

主要閱讀：[PagedAttention](https://arxiv.org/abs/2309.06180)、[vLLM 原始碼](https://github.com/vllm-project/vllm)。

### 排程必須推進請求

當引擎目前沒有 active request，且 waiting 佇列裡已有空間容納的請求時，`choose_admissions` 必須至少選入一筆。如果回傳空清單或只包含未知的 ID，runner 會直接判定失敗。還沒抵達的請求會等到對應的 arrival tick 才進入排程；`max_new=0` 的請求則會立即完成並釋放原本保留的容量。
