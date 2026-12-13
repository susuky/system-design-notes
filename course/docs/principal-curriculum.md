# Principal Engineer 課程與工程專題

## 學習成果

這條學習路徑把能力範圍從「能設計好單一服務」，一路推進到問題定義、投資決策、實驗驗證、系統遷移、事故處置與跨團隊承接。整套課程包含 12 個模組、8 個三階段實戰案例、89 道數值或政策判斷題，以及 24 份開放式決策練習；其中有 15 道政策題允許多個有效解法，重點是要你用文字講清楚每個選擇成立的前提條件。

所有數值題都會使用題幹明確給定的流量、成本與容量條件，不會靠猜數字過關。開放式產出則依照具體的四級評分規準（rubric）進行自我評估，頁面上也能展開參考範例來對照。另外，在 RFC、migration、reliability、performance、research 與 roadmap 這六個模組裡，都附上了完整的可審閱文件，內容涵蓋替代方案比較、失敗時序、事故指揮紀錄、效能報告、研究投資評估以及季度路線圖。

| 模組 | 要交出的成果 |
|---|---|
| framing | 一頁可受推翻的問題定義與最小實驗 |
| economics | 每件成功成本、單區容量、敏感度與 build／buy 門檻 |
| rfc | 選項、契約、責任、異議、試點與退出方式 |
| migration | 交易邊界、事件重播、版本投影與切流／恢復 |
| reliability | 指揮、止血、報表積壓、錯誤預算與可演練改善 |
| performance | profile、Amdahl／roofline、正確性與端到端尾延遲 |
| ml-evaluation | 分組保留集、切片、配對評估與發布門檻 |
| research | 主張、消融、不確定性、固定計算預算與選模 |
| roadmap | 有依賴、停止條件與機會成本的投資組合 |
| influence | 讓第二個團隊能獨立接入、操作並教導下一個人 |
| platform | 產品化接入、資料責任、例外管理與供應商退出機制 |
| principal-capstone | 十二週的跨團隊端到端作品與技術答辯 |

## 三個可執行專題

所有專題都能從單一 `index.html` 離線下載 ZIP 檔，裡面備妥了 starter、reference、測試程式、操作說明與決策文件。環境只要有 Python 3.10 以上即可執行，全程只用到標準函式庫。

| 專題 | 實際行為 | 參考測試 |
|---|---|---:|
| ledger_migration | 真實 HTTP 服務、SQLite 交易、ACK 遺失、程序重啟、並行重送、亂序刪除投影 | 8 |
| fault_simulation | 事件時鐘、期限、准入、故障停擺與恢復、優先序與公平性 | 6 |
| experiment_ablation | 合成文件的真實檢索、多租戶、政策生效日、刪除、拒答與語言映射 | 7 |

在各專題目錄下執行以下指令：

```powershell
python test_project.py
python test_project.py --reference
```

第一個指令會用 `starter` 程式碼跑一遍，重現我們故意埋進去的錯誤；第二個指令則是驗證 `reference` 參考實作的正確行為。以 HTTP 遷移專題為例，`starter` 會在重複送出、ACK 遺失後重啟、衝突操作、並行重送與亂序刪除投影這 5 項測試失敗。排程模擬專題的 `starter` 則會失敗 2 項，而且從它的公平性比較數據裡，你能清楚看見當優先策略全力保護核心任務時，一般工作是如何被餓死而過期的。至於 RAG 實驗專題，保留集的消融結果會從原始版本的 6/13，加上權限過濾變成 7/13、加上政策生效日變成 10/13，最後套用完整策略才達到 13/13。

## 教材來源與原創範圍

本輪規劃時，參考了 `learn_cs` 內 freeCodeCamp 的 Senior Engineer 課程架構與案例設計、李弘毅老師的 ML 作業報告模板，以及 Poteto 教材入口。至於課程正文、情境數字、RFC 範例與三個程式專題，皆為本課原創編寫；我們沿用了鄰近教材「完整問題 → 實作 → 比較 → 錯誤分析」的編排節奏，並未直接搬入外部影片逐字稿或整篇既有課文。

主要延伸閱讀：

- [GitLab Principal framework](https://handbook.gitlab.com/handbook/engineering/careers/matrix/principal/)
- [Google SRE incident response](https://sre.google/workbook/incident-response/) 與 [error budget policy](https://sre.google/workbook/error-budget-policy/)
- [AWS transactional outbox](https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/transactional-outbox.html) 與 [strangler fig](https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/strangler-fig.html)
- [NVIDIA CUDA Best Practices](https://docs.nvidia.com/cuda/cuda-c-best-practices-guide/index.html) 與 [PyTorch benchmark](https://docs.pytorch.org/docs/main/utils/benchmark.html)
- [OpenAI evaluation best practices](https://developers.openai.com/api/docs/guides/evaluation-best-practices) 與 [PyTorch reproducibility](https://github.com/pytorch/pytorch/blob/main/docs/source/notes/randomness.md)
- [NIST paired confidence intervals](https://www.itl.nist.gov/div898/handbook/prc/section3/prc312.htm)
- [CNCF platform maturity](https://tag-app-delivery.cncf.io/whitepapers/platform-eng-maturity-model/) 與 [FinOps unit economics](https://www.finops.org/framework/capabilities/unit-economics/)

## 修改與重建

課文與案例資料存放在 `source/principal-data.js`，專題原始碼則放在 `practice/principal/` 目錄下。改完檔案後，依序執行下列指令重建並驗證：

```powershell
python tools/build_principal_assets.py
python build.py
python tests/test_principal_projects.py
node tests/test_principal_lab.js
node tests/test_principal_browser.js
```

資產產生器會把真實的專題檔案打包進 `data` 裡的 files 與 ZIP 檔，並同步更新 `source/principal-reading.html`，方便在無 JavaScript 環境閱讀或列印使用。下載回歸測試則會真的把教材裡的 ZIP 檔解壓縮到隔離資料夾，執行參考實作測試、確認 `starter` 仍能重現教材想示範的錯誤，同時檢查消融實驗與公平性取捨的數值是否正確。

## 審閱修正

經過同儕覆核後，我們調整了幾個案例細節：事故案例明確拆成「即時推薦 60/s」與「可延後報表 120/s」兩股流量，累積 10 分鐘會形成 72,000 筆積壓，系統恢復後則以 120/s 的速率逐步排空。遷移恢復題區分了「立即向前修復（roll-forward）」與「先補相容性再分階段切回（route-back）」兩種策略。研究模組的最後階段統一設定為每次 run 耗費 3 GPU 小時，並補上配對差的示範信賴區間。路線圖案例則允許直接停掉內部工具開發、改做市場交付；RAG 初步評估則明確保留了對版面名稱的偏好，待下一輪再導入盲評。
