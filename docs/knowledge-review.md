# AI 系統教材知識審查

2026-12-02

## 已修正與補齊

第 17–24 章保留原來的 24 個閱讀單元，補入 15 段工程算例、實驗契約與專題驗收。每個算例都給出條件、計算與應觀察的系統結果。

| 章節 | 本輪補強 | 學習者應能完成 |
|---|---|---|
| 17 ML 生命週期 | event_time 與 available_at；七天延遲標籤 cohort | 重播晚到、重複、修正事件，使線上與離線特徵一致 |
| 18 分散式訓練 | FSDP2 峰值狀態、ring all-reduce 下界、pipeline bubble、checkpoint 代價 | 算出網路與記憶體預算，注入 rank 失效後恢復同一資料進度 |
| 19 LLM serving | 1 GiB KV 搬移成本、分離 prefill/decode 的比較、併發量與 KV | 用同一 workload 比較兩種部署，檢查取消後 KV 釋放 |
| 20 RAG | 撤權發生在檢索與取原文之間的競態；ANN 與 evidence recall；完整 prompt 預算 | 在索引落後與 alias 回切時驗證權限，量 recall/latency 曲線 |
| 21 Agent | 退款操作 ID 契約、四種失敗注入、路由期望成本 | 重送同一操作只產生一次外部效果，處理提交前後的取消 |
| 22 LLMOps | 1000 題配對差異表、judge 校準、自架與 API 的損益兩平 | 檢查退步切片、保留題目配對抽樣，以成功任務比較成本 |
| 23 推薦與多模態 | fan-out 尾延遲、6000 頁 OCR 積壓的消化時間 | 衡量部分結果品質，以及 worker 增加後的 queue drain |
| 24 百萬 DAU 專題 | 三輪原型與量測交付；30% 故障與整個 AZ 失效的容量算例 | 交付可重跑測試、品質切片、成本表與設計取捨 |

原本的「FSDP / ZeRO」表格改成「FSDP / ZeRO-3」，與同時切分權重、梯度及 optimizer state 的敘述一致。搜尋扇出段落改成由最慢 shard 決定端到端延遲，並提供獨立模型下 0.99¹⁰⁰ = 36.6% 的準時率例子。

## 驗算

- 8 ranks、14 GB 梯度、50 GB/s：理想 ring 每 rank 傳 24.5 GB，下界 0.49 秒。
- 4 stages、16 microbatches：簡單填滿／排空排程利用率 16/19 = 84.2%。
- 8192 tokens × 128 KiB：1 GiB KV；25 GiB/s 傳輸至少 40 ms。
- 80 requests/s、5 秒在途、32 序列/replica：至少 13 個 replicas。
- 8000-token 預算扣固定內容與輸出後剩 4800；每塊 800 + 40 metadata tokens，可放 5 塊。
- 小模型路由示例：每任務期望模型成本 $0.0096。
- 自架 $240/日、API $0.016/任務，成功率 90% / 95%：15,834 次嘗試/日開始達到成本交點。
- OCR 6000 頁積壓，120−116 = 4 頁/s 淨消化，需 1500 秒；160−116 = 44 頁/s，約 136 秒。
- 42 replicas 減少 30% 後剩 29。故障後仍要 42 個，部署量需 60；三 AZ 均勻分配且容許一區消失時需 63。

計算檢查以 Python 驗證。整數容量的 42/0.7 邊界改用精確分數驗算，避免二進位浮點數使 ceil 多算一台。

## 來源核對

本輪對原 AI 章節與 DSA AI 章的 18 個不重複外部 URL 發出 HTTP 請求，皆回傳 200。OWASP 2026 的兩個頁面確實存在，維持正確原連結。新增來源也以原作者或官方文件核對。

- [Feast：Point-in-time joins](https://docs.feast.dev/getting-started/concepts/point-in-time-joins)
- [PyTorch FSDP2：通訊與分片](https://docs.pytorch.org/docs/stable/distributed.fsdp.fully_shard.html)
- [PyTorch：Pipeline parallelism](https://docs.pytorch.org/tutorials/intermediate/pipelining_tutorial.html)
- [vLLM：Disaggregated prefilling](https://docs.vllm.ai/en/stable/features/disagg_prefill/)
- [vLLM：Parallelism and scaling](https://docs.vllm.ai/en/latest/serving/parallelism_scaling/)
- [vLLM：Benchmark CLI](https://docs.vllm.ai/en/latest/benchmarking/cli/)
- [Microsoft：文件層級存取控制](https://learn.microsoft.com/azure/search/search-document-level-access-overview)
- [AWS Builders' Library：Idempotent APIs](https://aws.amazon.com/builders-library/making-retries-safe-with-idempotent-APIs/)
- [SciPy：Paired bootstrap](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.bootstrap.html)
- [Google：推薦系統架構](https://developers.google.com/machine-learning/recommendation/overview/types)
- [OWASP LLM01:2026 Prompt Injection](https://genai.owasp.org/llm2026/llm012026-prompt-injection/)
- [OWASP LLM03:2026 Excessive Agency](https://genai.owasp.org/llm2026/llm032026-excessive-agency/)

## 付費價值的產品驗收

[Educative 系統設計課程](https://www.educative.io/system-design-courses)提供能力評量、個人路徑、情境面試與即時回饋。[Boot.dev 練習](https://www.boot.dev/practice)提供寫程式、修 bug、面試、間隔複習與錯誤解釋。由這些功能比較推得，本教材應以「能做出通過驗收的設計」作為產品重心。

實際驗收時，讓第一次使用的人完成：診斷 → 回到弱點單元 → 調參實驗 → 提交情境設計 → 看懂失敗約束 → 修正通過 → 匯出設計報告 → 隔日複習。通過一次、使用提示通過、隔日無提示通過，應呈現不同的能力證據。

後續內容維護直接依專題結果補題：若使用者在相同故障上持續失分，就補該故障的第二個工作負載與反例；每次新增模型或部署方案，沿用同一 workload、品質集與成本分母比較。

## 題庫獨立複核

兩套題庫共 98 題，覆蓋 49 章、每章至少 2 題。45 題數值題已用獨立算式驗算；53 題選擇題已檢查正解與回饋。所有 lesson 錨點都存在於所屬章節，題目 ID 不重複，每個選項都有解釋。

審查要求把只憑字面就能排除的選項換成實際工程錯法，並在介面洗牌選項。負數滑窗的反例改為 [1, -1, 3]、target=3，能直接重現正數滑窗漏掉長度 1 最佳解。

## 獨立探索與儲存回歸

使用獨立的 Chrome Playwright context，從首次使用的空進度開始操作。桌面寬度 1280，手機寬度 320 與 390；實際查看截圖，練習和工程工作區沒有頁面水平溢位，測試期間沒有 pageerror。

探索中重現兩個會影響學習紀錄的問題：

1. 瀏覽器拒絕保存時，整包匯出原本只讀 localStorage，漏掉頁內最新的工程草稿。匯出現改從工作室與讀者的即時狀態取資料；未寫入磁碟的草稿、筆記、書籤都能包含在進度檔。
2. 匯入若只有工作室寫入失敗，原本會留下「新訓練進度＋舊草稿」並重新載入，失敗訊息隨之消失。匯入現會還原本次已改寫的資料，保留原頁面、原進度及匯入預覽，讓使用者取消或重新嘗試。所有資料成功寫入才重新載入。

這兩個問題已納入 `tests/test_training_storage_browser.js`。兩套教材各跑 4 組瀏覽器回歸，全部通過：

- 全部寫入遭拒時，從頁內匯出最新工程草稿、筆記與書籤。
- 工作室寫入失敗時，保留所有舊資料；取消和恢復寫入後重試。
- 工作室刪除失敗時，保留所有舊資料；重試成功後移除舊草稿。
- 工作室讀取失敗時，保留所有舊資料；取消和恢復讀取後重試。

測試直接載入本次建置的 index.html，每個案例使用新的瀏覽器儲存空間。

系統設計的完整操作還包括：能力診斷作答錯誤、回到教材、展開筆記、加入書籤、重新載入、回到原練習、填下一題草稿與打開提示、暫停後重新進入。作答、筆記、書籤、草稿和提示狀態均有保留；重複送出同一題沒有重複計分。

設計工作室的三個階段通過後，修改配置會立刻清除當前設計的驗收標記；重新載入後維持新配置與「待驗收」。參考設計後當天重置並重新填入相同配置，仍記錄為參考後完成，不增加獨立通過數。

畫面證據位於 docs/review/independent-desktop.png、independent-mobile-question-320.png、independent-mobile-studio-320.png 與 independent-mobile-studio-390.png。
