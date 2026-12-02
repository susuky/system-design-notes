# 故障、排隊與准入控制

你要修正一個會在尖峰丟掉核心任務的排程器。事件引擎使用整數時間步，所有輸入與結果都可重播；容量、故障和期限是明確的題目條件。

需要 Python 3.10 以上。在解壓後的 fault_simulation 資料夾執行：

```powershell
python test_project.py
python simulate.py --implementation starter --scenario outage
python simulate.py --implementation reference --scenario outage
python test_project.py --reference
python compare.py
```

## 修改位置

修正 starter.py 的 admit 與 schedule。每個任務都有 id、arrival、deadline、priority；priority=0 是核心，1 是一般。期限包含當下時間步，deadline=3 的任務可在 t=3 完成。

- 佇列最多 queue_limit 件，核心任務到達時可替換較低優先的等待任務。
- 同優先等級先處理期限較近的任務，再依到達順序。
- 重複 task_id 只代表同一個邏輯工作，結果只出現一次。
- 故障期間容量為0；恢復時受每步capacity限制，禁止把整個積壓同時完成。

engine.py負責事件時鐘、故障、期限、去重和指標。你改策略時，保持這些語義一致。compare.py同時列出FIFO與優先策略在三個負載上的核心成功、一般成功、拒絕、過期和p95。

## 決策練習

1. 執行outage，解釋核心任務為何在FIFO失敗，priority策略犧牲了誰。
2. 執行fairness，觀察核心持續到達時一般任務的結果。設計一個保留容量或age策略，再定義兩類任務各自的SLO。
3. 改capacity、queue_limit與故障長度，找出「再加佇列也救不了期限」的負載。用服務率和期限推導，再對照實際重播。
4. 產出incident.md：事故前5分鐘的降載選擇、恢復後積壓速率、對外更新及一個可演練改善。

輸出中的時間是模擬時間步。要接真實HTTP重試與程序故障，可使用相鄰的ledger_migration專題。
