# 故障、排隊與准入控制

這個專題要你修正一個會在流量尖峰時丟掉核心任務的排程器。事件引擎採用整數時間步，所有輸入與執行結果都能完整重播；系統容量、故障區間與期限都是題目明確給定的條件。

執行環境需要 Python 3.10 以上版本。請在解壓後的 `fault_simulation` 資料夾執行以下指令：

```powershell
python test_project.py
python simulate.py --implementation starter --scenario outage
python simulate.py --implementation reference --scenario outage
python test_project.py --reference
python compare.py
```

## 修改位置

請修正 `starter.py` 的 `admit` 與 `schedule` 兩個函式。每個任務都帶有 `id`、`arrival`、`deadline` 與 `priority`；其中 `priority=0` 代表核心任務，`1` 代表一般任務。期限包含當下的時間步，例如 `deadline=3` 的任務在 `t=3` 時仍可完成。

- 佇列最多容納 `queue_limit` 件任務；核心任務到達時，可以替換掉佇列裡優先度較低的等待中任務。
- 同優先等級的任務，依照期限較近者優先，期限相同時再依到達順序處理。
- 重複的 `task_id` 代表同一個邏輯工作，最後結果只能出現一次。
- 故障期間系統容量降為 `0`；故障恢復後依然受到每步 `capacity` 上限的限制，禁止把累積的任務一次全部消化完。

`engine.py` 負責管理事件時鐘、故障區間、期限判斷、去重與統計指標，你在修改排程策略時必須維持這些語義不變。`compare.py` 會同時列出 FIFO 與優先權策略在三種負載情境下的核心成功率、一般成功率、拒絕數、過期數以及 p95 延遲。

## 決策練習

1. 執行 `outage` 情境，解釋核心任務為什麼會在 FIFO 策略下失敗，而優先權策略又犧牲了誰。
2. 執行 `fairness` 情境，觀察核心任務持續湧入時，一般任務會發生什麼事。請設計一套保留容量或 aging 策略，並分別定義兩類任務的 SLO。
3. 調整 `capacity`、`queue_limit` 與故障持續長度，找出「就算再加大佇列也救不回期限」的負載條件。請先用服務率與期限推導出理論邊界，再對照實際重播結果。
4. 整理一份 `incident.md`，寫清楚事故前 5 分鐘的降載選擇、恢復後的積壓消化速率、對外狀態更新，以及一項可以實際演練的改善措施。

輸出中的時間單位是模擬時間步。如果想接上真實的 HTTP 重試與行程故障實驗，可以接著進行相鄰的 `ledger_migration` 專題。
