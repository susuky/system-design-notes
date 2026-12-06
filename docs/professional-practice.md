# 從每天一段練習，累積成可被審查的工程成果

「專業實戰」把同一件作品保留到需求改變之後：修復、負載、故障、遷移、採用與交接都留下版本。主線可選軟體與後端、ML 系統、研究工程，或 Staff → Principal；每個階段直接連到教材既有專題。

## 開始一輪八週實作

1. 選擇一條主線與一件願意連續維護的作品。軟體主線使用任務服務；ML 主線維護同一模型與 runtime；研究主線維護同一個可反駁假說與實驗；Principal 主線沿用岸線平台的八季案例。
2. 每次練習先選一個待驗證問題：例如「queue 滿了是否覆寫工作」，再寫出會失敗的輸入。最後留下指令、原始結果與當天改變的決策。
3. 每週送出一版作品，完成免費自主複驗，或請 AI 導師依本版規準回饋、追問需求變更，再以新實測修訂。下一週優先處理反例；真人評審可從作品工具選用。
4. 第八週把一次最小修復或測量貢獻帶到實際開源專案；保存 issue/PR 討論、接手者卡點與修訂。Principal 路線用相同方法追蹤各季決策、跨團隊採用與交棒。

一個十五分鐘回合可分成：兩分鐘回想昨天的不變量、八分鐘重現一個反例、五分鐘記下結果與下一個問題。需要編譯、實驗或同儕答辯的工作留到較長時段；日常回合仍能維持作品的連續性。

## 免費自主複驗與 AI 評審

填好作品位置、重跑指令、觀測、決策與英文答辯後送出本版。若要讓 AI 閱讀程式，在同一表單的「程式與原始輸出」選取相關文字檔，或直接貼上內容；這些內容會隨作品版本保存。

免費路徑在「自主複驗」逐項寫下規準證據，完成需求變更後的決策、重跑結果與英文答辯，再保存並繼續下一階段。使用提示或參考解答時勾選該選項，下一次回來獨立重做。原生 lab 要先附上本版 learner 的通過報告。七天後會要求換條件再次複驗。

AI 路徑會留下每項規準的 0–3 分、作品中的具體證據與下一步，接著要求改題答辯。需要補程式或輸出的回覆保留在對話；完整逐項規準才增加 AI 評審計數。作品達到規準後，答辯仍會追問新的測量與取捨。修訂作品會建立新版本，重新以新內容評審。

## 作品狀態

主線進度顯示已送出階段、AI 規準、自主複驗與原生實作檢查。點「接續 AI 回饋」會回到相同版本的對話；每次複驗保留改題、原始結果、英文答辯與是否使用提示。

| 狀態 | 系統記錄的事實 |
|---|---|
| 尚未開始 | 沒有作品記錄 |
| 進行中 | 已保存作品草稿 |
| AI 建議修訂 | 本版已有完整逐項規準，回饋指出需要修訂的證據或決策 |
| 待回答改題 | 作品規準已回饋，接著完成新的條件與英文答辯 |
| AI 改題答辯已回饋 | 本版規準與改題答辯都已取得具體回饋 |
| 自主複驗已記錄 | 已保存逐項證據、新結果與英文答辯，能接續下一階段 |
| 提示後複驗 | 已保存這次練習，後續安排獨立重做 |
| 已送出待評審 | 作者填寫作品、指令、觀測、決策與英文答辯 |
| 程式檢查通過 | 相符的 learner 執行報告通過該 lab 的全部必要檢查 |
| 程式檢查需修正 | 匯入的執行報告有失敗或未完成項目 |
| 評審已通過 | 評審逐項給出作品證據，觀察需求變更與作者反應，結論為可獨立完成 |
| 依回饋修訂 | 評審要求補強或重做 |

修改已送出作品會建立新版本，前版結果放入歷史；新版本重新執行與送審。程式檢查與評審結果都綁定當時的作品內容及版本，舊版回饋不會套用到新版。匯入進度會逐欄合併：不同裝置分別修改觀測結果與英文答辯，兩段內容都會保留。同一欄位有不同分支時，畫面列出各版本，選擇要保留的內容後再送出。舊版 JSON 的不同內容也會保留供恢復。

瀏覽器拒絕寫入時，畫面會顯示「未能保存」，目前輸入仍可從作品工具匯出進度；重新整理或離開前先下載該檔案。

## 帶走成果與延伸到長期作品

「作品工具」的進度 JSON 包含當前與歷史版本，以及與這些版本相符的 AI 評審對話。匯入另一個瀏覽器後會恢復同版回饋；Markdown 作品集會列出模型、逐項評語、改題答辯與舊版原始執行報告。「我的進展」的完整匯出也會包含診斷、閱讀、作品與推理草稿。

同列的「長期作品」入口把同一份成果延伸成六或十二個月的維護紀錄，從契約、交易、成本與尾延遲，走到遷移、事故發布、採用與交接。首次開啟會承接目前主線；已有偏好時接續原來的職務與職級。詳細任務見 [長期作品](career-training.md)。

原生／即時方向接著使用 [原生排程與編譯器實作](native-systems.md)：C++ deadline／priority inversion 以及 IR 最佳化 pass，皆有 learner、reference、獨立 oracle、變種資料與原始輸出。

## 語言與實作

如果目前主要使用 Python，先從原生階段的「從語言橋接開始」讀短例、預測結果，再修改暖身檔重跑。四份橋接直接嵌在頁面中，手機與單檔離線版都能讀；語法、第一個任務及開始正式 lab 的條件見 [原生語言橋接](native-language-bridges.md)。

下載 `downloads/professional-practice.zip`，或直接在 `practice/professional` 執行。內含 C++ 固定容量 ring buffer、Rust lease/fencing、Go 有限 worker/cancellation/race detector，以及 CUDA reduction。每份都有可執行的錯誤起始版、獨立 oracle、參考版與報告輸出。詳細契約與工具鏈見 [實作 README](../practice/professional/README.md)。

進度頁只接受 `implementation: learner` 的相符實作報告。缺少編譯器、編譯失敗或缺少必要檢查都會留下實際狀態。效能數字要附上硬體、輸入、測量範圍與重複量測；絕對延遲門檻由作品的實際需求決定。

## 英文技術答辯

每個階段有英文問題。先用五分鐘說明問題、最強反例、選項、測量與取捨，再請 AI 導師追問；需要真人答辯時從作品工具安排。作品集可以放錄音位置或逐字稿；評審觀察你是否能清楚說出哪些證據改變了原判斷。

一個好的回答會具體到：「When capacity is one, the second push returns false and leaves the first value intact. The old implementation overwrote accepted work. This test fixes the failure contract, while the load experiment measures how often callers encounter it.」

## 對應職務與作品

選職務時先對照目標團隊的工作負載與能力要求。以下是課程對應策略；公司名稱用來幫助選擇主線，作品與接受審查的結果是進度紀錄的核心。

| 職務方向 | 主要作品 | 課程驗收重點 |
|---|---|---|
| Google、AWS、Apple、Meta 的軟體／平台工程 | 既有程式修復、任務服務、可靠性與遷移 | 正確性、清晰設計、回歸測試、完整交付與同儕評審 |
| OpenAI、NVIDIA 及 AI 團隊的 ML 系統工程 | 數值對照、GPU kernel、推論排程、分散式恢復 | trace、GPU/通訊/I/O 瓶頸、同品質成本、失敗恢復 |
| Tesla、Apple、NVIDIA 等團隊的效能／即時系統 | 有界記憶體、資源生命週期、時間界限 | 最壞輸入、取消、競爭、延遲量測與硬體限制 |
| 世界級 AI 團隊的研究工程 | 假說、protocol、配對實驗、消融、獨立重現 | 可被推翻的主張、來源群組切分、負面結果、追加實驗的資訊價值 |
| Staff / Principal | 跨團隊平台、投資、遷移、採用與接班 | 受限資源決策、他人採用成本、組織影響與持續運作 |

Google 的公開工程實務把 design、functionality、complexity 與測試放進評審；因此軟體主線要求對既有系統做可重現、可維護的修改。[1] OpenAI 的 training performance 職務列出 GPU kernel、collective communication、I/O、Python/C++ 與跨團隊效能工作；ML 主線依此要求端到端測量與數值契約。[2] AWS 的 Principal 職務要求跨團隊技術方向、架構判斷、培養人才及長期投資；Principal 主線以採用、停止條件與接班結果接受審查。[3]

這些映射是教材的設計選擇。每次準備應徵時，將當前職缺的實際技術要求寫進本輪作品的需求，再選對應的實作與評審條件。

## 真人評審如何使用

作者送出後下載評審 HTML，連同作品交給評審。評審先獨立重跑，再替換一個參數、輸入分布或需求。每個準則選擇 0（未展現）、1（需提示）、2（可獨立完成）、3（能解釋取捨並遷移），並附作品中的具體證據。只要仍有 0 或 1，就回傳「需要修訂」。

評審最後記錄改變了什麼、作者實際怎麼反應、重跑結果與評論，下載 JSON 交回作者匯入。後續若執行報告暴露失敗，作品狀態會回到需要修正；修訂後重新送出。

## 一手資料

1. [Google Engineering Practices: What to look for in a code review](https://google.github.io/eng-practices/review/reviewer/looking-for.html)
2. [OpenAI: Training Performance Engineer](https://openai.com/careers/training-performance-engineer-san-francisco/)
3. [AWS: Principal Engineer, Amazon Software Builder Experience](https://www.amazon.jobs/en/jobs/10587257/principal-engineer-amazon-software-builder-experience-asbx)
4. [Google SRE: Implementing SLOs](https://sre.google/workbook/implementing-slos/)
5. [NVIDIA CUDA C++ Best Practices Guide](https://docs.nvidia.com/cuda/cuda-c-best-practices-guide/)
6. [Go Race Detector](https://go.dev/doc/articles/race_detector)
7. [Rust standard library: checked integer addition](https://doc.rust-lang.org/std/primitive.i64.html#method.checked_add)

課程主線與案例於 2026-12-06 整理。職缺是當日能力對照來源；實作契約以各 lab README 和測試為準。


## 沒有既有同儕時：預約真人評審

送出本版作品後，在「作品工具」按「找真人評審」。下載「送審說明」與「本版評審頁」，先把評審規準、需求變更、英文答辯及回傳 JSON 的要求交給人選確認。附上真正的程式、原始執行輸出與所需的存取權限。

- [MentorCruise Work Review](https://mentorcruise.com/sessions/work-review/)：挑選對應工程領域的 mentor，確認回饋範圍與格式後進入 Book Session；依服務商的付款與排程流程取得預約確認。
- [Codementor code review 人選](https://www.codementor.io/search/mentors?q=code+review)：先討論範圍、固定費用與回饋方式，再建立 code review。即時答辯可從 mentor 頁的 Schedule session 查看可用時間並送出請求。

兩者是第三方付費服務。取得確認後，記下日期、時區與會議入口。會後請評審在本版 HTML 填入逐項證據、改變的條件與實際觀察，下載 JSON；回到「作品工具 → 匯入檔案」接回本版。修改作品會產生新版本，重新送出後再評。

操作來源：[Codementor code review](https://support.codementor.io/en/articles/4221761)、[Codementor scheduling](https://support.codementor.io/en/articles/4220289)、[MentorCruise Work Review](https://mentorcruise.com/sessions/work-review/)。
