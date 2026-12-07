# 系統設計

[閱讀與後半課程改版 · 2026-12-03](docs/review-upgrade-2026-12-03.md) · [工程實戰與再審驗收 · 2026-12-02](docs/engineering-upgrade-2026-12-02.md) · [完整升級與驗收 · 2026-12-02](docs/principal-upgrade-2026-12-02.md) · [先前升級紀錄 · 2026-12-02](docs/product-upgrade-2026-12-02.md)

[線上閱讀](https://susuky.github.io/system-design-notes/) · [學習路徑](index.html#learning-path) · [設計工作室](index.html#engineering-workshop) · [工程實戰](index.html#engineering-path) · [單檔離線版](offline.html) · [原始碼 ZIP](system-design-notes-source.zip)

這套筆記共有 **24 章、122 個閱讀單元、134 道練習題，以及 20 個可編輯的架構專題**。內容從流量估算、快取、佇列、儲存引擎，一路講到重試與冪等、分散式交易、授權、多區域復原，以及大型 AI／LLM 服務，並保留了原課綱的 81 個主題與 24 個 AI／LLM 延伸主題。

整套筆記都圍繞著同一個場景展開：使用者上傳一份 PDF 後，系統怎麼接收、處理、保存，最後讓有權限的人拿到結果？每個單元都會從實際會踩到的問題切入，像是舊讀取為什麼會把剛刪掉的快取填回來、加開了 Worker 卻還是消化不完佇列，或是三層重試怎麼把一次請求放大成 27 次查詢。正文、狀態圖、推算過程和練習題，都共用同一組案件數據。

平時可以直接開啟 `index.html` 閱讀；如果要帶出門離線使用，下載 `offline.html` 就好，這一個檔案就包含閱讀、作答、互動實驗與專題壓縮包。手機與桌面版看到的課程內容完全相同。

## 每日能力訓練與專業作品

Windows 下載 [兩課離線包](downloads/learning-bundle.zip)，完整解壓縮後雙擊最外層 `study-launcher.exe`，按「啟動學習」。視窗可設定 AI 導師、模型與同網路裝置同步；[啟動器說明](docs/windows-launcher.md) 列出完整操作。

從「今天的練習」設定 5、15、30 分鐘。能力診斷保存草稿、提示與新情境表現，隔週複驗追蹤保留；每天依尚未完成的練習、實際錯因與到期複習接續。

「專業實戰與作品」提供軟體與後端、ML 系統、研究工程、Staff / Principal 四條主線與 25 個演進階段。免費自主複驗會保存規準證據、需求變更、重跑結果與英文答辯；AI 導師依本版程式與原始輸出逐項評審，再追問改題。主線分別顯示送出、AI 規準、自主複驗與執行檢查，隔週安排新條件重驗。真人評審在「作品工具」中選用。

同列「長期作品」把同一 repository 延伸為 6／12 個月的契約、交易、成本、遷移、事故與交接紀錄，提供四種職務與 Junior 至 Principal 的五級規準。Release Ledger、原生 deadline／優先權繼承與 compiler IR pass 都附可執行 starter、reference 和獨立 oracle。作品 JSON／Markdown 會帶走當前與歷史版本、AI 評審與答辯；詳見 [長期作品](docs/career-training.md)、[原生系統實作](docs/native-systems.md)。

閱讀頁「推理追問」會帶入目前單元；自問練習可離線使用。[學習服務](docs/study-service.md) 說明 AI 設定與自動同步；[專業實戰](docs/professional-practice.md) 提供主線與評審流程，[原生語言橋接](docs/native-language-bridges.md) 帶你進入 C++、Rust、Go、CUDA 實作。

建置者先在 Windows 執行 `python tools/package_windows_launcher.py` 產生啟動器。兩個 repository 並排且都建置後，執行 `python tools/package_learning_bundle.py` 產生雙課 ZIP。`python tools/package_source.py` 包含已追蹤與新增、未被 gitignore 排除的來源。

## 工程實戰：讓設計經過程序、網路與 GPU

從訓練導覽進入 [工程實戰](index.html#engineering-path)。每個專案都包含「教學」、「作品與評審」與「推理練習」，也能直接下載離線 ZIP。

| 專案 | 實際操作與交付 |
|---|---|
| [三程序 Raft 與故障恢復](practice/engineering/raft_kv/README.md) | 跑三個真實 HTTP 程序，實作選舉、持久化、多數提交、網路分區、leader 中斷、重啟與重試去重。 |
| [上線、觀測與值班演練](practice/engineering/production_service/README.md) | 啟動服務並灌入負載，手動注入慢依賴與 503，接著分析使用者 SLI、burn rate、p99、父子 trace 與 OTLP 匯出。 |
| [從反向傳播到分散式訓練](practice/engineering/ml_systems/README.md) | 手寫 autograd 與因果 Transformer，做文字訓練與續跑、配對 seed 消融、CPU／CUDA profiling，以及二／四程序 DDP。 |
| [面試與工程交付](practice/engineering/career/README.md) | 用六週交付一個可重現專案，練習付款重試、LLM 事故處理、研究評審、英文說明、跨團隊分歧與投資決策。 |
| [可靠工作佇列](practice/capstones/reliable-worker/README.md) | 實作交易、租約與 fencing，並實際測試程序中止、重啟、HTTP 呼叫與多程序競爭。 |
| [完整訓練系統](practice/capstones/research-stack/README.md) | 一路從 tokenizer、causal attention、optimizer 做到訓練續跑、DDP 與 GPU kernel。 |

工程實戰共有 12 個專案、59 個作品交付階段和 86 道開放推理題。做完作品並通過條件自我檢查後，可以下載包含該版本內容的評審 HTML 檔；評審離線填完會產生 JSON 檔，作者再把它匯回系統就好。要是之後修改了作品，系統會要求重新自我檢查，而前一版的評語則會留在歷史紀錄裡。計時面試功能會把草稿、提示使用情況跟每一輪結果都存起來，七天後還會提醒你回來檢視已經交付的作品。

工程進度會同步到「今天」和「我的進展」，也能使用全站搜尋和 JSON／Markdown 匯出；課文另外有靜態閱讀和列印入口。做完工程量測後，還可以接著進入 [Principal](index.html#principal-lab)，把結果寫進 RFC、事故決策、研究投資和跨團隊採用計畫。


## Principal：帶人做出更好的決定

[開始領導情境](index.html?project=capstone-principal-leadership&projectTab=build&projectStep=listen#engineering-path)：練習聆聽、主持分歧、向上溝通、授權與教練、事故溝通，以及組織採用。六個主題各有三組限制條件，每輪依序完成自己的決定、利害關係人的追問、兩份提案審閱、條件變更後的修訂，以及新情境遷移。判斷回饋會指出案例依據，首次作答與後續修訂都會留下來，方便回看自己改變了什麼。

每輪都能獨自完成；重新開啟會接回原本的步驟，「我的進展」會記錄獨練完成數，「今天」也會在七天後安排回顧。正式作品另有逐項評審與修訂紀錄。

評審頁有逐項的四級量表、具體證據欄位、變更條件答辯跟採用情境。收到回饋後可以先針對問題修訂；每次修改都會保留舊版評語，並針對最新版作品重新審閱。演練草稿、過去的決定跟正式作品，都會跟著學習進度一起存下來。

在 Junior 到 Principal 之間選好自己的工程方向後，「今天」的練習就會自動串接到對應的作品，依照還沒做完的練習、錯題衍生的新情境、到期複習和待修訂作品來排程。如果是剛開始學的新學員，直接從第一組題目下手就好。

[後訓練專題](index.html?project=capstone-post-training&projectTab=learn#engineering-path) 提供了在 CPU 上就能跑的 DPO、群組切分、成對評估、reward hacking 反例和發布取捨練習。如果想往特定方向深入，可以從 [選擇深入領域](docs/career-specializations.md) 挑選對應研究、ML 基礎設施、推論、後訓練或即時系統的作品。

## Principal 與 Frontier AI：完成可評審的作品

先到 [學習路徑](index.html#learning-path) 選好工程方向跟階段，就能照著路線直接打開對應作品。Principal 包含 **6 份領導情境作品與 6 份技術策略作品**，而 Frontier AI 則是橫跨兩門課、共 **27 份作品**。每一份都得完成實作並做完自我檢查，接著匯出評審檔，再把目前版本的評審結果匯回系統；只要作品有修改，該項目就會自動退回修訂狀態。

| 進階專案 | 要完成的工作 | 深入講義 |
|---|---|---|
| [自動微分引擎](../data-structures-algorithms-notes/index.html?project=capstone-autograd-engine&projectTab=learn#engineering-path) | 實作計算圖、broadcast 與矩陣梯度，用自己的引擎訓練模型。 | [自動微分工作簿](../data-structures-algorithms-notes/docs/autograd-workbook.md) |
| [Principal 技術策略](index.html?project=capstone-principal-strategy&projectTab=learn#engineering-path) | 完成八季投資取捨、資料遷移、平台治理、事故決策與跨團隊採用。 | [Principal 工作簿](docs/principal-engineering-workbook.md) |
| [連續批次推論引擎](index.html?project=capstone-inference-engine&projectTab=learn#engineering-path) | 寫出分頁 KV、排程、EOS 與取消，量測實際延遲。 | [推論與平行訓練](docs/frontier-systems-workbook.md) |
| [平行訓練與故障恢復](index.html?project=capstone-parallel-training&projectTab=learn#engineering-path) | 拆解 TP、PP、EP，對照輸出與梯度，演練跨程序故障續訓。 | [推論與平行訓練](docs/frontier-systems-workbook.md) |
| [論文重現與原創延伸](index.html?project=capstone-research-reproduction&projectTab=learn#engineering-path) | 定義假說、執行配對多 seed 與消融實驗，解讀結果並交付研究報告。 | [研究方法工作簿](docs/research-methods-workbook.md) |

你可以從專案的「教學」分頁下載 ZIP，照著裡面的 README 建立自己的實作並執行，再把結果 JSON 匯入「我的進展 → 兩課學習護照」，連同程式、命令、量測數據跟決策紀錄一起放進對應作品送審。只要把兩套教材的資料夾並排放在一起，就能順著路線跨課開啟；換裝置時也能靠學習護照把成果合併帶走。

[完整路線、交付順序與驗收方式](docs/advanced-curriculum.md)

## Principal Engineer：從技術方案走到跨團隊交付

[Principal Engineer](index.html#principal-lab) 提供 **12 個模組、8 個決策案例、24 個階段、89 個客觀題與 24 份開放決策**。每個模組都有原創教學、練習、參考產出、四級評審與原始技術來源。

| 模組群 | 需要交付什麼 |
|---|---|
| 問題定義、經濟與容量、RFC | 可推翻的假設、TCO 與機會成本、替代方案、跨組責任與退出條件 |
| 資料遷移、事故指揮、效能 | 單一寫入權威、切流與恢復順序、錯誤預算、容量與量測報告 |
| AI 評估、研究重現 | 保留集、切片與失敗成本、配對比較、消融、下一輪實驗預算 |
| 路線圖、技術影響力、平台、綜合專題 | 採用率與價值、停止投資、責任交接、供應商退出及整合決策 |

課裡附有六份完整示範：RFC、遷移計畫、事故指揮紀錄、效能報告、研究投資備忘錄與季度路線圖。決策案例會在各個階段動態調整需求、成本或故障條件；其中 15 題政策選擇題接受多個可行答案，但你必須寫清楚各自成立的前提。

畫面上把計算驗證跟理由自評分開呈現。只要修改了答案或理由，就得重新檢查對應成果；至於草稿、支持自評的證據、提示使用紀錄以及合併時保留的版本，全都能保存跟匯出。案例做完後會排進一週後的回顧，時間到了首頁就會提供到期入口；用全書搜尋就能直接找到模組與案例，網址也支援直接回到指定階段。

### 三份可執行工程專題

從 Principal 的「工程專題」下載 ZIP 就能在本機執行，完整壓縮包已經內嵌在離線 HTML 裡。

| 專題 | 實際驗證的行為 |
|---|---|
| [HTTP 帳務遷移](practice/principal/ledger_migration/README.md) | SQLite 交易、ACK 遺失、重啟、並行重送、事件版本與刪除 |
| [故障與排程](practice/principal/fault_simulation/README.md) | 准入、期限、優先序、故障恢復與一般工作的等待成本 |
| [RAG 消融評估](practice/principal/experiment_ablation/README.md) | 真實詞彙檢索、租戶隔離、版本／時效、刪除、繁中與拒答 |

解壓縮後進到專題資料夾執行 `python test_project.py`，改完 starter 程式碼就能重新測試；想對照標準答案的話，跑 `python test_project.py --reference` 就會執行參考實作。每個壓縮包都另附可填寫的決策文件。另外，排程專題可以用 `python compare.py` 比較故障與公平性，RAG 專題則是用 `python ablation.py` 逐項觀察不同策略對保留集的影響。

### 閉卷回想與每天的學習

全部 122 個閱讀單元都有「閉卷說一遍」：由你自己寫出推理、條件變更與具體證據，寫完再展開原本的推導來對照自評。系統會依 1、3、7、14、30 天的節奏安排回顧，同一天重做不會跳級。閉卷回想與 Principal 成果都會計入每日活動，備份時也會包含這些草稿與回顧紀錄。

就算在無 JavaScript 閱讀版或列印版，一樣看得到 Principal 正文、完整示範、案例與推導。詳細的課程對應與來源可以見 [Principal 課程說明](docs/principal-curriculum.md)。

## 從一個單元開始，接到完整設計

第一次進來可以從「學習路徑」挑選階段，順著前置知識往下讀、寫題目並動手做工程專題。整個路線分成五個階段：從「需求、容量與通訊」出發，把需求換算成服務目標、硬體成本與 API 契約；接著進到「資料與可靠性」，推導快取、佇列、儲存、交付語意和故障恢復；然後是「完整服務設計」，負責把資料路徑、授權、擴容與故障條件串成一體。後半段則轉向 AI 系統，從「大型模型基礎設施」的訓練、推論、GPU 通訊與服務容量，一路走到「交付 AI 產品」的檢索、Agent、評估與端到端服務設計。

每個閱讀單元裡面都有「練習這一節」，點下去就會開啟對應題目；按下「標記讀完」只會記錄目前這一個單元，側欄也會跟著更新已讀進度。單元底部還能寫下自己的推導、反例與取捨，之後隨時都能從「我的進展」回看。

### 每天練一組

在「今天」分頁可以依空檔選擇 5、15 或 30 分鐘的練習量，以及完整課程或 AI 工程路線，想先測一下程度也可以先做八題能力診斷。系統會優先排入到期複習，並穿插弱章節的新題，想集中補強時也能專攻錯題。這 134 題涵蓋了全部 122 個單元，作答完都會附上推導與教材連結。

寫到一半的答案、把握程度、提示使用情況跟中斷位置，都會存進「尚未完成的練習」，同一瀏覽器的分頁也會同步。只要答錯或看過提示，10 分鐘後就會再練一次；獨立答對後則會依 1、3、7、14、30、60 天安排複習，同一天重複作答不會跳過階段。要通過「間隔複習通過」，得在首次答對後，再完成兩次到期的無提示作答。

### 二十個設計專題

每個專題都會在參數工作室裡驗算容量與策略，過關後就能進到「自由架構」建立自己的資料流。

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

參數工作室要求同一份系統配置必須同時撐過平常、尖峰跟故障三個階段，系統會算出吞吐量、延遲、記憶體用量、成本、恢復條件以及失敗原因。只要改動了配置，舊結果就會清空，必須重新驗收新設計。

在設計工作室裡可以保存需求與目標、容量估算、方案取捨、故障處理與驗證方式。點開「檢視設計與追問」，系統會依目前配置和驗收結果提出具體追問，並列出可比較的取捨選項；這五項推理都會一併帶入設計文件與學習成果裡。

「自由架構」分成「架構」、「API 與資料」、「故障演練」三頁。你可以增刪節點與連線，調整每副本容量、副本數、故障域與服務時間，同時補上 API 契約、資料模型及設計決策。佇列持久化、原子去重、背壓、ACL 與多數提交等設定，都會直接影響後面的演練結果。

接著可以把流量翻倍、消費者延遲、副本停止、網路隔離、區域失效或重送等狀況排進 120 秒事件序列。按下「執行 120 秒演練」，就能逐秒查看完成量、排隊、拒絕、遺失與重複效果。畫布上的連線都會參與流量計算，所以修改架構或契約後，介面會要求重新跑過演練。

在 RAG 專題中，同步授權資料庫會同時參與吞吐量與延遲計算；要是授權服務失效，系統就會停止回傳未驗證的結果。佇列演練則把新工作的接納與舊積壓的處理分開計算，入口故障、佇列故障跟 Worker 故障會得到不同的結果。

演練草稿會自動保存，查看參考架構時也會標示提示紀錄。最後可以匯出架構與結果 JSON，或是下載一份包含配置、驗收、取捨說明與自由架構的 Markdown 設計文件；手機版面則可用「參數／結果／自由架構」快速跳轉。

### 把設計接到可執行的程式

「學習路徑」提供三個跨課程專題，可接到演算法教材的 JavaScript／Python 實作評測：

| 系統設計 | 演算法實作 |
|---|---|
| 企業檢索 | [RAG ACL、版本與刪除](../data-structures-algorithms-notes/index.html?challenge=code-rag-consistency#engineering-workshop) |
| LLM 推論 | [Token 批次、Admission 與 Deadline](../data-structures-algorithms-notes/index.html?challenge=code-admission-control#engineering-workshop) |
| 訂單與扣款 | [Retry 去重與租戶 Quota](../data-structures-algorithms-notes/index.html?challenge=code-retry-ledger#engineering-workshop) |

只要把兩套教材放在同一層資料夾底下，離線連結就能直接開啟。演算法教材共提供 39 題雙語實作，含逐案例結果、可改輸入及操作量評量。

系統每天都會推薦與目前進度相關的設計任務，24 章全都有對應案例入口。「我的進展」會保存首次獨立通過、提示後獨立完成、一週後重新完成與最新測試結果；至於自由架構成果，在重新整理網頁及匯入後也一樣會保留。

## 帶走進度，在另一台裝置接著學

「我的進展」可匯出 JSON 備份與 Markdown 學習成果。JSON 包含作答、閱讀、筆記、書籤、未完成練習與工程草稿；匯入時可選擇「合併兩份進度」保留兩台裝置的學習紀錄，或選「匯入這份進度」完整取代。

支援檔案選擇器的瀏覽器還會顯示「建立同步檔」、「選擇同步檔」與「同步進度」。你可以把同步檔放進常用的雲端資料夾，換另一台裝置選擇同一份檔案後就能同步。讀寫期間如果又有新修改，資料不會被蓋掉，畫面會提示本次已同步，或有新修改需要再按一次。

## 閱讀與查詢

教材預設一次只看一個單元，需要對照整章表格與前後脈絡時切到「全章」就好。想找內容時，按 `/` 或搜尋按鈕就能搜尋正文、圖表、程式與練習題，並直接跳到命中位置；而逐單元完成狀態、筆記、書籤、主題與上次位置都會保留在目前的瀏覽器裡。

用手機閱讀時可從目錄選擇單元；列印則會展開全書與練習推導，就算停用 JavaScript 一樣能閱讀正文與靜態圖。首頁也集中了各種互動入口，可直接打開六個即時架構模擬、六個逐步實驗、16 個章內情境與八個 AI／LLM 工作台。

## 分散式系統的關鍵推導

| 單元 | 從什麼問題開始 |
|---|---|
| [MVCC 與交易隔離](index.html#c07-mvcc-isolation) | 同一張快照下，兩個交易如何一起違反規則 |
| [Raft、Paxos 與 quorum](index.html#c09-consensus-quorum) | 網路分成兩半後，哪一側可以提交 |
| [向量時鐘](index.html#c09-vector-clocks) | 兩次離線編輯的因果與衝突如何表達 |
| [Saga、Outbox 與 CDC](index.html#c09-saga-outbox-cdc) | 扣款成功但庫存失敗，補償怎麼恢復與重試 |
| [多區域復原](index.html#c03-multi-region) | RPO／RTO 如何落到切換、資料與驗收步驟 |
| [RBAC 與 ABAC](index.html#c16-rbac-abac) | 同一角色，為什麼仍可能無權讀取某份文件 |
| [Schema 演進](index.html#c04-schema-evolution) | 欄位改名如何相容滾動發布與回退 |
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

這幾章每一章都附有架構流程圖、量級計算、可改參數的互動工作台、情境練習與原始技術參考，第 24 章更提供百萬日活的端到端案例。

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

你可以按下一步、拉時間軸或直接播放來觀察節點變化，也能改滑桿或切換比較條件，看同一步驟會跑出什麼不同結果；圖上的路徑、數值與解說都會一起更新。離開單元時播放會自動暫停，手機版面則會把節點重新排進較窄的圖面裡。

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

每個情境的假設和單位都列在控制項與正文裡，方便邊看邊對照推導。核心表格、算式與實作預設展開，練習答案則會保持摺疊。

### 六個逐步實驗

包含快取旁路、佇列與背壓、重試與冪等、複寫與一致性、權杖桶跟一致性雜湊，操作時可以一步步退回、重設或直接看結果。展開「調整參數」就能自己修改輸入，例如在快取實驗中安排「刪除後，舊讀取回填」，觀察 R3 最後到底會取得哪一版。

另外還保留 55 張 SVG 圖解與 6 組分幕故事，會連同章內場景一起說明狀態變化與因果關係。

## 原始檔與建置

建置環境使用 **Python 3.10 以上**與標準函式庫；模型與介面測試使用 **Node.js 22 以上**。在原始碼資料夾執行：

```sh
python tools/build_principal_assets.py
python build.py
```

建置器會檢查章節順序、重複 ID、內部連結與離線資源，並同時產出日常用的 `index.html`（搭配 `assets/` 與 `downloads/`）以及獨立完整的 `offline.html`。如果只需要單檔離線版，執行 `python build.py --standalone --output my-course.html` 即可。修改 SVG 圖檔時，請記得一併更新圖中的推導數字、文字說明與互動案例。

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

這個專案建置時會直接使用隨附來源與 `source/vendor/prism/`。跨課程的 Python 實作評測位於演算法專案，因此重新建置這份教材時，需保留演算法專案內的 runtime 封裝程式與 Pyodide 來源，詳見[演算法建置說明](../data-structures-algorithms-notes/README.md#原始檔與建置)。

## 驗證

### 建置、內容、模型與學習紀錄

```sh
python build.py
python -m unittest discover -s tests -p "test_build.py"
python tests/test_content.py --html offline.html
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

內容測試會核對全部 122 個單元、134 題與教材入口。模型測試涵蓋原有六個逐步實驗、16 個章內情境、六個即時模擬、AI 工作台，以及設計工作室的容量、成本與故障計算。架構測試另外檢查連線、共用容量、斷開路徑、故障域、重送、排隊恢復、契約與評分；進度測試則用來核對草稿、作答、提示紀錄與合併結果。

新的進階專案測試會解壓縮當次建置教材的真實下載檔，再從頭執行學員流程，因此跑之前請先執行 python build.py。其中自動微分使用 NumPy，訓練、推論及研究實驗使用 PyTorch，套件需求與執行方式都列在各專案 README 裡。

### 真實瀏覽器

瀏覽器測試使用 [Playwright Library](https://playwright.dev/docs/library)。在 Windows 上可沿用已安裝的 Chrome，將套件放到獨立的工具資料夾即可：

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

瀏覽器測試包含桌面版與 390px／320px 手機版面。設定 `COURSE_SCREENSHOTS` 可保存支援該選項的測試截圖，學習動線測試則會另外保存到 `docs/review/upgrade-20261202/`。

提交前在本機完成建置與驗收：設定上方瀏覽器測試所需的 NODE_PATH、CHROMIUM_PATH，並安裝 Python Playwright、NumPy 與 PyTorch，執行 `python tools/check_local.py`。這會建置兩種閱讀入口、執行原有回歸與瀏覽器測試、CPU 訓練及原始碼 ZIP 解壓重建。提交產出的 HTML、assets、downloads 與原始碼 ZIP；每個 repo 驗收後集中一次 push。GitHub Actions 只在 main 的網站建置輸入變更時建置網頁，原有 GitHub Pages 自動發布設定維持不變；測試、訓練及打包驗收只在本機進行。

## 參考

互動閱讀方式參考 [Designed to Scale](https://designed-to-scale.vercel.app/#/)：固定情境並逐步改變狀態，讓圖形和當步解釋同步連動。

課綱範圍參照 [LeetCode 公開系統設計課綱](https://leetcode.com/explore/featured/card/system-design-for-interviews-and-beyond/)，各章也附有原始文件、標準與論文連結。


## 工程成長路徑與兩課學習護照

在「學習路徑」選好軟體工程、ML 系統或研究工程方向，以及 Junior 到 Principal 的練習階段後，每個目標都會直接連到可執行專題與作品評審。

「今天」分頁會依實際錯題安排不同條件的追問；「我的進展」則能匯出兩課學習護照，合併作答、筆記、草稿、作品和共同目標。

- [使用方式與驗收標準](docs/growth-path.md)
- [新實作專案課程](docs/capstone-curriculum.md)


## 共用程式與發布

兩門課的共用來源統一在系統設計 repo 編輯，改完後執行 `python tools/sync_shared.py` 同步到演算法 repo。關於兩種入口、原始碼打包與提交流程，請見 [維護兩課教材](docs/maintaining-courses.md)。
