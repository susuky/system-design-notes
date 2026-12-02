# Principal Engineer 課程與工程專題

## 學習成果

這條路徑把「能設計一個服務」往前推到問題定義、投資選擇、實驗、遷移、故障處理與跨團隊承接。課程有12個模組、8個三階段案例、89個數值或政策判斷，以及24份開放決策。政策題中15題接受多個有效選擇，書面說明各自成立的條件。

數值題使用題幹明確給定的流量、成本與容量。開放式成果依具體四級rubric自評，參考產出可展開對照。RFC、migration、reliability、performance、research與roadmap六個模組附上完整可評審文件：替代方案、失敗時序、指揮紀錄、效能報告、研究投資及季度路線圖。

| 模組 | 要交出的成果 |
|---|---|
| framing | 一頁可被推翻的問題定義與最小實驗 |
| economics | 每件成功成本、單區容量、敏感度與build／buy門檻 |
| rfc | 選項、契約、責任、異議、試點與退出方式 |
| migration | 交易邊界、事件重播、版本投影與切流／恢復 |
| reliability | 指揮、止血、報表積壓、錯誤預算與可演練改善 |
| performance | profile、Amdahl／roofline、正確性與端到端尾延遲 |
| ml-evaluation | 分組保留集、切片、配對評估與發布門檻 |
| research | 主張、消融、不確定性、固定計算預算與選模 |
| roadmap | 有依賴、停止條件和機會成本的投資組合 |
| influence | 讓第二團隊獨立接入、操作與教下一個人 |
| platform | 產品化接入、資料責任、例外與供應商退出 |
| principal-capstone | 十二週的跨團隊端到端作品與技術答辯 |

## 三個可執行專題

所有專題可從單一index.html離線下載ZIP；包含starter、reference、測試、操作說明與決策文件。Python 3.10以上即可執行，使用標準函式庫。

| 專題 | 實際行為 | 參考測試 |
|---|---|---:|
| ledger_migration | 真HTTP服務、SQLite交易、ACK遺失、程序重啟、並行重送、亂序刪除投影 | 8 |
| fault_simulation | 事件時鐘、期限、准入、故障停擺與恢復、優先序和公平性 | 6 |
| experiment_ablation | 合成文件的真實檢索、多租戶、政策生效日、刪除、拒答與語言映射 | 7 |

各專題目錄的命令：

```powershell
python test_project.py
python test_project.py --reference
```

第一個命令用starter重現要修正的錯誤；第二個驗證參考行為。HTTP專題的starter會在重送、ACK遺失後重啟、衝突操作、並行重送與亂序投影共5項測試失敗。排程starter失敗2項；它的公平性比較也讓人看見優先策略保護核心時，一般工作可能過期。RAG保留集的消融從raw的6/13、加權限7/13、加時效10/13，走到完整策略13/13。

## 教材來源與原創範圍

本輪查看learn_cs內freecodecamp的Senior Engineer課程來源與案例結構、李弘毅ML作業報告模板、Poteto教材入口。新增正文、情境數字、RFC與程式專題為本課原創。沿用鄰近教材中「完整問題→實作→比較→錯誤分析」的學習安排，沒有搬入影片逐字稿或整篇課程正文。

主要延伸閱讀：

- [GitLab Principal framework](https://handbook.gitlab.com/handbook/engineering/careers/matrix/principal/)
- [Google SRE incident response](https://sre.google/workbook/incident-response/)與[error budget policy](https://sre.google/workbook/error-budget-policy/)
- [AWS transactional outbox](https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/transactional-outbox.html)與[strangler fig](https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/strangler-fig.html)
- [NVIDIA CUDA Best Practices](https://docs.nvidia.com/cuda/cuda-c-best-practices-guide/index.html)與[PyTorch benchmark](https://docs.pytorch.org/docs/main/utils/benchmark.html)
- [OpenAI evaluation best practices](https://developers.openai.com/api/docs/guides/evaluation-best-practices)與[PyTorch reproducibility](https://github.com/pytorch/pytorch/blob/main/docs/source/notes/randomness.md)
- [NIST paired confidence intervals](https://www.itl.nist.gov/div898/handbook/prc/section3/prc312.htm)
- [CNCF platform maturity](https://tag-app-delivery.cncf.io/whitepapers/platform-eng-maturity-model/)與[FinOps unit economics](https://www.finops.org/framework/capabilities/unit-economics/)

## 修改與重建

正文及案例在source/principal-data.js；專題原始檔在practice/principal/。修改後執行：

```powershell
python tools/build_principal_assets.py
python build.py
python tests/test_principal_projects.py
node tests/test_principal_lab.js
node tests/test_principal_lab_browser.js
```

資產產生器將實際專題檔案放進data中的files與ZIP，並更新source/principal-reading.html供無JavaScript與列印使用。下載回歸會真正解壓教材內的ZIP，在隔離資料夾執行參考測試、確認starter仍能重現所教的錯誤，並檢查消融及公平性取捨。

## 評審修正

同儕複查後，事故案例明確拆成即時推薦60/s與可延後報表120/s；10分鐘形成72,000積壓，恢復以120/s排空。遷移恢復題區分立即前向修復與先補相容性的分階段切回。研究最後階段統一每run三GPU小時，並補入配對差的示範區間。路線圖允許停止工具、改做市場交付；RAG初評明確保留版名偏好，下一輪才做盲評。
