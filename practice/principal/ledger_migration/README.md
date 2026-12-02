# 帳務遷移與重送實驗

這個專題會啟動真正的本機 HTTP 服務，將轉帳、操作結果與 outbox 寫進 SQLite。測試會讓交易提交後的回覆消失，再重啟服務並重送相同請求。

## 開始

需要 Python 3.10 以上，使用標準函式庫即可。在本資料夾執行：

```powershell
python test_project.py
```

starter.py 刻意保留兩個錯誤：同一操作重送會再次改變餘額，亂序事件會覆蓋較新的狀態。修正它，再跑測試。測試使用 127.0.0.1 和自動分配連接埠，資料庫放在臨時資料夾。

參考解可直接驗證：

```powershell
python test_project.py --reference
python server.py --implementation reference --db ledger.sqlite --port 0
```

第二個命令會印出服務 URL。使用 POST /transfer 傳送 operation_id、source、target、amount；GET /state 查看餘額、outbox 與操作數。例如 amount=75、source=a、target=b。加上 drop_ack=true 會在提交後關閉連線，用來重現「客戶不知道是否成功」。

## 你要完成的行為

1. 同一 operation_id、相同內容的重送，回傳第一次結果，金額只改一次。
2. 同一 operation_id 改變金額或帳戶，回傳 409 並維持資料。
3. 轉帳、操作結果、outbox 在同一交易提交；餘額不足或程序重啟後仍保持總金額。
4. 投影只接受較新的帳戶版本。帶版本的刪除必須保留，讓晚到的舊事件無法復活資料。
5. 提交後回覆遺失、多個並行重送與程序重啟，都通過相同業務判準。

## 深入練習

把 outbox 傳給另一個 HTTP 服務，接收端按 operation_id 去重；在送出成功但來源未更新游標時中斷程序。再將帳戶搬移到新投影，使用 rfc.md 寫出影子讀取、切流與回復門檻。保留一段實際失敗輸出與修正後的結果，說明交易邊界為何放在該處。

## 判準

- 可執行：另一人能用上述命令重現並修正失敗。
- 系統推理：清楚解釋提交、回覆、事件投遞與投影的不同時點。
- 遷移：對照業務欄位與版本，寫出可操作的停止與恢復步驟。
- 跨團隊：接收者能在作者不在場時完成重啟與回補。

延伸閱讀：AWS [Transactional outbox](https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/transactional-outbox.html)、[Strangler fig](https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/strangler-fig.html)。
