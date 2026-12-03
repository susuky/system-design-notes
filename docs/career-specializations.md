# 選一條技術主線，做出別人能接手的成果

先挑一個你願意連續研究八週的問題。每週都交出可重跑的程式、量測數據或設計修訂；到了最後，請同儕當場改動一個條件，看你如何調整方向。真正的技術深度，體現在你能說清楚為什麼失敗、懂得怎麼修正假說，而且做出來的東西另一個人也接手得起來。

| 主線 | 從現有專題開始 | 這一輪的完整成果 |
|---|---|---|
| Research Engineer（研究工程師） | [研究重現](../index.html?project=capstone-research-reproduction&projectTab=learn#engineering-path) | 可受檢驗的機制假說、凍結的實驗規則、配對對照與負面結果，以及可重跑報告 |
| ML Infrastructure（機器學習基礎設施） | [平行訓練](../index.html?project=capstone-parallel-training&projectTab=learn#engineering-path) | 正確的多程序訓練、效能 trace、故障恢復流程與接手操作說明 |
| Inference Systems（推論系統） | [推論引擎](../index.html?project=capstone-inference-engine&projectTab=learn#engineering-path) | KV 記憶體管理、請求取消與排程、同品質門檻下的延遲與吞吐量取捨 |
| Post-training（模型後訓練） | [後訓練專題](../index.html?project=capstone-post-training&projectTab=learn#engineering-path) | 偏好資料、DPO 損失、保留評估、長度偏差分析與失敗切片 |
| Embedded / Real-time（嵌入式／即時系統） | [Runtime 實戰](../../data-structures-algorithms-notes/index.html?project=runtime-engineering&projectTab=learn#engineering-path)＋下方延伸作業 | 有時間界限的佇列、排程與共享資源，並用實測找出 deadline miss |

## 研究工程：把一個主張追到可被推翻

從研究重現專題的 Layer Normalization 問題出發。寫下你預期這次改動會影響哪一個機制，挑出最精簡的實驗，用來區分兩個互相競爭的解釋。原論文討論的是 normalization 位置、初始化梯度與 warm-up 之間的關係；你要找出的，是在你自己的工作負載上，哪些預測真的成立，哪些不成立。[閱讀論文](https://arxiv.org/abs/2002.04745)

這一輪要交出四樣東西：事先凍結的實驗規則（protocol）、每個 seed 的原始輸出、能重建圖表的程式，以及兩頁結論。結論裡的每個論點都要直接連回具體數字，就算某組配置完全沒改善也要留著。最後讓評審挑選新的模型深度（depth）或 seed 重跑一次，你再說明原本的主張應該保留、縮小適用範圍，還是直接撤回。

技術答辯可以這樣練習：假設評審只給你下週一半的算力，要你決定接下來做哪個實驗。你有五分鐘時間，得講清楚目前最大的不確定性在哪裡、各個選項能帶來多少資訊價值，以及什麼時候該停手。實務上，能排除掉最燒錢卻最難解釋清楚的實驗，往往比多刷一排測試分數更有價值。

## ML Infra：從數值等價走到故障與成本

起手先把單程序與多程序的輸出、loss、梯度，以及一次 optimizer 更新後的參數對齊，確認數值完全等價。接著測試各種棘手情境：不等長的 microbatch、空分片、expert 負載偏斜，還有跑到一半從 checkpoint 中止。讀 PyTorch 分散式教學文件時，建議一邊對照資料怎麼切分、每個 collective 通訊發生在哪個時間點，以及程式重啟後到底會把哪些狀態拉回來。[Distributed overview](https://docs.pytorch.org/tutorials/beginner/dist_overview.html)・[Tensor parallelism](https://docs.pytorch.org/docs/stable/distributed.tensor.parallel)

接著挑一個效能瓶頸來追，在固定工作負載下，把 trace、峰值記憶體、step time 分布跟通訊量完整留存下來。別只寫「GPU 利用率低」，而是把它拆成能被驗證的具體假說，例如小矩陣的 kernel 啟動成本太高、資料載入在等 I/O，或是卡在 collective 阻塞，然後一次只改一個地方來驗證。[PyTorch profiler](https://docs.pytorch.org/tutorials/beginner/profiler.html)

交付驗收時，找另一位工程師在沒有你從旁即時指導的情況下，親手中止訓練再重新恢復一次。看他能不能自己判斷該從哪個 checkpoint 接續、認出重複處理的資料，並知道什麼情況下該暫停擴張。只要他在哪一步卡住了，就直接把解法補進操作說明裡。

## 推論系統：把省下的資源換成使用者可感覺的改善

沿著 KV cache、scheduler 到 latency 這三項作品一路往下做，實測共享 prefix、請求中途取消、記憶體不足、EOS 結束與多租戶同時進出的各種交錯狀況。PagedAttention 解決的核心痛點，是 KV cache 動態成長帶來的記憶體碎片與共享問題；讀完論文後，動手畫出你自己實作的頁面生命週期，同時刻意找出一個會引發重複釋放（double-free）的並行交錯路徑。[PagedAttention 論文](https://arxiv.org/abs/2309.06180)

比較兩種排程策略時，記得固定相同的模型、品質門檻與輸入分布，完整報告首 token 延遲（TTFT）、逐 token 延遲（TPOT）、端到端 P50／P95／P99、請求拒絕率，以及系統的有效吞吐量。接著固定 RPS，把輸入 token 長度拉高八倍，看看原本的結論是不是立刻翻盤。調整批次參數時，可以參考 NVIDIA 的 batching 文件，對照批次等待時間跟執行效率之間的權衡。[Triton batchers](https://docs.nvidia.com/deeplearning/triton-inference-server/user-guide/docs/user_guide/batcher.html)

最後，請產品經理角色對你提一個你不喜歡的要求，例如「短請求的 P99 延遲必須減半，總吞吐量下降也沒關係」。用實際量測數據來談這筆交易的代價，給出可以試點的排程政策，讓決策者有足夠的依據做判斷。

## 後訓練：從偏好資料到能解釋的訓練結果

先在後訓練專題裡完成 DPO 損失、response mask、群組切分、配對區間估計與發布決策。這個專題會在 CPU 上實際更新有限候選答案的 policy，並刻意設計長度反轉情境來暴露品質退步。下載檔案後，執行 `python study.py --module reference --seed 173 --steps 100 --output runs/study-a` 跑過一次完整流程，之後再用你自己的 learner 實作重跑對照。

當你完成訓練系統的 primitives、training、distribution 與 research-review 後，把這套數值契約接到一個能在本機反覆重跑的小型語言模型上：

1. 建立同一 prompt 下的 preferred／rejected 回答配對。記得依照來源或題型切分訓練集與保留集，同時標記出標註者有分歧的樣本，避免把同一題的近似改寫拆進兩邊造成資料洩漏。
2. 實作 sequence log-probability，徹底測試 prompt mask、padding、EOS 以及不同長度的處理邏輯。寫一個只有兩個 token 的極簡例子，自己手算一遍後再跟程式輸出比對。
3. 實作 DPO 損失。令 `z = beta × [(policy_chosen - reference_chosen) - (policy_rejected - reference_rejected)]`，這四個輸入都是回答序列的 log-probability，而單筆損失為 `softplus(-z)`。DPO 原論文正是把偏好最佳化推導成這種二元分類損失。[DPO 論文](https://arxiv.org/abs/2305.18290)
4. 固定同一份資料、token 預算與初始模型，把 SFT baseline 跟你的 DPO 版本放在一起比對。報告裡要列出保留集合的偏好勝率、回答長度變化、各題型有沒有退步，以及調整 beta 參數後的影響。
5. 請同儕在資料裡摻入偏好翻轉的錯標樣本、內容完全相同的回答配對，還有長度異常誇張的 rejected 回答。觀察損失與梯度變化，說明哪些線索暴露了資料髒污，哪些則揭露了程式實作的 bug。

手算對照例：假設 policy 的 chosen／rejected log-probability 分別為 `-6` 與 `-8`，reference 兩者都是 `-7`，且 `beta=0.1`，算出來 `z=0.2`，損失約為 `0.5981`。把 chosen 和 rejected 對調後，`z=-0.2`，損失就會變成約 `0.7981`。把這兩組算例直接寫進單元測試，接著繼續測極端輸入下的數值穩定性。

評審一定會追問「偏好分數提升到底來自哪裡」：是因為回答變長了、語氣更討喜，還是任務真的完成得更好？這三種原因會導向完全不同的發布決策。挑一個能直接執行驗證的任務，像是檢查生成的程式碼能否通過獨立測試，把執行通過率跟偏好指標放在一起比較。你也可以搭配閱讀 InstructGPT 的資料收集與訓練流程，練習分辨示範資料、偏好比較與最終使用者任務之間的差異。[InstructGPT](https://openai.com/index/instruction-following/)

## 嵌入式與即時系統延伸：正確答案也要準時到達

從固定容量佇列與資源生命週期管理起步。設計兩個週期性任務：控制任務每 10 ms 執行一次，deadline 同樣是 10 ms；遙測任務則是每 100 ms 執行一次。這組數字是這道練習的設定條件，你可以直接在模擬器或手邊的開發板上重現。

接著跑完三組對照實驗：讓遙測任務拿著控制任務需要的 mutex 不放，往系統裡塞進中等優先序的 CPU 運算工作，最後比較開啟與關閉 priority inheritance 時的等待時間差異。FreeRTOS 官方文件詳細說明了 mutex 如何暫時拉高持有者的優先序，好讓高優先序任務儘快解除阻塞。[Intertask coordination](https://docs.aws.amazon.com/freertos/latest/userguide/inter-task-coordination.html)

量測並記錄每次任務釋放、開始執行、完成與錯過期限（deadline miss）的時間點，把中斷、臨界區與最壞輸入條件標出來。實作上要練習固定容量、無阻塞的失敗回傳、溢位保護與資源回收；至於 ISR 中必須呼叫的函式，得逐項查對 API 契約。把自己實測到最長的那次延遲與對應工作負載講清楚，才能接著推導還有哪些極端情境的時間上界尚未被測到。

最後交付一份可重播的時間線、一組保證會讓系統逾時的壓力負載、一個修正後的改善版本，以及給接手者的操作說明。讓評審隨意改動事件觸發頻率或持鎖時間，要你當場預測哪個任務會最先錯過 deadline，再用實測來驗證你的判斷。[FreeRTOS scheduling](https://github.com/FreeRTOS/FreeRTOS-Website-Content/blob/main/content/en-us/Documentation/02-Kernel/02-Kernel-features/01-Tasks-and-co-routines/04-Task-scheduling.md)

## 技術主線往 Principal 延伸

把這一輪做出來的技術成果交到另一個團隊手上。這時候你得面對他們的交付期限、既有系統包袱、維護成本與各種反對聲音，並決定哪些核心元件值得共用，哪些部分應該讓對方保留自主權。

每條技術主線最後都會接上 [Principal：協作與影響力](../index.html?project=capstone-principal-leadership&projectTab=learn#engineering-path)。挑一個真實團隊分歧或課內角色扮演情境，練習完整重述對方的考量，提出幾個可選方案並把決策權限講清楚，最後把工作交棒給接班人。你的作品必須回答三個問題：其他人因為你的工作做出了什麼更好的決策？哪一個實驗或觀察結果推翻了你原本的假設？當你抽身離開後，這套系統怎麼繼續運作？

在「作品與評審」頁籤完成自我檢查後，把評審頁下載下來。評審會逐項填入佐證資料、臨時改動一個條件來考驗你，再把答辯紀錄與採用觀察回傳給你。匯入回饋後，優先修訂那些標記需要補充提示的項目；修改作品時系統會保留較早版本的評審紀錄，等你改好新版後就可以重新送審。
