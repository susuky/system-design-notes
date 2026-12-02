# 系統設計

[工程實戰與再審驗收 · 2026-12-02](docs/engineering-upgrade-2026-12-02.md) · [完整升級與驗收 · 2026-12-02](docs/principal-upgrade-2026-12-02.md) · [先前升級紀錄 · 2026-12-02](docs/product-upgrade-2026-12-02.md)

[線上閱讀](https://susuky.github.io/system-design-notes/) · [學習路徑](index.html#learning-path) · [設計工作室](index.html#engineering-workshop) · [工程實戰](index.html#engineering-path) · [單檔 HTML](index.html) · [原始碼 ZIP](system-design-notes-source.zip)

**24 章、122 個閱讀單元、134 道練習題、20 個可編輯的架構專題。** 從流量估算、快取、佇列、儲存引擎、重試與冪等，走到分散式交易、授權、多區域復原與大型 AI／LLM 服務。原課綱的 81 個主題與 24 個 AI／LLM 延伸主題都保留在課程中。

整套筆記圍繞同一個場景：使用者上傳一份 PDF，系統如何接受、處理、保存，最後讓有權限的人取得結果？每個單元從具體問題出發，例如舊讀取為什麼把已刪快取填回來、增加 Worker 為什麼仍清不完佇列，或三層重試如何把一次請求放大成 27 次查詢。正文、狀態圖、計算與練習共用案件數據。

直接開啟 `index.html` 即可離線閱讀、練題與操作所有實驗。手機與桌面使用同一份教材；有網路時也可以開啟線上版。

## 工程實戰：讓設計經過程序、網路與 GPU

從訓練導覽進入 [工程實戰](index.html#engineering-path)。每個專案都有「教學」「作品與評審」「推理練習」，可直接下載離線 ZIP。

| 專案 | 實際操作與交付 |
|---|---|
| [三程序 Raft 與故障恢復](practice/engineering/raft_kv/README.md) | 三個真實 HTTP 程序；選舉、持久化、多數提交、分區、leader 中斷、重啟與重試去重。 |
| [上線、觀測與值班演練](practice/engineering/production_service/README.md) | 啟動服務、送負載、注入慢依賴與 503；分析使用者 SLI、burn rate、p99、父子 trace 與 OTLP 匯出。 |
| [從反向傳播到分散式訓練](practice/engineering/ml_systems/README.md) | 手寫 autograd、因果 Transformer、文字訓練與續跑、配對 seed 消融、CPU／CUDA profiling、二／四程序 DDP。 |
| [面試與工程交付](practice/engineering/career/README.md) | 六週交付可重現專案；練付款重試、LLM 事故、研究評審、英文說明、跨團隊分歧與投資決策。 |
| [可靠工作佇列](practice/capstones/reliable-worker/README.md) | 交易、租約與 fencing；實測程序中止、重啟、HTTP 與多程序競爭。 |
| [完整訓練系統](practice/capstones/research-stack/README.md) | 從 tokenizer、causal attention、optimizer 到訓練續跑、DDP 與 GPU kernel。 |

工程實戰共 10 個專案、48 個作品交付階段、70 道開放推理題。完成作品與條件自查後，可下載含該版本作品的評審 HTML；評審離線填寫並下載 JSON，再由作者匯回。修改作品會要求重新自查，前一版評語留在歷史紀錄。計時面試保存草稿、提示使用與每一輪結果；七天後回顧已交付的作品。

工程進度接入「今天」「我的進展」、全站搜尋與 JSON／Markdown 匯出。課文另有靜態閱讀與列印入口。從工程量測繼續進入 [Principal](index.html#principal-lab)，把結果寫進 RFC、事故決策、研究投資與跨團隊採用計畫。


## Principal：帶人做出更好的決定

[開始領導情境](index.html?project=capstone-principal-leadership&projectTab=build&projectStep=listen#engineering-path)：練習聆聽、主持分歧、向上溝通、授權與教練、事故溝通，以及組織採用。六個主題各有三組限制；先提出決定，再處理新事件，把首次提案、修訂與交接帶回作品。

評審頁提供逐項四級量表、具體證據、變更條件答辯與採用情境。收到回饋後優先修訂；修改作品會保留舊版評語，最新作品重新評閱。演練草稿、過去決定與正式作品隨進度一起保存。

選定 Junior 到 Principal 的工程方向後，今天的訓練會接到對應作品，依未完成練習、錯題新情境、到期複習與待修訂作品安排。新學員可以直接從首組題目開始。

[後訓練專題](index.html?project=capstone-post-training&projectTab=learn#engineering-path) 提供可在 CPU 執行的 DPO、群組切分、成對評估、reward hacking 反例與發布取捨；[選擇深入領域](docs/career-specializations.md) 對應研究、ML 基礎設施、推論、後訓練與即時系統的作品。

## Principal 與 Frontier AI：完成可評審的作品

在 [學習路徑](index.html#learning-path) 選擇工程方向與階段，依路線直接打開對應作品。Principal 包含 **6 份領導情境作品與 6 份技術策略作品**，Frontier AI 以跨兩課的 **27 份作品**計算；每一份都要完成實作與自查，匯出評審檔，並匯回對目前版本的評審結果。修改作品後，該項會回到修訂狀態。

| 進階專案 | 要完成的工作 | 深入講義 |
|---|---|---|
| [自動微分引擎](../data-structures-algorithms-notes/index.html?project=capstone-autograd-engine&projectTab=learn#engineering-path) | 實作計算圖、broadcast 與矩陣梯度，用自己的引擎訓練模型。 | [自動微分工作簿](../data-structures-algorithms-notes/docs/autograd-workbook.md) |
| [Principal 技術策略](index.html?project=capstone-principal-strategy&projectTab=learn#engineering-path) | 完成八季投資取捨、資料遷移、平台治理、事故決策與跨團隊採用。 | [Principal 工作簿](docs/principal-engineering-workbook.md) |
| [連續批次推論引擎](index.html?project=capstone-inference-engine&projectTab=learn#engineering-path) | 寫出分頁 KV、排程、EOS 與取消，量測實際延遲。 | [推論與平行訓練](docs/frontier-systems-workbook.md) |
| [平行訓練與故障恢復](index.html?project=capstone-parallel-training&projectTab=learn#engineering-path) | 拆解 TP、PP、EP，對照輸出與梯度，演練跨程序故障續訓。 | [推論與平行訓練](docs/frontier-systems-workbook.md) |
| [論文復現與原創延伸](index.html?project=capstone-research-reproduction&projectTab=learn#engineering-path) | 定義假說、執行配對多 seed 與消融，解讀結果並交付研究報告。 | [研究方法工作簿](docs/research-methods-workbook.md) |

從專案的「教學」下載 ZIP，依包內 README 建立自己的實作並執行。把結果 JSON 匯入「我的進展 → 兩課學習護照」，再將程式、命令、量測與決策放到對應作品供評審。兩套資料夾並排存放，即可沿路線跨課開啟；換裝置時用學習護照合併成果。

[完整路線、交付順序與驗收方式](docs/advanced-curriculum.md)

## Principal Engineer：從技術方案走到跨團隊交付

[Principal Engineer](index.html#principal-lab) 提供 **12 個模組、8 個決策案例、24 個階段、89 個客觀題與 24 份開放決策**。每個模組都有原創教學、練習、參考產出、四級評審與原始技術來源。

| 模組群 | 需要交付什麼 |
|---|---|
| 問題定義、經濟與容量、RFC | 可推翻的假設、TCO 與機會成本、替代方案、跨組責任與退出條件 |
| 資料遷移、事故指揮、效能 | 單一寫入權威、切流與恢復順序、錯誤預算、容量與量測報告 |
| AI 評估、研究重現 | 保留集、切片與失敗成本、配對比較、消融、下一輪實驗預算 |
| 路線圖、技術影響力、平台、綜合專題 | 採用率與價值、停止投資、責任交接、供應商退出及整合決策 |

課內附六份完整示範：RFC、遷移計畫、事故指揮紀錄、效能報告、研究投資備忘錄與季度路線圖。決策案例會逐階段改變需求、成本或故障條件；15 題政策選擇接受多個可行答案，再要求寫清楚各自成立的前提。

畫面分開呈現計算驗證與理由自評。修改答案或理由後，需要重新檢查對應成果；草稿、支持自評的證據、提示使用與合併時保留的版本都能保存及匯出。完成案例會安排一週後回顧，首頁提供到期入口。全書搜尋可直接找到模組與案例，網址能回到指定階段。

### 三份可執行工程專題

從 Principal 的「工程專題」下載 ZIP，即可在本機執行；完整包已嵌入離線 HTML。

| 專題 | 實際驗證的行為 |
|---|---|
| [HTTP 帳務遷移](practice/principal/ledger_migration/README.md) | SQLite 交易、ACK 遺失、重啟、並行重送、事件版本與刪除 |
| [故障與排程](practice/principal/fault_simulation/README.md) | 准入、期限、優先序、故障恢復與一般工作的等待成本 |
| [RAG 消融評估](practice/principal/experiment_ablation/README.md) | 真實詞彙檢索、租戶隔離、版本／時效、刪除、繁中與拒答 |

在解壓後的專題資料夾執行 `python test_project.py`，修正 starter 並重新測試；`python test_project.py --reference` 可執行參考實作。每包另附可填寫的決策文件。排程專題用 `python compare.py` 比較故障與公平性，RAG 用 `python ablation.py` 逐項觀察策略對保留集的影響。

### 閉卷回想與每天的學習

全部 122 個閱讀單元都有「閉卷說一遍」：寫出推理、條件變更與具體證據，再展開原題推導與自評。回顧依 1、3、7、14、30 天安排，同日重做不跳級。閉卷回想與 Principal 成果都會計入每日活動，備份也包含這些草稿與回顧紀錄。

Principal 正文、完整示範、案例與推導也包含在無 JavaScript 閱讀版及列印版。課程對應與來源見 [Principal 課程說明](docs/principal-curriculum.md)。

## 從一個單元開始，接到完整設計

首次進入可從「學習路徑」選擇階段，依前置知識接續閱讀、練習與工程專題：

1. **需求、容量與通訊**：把需求換成服務目標、硬體成本與 API 契約。
2. **資料與可靠性**：推導快取、佇列、儲存、交付語意與故障恢復。
3. **完整服務設計**：把資料路徑、授權、擴容與故障條件接起來。
4. **大型模型基礎設施**：理解訓練、推論、GPU 通訊與服務容量。
5. **交付 AI 產品**：設計檢索、Agent、評估與端到端服務。

每個閱讀單元都有「練習這一節」，會開啟對應題目；按「標記讀完」後只記錄目前單元，側欄會顯示已讀進度。單元底部可寫下自己的推導、反例與取捨，之後從「我的進展」回看。

### 每天練一組

從「今天」選擇 5、15 或 30 分鐘，以及完整課程／AI 工程，也可先做八題能力診斷。系統優先安排到期複習，穿插弱章節的新題；想集中補強時可以重練錯題。134 題涵蓋全部 122 個單元，作答後提供推導與教材連結。

答案、把握程度、提示使用情況與中斷位置會保留在「尚未完成的練習」，同一瀏覽器的分頁也會同步。答錯或使用提示後，10 分鐘再練；獨立答對後依 1、3、7、14、30、60 天安排複習。同一天重複作答不會跳過階段。「間隔複習通過」需要首次答對，再完成兩次到期的無提示作答。

### 二十個設計專題

每個專題先用參數工作室驗證容量與策略，再進入「自由架構」建立自己的資料流。

| 專題 | 主要練習 |
|---|---|
| [讓短網址可以準時停用](index.html?scenario=redirect#engineering-workshop) | 快取一致性 |
| [尖峰訂單不重複扣款](index.html?scenario=orders#engineering-workshop) | 可靠訊息 |
| [為企業文件建立可信 RAG](index.html?scenario=rag#engineering-workshop) | 檢索與排序 |
| [百萬 DAU 的 LLM 助理](index.html?scenario=llm#engineering-workshop) | LLM 容量設計 |
| [讓 70B 訓練跑完也能恢復](index.html?scenario=training#engineering-workshop) | 分散式訓練 |
| [推薦頁在特徵庫故障時繼續服務](index.html?scenario=recommendation#engineering-workshop) | 檢索與排序 |
| [二十萬人在線，聊天訊息不漏接](index.html?scenario=chat#engineering-workshop) | 訊息順序與恢復 |
| [名人發文時，動態牆維持即時](index.html?scenario=feed#engineering-workshop) | 讀寫放大 |
| [離線共同編輯後，內容仍能合併](index.html?scenario=collab#engineering-workshop) | 並行更新與衝突 |
| [商品上架後三十秒內可搜尋](index.html?scenario=search#engineering-workshop) | 索引與資料新鮮度 |
| [資料管線重啟後不重複計入營收](index.html?scenario=pipeline#engineering-workshop) | 串流處理語意 |
| [直播尖峰時，來源站不被打垮](index.html?scenario=video#engineering-workshop) | 頻寬與快取設計 |
| [大檔續傳與多裝置衝突](index.html?scenario=filesync#engineering-workshop) | 版本與資料同步 |
| [跨節點 API 配額與突發流量](index.html?scenario=rate-limit#engineering-workshop) | 過載控制 |
| [開賣瞬間，最後一張票只賣一次](index.html?scenario=ticketing#engineering-workshop) | 交易與競爭條件 |
| [轉帳逾時後，帳本仍然對得起來](index.html?scenario=payments#engineering-workshop) | 帳本與冪等 |
| [外部端點變慢，Webhook 仍可追平](index.html?scenario=webhooks#engineering-workshop) | 重試與隔離 |
| [監控資料不被高基數標籤吃光](index.html?scenario=observability#engineering-workshop) | 可觀測性容量 |
| [排程器故障後，每個工作有明確結果](index.html?scenario=scheduler#engineering-workshop) | 排程與租約 |
| [附近搜尋跨格線仍找得到最近的人](index.html?scenario=geo#engineering-workshop) | 地理分區與熱點 |

參數工作室要求同一份配置通過平常、尖峰與故障三階段，會列出吞吐、延遲、記憶體、成本、恢復條件及失敗原因。修改配置後會清空舊結果，重新驗收新的設計。

設計工作室可保存需求與目標、容量估算、方案取捨、故障處理與驗證方式。「檢視設計與追問」會依目前配置和驗收結果提出具體追問，並列出可比較的取捨；五項推理會一併帶入設計文件與學習成果。

自由架構分成「架構」「API 與資料」「故障演練」三頁。可以增刪節點與連線，調整每副本容量、副本數、故障域與服務時間，再寫入 API 契約、資料模型及設計決策。佇列持久化、原子去重、背壓、ACL 與多數提交會影響演練結果。

將流量翻倍、消費者延遲、副本停止、網路隔離、區域失效或重送排進 120 秒事件序列，按「執行 120 秒演練」，即可逐秒查看完成量、排隊、拒絕、遺失與重複效果。圖上的連線參與流量計算；修改架構或契約後，介面會要求重新演練。

RAG 的同步授權資料庫同時參與吞吐與延遲計算；授權服務失效時停止回傳未驗證的結果。佇列演練分別計算新工作的接納與舊積壓的處理，入口故障、佇列故障、Worker 故障會得到不同的結果。

草稿會保存；參考架構會標示提示紀錄。可匯出架構與結果 JSON，或下載包含配置、驗收、取捨說明與自由架構的 Markdown 設計文件。手機可用「參數／結果／自由架構」快速跳轉。

### 把設計接到可執行的程式

「學習路徑」提供三個跨課程專題，可接到演算法教材的 JavaScript／Python 實作評測：

| 系統設計 | 演算法實作 |
|---|---|
| 企業檢索 | [RAG ACL、版本與刪除](../data-structures-algorithms-notes/index.html?challenge=code-rag-consistency#engineering-workshop) |
| LLM 推論 | [Token 批次、Admission 與 Deadline](../data-structures-algorithms-notes/index.html?challenge=code-admission-control#engineering-workshop) |
| 訂單與扣款 | [Retry 去重與租戶 Quota](../data-structures-algorithms-notes/index.html?challenge=code-retry-ledger#engineering-workshop) |

兩套教材放在同一層資料夾時，離線連結也能直接開啟。演算法教材共提供 39 題雙語實作，含逐案例結果、可改輸入及操作量評量。

每天會推薦與目前進度相關的設計任務，24 章都有對應案例入口。「我的進展」保存首次獨立通過、提示後獨立完成、一週後重新完成與最新測試結果；自由架構成果在重新整理及匯入後也會保留。

## 帶走進度，在另一台裝置接著學

「我的進展」可匯出 JSON 備份與 Markdown 學習成果。JSON 包含作答、閱讀、筆記、書籤、未完成練習與工程草稿；匯入時可選「合併兩份進度」，保留兩台裝置的學習紀錄，或選「匯入這份進度」完整取代。

支援檔案選擇器的瀏覽器還會顯示「建立同步檔」「選擇同步檔」「同步進度」。可把同步檔放進常用的雲端資料夾，另一台裝置選擇同一份檔案後再同步。讀寫期間的新修改會保留；畫面會提示本次已同步，或有新修改需要再按一次。

## 閱讀與查找

- **單元／全章**：預設一次看一節；要對照整章表格與脈絡時切到「全章」。
- **搜尋**：按 `/` 或搜尋按鈕，可搜尋正文、圖表、程式與練習，直接跳到命中位置。
- **閱讀紀錄**：逐單元完成、筆記、書籤、主題與上次位置保留在目前瀏覽器。
- **手機與列印**：手機從目錄選擇單元；列印會展開全書與練習推導。停用 JavaScript 時仍能閱讀正文與靜態圖。
- **互動入口**：首頁可進入六個即時架構模擬、六個逐步實驗、16 個章內情境與八個 AI／LLM 工作台。

## 分散式系統的關鍵推導

| 單元 | 從什麼問題開始 |
|---|---|
| [MVCC 與交易隔離](index.html#c07-mvcc-isolation) | 同一張快照下，兩個交易如何一起違反規則 |
| [Raft、Paxos 與 quorum](index.html#c09-consensus-quorum) | 網路分成兩半後，哪一側可以提交 |
| [向量時鐘](index.html#c09-vector-clocks) | 兩次離線編輯的因果與衝突如何表達 |
| [Saga、Outbox 與 CDC](index.html#c09-saga-outbox-cdc) | 扣款成功但庫存失敗，補償怎麼恢復與重試 |
| [多區域復原](index.html#c03-multi-region) | RPO／RTO 如何落到切換、資料與驗收步驟 |
| [RBAC 與 ABAC](index.html#c16-rbac-abac) | 同一角色，為什麼仍可能無權讀取某份文件 |
| [Schema 演進](index.html#c04-schema-evolution) | 欄位改名如何兼容滾動發布與回退 |
| [NCCL 與 GPU 拓樸](index.html#c18-nccl-topology) | GPU 為什麼等待網路，通訊量如何估算 |

## 大型 AI / LLM 系統設計

- [17 大型 AI 系統](index.html#chapter-17)：資料、特徵、訓練、部署與回饋
- [18 大型模型訓練](index.html#chapter-18)：GPU 記憶體、DP／TP／PP／FSDP 與訓練恢復
- [19 LLM 推論服務](index.html#chapter-19)：Prefill、Decode、KV Cache、批次與路由
- [20 RAG 與向量搜尋](index.html#chapter-20)：索引、Hybrid Search、重排序、權限與引用
- [21 AI Agent 平台](index.html#chapter-21)：狀態、工具、路由、成本與權限
- [22 LLMOps 與評估](index.html#chapter-22)：品質、觀測、發布、成本與隱私
- [23 推薦與多模態](index.html#chapter-23)：候選召回、排序、影像／語音推論
- [24 大型 LLM 系統實戰](index.html#chapter-24)：百萬日活、容量、架構、故障與驗收

每章具備架構流程圖、量級計算、可改參數的互動工作台、情境練習與原始技術參考；第 24 章提供百萬日活的端到端案例。

## 互動內容

### 六個即時模擬

| 模擬 | 你可以怎麼玩 |
|---|---|
| 負載平衡 | 調高每批流量、切換輪詢跟「預估最早完成」，或直接點某台伺服器讓它離線，看各台排隊數跟失敗數怎麼跳。 |
| 快取 TTL | 更新資料庫、送出讀取、一秒一秒往後推，比較「等 TTL 過期」跟「寫完立刻刪快取」在命中率、延遲跟舊資料次數上的差別。 |
| 佇列背壓 | 調整到達跟消化速度，比較來源暫停等待與直接拒絕，看佇列格怎麼滿、待送工作留在哪。 |
| 複本仲裁 | 調整寫入 W 跟讀取 R 的門檻，點副本讓它斷線再恢復，親手試出 `W + R <= N` 何時會讀到舊版。 |
| 斷路器與重試風暴 | 下游故障時，先看「無保護＋重試 3 次」怎麼把流量放大三倍打垮下游，再切換斷路器體驗 Closed → Open → Half-Open 的恢復過程。 |
| 一致性雜湊與搬移量 | 切換「取模 `hash % N`」與「一致性雜湊環」，調整虛擬節點數，按一下讓分片 D 上線，直接看 12 筆鍵有幾筆被重搬。 |

### 每章一個可調情境

用下一步、時間軸或播放看節點怎麼變，再改滑桿或比較條件看同一步的結果。圖上的路徑、數值與解說一起更新。離開單元會暫停播放，手機會把節點排進較窄的圖面。

| 章 | 情境 |
|---|---|
| 01 | 每日文件量、尖峰與 CPU 核心 |
| 02 | 五分鐘完成率與錯誤預算 |
| 03 | AZ 故障後的容量與多數票 |
| 04 | 任務受理、ACK 遺失與完成狀態 |
| 05 | 舊讀取回填與版本檢查 |
| 06 | 到達率、完成率與積壓 |
| 07 | WAL、ACK 時機與崩潰恢復 |
| 08 | 斷線游標、事件補播與快照 |
| 09 | A、B、資料庫驅動的重試放大 |
| 10 | 批次大小與等待上限 |
| 11 | 熱租戶與分區負載 |
| 12 | 擴容暖機與清空積壓 |
| 13 | 斷路、單次探測與恢復 |
| 14 | 扇出數與至少一次慢回應機率 |
| 15 | 短網址撤銷與舊值回填 |
| 16 | token 到期與跨租戶物件權限 |

每個情境的假設和單位列在控制項與正文中，可對照推導。核心表格、算式與實作直接展開；練習答案保留摺疊。

### 六個逐步實驗

快取旁路、佇列與背壓、重試與冪等、複寫與一致性、權杖桶、一致性雜湊。可逐步返回、重設或直接看結果。展開「調整參數」修改輸入，例如在快取實驗中安排「刪除後，舊讀取回填」，觀察 R3 最後取得的版本。

另保留 55 張 SVG 圖解與 6 組分幕故事，連同章內場景一起說明狀態與因果。

## 原始檔與建置

建置使用 **Python 3.10 以上**與標準函式庫；模型與介面測試使用 **Node.js 22 以上**。在原始碼資料夾執行：

```sh
python tools/build_principal_assets.py
python build.py
```

建置器檢查章序、重複 ID、內部連結與離線資源後產生 `index.html`；可用 `--output` 指定輸出路徑。HTML 內含教材所需的樣式、腳本與圖解，可直接離線開啟。修改 SVG 時，一併更新章節內嵌圖與獨立圖稿。

| 路徑 | 內容 |
|---|---|
| `chapters/01.html`–`24.html` | 122 個單元的正文、圖解、計算與練習 |
| `source/shell.html`、`reader.js`、`reader.css` | 逐單元閱讀、完成紀錄與響應式版面 |
| `source/app.js`、`styles.css` | 搜尋、書籤、儲存、主題與列印 |
| `source/practice-data.js`、`training-core.js`、`training-ui.js` | 134 題、評分、間隔複習與練習流程 |
| `source/learning-path.js`、`progress-transfer.js`、`course-sync.js` | 前置知識、跨課程專題與進度合併／同步檔 |
| `source/design-scenarios.js`、`design-studio.js`、`design-studio.css` | 20 個工程專題的參數、分階段驗收與 Markdown 匯出 |
| `source/architecture-workbench.js`、`architecture-workbench.css` | 自由架構、API／資料契約、事件演練與 JSON 匯出 |
| `source/ai-labs.js`、`ai-labs.css` | 八個 AI／LLM 容量、成本、檢索與評估工作台 |
| `source/scenes.js`、`scenes.css` | 16 個章內情境的模型、圖形與控制器 |
| `source/labs.html`、`labs.js`、`labs.css` | 六個逐步實驗 |
| `source/simulations.js`、`simulations.css` | 六個即時架構模擬與連線圖 |
| `source/visuals.js`、`legacy-visuals.css` | 分幕故事與章內示範 |
| `source/highlight.js`、`highlight.css`、`source/vendor/prism/` | 語法配色與重點標記 |
| `visuals/`、`scenes/` | 可編輯的獨立 SVG 圖稿 |
| `outline.json` | 105 個課綱與延伸主題 |
| `build.py`、`tests/` | 建置與回歸測試 |

這個專案的建置直接使用隨附來源與 `source/vendor/prism/`。跨課程的 Python 實作評測位於演算法專案；重新建置該教材時，需保留演算法專案內的 runtime 封裝程式與 Pyodide 來源，詳見[演算法建置說明](../data-structures-algorithms-notes/README.md#原始檔與建置)。

## 驗證

### 建置、內容、模型與學習紀錄

```sh
python build.py
python -m unittest discover -s tests -p "test_build.py"
python tests/test_content.py --html index.html
node --check source/reader.js
node --check source/scenes.js
node --check source/simulations.js
node tests/test_ai_labs.js
node tests/test_labs.js
node tests/test_scenes.js
node tests/test_simulations.js
node tests/test_dom.mjs
node tests/test_training.js
node tests/test_learning_coach.js
node tests/test_progress_transfer.js
node tests/test_engineering_path.js
node tests/test_growth_path.js
python tests/test_engineering_projects.py
python tests/test_capstone_projects.py
python tests/test_principal_strategy.py
python tests/test_frontier_systems.py
python tests/test_research_reproduction.py
node tests/test_design_studio.js
node tests/test_architecture_workbench.js
```

內容測試核對全部 122 個單元、134 題與教材入口。模型測試涵蓋原有六個逐步實驗、16 個章內情境、六個即時模擬、AI 工作台，以及設計工作室的容量、成本與故障計算。架構測試另外檢查連線、共用容量、斷開路徑、故障域、重送、排隊恢復、契約與評分；進度測試核對草稿、作答、提示紀錄與合併結果。

新進階專案測試會解壓當次建置 HTML 內的真實下載檔，再執行學員流程。請先執行 python build.py；自動微分使用 NumPy，訓練、推論及研究實驗使用 PyTorch，套件需求與執行方式列在各專案 README。

### 真實瀏覽器

使用 [Playwright Library](https://playwright.dev/docs/library)。Windows 可沿用已安裝的 Chrome，將套件放到獨立的工具資料夾：

```powershell
$testTools = Join-Path $env:LOCALAPPDATA "learn-cs-test-tools"
npm.cmd install --prefix $testTools --no-package-lock --no-audit --no-fund playwright@1.65.1
$env:NODE_PATH = Join-Path $testTools "node_modules"
$env:CHROMIUM_PATH = "C:\Program Files\Google\Chrome\Application\chrome.exe"
node tests/test_browser.js
node tests/test_training_browser.js
node tests/test_learning_coach_browser.js
node tests/test_training_storage_browser.js
node tests/test_design_studio_browser.js index.html
node tests/test_architecture_browser.js
node tests/test_learning_experience.js
node tests/test_course_sync_browser.js
node tests/test_engineering_browser.js
node tests/test_interview_browser.js
node tests/test_growth_browser.js
node tests/test_advanced_curriculum_browser.js
node tests/test_ux_review_browser.js
node tests/test_engineering_storage_browser.js
```

| 測試 | 範圍 |
|---|---|
| `test_browser.js` | 122 個單元、六個即時模擬、逐步實驗、章內情境、搜尋、書籤、列印與停用 JavaScript |
| `test_training_browser.js`、`test_training_storage_browser.js` | 選題、間隔複習、暫停續答、多分頁同步與儲存失敗 |
| `test_design_studio_browser.js` | 六個參數專題、三階段驗收、修改後重驗、提示紀錄與匯出 |
| `test_architecture_browser.js` | 節點與連線編輯、API／資料契約、故障演練、草稿與結果 |
| `test_learning_experience.js` | 初次學習動線、前置知識、逐單元完成、匯入合併與手機導覽 |
| `test_course_sync_browser.js` | 等待讀檔或寫檔時修改草稿，以及持續修改時的保留與同步提示 |

瀏覽器測試包含桌面與 390px／320px 手機版面。設定 `COURSE_SCREENSHOTS` 可保存支援該選項的測試截圖，學習動線測試會另外保存到 `docs/review/upgrade-20261202/`。

提交時一併更新 `index.html`。GitHub Actions 會執行建置、內容、模型、設計、進度與瀏覽器回歸，最後以 `git diff --exit-code -- index.html` 檢查生成的教材與提交內容一致。

## 參考

互動閱讀方式參考 [Designed to Scale](https://designed-to-scale.vercel.app/#/)：固定情境、逐步改變狀態，讓圖形和當步解釋同步。

課綱範圍參照 [LeetCode 公開系統設計課綱](https://leetcode.com/explore/featured/card/system-design-for-interviews-and-beyond/)。各章附原始文件、標準與論文連結。


## 工程成長路徑與兩課學習護照

在「學習路徑」選軟體工程、ML 系統或研究工程，以及 Junior 到 Principal 的練習階段。每個目標直接連到可執行專題與作品評審。

「今天」會依實際錯題安排不同條件的追問；「我的進展」可以匯出兩課學習護照，合併作答、筆記、草稿、作品和共同目標。

- [使用方式與驗收標準](docs/growth-path.md)
- [新實作專案課程](docs/capstone-curriculum.md)
