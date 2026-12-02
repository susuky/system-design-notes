# 選一條技術主線，做出別人能接手的成果

先選一個你願意連續研究八週的問題。每週交出可以重跑的程式、量測或設計修訂，最後請同儕改一個條件，當場看你如何調整。技術主線的深度，來自你能解釋失敗、修正假說，並讓另一個人用得起來。

| 主線 | 從現有專題開始 | 這一輪的完整成果 |
|---|---|---|
| Research Engineer（研究工程師） | [研究復現](../index.html?project=capstone-research-reproduction&projectTab=learn#engineering-path) | 一個可反駁的機制假說、凍結實驗規則、配對結果、負面結果與可重跑報告 |
| ML Infrastructure（機器學習基礎設施） | [平行訓練](../index.html?project=capstone-parallel-training&projectTab=learn#engineering-path) | 正確的多程序訓練、效能 trace、故障恢復與接手操作說明 |
| Inference Systems（推論系統） | [推論引擎](../index.html?project=capstone-inference-engine&projectTab=learn#engineering-path) | KV 記憶體、取消與排程、品質相同時的延遲／吞吐取捨 |
| Post-training（模型後訓練） | [後訓練專題](../index.html?project=capstone-post-training&projectTab=learn#engineering-path) | 偏好資料、DPO 損失、保留評估、長度偏差與失敗切片 |
| Embedded / Real-time（嵌入式／即時系統） | [Runtime 實戰](../../data-structures-algorithms-notes/index.html?project=runtime-engineering&projectTab=learn#engineering-path)＋下方延伸作業 | 有時間界限的佇列、排程與共享資源，並用實測找出 deadline miss |

## 研究工程：把一個主張追到可被推翻

從研究復現專題的 Layer Normalization 問題開始。寫出你預期改動影響哪一個機制，再選最少的實驗區分兩個競爭解釋。原論文討論 normalization 位置、初始化梯度與 warm-up 的關係；你要找的是在自己的工作負載上，哪些預測成立。[閱讀論文](https://arxiv.org/abs/2002.04745)

這一輪交四樣東西：凍結的 protocol、每個 seed 的原始輸出、能重建圖表的程式，以及兩頁結論。結論逐一連到數字；沒有改善的配置也保留。讓評審選新的 depth 或 seed 重跑，再說明原主張要保留、縮小還是撤回。

技術答辯可以這樣練：評審只給你下週一半的算力，要求你選下一個實驗。你有五分鐘說清主要不確定性、各選項的資訊價值與停止條件。能先排除最貴卻最難解釋的實驗，通常比再增加一排分數更有價值。

## ML Infra：從數值等價走到故障與成本

先對齊單程序與多程序的輸出、loss、梯度及一次 optimizer 更新。再測不等長 microbatch、空分片、expert 偏斜與 checkpoint 中止。讀 PyTorch 的分散式教學時，逐一對照資料如何切分、哪個 collective 發生在哪裡，以及哪些狀態跟著程序恢復。[Distributed overview](https://docs.pytorch.org/tutorials/beginner/dist_overview.html)・[Tensor parallelism](https://docs.pytorch.org/docs/stable/distributed.tensor.parallel)

選一個效能瓶頸，保留固定工作負載下的 trace、峰值記憶體、step time 分布與通訊量。把「GPU 利用率低」改寫成可以驗證的假說，例如小矩陣的啟動成本、資料等待或 collective 阻塞。接著用一個改動測試它。[PyTorch profiler](https://docs.pytorch.org/tutorials/beginner/profiler.html)

交付時，讓另一位工程師在沒有你即時指導的情況下中止並恢復一次工作。看他能否決定從哪個 checkpoint 繼續、辨識重複資料，並知道何時暫停擴張。把他卡住的位置修進操作說明。

## 推論系統：把省下的資源換成使用者可感覺的改善

沿著 KV cache → scheduler → latency 三項作品走。測試共享 prefix、請求取消、記憶體不足、EOS 與不同租戶同時進出。PagedAttention 的出發點是 KV cache 的動態成長、碎片與共享；讀完後，畫出自己實作的頁面生命週期，再找一個會造成重複釋放的交錯。[PagedAttention 論文](https://arxiv.org/abs/2309.06180)

用相同模型、相同品質門檻與相同輸入分布，比較兩種排程。報告首 token 延遲、逐 token 延遲、端到端 P50／P95／P99、拒絕率與有效吞吐。固定 RPS 後再把輸入 token 長度提高八倍，看結論是否改變。NVIDIA 的 batching 文件可用來比較批次等待與執行效率的設定。[Triton batchers](https://docs.nvidia.com/deeplearning/triton-inference-server/user-guide/docs/user_guide/batcher.html)

最後請產品角色提出一個你不喜歡的要求，例如「短請求的 P99 必須減半，接受總吞吐下降」。用量測談代價，提供可試點的政策，並讓對方有足夠資訊做決定。

## 後訓練：從偏好資料到能解釋的訓練結果

先在後訓練專題完成 DPO 損失、response mask、群組切分、配對區間與發布決策。專題會在 CPU 上實際更新有限候選答案的 policy，並用長度反轉情境暴露品質退步。下載後執行 `python study.py --module reference --seed 173 --steps 100 --output runs/study-a` 觀察完整流程，再用自己的 learner 實作重跑。

完成訓練系統的 primitives、training、distribution 與 research-review 後，把這份數值契約接到一個可在本機反覆重跑的小型語言模型：

1. 建立同一 prompt 下的 preferred／rejected 回答配對。按來源或題型切分訓練與保留集合，標出分歧標註，避免把同一題的近似改寫分到兩邊。
2. 實作 sequence log-probability，測試 prompt mask、padding、EOS 與不同長度。寫一個只有兩個 token 的例子，手算後再和程式比較。
3. 實作 DPO 損失。令 `z = beta × [(policy_chosen - reference_chosen) - (policy_rejected - reference_rejected)]`，四個輸入都是回答序列的 log-probability；單筆損失為 `softplus(-z)`。DPO 原論文將偏好最佳化寫成這種分類損失。[DPO 論文](https://arxiv.org/abs/2305.18290)
4. 固定資料、token 預算與初始模型，比較 SFT baseline 和你的 DPO 版本。報告保留集合的偏好表現、回答長度、各題型退步，以及 beta 改變後的結果。
5. 請同儕加入偏好翻轉、相同回答配對與超長 rejected 回答。追蹤損失與梯度，解釋哪些例子暴露了資料問題、哪些揭露實作錯誤。

手算例：policy 的 chosen／rejected log-probability 為 `-6、-8`，reference 都是 `-7`，`beta=0.1`，則 `z=0.2`，損失約 `0.5981`。交換 chosen 和 rejected 後，`z=-0.2`，損失約 `0.7981`。把這兩例寫進測試，再測極端值的數值穩定性。

評審要追問「偏好提升來自哪裡」：答案更長、風格更討喜、任務真的完成得更好，會導向不同決策。選一個可直接執行驗證的任務，例如程式是否通過獨立測試，再和偏好指標一起比較。閱讀 InstructGPT 的資料收集與訓練流程，練習區分示範資料、偏好比較與最終使用者任務。[InstructGPT](https://openai.com/index/instruction-following/)

## 嵌入式與即時系統延伸：正確答案也要準時到達

從固定容量佇列與資源生命週期開始。設計兩個週期任務：控制任務每 10 ms 執行一次，deadline 也為 10 ms；遙測任務每 100 ms 執行一次。這些數字是本練習的條件，你可以在模擬器或手邊開發板上重現。

完成三次實驗：讓遙測持有控制任務需要的 mutex；插入中等優先序的 CPU 工作；再比較有無 priority inheritance 的等待時間。FreeRTOS 文件說明 mutex 如何暫時提高持有者的優先序，讓高優先序任務儘快解除等待。[Intertask coordination](https://docs.aws.amazon.com/freertos/latest/userguide/inter-task-coordination.html)

量測每次釋放、開始、完成與 deadline miss，並標出中斷、臨界區與最壞輸入。練習固定容量、無阻塞的失敗回傳、溢位處理與資源回收；ISR 中需要的操作則逐項查對 API 契約。先把發生過的最長延遲與其工作負載說清楚，再推導還有哪些尚未涵蓋的時間上界。

交付一份可重播的時間線、一組會超時的負載、一個改善版本，以及給接手者的操作說明。讓評審改變事件頻率或持鎖時間，要求你預測哪個任務最先錯過期限，再實際驗證。[FreeRTOS scheduling](https://github.com/FreeRTOS/FreeRTOS-Website-Content/blob/main/content/en-us/Documentation/02-Kernel/02-Kernel-features/01-Tasks-and-co-routines/04-Task-scheduling.md)

## 技術主線往 Principal 延伸

把這輪技術成果交給另一個團隊使用。你要處理他們的期限、既有系統、維護成本和反對意見，決定哪些部分值得共用、哪些應讓對方保留自主權。

每條主線都接上 [Principal：協作與影響力](../index.html?project=capstone-principal-leadership&projectTab=learn#engineering-path)。選一場真實分歧或課內角色扮演，練習重述對方的考量、提出可選方案、談清決策權，再把工作交給接班人。作品要回答三個問題：其他人因此做出什麼更好的決策？哪個結果推翻了你的原假設？你離開現場後，工作如何繼續？

在「作品與評審」完成自查後，下載評審頁。評審會逐項填入證據、臨時改變一個條件，再回傳答辯與採用觀察。匯入回饋後，先修訂需要提示的項目；修改作品會保留較早版本的回饋，新的版本重新送審。
