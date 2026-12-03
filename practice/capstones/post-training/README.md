# 後訓練：偏好、反例與發布決策

這個專題要實作 DPO（Direct Preference Optimization，直接偏好最佳化）的數值核心，實際更新一個候選答案有限的 policy，再根據來源群組、品質切片與反例決定模型能不能發布。整套流程只靠 Python 標準函式庫就能在 CPU 上跑完，訓練與評測資料也由專案在本機直接產生。

## 開始實作

```powershell
Copy-Item starter.py learner.py
python evaluate.py --module learner --seed 173 --report implementation.json
python study.py --module learner --seed 173 --steps 100 --output runs/study-a
python stress.py --module learner --seed 173 --report reward-hacking.json
python test_project.py
```

第一次執行 `evaluate.py` 時，系統會列出還沒完成的函式，請照著 `lesson.html` 的推導補進 `learner.py`。如果想先觀察完整實驗的運作，可以把指令裡的 `--module learner` 換成 `--module reference`；換一組新 seed 重跑，就會生成一批新的測試案例。

`implementation.json` 裡的 `passed` 欄位記錄數值與邏輯檢查是否通過；`results.json` 中的 `release_ready` 與 `decision` 則是最後的發布判定。範例訓練雖然能順利收斂，長答案切片卻會讓發布決策變成 `reject`——抓出並處理這個反例，就是本課最核心的練習。

## 六個 learner 介面

| 函式 | 契約 |
|---|---|
| `log_softmax(logits)` | 輸入非空且皆為有限值的浮點數清單，回傳等長的 log probabilities。就算 logits 高達 10,000，也要維持數值有限不溢位。 |
| `sequence_logprob(logits, targets, response_mask)` | 三者長度必須相同，且第 t 列已經對齊要預測的 `targets[t]`。mask 為 1 代表計入答案 token，0 則忽略 prompt 與 padding（被忽略的位置 target 可為 -100）。回傳所有答案 token 的 log probability **加總**。 |
| `dpo_loss_and_grad(chosen, rejected, ref_chosen, ref_rejected, beta)` | 傳入五個有限數字且 beta > 0，回傳 `loss`、`margin` 以及對 policy 的 chosen／rejected log probability 偏導 `chosen_grad`、`rejected_grad`。計算過程中 reference 固定不動。 |
| `split_groups(rows, seed)` | 每一列都有 group 與 slice，同一個 group 必屬同一個 slice，且每個 slice 至少五組。先在各 slice 內排序 group，再用同一個 Random(seed) 依 slice 字典序 shuffle，前 floor(0.6G) 組分進 train、接著到 floor(0.8G) 為 validation，其餘給 test。最後回傳各 split 排序後的 row indices，同一個群組絕不能拆開。 |
| `paired_interval(baseline, candidate, groups, seed, samples=2000)` | 同一列的兩個分數兩兩配對，每組先算 candidate−baseline 的平均差，再針對排序後的來源群組做重抽。每次以 `rng.randrange(G)` 抽出 G 次，計算重抽平均值的 2.5%／97.5% 線性插值分位數，回傳 `mean_delta`、`low`、`high`、`groups`、`rows` 與 `bootstrap_samples`。條件至少需要兩群組與 100 次重抽。 |
| `release_decision(report, policy)` | 依下方發布政策檢查報告，回傳 `action`（deploy／hold／reject）與排序規則固定的 `reasons`。 |

### DPO 公式

```text
m = beta * [(chosen - rejected) - (ref_chosen - ref_rejected)]
loss = softplus(-m)
d(loss)/d(chosen) = -beta * sigmoid(-m)
d(loss)/d(rejected) = +beta * sigmoid(-m)
```

計算 `softplus(x)` 時可用 `max(x, 0) + log1p(exp(-abs(x)))` 避免溢位。`sequence_logprob` 吃的是已經位移對齊過的 logits／targets；接到真實的 autoregressive LM 時，記得先把前一位置的 logits 對齊下一個 token，再套上答案 mask。

### 發布政策

檢查時依下列順序附加 reason。只要任何 reject 條件成立就直接回傳 `reject`；沒有 reject 但仍有其他 reason 就給 `hold`；全部通過才算 `deploy`。

1. `critical_failures > 0`：加上 `critical-failure`，判定 reject。
2. 依名稱排序檢查 `required_slices`：缺少資料記為 `missing-slice:名稱`；`mean_delta < −max_slice_drop` 記為 `slice-regression:名稱` 並判定 reject；否則只要 `low < −max_slice_drop` 就記為 `uncertain-slice:名稱`。
3. `overall.low <= 0`：記為 `uncertain-quality`。
4. `overall.mean_delta < min_gain`：記為 `small-gain`。
5. `p95_latency_ms > max_p95_latency_ms`：記為 `latency`。
6. `cost_per_1k_requests > max_cost_per_1k_requests`：記為 `cost`。

本案預設的門檻是平均收益至少 0.02、單一切片最多退步 0.05、p95 延遲不超過 120 ms、每千次請求成本壓在 $0.25 以內，而資料品質分數則介於 0 與 1 之間。這組數值是課程產品的發布基準；若想調整門檻，必須說清楚背後對應的使用者代價。

## 實際執行的實驗

`model.py` 實作了一個包含兩個特徵的 log-linear policy。每題提供兩個候選回答，將權重乘上特徵算出 logits 後再轉成機率。`pair_loss_and_gradient` 會把你寫的 DPO 偏導接回權重，`train` 則以 full-batch gradient descent 更新權重，整個過程 reference 都維持固定。

資料集共有 90 個來源群組，涵蓋 factual、reasoning、safety 三種切片，每個來源各有 2 到 4 個改寫版本，在來源層級做 60／20／20 切分。`study.py` 只看 validation 選出最佳 beta，拍板定案後才打開 test 計算分數，每次選擇與切分細節都會記進 protocol。平均品質定義為「先隨機挑一個來源，再從該來源挑一個版本」的期望值，因此每個來源擁有相同權重。

`length_reversal_rows` 會另外生成 24 個陌生來源，刻意讓正確答案需要比較長的解釋，用來檢查模型是不是偷偷把「簡短」當成了「正確」。這個切片也納入發布政策裡；只要帶有 critical 標記的案例正確答案機率低於 0.5，就算一次明確的失敗。

`stress.py` 則用來重現 reward hacking：當模型越追逐代理分數，就越容易挑到流暢卻胡說八道的回答。程式會把獨立品質標註與代理分數拆開輸出，讓你一眼看清轉折點出現在哪裡。

成本模型先假設每個回答的延遲為 `15 + 1.5 × 預期輸出 tokens` ms，輸出價格為每百萬 tokens $4，換算下來每千次請求成本是 `平均 tokens × 4 / 1000`。這些數值在輸出結果中會標成 `educational-assumption`；實際部署到線上服務時，請換成同一套硬體與同一負載下的實測數據。

## 評審交付

最後請交付 `learner.py`、`implementation.json`、`protocol.json`、`results.json`、`report.md` 與 `review.md`。評審會另外挑一組 seed，針對資料切分、梯度計算、品質切片或成本假設提出挑戰，你需要用重跑後的新結果來修訂發布建議。

`example-results.json` 是 reference 在 seed 173、跑 100 steps 的實際輸出；完整的公式推導、手算範例與延伸閱讀都在 `lesson.html`。
