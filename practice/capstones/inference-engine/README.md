# 從 KV 分頁寫出連續批次推論引擎

完成三個介面，讓長短不同、隨時抵達或取消的請求，共用固定 KV 記憶體並產生正確結果。模型權重由 seed 產生，執行不需要下載模型。

## 開始實作

需要 Python 3.10+、PyTorch 2.0+。在這個資料夾執行：

```powershell
Copy-Item starter.py learner.py
python evaluate.py --module learner --seed 17 --report result.json
```

`starter.py` 保留三個待完成介面；`reference.py` 是完整解法。先開啟 `lesson.html`，按 cache → ragged attention → scheduler 的順序完成。每次補一個介面，可用 `checks.py` 中對應函式定位錯誤。

```powershell
python evaluate.py --module reference --seed 71 --report reference-result.json
python test_project.py
python benchmark.py --module learner --requests 12 --repeats 5 --output latency.json
```

## 檔案與驗收

| 檔案 | 用途 |
|---|---|
| `model.py` | 可完整追蹤的一層 causal attention，提供完整重算 oracle |
| `engine.py` | 實際 token step、動態抵達、取消、EOS、保留額度及計時 |
| `starter.py` | 你實作的分頁、ragged decode、准入策略介面 |
| `checks.py` | 頁面隔離、數值對齊、生命週期、超額處理等獨立案例 |
| `benchmark.py` | warmup、多次執行、逐token對齊與延遲報告 |

五組驗收會檢查頁面跨界、釋放後重用、請求間隔離、不同長度 padding mask、完整模型 logits、連續抵達、取消與 EOS。另以多個 seeds 改變權重與生成序列，避免對固定答案過擬合。

## 實驗：把長請求的等待壓下來

建立兩份工作負載：一份長 prompt 占比 10%，另一份占比 60%。固定總請求數與生成長度分布，比較保留額度策略和你提出的新策略。保留 TTFT、TPOT、tokens/s、完成率及 peak blocks。用 `trace` 畫出各請求進出 batch 的時刻，找出延遲最長的原因。

提交 `learner.py`、兩個未用過 seed 的結果、latency.json 與一頁分析。指出你採用的策略在哪種分布會輸，並給一個能推翻原假說的負載。

主要閱讀：[PagedAttention](https://arxiv.org/abs/2309.06180)、[vLLM 原始碼](https://github.com/vllm-project/vllm)。

### 排程必須推進請求

引擎沒有 active request，且 waiting 裡已有可容納的請求時，`choose_admissions` 必須選入至少一筆。回傳空清單或只有未知 ID，runner 會產生明確的失敗結果。尚未到達的請求會等到 arrival tick；`max_new=0` 的請求立即完成並釋放保留容量。
