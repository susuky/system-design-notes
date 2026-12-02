# 面試與工程交付

從教材「工程實戰 → 面試與工程交付」閱讀完整教學並開始計時練習。

Raft KV、服務營運、模型訓練可當六週計畫主線。每週三次、每次約 45 分鐘；在 project-brief.md 定義目標，以 weekly-review.md 回顧結果。面試題、追問與推導在 interview-prompts.json。

完成階段自查後，教材可下載離線評審頁；評審填寫後下載 JSON，作者匯入同一階段。改版後重新交付評審。

## 六週交付

### 第 1 週：問題與基準

選一個可執行專題，重現問題；交付一頁需求、資料流、實際輸出與成功條件。

- [ ] 說明使用者與必須保留的行為
- [ ] 另一人能用相同命令重現問題
- [ ] 列出規模、成本與最可能推翻方案的假設

### 第 2 週：實作與 code review

交付可跑的修正、會攔住原問題的測試，以及一段說明設計取捨的 PR 描述。

- [ ] 原錯誤能讓測試失敗，修正後通過
- [ ] 包含空輸入、錯誤路徑與核心邊界
- [ ] 根據一次具體評審意見修訂程式

### 第 3 週：故障與恢復

注入一種程序、網路、佇列或資料故障，提供時間線、使用者影響和恢復命令。

- [ ] 驗證故障前後的不變量
- [ ] 以使用者可見結果判斷恢復
- [ ] 回復流程包含積壓與重試造成的第二波負載

### 第 4 週：效能與消融

以相同工作負載比較兩個方案，附量測環境、輸出、圖表或表格及成本分析。

- [ ] 說明資料切分、工作負載與重跑方式
- [ ] 同時比較正確性、延遲、資源與成本
- [ ] 指出結論成立的範圍，以及何種結果會改變決定

### 第 5 週：採用與評審

讓另一位工程師按照 README 操作；將卡住的步驟與評審意見轉成修正。

- [ ] 評審取得可執行專案與驗收條件
- [ ] 回饋能指到具體作品位置和行為
- [ ] 附修訂後成果與仍需下一次驗證的項目

### 第 6 週：交接與技術深談

完成操作手冊、五分鐘展示與英文技術說明；提出下一季投資、採用與停止條件。

- [ ] 另一位工程師能依手冊完成部署／操作／恢復
- [ ] 能回應三個限制改變的追問
- [ ] 季度計畫包含成本、負責人、試點和退出條件

## 原始參考

- [Google code review](https://google.github.io/eng-practices/review/reviewer/looking-for.html)
- [Google SRE incident response](https://sre.google/workbook/incident-response/)
- [OpenAI interview guide](https://openai.com/interview-guide/)
- [Amazon interview preparation](https://amazon.jobs/content/en-gb/how-we-hire/interview-prep/software-development-topics)
