# 帳務遷移與重送實驗

這個專題會在本機啟動真正的 HTTP 服務，把轉帳紀錄、操作結果與 outbox 事件一起寫進 SQLite。測試會在交易提交後刻意讓回覆封包消失，接著重啟服務並重送同一筆請求，藉此檢驗系統的冪等性與一致性。

## 開始

執行環境需要 Python 3.10 以上版本，只使用標準函式庫即可。請在本資料夾執行：

```powershell
python test_project.py
```

`starter.py` 刻意保留了兩個錯誤：同一筆操作重送會再次扣款或入帳，且亂序到達的事件會覆蓋掉較新的帳戶狀態。修正這兩個問題後再重跑測試。測試會綁定 `127.0.0.1` 與自動分配的連接埠，資料庫則放在暫存資料夾內。

如果想直接驗證參考解法，可以執行：

```powershell
python test_project.py --reference
python server.py --implementation reference --db ledger.sqlite --port 0
```

第二道指令啟動後會印出服務 URL。你可以透過 `POST /transfer` 傳入 `operation_id`、`source`、`target`、`amount`（例如 `amount=75`、`source=a`、`target=b`），並用 `GET /state` 查看帳戶餘額、outbox 內容與操作次數。請求中加上 `drop_ack=true` 會在交易提交後直接關閉連線，用來重現「客戶端不知道剛才那筆請求到底成功了沒有」的情境。

## 你要完成的行為

1. 同一個 `operation_id` 且內容相同的重送請求，必須回傳第一次的處理結果，帳戶金額只變動一次。
2. 同一個 `operation_id` 但改動了金額或帳戶時，回傳 HTTP `409`，並維持原有資料不變。
3. 轉帳異動、操作結果與 outbox 事件必須在同一個交易內提交；即使餘額不足或服務行程重啟，全體帳戶的總金額依然守恆。
4. 投影層只接受較新的帳戶版本；帶有版本號的刪除標記也必須保留，避免晚到的舊事件讓已刪除的資料復活。
5. 無論遇到提交後回覆遺失、多個請求並行重送，還是行程重啟，系統都必須通過相同的業務判準。

## 深入練習

試著把 outbox 事件轉發給另一個 HTTP 服務，讓接收端依據 `operation_id` 去重，並在事件送出成功、但來源端尚未更新游標時直接中斷行程。接著把帳戶資料搬移到新的投影，運用 `rfc.md` 規劃出影子讀取、切流階段與回復門檻。最後保留一段實際失敗的輸出與修正後的結果，說明為什麼交易邊界要劃在該處。

## 判準

- 可執行：另一位工程師照著上述指令，就能重現失敗案例並完成修正。
- 系統推理：能清楚區分交易提交、回覆傳送、事件投遞與投影套用這幾個不同的時間點。
- 遷移規劃：能對照業務欄位與版本號，寫出可實際操作的停止與恢復步驟。
- 跨團隊交接：接手的人即使在作者不在場時，也能獨立完成服務重啟與資料回補。

延伸閱讀：AWS [Transactional outbox](https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/transactional-outbox.html)、[Strangler fig](https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/strangler-fig.html)。
