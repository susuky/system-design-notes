# 後訓練：偏好、反例與發布決策

你會實作 DPO（Direct Preference Optimization，直接偏好最佳化）的數值核心，真的更新一個有限候選答案的 policy，再用來源群組、品質切片與反例決定是否發布。完整流程只用 Python 標準函式庫，CPU 可執行，資料由專案在本機產生。

## 開始

```powershell
Copy-Item starter.py learner.py
python evaluate.py --module learner --seed 173 --report implementation.json
python study.py --module learner --seed 173 --steps 100 --output runs/study-a
python stress.py --module learner --seed 173 --report reward-hacking.json
python test_project.py
```

第一次 evaluate 會列出待完成的函式。依 `lesson.html` 推導並修改 `learner.py`。想觀察完整實驗時，把 `--module learner` 換成 `--module reference`。用新 seed 重跑會產生新的案例。

`implementation.json` 的 `passed` 表示數值與邏輯檢查結果；`results.json` 的 `release_ready` 與 `decision` 是模型發布結果。範例訓練能順利完成，長答案切片則會讓發布決策成為 `reject`。這個反例是本課的核心練習。

## 六個 learner 介面

| 函式 | 契約 |
|---|---|
| `log_softmax(logits)` | 非空、有限浮點數清單；回傳同長度 log probabilities。對 10,000 的 logits 仍保持有限結果。 |
| `sequence_logprob(logits, targets, response_mask)` | 三者長度相同；第 t 列已對齊要預測的 `targets[t]`。mask 1 計入答案 token，0 忽略 prompt 與 padding；忽略處可有 target -100。將答案 token 的 log probability **加總**。 |
| `dpo_loss_and_grad(chosen, rejected, ref_chosen, ref_rejected, beta)` | 五個有限數字，beta > 0。回傳 `loss`、`margin`、對 policy 的 chosen/rejected log probability 偏導 `chosen_grad`、`rejected_grad`。reference 固定。 |
| `split_groups(rows, seed)` | 每 row 有 group 及 slice；同 group 屬於同 slice，每 slice 至少五組。依 slice 內排序 group、同一 Random(seed) 依 slice 字典序 shuffle，前 floor(0.6G) 為 train、接到 floor(0.8G) 為 validation，其餘 test。回傳各 split 的排序 row indices，完整群組不能拆開。 |
| `paired_interval(baseline, candidate, groups, seed, samples=2000)` | 同 row 的兩個分數配對；每組先平均 candidate−baseline，再對排序的來源群組重抽。每次以 `rng.randrange(G)` 抽 G 次。重抽平均的 2.5%／97.5% 線性插值分位數，回傳 `mean_delta`、`low`、`high`、`groups`、`rows`、`bootstrap_samples`。至少兩群組、100 次重抽。 |
| `release_decision(report, policy)` | 回傳 `action`（deploy／hold／reject）與排序規則固定的 `reasons`，政策如下。 |

### DPO 公式

```text
m = beta * [(chosen - rejected) - (ref_chosen - ref_rejected)]
loss = softplus(-m)
d(loss)/d(chosen) = -beta * sigmoid(-m)
d(loss)/d(rejected) = +beta * sigmoid(-m)
```

計算 `softplus(x)` 可用 `max(x,0) + log1p(exp(-abs(x)))`。`sequence_logprob` 接收已位移對齊的 logits／targets；接真實 autoregressive LM 時，前一位置 logits 預測下一個 token，完成這個位移後再套 mask。

### 發布政策

依下列順序附加 reason。任何 reject 條件成立就回傳 `reject`；其他有 reason 則 `hold`；全部通過為 `deploy`。

1. `critical_failures > 0`：`critical-failure`，reject。
2. 按名稱排序檢查 required_slices：缺資料為 `missing-slice:名稱`；mean_delta < −max_slice_drop 為 `slice-regression:名稱`，reject；否則 low < −max_slice_drop 為 `uncertain-slice:名稱`。
3. overall.low <= 0：`uncertain-quality`。
4. overall.mean_delta < min_gain：`small-gain`。
5. p95_latency_ms > max_p95_latency_ms：`latency`。
6. cost_per_1k_requests > max_cost_per_1k_requests：`cost`。

本案預先設定平均收益至少 0.02、切片最多退步 0.05、p95 不超過 120 ms、每千次請求不超過 $0.25。資料的品質分數介於 0 與 1。這是課程產品的發布政策；修改政策要說清楚對應使用者成本。

## 真正執行的實驗

`model.py` 是兩個特徵的 log-linear policy。每題有兩個候選完成答案，權重乘特徵得到 logits，再計算機率。`pair_loss_and_gradient` 把 learner 的 DPO 偏導接回權重；`train` 用 full-batch gradient descent 更新權重，reference 始終固定。

資料共 90 個來源群組，包含 factual、reasoning、safety 三種切片；每個來源有 2–4 個版本。來源內 60／20／20 切分。`study.py` 以 validation 選 beta，決定後才讀 test；每次選擇及切分寫入 protocol。平均品質是「隨機選一個來源，再從該來源選一個版本」的預期值，因此每個來源等權重。

`length_reversal_rows` 額外產生 24 個陌生來源：正確答案現在需要較長解釋。它檢查模型是否把「短」學成「好」。這個切片加入發布政策；帶有 critical 標記的案例若正確答案機率低於 0.5，就算一個明確失敗。

`stress.py` 另做 reward hacking 實驗：越偏好代理分數，越容易選到流暢卻錯誤的答案。獨立品質標註與代理分數各自輸出，讓你看到轉折。

成本模型假設每個答案延遲為 `15 + 1.5 × 預期輸出 tokens` ms，輸出 tokens 每百萬 $4；每千次請求成本為 `平均 tokens × 4 / 1000`。這些值在結果中標為 `educational-assumption`。延伸到服務時，直接換成同一硬體、同一負載下的量測。

## 評審交付

交付 `learner.py`、`implementation.json`、`protocol.json`、`results.json`、`report.md` 與 `review.md`。評審換一組 seed，挑戰資料切分、梯度、切片或成本其中一項。你需要用新的結果修訂發布建議。

`example-results.json` 是 reference、seed 173、100 steps 的實際輸出。完整教學、手算與延伸閱讀在 `lesson.html`。
