window.EngineeringData={"course":"sd","modules":[{"id":"raft-kv","title":"三行程 Raft 與故障恢復","subtitle":"選舉、持久化、網路隔離與線性一致讀取","level":"Senior → Staff","minutes":180,"prerequisites":["一致性與複寫概念","HTTP 與作業系統行程","Python 基礎"],"outcomes":["實作並解釋投票資格、日誌新舊比較與目前任期提交規則","在真實的行程故障與網路隔離後，檢查共同已提交前綴是否一致","運用多數派屏障提供線性一致的讀取保證","把系統不變量、故障案例與設計取捨整理成可審查的工程作品"],"commands":["python test_raft.py","python cluster.py demo","python test_exercises.py","python test_exercises.py --reference","python cluster.py serve --directory runtime"],"references":[{"title":"Raft 原始論文：Figure 2、§5.4、§8","url":"https://raft.github.io/raft.pdf"},{"title":"Raft 官方互動與進階資料","url":"https://raft.github.io/"},{"title":"Python subprocess 文件","url":"https://docs.python.org/3/library/subprocess.html"}],"exercises":[{"id":"raft-freshness","title":"較長的日誌能當選嗎？","prompt":"本機最後一筆日誌是 term=3, index=2，候選人則是 term=2, index=100。如果本機在這個任期還沒投過票，該不該投給它？請列出比較順序。","hint":"先比較哪一方的任期更新；只有在任期相同時，才比誰的日誌較長。","answer":"應該拒絕。比較 (lastLogTerm, lastLogIndex) 的字典順序時，(2, 100) 小於 (3, 2)。較長的舊任期後綴很可能全部都還沒提交。"},{"id":"raft-old-term","title":"三份副本還不能直接提交？","prompt":"三節點叢集的 leader 目前位於 term=4，而某一筆 term=3 的項目已經複製出三份。leader 可以只憑副本數量就直接把 commitIndex 推到該項目嗎？要怎麼讓這個前綴安全提交？","hint":"檢查直接計數規則裡的任期限制，想想新 leader 上任後的 no-op 項目有什麼作用。","answer":"直接計數的候選項目必須屬於目前任期（term=4）。新 leader 必須先複寫並提交一筆屬於 term=4 的項目（例如 no-op），位於它之前的舊日誌才能跟著往前推進，這樣後續選舉與 leader completeness 的安全性推理才會成立。"},{"id":"raft-stale-read","title":"舊 leader 有資料，能回覆讀取嗎？","prompt":"A 被隔離時本地還留著 x=7；B 與 C 選出新 leader 後成功寫入 x=8。如果客戶端這時向 A 讀取 x，你的實作會怎麼處理？","hint":"本地記錄的 role 和本地記憶體裡的數值都可能已經過時。","answer":"讀取前必須先確認目前領導權並等待已提交狀態。這套實作會透過日誌屏障取得多數派確認後才回覆；被隔離的 A 湊不齊多數，最後會逾時。進一步的改進方向是採用 ReadIndex，搭配任期檢查與 applied-index 條件來省下每次讀取的日誌寫入。"},{"id":"raft-timeout","title":"逾時後重送會寫兩次嗎？","prompt":"客戶端送出扣庫存請求後發生逾時，此時 leader 可能已經提交成功，只是回覆封包遺失了。請設計重試契約與驗收方式。","hint":"把「業務操作識別」和「網路重試次數」拆開來處理。","answer":"同一筆操作重試時必須沿用相同的 request_id 與內容；狀態機會保存第一次執行的結果，就算日誌出現重複項目也不會再次套用，新的操作則使用新的 ID。驗收測試應該在交易提交後刻意切換 leader 再重送，核對系統確實回傳原操作的索引，並在整個叢集關機重啟後確認結果依然保留。"},{"id":"raft-scale","title":"三節點改五節點的代價","prompt":"三節點與五節點叢集各自能容忍幾個節點失效？每次提交又分別需要幾份確認？增加節點後，要用哪一個實驗決定是否值得？","hint":"把容錯數量與寫入延遲分開計算。","answer":"三節點提交需要 2 份確認，可容忍 1 個節點失效；五節點提交需要 3 份確認，可容忍 2 個節點失效。驗證時應該在相同流量下，調整慢速磁碟與網路延遲條件，實測提交的 p99 延遲、吞吐量與故障恢復時間；多出的副本提升了容錯能力，但多數派的順序統計與額外複寫成本也會改變寫入效能。"}],"checkpoints":[{"id":"raft-rules","title":"寫出協定判準","deliverable":"完成 exercises.py 與三個反例推演","criteria":["python test_exercises.py 全部通過","能正確比較最後一筆日誌的任期與索引","能解釋目前任期提交限制，以及四節點叢集的多數派邊界"]},{"id":"raft-failure","title":"重現分區與恢復","deliverable":"一次 demo 的事件時間線與三份節點狀態比較","criteria":["少數分區的寫入與讀取都沒有回傳成功","多數分區能選出新 leader 並提交新值","網路恢復後，三個節點的共同已提交前綴一致"]},{"id":"raft-regression","title":"抓出破壞安全性的改動","deliverable":"一個刻意製造的錯誤、一個會失敗的測試，以及修復後的輸出","criteria":["新增的測試能對應到具體的協定反例","並行送出的 24 筆寫入會收斂成單一提交順序","leader 崩潰或整個叢集重啟後，已成功回覆的資料依然保留"]},{"id":"raft-review","title":"提出下一個設計變更","deliverable":"針對 ReadIndex、snapshot、批次寫入磁碟或成員異動的設計審查","criteria":["明確列出受影響的不變量與儲存邊界","附上可以實際重現的故障測試","另一位工程師能照著步驟重做，並給出具體的審查回饋"]}]},{"id":"production-service","title":"上線、觀測與值班演練","subtitle":"從慢請求追出依賴瓶頸，驗證系統回復與發布決策","level":"Mid → Principal","minutes":150,"prerequisites":["HTTP 與服務部署基礎","百分位數與基本統計","可用性與 SLO 概念"],"outcomes":["從客戶端成功率與延遲出發，定義可執行的 SLI","結合真實負載測試與故障注入，精準定位變慢的依賴","掌握 metrics cardinality 控制與 trace context propagation","完成服務回復演練、canary gate 判斷與跨團隊值班權責設計"],"commands":["python test_service.py","python drill.py --output drill-output","python test_exercises.py","python test_exercises.py --reference","python service.py --port 8090","python export_traces.py --file drill-output/traces.jsonl"],"references":[{"title":"Google SRE：Alerting on SLOs","url":"https://sre.google/workbook/alerting-on-slos/"},{"title":"OpenTelemetry：Traces","url":"https://opentelemetry.io/docs/concepts/signals/traces/"},{"title":"OTLP 規格","url":"https://opentelemetry.io/docs/specs/otlp/"},{"title":"Collector 設定","url":"https://opentelemetry.io/docs/collector/configuration/"},{"title":"Google SRE：Canarying Releases","url":"https://sre.google/workbook/canarying-releases/"}],"exercises":[{"id":"slo-budget","title":"錯誤額度還剩多少？","prompt":"SLO 為 99%，在觀測期間的 10,000 次請求中，有 40 次回傳 503，另有 160 次雖然回傳 HTTP 200 卻超過延遲門檻。請計算這段期間的 SLI、允許的壞事件數、剩餘錯誤額度與 burn rate。","hint":"回傳成功但超過延遲門檻的慢請求，同樣算在壞事件裡。","answer":"壞事件總計 200 次，因此 SLI = 9,800 / 10,000 = 98%。99% SLO 允許 100 次壞事件，目前剩餘額度為 −100，burn rate 則是 (200 / 10,000) / (1 − 0.99) = 2。"},{"id":"slo-recovery","title":"長窗口仍紅，要繼續 page 嗎？","prompt":"目前一小時窗口的 burn rate 是 20，五分鐘窗口的 burn rate 降到 1，而雙窗口告警門檻設為 14.4。現在還需要觸發 page 嗎？值班人員接下來該做什麼？","hint":"短窗口的作用是確認目前是否還處於快速消耗額度的進行式。","answer":"在這個雙窗口條件下不需要再發 page，因為短窗口已經降到 14.4 以下。不過仍要保留事故追蹤，確認新進流量的表現已經恢復，並補完根因分析與改善行動，避免同一個已止血的事件重複叫醒值班人員。"},{"id":"slo-load","title":"兩個 worker 怎麼越測越慢？","prompt":"壓測設定每秒送出 30 次請求、每次依賴耗時 180 ms，但 load generator 只開了 2 個 worker。請估算系統需要的平均並行數，並解釋為什麼只從請求真正送出才開始計時會造成誤判。","hint":"套用 Little's Law：L = λW。","answer":"平均需要約 5.4 個並行請求才能消化這波流量，只有 2 個 worker 的處理能力追不上排定的到達率，排隊只會一路變長。如果只從真正送出請求那一刻才計時，就會漏掉請求在壓測器裡面排隊等待的時間，因此本工具會從預定發送時間就開始計算 elapsed_ms。"},{"id":"slo-trace","title":"Trace 很短，客戶卻很慢","prompt":"客戶端量到的 p99 延遲高達 600 ms，但服務端的 GET /quote span 只有約 20 ms，price.lookup 也只有 10 ms。你會先從哪三個方向追查？","hint":"除了服務內部處理時間，請求從壓測器排程送到服務前，以及回應離開服務後，還可能卡在哪些地方？","answer":"先排查這三個地方：壓測器本身的排程等待與 worker 佇列、TCP 連線建立與網路傳輸等待，以及回應傳送或代理層的排隊延遲。請用同一組 trace ID 對照客戶端與服務端的時間差，再比較 offered RPS 與實際完成耗時，千萬別急著把 600 ms 全算在 10 ms 的價格依賴頭上。"},{"id":"slo-canary","title":"兩次都成功的 canary","prompt":"baseline 的成功率是 99.5%，新的 canary 版本目前只跑了 2 次請求且全部成功。這時該擴大發布嗎？如果總體指標通過，但付費客戶切片卻變差了又該怎麼辦？","hint":"別急著看整體平均值，先檢查樣本數夠不夠、各個使用者分群的表現如何。","answer":"必須先累積足夠的 canary 流量並涵蓋主要請求型態，才能評估放行。練習裡的 gate 至少要求 100 次樣本、達到 SLO 且不比 baseline 差；實際發布時更要依預期可偵測的差異幅度來設定觀測樣本量。一旦發現重要的付費切片出現指標退化，就要立刻停止擴大發布，回頭檢查該切片的異常原因並準備回復。"}],"checkpoints":[{"id":"slo-contract","title":"寫出 SLI 與告警","deliverable":"完成 exercises.py 與一頁式的 SLO 定義","criteria":["好事件與分母的定義具體明確，沒有模糊空間","完整處理慢速 200、503 錯誤、逾時與無流量四種情境","雙窗口的回復判斷行為通過測試驗證"]},{"id":"slo-diagnose","title":"追出慢請求","deliverable":"baseline、incident、recovery 實驗結果與三條代表性 trace","criteria":["能透過 trace ID 把客戶端與服務端的觀測紀錄串起來","能清楚辨認「依賴延遲」與「壓測器排隊」的差異","回復設定後用新打入的流量驗證系統真的恢復"]},{"id":"slo-deploy","title":"演練部署與觀測匯出","deliverable":"服務啟動／回復步驟與 OTLP 接收端的驗證結果","criteria":["服務行程可以順利停止並重新啟動","匯出的 OTLP 資料包含正確的父子 span 關係與 service.name","能說明健康檢查端點與業務 SLI 在維運上的不同用途"]},{"id":"slo-review","title":"主持一次事故與發布審查","deliverable":"事故時間線、canary gate 條件與跨團隊權責決策","criteria":["報告中的數字都能直接對回實驗輸出","為重要使用者切片訂出明確的驗收條件","每項改善措施都有明確負責人、可執行實驗與通過門檻"]}]},{"id":"ml-systems","title":"從反向傳播到分散式訓練","subtitle":"親手訓練、做消融、找效能熱點，並驗證多行程梯度更新","level":"Senior → Staff / AI Engineer","minutes":360,"prerequisites":["Python 函式與類別基礎","微積分鏈式法則、向量與矩陣乘法","訓練、驗證與測試集的用途與區分"],"outcomes":["寫出會正確累加共享路徑的 scalar autograd，並通過數值梯度檢查","用固定資料切分與 paired seeds 比較表示能力帶來的實際收益","訓練因果 Transformer，驗證前綴輸出完全不受未來 token 影響","透過 CPU／CUDA trace、tokens/s 與記憶體用量決定效能調校順序","啟動真實 DDP 行程對照中央 SGD 更新，並估算 collective 通訊成本","交付可重跑的實驗報告，並回應同儕提出的反例挑戰"],"commands":["python test_core.py","python autograd.py","python experiment.py --quick","python check_exercises.py --solution starter","python test_torch.py","python tiny_transformer.py --device cpu --steps 180 --ablate","python profile_model.py --device cpu --batch 32","python ddp_lab.py --world 2","python train_text.py --steps 120","python test_text.py"],"references":[{"title":"PyTorch Autograd mechanics","url":"https://docs.pytorch.org/docs/stable/notes/autograd.html"},{"title":"PyTorch Reproducibility","url":"https://docs.pytorch.org/docs/stable/notes/randomness.html"},{"title":"Attention Is All You Need","url":"https://arxiv.org/abs/1706.03762"},{"title":"PyTorch Profiler","url":"https://docs.pytorch.org/tutorials/recipes/recipes/profiler_recipe.html"},{"title":"Scaled Dot Product Attention","url":"https://docs.pytorch.org/tutorials/intermediate/scaled_dot_product_attention_tutorial.html"},{"title":"Distributed Data Parallel","url":"https://docs.pytorch.org/tutorials/intermediate/ddp_tutorial.html"},{"title":"torch.distributed","url":"https://docs.pytorch.org/docs/stable/distributed.html"}],"exercises":[{"id":"shared-gradient","title":"沿兩條路傳梯度","prompt":"已知 x=3、t=x*x、L=t*t+t。請算出 dL/dx，並解釋如果把程式碼裡的 += 錯寫成 = 會發生什麼問題。","hint":"算出 dL/dt 之後，分別沿著 t=x*x 的兩條邊往回傳遞並相加。","answer":"dL/dt = 2*9+1 = 19；接著沿著 t=x*x 的兩條邊各傳回 19*3 = 57，相加得到 dL/dx = 114。若寫成直接賦值（=），第二條路徑就會把第一條的梯度貢獻覆蓋掉。"},{"id":"stable-loss","title":"大 logits 的交叉熵","prompt":"當 z=1000、label=0 時，為什麼直接計算 log(1+exp(z)) 會出錯？請寫出能保持有限且數值穩定的形式。","hint":"把較大的指數提出來，讓真正送進 exp 的參數保持在 0 以下。","answer":"因為 exp(1000) 會直接溢位。改寫成 softplus(z) = max(z,0) + log1p(exp(-abs(z)))，再計算 BCE = softplus(z) - label*z；在這個例子裡結果約等於 1000、梯度約為 1，完全不會溢位。"},{"id":"split-leakage","title":"反向序列洩漏","prompt":"如果訓練集裡有 (3,11)，驗證集裡卻出現 (11,3)，這對交替序列任務的評估會造成什麼偏差？應該怎麼切分才對？","hint":"把順序對調之後，模型其實看過同一組配對了嗎？","answer":"模型在訓練時已經見過同一組配對的另一種順序，驗證分數就會偏向死記配對而虛高。正確做法是先依排序後的無序 pair 分組，再把整組一起切進 train、validation 或 test。"},{"id":"future-leakage","title":"檢查因果性","prompt":"兩筆序列的前 3 個 token 完全相同、從第 4 個開始不同。正常情況下，模型的哪一段輸出應該完全一致？又要怎麼用梯度進一步驗證？","hint":"想一想第 i 個 causal output 最多只能依賴哪些位置。","answer":"前 3 個位置的輸出 logits 必須完全相同。如果要用梯度驗證，可以對第 i 個輸出求導，所有 j>i 位置的 input gradient 都必須等於 0。"},{"id":"paired-ablation","title":"解讀五個 seeds","prompt":"加了一項新功能後，五個 seeds 裡只有一個大幅進步，其餘四個都持平或退步。下一個實驗該怎麼設計？","hint":"把相同 seed 的兩組結果成對比較，檢查改善是不是只來自不穩定的初始化。","answer":"先把所有 seeds 的成對差值、平均值與離散程度完整列出來，再追查學習曲線和失敗切片。確認不穩定的根源後，在固定資料與計算預算的前提下測試單一針對性改動，最後重跑全部五個 seeds 驗證。"},{"id":"ddp-weighting","title":"不等量的 rank 資料","prompt":"兩個 ranks 分別分到 3 筆與 5 筆資料，DDP 會對各自的 local mean gradients 取平均。兩邊的 loss 各自該乘上多少倍數，才能對齊全體 8 筆資料的平均值？","hint":"目標是讓每一筆樣本在最終平均梯度裡占到的係數都剛好是 1/8。","answer":"rank 0 的 loss 乘上 2*3/8 = 0.75，rank 1 乘上 2*5/8 = 1.25。這樣 DDP 再把兩邊梯度除以 2 取平均後，每一筆樣本的權重就剛好都是 1/8。"},{"id":"ring-budget","title":"四張 GPU 的通訊預算","prompt":"面對 400 MiB 的梯度、4 個 ranks、100 Gbit/s 鏈路頻寬與每輪 5 μs 延遲，每個 rank 要傳送多少資料量？理想情況下 ring 通訊需要多久？","hint":"reduce-scatter 與 all-gather 兩階段合計共有 2(N-1) 輪；每個 rank 傳送量為 2(N-1)S/N，換算頻寬時記得把 Gbit/s 除以 8。","answer":"每個 rank 需要傳送 600 MiB。頻寬傳輸耗時約 50.331648 ms，加上延遲 0.03 ms，總通訊時間約為 50.361648 ms。"},{"id":"profile-decision","title":"GPU 比 CPU 慢時怎麼查","prompt":"小 batch 的 CUDA step 比 CPU 還要慢，打開 trace 看到滿滿的短小 kernel 與大片空檔。請挑出兩個成本最低的實驗來區分瓶頸原因。","hint":"維持數值任務不變，分別嘗試改變「單次計算量大小」以及「kernel 啟動次數」。","answer":"第一個實驗是放大 batch size，比較 tokens/s 與峰值記憶體的變化；第二個是把 manual attention 換成 SDPA，先通過數值一致測試，再比較 kernel 次數與 step time。量測 CUDA 時間前務必先 warm up，並在計時前後同步裝置。"}],"checkpoints":[{"id":"gradients","title":"修好梯度與遮罩","deliverable":"starter.py 與六項行為檢查的執行結果","criteria":["乘法鏈式法則正確處理負數、0 與 upstream gradient","因果遮罩能阻擋未來權重，遇到大 logits 時依然保持數值有限","能手算驗證共享節點的 114 梯度，並說清楚 += 的用途"]},{"id":"ablation","title":"完成五種種子的消融","deliverable":"ablation.json、核心假設、成對差值與失敗樣本分析","criteria":["固定 train、validation 與 test 的資料 ID，並嚴格只看 validation 選設定","完整回報五個 seeds 的表現、平均值與離散程度","設計一個會讓改善效果失效的資料條件並實際跑出測試結果"]},{"id":"transformer","title":"訓練因果 Transformer","deliverable":"三個 seeds 的 attention 與 no_attention 對照比較和測試結果","criteria":["確實維持 token pair 與反向 pair 在同一切分的分組規則","能說明為什麼第一個位置不列入評分","前綴輸出完全不受未來 token 影響，且未來輸入的梯度為 0","模型從 checkpoint 重新載入後預測結果保持一致","文字語料以整篇文件為單位切分，checkpoint 續訓與連續訓練的參數完全對齊"]},{"id":"profiling","title":"找出實際效能熱點","deliverable":"至少兩種 batch size 的 trace、step time、tokens/s 與記憶體比較","criteria":["warm up 與 CUDA 裝置同步的位置擺放正確","明確點出前三個 self-time 熱點與背後的瓶頸原因","每次改動都先驗證數值正確性，再比較效能與記憶體變化"]},{"id":"distributed","title":"對齊分散式與中央更新","deliverable":"DDP 各 rank 報告、中央模型參數誤差與 ring 通訊成本推導","criteria":["真實啟動 2 或 4 個行程時，各 rank 的最終參數完全一致","全資料 SGD 與 DDP 之間的參數差異落在測試容許值內","能正確推導出不等量 rank 的 loss 加權係數","能解釋增加 ranks 數量後，計算與通訊耗時各自的消長趨勢"]},{"id":"review","title":"完成一次同儕實驗審查","deliverable":"report.md、審閱者提出的反例，以及修正後的重跑結果","criteria":["審閱者能照著指令重跑實驗，並得到一致的結論","至少一項假設實際接受反例挑戰，必要時限縮設計的採用條件","下一個實驗已寫明主要指標、運算預算與預期推動的決策"]}]},{"id":"capstone-inference-engine","title":"從 KV 分頁寫出連續批次推論引擎","subtitle":"實作記憶體、排程、ragged attention 與延遲量測","level":"Staff / Frontier AI Systems","minutes":480,"prerequisites":["完成 research-stack 的 causal attention 與 KV cache","Python、矩陣運算及 PyTorch 2.0 以上"],"outcomes":["讓不同長度請求的輸出對齊完整重算 oracle","完成分頁配置、釋放、取消與容量准入","量測 TTFT、TPOT、完成率與實際執行時間"],"commands":["Copy-Item starter.py learner.py","python evaluate.py --module learner --seed 71 --report serving-result.json","python benchmark.py --module learner --requests 12 --repeats 5 --output latency.json","python test_project.py"],"references":[{"title":"PagedAttention 原始論文","url":"https://arxiv.org/abs/2309.06180"},{"title":"vLLM 原始碼","url":"https://github.com/vllm-project/vllm"}],"exercises":[{"id":"kv-budget","title":"8K context 需要多少 KV","prompt":"在 32 層、8 個 KV heads、head_dim=128、fp16 的設定下，8192 tokens 需要多少 KV bytes？","hint":"先算出單一 token 的記憶體用量，再乘上總長度。","answer":"每個 token 需要 2×32×8×128×2=131072 bytes；8192 tokens 共需 1073741824 bytes，也就是 1 GiB。"},{"id":"ragged-mask","title":"一列 padding 為何污染結果","prompt":"若一個 batch 的 cache 長度為 [1,5,3]，你把 padding 的 logits 設成 0 再做 softmax，第一個請求會發生什麼事？","hint":"別忘了 exp(0)=1 還是帶有權重。","answer":"第一個請求會把機率分配到四個無效位置，進而稀釋有效 value 的權重。正確做法是在 softmax 前把無效位置設成負無限大。"},{"id":"reservation","title":"實體空頁與未來承諾","prompt":"池子總共 8 頁、B=4；請求 A 的 prompt=5、max_new=8，目前實際占 2 頁；請求 B 的 prompt=2、max_new=3，目前實際占 1 頁。此時最多還能對新請求承諾幾頁？","hint":"先分別算出兩筆請求各自的最大 cache extent。","answer":"A 必須保留 ceil(12/4)=3 頁，B 必須保留 ceil(4/4)=1 頁，所以剩餘可承諾額度為 4 頁。雖然實體空間還有 5 個空頁，但這不代表可以對外承諾 5 頁。"},{"id":"fairness","title":"短請求持續插隊","prompt":"掃描可容納的請求時，如果短請求不斷湧入，導致長請求一直放不進 batch，排程該怎麼改？","hint":"吞吐量與等待時間上界要一起評估。","answer":"可以加入等待老化機制、保留即將釋出的額度，或是限制短請求插隊的次數。調整時要一併比較長請求的 TTFT、整體 tokens/s 與完成率。"},{"id":"prefix-fork","title":"兩個分支共用半頁","prompt":"兩個請求共用最後一個還沒填滿的 prefix 頁，現在同時各自追加不同的 token，要怎麼確保結果互不干擾？","hint":"直接原地寫入會改變另一個分支讀到的內容。","answer":"已經填滿且不會變動的頁可以靠引用計數共用；要寫入的部分頁則先做 copy-on-write，再各自更新 block table。當其中一個分支取消時，只要遞減引用計數就好。"}],"checkpoints":[{"id":"cache","title":"完成分頁 KV 記憶體","deliverable":"learner.py、配置與租戶隔離測試","criteria":["跨頁追加寫入與讀回內容一致","頁面釋放後能重新配置，且仍存活的請求內容不會被蓋掉","容量不足失敗時，不會破壞已經配置好的內容"],"reviewChallenges":[{"prompt":"兩個請求共用同一個 prefix，其中一個取消後，另一個接著擴張 KV。","questions":["請追蹤引用計數與頁面生命週期，證明取消操作不會破壞存活請求的資料。"]},{"prompt":"池子故意只留一頁空間，這時再送入一個需要兩頁的新請求。","questions":["請提出原子配置或失敗回滾策略，並驗證配置失敗後不會發生頁面遺失。"]}]},{"id":"scheduler","title":"完成動態請求生命週期","deliverable":"serving-result.json 與工作負載","criteria":["完整重算與連續批次輸出的結果逐 token 一致","EOS、取消、動態抵達與超額拒絕都符合介面契約","所有請求結束後，全部頁面都能確實歸還"],"reviewChallenges":[{"prompt":"長請求只占總請求數的 5%，卻吃掉了六成的 token 數。","questions":["比較 FCFS 與 token 配額策略，實測並說明誰被延後、誰的延遲獲得改善。"]},{"prompt":"請求完成、主動取消與新請求抵達剛好發生在同一個排程 tick。","questions":["畫出這個 tick 的事件處理順序，核對輸出、頁面釋放與租戶隔離是否正確。"]}]},{"id":"latency","title":"用同一負載驗證效能假說","deliverable":"latency.json 與兩個方案比較","criteria":["量測流程保留 warmup 與多次重複實測","同時比較 TTFT、TPOT、tokens/s 與完成率","能解釋頁大小與工作負載比例改變後的實測差異"],"reviewChallenges":[{"prompt":"改動之後平均延遲降低了，但短請求的 P99 卻暴增一倍。","questions":["先把 prefill、decode 與排隊等待時間拆開來看，再決定下一個驗證實驗。"]},{"prompt":"客戶端把輸入長度一口氣拉高八倍，輸出長度則維持不變。","questions":["你原本的效能假說中哪個假設會最先失效？請在相同品質門檻下重測。"]}]}]},{"id":"capstone-parallel-training","title":"親手拆解 TP、PP、EP 與故障續訓","subtitle":"兩個真實程序對照完整模型的前向、梯度與恢復結果","level":"Staff / Frontier AI Research Engineer","minutes":600,"prerequisites":["完成 research-stack 的梯度與分散式實驗","矩陣乘法、反向傳播與 PyTorch 2.0 以上"],"outcomes":["推導並實作 tensor parallel 在前向與反向傳播的通訊邏輯","驗證不等長 microbatch 與有效 token 權重的梯度累積","跨 rank 派送 expert tokens 並依原順序還原結果","在真實程序故障中斷後恢復一模一樣的參數與 optimizer 狀態"],"commands":["Copy-Item starter.py learner.py","python evaluate.py --module learner --seed 71 --report parallel-result.json","python train.py --module learner --steps 8 --checkpoint run.pt --report train-result.json","python test_recovery.py --module learner"],"references":[{"title":"Megatron-LM","url":"https://arxiv.org/abs/1909.08053"},{"title":"GPipe","url":"https://arxiv.org/abs/1811.06965"},{"title":"Switch Transformers","url":"https://jmlr.org/papers/v23/21-0998.html"},{"title":"PyTorch distributed","url":"https://docs.pytorch.org/docs/stable/distributed.html"},{"title":"torchrun 多節點啟動","url":"https://docs.pytorch.org/docs/stable/elastic/run.html"}],"exercises":[{"id":"tp-backward","title":"哪個方向需要 all-reduce","prompt":"W1 按欄、W2 按列各切成兩份，兩個 rank 都算出相同的 loss。請問 column 的輸入與 row 的輸出各在哪個方向加總？","hint":"兩邊的 loss 是複製的；dX 則來自不同的 shard。","answer":"column 輸入在前向直接複製、反向加總 dX；row 輸出則是在前向把局部 Y 加總，反向再把同一份 dY 傳給各 shard。"},{"id":"microbatch-weight","title":"2、3、2 三個 microbatches","prompt":"七筆資料每筆有 3 個輸出，切成 size=[2, 3, 2] 三個 microbatch。每批 loss 的正確分母應該是多少？","hint":"梯度累加後必須等於完整 batch 的 mean。","answer":"三批的 squared-error sum 都要除以 21，再把梯度累加起來。如果先各自取 mean 再平均，會讓只有兩筆的小批次獲得過大的單樣本權重。"},{"id":"expert-capacity","title":"容量是每 rank 還是每 expert","prompt":"路由結果為 [0, 1, 1, 0, 0, 1]，每個 expert 的 capacity=2，並依全域 token 順序接收。哪些 token 會 overflow？","hint":"同一個 expert 不會因為資料起點不同就多出一份 capacity。","answer":"token 0、3 送進 expert 0；token 1、2 送進 expert 1；token 4、5 則會 overflow，改走 residual bypass。"},{"id":"dp-weight","title":"兩筆與五筆如何同權","prompt":"兩個 rank 各自算出 local mean 後再把梯度平均；兩邊的有效 token 數分別是 2 與 5，各自該乘多少？","hint":"公式為 world_size × local_count / global_count。","answer":"分別乘上 4/7 與 10/7，這樣算下來每個 token 的權重都是 1/7。"},{"id":"recovery-state","title":"loss 恢復但軌跡不同","prompt":"續訓時載入了相同的 model 與 step，卻漏掉 momentum 狀態，為什麼接下來的訓練軌跡會走偏？","hint":"下一次更新會同時用到目前的 gradient 與歷史動量。","answer":"因為 SGD 的 momentum 狀態被歸零了，下一步的更新方向自然不同。續訓必須一併恢復 optimizer、資料讀取位置與決定隨機運算的狀態。"}],"checkpoints":[{"id":"tensor","title":"對齊切分模型的前反向","deliverable":"TP 數值報告與 shape 推導","criteria":["output、dX 與局部 dW 都對齊完整模型","至少通過兩組新的 seed 驗證","能清楚說明 copy 與 sum 兩個 autograd primitive 的角色"],"reviewChallenges":[{"prompt":"模型寬度無法被 rank 數整除，而且裡面包含一個共享權重。","questions":["定義切分或 padding 的行為，並逐層核對輸出與梯度。"]},{"prompt":"各 rank 使用不同的 batch 大小，但要求對齊全域平均梯度。","questions":["這時應該用樣本數還是 rank 數加權？拿兩個小 batch 直接算一遍驗證。"]}]},{"id":"pipeline","title":"完成不等長 microbatch 管線","deliverable":"PP 報告與訊息時間線","criteria":["實際跨程序傳送 activation 與 gradient","2／3／2 微批次累加後的梯度等於全 batch","分析 pipeline bubble 與最慢 stage 的成因"],"reviewChallenges":[{"prompt":"最後一個 microbatch 只有一筆資料，其餘都是四筆。","questions":["核對累積梯度的權重，並追蹤每個 stage 的空閒等待時間。"]},{"prompt":"其中一個 stage 的計算時間突然變成原本的三倍。","questions":["比較重新切層、增加 microbatch 數與重算三種對策，並指出各自增加的記憶體代價。"]}]},{"id":"experts","title":"完成 expert dispatch 和 combine","deliverable":"EP 容量與回傳順序案例","criteria":["實際跨 rank 傳送 activation、dY 與 dX","output、input gradient、各 expert dW 與 optimizer 更新都對齊完整模型","在不同 owners 與 capacity 設定下，overflow residual 都能正確運作"],"reviewChallenges":[{"prompt":"有七成的 token 全被路由到同一個 expert。","questions":["報告負載狀況以及丟棄或重路由策略，並確認 combine 後能還原原本的 token 順序。"]},{"prompt":"兩個 expert 的 top-k 分數平手，導致某個 rank 完全沒收到 token。","questions":["你會採用什麼穩定規則？空分片的前反向運算與 collective 通訊要怎麼正常結束？"]}]},{"id":"topology","title":"選擇並量測訓練拓樸","deliverable":"記憶體／通訊推導與多主機執行紀錄","criteria":["列明 DP／TP／PP 群組配置與有效 token 分母","比較頻寬主導與延遲主導的通訊案例","報告中附上實際的 hostname、rank 與通訊 backend"],"reviewChallenges":[{"prompt":"總 GPU 數不變，但把其中一組 GPU 搬到跨主機的慢速連線上。","questions":["哪一種平行切分最先受到衝擊？用通訊量與實測數據解釋你的拓樸選擇。"]},{"prompt":"量測發現 all-reduce 與計算的重疊程度不如預期。","questions":["先提出一個能被 trace 推翻的假說，別只看平均 GPU 利用率下結論。"]}]},{"id":"recovery","title":"故障後恢復同一條訓練軌跡","deliverable":"故障退出、checkpoint 與 resumed report","criteria":["使用 learner 完成真實的 rank 故障與恢復流程","參數與 momentum 對齊連續訓練以及獨立的 full-batch optimizer","故意給錯 token_weight 時能明確失敗，並說明資料位置與分片 ownership"],"reviewChallenges":[{"prompt":"在 optimizer 完成更新後、checkpoint 還沒寫完之前中止一個 rank。","questions":["定義各 rank 該恢復到哪一步，並對照連續訓練的參數與資料位置。"]},{"prompt":"恢復續訓時 world size 改變了，但仍要求保留原本的訓練樣本語義。","questions":["哪些狀態可以直接重新切分？哪些隨機性與資料順序必須明確處理？"]}]}]},{"id":"capstone-post-training","title":"後訓練：偏好、反例與發布決策","subtitle":"親手訓練 DPO，再用陌生情境抓出品質退步","level":"Senior → Frontier AI","minutes":480,"prerequisites":["log probability、梯度與基本 Python","資料切分與平均數","能閱讀模型評測報告"],"outcomes":["實作穩定 DPO loss、response mask 與有限差分","以來源群組切分並做配對 bootstrap 與切片評測","重現長度捷徑及 reward hacking，提出修正實驗","把品質、延遲與成本轉成可執行發布決策"],"commands":["Copy-Item starter.py learner.py","python evaluate.py --module learner --seed 173 --report implementation.json","python study.py --module learner --seed 173 --steps 100 --output runs/study-a","python stress.py --module learner --seed 173 --report reward-hacking.json","python test_project.py"],"references":[{"title":"Rafailov et al. — Direct Preference Optimization","url":"https://proceedings.neurips.cc/paper_files/paper/2023/hash/a85b405ed65c6477a4fe8302b5e06ce7-Abstract-Conference.html"},{"title":"Gao et al. — Scaling Laws for Reward Model Overoptimization","url":"https://proceedings.mlr.press/v202/gao23h.html"},{"title":"Agarwal et al. — Deep RL at the Edge of the Statistical Precipice","url":"https://agarwl.github.io/rliable/"},{"title":"TRL DPOTrainer 官方文件","url":"https://huggingface.co/docs/trl/en/dpo_trainer"},{"title":"Ouyang et al. — InstructGPT","url":"https://arxiv.org/abs/2203.02155"},{"title":"Schulman et al. — Proximal Policy Optimization","url":"https://arxiv.org/abs/1707.06347"},{"title":"Shao et al. — DeepSeekMath / GRPO","url":"https://arxiv.org/abs/2402.03300"}],"exercises":[{"id":"reference-zero","title":"同樣的模型為何還有梯度","prompt":"當 policy 與 reference 完全相同且 beta=0.2 時，margin、loss 與 chosen gradient 各是多少？","hint":"先把兩組 log probability 的差代入公式。","answer":"margin=0、loss=log 2≈0.693147、chosen gradient=−0.1；只要偏好配對存在，還是會推動相對機率。"},{"id":"stable-large","title":"logits 很大時怎麼算","prompt":"面對 logits=[10000, 9999] 這種極端輸入，要怎麼避免 exp 直接溢位？","hint":"先減去最大值。","answer":"先算出 [0, −1] 的 log normalizer，再得出約 [−0.313262, −1.313262] 的結果。"},{"id":"response-only","title":"prompt 要算進去嗎","prompt":"序列中有三個 prompt tokens、兩個答案 tokens，每個 token 的機率都是 1/2，這段答案的 log probability 是多少？","hint":"response mask 會決定哪些位置要加進總和。","answer":"結果為 2 log(1/2)≈−1.386294；prompt 位置的 mask 設為 0，不計入加總。"},{"id":"sum-not-mean","title":"長度平均改了什麼","prompt":"七個答案 token 各自的機率都是 1/2，原始 DPO 需要的是加總還是平均？","hint":"從整段答案的聯合機率去推。","answer":"必須加總為 −7 log2；改成平均的話，就等於換了一個帶長度正規化的目標函數。"},{"id":"group-weight","title":"重複版本主導了平均","prompt":"來源 A 有十筆資料全都改善 +1，來源 B 只有一筆卻退步 −1；在等來源權重下的平均差是多少？","hint":"先在每個來源內部取平均。","answer":"(1−1)/2=0；如果直接逐筆平均會變成 9/11，這對應的是另一種流量加權方式。"},{"id":"paired-controls","title":"配對與排序","prompt":"原本 baseline=[10, 20, 30]、candidate=[11, 21, 31]；如果把 candidate 的順序倒過來排會發生什麼事？","hint":"看看每個來源內部的差值怎麼變。","answer":"原本每組差都是 1；反排後變成 21、1、−19，平均值雖然沒變，變異量卻大幅放大。"},{"id":"new-sources","title":"區間很寬該加什麼","prompt":"樣本裡只有兩個來源時，把 bootstrap 次數從 2,000 拉高到 200,000，會因此增加新的使用情境嗎？","hint":"想想重抽的樣本池原本是從哪裡來的。","answer":"不會，增加次數只會讓同一個經驗分布的估計更平滑；要納入新的使用情境，只能靠蒐集更多獨立來源。"},{"id":"length-shortcut","title":"loss 低但重要切片退步","prompt":"一般品質平均改善 +0.46，但長答案切片退步 −0.40，發布政策最多只允許退步 0.05；這版該怎麼決定？","hint":"先對照最重要的切片限制。","answer":"直接 reject，先把長度捷徑解掉；報告裡要同時保留整體改善與切片失敗兩項數字，再針對單一變因設計修正。"},{"id":"price","title":"算每千次請求成本","prompt":"平均每次生成 25 個輸出 token，費率為每百萬 token $4，換算每千次請求要多少錢？","hint":"計算 25×1000×4/1000000。","answer":"$0.10；如果之後要加上輸入 token、快取與實際服務開銷，記得把單價與用量假設一併列清楚。"},{"id":"selection","title":"test 能拿來選 beta 嗎","prompt":"用 validation 選了 beta=0.5，結果打開 test 卻發現 1.0 成績更好；這一輪的報告要怎麼寫？","hint":"「挑選設定」與「最終確認」的資料用途不能混用。","answer":"這一輪必須維持 0.5 的確認結果；想探索新設定的話，請另開新的 protocol 並用新的確認來源重測。"}],"checkpoints":[{"id":"preference-data","title":"定義偏好與來源切分","deliverable":"資料契約、learner.py 的 split_groups 與 protocol.json","criteria":["chosen 規則對應實際使用者品質","相同來源全部位於同一 split，且三種切片皆有覆蓋","用一個跨 split 改寫反例說明洩漏會改變的結論"],"reviewChallenges":[{"prompt":"同一篇資料新增二十個改寫版本，但其他來源不變。","questions":["切分與評測權重各會發生什麼變化？","如果要泛化到新的客戶，group 應該改成什麼？"],"application":"換一組 seed，提交來源清單與保留資料的選擇理由。"}]},{"id":"dpo-objective","title":"實作穩定 DPO 與真實梯度","deliverable":"learner.py、implementation.json、手算與有限差分","criteria":["log softmax、response mask、DPO loss 和兩個偏導均正確","reference 固定，learner 梯度實際更新 policy 權重","新 seed 與極端 margin 通過獨立數值檢查"],"reviewChallenges":[{"prompt":"reference 對 chosen 的偏好比目前 policy 還強，其他條件相同。","questions":["margin 與梯度如何改變？","如果把 completion log probability 除以 token 數，哪個目標被改了？"],"application":"手算一組新數字，再以有限差分驗證自己的函式。"}]},{"id":"paired-evaluation","title":"做配對群組評測","deliverable":"完整結果、來源配對區間與預先指定切片","criteria":["以 validation 選設定後才查看 test","來源內先平均，再以來源為單位重抽","保留逐筆配對分數、切片與群組數，說清楚估計對象"],"reviewChallenges":[{"prompt":"整體平均提高，但 safety 來源少而且區間很寬。","questions":["要增加 bootstrap 次數，還是收新的獨立來源？","哪個選擇會改變平均值的估計對象？"],"application":"讓評審換資料群組或拆掉配對，對照區間和結論。"}]},{"id":"reward-hacking","title":"用反例抓出獎勵捷徑","deliverable":"length-reversal 切片、reward-hacking.json 與下一輪消融","criteria":["實際訓練後模型接受長答案反向測試","分開呈現代理分數、獨立品質與成本的變化","提出單因素修正並使用新的確認來源"],"reviewChallenges":[{"prompt":"把長答案測試加回訓練後，原切片變好了。","questions":["下一份確認資料怎麼選？","你如何判斷改善來自依據訊號，或只是新的長度偏好？"],"application":"新增一個長度與品質關係反轉的來源，請評審跑候選權重。"}]},{"id":"release-review","title":"決定發布、暫緩或撤回","deliverable":"report.md、review.md、成本敏感度與評審修訂","criteria":["發布政策同時涵蓋整體、關鍵切片、失敗、延遲與成本","給產品主管的建議能連到實際數字與下一步負責人","評審改 seed、預算或關鍵切片後重新評估並修訂"],"reviewChallenges":[{"prompt":"研究團隊想增加 GPU 預算，產品主管要求下週上線。","questions":["你現在批准哪一個最小實驗？","哪些品質損失可以限定在試點，哪些需要直接停止？","兩週後由誰根據什麼結果決定繼續投入？"],"application":"交付兩百字的決策摘要、兩週實驗與停止條件；評審把預算減半後再修訂。"}]}]},{"id":"capstone-principal-leadership","title":"Principal：帶人做出更好的決定","subtitle":"聆聽、協商、向上溝通、授權與組織影響","level":"Staff → Principal","minutes":180,"prerequisites":["能獨立解釋一份技術方案的取捨","帶入一份既有工程作品，或使用課內岸線案例"],"outcomes":["讓不同立場的人形成可執行的承諾","把技術判斷轉成主管、同儕與客戶各自能採取的行動","培養下一位技術領導者，讓團隊能獨立處理新問題","用採用結果與他人回饋調整投資和組織做法","獨立完成追問、提案審閱、修訂與換題，依案例證據回看自己的判斷"],"commands":[],"references":[{"title":"GitLab：Principal Engineer 的跨團隊責任","url":"https://handbook.gitlab.com/job-description-library/engineering/engineering-management/"},{"title":"StaffEng：與高階主管討論決策","url":"https://staffeng.com/guides/present-to-executives/"},{"title":"StaffEng：讓其他人帶領重要工作","url":"https://staffeng.com/guides/create-space-for-others/"},{"title":"Google SRE：事故中的分工與溝通","url":"https://sre.google/workbook/incident-response/"},{"title":"Google SRE：推動組織改變","url":"https://sre.google/workbook/organizational-change/"},{"title":"Amazon：提出異議與共同承擔決定","url":"https://www.aboutamazon.com/about-us/leadership-principles"}],"exercises":[{"id":"listen-defense","title":"產品團隊為什麼不想採用？","prompt":"一個團隊願意提供真實流量與測試，但只接受不影響原服務的 shadow 試點。要怎麼把參與門檻降到對方願意試，同時又保留有用的驗證？","hint":"對照一下你的初稿與修訂版：你是只有補更多口頭說明，還是真的調整了範圍、資源與決定權？請採用團隊指出哪一個承諾最有感。","answer":"「你們月底的續約功能需要兩位工程師，我原本排的接入時程會直接撞期。不如我們先只接一條不影響正式流量的事件，轉接和歷史查詢由平台團隊來扛。你們方不方便撥一小時一起走一次故障演練？兩週後再一起看查詢耗時與新增的維運負擔，那時再決定要不要擴大。」"},{"id":"alignment-defense","title":"兩位 Staff 都有道理，誰來決定？","prompt":"付款團隊提議先自己上線，訂單團隊卻認為這樣違反了先前的共識。要怎麼重新劃定誰能做什麼決定，而不讓討論又退回原點？","hint":"問問反對的那一方，他能不能完整重述最後拍板的決定與自己接下來的任務？如果他只能說「反正上面決定了」，請幫他補上自己依然能左右結果的部分。","answer":"「高霖要解兩天的發布等待，江毓要守住退款語意，這兩個目標我們都要留著。這週先只驗證高價值退款的跨日補償機制，週五由我根據測試結果拍板第一階段邊界；只要客服看不懂訂單狀態就不擴張。接下來麻煩江毓幫忙設計最棘手的反例，高霖負責可重跑的發布流程。」"},{"id":"executive-defense","title":"主管只給你三分鐘","prompt":"CTO 點出占營收 40% 的高價值客戶長輸入還沒涵蓋進測試裡。你會維持現案、縮小範圍還是直接撤回投資？目前最便宜的下一步驗證是什麼？","hint":"把第一段拿給不熟系統架構的人看，他能不能在三十秒內講出你要他做什麼決定、代價又是什麼？請他指出哪一個數字真正影響了選擇。","answer":"「我建議先核准 6 個工程週的試點，同時把內部報表延後兩週。目標是先確認長輸入客戶的成本與延遲能不能同時達標，因為目前測試還沒覆蓋到這群客戶。第六週如果沒過門檻就停掉自建、改走採購評估。今天需要你拍板的，就是這 6 工程週的優先順序。」"},{"id":"delegation-defense","title":"你不在兩週，團隊能自己決定嗎？","prompt":"主管要你親自接手救火。若安點出進度落後是因為另一隊沒交出介面，並自己提出了替代測試方案。要怎麼幫他拆掉障礙，同時又保住他的主責與決策空間？","hint":"把你原稿裡所有「先拿來給我看」的要求挑出來，每一條都問自己說不說得出具體的風險理由？說不出來的決定，就全部交回給負責人。","answer":"「低風險客群的遷移順序由你拍板，驗收標準就是退款語意跟回復演練都要過關。跨區與不可逆的 schema 變更再拉我和資料負責人進來審。下週的跨團隊會議一樣由你主持，要是有人跑來找我，我會把問題轉回給你。週三我們只對焦你目前最沒把握的那個風險就好。」"},{"id":"incident-defense","title":"服務出事，所有人同時問你","prompt":"新證據顯示你的測試確實漏掉了重試窗口，但另一個陳年舊問題也把災情放大了。要怎麼承擔自己的判斷疏失，同時又能讓團隊願意繼續回報壞消息與修復線索？","hint":"試著把同一份訊息分別拿給值班工程師、客服與主管看：他們各自看得出能立刻採取什麼行動嗎？把與對方無關的細節刪掉，只留下對他有用的決策資訊。","answer":"「目前已確認部分付款發生重複扣款，我們已經暫停受影響路徑並正在核對歷史交易。請先通知大家不要重試這批付款，客服這邊會協助確認個別交易狀態。恢復時間還在評估，14:30 會再更新影響範圍與退款安排。內部由若安帶隊止血、李芮統一對客更新，暫停與恢復的決策由我負責。」"},{"id":"adoption-defense","title":"半年後，真的有人變得更好嗎？","prompt":"最後一個團隊端出成本更低的相容介面方案，而且自己願意維護測試。這時哪些規範該統一、哪些該留給各隊自主？你要怎麼評估這個例外？","hint":"如果評審追問「把你的名字拿掉，這套做法還能怎麼運轉下去？」請用具體的負責人、決策機制與使用者成果來回答。","answer":"「目前五隊註冊了，但只有兩隊穩定拿來跑正式任務，所以這一季先不強推全面導入。我們會把資源改投在接入工具與故障演練，目標把三週的接入時間壓進各隊可接受的門檻。流程改善由採用團隊自己主導，平台專心顧好相容介面。這個例外審查交給兩位 tech lead，四週後回頭看支援工時與獨立處理的狀況。」"}],"checkpoints":[{"id":"listen","title":"聆聽與影響力","deliverable":"首次承諾、追問回覆、提案審閱與改寫、條件變更後的修訂、換題回覆及交接","criteria":["能準確說出採用者的成本，並用問題確認自己的理解","提議包含交換條件、可退出試點與雙方責任","新資訊確實改變承諾，採用成效連到對方的工作結果"],"reviewChallenges":[{"prompt":"訪談後才知道，產品需要的歷史事件查詢尚未被列入平台範圍。","questions":["原本的承諾要如何改？誰要付出什麼？","什麼新事實會讓你再次改變這個決定？"],"application":""},{"prompt":"一個團隊願意提供真實流量與測試，但只接受不影響原服務的 shadow 試點。","questions":["怎麼把參與門檻降到對方願意試，又保留有用的驗證？","什麼新事實會讓你再次改變這個決定？"],"application":""},{"prompt":"對方願意談，但要求能自行退出，並由你公開承認先前忽略的需求。","questions":["你要如何修復信任，讓退出權與平台演進同時成立？","什麼新事實會讓你再次改變這個決定？"],"application":""}]},{"id":"alignment","title":"處理分歧與決策主持","deliverable":"首次承諾、追問回覆、提案審閱與改寫、條件變更後的修訂、換題回覆及交接","criteria":["能公平呈現兩方最強論點及共同成果","選擇前說清楚標準、決策權與期限","保留異議並以新證據修訂，決定後各方知道自己的責任"],"reviewChallenges":[{"prompt":"新的退款資料顯示 2% 退款需要跨日人工介入；其中包含最高價值客戶。","questions":["你會改哪個決策標準，如何向持不同意見的人交代？","什麼新事實會讓你再次改變這個決定？"],"application":""},{"prompt":"付款團隊提議自己先上線，訂單團隊認為已違反先前共識。","questions":["如何重新建立誰可以做什麼決定，而不讓討論重回起點？","什麼新事實會讓你再次改變這個決定？"],"application":""},{"prompt":"量測顯示等待主要來自人工審核，服務邊界只占一天中的二十分鐘。","questions":["如何撤回原本投入很多時間的架構提案，並保留雙方貢獻？","什麼新事實會讓你再次改變這個決定？"],"application":""}]},{"id":"executive","title":"向上溝通與資源取捨","deliverable":"首次承諾、追問回覆、提案審閱與改寫、條件變更後的修訂、換題回覆及交接","criteria":["開頭清楚提出決策請求、建議與機會成本","依聽眾關注的結果呈現證據與未知","面對新限制能調整方案，說明停止條件與下一個決策時間"],"reviewChallenges":[{"prompt":"財務臨時把人力預算減半，且禁止新增年度合約。","questions":["請直接更新你的請求、停止的工作與仍能交付的結果。","什麼新事實會讓你再次改變這個決定？"],"application":""},{"prompt":"CTO 指出高價值客戶的長輸入未包含在測試中，這類需求占營收 40%。","questions":["你會維持、縮小還是撤回投資？下一個最便宜的驗證是什麼？","什麼新事實會讓你再次改變這個決定？"],"application":""},{"prompt":"研究結果目前只在單一 seed 上跑得通，但產品尖峰已經讓付費客戶卡在排隊了。","questions":["如何保留研究選擇權，同時對已發生的客戶影響負責？","什麼新事實會讓你再次改變這個決定？"],"application":""}]},{"id":"delegation","title":"授權、教練與接班","deliverable":"首次承諾、追問回覆、提案審閱與改寫、條件變更後的修訂、換題回覆及交接","criteria":["授權包含真實決策權、結果標準、資源與升級邊界","回饋針對風險與結果，讓對方能保有合理不同的做法","把教練、公開交棒與獨立決策結果納入交接"],"reviewChallenges":[{"prompt":"若安選擇先遷移較小客群，與你原本的順序不同，但風險分析完整。","questions":["你會給什麼回饋？哪些屬於結果、哪些只是你的習慣？","什麼新事實會讓你再次改變這個決定？"],"application":"請觀察另一位工程師能否獨立使用你的判準，描述他遇到的障礙和你會改的地方。"},{"prompt":"主管要求你接手。若安指出落後來自另一隊未交付的介面，並提出替代測試。","questions":["如何幫忙移除障礙，同時維持若安的責任與決策空間？","什麼新事實會讓你再次改變這個決定？"],"application":"請觀察另一位工程師能否獨立使用你的判準，描述他遇到的障礙和你會改的地方。"},{"prompt":"客戶要求提早跨區上線。若安主動停下來請你決定，距交付只剩一天。","questions":["你如何處理升級，並讓他理解下一次可自行判斷的依據？","什麼新事實會讓你再次改變這個決定？"],"application":"請觀察另一位工程師能否獨立使用你的判準，描述他遇到的障礙和你會改的地方。"}]},{"id":"incident","title":"危機溝通與承擔責任","deliverable":"首次承諾、追問回覆、提案審閱與改寫、條件變更後的修訂、換題回覆及交接","criteria":["內部指揮、技術處理與對外溝通有明確負責人","訊息清楚區分已知影響、正在處理的事、可採行動與下次更新","新證據到來時修正說法，承擔自身決策並改善導致事故的條件"],"reviewChallenges":[{"prompt":"十五分鐘後發現問題始於一週前；暫停今天的發布無法消除既有積壓。","questions":["如何更新先前說法、選擇止血與修復順序，並給下一個更新時間？","什麼新事實會讓你再次改變這個決定？"],"application":""},{"prompt":"新證據顯示你的測試漏掉了重試窗口，但另一個舊問題也放大了影響。","questions":["怎麼承擔自己的判斷，同時讓團隊繼續提供壞消息與修復線索？","什麼新事實會讓你再次改變這個決定？"],"application":""},{"prompt":"止血成功，但對帳還需要數小時；一位大客戶希望立刻重新啟用全部交易。","questions":["如何分別說清楚止血、恢復與補償進度，讓客戶能決定自己的操作？","什麼新事實會讓你再次改變這個決定？"],"application":""}]},{"id":"adoption","title":"組織採用與影響評估","deliverable":"首次承諾、追問回覆、提案審閱與改寫、條件變更後的修訂、換題回覆及交接","criteria":["成效連到真實任務、使用者結果與維護成本，能討論替代解釋","採用者回饋會改變推廣、例外與投資選擇","明確分配後續決策與教練責任，讓他人能獨立判斷"],"reviewChallenges":[{"prompt":"一個穩定使用的團隊表示，改善主要來自自己重寫流程，平台只占小部分。","questions":["怎麼公平描述平台貢獻、同事貢獻與下一季投資？","什麼新事實會讓你再次改變這個決定？"],"application":"請觀察另一位工程師能否獨立使用你的判準，描述他遇到的障礙和你會改的地方。"},{"prompt":"最後一隊提出更便宜的相容介面方案，且願意維護測試。","questions":["哪些規範該統一、哪些該留給各隊自主？這個例外又該怎麼評估？","什麼新事實會讓你再次改變這個決定？"],"application":"請觀察另一位工程師能否獨立使用你的判準，描述他遇到的障礙和你會改的地方。"},{"prompt":"新任 tech lead 的指南能處理八成案例，但第一次獨立決策出了小問題。","questions":["如何改進判準與回饋，而不把決策權全部收回？","什麼新事實會讓你再次改變這個決定？"],"application":"請觀察另一位工程師能否獨立使用你的判準，描述他遇到的障礙和你會改的地方。"}]}]},{"id":"capstone-principal-strategy","title":"Principal：帶領跨團隊技術策略","subtitle":"八季投資、真實遷移故障與組織決策","level":"Staff → Principal","minutes":960,"prerequisites":["已完成可靠工作佇列或 production service 練習","理解資料庫交易、CDC 與 SLO 的基本概念","能獨立閱讀 Python 程式碼並撰寫技術設計文件"],"outcomes":["用產品結果與可逆選擇制定兩年期技術方向","在現金、人力與依賴限制下選出最佳投資組合","用亂序事件與真實程序中止驗證資料切換契約","讓六個團隊依同一套契約採用並能獨立做決策"],"commands":["Copy-Item starter.py learner.py","python evaluate.py --module learner --seed 1147 --report result.json","python scenario.py --module learner --output scenario.json","python migration_drill.py --module learner --output migration.json"],"references":[{"title":"Amazon Principal Engineer — ASBX","url":"https://www.amazon.jobs/en/jobs/10587257/principal-engineer-amazon-software-builder-experience-asbx"},{"title":"Google SRE: Implementing SLOs","url":"https://sre.google/workbook/implementing-slos/"},{"title":"Google SRE: Alerting on SLOs","url":"https://sre.google/workbook/alerting-on-slos/"},{"title":"Google SRE: Error Budget Policy","url":"https://sre.google/workbook/error-budget-policy/"},{"title":"Microsoft: Strangler Fig","url":"https://learn.microsoft.com/en-us/azure/architecture/patterns/strangler-fig"},{"title":"Google Engineering Practices","url":"https://google.github.io/eng-practices/review/reviewer/looking-for.html"},{"title":"AWS: Avoiding fallback","url":"https://aws.amazon.com/builders-library/avoiding-fallback-in-distributed-systems/"}],"exercises":[{"id":"portfolio-shock","title":"預算減少後怎麼選","prompt":"岸線的現金預算從 200 砍到 120，原本的 ledger + observe + shard 組合撐不住了。這時你會選哪幾個方案、又放棄什麼？","hint":"跑同一份 case.json，保留原本的逐季容量與依賴條件。","answer":"改選 buy-platform + ledger，成本正好 120、NPV 為 192.749，並延後 shard 與 observe；之後只要買方退出成本或實際採用率變動，就重新跑一次計算。"},{"id":"quarter-bottleneck","title":"全年人力夠，為何還做不了","prompt":"A 和 B 兩個方案全年各需要 4 單位人力，而且全集中在 Q1，但 Q1 的容量上限只有 5。如果只拿全年總容量來挑方案會發生什麼事？","hint":"檢查每一季的容量瓶頸，不能只看全年總和。","answer":"兩個一起上會讓 Q1 需求衝到 8、超過上限 5，根本沒辦法同時啟動。就算把其中一案往後延，它產生效益的季度也得跟著往後挪，NPV 必須重算。"},{"id":"debt-double-count","title":"事故收益算了兩次","prompt":"observe 與 shard 兩份提案都把「同一類事故每年減少 10 次」列成自己的效益，整個投資組合算下來多了什麼？","hint":"追查這些效益背後是不是同一個因果來源。","answer":"這樣等於把同一筆事故避免成本重複計算了兩次，導致總效益被高估。評估時應該改算相對於已選方案的增量效益，或是建立聯合情境來估算交互效果。"},{"id":"late-backfill","title":"刪掉的訂單又回來","prompt":"CDC 已經先套用了版本 3 的 tombstone，結果全量回填這時才送來一筆版本 1、金額 100 的舊資料，該怎麼處理？","hint":"刪除動作也要帶著業務版本號保存下來。","answer":"保留版本 3 的 tombstone，把版本 1 判定成 stale 丟掉。如果直接把 target entry 刪光，就會失去版本紀錄，害舊的回填把刪掉的訂單又寫活回來。"},{"id":"cursor-crash","title":"資料寫入了，但 cursor 沒更新","prompt":"重播程序在資料 commit 之後、另外獨立的 cursor commit 之前突然中止，下次重新啟動會發生什麼事？","hint":"資料狀態與 offset 必須綁在同一個交易邊界裡。","answer":"同一批事件會被重送；要是操作本身不具冪等性，副作用就會重複執行。正確做法是把 target state 與 cursor 放進同一個交易提交——本專案在 commit 前／後中止的實測就會分別從 3 與 4 續跑。"},{"id":"rollback-schema","title":"回到舊版看不懂狀態","prompt":"新系統已經寫進 partially_refunded 這種新狀態，舊系統卻只認得 paid／refunded。這時能直接 route-back 回退嗎？","hint":"先檢查資料庫裡已經寫出的狀態，舊系統的讀取端相不相容。","answer":"不行，必須走 roll-forward 或是先幫舊系統補上相容讀法。之後在設計這類變更時要採 expand-contract：先升級所有讀取端，確認都能讀懂後才開始寫入新狀態。"},{"id":"slo-burn","title":"只有五分鐘很差","prompt":"在 99.9% 的 SLO 下，5m 失敗率為 1.6%、1h 失敗率為 0.05%。照本案規則會觸發 page-and-halt 嗎？","hint":"分別算出兩個視窗的 burn rate，並檢查配對條件。","answer":"兩個視窗的 burn 分別是 16 與 0.5，因為沒有同時達到 14.4，所以不會觸發這組 page 規則；不過還是要留意其他視窗與異常訊號，避免短視窗單獨對偶發尖峰過度敏感。"},{"id":"platform-objection","title":"採用團隊反對標準化","prompt":"客服團隊只有兩個人，改接平台要花兩個 sprint，而且平台現在還缺歷史查詢功能。你會怎麼修改方案？","hint":"把對方的反對理由拆成具體可驗收的採用成本。","answer":"由平台先補上歷史查詢 API／adapter 並派人協作一週，拿實際的 consumer test 當驗收標準，四週後再一起比對支援工時；如果沒有改善就暫停擴張。"},{"id":"delegation","title":"你休假時誰做決定","prompt":"結算團隊要求多看一個完整週期，平台團隊卻想先擴大上線。請寫出能安心授權的決策分界。","hint":"依據不同 cohort 的風險、資料契約與預算來切分權限。","answer":"已經通過測試且不含跨日退款的低風險 cohort，可以交由事前指定的 owner 決定擴張；高風險群組則維持 shadow 觀察。至於不可逆的 schema 變更，一律交給跨團隊設計審查會拍板。"},{"id":"experiment-option","title":"試點值多少","prompt":"成功機率 30%、成功效益 100、完整投入成本 50；如果先花 5 做試點就能完全揭示真實需求，這筆試點值不值得花？","hint":"把「什麼都不做」也當成一條明確分支一起算。","answer":"直接全額投入的期望值是 -20，不做則是 0。如果先花 5 做試點、確定會成功才投 50，期望值就變成 -5 + 0.3×50 = 10；這份完全資訊在扣掉試點成本前的價值是 15。"}],"checkpoints":[{"id":"strategy","title":"提出兩年技術方向","deliverable":"兩頁策略、八季成果與停止條件","criteria":["把產品承諾連到業務不變條件與可量測的結果","至少比較三個可行方案與各自的退出成本","遇到預算砍半或產品轉向時，能說清楚該停掉與提前哪些工作"],"reviewChallenges":[{"prompt":"產品主管突然調整年度目標，原本列為第一優先的擴張市場被取消了。","questions":["用三分鐘向非技術主管講清楚要停掉什麼、保留什麼，以及現在需要他拍板的決定。"]},{"prompt":"另一位技術主管端出完全相反的路線，手上還帶著一組你沒看過的客戶資料。","questions":["先幫對方重述他最強的論點，再指出什麼樣的證據會讓你願意推翻原本的主張。"]}]},{"id":"investment","title":"重算受限投資組合","deliverable":"learner.py、三種壓力情境與成本效益推導","criteria":["完整納入逐季人力容量、前置依賴、互斥關係與現金折現","每筆效益來源都能追溯到具體驅動因素，沒有重複計入","能點出排序在哪個參數條件下會翻轉，並交代機會成本與試點價值"],"reviewChallenges":[{"prompt":"現金預算一口氣砍三成，同時還有兩位資深工程師轉去別組。","questions":["重新算出可執行的投資組合，說明機會成本以及誰要承擔功能延後的影響。"]},{"prompt":"理論效益最高的方案剛好由反對你的團隊負責，他們不願意給出時程承諾。","questions":["這時怎麼重新估算採用機率、設計低門檻試點，並談出對方願意簽認的承諾？"]}]},{"id":"migration","title":"用故障演練證明切換與回退","deliverable":"CDC report、真實程序中止結果與切換步驟","criteria":["亂序到達、重複送達、版本化刪除與同版異值衝突都實際測過","commit 前與 commit 後各自強制中止程序，重啟後資料與 cursor 依然一致","切流 owner、watermark、fencing 與三種回退情境都定義明確"],"reviewChallenges":[{"prompt":"關鍵採用團隊抽不出人力參加回復演練，卻已經對客戶押好了上線日期。","questions":["提出一個縮小切流範圍的替代方案，讓兩個團隊都清楚各自的承諾與風險。"]},{"prompt":"系統層的遷移指標全部達標，但客服卻回報退款爭議案件明顯變多。","questions":["你會立刻暫停哪一段切流？要怎麼把不同部門的實務證據收進切換決策裡？"]}]},{"id":"governance","title":"完成平台契約與退出設計","deliverable":"API／事件演進方案與 consumer 採用規則","criteria":["清楚切分業務語意、事件投遞與操作維運的歸屬責任","相容變更、破壞性變更與舊版支援期限各舉出具體範例","設計出低門檻的最小採用流程，並替例外申請與退出機制指定明確 owner"],"reviewChallenges":[{"prompt":"一個高營收大客戶要求開例外，而且會直接打破共用契約。","questions":["比較直接接受、隔離特化與拒絕三條路的代價，並指定有時限的決策者。"]},{"prompt":"平台團隊想要求所有採用者一次升級，但幾個小團隊根本沒有可用人力。","questions":["重新協商過渡支援期限、轉接介面與退出責任，讓小團隊能端出做得到的對案。"]}]},{"id":"incident","title":"用事故證據重排下一季","deliverable":"SLO 決策與事故後重新計算的季度計畫","criteria":["正確算出多視窗 burn rate 與剩餘的錯誤預算","沿著因果鏈挑出能根治問題的修復項目，而不只是多塞幾張監控圖表","明確列出被延後的功能、對應的商業損失與恢復啟動條件"],"reviewChallenges":[{"prompt":"事故根因還沒完全查明，但主管要求你在十分鐘內先對客戶交代。","questions":["寫出一則包含已知影響範圍、目前止血動作與下次更新時間的對外訊息。"]},{"prompt":"事故檢討會上開始有人指責特定工程師，討論偏離了系統本身的原因。","questions":["你要怎麼把會議拉回正軌，既保留具體的改善責任，又讓團隊敢講出真實經過？"]}]},{"id":"adoption","title":"帶領跨團隊採用與接班","deliverable":"回應反對意見的 RFC、兩位 tech lead 的授權方案","criteria":["來自其他團隊最強的反對意見，確實改變了平台設計或驗收條件","決策權、升級門檻與維運責任畫分清楚，彼此沒有重疊地帶","拿獨立決策能力、真實採用率與使用者結果來衡量成效"],"reviewChallenges":[{"prompt":"第一團隊對試點很滿意，第二團隊卻明確拒絕接入，而你下週就必須休假。","questions":["先讓第二團隊講出願意試的最小條件，再指定休假期間能自己調整方案的接班人。"],"application":"讓接班人獨立處理一次跨隊異議與例外申請，比較你介入前後他各自需要多少支援。"},{"prompt":"帳面上的採用率一路往上升，但採用團隊交付功能的時間卻反而拉長了。","questions":["你會坦承哪一個原本的假設錯了？又該怎麼跟大家談縮減平台範圍與重排下一季資源？"],"application":"比較導入前後的工作完成時間、支援工時與團隊自主決策度，再拍板要繼續推進、縮小範圍還是直接停掉。"}]}]},{"id":"capstone-reliable-worker","title":"把工作佇列做成可恢復的服務","subtitle":"真實 crash、租約 fencing、HTTP 和競爭程序","level":"Senior → Staff / Principal","minutes":300,"prerequisites":["Python 與 SQL transaction","冪等、retry 與 lease","已讀 production service 實驗"],"outcomes":["寫出四個完整交易介面","程序中止後恢復且副作用不重複","從真實 SLI 和故障結果提出跨團隊上線決策"],"commands":["Copy-Item starter.py learner.py","python evaluate.py --module learner --report result.json","python drill.py --module learner --jobs 80 --workers 3 --report drill.json","python server.py --module learner --db queue.db"],"references":[{"title":"SQLite Transactions","url":"https://www.sqlite.org/lang_transaction.html"},{"title":"Implementing SLOs","url":"https://sre.google/workbook/implementing-slos/"},{"title":"Error Budget Policy","url":"https://sre.google/workbook/error-budget-policy/"}],"exercises":[{"id":"old-worker","title":"過期 worker 又回來了","prompt":"A 原本的 lease 只到 t=1，B 在 t=1 接手並把 generation 升到 2，結果 A 到 t=1.5 才算完跑來回報。交易裡哪幾個條件非檢查不可？","hint":"worker 還活著，不代表它還保有這份工作的提交權。","answer":"要在同一筆交易裡檢查 state=leased、generation 相等，而且 now \u003c lease_until；這樣 A 的 generation=1 會被擋下，B 才能順利提交。"},{"id":"side-effect","title":"付款已成功但回覆不見","prompt":"如果工作改成呼叫外部付款 API，而 client 剛好在收到成功回覆前斷線，要怎麼避免重送扣第二次款？","hint":"把穩定的業務 ID 延伸到真正產生副作用的外部系統邊界。","answer":"本地交易寫入 outbox，呼叫下游付款時帶入同一組業務 idempotency key 並回傳原本的結果。練習時要列舉 commit 與回覆之間的各種故障點，並寫出重送測例驗證。"},{"id":"burn","title":"96% 在兩秒內完成","prompt":"SLO 目標是 99%，這批測試卻只有 96% 在期限內跑完。burn rate 算出來是多少？分母又該算進哪些工作？","hint":"把實際失敗比例除以允許失敗比例。","answer":"0.04 / 0.01 = 4。分母必須算進全部提交的工作，沒做完跟逾時都算 bad；接著再拆開檢視究竟是排隊、重試還是執行時間拖垮了結果。"},{"id":"migration","title":"部分工作完成後如何回退","prompt":"Canary 已經把一部分租戶切到新佇列了。如果這時緊急回退，舊系統又收到同一份工作 ID，要怎麼決定該不該執行？","hint":"新舊系統之間必須共用哪一份業務事實？","answer":"兩邊要共用可查詢的完成／冪等紀錄，回退後的流程先讀原結果再決定；切換過程也要防止新舊兩邊同時打出副作用。已經完成的工作絕不能因為部署回退就重做。"}],"checkpoints":[{"id":"transactions","title":"完成四個交易介面","deliverable":"learner.py 與行為 report","criteria":["確實做好 tenant／id 隔離並攔下 payload 衝突","claim 操作具原子性，且 generation 會單調遞增","寫入 effect 與標記 done 綁在同一個交易裡"],"reviewChallenges":[{"prompt":"工作在資料庫端已經完成了，但成功回應傳回給 client 前卻在半路遺失。","questions":["讓評審任選一個中止時間點，重送請求後核對業務效果與持久化狀態是否正確。"]},{"prompt":"同一個 id 帶著兩份不同內容，同時被送到兩個不同的 worker。","questions":["明確定義衝突時的處理結果，並驗證最終只會留下一個合法的業務效果。"]}]},{"id":"faults","title":"通過真實中止與競爭","deliverable":"crash／restart 和多程序測試結果","criteria":["程序以 exit 17 強制結束後，新拉起的程序能順利恢復","過期的舊 lease 絕對寫不進結果","40 份工作跑完後各只留下一份 effect"],"reviewChallenges":[{"prompt":"租約到期後舊 worker 突然復活跑來寫資料，但新 worker 早已接手。","questions":["靠 fencing 或等價機制擋住舊 owner 提交，並展示實際的程序交錯時序。"]},{"prompt":"資料剛提交完、offset 還沒來得及提交之間，程序突然中止。","questions":["說清楚重啟後哪一步會重播，以及你要怎麼確保重播不會破壞業務不變量。"]}]},{"id":"slo","title":"用測量選擇 worker 數量","deliverable":"兩組負載 report 與選擇理由","criteria":["寫清楚 good、total 與量測的時間範圍","把 p99 延遲與 error budget burn rate 放在一起比較","提出下一個能真正區辨系統瓶頸的驗證實驗"],"reviewChallenges":[{"prompt":"輸入流量沒變，但下游服務的處理速度突然掉了一半。","questions":["先估算積壓量與恢復時間，再比較加開 worker、做限流與直接拒絕三種對策。"]},{"prompt":"整體平均延遲看起來很漂亮，卻有 1% 的工作等待超過期限。","questions":["從端到端延遲分布抓出長尾來源，並設計一個可重跑的壓測負載與改善門檻。"]}]},{"id":"rollout","title":"完成跨團隊遷移審查","deliverable":"rollout.md、incident.md 與 reviewer 回饋","criteria":["shadow、canary、切換與回退每個階段都押出 owner 與門檻數字","已經完成的工作在回退後絕對不會重複執行","明確交代成本取捨、維運負擔與後續衍生需求"],"reviewChallenges":[{"prompt":"準備接入的團隊沒辦法配合你原本排定的維護時段。","questions":["重新協商相容緩衝窗口、試點範圍與回復責任，同時交代延期帶來的代價。"],"application":"請另一位工程師照著你的操作說明實際跑一遍切換流程，記下他卡住的地方並修訂文件。"},{"prompt":"小規模試點明明過了，另一個團隊第一次正式接入時卻誤用了重試機制。","questions":["找出是契約定義還是教學說明有缺口，讓對方能自己改好並重跑演練。"],"application":"實際觀察接入者能不能自己處理失敗回應與重送請求，並定出下一次的驗收條件。"}]}]},{"id":"capstone-research-reproduction","title":"論文機制重現與原創研究實驗","subtitle":"配對 seeds、四格消融與保留測試，讓結果能被同儕反駁","level":"Senior → Frontier AI","minutes":720,"prerequisites":["熟悉可訓練的 Transformer 基礎架構","理解梯度、LayerNorm 與 AdamW 的運作","具備平均數、抽樣與信賴區間概念"],"outcomes":["重現 Pre-LN／Post-LN 的機制並交叉比較 warmup 效果","先凍結 protocol 再執行配對多 seed 實驗與保留測試","用反例、消融結果與計算成本提出下一個研究設計"],"commands":["Copy-Item starter.py learner.py","python evaluate.py --module learner --report implementation.json","python study.py --module learner --seeds 11 23 37 53 71 --steps 60 --output runs/study-a","python finalize.py --study runs/study-a --report runs/study-a/heldout.json","python test_project.py"],"references":[{"title":"Xiong et al. — On Layer Normalization in the Transformer Architecture","url":"https://proceedings.mlr.press/v119/xiong20b.html"},{"title":"Attention Is All You Need","url":"https://research.google/pubs/attention-is-all-you-need/"},{"title":"Deep RL at the Edge of the Statistical Precipice","url":"https://agarwl.github.io/rliable/"}],"exercises":[{"id":"normalization-order","title":"Jacobian 的順序","prompt":"寫出 x + F(LN(x)) 與 LN(x + F(x)) 各自對 x 的 Jacobian。","hint":"看看 residual 的 identity 路徑出現在哪裡？","answer":"Pre-LN 是 I + J_F J_LN；Post-LN 則是 J_LN(I + J_F)，矩陣乘法順序不同會直接改變深層的梯度傳遞尺度。"},{"id":"factorial","title":"拆開兩個因素","prompt":"如果只比較 pre-constant 與 post-warmup，哪一個結論會混在一起講不清楚？","hint":"這兩格之間其實同時動了哪兩件事？","answer":"normalization 位置與 warmup 效果混在一起了；必須跑完完整的 2×2 四格實驗並做同因素配對比較。"},{"id":"paired-seeds","title":"配對差的區間","prompt":"若 baseline=[10, 20, 30]、candidate=[9, 19, 29]，每個 seed 的配對差是多少？","hint":"先在同一個 seed 內部相減。","answer":"每個配對差都是 1，所以經驗配對 bootstrap 的平均值與上下界全都是 1。"},{"id":"data-leak","title":"同來源的三個版本","prompt":"同一份文件的三個改寫版本，可以直接隨機打散分到 train 與 test 嗎？","hint":"這次評估想推論的對象是全新來源，還是同一份來源的另一種寫法？","answer":"本 protocol 要評估的是泛化到新來源的能力，所以同一個 group 必須進同一個 split；驗收測試會故意把一個版本移到另一邊來抓洩漏。"},{"id":"negative-result","title":"結果與預期相反","prompt":"跑完 5 個 seed 後發現 Post-LN 有 4 次反而比較好，這時研究報告該怎麼改？","hint":"把全部 runs 完整留著，並回頭檢查機制的適用條件。","answer":"如實報告實際方向、配對差與實驗條件，並撤回原本「Pre-LN 較優」的主張；接著另外開一份新 protocol 調整 depth 或 learning rate 查明原因。"},{"id":"test-selection","title":"何時開啟 test","prompt":"靠 validation 選定了 pre-warmup 之後，打開 test 卻發現 post 看起來表現更好，可以回頭換掉 selected 嗎？","hint":"一但回頭換選擇，就等於把 test 當成調參資料在用了。","answer":"不行，這一輪必須守住 validation 的選擇；如果有新的研究假說想驗證，請開新 protocol 並換用新的確認資料。"},{"id":"compute-budget","title":"算實驗成本","prompt":"60 steps × batch 12 × length 12，總共 5 個 seeds × 4 種 configs，整場實驗共訓練了多少 tokens？","hint":"先算出單一個 run 的量，再乘上總 run 數。","answer":"單一個 run 是 8,640 tokens；20 個 runs 合計共 172,800 tokens。"},{"id":"interaction","title":"消融交互作用","prompt":"要怎麼量測 warmup 的收益會不會隨著 normalization 位置不同而改變？","hint":"比較兩邊各自的 warmup 收益差值。","answer":"逐個 seed 算出 (post-constant − post-warmup) − (pre-constant − pre-warmup)，再針對這組差中之差做區間估計。"}],"checkpoints":[{"id":"hypothesis","title":"從原文提出可反駁假說","deliverable":"hypothesis.md 與公式推導","criteria":["明確指出原論文對應的機制與章節出處","在實驗前指定主指標與會推翻假說的反例條件","交代清楚本專案任務與原論文實驗任務的差異"],"reviewChallenges":[{"prompt":"在一個原報告沒涵蓋到的網路深度設定下，跑出了完全相反的結果。","questions":["原論文的理論中哪個機制其實早就能預測這個現象？要怎麼寫出可反駁的新假說？"]},{"prompt":"評審要求把「效果比較好」這種模糊說法改成可否證的定量預測。","questions":["明確寫出比較對象、主要評估指標，以及看到什麼數字就算推翻假說。"]}]},{"id":"protocol","title":"固定資料與比較條件","deliverable":"learner.py、implementation.json 與 protocol.json","criteria":["做好來源群組隔離，絕不讓同一來源跨 split 洩漏","normalization 的前向輸出與梯度回傳皆通過檢查","配對信賴區間函式通過各項控制案例測試"],"reviewChallenges":[{"prompt":"新蒐集的資料來自同一批使用者在不同日期的紀錄，訓練集與測試集之間可能有時間關聯。","questions":["重新定義資料的切分單位，並說明你的評估究竟想推廣到哪一個群體。"]},{"prompt":"手上的計算預算突然只剩一半，原本規劃的四格實驗全部跑不完。","questions":["在保留主要比較所需控制條件的前提下，重新縮小問題並凍結新規則。"]}]},{"id":"paired-study","title":"執行完整配對實驗","deliverable":"results.json、curves.svg 與 heldout.json","criteria":["四種配置至少跑滿五個配對 seeds","每個 seed 共用相同的初始權重以及 batch／token 預算","確認是由 validation 拍板配置之後，才打開 test 計算最終分數"],"reviewChallenges":[{"prompt":"五個 seed 裡面只有一個大幅改善，但拉起來平均值還是正的。","questions":["逐一拆解配對差、不確定性區間，以及下一輪最值得投入算力的驗證實驗。"]},{"prompt":"評審另外指定了一組新 seed 與不同的網路深度，要求現場重跑。","questions":["哪些凍結條件必須沿用？失敗的 runs 與實際計算成本要怎麼完整揭露？"]}]},{"id":"ablation","title":"用消融挑戰自己的方法","deliverable":"第二份 protocol 與逐 seed 比較","criteria":["至少設計一組只改動單一變因的對照實驗","實際量出交互作用或拆掉關鍵元件後的差異","完整保留負面結果與計算成本，不報喜不報憂"],"reviewChallenges":[{"prompt":"拔掉某個元件後分數反而上升，直接推翻了你原先的機制解釋。","questions":["先提出兩個彼此競爭的可能解釋，再設計單因素實驗把它們區分開來。"]},{"prompt":"兩個單獨測試都有效的改動疊在一起後，整體反而退步了。","questions":["算出兩者的交互作用，並檢討原本的消融設計漏掉了哪一組對照。"]}]},{"id":"research-review","title":"交付可重跑的研究論證","deliverable":"研究報告、reviewer 反例與修訂","criteria":["報告裡的每一個結論都能連回具體的實驗數字","新 seed 或新 depth 能交由同儕在乾淨環境獨立重跑","清楚寫出下一個實驗要驗證的機制與停損撤回條件"],"reviewChallenges":[{"prompt":"另一位工程師換到新環境重跑，卻得到方向相反的結論。","questions":["依序排查資料切分、超參數設定與實作細節，並寫明哪些主張必須撤回或縮小適用範圍。"],"application":"請同儕自己挑一組新條件重跑並留下完整指令與原始結果，再根據這些數據修訂研究結論。"},{"prompt":"研究主管只再給下一週的算力預算，要求你決定這條線要繼續衝還是喊停。","questions":["用五分鐘講清楚目前最大的不確定性在哪裡，以及哪個實驗能換回最高資訊價值。"],"application":"請另一位研究者評估你的下一步計畫到底可不可行，保留他提出的反例與你修正後的實驗設計。"}]}]},{"id":"capstone-research-stack","title":"從 tokenizer 寫到可訓練的 Transformer","subtitle":"九個核心介面直接接進訓練、續跑與分散式實驗","level":"Senior → Staff / Research Engineer","minutes":480,"prerequisites":["已完成 ML systems 基礎實驗","熟悉 Python、矩陣運算與反向傳播","安裝 PyTorch 2.0 以上"],"outcomes":["獨立實作 BPE、資料分組、LayerNorm、因果注意力與 AdamW","驗證 KV cache、梯度、斷點續跑與不等長 token DDP 的數值一致性","完成附帶可反駁假設的 GPU／資料消融實驗"],"commands":["Copy-Item starter.py learner.py","python evaluate.py --module learner --seed 17 --report result.json","python train.py --module learner --steps 60 --output runs/first","python distributed.py --module learner --world 2 --report runs/ddp.json","python test_cuda.py","python gpu_benchmark.py --device cpu --module eager --trace runs/cpu-trace.json --report runs/cpu-profile.json"],"references":[{"title":"BPE 原始 subword 論文","url":"https://aclanthology.org/P16-1162/"},{"title":"PyTorch SDPA","url":"https://docs.pytorch.org/tutorials/intermediate/scaled_dot_product_attention_tutorial.html"},{"title":"AdamW","url":"https://docs.pytorch.org/docs/stable/generated/torch.optim.AdamW.html"},{"title":"DistributedDataParallel","url":"https://docs.pytorch.org/docs/stable/generated/torch.nn.parallel.DistributedDataParallel.html"},{"title":"Triton fused softmax","url":"https://triton-lang.org/main/getting-started/tutorials/02-fused-softmax.html"},{"title":"NVIDIA NVRTC","url":"https://docs.nvidia.com/cuda/nvrtc/index.html"},{"title":"PyTorch Benchmark","url":"https://docs.pytorch.org/tutorials/recipes/recipes/benchmark.html"},{"title":"PyTorch Profiler","url":"https://docs.pytorch.org/tutorials/recipes/recipes/profiler_recipe.html"},{"title":"Stanford CS336 Systems","url":"https://cs336.stanford.edu/"},{"title":"PyTorch CUDA events","url":"https://docs.pytorch.org/docs/stable/generated/torch.cuda.Event.html"},{"title":"NVIDIA Nsight Systems","url":"https://docs.nvidia.com/nsight-systems/UserGuide/index.html"}],"exercises":[{"id":"token-boundary","title":"BPE 可以跨文件嗎","prompt":"假如訓練語料只有兩份內容都是 ab 的文件，第一次 merge 之後還能接著合併跨文件的邊界嗎？","hint":"計數器必須逐份文件單獨看 zip(tokens, tokens[1:])。","answer":"只能得出 (97, 98)→256 這一筆合併。每份文件各剩一個 token 之後就沒有相鄰 pair 了，應該直接停下來；硬把兩份文件串起來會學到假的跨文件邊界。"},{"id":"kv-offset","title":"第十個 token 的遮罩","prompt":"當 query 長度為 1、cache 裡的 key 長度累積到 10 時，cache offset 該設多少？又看得到哪些 key？","hint":"想想目前這個 query 在完整序列裡的 index 是多少？","answer":"offset=9，這個 query 能看見 key 0 到 9。要是誤用左上角的 1×10 causal mask，就只會看到 key 0。"},{"id":"ddp-tokens","title":"25 與 34 個 tokens","prompt":"兩個 ranks 各自算出 local mean loss，兩邊的有效 tokens 分別為 25 與 34，各自該乘上多少權重？","hint":"因為 DDP 會直接平均兩個梯度，所以要讓每個 token 最後拿到的權重剛好都是 1/59。","answer":"分別乘上 50/59 與 68/59，這樣合併後的總梯度剛好等於 (Σ25個梯度 + Σ34個梯度) / 59。"},{"id":"adamw","title":"把 decay 加進梯度會如何","prompt":"實作 AdamW 時如果先把 weight decay 加進 gradient 裡再去更新 m 與 v，哪一項演算法性質會變調？","hint":"想想看 decay 是不是順便混進了動量與 variance 估計？","answer":"衰減項會一起進入一階與二階動量，導致更新方向受到自適應縮放干擾。標準 AdamW 會直接對參數本身做衰減，讓 loss gradient 的動量保持乾淨獨立。"},{"id":"kernel-decision","title":"自製 kernel 什麼時候採用","prompt":"你自己寫的 softmax kernel 在 2048×1003 比框架快 15%，但在 17×31 卻慢了 40%，這時該怎麼選擇執行路徑？","hint":"評估產品真實流量的 shape 分布、呼叫比例與後續維護成本。","answer":"把效能實測結果依 shape、dtype 與硬體分段列出來，針對主要負載挑選路徑；像小列或罕見 shape 就可以退回框架內建實作。永遠先確保數值與梯度契約正確，再來比對端到端的實際收益。"}],"checkpoints":[{"id":"primitives","title":"完成九個核心介面","deliverable":"learner.py 與 primitives report","criteria":["通過 8 組獨立的數值、梯度與資料邊界測試","至少切換兩組沒用過的 seed 跑過驗證","能講清楚資料分組邏輯與 UTF-8 roundtrip 解碼細節"],"reviewChallenges":[{"prompt":"Tokenizer 撞到沒見過的字元，同時注意力層又收到全都是 padding 的輸入列。","questions":["定義每一層在邊界條件下的預期行為，並寫測試驗證輸出數值有限且遮罩沒有洩漏。"]},{"prompt":"把 softmax 輸入一口氣放大一千倍，再拿有限差分去核對梯度。","questions":["指出怎麼區分「純粹的數值精度誤差」與「公式實作寫錯」。"]}]},{"id":"training","title":"訓練並恢復同一實驗","deliverable":"checkpoint、training report 與資料規則","criteria":["訓練過程中 validation loss 確實有往下降","一口氣連訓與中途斷開續訓跑出來的參數完全對齊","只用 validation 挑選設定，拍板後才打開 test 評分"],"reviewChallenges":[{"prompt":"在更新完 optimizer 之後突然中止，接著拿同一份資料接續往下跑。","questions":["逐項核對模型參數、optimizer 動量、資料讀取位置與亂數狀態有沒有接對。"]},{"prompt":"資料集最後一個 batch 比前面小，同時又開啟了梯度累積。","questions":["要怎麼調整縮放方式，才能讓這一步的更新依然對應到相同的每樣本平均損失？"]}]},{"id":"distribution","title":"對齊多程序梯度","deliverable":"DDP report 與 token 權重推導","criteria":["拉起兩個真實程序完成 collective 通訊","每個參數的梯度都對齊單程序全 batch 基準","能清楚推導不等量有效 token 下的 scaling 權重"],"reviewChallenges":[{"prompt":"兩個 rank 分到的樣本數不相等，導致其中一個提前讀完資料。","questions":["怎麼確保兩邊的 collective 呼叫順序不會死結，同時又算對全域梯度？"]},{"prompt":"帶入完全一樣的 seed，結果單程序跟多程序跑出來的參數更新竟然不同。","questions":["循線抓出究竟是資料切分順序、reduction 歸約還是亂數狀態最先出現分歧。"]}]},{"id":"gpu","title":"量 GPU 路徑的收益","deliverable":"kernel_cuda_learner.py 或 kernel_learner.py、數值測試、latency 與 trace 分析","criteria":["strided 記憶體佈局、非 2 的次方寬度與極端大 logits 全數通過測試","固定 shape、stride、dtype 與硬體，比較中位數、IQR 與測量次數","明確點出加速收益在什麼樣的負載條件下會消失","記錄實際捕獲的事件類型，用 candidate／native 區段與 CUDA event 解釋一次效能差異"],"reviewChallenges":[{"prompt":"真實負載裡大多數矩陣都很小，導致自製 GPU kernel 單次算起來平均較快，整體端到端卻變慢了。","questions":["把啟動開銷、記憶體拷貝、同步等待與純計算時間拆開量測，拍板哪一條路徑才值得留在系統裡。"]},{"prompt":"故意改用非連續記憶體排列的 tensor layout，重新比對輸出正確性與效能。","questions":["檢查你的 kernel 暗中假設了哪些 strides？補上一個最小對照測試驗證。"]}]},{"id":"research-review","title":"讓同儕重跑並挑戰假說","deliverable":"report.md 與 reviewer 的反例","criteria":["全部 seeds 的實驗流程都能完整重跑","主動改變一個資料切片或模型因素來測試結論穩健度","根據實驗數據乾脆做出採用、縮小範圍或撤回的決策"],"reviewChallenges":[{"prompt":"評審換了一組 batch 與 seed 重跑，結果沒有重現你原本看到的改善幅度。","questions":["拿實際輸出的數字收斂原本的主張，並設計成本最低的下一輪驗證實驗。"],"application":"請另一位工程師從乾淨環境照著說明重跑一次，看看你的文件夠不夠讓人直接重建整個實驗。"},{"prompt":"評審要求在完全相同的 token 預算下，多拉進一個新的 baseline 對照。","questions":["怎麼確保比較基準不偏袒自己？把完整的選擇規則交給對方重跑確認。"],"application":"拿共同專案重跑出來的結果回頭檢查原結論，寫明哪些主張保留、哪些修改、哪些立刻停掉。"}]}]},{"id":"career","title":"面試與工程交付","subtitle":"挑選目標職務與難度，逐題練習技術追問；用六週實際交付作品、接受評審並完成修訂。","level":"Junior → Principal","minutes":810,"interview":true,"prerequisites":["完成至少一個本課程的工程專題","能實際執行測試，並講清楚一次程式碼修改的來龍去脈"],"outcomes":["拿真實作品說明系統的正確性、效能、故障行為與設計取捨","在面試追問下即時調整設計，並能用英文條理分明地解釋決策","完成同儕評審、修訂作品、系統交接與季度投資規劃"],"commands":[],"references":[{"title":"Google code review","url":"https://google.github.io/eng-practices/review/reviewer/looking-for.html"},{"title":"Google SRE incident response","url":"https://sre.google/workbook/incident-response/"},{"title":"OpenAI interview guide","url":"https://openai.com/interview-guide/"},{"title":"Amazon interview preparation","url":"https://amazon.jobs/content/en-gb/how-we-hire/interview-prep/software-development-topics"},{"title":"PyTorch DDP","url":"https://docs.pytorch.org/docs/stable/generated/torch.nn.parallel.DistributedDataParallel.html"},{"title":"Google SRE Implementing SLOs","url":"https://sre.google/workbook/implementing-slos/"},{"title":"Google SRE Error Budget Policy","url":"https://sre.google/workbook/error-budget-policy/"}],"exercises":[{"id":"payment-retry","title":"付款成功，但回應遺失","minutes":40,"prompt":"請設計一套付款 API。客戶端送出請求後遇上逾時而重送，同一筆付款甚至可能同時抵達兩個服務副本。請說明你的 API 契約、資料庫交易邊界、事件發送機制與對帳方式。","hint":"將「請求是否重複」、「款項是否已經移動」與「事件是否確實送出」這三件事，各自追蹤到資料庫的持久化狀態。","answer":"透過業務操作的 idempotency key 辨識同一筆付款，搭配資料庫唯一約束與交易把處理狀態及結果存下來；如果同一個 key 帶入不同內容，就直接回報衝突。扣款異動與 outbox 事件必須在同一個交易內提交，下游消費者則依據事件 ID 去重。當回應封包遺失、客戶端重送時，直接讀回先前保存的結果；若外部金流仍卡在未知狀態，就保留 pending 狀態並主動查詢對帳，絕不直接重扣一次。最後還得補上異常對帳與人工處理入口，並實測並行重送、行程中止、重複事件與補償流程。","followups":["跨區域網路斷線期間如果仍要繼續接受付款，哪一項系統行為必須加以限制？","資料庫交易已經提交，但 outbox worker 中途當掉，系統該怎麼恢復？","idempotency key 只保存一天夠嗎？這個保留期限該怎麼從業務重送窗口推導出來？"],"role":"swe","level":"senior"},{"id":"serving-incident","title":"LLM 服務突然變慢","minutes":40,"prompt":"在 RPS 沒有明顯變化的情況下，P99 延遲從 2 秒飆升到 15 秒，GPU 使用率跟著拉高，但成功率目前還沒往下掉。你只有 15 分鐘把使用者等待時間壓下來，請列出排查與處置順序。","hint":"RPS 沒變不代表工作量沒變，記得回頭檢查輸入與輸出 token 長度、排隊時間、批次大小、模型版本與下游依賴。","answer":"立刻把耗時拆解成 queue time、prefill、decode 與下游等待，同時比對近期的版本發布、token 長度分布與批次大小變化。接著限制系統可承受的 token 總工作量與排隊期限，必要時壓低輸出長度上限、暫緩低優先任務，或直接回復成舊版模型。恢復與否要看端到端有效請求的延遲與錯誤預算消耗；在找出真正瓶頸前，不要盲目把副本數或 batch size 翻倍。處置穩定後，記得持續觀察重試流量與積壓變化，並找時間用固定工作負載重現這次問題。","followups":["如果長請求只占流量的 5%，卻吃掉 60% 的 token 運算量，要怎麼定義系統公平性？","切回舊版模型雖然能止血，卻會拉低回答品質，這個取捨該由誰拍板？","在決定擴充 GPU 之前，你要怎麼估算一小時內實際能換來多少改善效益？"],"role":"ml-infra","level":"senior"},{"id":"research-review","title":"準確率變好，該發布嗎？","minutes":35,"prompt":"新的檢索流程在 500 題評估集上多答對了 12 題。不過團隊已經拿這 500 題反覆調參一個月，而且新版的延遲還增加了 40%。請規劃下一個能真正支持發布決策的實驗。","hint":"留意樣本是怎麼一路影響調參過程的；要把品質提升的代價和不同使用者切片放在一起看。","answer":"原本這 500 題已經參與過調參，不能再拿來當最終依據，必須另行準備一批全新保留測試資料，並事先訂好主要指標、關鍵失敗切片與發布門檻。評估時要用同一批樣本做配對比較，看清楚究竟哪些題目變好、哪些反而退步，並附上不確定性區間。接著透過消融實驗把檢索、重排與 prompt 改動分開來測，確認改善究竟來自哪一環；同時按真實長度分布量測 P50、P95、P99 延遲、token 成本與吞吐量。小流量試點期間密切盯著線上失敗與拒答率，上線前就要把擴大發布與立刻回復的條件一併訂死。","followups":["如果預算只夠再人工標註 100 題，你會怎麼設計抽樣策略？","整體平均分數提升了，但少數語系的表現明顯退步，這時候該怎麼做決策？","如果五個隨機種子裡只有一個變好，下一輪的實驗預算該怎麼分配？"],"role":"research","level":"senior"},{"id":"english-decision","title":"English technical deep dive","minutes":15,"prompt":"Explain a performance decision from your project in English. Describe the workload, the invariant you preserved, the evidence, and a tradeoff. Use your actual measurements.","hint":"Use five short parts: context, constraint, decision, evidence, next experiment.","answer":"A strong explanation identifies the bottleneck and names a competing option. For example: “I chose a bounded queue because downstream capacity was fixed. Extra workers increased waiting time in our test. Admission reduced timeouts at the cost of more immediate rejections. I would measure the retry traffic before expanding the rollout.” Replace the example with your own conditions and measurements.","followups":["Why did you reject the alternative?","The workload is ten times larger. Which assumption breaks first?","How would you explain the same choice to a product manager?"],"role":"general","level":"all"},{"id":"disagreement","title":"意見不同時，怎麼推動決策？","minutes":15,"prompt":"請挑選一個你親身參與過的技術分歧案例。用 STAR 架構說明背景、你的責任、具體行動與最終結果，讓評審清楚聽出哪一步是由你推動的。","hint":"先把雙方真正存在分歧的假設找出來，再說明你如何設計驗證把問題攤開。","answer":"有力的回答會把雙方主張各自成立的條件講清楚，交代你補上了什麼數據或實驗、決策最後如何拍板，以及事後有沒有需要回頭修正。結果完全可以是「最後決定放棄我原本的方案」，只要你能說出是哪一項具體證據改變了判斷。面對追問時，點出如果重來一次你會把哪一個關鍵動作提早做。","followups":["如果請當時立場不同的同事來描述這件事，他的說法會跟你有哪裡不一樣？","假如當時離上線只剩兩天，你會怎麼把這場決策縮小到來得及落地？","事後你怎麼確認團隊真的照著這個決定執行下去？"],"role":"general","level":"staff"},{"id":"principal-investment","title":"共用平台值得做嗎？","minutes":25,"prompt":"有三個團隊想整併一套共用推論平台。平台開發估計需要 12 個工程師週，各組遷移需要 4 個工程師週；預計完成後每週可省下 18 小時維運工時。請寫出投資評估、試點設計與停止條件，並說明如果實際採用率只有一半、每週節省工時也跟著減半時該怎麼調整。","hint":"從工時回收期算起，再把線上事故風險、產品交付速度與跨組採用成本一起放進決策天平。","answer":"前期總投入為 16×40 = 640 小時；如果每週確實能省下 18 小時，大約 35.6 週可以回本，但要是採用率砍半、每週只省 9 小時，回本時間就會拖長到約 71.1 週。實務上應該先挑一個團隊做小範圍試點，實際量測接入花費的天數、部署與回復流程有沒有變順，以及真正省下了多少維運工時。一旦發現共用介面反而讓另外兩組維護成本大增，就必須果斷縮小共用層範圍或停止繼續擴張。整份季度計畫要清楚壓上負責人、試點期限、擴大條件與退出成本。","followups":["產品團隊突然要求兩週內就要上線，你會優先砍掉平台裡的哪一部分功能？","第一組試用後說非常好用，第二組卻遲遲不願採用；你會優先驗證哪一件事？","如果這一季線上事故數變多了，但整體開發速度也確實加快，下一季預算該怎麼決定？"],"role":"general","level":"principal"},{"id":"burst-admission","title":"Senior：尖峰九十秒，佇列該放多大？","role":"swe","level":"senior","minutes":35,"prompt":"服務平常穩定處理每秒 2,400 件請求；遇到尖峰時會湧入每秒 3,000 件並持續 90 秒，之後降回每秒 1,800 件。起始沒有任何積壓，每件排隊資料占 2 KiB，而產品最多只允許排隊等待四秒。請估算完全不拒絕時的積壓量、記憶體占用與恢復時間，再設計一套 admission control。","hint":"累積速率取決於「到達率減去處理率」，而且進入恢復期時依然會有新請求進來。試著從四秒排隊預算反推佇列最多能收幾件。","answer":"在理想定速模型下，90 秒尖峰共會累積 (3000-2400)×90 = 54,000 件請求，占掉 105.47 MiB 記憶體，這批積壓大約相當於 22.5 秒的處理量。流量回落到 1,800 件/秒後，系統每秒只能淨消化 600 件，需要整整 90 秒才能清完。既然產品只給四秒排隊預算，佇列上限就只能容納約 2400×4 = 9,600 件；流量在第 16 秒就會頂到上限，接下來的 74 秒每秒必須拒絕 600 件，累計拒絕 44,400 件。實際動手做時，還得搭配每件任務的 deadline 與即時處理速率來判斷，不能把滿佇列一律收進來放到逾時。接著比較明確拒絕、低優先降級與預留容量三種做法，並驗證客戶端會不會因為重試而把流量放大；一旦系統容量往下掉，入場額度也要同步縮減，已經過期的任務更要在占用昂貴資源前及早退出。","followups":["如果下游依賴故障導致處理率掉到每秒 1,200 件，哪一項指標會最早觸發降載？請重算四秒內還能容納多少工作量。","客戶端一收到拒絕回應就立刻重送三次。請設計重試契約與驗證實驗，證明新策略真的能壓低有效請求的端到端失敗率。","VIP 任務絕對不能被一般流量卡死，但也不能無上限把資源吃光。請比較保留容量與加權公平佇列兩種設計。","同樣維持 3,000 RPS，但如果單筆請求的處理成本突然變成五倍，入場預算該改用哪一種可量測的工作單位來算？"],"followupAnswers":["處理率砍半後，同樣四秒的排隊預算只剩 4,800 件；如果佇列裡這時還堆著 9,600 件，必須立刻停止接收新請求或優先拒絕低優先任務，再依 deadline 清理已經來不及處理的積壓。觸發降載時要盯著實際可完成工作量與最老任務等待時間，不能只看 CPU 使用率。","介面設計上要給出明確的可重試狀態碼、Retry-After 標頭或帶有隨機分散（jitter）的指數退避，同時設定總重試次數與截止期限；實驗時分別量測原始請求與包含重試在內的總嘗試次數，確認流量放大倍數確實下降且有效任務完成率提升。","保留容量能給出最簡單的下界保證，但空閒時容易浪費資源；加權公平佇列則能在各類別之間共享閒置容量，但必須設定好每類的最大占用上限。驗證時建議同時跑「VIP 瞬間突發」與「一般流量長期常駐」兩種負載來對比。","可以改按預估的 CPU 時間、資料位元組數、token 消耗量或下游昂貴操作次數來計算成本預算，再拿實際執行成本定期回頭校正估算值。一旦單件成本分布劇烈變動，單看 RPS 已經無法準確對應系統的真實飽和點。"]},{"id":"slo-budget-release","title":"Senior：錯誤率恢復了，今天還能發布嗎？","role":"swe","level":"senior","minutes":30,"prompt":"最近七天系統累積了一百萬次有效請求，成功率 SLO 定在 99.9%，先前已經失敗了 250 次。今天有一段三十分鐘的異常期間，每分鐘湧入 1,000 次請求、失敗率 2%（這段流量也包含在一百萬次總量裡）。請計算目前還剩多少錯誤預算，再決定今天能不能發布一項高風險的資料結構變更。","hint":"錯誤預算是整個滾動窗口內可接受的總失敗次數；算出今天這場事故額外吃掉多少額度後，再回頭檢視剩餘餘額與近期消耗速度。","answer":"七天窗口總共容許 1,000,000 × 0.001 = 1,000 次失敗。今天這場事故消耗了 30 × 1,000 × 0.02 = 600 次，加上先前已經用掉的 250 次合計 850 次，整個窗口只剩 150 次（也就是 15%）的額度，而且事故期間的錯誤率高達目標容許率的二十倍。這時候合理的做法是延後高風險資料變更，先把已知的失敗路徑修乾淨；如果這個變更本身正是為了直接修復這起事故，就得拿「維持現況」與「小範圍發布」的預期風險來權衡，並壓好即時停止與回復的門檻。動手前得先跟產品及服務負責人對齊同一套錯誤預算政策，確保大家用的都是同一個有效請求定義。表面成功率恢復後，別忘了再確認排隊等待、重試次數、有效結果與延遲，免得 HTTP 200 掩蓋了根本沒做完的工作。","followups":["事後發現這場事故裡有 400 次失敗其實是政策明確排除的測試流量。請重新計算剩餘預算，並解釋為什麼分母也必須跟著調整。","雖然總體成功率已經達標，卻有 5% 的使用者足足等了三十秒。你會補上哪一個使用者旅程的 SLI？","產品團隊堅持今天一定要發布，因為明天有大型行銷活動。請提出「小流量試點」、「功能縮減」與「延後發布」三個選項，並說明各自該由誰來做決定。","同類型的微幅事故幾乎每週重複上演，但單次都剛好沒撞到停止門檻。下一季你會怎麼安排修復工作並驗證改善成效？"],"followupAnswers":["剔除這 400 筆測試失敗後，總分母降為 999,600、有效失敗為 450 次，按比例算出的預算上限為 999.6 次、剩餘 549.6 次；如果團隊規定採用整數失敗門檻，容許上限就是 999 次，尚餘 549 次。最重要的是排除規則必須事先寫死且口徑一致，絕不能事後才挑掉不利的樣本。","把「在使用者期望期限內交付有效結果」定義為 good event，並對成功請求額外設定延遲目標。監控時要拆開看不同使用者旅程與關鍵切片，確保背景非同步工作也按實際完成狀態計算，而不是一收到伺服器回覆就當成成功。","選擇小流量試點必須具備快速回復機制與足夠細緻的觀測；功能縮減則是只保留活動非用不可的核心流程；延後發布則要把商業活動損失與系統可靠性代價攤開來比。這三個選項應由服務負責人與產品負責人依照事前約定的錯誤預算政策共同選擇，並各自承擔相應結果。","按整個季度裡同類事件累積消耗的錯誤預算與工程恢復工時來排序，優先挑出能消除主要使用者衝擊的修復項目，替每一項指派明確 owner、完成期限與重現演練；改動上線後，在相同時間窗口下對比錯誤預算消耗趨勢是否有真正降下來。"]},{"id":"migration-cdc-cutover","title":"Staff：五億筆資料遷移，寫入一刻不能停","role":"swe","level":"staff","minutes":45,"prompt":"舊資料庫裡有五億筆資料，backfill 速度是每秒兩萬筆，而線上持續寫入維持在每秒兩千筆。新庫在 backfill 完成後，每秒最多能套用兩萬五千筆變更。請估算新庫最早何時能追平舊庫，並設計快照、變更日誌、切流與回復流程——期間必須妥善處理刪除、重送以及亂序更新。","hint":"動手搬資料前，必須先把快照所對應的日誌基準位置固定下來；計算追平速度時，別忘了扣掉仍在持續湧入的新變更。","answer":"backfill 五億筆資料需要 500,000,000 / 20,000 = 25,000 秒，約 6 小時 56 分 40 秒；這段期間又會累積大約 5,000 萬筆新變更。之後新庫的淨追平速率為 25,000 − 2,000 = 23,000 筆/秒，還得再追約 2,174 秒（約 36 分 14 秒），所以理想狀況下的總耗時約 7 小時 32 分 54 秒。架構上一定要讓快照跟起始日誌位置嚴格對齊，並靠每筆資料的單調遞增版本號來套用更新與刪除標記（tombstone），防止較慢的 backfill 或重送訊息蓋掉更新的值與刪除紀錄。變更事件可以在 backfill 結束後依序 replay，也可以並行套用再交給版本號比對擋關。切流前要同時檢查業務不變量、複製落後量與代表性查詢，並先經過 shadow read 驗證再分批把讀取流量切過去。如果需要回復，必須確保新庫寫入的資料在舊庫也表達得出來或能逆向回放，並事先明定出現資料分歧時由誰出面處理。","followups":["變更日誌目前只保留六小時，但 backfill 跑完就將近七小時了。你會選擇延長日誌保留、改做分段快照，還是重建整條流程？請順便估算磁碟代價。","如果同一筆資料先被刪除，後來又用完全相同的 ID 重新建立，版本號與 tombstone 要怎麼分辨這是一個全新的生命週期？","新版資料模型加了舊庫無法表達的新欄位，結果切流後才抓到嚴重錯誤。回復契約應該在發布流程的哪一個階段先處理掉？","財務、數據分析與線上服務三個團隊對「切流成功」的定義都不一樣。請寫出一份共同驗收標準，並列出各組必須各自簽認的差異檢查。"],"followupAnswers":["六小時只留得下大約 4,320 萬筆新增變更，撐不到整段 backfill 結束。最快的方法是把保留時間拉長到超過「backfill 時間＋追平時間＋故障緩衝餘裕」，新增的磁碟成本就用「單筆事件平均 bytes × 每秒事件數 × 保留秒數」來算。萬一儲存空間受限沒辦法拉長保留，就把資料切段做快照，每一段各自對齊自己的日誌起始位置來追平。","必須使用跨越重建後依然單調遞增的版本號，或是把明確的物件 generation 編號跟版本號綁在一起；屬於舊 generation 的刪除 tombstone 絕對不能拿來砍掉新建立的生命週期。測試時一定要跑過「delete → recreate → 晚到的舊 update」這組順序。","在開始寫入新格式之前，就得先部署兩邊都能讀懂的相容層或可逆轉換邏輯，確認無誤後才逐步開啟新欄位寫入。一旦新資料已經產生不可逆的狀態，切出問題時就不能硬切回舊邏輯，而要改採 forward fix，或至少保留讀取新資料的相容路徑。","共同驗收可以看「已提交資料完整度、版本號單調性與複製落後上限」；在此之上，財務組還要核對帳務不變量、分析組確認聚合口徑與時間範圍、線上服務組則驗證讀己之寫（read-your-writes）與查詢延遲。每個團隊具體的核對指令與停止門檻都必須直接寫進切流計畫裡。"]},{"id":"revocation-streaming","title":"Staff：回答還在串流，文件權限被撤銷","role":"ml-infra","level":"staff","minutes":40,"prompt":"線上 RAG 系統有五個服務副本，向量索引每十五分鐘更新一次。產品要求當文件權限被撤銷時，必須在一秒內停止任何新的敏感資料揭露，而單次回答最長會串流三十秒。請設計檢索、重排、生成與串流各個階段的授權檢查時點，並說明當權限服務短暫連不上時系統該怎麼反應。","hint":"索引資料的新鮮度要求與授權撤銷的生效期限完全是兩回事。從拿到第一個候選文件一路追到最後一個送出的 chunk，標出每一個可能不小心沿用舊權限的角落。","answer":"候選向量索引可以容忍稍舊一點的內容，但能進到排序清單與送入模型的每一份文件，都必須經過有效授權驗證。開始生成回答前要先核對文件與權限版本號；進入最長三十秒的串流期後，還必須透過即時撤銷通知或極短有效期的本地授權，讓五個副本都能在一秒期限內切斷後續 chunk。這寶貴的一秒預算必須妥善切分給事件傳播、版本確認與輸出緩衝區，而且輸出端要能直接丟棄已經生成但還沒送出網卡的內容。實作上可選「強一致授權查詢搭配小批次查驗」，或是「推送撤銷訊息搭配短效期本地授權」，兩者在系統吞吐量與故障行為上的取捨截然不同。一旦發現權限狀態超過允許時效卻連不上權限服務，就應該寧可暫停受保護內容的輸出，等連線恢復並重新取得授權後再繼續。測試時務必覆蓋檢索前、生成中與發送前撤銷三種時機，同時模擬其中一個副本漏收通知、斷線重連以及撤銷後重試的情境。","followups":["模型都已經讀過敏感的 context 了，這時候只把最後顯示的引用連結拿掉夠嗎？請指出生成與輸出端需要取消到什麼程度。","權限服務目前最多只能承受現在十分之一的 QPS。比較批次查驗、短租約與推送訂閱三種方案，在降壓同時怎麼繼續守住一秒期限？","如果接下來要支援離線使用的客戶端，哪些產品行為必須重新定義？這項變更該由誰拍板接受？","萬一其中一個服務副本的系統時鐘慢了兩秒，要怎麼避免只靠本機絕對時間去誤判授權還沒過期？"],"followupAnswers":["絕對不夠，因為敏感文字在模型內部已經會影響後續生成的每一個 token。收到撤銷時必須立刻取消相關的生成任務，把緩衝區裡還沒送出的輸出 buffer 清空並直接中斷該次回答；至於已經送出到使用端畫面的內容如何處理，則依產品安全契約執行，不能只刪掉引用連結交差。","批次核對能減少網路往返次數，短租約可以省下每個 chunk 都去查授權的開銷，推送訂閱則能加速失效通知。設計時用「最大傳播延遲＋租約剩餘時間＋輸出緩衝延遲」來推導總上界，只要服務失聯時間超過這個有效期限，就立即暫停所有受保護內容的輸出。","離線客戶端一旦斷網就收不到即時撤銷通知，產品上必須改選「到期即自動鎖定的短授權」、限制離線可下載的內容範圍，或明確公告離線撤銷的生效上限。這類改變使用者體驗與資料安全邊界的契約，必須由產品負責人與資料安全負責人一起拍板。","應該改用經過服務端確認的短有效期搭配單調遞增的經過時間（monotonic clock），或直接請授權服務驗證版本號與租約；如果非用絕對時間不可，就把系統允許的最大時鐘偏差直接從期限裡扣除。測試時除了正常同步，更要專門測時鐘偏差、機器休眠喚醒與斷線重連。"]},{"id":"uneven-ddp-gradient","title":"Research：兩張卡都正常，合起來的梯度卻錯了","role":"research","level":"senior","minutes":40,"prompt":"兩個 DDP rank 各自使用 local mean loss 訓練。rank 0 分到兩個有效 token，某個參數的平均梯度是 4；rank 1 分到六個有效 token，同一個參數的平均梯度是 10。底層 collective 會直接對兩個 rank 的梯度取平均。請算出實際發生的更新量與正確的 token-level mean gradient，並推導修正公式。","hint":"每個有效 token 理應分到完全相同的權重。先把全體有效 token 的梯度總和寫出來，再看 DDP 額外幫你除以了幾個 rank。","answer":"DDP 直接取平均會算出 (4+10)/2 = 7，但正確的 token-level 平均應該是 (2×4+6×10)/8 = 8.5。既然 DDP 會在同步後把兩個 rank 的梯度相加除以 world_size，各 rank 在計算 local mean loss 時就必須先乘上 world_size × local_valid_tokens / global_valid_tokens；換算下來 rank 0 與 rank 1 的權重分別是 0.5 與 1.5，平均後剛好是 (2+15)/2 = 8.5。另一種等價寫法是直接算 local sum loss，再統一乘上 world_size / global_valid_tokens。要注意這裡的 global_valid_tokens 必須涵蓋這整個 optimizer step 底下的所有 rank 以及累積的 microbatch，而且 padding token 絕對不能算進去。驗證時可以把隨機層關掉或固定種子，拿「單一行程一次吃進同一批有效 token」的更新結果當基準，逐項比對梯度與更新後的參數。最後測試務必涵蓋不等長序列、某 rank 零有效 token、gradient accumulation 以及從 checkpoint 恢復續訓。","followups":["假設一個 step 累積兩個 microbatch，有效 token 數分別是 8 與 2。如果直接把兩個 microbatch 的平均梯度再平均會出什麼錯？請推導整個 optimizer step 的正確分母。","遇到某一個 rank 剛好分配到零個有效 token 時，它還需要參與哪些 collective 通訊？又要怎麼維持與其他 rank 完全相同的運算次序？","訓練到一半某個 rank 發生 OOM，如果只讓那個 rank 重跑自己的 batch、其他 rank 卻已經更新了參數，會出什麼事？請列出哪些狀態必須綁在一起恢復。","改成 mixed precision 搭配 gradient clipping 之後，clipping 應該在什麼尺度下、哪一個同步階段執行？要怎麼用固定資料驗證它完全正確？"],"followupAnswers":["每個 microbatch 各自先除一次平均，會讓只有 2 個 token 的小批次拿到過大的權重。正確做法是在整個 optimizer step 期間只累加 loss sum 與有效 token 總數，最後再依全域有效 token 分母統一縮放梯度；如果架構上沒辦法預先知道總數，就必須在參數更新前對累加結果做一致的重縮放。","即使某個 rank 沒有任何有效 token，仍要建立一個仍舊連在模型計算圖上的零值 loss，按照完全相同的順序參與梯度同步與 token 數量統計的 collective。如果出現極端情況、所有 rank 的總有效 token 都為零，大家就必須同步跳過這一次 optimizer step 並一致處理 learning rate scheduler。","一旦只重跑單一 rank，各卡之間的模型參數與資料讀取進度就會徹底分歧。出錯時必須從同一個已提交的 checkpoint 把模型權重、optimizer 狀態、scheduler、loss scaler、資料讀取游標與隨機數狀態全部一起恢復，並重放還沒跑完的全域 step。","順序上要先完成正確的 token 權重縮放、梯度同步以及 loss-scaler 的 unscale，接著再對各卡完全一致的全域梯度做 clipping，最後才執行 optimizer step。驗證時要拿單一行程的結果來比對更新後的參數，並涵蓋「有觸發裁切」、「沒觸發裁切」以及「梯度溢位跳步」三種案例。"]},{"id":"group-leakage-evaluation","title":"Research：測試分數很好，文件版本洩漏了答案","role":"research","level":"staff","minutes":40,"prompt":"資料集裡有一百份原始文件，每份各自衍生出十個內容近似的版本。有位工程師沒注意到版本關聯，把每一版獨立用 80%/20% 的機率隨機切進 train 與 test。請算出同一個來源同時出現在訓練與測試兩邊的機率，並重新設計切分方式與兩個模型的比較實驗——這輪評估預算最多只能人工標註兩百題。","hint":"必須讓同一份來源與它的所有衍生版本完全落在同一邊，才不會跨切分洩漏。同時想想看，如果兩百題測試集裡有大半來自同一份文件，這個分數還剩多少獨立參考價值？","answer":"一個來源的十個版本同時跨進 train 與 test 的機率高達 1 − 0.8^10 − 0.2^10，大約是 89.26%。修正做法是必須以「原始文件及其所有衍生版本」作為群組單位來切分；如果上線後是要預測未來的內容，還得再沿時間軸切分，並清掉跨時間區段的近似複本。接著把訓練、調參與最終保留評估各自拆出互不重疊的來源群組；手上的兩百題標註預算則依照關鍵使用情境與重要失敗切片分層抽樣，並事前寫死主要評估指標與最小值得發布的改善幅度。比較兩個模型時拿同一組題目做配對比較，看清楚改善與退步各落在哪一類題型；計算不確定性區間時也要以「來源群組」為抽樣單位，避免把同一份文件改寫出的十題當成十份獨立證據。等模型挑選完全定案後再跑一次最終保留集，並把延遲、執行成本與拒答率一起放進發布報告。","followups":["如果資料裡的版本來源標籤本身就不可靠，手上只有 URL、時間戳記與文字內容片段，你要怎麼人工抽查分組品質並修正切分？","模型整體平均提升了 3%，但某個罕見語系卻退步了 20%。要怎麼定義分層的發布或回復門檻，而不只是盯著總平均看？","同一個模型連換五個隨機種子分數都提高了，但事後發現資料切分依然存在洩漏。這時候下一筆實驗預算最該花在哪裡？","這兩百題測試集已經被研究團隊反覆翻看過太多次。要怎麼重新建立乾淨的保留測試集，過去哪些歷史結論又必須重跑驗證？"],"followupAnswers":["可以先利用 URL 網域、路徑相似度與內容指紋建立候選群組，再人工抽查有沒有近似版本被拆到不同組、或是無關來源被誤併成同一組；補齊能人工解釋的關聯規則後按群組重新切分。每次群組規則修正後，測試集也必須重新抽取並記錄抽樣理由。","替每個重要的語言與任務切片先訂下最低品質底線；如果只有部分語言受損，可以只對通過門檻的語系或任務開通新版，其餘流量繼續路由給舊模型並隨時保留回復能力。判定某個切片的退步是否足以擋下發布時，還要同步檢查該切片的樣本數夠不夠與實際錯例的嚴重度。","當務之急是立刻修復資料切分邏輯、清掉來源重疊並重建乾淨的保留來源集。多跑幾個隨機種子頂多只能檢查訓練過程的隨機波動，繼續在同一份洩漏資料上重複跑分，完全無法證明模型面對新來源時的真正泛化能力。","從完全沒參與過調參的新來源以及新的時間區段重新抽樣，並把題目與評估腳本事前固定下來。所有當初依靠舊測試集挑出來的模型與設定，都必須在新的乾淨保留集上全部重跑一次，重新比較成本與實際效果後再定案。"]},{"id":"kv-capacity-budget","title":"ML Infra：KV cache 把副本撐爆了","role":"ml-infra","level":"senior","minutes":40,"prompt":"某個模型共有 32 層、8 個 KV heads、每個 head dimension 為 128，K 與 V 都使用 2 bytes 儲存，單一序列最長保留 4,096 個 token。扣除模型權重與其他工作區之後，GPU 上還剩下 12 GiB 可用空間，其中 2 GiB 必須留作約定的安全餘裕。請算出每條序列的 KV cache 大小與系統最多能同時容納幾條序列，再據此設計 admission 與排程策略。","hint":"計算時別忘了 K 和 V 各占一份，而且題目給的是 KV head 數，不要拿 query head 數來乘。設計入場控制時，得同時把輸入長度與「還沒生成出來的輸出 token」算進去。","answer":"每個 token 消耗的 KV cache 為 2×32×8×128×2 = 131,072 bytes，也就是 128 KiB；換成 4,096 個 token 的完整序列就是 512 MiB。扣除 2 GiB 安全餘裕後，剩下的 10 GiB 在最大長度假設下理論上可容納 20 條序列。實作上可以依據每個請求的最大輸入加輸出長度做固定預留，也可以採用動態分頁配置並訂好明確的中止或排隊條件——動態配置平常利用率較高，但一旦大量長輸出請求同時湧入，還是會互相搶爆記憶體。這些容量算式只是候選配置的起點，上線前一定要實測實際的 allocator 行為、分頁碎片浪費與共享 prefix 的節省量來校正。排程層另外需要壓住單步的 prefill 總工作量與 decode 等待時間，並持續監控各租戶的 time-to-first-token、每 token 延遲、請求取消後的記憶體釋放狀況以及峰值占用。","followups":["如果把模型的 KV heads 改成 4 個、其他條件維持不變，容量會變成多少？除了記憶體變省，模型品質與實際吞吐量還要驗證哪些項目？","線上有一半的序列只有 256 個 token，但少數請求會一路長到 32,768 個 token。請比較「固定預留」、「分頁配置」與「長短請求分流」這三種策略的優劣。","客戶端取消請求後，GPU 記憶體監控卻沒有立刻往下掉。你要怎麼區分這到底是「還被引用的 KV block」、「allocator cache」還是「真正的記憶體洩漏」？","新版模型更新讓 prefill 速度變快一倍，但 decode 速度卻慢了 20%。哪一種工作負載會因此受惠，小範圍試點又該怎麼抽樣評估？"],"followupAnswers":["KV heads 減半後，單條 4,096 token 序列降為 256 MiB，同樣 10 GiB 預算理論上可以容納 40 條。不過這屬於模型架構改動，上線前必須重新驗證模型品質、數值穩定度、底層 kernel 支援度與實測吞吐量，不能光憑容量翻倍就直接推論服務速度也跟著翻倍。","固定預留最容易算出安全上界，但對大量的 256 token 短請求極度浪費；分頁配置能大幅降低碎片並按需成長，不過得嚴格控制最壞情況下的總 token 數以免被長請求同時打爆；長短分流則能有效保護短請求的低延遲，代價是兩邊的空餘容量比較難互相借用。","先盤點目前還在執行中的請求數與實際被引用的 KV block 數量，再對比框架層的 allocated 與 reserved 記憶體以及行程總用量。請求取消後，allocator 本來就會暫時留著快取供後續重用；只有當反覆取消請求時，活躍配置量與實際占用仍持續單調往上爬，才代表真的有沒釋放乾淨的引用洩漏。","「長 prompt、短輸出」的工作負載主要由 prefill 主導，會明顯受惠；相反地，「短 prompt、長輸出」的請求則會被 decode 退步拖慢。試點時應該依照線上真實的輸入輸出長度分布與租戶切片來抽樣，同時對照首 token 延遲、每 token 延遲、總請求耗時與單位成本，分階段小心驗證。"]},{"id":"platform-boundaries","title":"Principal：三個團隊要共用平台，誰的需求先妥協？","role":"ml-infra","level":"principal","minutes":40,"prompt":"公司裡三個團隊打算整併出一套共用資料平台：付款服務要求已確認的扣款必須立刻查得到，且 P99 延遲小於 80 ms；離線訓練可以接受一小時的資料落後，但每天要吞下 40 TB；RAG 系統則要求文件權限撤銷在一秒內生效。這一季你手上有十二個工程師週的預算。請畫出共用邊界、試點計畫、資源配置與停止條件，並說明如果其中一組拒絕採用該怎麼處理。","hint":"先找出三組人真正能共用的基礎契約，再把彼此衝突的資料時效與故障容忍度拆開；別把「同一平台」硬做成一顆誰都改不動的單體。","answer":"共用層應該聚焦在統一的身分驗證、資料契約、可追蹤事件格式與維運操作標準，底層儲存與讀取路徑則讓各團隊依自己的延遲和一致性需求分開選擇。舉例來說，付款服務繼續走強一致交易與對帳來確保扣款結果；離線訓練走高吞吐量、可重放的批次管線；RAG 的授權檢查則走符合一秒生效期限的專用路徑。手上的十二個工程師週，可以先把四週投入一個具有代表性的跨組試點、兩週補齊接入與回復工具，剩下六週再依試點成果決定往哪裡加碼。這只是一個供團隊評審的起案，正式拍板前還要比對各組的接入工時、故障波及範圍、使用者指標與長期維護負擔。如果某個團隊拒絕採用，請對方一起跑一個真實整合案例，攤開來看是介面缺了關鍵能力還是真的毫無收益；只要發現共用層帶來的成本高於可量測的淨收益，就果斷縮小平台邊界並停止強制遷移。","followups":["管理層要求在今年底前把所有舊儲存系統全部關掉。請提出分階段的退出路線圖，並寫明每個階段還必須保留哪些恢復能力。","剛剛試點成功的團隊，流量只有另外兩組的百分之一。在決定全面擴大採用前，必須先補做哪一項容量與故障實驗？","這套平台最後發現只省下很少的維運工時，卻讓新模型上線速度快了一大截。你要怎麼定義並量化這項商業價值？","負責平台開發的兩位資深工程師即將離職。哪些系統責任、介面邊界與維運操作能力必須優先交接，又該怎麼驗證接手的人真的做得來？"],"followupAnswers":["必須把資料契約對齊、雙寫或寫入相容層、各個消費端逐一切換，以及停止舊系統寫入切分成明確階段，而且每一階段都得綁好對帳核對與回復期限。務必確認所有仍依賴舊儲存的讀取端都已經切換到替代路徑，才能踏進不可逆的關機步驟。","應該拿實際流量的等比例負載與極端偏斜尖峰來重播，並主動注入單一副本掛掉、分區斷線與依賴服務故障，觀察排隊累積、權限一秒生效期限與恢復耗時——尤其要測試共用元件出事時，會不會把三個團隊一次全部拖下水。","可以用「模型開發完成到實際承受線上流量的交付時間」、「部署成功率」、「出事後的回復耗時」以及「每次新接入耗費的工程師工時」來衡量，並拿過去類似複雜度的發布紀錄作對照，把平台效益直接扣回實際的產品交付速度。","直接讓接手者獨立動手完成一次新服務接入、一次故障恢復與一次版本回復，原作者在旁邊只負責觀察並記下卡住的地方。把盤點出來的系統權責、問題升級路徑與可執行的救火指令全部補進交接手冊，再依照演練結果重新安排剩餘的工程預算。"]},{"id":"incident-leadership","title":"Staff：事故現場有兩個合理但衝突的修法","role":"swe","level":"staff","minutes":30,"prompt":"新版本發布後，端到端請求逾時率從 0.2% 驟升到 8%；然而服務本身只回報了 0.3% 的錯誤率，現場只看到資料庫連線池已經塞滿。工程師甲主張立刻把 worker 數量加倍，工程師乙則主張馬上回復舊版本。你手邊有這兩位工程師與二十分鐘時間，請安排處置分工、驗證方式與對外溝通，並說明什麼時候該推翻原本的決定。","hint":"先追清楚請求到底卡在哪一段等待。把「止血降低影響」與「追查根本原因」拆給不同人做，並確保同一時間只做一個可觀測的調整。","answer":"第一步先看端到端請求成功率以及佇列、資料庫連線的等待時間來確認影響範圍，同時把事故指揮與對產品團隊溝通的角色集中在同一個人身上。接著馬上分工：第一位工程師負責追查新版是不是增加了額外查詢、拉長了交易持有時間或占住連線；另一位則立刻準備已經驗證過資料相容性的回復路徑，並同步調降入場流量、提前取消已過期的請求。在資料庫連線池已經塞滿的情況下盲目加倍 worker，只會讓更多請求擠進來搶連線、把排隊時間拉更長，所以當下應優先用可回復的小改動壓低真實負載。只要版本與資料格式相容且新版本高度可疑，就先果斷回復舊版，緊盯逾時率與積壓有沒有跟著下降；萬一回復會破壞剛寫入的新格式資料，就改用功能開關停用新路徑或直接限流。整個過程維持一次只驗證一個主要改動、定時向團隊同步狀態，等服務恢復正常後再用相同的工作負載重現根因並補齊測試。","followups":["版本回復之後，服務自身的錯誤率確實降下來了，但端到端使用者依然還在逾時。接下來應該立刻檢查哪幾段排隊、重試或快取狀態？","堅持要查根因的工程師甲正好是該模組的原作者，認為沒找到證據前不該輕易回復。你要怎麼透過時間期限與共同驗收門檻推動決策？","萬一這起事故剛好發生在你自己主導的發布上，請用一段具體的行為題回答，說明你的責任歸屬、當場做的取捨以及事後的流程修正。","交班時刻到了，另一組團隊進來接手值班，你只剩五分鐘可以交接。哪幾項目前狀態、已做變更、下一步動作與停止條件絕對不能漏？"],"followupAnswers":["這時要追查下游依賴的等待時間、客戶端是否還在瘋狂重試、先前累積下來的佇列積壓，以及快取失效造成的穿透流量；數據上必須把「原始請求」和「包含重試的總嘗試次數」拆開來看。服務內部的錯誤率下降只是第一步，一定要確認端到端請求完成率與等待時間都真正恢復才算結案。","可以提出一個有明確時間盒（time-boxed）的小實驗：在確保資料相容且可回復的前提下，先切一小部分流量回舊版，直接比對兩邊的等待時間與資料庫連線持有時間。讓雙方用事前同意的使用者影響門檻來拍板止血，並承諾等服務恢復後再回頭繼續深挖根因。","回答必須清楚點出當初你放行了什麼變更、哪一項關鍵假設後來證實錯了、事故當下你做了什麼把影響壓下來，以及事後怎麼把這個失敗條件補進自動化測試或發布流程。全程拿實際影響數據與後續重演測試結果來說明改善，不要把責任推給『有人操作失誤』。","交接必須包含這幾項：目前對使用者的實際影響、已經發布或停用的版本與設定開關、即時監控儀表板連結、已經排除的假設清單、下一個要執行的單一動作、何時該停止或回復的明確門檻，以及各相關聯絡人；最後記得請接手的人當場覆述一次他準備做的第一步。"]}],"checkpoints":[{"id":"brief","title":"第 1 週：問題與基準","deliverable":"挑選一個可執行的專題並重現核心問題，交付一頁需求說明、資料流圖、實際執行輸出與成功條件。","criteria":["說清楚受影響的使用者，以及必須維持不變的系統行為","讓另一位工程師照著相同指令就能重現問題","列出規模估算、成本假設與最可能推翻目前方案的關鍵假設"]},{"id":"implementation","title":"第 2 週：實作與 code review","deliverable":"交付可執行的修正程式、能攔住原問題的自動化測試，以及一段說明設計取捨的 PR 描述。","criteria":["原本的錯誤能讓新增測試失敗，修正後轉為通過","測試涵蓋空輸入、錯誤路徑與核心邊界條件","根據至少一則具體的審閱意見修改程式並完成修訂"]},{"id":"failure","title":"第 3 週：故障與恢復","deliverable":"主動注入一種行程中止、網路異常、佇列塞滿或資料品質故障，並整理出時間線、使用者影響與恢復指令。","criteria":["驗證故障發生前後的系統不變量依然成立","從使用者真正看得到的結果判斷系統是否已經恢復","回復流程必須納入積壓請求與重試潮帶來的第二波負載"]},{"id":"experiment","title":"第 4 週：效能與消融","deliverable":"在相同工作負載下比較兩種實作方案，附上量測環境、輸出結果、圖表或表格與成本分析。","criteria":["寫明資料切分方式、工作負載與可重跑驗證步驟","同時比較正確性、延遲表現、資源消耗與執行成本","指出結論成立的邊界範圍，以及出現何種結果會改變決定"]},{"id":"adoption","title":"第 5 週：採用與評審","deliverable":"讓另一位工程師直接照著 README 操作，把對方卡住的步驟與評審意見轉化成具體修正。","criteria":["評審者手上拿得到可執行專案與明確的驗收條件","回饋意見能精準指到作品的具體位置與實際行為","附上修訂後成果，以及下一輪仍待驗證的項目清單"]},{"id":"handover","title":"第 6 週：交接與技術深談","deliverable":"整理出維運操作手冊、五分鐘口頭展示與英文技術說明，並提出下一季的投資、採用與停止條件。","criteria":["另一位工程師光靠這份手冊就能完成部署、操作與恢復","能現場接住三個「限制條件改變」的進階追問","季度投資計畫明確包含成本、負責人、試點對象與退出條件"]}]}]};
(function(root){
  'use strict';
  const fmt=(value,places=6)=>Number(value).toFixed(places).replace(/\.?0+$/,'');
  function gradient(x,step){
    const q=x*x,p=q*x;
    return {x,q,p,z:q+p,dx:step>=3?q+2*x*(1+x):step>=2?q:0,dq:step>=2?1+x:step>=1?1:0,dp:step>=1?1:0,dz:step>=1?1:0};
  }
  function weighted(n0,n1,g0=2,g1=8){
    const total=n0+n1;
    return {total,scale0:2*n0/total,scale1:2*n1/total,naive:(g0+g1)/2,correct:(n0*g0+n1*g1)/total,weight0:1/(2*n0),weight1:1/(2*n1),tokenWeight:1/total};
  }
  function pages(step){
    const a=step>=2?7:step>=1?6:5,b=step>=3?0:4;
    const mapA=a>6?[0,2,4]:[0,2],mapB=b?[1,3]:[];
    const cells=Array.from({length:5},()=>['·','·','·']);
    for(let i=0;i<a;i++)cells[mapA[Math.floor(i/3)]][i%3]='A'+i;
    for(let i=0;i<b;i++)cells[mapB[Math.floor(i/3)]][i%3]='B'+i;
    const free=[0,1,2,3,4].filter(p=>!mapA.includes(p)&&!mapB.includes(p));
    return {a,b,mapA,mapB,cells,free};
  }
  function attention(position,wrongMask){
    const keys=wrongMask?[0]:Array.from({length:position+1},(_,i)=>i);
    const context=keys.reduce((sum,i)=>sum+(i+1)*10,0)/keys.length;
    return {keys,context,expected:10*(position+2)/2};
  }
  function dpo(policyGap,beta){
    const referenceGap=-.5,margin=beta*(policyGap-referenceGap);
    const loss=Math.max(-margin,0)+Math.log1p(Math.exp(-Math.abs(margin)));
    const sigmoidNegative=margin>=0?Math.exp(-margin)/(1+Math.exp(-margin)):1/(1+Math.exp(margin));
    return {margin,loss,chosenGradient:-beta*sigmoidNegative,rejectedGradient:beta*sigmoidNegative};
  }
  function render(scene){
    const field=name=>scene.querySelector('[name="'+name+'"]');
    const num=name=>Number(field(name).value);
    const set=(name,value)=>scene.querySelectorAll('[data-cv-value="'+name+'"]').forEach(el=>el.textContent=String(value));
    const result=scene.querySelector('[data-cv-result]');
    const kind=scene.dataset.cvModel;
    if(kind==='gradient'){
      const x=num('x'),step=num('step'),g=gradient(x,step);
      for(const key of ['x','q','p','z'])set(key,fmt(g[key]));
      for(const key of ['dx','dq','dp','dz'])set(key,step?fmt(g[key]):'—');
      const messages=[
        `x=${x}，q=${fmt(g.q)}，p=${fmt(g.p)}，z=${fmt(g.z)}，目前還沒開始反向傳播。`,
        '從 z 的梯度 1 開始往回傳：加法節點把 1 分別傳給 q 和 p。',
        `經過 p=q×x 時，q 收到 x=${x} 並累積成 ${fmt(g.dq)}，x 則先收到 q=${fmt(g.q)}。`,
        `再經過 q=x²，x 收到 ${fmt(g.dq)}×${fmt(2*x)}=${fmt(g.dq*2*x)}；兩條路徑相加後，dz/dx=${fmt(g.dx)}。`
      ];
      result.textContent=messages[step];
      scene.querySelectorAll('[data-cv-step]').forEach(button=>button.disabled=(step===0&&button.dataset.cvStep==='-1')||(step===3&&button.dataset.cvStep==='1'));
    }else if(kind==='weighted'){
      const n0=num('n0'),n1=num('n1'),g=weighted(n0,n1);
      set('n0',n0);set('n1',n1);set('total',g.total);set('correct',fmt(g.correct));set('naive',fmt(g.naive));
      scene.querySelectorAll('[data-cv-token]').forEach(cell=>{const [rank,index]=cell.dataset.cvToken.split(',').map(Number);cell.setAttribute('class',index<(rank?n1:n0)?'cv-filled':'cv-neutral');});
      result.textContent=`兩個 rank 的平均梯度固定為 2 和 8。直接平均會得到 ${fmt(g.naive)}；改按 ${n0}+${n1} 個 token 加權後才是 ${fmt(g.correct)}。把 local loss 分別乘上 ${2*n0}/${g.total} 與 ${2*n1}/${g.total}，DDP 再除以 2，就能讓每個 token 的權重都是 1/${g.total}。`;
    }else if(kind==='pages'){
      const step=num('step'),p=pages(step);
      scene.querySelectorAll('[data-cv-cell]').forEach(el=>{const [page,offset]=el.dataset.cvCell.split(',').map(Number);el.textContent=p.cells[page][offset];});
      scene.querySelectorAll('[data-cv-page]').forEach(el=>el.setAttribute('class',p.free.includes(Number(el.dataset.cvPage))?'cv-neutral':'cv-filled'));
      set('mapA','['+p.mapA.join(', ')+']');set('mapB','['+p.mapB.join(', ')+']');set('lengthA',p.a);set('lengthB',p.b);
      const actions=['一開始 A 有 5 個 token，B 有 4 個 token。','A 新增第 6 個 token：直接填滿實體頁 2，不需要配置新頁。','A 新增第 7 個 token：邏輯頁 2 對應到新配置的實體頁 4。','取消 B 之後會釋放實體頁 1、3，A 的資料與所在位置完全不動。'];
      result.textContent=actions[step]+`目前可用頁：[${p.free.join(', ')}]。`;
      scene.querySelectorAll('[data-cv-step]').forEach(button=>button.disabled=(step===0&&button.dataset.cvStep==='-1')||(step===3&&button.dataset.cvStep==='1'));
    }else if(kind==='attention'){
      const position=num('position'),wrong=field('wrong').checked,a=attention(position,wrong);
      scene.querySelectorAll('[data-cv-attention]').forEach(cell=>{const [row,col]=cell.dataset.cvAttention.split(',').map(Number);cell.setAttribute('class',row===position?(a.keys.includes(col)?'cv-dark':'cv-alert'):col<=row?'cv-filled':'cv-neutral');});
      set('query',position);set('context',fmt(a.context));
      result.textContent=`目前 query 在位置 ${position}，會讀取 key [${a.keys.join(', ')}]。由於有效分數都是 0，注意力權重各佔 1/${a.keys.length}，算出的 context=${fmt(a.context)}。`+(wrong?`若跑完整前向傳播，這一列應得到 ${fmt(a.expected)}；這裡因為只套了左上角遮罩而漏掉 cache offset。`:'修改未來位置的 value 也不會影響這一列的結果。');
    }else if(kind==='dpo'){
      const gap=num('gap'),beta=num('beta'),d=dpo(gap,beta);
      set('gap',fmt(gap));set('margin',fmt(d.margin));set('loss',fmt(d.loss));set('gradient',fmt(d.chosenGradient));
      scene.querySelector('[data-cv-policy-dot]').setAttribute('cx',160+60*gap);
      scene.querySelector('[data-cv-policy-gap]').setAttribute('x2',160+60*gap);
      result.textContent=`policy 差值為 ${fmt(gap)}、reference 差值為 −0.5、β=${fmt(beta)}。算出的 margin=${fmt(d.margin)}，loss=${fmt(d.loss)}，chosen gradient=${fmt(d.chosenGradient)}。`+(gap===-.5?'此時 policy 與 reference 的偏好完全相同，loss=log 2，但梯度依然會把 chosen 往上推。':'梯度下降會沿著負梯度方向更新，拉開 chosen 相對 rejected 的對數機率差距。');
    }
    const title=scene.querySelector('svg title');if(title&&result)title.textContent=result.textContent;
  }
  function attach(doc){
    doc.querySelectorAll('[data-cv-model]').forEach(render);
    doc.addEventListener('input',event=>{const scene=event.target.closest?.('[data-cv-model]');if(scene)render(scene);});
    doc.addEventListener('change',event=>{const scene=event.target.closest?.('[data-cv-model]');if(scene)render(scene);});
    doc.addEventListener('click',event=>{
      const button=event.target.closest?.('[data-cv-step],[data-cv-reset]');if(!button)return;
      const scene=button.closest('[data-cv-model]');if(!scene)return;
      if(button.hasAttribute('data-cv-reset')){
        scene.querySelectorAll('input').forEach(input=>{input.value=input.defaultValue;if(input.type==='checkbox')input.checked=input.defaultChecked;});
        scene.querySelectorAll('select').forEach(select=>{select.selectedIndex=Array.from(select.options).findIndex(option=>option.defaultSelected);if(select.selectedIndex<0)select.selectedIndex=0;});
      }else{
        const step=scene.querySelector('[name=step]');step.value=Math.max(0,Math.min(3,Number(step.value)+Number(button.dataset.cvStep)));
      }
      render(scene);
    });
  }
  const api={gradient,weighted,pages,attention,dpo,render,attach};
  if(typeof module==='object'&&module.exports)module.exports=api;
  root.CapstoneVisuals=api;
  if(root.document){if(root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',()=>attach(root.document),{once:true});else attach(root.document);}
})(typeof window==='object'?window:globalThis);

/* Exact, offline teaching examples for the AI systems chapters. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AdvancedVisuals = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fmt = (value, digits = 1) => Number(value.toFixed(digits)).toLocaleString('en-US');
  const percent = value => fmt(value * 100) + '%';
  const number = (key, label, value, min, max, step = 1) => ({key, label, value, min, max, step, type:'number'});
  const select = (key, label, value, options) => ({key, label, value, options, type:'select'});
  const metric = (label, value) => ({label, value});

  function visibleFeatures(replayedAt = 4, rule = 'available') {
    const events = [{id:'A', event:-3, available:-2}, {id:'B', event:-1, available:3}, {id:'C', event:1, available:1}];
    const records = events.map(event => ({...event, present:event.available <= replayedAt,
      used:event.available <= replayedAt && event.event > -5 && event.event <= 0 && (rule === 'event' || event.available <= 0)}));
    return {records, count:records.filter(event => event.used).length, replayedAt, rule};
  }
  function parallelism(mode = 'hybrid') {
    const sizes = {dp:[1,1,8], tp:[8,1,1], pp:[1,8,1], hybrid:[2,2,2]}[mode];
    if (!sizes) throw new Error('請選擇 DP、TP、PP 或混合配置。');
    const [tp, pp, dp] = sizes, ranks = [];
    for (let d = 0; d < dp; d++) for (let p = 0; p < pp; p++) for (let t = 0; t < tp; t++) {
      ranks.push({rank:ranks.length, d, p, t, layers:[p*8/pp+1, (p+1)*8/pp]});
    }
    return {mode, tp, pp, dp, ranks, perReplica:tp*pp, perRankWeights:80/(tp*pp)};
  }
  function pipeline(microbatches = 4, stages = 4) {
    const slots = microbatches + stages - 1;
    return {microbatches, stages, slots, utilization:microbatches/slots,
      cells:Array.from({length:stages}, (_,stage) => Array.from({length:slots}, (_,slot) => {
        const batch = slot-stage;
        return batch >= 0 && batch < microbatches ? batch+1 : null;
      }))};
  }
  function tokenTimeline(queue = 100, tokens = 6, tpot = 30) {
    const tokenize = 20, prefill = 480, ttft = queue+tokenize+prefill;
    return {queue, tokenize, prefill, tokens, tpot:tokens > 1 ? tpot : null,
      ttft, end:ttft+(tokens-1)*tpot, emissions:Array.from({length:tokens}, (_,i) => ttft+i*tpot)};
  }
  const firstPages = () => ({a:6,b:5,activeA:true,activeB:true});
  function pageSnapshot(state = firstPages()) {
    const a = state.activeA ? [2,5,3].slice(0,Math.ceil(state.a/4)) : [];
    const b = state.activeB ? [2,0].slice(0,Math.ceil(state.b/4)) : [];
    const refs = Array.from({length:6},(_,physical) => a.filter(x=>x===physical).length+b.filter(x=>x===physical).length);
    const blocks = refs.filter(Boolean).length;
    const uniqueTokens = (state.activeA?state.a:0)+(state.activeB?state.b:0)-(state.activeA&&state.activeB?4:0);
    return {...state, aMap:a, bMap:b, refs, blocks, unused:blocks*4-uniqueTokens};
  }
  function pageAction(state, action) {
    const next = {...state}, before = pageSnapshot(state);
    if (action === 'append' && next.activeA) next.a = Math.min(12,next.a+1);
    if (action === 'cancel-a') next.activeA = false;
    if (action === 'cancel-b') next.activeB = false;
    const result = pageSnapshot(next);
    return {...result, freed:before.blocks-result.blocks, state:next};
  }
  function retrieval(budget = 1600, revoked = 'yes') {
    const candidates = [
      {id:'B',tokens:500,score:0.99,document:'B',evidence:false,allowed:revoked!=='yes'},
      {id:'A',tokens:600,score:0.96,document:'A',evidence:true,allowed:true},
      {id:'A′',tokens:600,score:0.94,document:'A',evidence:true,allowed:true},
      {id:'D',tokens:900,score:0.90,document:'D',evidence:true,allowed:true},
      {id:'E',tokens:700,score:0.85,document:'E',evidence:false,allowed:true}
    ];
    let remaining = budget;
    const seen = new Set();
    const rows = candidates.map(row => {
      let reason = '送入模型';
      if (!row.allowed) reason = '權限已撤銷';
      else if (seen.has(row.document)) reason = '與 A 重複';
      else if (row.tokens+40 > remaining) reason = '超出剩餘預算';
      const used = reason === '送入模型';
      if (used) {seen.add(row.document); remaining -= row.tokens+40;}
      return {...row,used,reason,remaining};
    });
    return {rows,budget,revoked,remaining,selected:rows.filter(row=>row.used),evidence:rows.filter(row=>row.used&&row.evidence).length};
  }
  function refund(action = 'query') {
    const choices = {
      query:{refunds:1,status:'Succeeded',reply:'查到 op-42 原先的退款結果，確認已成功，任務直接結束。'},
      same:{refunds:1,status:'Succeeded',reply:'支付服務認出是同一組 op-42 與相同參數，直接回傳先前的退款結果。'},
      new:{refunds:2,status:'重複退款',reply:'op-43 會被當成另一筆全新的退款意圖，支付服務因此多退了一次款。'},
      cancel:{refunds:1,status:'已提交',reply:'款項已經發出去了。這時應該停下後續動作、向使用者回報退款已完成；如果這筆款不該退，得另外走補償流程追回。'}
    };
    if (!choices[action]) throw new Error('請選擇恢復動作。');
    return {action,...choices[action]};
  }
  function paired(slice = 'all') {
    const [both,loss,gain,neither] = slice === 'risk' ? [70,20,5,5] : [740,60,110,90];
    const n = both+loss+gain+neither;
    return {slice,both,loss,gain,neither,n,baseline:(both+loss)/n,candidate:(both+gain)/n,delta:100*(gain-loss)/n};
  }
  function fanout(shards = 100, timely = 99) {
    return {shards,timely,all:(timely/100)**shards,late:1-(timely/100)**shards};
  }
  function servicePath(scenario = 'normal') {
    const demand = 1e6*10/86400*5, replicas = scenario==='gpu' ? 29 : 42;
    const admitted = Math.min(demand,replicas*6000*.7/300);
    const cases = {
      normal:{focus:'serve',label:'正常請求',decision:'先驗證目前權限再讀取參考資料，接著送到固定版本的模型推論。',check:'用同一個 request ID 把引用來源、模型版本與完整回覆串起來追蹤。'},
      gpu:{focus:'serve',label:'失去 30% GPU',decision:'存活的 29 個 replicas 一樣得留 30% 容量緩衝；大約 406 RPS 能繼續進原本的模型池，剩下的 173 RPS 則延後處理或導向備援路由。',check:'盯緊被接受、延後與拒收的請求比例，並確認 TTFT 沒有飄移。'},
      acl:{focus:'retrieve',label:'索引尚未同步撤權',decision:'抓取原文時直接攔下權限已撤銷的文件，改從其他有權限的段落回答；要是證據不夠，就直接回覆缺少資料。',check:'確認最後送進模型的 context 裡沒有任何已撤權文件。'},
      tool:{focus:'tool',label:'退款回應遺失',decision:'拿原本的 op-42 去查支付狀態，查到後補寫回 task state，再把既有退款結果回給使用者。',check:'外部實際退款筆數維持 1 筆，任務也能順利恢復成 Succeeded。'}
    };
    return {scenario,demand,replicas,admitted,...cases[scenario]};
  }

  function svgFrame(key,width,height,title,description,body) {
    const id = 'av-'+key+'-'+Math.round(width);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="${id}-title ${id}-desc"><title id="${id}-title">${esc(title)}</title><desc id="${id}-desc">${esc(description)}</desc>${body}</svg>`;
  }
  const text = (x,y,value,cls='',anchor='start') => `<text x="${x}" y="${y}" class="av-svg-text ${cls}" text-anchor="${anchor}">${esc(value)}</text>`;
  const line = (x1,y1,x2,y2,cls='') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="av-svg-line ${cls}"/>`;
  const box = (x,y,w,h,cls='') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" class="av-svg-box ${cls}"/>`;
  const dot = (x,y,cls='') => `<circle cx="${x}" cy="${y}" r="5" class="av-svg-dot ${cls}"/>`;
  function arrow(x1,y1,x2,y2,cls='') {
    const horizontal=Math.abs(x2-x1)>Math.abs(y2-y1), sign=horizontal?Math.sign(x2-x1):Math.sign(y2-y1);
    const head=horizontal?`${x2-sign*6},${y2-4} ${x2},${y2} ${x2-sign*6},${y2+4}`:`${x2-4},${y2-sign*6} ${x2},${y2} ${x2+4},${y2-sign*6}`;
    return line(x1,y1,x2,y2,cls)+`<polyline points="${head}" class="av-svg-line ${cls}"/>`;
  }
  function featureDiagram(r,w) {
    const left=42,right=w-24, x=t=>left+(t+4)/8*(right-left), y0=66;
    let body=text(8,20,'同一次預測：10:00','av-svg-strong');
    [-4,0,4].forEach(t=>body+=text(x(t),43,t===0?'10:00':t<0?'09:56':'10:04','av-svg-small',t===-4?'start':t===4?'end':'middle'));
    body+=line(x(0),52,x(0),228,'av-svg-dashed');
    r.records.forEach((event,i)=>{const y=y0+i*62;
      body+=text(8,y+5,event.id,'av-svg-strong')+line(x(event.event),y,x(event.available),y,event.used?'av-svg-active':'av-svg-compare')+dot(x(event.event),y)+box(x(event.available)-5,y-5,10,10,event.used?'av-svg-active':'av-svg-compare');
      body+=text(left,y+25,`${event.id}：${event.event<=0?'預測前發生':'預測後發生'}；${event.available<=0?'當時已到達':'之後才到達'}`,'av-svg-small');
    });
    body+=text(8,266,'圓點：發生時間　方塊：可讀時間','av-svg-small');
    return svgFrame('feature-time',w,286,'發生時間與可讀時間',r.records.map(e=>`${e.id} ${e.used?'納入':'排除'}`).join('，'),body);
  }
  function parallelDiagram(r,w) {
    const cols=w<480?2:4,gap=12,cw=(w-gap*(cols-1))/cols,cellH=94;
    let body=text(0,20,`8 GPU = TP ${r.tp} × PP ${r.pp} × DP ${r.dp}`,'av-svg-strong');
    r.ranks.forEach((rank,i)=>{const x=(i%cols)*(cw+gap),y=42+Math.floor(i/cols)*(cellH+12);
      body+=box(x,y,cw,cellH,rank.d%2?'av-svg-compare':'av-svg-active');
      body+=text(x+12,y+23,`GPU ${rank.rank}`,'av-svg-strong')+text(x+12,y+46,`資料 ${rank.d+1} · S${rank.p+1}`,'av-svg-small')+text(x+12,y+68,`L${rank.layers[0]}–${rank.layers[1]} · T${rank.t+1}/${r.tp}`,'av-svg-small');
    });
    const bottom=42+Math.ceil(8/cols)*(cellH+12);
    body+=text(0,bottom+10,`每組 ${r.perReplica} GPU · ${r.dp} 組完整模型`,'av-svg-small');
    return svgFrame('parallelism',w,bottom+32,'TP、PP、DP 怎麼分配這八張 GPU',`模型共八層，每組模型切出 ${r.tp} 份張量切片與 ${r.pp} 個階段，共 ${r.dp} 組各自處理不同批次資料。`,body);
  }
  function pipelineDiagram(r,w) {
    const narrow=w<480,left=narrow?32:58,top=56,cw=(w-left-4)/r.slots,ch=34;
    let body=text(0,20,'一次 forward：每格同樣長','av-svg-strong');
    for(let s=0;s<r.slots;s++) if(!narrow||s%2===0||s===r.slots-1)body+=text(left+(s+.5)*cw,42,s+1,'av-svg-small','middle');
    r.cells.forEach((row,i)=>{body+=text(left-8,top+i*(ch+8)+22,`S${i+1}`,'av-svg-small','end');
      row.forEach((batch,j)=>{body+=box(left+j*cw,top+i*(ch+8),cw-3,ch,batch?'av-svg-active':'av-svg-empty');if(batch)body+=text(left+(j+.5)*cw-1,top+i*(ch+8)+22,cw>=24?`m${batch}`:batch,'av-svg-small','middle');});});
    body+=text(0,top+r.stages*(ch+8)+18,'實格＝microbatch；虛線空格＝等待','av-svg-small');
    return svgFrame('pipeline',w,top+r.stages*(ch+8)+38,'Microbatch 如何跑過四個 pipeline stages',`${r.microbatches} 個 microbatches 經過 ${r.stages} 個等速 stage，總共 ${r.slots} 個時間格，GPU 利用率為 ${percent(r.utilization)}。`,body);
  }
  function tokenDiagram(r,w) {
    const left=14,right=w-14, span=right-left, x=t=>left+t/Math.max(r.end,1)*span;
    let body=text(0,20,'請求送出 → 最後一個輸出 token','av-svg-strong');
    const phases=[['排隊',0,r.queue],['Tokenize',r.queue,r.queue+r.tokenize],['Prefill',r.queue+r.tokenize,r.ttft],['Decode',r.ttft,r.end]];
    phases.forEach((phase,i)=>{const y=54+i*51;body+=text(0,y,phase[0]+' · '+(phase[2]-phase[1])+' ms','av-svg-small');body+=line(left,y+18,right,y+18,'av-svg-grid');if(phase[2]>phase[1])body+=box(x(phase[1]),y+8,Math.max(2,x(phase[2])-x(phase[1])),20,i===3?'av-svg-compare':'av-svg-active');});
    const ty=281;body+=line(left,ty,right,ty);
    r.emissions.forEach((time,i)=>{body+=dot(x(time),ty,'av-svg-compare');if(i===0||i===r.tokens-1)body+=text(x(time),ty+(i===0?-15:25),`${i===0?'首':'末'} token ${time} ms`,'av-svg-small',i===0?'end':'end');});
    body+=text(left,ty+25,'0 ms','av-svg-small');
    return svgFrame('tokens',w,329,'Prefill 到 Decode 的時間軸',`第一個 token 在 ${r.ttft} 毫秒送出，總共 ${r.tokens} 個輸出 token 於 ${r.end} 毫秒全部完成。`,body);
  }
  function pagesDiagram(r,w) {
    const small=w<480,cols=small?3:6,gap=8,bw=(w-gap*(cols-1))/cols;
    let body=text(0,20,'Logical block → Physical block','av-svg-strong');
    const mappings=[['請求 A',r.aMap,r.a],['請求 B',r.bMap,r.b]];
    mappings.forEach(([name,map,tokens],i)=>{const y=52+i*80;
      body+=text(0,y,`${name} · ${map.length?tokens+' tokens':'已取消'}`,'av-svg-small');
      if(!map.length)body+=text(0,y+28,'沒有持有 block','av-svg-muted');
      map.forEach((physical,j)=>{const cw=Math.min(110,(w-16)/3),x=j*(cw+6);body+=box(x,y+10,cw,35,physical===2?'av-svg-compare':'av-svg-active')+text(x+cw/2,y+33,`L${j} → P${physical}`,'av-svg-small','middle');});
    });
    body+=text(0,219,'GPU 記憶體池（每個 block 4 tokens）','av-svg-small');
    r.refs.forEach((refs,i)=>{const x=(i%cols)*(bw+gap),y=239+Math.floor(i/cols)*77;
      body+=box(x,y,bw,65,refs?(i===2?'av-svg-compare':'av-svg-active'):'av-svg-empty')+text(x+bw/2,y+23,`P${i}`,'av-svg-strong','middle')+text(x+bw/2,y+46,refs?`引用 ${refs}`:'可用','av-svg-small','middle');
    });
    return svgFrame('pages',w,239+Math.ceil(6/cols)*77,'分頁式 KV 的邏輯與實體對照',`A 對應 ${r.aMap.join(',')}，B 對應 ${r.bMap.join(',')}，共${r.blocks}個實體block；P2 目前有 ${r.refs[2]} 個引用。`,body);
  }
  function retrievalDiagram(r,w) {
    const small=w<480,rowH=small?80:64;
    let body=text(0,20,'照排名掃描：授權 → 去重 → 預算','av-svg-strong');
    r.rows.forEach((row,i)=>{const y=40+i*rowH;
      body+=box(0,y,w,rowH-8,row.used?'av-svg-active':'av-svg-empty');
      body+=text(12,y+24,`${i+1}. ${row.id} · ${row.tokens}+40 tokens`,'av-svg-strong');
      if(small)body+=text(12,y+49,row.reason,'av-svg-small');
      else body+=text(w-12,y+24,row.reason,'av-svg-small','end');
      if(!small)body+=text(12,y+46,'剩餘 '+row.remaining+' tokens','av-svg-small');
    });
    return svgFrame('retrieval',w,40+5*rowH,'同時通過授權與預算檢查的證據才會送進 context',`總預算 ${r.budget} tokens，最終選入 ${r.selected.map(row=>row.id).join('、')||'無'}，還剩 ${r.remaining} tokens。`,body);
  }
  function refundDiagram(r,w) {
    const bw=w,steps=[['持久任務狀態','op-42 · Running'],['支付服務已提交','退款 1 筆；回應遺失'],['恢復動作',({query:'查詢 op-42',same:'重送 op-42',new:'改送 op-43',cancel:'取消任務'})[r.action]],['對外結果',`${r.status} · 退款 ${r.refunds} 筆`]];
    let body='';steps.forEach(([title,detail],i)=>{const y=i*91;body+=box(0,y,bw,68,i===3&&r.refunds>1?'av-svg-warning':i===2?'av-svg-compare':'av-svg-active')+text(14,y+25,title,'av-svg-strong')+text(14,y+49,detail,'av-svg-small');if(i<3)body+=arrow(w/2,y+70,w/2,y+87);});
    return svgFrame('refund',w,354,'退款送出卻沒收到回應時的恢復路徑',r.reply,body);
  }
  function pairedDiagram(r,w) {
    const left=w<480?54:100,top=59,cw=(w-left-12)/2,ch=95;
    let body=text(0,20,`同一批 ${r.n} 題，每題保留兩版結果`,'av-svg-strong')+text(left+cw/2,44,'新版對','av-svg-small','middle')+text(left+1.5*cw,44,'新版錯','av-svg-small','middle');
    body+=text(left-8,top+50,'舊版對','av-svg-small','end')+text(left-8,top+ch+58,'舊版錯','av-svg-small','end');
    [[r.both,'都答對',''],[r.loss,'退步','av-svg-warning'],[r.gain,'改善','av-svg-active'],[r.neither,'都答錯','']].forEach(([count,label,cls],i)=>{const x=left+(i%2)*cw,y=top+Math.floor(i/2)*(ch+8);body+=box(x,y,cw-8,ch,cls)+text(x+(cw-8)/2,y+41,count,'av-svg-number','middle')+text(x+(cw-8)/2,y+68,label,'av-svg-small','middle');});
    body+=text(left,top+2*(ch+8)+21,`淨改善 = ${r.gain} − ${r.loss} = ${r.gain-r.loss} 題`,'av-svg-small');
    return svgFrame('paired',w,top+2*(ch+8)+45,'同一批題目配對評估的四格對照',`總計改善 ${r.gain} 題、退步 ${r.loss} 題，整體成功率差 ${fmt(r.delta)} 個百分點。`,body);
  }
  function fanoutDiagram(r,w) {
    const left=44,right=w-16,top=36,bottom=229,x=n=>left+(n-1)/99*(right-left),y=p=>bottom-p*(bottom-top);
    let body=text(0,18,'等齊所有 shards 的準時機率','av-svg-strong');
    [0,.5,1].forEach(p=>body+=line(left,y(p),right,y(p),'av-svg-grid')+text(left-7,y(p)+4,percent(p),'av-svg-small','end'));
    [1,50,100].forEach(n=>body+=text(x(n),bottom+23,n,'av-svg-small',n===1?'start':n===100?'end':'middle'));
    body+=`<path d="${Array.from({length:100},(_,i)=>(i?'L':'M')+x(i+1)+','+y((r.timely/100)**(i+1))).join(' ')}" class="av-svg-curve"/>`;
    body+=line(x(r.shards),y(r.all),x(r.shards),bottom,'av-svg-dashed')+dot(x(r.shards),y(r.all));
    body+=text(right,top+18,`${r.shards} shards：${percent(r.all)}`,'av-svg-small','end')+text((left+right)/2,bottom+48,'同時等候的 shards','av-svg-small','middle');
    return svgFrame('fanout',w,290,'Fan-out 如何放大尾端延遲',`每個 shard 準時機率為 ${r.timely}%，彼此獨立時，等齊 ${r.shards} 個 shards 的準時機率只剩 ${percent(r.all)}。`,body);
  }
  function architectureDiagram(r,w) {
    const small=w<520, gap=16,bw=small?w:(w-2*gap)/3;
    const positions=small?{gateway:[0,0],retrieve:[0,94],serve:[0,188],reply:[0,282],control:[0,400],tool:[0,494]}:
      {gateway:[0,116],retrieve:[bw+gap,116],serve:[2*(bw+gap),116],reply:[2*(bw+gap),244],control:[bw+gap,0],tool:[bw+gap,244]};
    const nodes={gateway:['Gateway / Auth','租戶、配額、deadline'],retrieve:['RAG / ACL',r.scenario==='acl'?'排除撤權文件':'取得授權證據'],serve:['Router / GPU',`${r.replicas} replicas · 固定版本`],reply:['串流回覆','request ID / 引用'],control:['Registry / Eval','版本晉升與回滾'],tool:['Task state / Executor',r.scenario==='tool'?'查詢 op-42':'已授權工具與提交結果']};
    let body='';
    const edges=small?[['gateway','retrieve'],['retrieve','serve'],['serve','reply']]:[['gateway','retrieve'],['retrieve','serve'],['serve','reply']];
    edges.forEach(([a,b])=>{const [ax,ay]=positions[a],[bx,by]=positions[b];body+=small||ax===bx?arrow(ax+bw/2,ay+68,bx+bw/2,by-5):arrow(ax+bw+2,ay+34,bx-5,by+34);});
    if(!small){body+=arrow(positions.control[0]+bw/2,68,positions.serve[0]+bw/2,111,'av-svg-dashed')+arrow(positions.serve[0]+bw/2,186,positions.tool[0]+bw/2,239,'av-svg-compare')+arrow(positions.tool[0]+bw+2,278,positions.reply[0]-5,278,'av-svg-compare');}
    Object.entries(nodes).forEach(([key,[title,detail]])=>{const [x,y]=positions[key];body+=box(x,y,bw,68,key===r.focus?'av-svg-active':key==='control'?'av-svg-empty':'')+text(x+10,y+25,title,'av-svg-strong')+text(x+10,y+49,detail,'av-svg-small');});
    if(small)body+=text(0,382,'Registry → GPU；Router → 工具 → 回覆','av-svg-small');
    return svgFrame('architecture',w,small?575:330,'企業助理的請求、控制與工具路徑',r.label+'。'+r.decision,body);
  }

  const definitions = {
    'feature-time': {
      chapter:17, title:'10:04 重播，10:00 的特徵會改變嗎？',
      intro:'事件 A 在 09:58 就寫進系統可以讀取了，事件 B 則拖到 10:03 才送達。我們現在要重建 10:00 那一次的預測特徵；就算重播查詢的時間已經來到 10:04，系統在 10:00 當下看得到的資料依然得凍結在那一刻。',
      fields:[select('replay','重播時間',4,[[0,'10:00'],[4,'10:04']]),select('rule','篩選條件','available',[['available','發生時間＋可讀時間'],['event','只看發生時間']])],
      question:'預測：五分鐘特徵會計入幾筆事件？', unit:'筆',
      calculate(v){const r=visibleFeatures(Number(v.replay),v.rule);return {...r,answer:r.count,metrics:[metric('計入事件',r.records.filter(e=>e.used).map(e=>e.id).join('、')||'無'),metric('特徵計數',r.count)],explanation:r.count===2?'B 是在 10:00 預測之後才送達系統的。如果只篩選發生時間，重播時就會把 B 誤塞回 10:00 的紀錄裡，導致離線特徵計數從 1 筆變成 2 筆。':'在 10:00 當下已經到達且可讀的只有 A；B 那時候還沒送達，C 甚至還沒發生。所以就算 10:04 回頭重播，算出來還是 1 筆。'};},
      draw:featureDiagram, worked:'在 (09:55, 10:00] 之間發生、而且 available_at 不晚於 10:00 的只有 A。到了 10:04 重播時，要是只檢查 event_time，已經遲到的 B 就會偷偷混進這筆歷史特徵裡。',
      source:['Feast：point-in-time joins','https://docs.feast.dev/getting-started/concepts/point-in-time-joins']
    },
    parallelism:{
      chapter:18,title:'同樣八張 GPU，切的是資料、矩陣還是層？',
      intro:'把模型想成八層、共 80 GB 權重。DP 會讓每組各自保留一份完整模型；TP 是把同一層的矩陣切開分給多張卡；PP 則是把不同層交給不同 stage 接力。採用混合配置時，每張 GPU 都會對應到這三個維度的座標。',
      fields:[select('mode','八張 GPU 的分工','hybrid',[['hybrid','TP 2 × PP 2 × DP 2'],['dp','純 DP：8 組資料'],['tp','純 TP：8 份矩陣切片'],['pp','純 PP：8 個層階段']])],
      question:'預測：每張 GPU 持有幾 GB 權重？',unit:'GB',
      calculate(v){const r=parallelism(v.mode);return {...r,answer:r.perRankWeights,metrics:[metric('每組完整模型',r.perReplica+' GPU'),metric('資料 replicas',r.dp),metric('每卡權重',r.perRankWeights+' GB')],explanation:`80 ÷ (TP ${r.tp} × PP ${r.pp}) = ${r.perRankWeights} GB。DP 這 ${r.dp} 組持有相同的模型切分方式，各自讀進不同批次的資料運算，最後再同步梯度。這裡算的只是均分後的模型權重，實際上還得另加 optimizer state、activation 與通訊 buffer 的記憶體。`};},
      draw:parallelDiagram,worked:'以 TP=2、PP=2、DP=2 的八卡配置來說，一組完整模型需要 4 張卡，總共開出 2 組並行處理資料。每張卡分到 80 ÷ (2×2) = 20 GB 權重；DP 負責複製這套切片來跑不同資料，不會把單卡上的 20 GB 再切半。',
      source:['PyTorch：Tensor Parallelism','https://docs.pytorch.org/docs/stable/distributed.tensor.parallel.html']
    },
    pipeline:{
      chapter:18,title:'把 microbatch 一格一格排進 pipeline',
      intro:'這裡先單純走一次 forward，假設四個 stage 各花一個時間格、且忽略通訊開銷。m1 先進 S1，下一格往下交給 S2，同時讓 S1 接手 m2。因為開頭得等前面填滿、結尾得等最後一批跑完，管線頭尾都會空出等待的氣泡格。',
      fields:[select('microbatches','Microbatches',4,[[2,'2'],[4,'4'],[8,'8']])],
      question:'預測：GPU 時間格的利用率約多少？',unit:'%',
      calculate(v){const r=pipeline(Number(v.microbatches));return {...r,answer:100*r.utilization,metrics:[metric('全部時間格',r.slots),metric('有效 GPU 格數',r.microbatches*r.stages),metric('利用率',percent(r.utilization))],explanation:`${r.microbatches} 個 microbatches 走完 4 個 stages，總共花了 ${r.microbatches*4} 個有效工作格；四張卡各自歷經 ${r.slots} 個時間格，算下來的硬體利用率就是 ${r.microbatches*4}/(4×${r.slots}) = ${percent(r.utilization)}。多切幾個 microbatch 能把頭尾等待的浪費攤薄，不過真實訓練還得把 backward 排程和 activation 的記憶體佔用時間算進來。`};},
      draw:pipelineDiagram,worked:'四個 microbatches 走過四個 stage，需要 4+4−1=7 個時間格。實際工作量是 4×4=16 格，總可用格數是 4×7=28 格，利用率為 57.1%；如果把 microbatch 增到八批，利用率就會拉高到 8/11 = 72.7%。',
      source:['PyTorch：Pipeline Parallelism','https://docs.pytorch.org/tutorials/intermediate/pipelining_tutorial.html']
    },
    tokens:{
      chapter:19,title:'第一個 token 到了，回答還剩多少時間？',
      intro:'這組示範把 tokenize 固定成 20 ms、prefill 固定成 480 ms。Prefill 算完最後一個位置時會吐出第一個輸出 token；之後每多生成一個字，才需要多花一次 decode 間隔。要是排隊時間拉長，整條輸出時間軸就會跟著一起往右平移。',
      fields:[number('queue','排隊時間（ms）',100,0,500,50),select('tokens','輸出 tokens',6,[[1,'1'],[6,'6'],[12,'12']]),number('tpot','後續間隔（ms）',30,10,100,10)],
      question:'預測：最後一個 token 在幾 ms 出現？',unit:'ms',
      calculate(v){const r=tokenTimeline(v.queue,Number(v.tokens),v.tpot);return {...r,answer:r.end,metrics:[metric('TTFT',r.ttft+' ms'),metric('後續間隔',r.tpot===null?'單 token，無間隔':r.tpot+' ms'),metric('E2E',r.end+' ms')],explanation:`TTFT = ${v.queue}+20+480 = ${r.ttft} ms。${r.tokens===1?'這次只輸出一個 token，所以總耗時 E2E 就等於 TTFT，沒有後續間隔可以算 TPOT。':`總共生成 ${r.tokens} 個字，中間其實只有 ${r.tokens-1} 段 decode 間隔，因此 E2E = ${r.ttft}+${r.tokens-1}×${v.tpot} = ${r.end} ms。`}`};},
      draw:tokenDiagram,worked:'預設情況下 TTFT = 100+20+480 = 600 ms。六個輸出 token 分別在 600、630、660、690、720、750 ms 送出，所以整趟 E2E 是 750 ms。常犯的錯是直接乘上 6 個間隔，平白多算了一次 30 ms。',
      source:['vLLM：Serving metrics','https://docs.vllm.ai/en/stable/usage/metrics/']
    },
    pages:{
      chapter:19,title:'請求結束時，哪一個 KV block 能歸還？',
      intro:'為了方便看清對照關係，這裡設定每個 block 存四個 tokens。請求 A 與 B 的前四個 tokens 完全一致，而且模型跟快取隔離條件都相容，所以可以共用實體頁 P2；後面的 tokens 再各自配置獨立的 block，實體位置不一定要相鄰。',
      fields:[select('action','下一個動作','append',[['append','A 再生成 1 個 token'],['cancel-a','取消 A'],['cancel-b','取消 B']])],
      question:'預測：操作後佔用幾個實體 blocks？',unit:'個',initialState:firstPages,
      initial(){const r=pageSnapshot();return {...r,answer:r.blocks,metrics:[metric('實體 blocks',r.blocks),metric('P2 引用數',r.refs[2])],explanation:'A 用了 P2 和 P5，B 用了 P2 和 P0，目前一共佔用 3 個實體 blocks。'};},
      calculate(v,state){const r=pageAction(state||firstPages(),v.action);return {...r,answer:r.blocks,metrics:[metric('實體 blocks',r.blocks),metric('P2 引用數',r.refs[2]),metric('本次歸還',Math.max(0,r.freed)+' blocks')],explanation:`目前 A ${r.activeA?'有 '+r.a+' 個 tokens':'已經取消'}，B ${r.activeB?'有 '+r.b+' 個 tokens':'已經取消'}。P2 還有 ${r.refs[2]} 個引用；${r.refs[2]?'因為還有其他請求正在讀取，P2 得繼續留著。':'引用數已經歸零，這個 block 可以放回空閒池重用。'} ${r.freed<0?'A 剛好跨過四個 tokens 的頁界，系統只好再配一塊新 block。':r.freed>0?'這次歸還的，都是已經沒有任何請求持有的實體 blocks。':'這一步直接沿用原本配好的 blocks，沒有新增也沒有歸還。'}`};},
      draw:pagesDiagram,worked:'一開始 A 有六個 tokens、B 有五個 tokens：A 對應 [P2, P5]，B 對應 [P2, P0]。取消 A 之後只會先釋放 P5，這時 P2 的引用數從 2 降成 1；要等到 B 也結束了，P2 和 P0 才會一起歸還回記憶體池。',
      source:['PagedAttention 論文','https://arxiv.org/abs/2309.06180']
    },
    retrieval:{
      chapter:20,title:'排名第一，也可能不進入模型',
      intro:'候選段落已經照相關性分數排好順序。組裝器會從頭掃描，依序檢查目前權限、內容是否重複，以及剩餘 token 預算夠不夠；每挑進一份還得多抓 40 tokens 給引用標記。這題真正需要的證據是 A 和 D，而 A′ 只是內容重複的複本。',
      fields:[number('budget','證據預算（tokens）',1600,600,3000,100),select('revoked','B 的目前權限','yes',[['yes','已撤銷'],['no','仍可讀']])],
      question:'預測：最後會選入幾份證據段落？',unit:'份',
      calculate(v){const r=retrieval(v.budget,v.revoked);return {...r,answer:r.selected.length,metrics:[metric('選入段落',r.selected.map(x=>x.id).join('、')||'無'),metric('題目證據',r.evidence+'/2'),metric('使用預算',v.budget-r.remaining+' tokens')],explanation:`最後依序送入模型的段落是 ${r.selected.map(x=>x.id).join('、')||'零份'}，預算還剩 ${r.remaining} tokens。${r.revoked==='yes'?'B 的權限已經被撤銷，第一關授權檢查就直接擋掉。':'B 目前還有權限讀取，所以會先吃掉 540 tokens 的預算。'} A′ 跟 A 重複因此跳過；之後只要碰到剩餘空間塞不下一整份段落加引用標記的候選，組裝器就會繼續往後找還放得下的內容。`};},
      draw:retrievalDiagram,worked:'B 被撤權後直接略過；A 吃掉 600+40 = 640 tokens，接著 A′ 因重複被過濾。輪到 D 時需要 900+40 = 940 tokens，加起來 1580 ≤ 1600，剛好把 A 和 D 兩份關鍵證據都收齊。但要是把預算壓到 1500，D 就塞不進去了，組裝器反而會挑進排在後面的 E，導致題目證據只剩 A 一份。',
      source:['Microsoft：文件層級存取控制','https://learn.microsoft.com/azure/search/search-document-level-access-overview']
    },
    refund:{
      chapter:21,title:'回應遺失後，從同一筆意圖恢復',
      intro:'使用者已經確認要退款 500 元。Worker 帶著 op-42 送出請求，支付服務其實已經成功扣退了，只是回傳封包在半路丟失，導致任務資料庫還卡在 Running 狀態。選一個恢復動作，看看外部金流最後會多出幾筆退款。',
      fields:[select('action','恢復動作','query',[['query','查詢原 op-42'],['same','相同參數重送 op-42'],['new','另建 op-43 再送一次'],['cancel','將任務取消']])],
      question:'預測：支付服務最後有幾筆退款？',unit:'筆',
      calculate(v){const r=refund(v.action);return {...r,answer:r.refunds,metrics:[metric('外部退款',r.refunds+' 筆'),metric('恢復狀態',r.status)],explanation:r.reply};},
      draw:refundDiagram,worked:'直接拿 op-42 去查狀態，就能找回支付服務已經提交的結果；用同一個操作 ID 與完全相同的參數重送一次，對方也會辨識出來並回傳原結果。反過來說，只要另外產生 op-43，金流端就會認成第二筆新交易；至於單純把本地任務取消，並不會把已經匯出去的款項自動退回來。',
      source:['AWS：冪等重試','https://aws.amazon.com/builders-library/making-retries-safe-with-idempotent-APIs/']
    },
    paired:{
      chapter:22,title:'同樣是 +5 pp，退步發生在哪裡？',
      intro:'這組示範沿用正文的 1,000 題評測結果，裡頭包含 100 題高風險任務。我們把同一題的新舊版本結果配對放進同一格，試著切到高風險子集看看，表面上的淨改善背後藏了哪些退步。',
      fields:[select('slice','任務切片','all',[['all','全部 1000 題'],['risk','其中高風險 100 題']])],
      question:'預測：新版成功率差多少百分點？',unit:'pp',predictionMin:-100,
      calculate(v){const r=paired(v.slice);return {...r,answer:r.delta,metrics:[metric('Baseline',percent(r.baseline)),metric('Candidate',percent(r.candidate)),metric('配對差',fmt(r.delta)+' pp')],explanation:`整體淨變化來自 ${r.gain} 題改善減掉 ${r.loss} 題退步，除以 ${r.n} 題後剛好是 ${fmt(r.delta)} pp。${r.slice==='all'?'試著切到高風險切片，看看原本那 60 題退步裡有多少都擠在同一類高風險案例上。':'高風險子集的成功率從 90% 掉到 75%。只要上線規範要求高風險任務零退步，這一版就得先打回來修好這個切片才能發布。'}`};},
      draw:pairedDiagram,worked:'看全部題目時，舊版是 (740+60)/1000 = 80%，新版是 (740+110)/1000 = 85%。但單看高風險那 100 題，舊版原本有 (70+20)/100 = 90%，新版卻跌到 (70+5)/100 = 75%，一口氣退步了 −15 pp。做配對重抽樣時必須以「整題」為單位，同時把該題的新舊結果一起抽出來。',
      source:['SciPy：paired bootstrap','https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.bootstrap.html']
    },
    fanout:{
      chapter:23,title:'每台都很快，為什麼等齊很難？',
      intro:'先假設每個 shard 互相獨立，且都在固定時間內維持相同的 40 ms 達標率。因為搜尋服務必須等齊全部 shard 的回傳才算完成，每多加一個 shard，系統就多了一關得同時準時的機率乘法。',
      fields:[number('shards','同時等候的 shards',100,1,100),number('timely','單一 shard 準時率（%）',99,90,100,.1)],
      question:'預測：全部在 40 ms 內完成的機率？',unit:'%',
      calculate(v){const r=fanout(v.shards,v.timely);return {...r,answer:100*r.all,metrics:[metric('全部準時',percent(r.all)),metric('至少一個遲到',percent(r.late))],explanation:`P(全部準時) = (${v.timely}/100)^${v.shards} = ${percent(r.all)}。單一 shard 的 40 ms 達標率，跟整趟查詢能等齊的達標率，兩者的分母本來就不一樣。實務上如果各 shard 共用同一條網路或同時撞上流量尖峰，獨立假設就會失效，下一步應該拿同一次請求的多個 shard traces 一起重播驗證。`};},
      draw:fanoutDiagram,worked:'就算單台有 99% 準時，等十台全部準時的機率只剩 0.99^10 = 90.4%；拉到一百台更直接掉到 0.99^100 = 36.6%。如果打算在 deadline 一到就先回傳部分結果，記得用同一批 query 檢查漏掉的候選段落對 nDCG 造成多大的折損。',
      source:['Google Research：The Tail at Scale','https://research.google/pubs/the-tail-at-scale/']
    },
    architecture:{
      chapter:24,title:'沿著故障位置，走一遍恢復路徑',
      intro:'靠同一個 request ID，系統把權限資料、模型推論與工具執行結果全串起來。控制平面負責決定哪些版本能上線，而使用者請求則沿著資料與推論路徑往前走。切換不同的故障情境，看看哪個元件得站出來做關鍵決策。',
      fields:[select('scenario','請求情境','normal',[['normal','正常請求'],['gpu','42 replicas 失去 30%'],['acl','撤權了，索引仍是舊版'],['tool','退款成功，回應遺失']])],
      question:'預測：這個情境的關鍵決策在哪裡？',unit:'',predictionOptions:[['serve','推論入口'],['retrieve','原文授權'],['tool','工具與任務狀態']],
      calculate(v){const r=servicePath(v.scenario);return {...r,answer:r.focus,metrics:[metric('存活 replicas',r.replicas),metric('決策位置',({serve:'推論入口',retrieve:'原文授權',tool:'工具與任務狀態'})[r.focus])],explanation:r.decision+' '+r.check};},
      draw:architectureDiagram,worked:'42 個 replicas 掛掉 30% 後只剩 29 個；一樣保留 30% 緩衝來算，最多能接住大約 29×6000×0.7/300 = 406 RPS。碰到撤權延遲時，由原文授權服務在讀取端直接攔下；遇到工具回應遺失，則靠原本的操作 ID 查回已經提交的結果。',
      source:['Google SRE：Implementing SLOs','https://sre.google/workbook/implementing-slos/']
    }
  };

  function defaults(key) {return Object.fromEntries(definitions[key].fields.map(field=>[field.key,field.value]));}
  function evaluate(key,values,state) {
    const def=definitions[key]; if(!def)throw new Error('找不到這個圖解。');
    const valid={};
    for(const field of def.fields){const value=values[field.key];
      if(field.type==='select'){if(!field.options.some(([option])=>String(option)===String(value)))throw new Error('請選擇'+field.label+'。');valid[field.key]=value;}
      else {const n=Number(value);if(value===''||value==null||!Number.isFinite(n)||n<field.min||n>field.max||Math.abs((n-field.min)/field.step-Math.round((n-field.min)/field.step))>1e-7)throw new Error(field.label+'請輸入 '+field.min+'–'+field.max+'，間隔 '+field.step+'。');valid[field.key]=n;}
    }
    return def.calculate(valid,state);
  }
  function initialResult(key) {const def=definitions[key];return def.initial?def.initial():evaluate(key,defaults(key));}
  function staticPanel(key) {
    const def=definitions[key],r=initialResult(key);
    return `<div class="advanced-visual" data-advanced-visual="${key}" id="av-${key}"><h4>${esc(def.title)}</h4><p>${esc(def.intro)}</p><figure class="av-figure"><div class="av-plot"><div class="av-static-wide">${def.draw(r,720)}</div><div class="av-static-narrow">${def.draw(r,280)}</div></div><figcaption>${esc(def.question)}</figcaption></figure><div class="av-interaction"></div><details class="av-worked"><summary>看這組數字的推導</summary><p>${esc(def.worked)}</p></details><p class="av-source"><a href="${esc(def.source[1])}">${esc(def.source[0])}</a></p></div>`;
  }
  function mount(doc) {
    if(!doc)return;
    for(const panel of doc.querySelectorAll('[data-advanced-visual]')){
      if(panel.dataset.avMounted)continue;
      const key=panel.dataset.advancedVisual,def=definitions[key];if(!def)continue;
      panel.dataset.avMounted='true';
      let state=def.initialState?.(),result=initialResult(key),renderedWidth=0;
      const node=(tag,cls,label)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(label!==undefined)n.textContent=label;return n;};
      const plot=panel.querySelector('.av-plot'),slot=panel.querySelector('.av-interaction');
      const form=node('form','av-controls'),fields=node('div','av-fields'),inputs={};
      for(const field of def.fields){
        const label=node('label','av-field'),caption=node('span','',field.label),input=node(field.type==='select'?'select':'input');
        input.name=field.key;input.id=`av-${key}-${field.key}`;
        if(field.type==='select')for(const [value,title]of field.options){const option=node('option','',title);option.value=value;input.append(option);}
        else {input.type='number';input.min=field.min;input.max=field.max;input.step=field.step;input.required=true;}
        input.value=field.value;inputs[field.key]=input;label.append(caption,input);fields.append(label);
      }
      const predictionLabel=node('label','av-prediction'),prediction=node(def.predictionOptions?'select':'input');prediction.name='prediction';
      if(def.predictionOptions){const empty=node('option','','選一個位置');empty.value='';prediction.append(empty);for(const [value,label]of def.predictionOptions){const option=node('option','',label);option.value=value;prediction.append(option);}}
      else {prediction.type='number';prediction.step='any';prediction.min=def.predictionMin??0;prediction.inputMode='decimal';prediction.placeholder='先估一個數字';}
      predictionLabel.append(node('span','',def.question),prediction,node('span','av-unit',def.unit));
      const actions=node('div','av-actions'),submit=node('button','av-submit',key==='pages'?'執行這一步':'驗證預測'),reset=node('button','av-reset','重設');
      submit.type='submit';reset.type='button';actions.append(submit,reset);
      const error=node('p','av-error');error.setAttribute('role','alert');error.hidden=true;
      const feedback=node('div','av-feedback');feedback.setAttribute('aria-live','polite');feedback.hidden=true;
      form.append(fields,predictionLabel,actions,error);slot.replaceChildren(form,feedback);
      const caption=panel.querySelector('figcaption');
      function draw(){const width=Math.floor(plot.getBoundingClientRect().width);if(width<180)return;renderedWidth=width;plot.innerHTML=def.draw(result,width);}
      function describe(guess){
        const grid=node('dl','av-metrics');
        for(const item of result.metrics){const cell=node('div');cell.append(node('dt','',item.label),node('dd','',String(item.value)));grid.append(cell);}
        const answer=def.predictionOptions?(guess?`你選${def.predictionOptions.find(([value])=>value===guess)[1]}；這次由${def.predictionOptions.find(([value])=>value===result.answer)[1]}處理。`:''):(Number.isFinite(guess)?`你估 ${fmt(guess)} ${def.unit}；結果為 ${fmt(result.answer)} ${def.unit}。`:'');
        feedback.replaceChildren(grid,node('p','av-explanation',answer+result.explanation));feedback.hidden=false;
        caption.textContent=key==='pages'?`目前映射：A ${result.activeA?result.a+' tokens':'已取消'}，B ${result.activeB?result.b+' tokens':'已取消'}。`:'圖中條件：'+def.fields.map(field=>field.type==='select'?field.options.find(([value])=>String(value)===String(inputs[field.key].value))[1]:field.label+' '+inputs[field.key].value).join('；')+'。';
      }
      form.addEventListener('submit',event=>{event.preventDefault();
        try {result=evaluate(key,Object.fromEntries(Object.entries(inputs).map(([name,input])=>[name,input.value])),state);if(result.state)state=result.state;error.hidden=true;draw();describe(def.predictionOptions?prediction.value:prediction.value===''?NaN:Number(prediction.value));}
        catch(e){error.textContent=e.message;error.hidden=false;}
      });
      reset.addEventListener('click',()=>{for(const field of def.fields)inputs[field.key].value=field.value;prediction.value='';state=def.initialState?.();result=initialResult(key);feedback.hidden=true;error.hidden=true;caption.textContent=def.question;draw();});
      draw();
      if(doc.defaultView.ResizeObserver){const observer=new doc.defaultView.ResizeObserver(()=>{const width=Math.floor(plot.getBoundingClientRect().width);if(width>=180&&width!==renderedWidth)draw();});observer.observe(plot);}
    }
  }
  return {definitions,defaults,evaluate,initialResult,staticPanel,mount,visibleFeatures,parallelism,pipeline,tokenTimeline,pageSnapshot,pageAction,firstPages,retrieval,refund,paired,fanout,servicePath};
});

/* Shared, deterministic practice scheduling for both offline courses. */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.TrainingCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const DAY = 86400000, INTERVALS = [0, 1, 3, 7, 14, 30, 60];
  function dayKey(time) {
    const d = new Date(time);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function initial(course) {
    return {version: 1, course: course, settings: {minutes: 15, track: 'all'}, cards: {}, history: [], work: {}, workHistory: [], notes: {}, session: null, pausedSessions: []};
  }
  function grade(question, input) {
    if (question.type === 'choice') {
      if (input === '' || input === null || input === undefined) return {valid: false, message: '請選一個答案。'};
      const value = Number(input);
      if (!Number.isInteger(value) || value < 0 || value >= question.choices.length) return {valid: false, message: '請選一個答案。'};
      return {valid: true, correct: value === question.answer, answer: value};
    }
    const raw = String(input ?? '').trim();
    if (!raw || !/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(raw) || !Number.isFinite(Number(raw))) {
      return {valid: false, message: '請輸入有效的有限數值，例如 0、2.5 或 1e3。'};
    }
    const value = Number(raw);
    return {valid: true, correct: Math.abs(value - question.answer) <= (question.tolerance ?? 1e-9), answer: value};
  }
  function record(state, question, result, now) {
    if (!result.valid) return state;
    const previous = state.cards[question.id] || {attempts: 0, correct: 0, lapses: 0, stage: 0, due: 0};
    const independent = !!result.correct && !result.assisted;
    const eligible = independent && (!previous.attempts || now >= previous.due);
    let stage = previous.stage;
    let due = previous.due;
    if (!independent) {
      stage = 0;
      due = now + 10 * 60000;
    } else if (eligible) {
      stage = Math.min(INTERVALS.length - 1, stage + 1);
      due = now + INTERVALS[stage] * DAY;
    }
    const card = {
      attempts: previous.attempts + 1,
      correct: previous.correct + (independent ? 1 : 0),
      lapses: previous.lapses + (!result.correct ? 1 : 0),
      stage: stage, due: due, last: now, lastDay: dayKey(now),
      lastScore: independent ? 1 : 0, assisted: !!result.assisted,
      confidence: result.confidence || 'unsure'
    };
    const event = {id: question.id, chapter: question.chapter, skill: question.skill, when: now, correct: !!result.correct, assisted: !!result.assisted, confidence: card.confidence, answer: result.answer};
    return Object.assign({}, state, {cards: Object.assign({}, state.cards, {[question.id]: card}), history: state.history.concat(event).slice(-2000)});
  }
  function status(card, now) {
    if (!card || !card.attempts) return 'new';
    if (card.lastScore === 0) return 'repair';
    if (card.due <= now) return 'due';
    if (card.stage >= 3) return 'retained';
    return 'learning';
  }

  function retained(card) { return !!card && card.stage >= 3 && card.lastScore === 1; }
  function workEvidence(state, catalogue = [], now = Date.now()) {
    const meta = new Map(catalogue.map(item => [item.id, item]));
    const history = (state.workHistory || []).filter(item => item.when <= now && !item.id.startsWith('principal-')).slice();
    for (const work of Object.values(state.work || {})) {
      if (!work.id.startsWith('principal-') && !history.some(item => item.id === work.id)) history.push({...work, when: work.last});
    }
    const rows = [];
    for (const id of new Set(history.map(item => item.id))) {
      const events = history.filter(item => item.id === id).sort((a,b) => a.when-b.when);
      const independent = events.filter(item => item.passed && !item.assisted);
      const first = independent[0]?.when, last = independent.at(-1)?.when;
      const item = meta.get(id) || {}, saved = state.work[id] || {};
      rows.push({id, title: item.title || saved.skill || id, chapter: item.chapter || saved.chapter,
        chapters: item.chapters || item.relatedChapters || [item.chapter || saved.chapter],
        attempts: events.length, firstIndependent: first, lastIndependent: last,
        firstAssisted: events.find(event => event.assisted)?.when,
        independent: independent.length > 0, revisited: independent.length > 1 && last-first >= 7*DAY,
        latest: events.at(-1), transferOf: item.transferOf || '', transferred: false});
    }
    const byId = new Map(rows.map(row => [row.id,row]));
    for (const row of rows) {
      const base = byId.get(row.transferOf);
      row.transferred = !!base?.independent && row.independent && row.lastIndependent > base.firstIndependent;
    }
    return {rows, independent: rows.filter(row => row.independent).length,
      revisited: rows.filter(row => row.revisited).length, transferred: rows.filter(row => row.transferred).length,
      assistedToIndependent: rows.filter(row => row.independent && row.firstAssisted < row.firstIndependent).length};
  }
  function recommendWork(catalogue, state, questions, options = {}, now = Date.now()) {
    const evidence = workEvidence(state, catalogue, now), byId = new Map(evidence.rows.map(row => [row.id,row]));
    const chapters = options.chapters || [];
    const recent = state.history.filter(item => !item.assisted && item.correct).slice(-8).map(item => item.chapter);
    const weak = questions.filter(q => state.cards[q.id]?.lastScore === 0).map(q => q.chapter);
    const pool = catalogue.filter(item => matchesTrack(item,state.course,options.track || state.settings.track));
    function rank(item) {
      const row = byId.get(item.id), related = item.chapters || item.relatedChapters || [item.chapter];
      if (chapters.length && !related.some(chapter => chapters.includes(chapter))) return 20;
      if (row && !row.latest.passed) return 0;
      if (row?.independent && now-row.lastIndependent >= 7*DAY) return 1;
      if (!row?.independent && item.transferOf && byId.get(item.transferOf)?.independent) return 2;
      if (!row?.independent && related.some(chapter => recent.includes(chapter) || weak.includes(chapter) || chapters.includes(chapter))) return 3;
      if (!row?.independent) return 4;
      return dayKey(row.latest.when) === dayKey(now) ? 8 : 6;
    }
    pool.sort((a,b) => rank(a)-rank(b) ||
      (Number(a.chapter?.slice(-2))||99)-(Number(b.chapter?.slice(-2))||99) ||
      (Number(a.level)||1)-(Number(b.level)||1) || (Number(a.minutes)||20)-(Number(b.minutes)||20));
    const item = pool[0];
    if (!item) return null;
    const row = byId.get(item.id), score = rank(item);
    const reason = score === 0 ? '延續上次還沒解開的地方' :
      score === 1 ? '已經隔了一週，再做一次確認自己還能獨立完成' :
      score === 2 ? '把已經掌握的方法拿來挑戰延伸題' :
      score === 3 ? '把剛練過的觀念整合進完整任務' :
      row?.independent ? '隔一陣子重新實作，檢查自己還記不記得關鍵取捨' : '挑一個可以具體驗收的實作來做';
    return {...item, reason, revisit: score === 1};
  }

  function choiceOrder(length, rng) {
    const random = rng || Math.random, order = Array.from({length: length}, (_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.min(i, Math.floor(random() * (i + 1)));
      const value = order[i]; order[i] = order[j]; order[j] = value;
    }
    return order;
  }
  function matchesTrack(question, course, track) {
    if (track !== 'ai') return true;
    const n = Number(question.chapter.slice(-2));
    return course === 'sd' ? n >= 17 : [3, 6, 7, 9, 11, 13, 16, 17, 18, 21, 23, 25].includes(n);
  }
  function select(questions, state, options, now) {
    const opts = options || {};
    let pool = questions.filter(q => matchesTrack(q, state.course, opts.track || state.settings.track));
    if (opts.chapter) pool = pool.filter(q => q.chapter === opts.chapter);
    if (opts.skill) pool = pool.filter(q => q.skill === opts.skill);
    if (opts.lesson) pool = pool.filter(q => q.lesson === opts.lesson);
    if (opts.mode === 'wrong') pool = pool.filter(q => state.cards[q.id]?.lastScore === 0);
    if (opts.mode === 'due') pool = pool.filter(q => state.cards[q.id] && state.cards[q.id].due <= now);
    if ((!opts.mode || opts.mode === 'daily') && !opts.chapter) pool = pool.filter(q => !state.cards[q.id] || state.cards[q.id].due <= now);
    if (opts.mode === 'diagnostic') {
      const chapters = [...new Set(pool.map(q => q.chapter))];
      const picked = [];
      const count = Math.min(8, chapters.length);
      for (let i = 0; i < count; i++) {
        const chapter = chapters[Math.floor(i * chapters.length / count)];
        const items = pool.filter(q => q.chapter === chapter);
        picked.push(items[i % items.length].id);
      }
      return picked;
    }
    const rank = q => {
      const c = state.cards[q.id];
      if (c && c.due <= now) return c.lastScore === 0 ? 0 : 1;
      if (!c) return 2;
      if (c.lastScore === 0) return 3;
      return 4;
    };
    const weaknesses = new Map();
    for (const q of questions) {
      const c = state.cards[q.id];
      if (c?.lastScore === 0) weaknesses.set(q.chapter, (weaknesses.get(q.chapter) || 0) + 1);
    }
    pool.sort((a, b) => rank(a) - rank(b) || (weaknesses.get(b.chapter) || 0) - (weaknesses.get(a.chapter) || 0) || (a.difficulty || 1) - (b.difficulty || 1) || a.chapter.localeCompare(b.chapter) || a.id.localeCompare(b.id));
    let minutes = 0;
    const limit = Number(opts.minutes) || state.settings.minutes;
    const selected = [];
    for (const question of pool) {
      if (selected.length && minutes + (question.minutes || 2) > limit) break;
      selected.push(question.id);
      minutes += question.minutes || 2;
      if (selected.length >= 12) break;
    }
    return selected;
  }
  function summary(questions, state, now) {
    const cards = questions.map(q => state.cards[q.id]).filter(Boolean);
    const allowed = new Set(questions.map(q => q.id));
    const independent = state.history.filter(h => allowed.has(h.id) && !h.assisted);
    return {
      practiced: cards.length,
      due: cards.filter(c => c.due <= now).length,
      repair: cards.filter(c => c.lastScore === 0).length,
      retained: cards.filter(retained).length,
      accuracy: independent.length ? Math.round(100 * independent.filter(h => h.correct).length / independent.length) : null,
      projects: Object.values(state.work).filter(w => w.passed && !w.assisted).length,
      activeDays: new Set(state.history.map(h => dayKey(h.when)).concat((state.workHistory || []).map(w => dayKey(w.when)))).size
    };
  }
  function recordWork(state, detail, now) {
    if (!detail || typeof detail.id !== 'string' || !['code', 'design'].includes(detail.kind) || !Number.isFinite(detail.score)) return state;
    const old = state.work[detail.id] || {attempts: 0, bestScore: 0};
    const score = Math.max(0, Math.min(1, detail.score));
    const assessment = detail.id.startsWith('principal-') ? 'objective-with-self-review' : undefined;
    const item = {id: detail.id, ...(assessment ? {assessment} : {}), kind: detail.kind, chapter: detail.chapter || '', skill: detail.skill || '', score: score, bestScore: Math.max(old.bestScore, score), passed: !!detail.passed, assisted: !!detail.assisted, attempts: old.attempts + 1, last: now};
    return Object.assign({}, state, {work: Object.assign({}, state.work, {[detail.id]: item}), workHistory: (state.workHistory || []).concat({id: detail.id, ...(assessment ? {assessment} : {}), kind: detail.kind, when: now, score: score, passed: !!detail.passed, assisted: !!detail.assisted}).slice(-2000)});
  }
  function restore(payload, course, questions) {
    if (!payload || payload.version !== 1 || payload.course !== course || !payload.cards || typeof payload.cards !== 'object') throw new Error('這份進度檔不是本課程的格式，或內容不完整。');
    const result = initial(course), allowed = new Set(questions.map(q => q.id));
    if ([5, 15, 30].includes(payload.settings?.minutes)) result.settings.minutes = payload.settings.minutes;
    if (['all', 'ai'].includes(payload.settings?.track)) result.settings.track = payload.settings.track;
    for (const id of allowed) {
      const c = payload.cards[id];
      if (!c) continue;
      if (!Number.isInteger(c.attempts) || c.attempts < 1 || !Number.isInteger(c.stage) || c.stage < 0 || c.stage >= INTERVALS.length || !Number.isFinite(c.due) || !Number.isFinite(c.last) || ![0, 1].includes(c.lastScore) || !Number.isInteger(c.correct) || c.correct < 0 || !Number.isInteger(c.lapses) || c.lapses < 0) throw new Error('這份進度檔裡的複習紀錄格式有誤。');
      result.cards[id] = {attempts: c.attempts, correct: c.correct, lapses: c.lapses, stage: c.stage, due: c.due, last: c.last, lastDay: dayKey(c.last), lastScore: c.lastScore, assisted: !!c.assisted, confidence: ['sure', 'unsure'].includes(c.confidence) ? c.confidence : 'unsure'};
    }
    result.history = Array.isArray(payload.history) ? payload.history.filter(h => h && allowed.has(h.id) && Number.isFinite(h.when) && typeof h.correct === 'boolean').slice(-2000).map(h => ({id: h.id, chapter: String(h.chapter || ''), skill: String(h.skill || ''), when: h.when, correct: h.correct, assisted: !!h.assisted, confidence: h.confidence === 'sure' ? 'sure' : 'unsure', answer: h.answer})) : [];
    for (const [id, work] of Object.entries(payload.work || {})) {
      if (/^(code|design|architecture|principal)-[a-z0-9-]+$/i.test(id) && work && Number.isFinite(work.score) && Number.isFinite(work.last)) {
        result.work[id] = {id: id, ...(id.startsWith('principal-') ? {assessment:'objective-with-self-review'} : {}), kind: work.kind === 'code' ? 'code' : 'design', chapter: String(work.chapter || ''), skill: String(work.skill || ''), score: Math.max(0, Math.min(1, work.score)), bestScore: Math.max(0, Math.min(1, Number(work.bestScore) || 0)), passed: !!work.passed, assisted: !!work.assisted, attempts: Math.max(1, Number(work.attempts) || 1), last: work.last};
      }
    }
    result.workHistory = Array.isArray(payload.workHistory) ? payload.workHistory.filter(w => w && /^(code|design|architecture|principal)-[a-z0-9-]+$/i.test(w.id) && Number.isFinite(w.when) && Number.isFinite(w.score)).slice(-2000).map(w => ({id: w.id, ...(w.id.startsWith('principal-') ? {assessment:'objective-with-self-review'} : {}), kind: w.kind === 'code' ? 'code' : 'design', when: w.when, score: Math.max(0, Math.min(1, w.score)), passed: !!w.passed, assisted: !!w.assisted})) : Object.values(result.work).map(w => ({id: w.id, ...(w.id.startsWith('principal-') ? {assessment:'objective-with-self-review'} : {}), kind: w.kind, when: w.last, score: w.score, passed: w.passed, assisted: w.assisted}));
    for (const [key, value] of Object.entries(payload.notes || {})) {
      if (/^[a-z][a-z0-9-]{1,100}$/i.test(key) && typeof value === 'string') result.notes[key] = value.slice(0, 64000);
    }
    function restoreSession(s) {
    let session = null;
    if (s && Array.isArray(s.ids) && s.ids.length && s.ids.every(id => allowed.has(id)) && new Set(s.ids).size === s.ids.length && Number.isInteger(s.cursor) && s.cursor >= 0 && s.cursor <= s.ids.length) {
      session = {ids: s.ids, cursor: s.cursor, mode: String(s.mode || 'daily'), started: Number(s.started) || Date.now(), answers: {}};
      for (const [id, answer] of Object.entries(s.answers || {})) {
        if (allowed.has(id) && answer && typeof answer.correct === 'boolean') session.answers[id] = {correct: answer.correct, assisted: !!answer.assisted, response: answer.response, confidence: answer.confidence === 'sure' ? 'sure' : 'unsure'};
      }
      session.orders = {};
      for (const id of s.ids) {
        const order = s.orders?.[id], q = questions.find(item => item.id === id);
        if (q?.type === 'choice' && Array.isArray(order) && order.length === q.choices.length && new Set(order).size === order.length && order.every(n => Number.isInteger(n) && n >= 0 && n < order.length)) session.orders[id] = order;
      }
      if (s.draft && typeof s.draft === 'object') session.draft = {response: String(s.draft.response ?? ''), confidence: s.draft.confidence === 'sure' ? 'sure' : 'unsure', hint: !!s.draft.hint};
    }
    return session;
    }
    result.session = restoreSession(payload.session);
    result.pausedSessions = Array.isArray(payload.pausedSessions) ? payload.pausedSessions.map(restoreSession).filter(s => s && s.cursor < s.ids.length) : [];
    return result;
  }
  return {DAY, INTERVALS, dayKey, initial, grade, record, status, retained, workEvidence, recommendWork, choiceOrder, matchesTrack, select, summary, recordWork, restore};
});

(function(root,factory){const data=factory();if(typeof module==='object'&&module.exports)module.exports=data;else root.CoursePractice=data;})(typeof globalThis!=='undefined'?globalThis:this,function(){'use strict';return {
  "course": "sd",
  "title": "系統設計訓練",
  "questions": [
    {
      "id": "sd-01-goal",
      "chapter": "chapter-01",
      "lesson": "ch01-course-introduction",
      "skill": "需求與驗收",
      "difficulty": 1,
      "type": "choice",
      "prompt": "PDF 轉檔 API 會先回覆 202，任務稍後才會在背景執行完畢。產品指標要算「完成率」時，應該以哪個事件為準？",
      "choices": [
        {
          "text": "API 回傳 202 的請求比例",
          "feedback": "202 只代表系統已經收下請求，實際有沒有產出檔案還不知道。"
        },
        {
          "text": "在時限內產出可下載、內容有效的 PDF 的任務比例",
          "feedback": "這才把使用者真正要拿到的成品跟時間限制都算進去了。"
        },
        {
          "text": "worker CPU 使用率低於 70% 的時間比例",
          "feedback": "CPU 只能反映機器忙不忙，看不出使用者最後有沒有拿到檔案。"
        }
      ],
      "answer": 1,
      "explanation": "設計指標時，建議把「成功送單」、「處理完成」、「結果可讀取」拆成不同事件來追蹤。產品驗收的完成率，則要看使用者能不能在期限內拿到可用的成品。",
      "hint": "順著使用者從上傳檔案到成功下載的整個流程來想。",
      "minutes": 3
    },
    {
      "id": "sd-01-tradeoff",
      "chapter": "chapter-01",
      "lesson": "ch01-course-overview",
      "skill": "需求與驗收",
      "difficulty": 2,
      "type": "choice",
      "prompt": "系統原本每天只產一次報表，現在產品改成兩秒內要回傳互動查詢結果。哪一項調整會最先牽動整體架構？",
      "choices": [
        {
          "text": "拉高批次工作的佇列優先權，資料維持每小時更新一次",
          "feedback": "就算優先權調高，每小時才更新一次的批次流程還是趕不上兩秒內回覆。"
        },
        {
          "text": "把報表功能拆成微服務，但繼續沿用原本的批次驗收標準",
          "feedback": "單純拆服務不會改變底層的查詢延遲，也沒有把資料新鮮度納入設計。"
        },
        {
          "text": "重新盤點排隊、運算與資料新鮮度的時間預算，決定哪些要預先計算、哪些走線上查詢",
          "feedback": "兩秒的回覆期限會直接限制同步等待的上限，也決定資料得提前算好還是即時運算。"
        }
      ],
      "answer": 2,
      "explanation": "一旦要求兩秒內回覆，排隊加上即時運算的時間就非常緊，原本耗時的聚合計算通常得移到離線預先算好。",
      "hint": "先找出哪個決定會直接縮短使用者的等待時間。",
      "minutes": 3
    },
    {
      "id": "sd-02-availability",
      "chapter": "chapter-02",
      "lesson": "ch02-high-availability",
      "skill": "可靠性",
      "difficulty": 1,
      "type": "number",
      "prompt": "以一個 30 天、每天 24 小時的月份來算，99.9% 的可用性最多允許幾分鐘的不可用時間？",
      "answer": 43.2,
      "tolerance": 0.01,
      "explanation": "先算出一個月的總分鐘數，再乘上允許失敗的比例：30 × 24 × 60 × (1 − 0.999) = 43.2 分鐘。",
      "hint": "先把 30 天換算成總分鐘數。",
      "minutes": 3
    },
    {
      "id": "sd-02-little",
      "chapter": "chapter-02",
      "lesson": "ch02-performance",
      "skill": "容量估算",
      "difficulty": 2,
      "type": "number",
      "prompt": "在穩態下，系統平均每秒完成 120 個請求，每個請求的端到端耗時平均為 0.4 秒。根據 Little's law，系統內平均同時有多少個請求？",
      "answer": 48,
      "tolerance": 0.01,
      "explanation": "套用公式 L = λW = 120 × 0.4 = 48 個。這個數字同時包含了正在排隊與正在處理的請求。",
      "hint": "把每秒處理量乘上請求在系統裡的平均停留秒數。",
      "minutes": 3
    },
    {
      "id": "sd-03-zone",
      "chapter": "chapter-03",
      "lesson": "ch03-regions-zones-datacenters-racks-servers",
      "skill": "故障容量",
      "difficulty": 2,
      "type": "number",
      "prompt": "一個服務平均部署在三個 AZ，假設要在其中一個 AZ 整個失效後，仍能保留 18 台的服務容量，總共至少要部署幾台？",
      "answer": 27,
      "tolerance": 0.01,
      "explanation": "三個 AZ 平均分擔流量，掉一個 AZ 後只剩 2/3 的機器能用，所以總台數至少要 18 ÷ (2/3) = 27 台。",
      "hint": "從故障後還需要幾台反推回去。",
      "minutes": 3
    },
    {
      "id": "sd-03-state",
      "chapter": "chapter-03",
      "lesson": "ch03-physical-vm-container-serverless",
      "skill": "故障容量",
      "difficulty": 2,
      "type": "choice",
      "prompt": "有狀態 worker 的容器被重建後，原本做到一半的工作必須能接續下去。哪種設計才能提供可靠的恢復依據？",
      "choices": [
        {
          "text": "把完成進度與重試狀態寫入持久儲存，新容器重新取得租約後接手",
          "feedback": "把進度保存在容器生命週期之外，新實例啟動後才能接著往下做。"
        },
        {
          "text": "加大容器記憶體，等到行程準備結束前再一次把進度寫出去",
          "feedback": "機器突發當機或被強制終止時根本來不及收尾，進度必須在處理過程中就寫好。"
        },
        {
          "text": "把所有狀態檔案都留在容器自己的可寫層",
          "feedback": "容器一旦重建或被替換，本機可寫層的資料就會一起消失。"
        }
      ],
      "answer": 0,
      "explanation": "只要把進度、中間結果跟目前持有者資訊都存在外部持久儲存，新實例就能重建狀態；交接時也要擋掉舊的過期 worker 繼續寫入。",
      "hint": "換成一個全新的容器實例時，它要從哪裡知道前面已經做完哪些步驟？",
      "minutes": 3
    },
    {
      "id": "sd-04-ack",
      "chapter": "chapter-04",
      "lesson": "c04-acknowledgment",
      "skill": "可靠訊息",
      "difficulty": 2,
      "type": "choice",
      "prompt": "如果 worker 先對訊息佇列送出 ACK，接著才去 commit 資料庫，偏偏就在這兩步之間當機，最直接會發生什麼事？",
      "choices": [
        {
          "text": "資料庫會自動把剛才那筆交易重做一次",
          "feedback": "訊息已經 ACK 掉了，佇列不會再重送，資料庫也沒收到 commit，根本不會重做。"
        },
        {
          "text": "這筆工作可能會直接遺失。正確順序應該是先 commit 再 ACK，並在消費端處理重複訊息",
          "feedback": "資料還沒確定寫進資料庫就先 ACK，一旦當機就會失去重送機會。"
        },
        {
          "text": "訊息佇列一定會再重送兩次",
          "feedback": "Broker 收到 ACK 後就認為這筆已經做完了，不會主動重送。"
        }
      ],
      "answer": 1,
      "explanation": "務必把資料庫的持久提交（durable commit）放在送出 ACK 之前。這樣就算提交後 ACK 搞丟而觸發重送，只要消費端做好去重或冪等設計，就能確保結果正確。",
      "hint": "想像一下，broker 已經收到 ACK 把訊息刪了，但資料卻還沒寫入磁碟。",
      "minutes": 3
    },
    {
      "id": "sd-04-inflight",
      "chapter": "chapter-04",
      "lesson": "c04-blocking-io",
      "skill": "容量估算",
      "difficulty": 2,
      "type": "number",
      "prompt": "一個 HTTP client 每秒送出 300 個 RPC 請求，每次平均需要等 2 秒才收到回覆。假設沒有額外排隊，系統裡平均同時有多少個請求還沒完成？",
      "answer": 600,
      "tolerance": 0.01,
      "explanation": "300 × 2 = 600 個。就算改成非同步 I/O 省下執行緒，系統還是得為這 600 個處理中（in-flight）的請求保留連線與記憶體狀態。",
      "hint": "非同步改變的是執行緒的等待方式，還在等待外部回覆的工作數量並沒有少。",
      "minutes": 3
    },
    {
      "id": "sd-05-race",
      "chapter": "chapter-05",
      "lesson": "c05-metadata-cache",
      "skill": "快取一致性",
      "difficulty": 3,
      "type": "choice",
      "prompt": "讀取端從資料庫讀到舊值後剛好暫停；這時寫入端更新了資料庫並把快取刪掉；隨後讀取端恢復執行，又把舊值寫回快取。哪個做法能直接防住這個競爭條件？",
      "choices": [
        {
          "text": "寫入端更新資料庫後刪一次快取，讀取端照常把讀到的結果回填",
          "feedback": "題目發生的問題就是快取剛被刪掉，馬上又被慢半拍的讀取端用舊資料蓋回去。"
        },
        {
          "text": "把快取 TTL 拉長到一天",
          "feedback": "TTL 設更長只會讓卡在快取裡的舊資料錯更久。"
        },
        {
          "text": "回填快取時比對資料版本號，拒絕寫入比最新失效版本還舊的值",
          "feedback": "加上版本檢查後，已經被新寫入淘汰掉的舊資料就無法再寫進快取。"
        }
      ],
      "answer": 2,
      "explanation": "讓每次資料更新都帶上單調遞增的版本號，無論是回填快取或失效快取都依版本號來判斷，就能徹底擋掉舊值覆寫新快取的問題。",
      "hint": "關鍵在於辨認資料本身的新舊版本，光靠請求抵達快取的時間先後判斷很容易出錯。",
      "minutes": 3
    },
    {
      "id": "sd-05-cache",
      "chapter": "chapter-05",
      "lesson": "c05-metadata-cache",
      "skill": "容量估算",
      "difficulty": 1,
      "type": "number",
      "prompt": "系統每秒有 12,000 次讀取請求，快取命中率為 95%，每次 cache miss 會去讀一次資料庫。資料庫每秒會收到幾次讀取請求？",
      "answer": 600,
      "tolerance": 0.01,
      "explanation": "只有 5% 的未命中請求會打到資料庫：12,000 × (1 − 0.95) = 600 次／秒。",
      "hint": "只算沒有命中快取的那一部分請求。",
      "minutes": 3
    },
    {
      "id": "sd-06-backlog",
      "chapter": "chapter-06",
      "lesson": "c06-queue",
      "skill": "佇列與背壓",
      "difficulty": 2,
      "type": "number",
      "prompt": "尖峰時段每秒會進來 180 件工作，但後端每秒只能消化 120 件，這波尖峰持續 60 秒。從空佇列開始算，尖峰結束時會累積多少件待處理工作？",
      "answer": 3600,
      "tolerance": 0.01,
      "explanation": "每秒淨累積 60 件，持續 60 秒就是 (180 − 120) × 60 = 3,600 件。",
      "hint": "要用淨累積速率（流入減去處理量）來算，別直接拿總流入量去乘。",
      "minutes": 3
    },
    {
      "id": "sd-06-drain",
      "chapter": "chapter-06",
      "lesson": "c06-queue",
      "skill": "佇列與背壓",
      "difficulty": 2,
      "type": "number",
      "prompt": "現在佇列裡已經累積了 3,600 件工作。尖峰過後，每秒還是會進來 60 件新工作，而 worker 每秒能處理 120 件。要花幾秒才能把積壓消化完？",
      "answer": 60,
      "tolerance": 0.01,
      "explanation": "扣掉每秒新進來的 60 件，淨消化速度是 120 − 60 = 60 件／秒，所以需要 3,600 ÷ 60 = 60 秒才能追平。",
      "hint": "別忘了尖峰過後持續進來的新工作也會占用一部分處理能力。",
      "minutes": 3
    },
    {
      "id": "sd-07-wal",
      "chapter": "chapter-07",
      "lesson": "c07-log",
      "skill": "儲存與索引",
      "difficulty": 2,
      "type": "choice",
      "prompt": "資料頁還沒寫回磁碟，資料庫就先回覆交易成功了。為了確保斷電重啟後能救回這筆交易，寫入順序應該怎麼安排才合理？",
      "choices": [
        {
          "text": "先把對應的 WAL 提交紀錄寫入磁碟持久化，之後才回覆成功",
          "feedback": "只要 WAL 已經持久化，重啟恢復時就能重播紀錄，補回還沒寫進資料頁的交易。"
        },
        {
          "text": "先回覆交易成功，等下一分鐘再一次把資料同步進磁碟",
          "feedback": "在回覆成功到同步磁碟這段空窗期只要斷電，已經承諾成功的交易就會直接遺失。"
        },
        {
          "text": "只先寫進作業系統或程序的 page cache",
          "feedback": "Page cache 還在記憶體裡，機器斷電後還沒刷進磁碟的資料照樣會不見。"
        }
      ],
      "answer": 0,
      "explanation": "先讓 WAL 寫入磁碟再回覆提交成功，這樣就不用每次交易都等隨機分散的資料頁寫完，兼顧資料安全性與寫入效能。",
      "hint": "既然承諾了成功，記憶體之外一定要留有能用來恢復的證據。",
      "minutes": 3
    },
    {
      "id": "sd-07-index",
      "chapter": "chapter-07",
      "lesson": "c07-index",
      "skill": "儲存與索引",
      "difficulty": 2,
      "type": "choice",
      "prompt": "系統有個固定查詢會先用 tenant_id = ? 過濾，再依 created_at DESC 取出最新的 100 筆。哪種複合索引最貼合這個存取模式？",
      "choices": [
        {
          "text": "(created_at, tenant_id)，每次先按時間掃過所有租戶再挑",
          "feedback": "把時間欄位放最前面，查詢時得掃過並跳過大量其他租戶的最新資料。"
        },
        {
          "text": "(status, created_at)，先撈出最近資料再回頭篩選 tenant_id",
          "feedback": "這個索引沒用上 tenant_id 來縮小範圍，一樣會讀進大量無關租戶的資料列。"
        },
        {
          "text": "(tenant_id, created_at)",
          "feedback": "先精準定位到指定租戶的區段，就能直接照時間順序拿前 100 筆，完全不用多掃。"
        }
      ],
      "answer": 2,
      "explanation": "複合索引把等值查詢的 tenant_id 放在前綴欄位，先限縮出該租戶的範圍，就能直接順著排好序的 created_at 取出前 100 筆。",
      "hint": "想一下應該先用哪個條件切出小範圍，再在裡面做排序？",
      "minutes": 3
    },
    {
      "id": "sd-08-cdn",
      "chapter": "chapter-08",
      "lesson": "c08-cdn",
      "skill": "資料分發",
      "difficulty": 1,
      "type": "number",
      "prompt": "影片總對外流量是 80 Gbit/s，CDN 的位元組命中率（byte hit ratio）為 90%。忽略協定額外負擔，原站（origin）需要供應多少 Gbit/s 的頻寬？",
      "answer": 8,
      "tolerance": 0.01,
      "explanation": "原站只需要負擔沒被 CDN 命中的 10% 流量：80 × 10% = 8 Gbit/s。注意這裡算頻寬要用位元組命中率，跟請求命中率不同。",
      "hint": "抓出沒有從邊緣節點直接回覆的那一部分流量比例。",
      "minutes": 3
    },
    {
      "id": "sd-08-resume",
      "chapter": "chapter-08",
      "lesson": "c08-large-push",
      "skill": "資料分發",
      "difficulty": 2,
      "type": "choice",
      "prompt": "SSE 客戶端收到第 105 號事件後不小心斷線了。重新連線時該怎麼設計，才不會漏掉斷線期間產生的事件？",
      "choices": [
        {
          "text": "請伺服器重連後直接傳目前的最新畫面",
          "feedback": "如果業務上需要逐筆處理事件，只送最新狀態會讓中間的變更全部漏掉。"
        },
        {
          "text": "重連時帶上最後處理成功的事件 ID，讓伺服器從可重播的日誌補送，客戶端則處理重複事件",
          "feedback": "靠事件序號重播加上客戶端去重，就能穩穩接上斷線期間的不確定狀態。"
        },
        {
          "text": "重連後改用伺服器當下的時間點當作起點，只收之後的新事件",
          "feedback": "這樣會直接跳過斷線那段空窗期裡伺服器已經產生的事件。"
        }
      ],
      "answer": 1,
      "explanation": "事件串流必須設計游標（例如 Last-Event-ID）並訂好日誌保留時間。要是斷線太久導致游標過期，就先抓一份完整快照，再從該版本繼續接續串流。",
      "hint": "HTTP 連線斷了就沒了，連線本身記不住業務端到底處理到第幾個事件。",
      "minutes": 3
    },
    {
      "id": "sd-09-idempotency",
      "chapter": "chapter-09",
      "lesson": "ch09-when-retry",
      "skill": "可靠訊息",
      "difficulty": 2,
      "type": "choice",
      "prompt": "付款 RPC 呼叫逾時，客戶端準備重試同一筆購買請求。這時冪等鍵（idempotency key）該怎麼用才對？",
      "choices": [
        {
          "text": "每次重試都重新產生一個新的冪等鍵",
          "feedback": "換了新鍵，伺服器就會把它當成另一筆全新的購買，造成重複扣款。"
        },
        {
          "text": "用當下的時間秒數當成所有用戶共用的鍵",
          "feedback": "同一秒內會有不同用戶下單，共用時間戳會讓彼此的請求誤判成重複。"
        },
        {
          "text": "同一筆購買意圖重試時沿用同一個鍵，伺服器端把該鍵的處理結果存起來",
          "feedback": "沿用同一個鍵，伺服器才能查出這筆交易之前做到哪裡並回傳原結果。"
        }
      ],
      "answer": 2,
      "explanation": "冪等鍵代表單一購買意圖。伺服器收到相同鍵時，除了確認 payload 內容一致，還要確保處理結果的保留時間足以涵蓋整個重試窗口。",
      "hint": "逾時代表我們不確定後端做完沒，但使用者要買的那筆訂單意圖從頭到尾沒變。",
      "minutes": 3
    },
    {
      "id": "sd-09-offset",
      "chapter": "chapter-09",
      "lesson": "ch09-consumer-offsets",
      "skill": "可靠訊息",
      "difficulty": 3,
      "type": "choice",
      "prompt": "同一個 partition 裡，offset 101 還在處理中，102 已經先跑完了。如果這時直接把已完成的 offset 提交成 102，接著剛好當機，重啟後會發生什麼事？",
      "choices": [
        {
          "text": "101 會被永遠跳過。正確做法是只把 offset 推進到連續已完成區間的尾端",
          "feedback": "Consumer 重啟後會從已提交的位置繼續往後讀，卡在中間還沒做完的 101 就再也不會被重送了。"
        },
        {
          "text": "102 的處理結果一定會自動回滾",
          "feedback": "Commit offset 只是更新佇列進度，不會自動回滾已經寫進資料庫的副作用。"
        },
        {
          "text": "Broker 會自己發現 101 還沒做完並補送",
          "feedback": "Broker 只認你提交上來的單一 offset 數字，不知道消費端內部哪些個別訊息其實沒做完。"
        }
      ],
      "answer": 0,
      "explanation": "同一個 partition 內如果開多執行緒平行處理，必須自己追蹤完成的集合，等前面的缺口（例如 101）都補齊了，才能安全往前推進 commit offset。",
      "hint": "想一下，重啟後 consumer 會從哪一個 offset 開始抓下一筆訊息？",
      "minutes": 3
    },
    {
      "id": "sd-10-batch",
      "chapter": "chapter-10",
      "lesson": "ch10-batching",
      "skill": "效能與批次",
      "difficulty": 2,
      "type": "number",
      "prompt": "請求每 2 ms 等間隔到達一次，系統設定每累積滿 10 筆就整批送出。這一批的第一筆請求為了等齊整批，要等幾 ms？",
      "answer": 18,
      "tolerance": 0.01,
      "explanation": "第一筆到的時候就已經算進去了，只需再等後面 9 筆到齊：9 × 2 = 18 ms。",
      "hint": "第一筆進來時自己已經在車上了，只需算後面還差幾筆。",
      "minutes": 3
    },
    {
      "id": "sd-10-compress",
      "chapter": "chapter-10",
      "lesson": "ch10-compression",
      "skill": "效能與批次",
      "difficulty": 2,
      "type": "number",
      "prompt": "要傳送 1 MB（十進位）的資料，網路頻寬為 100 Mbit/s。如果花 4 ms 可以把它壓縮成 0.25 MB，忽略解壓縮與其他延遲，總共省下幾 ms？",
      "answer": 56,
      "tolerance": 0.01,
      "explanation": "原本 1 MB = 8 Mbit，傳輸要 80 ms；壓縮成 0.25 MB = 2 Mbit 後只需 20 ms，加上壓縮花掉的 4 ms 共 24 ms，總共省下 80 − 24 = 56 ms。",
      "hint": "先把 MB 乘以 8 換算成 Mbit，再除以頻寬算傳輸時間。",
      "minutes": 3
    },
    {
      "id": "sd-11-fence",
      "chapter": "chapter-11",
      "lesson": "ch11-rebalancing",
      "skill": "分區與協調",
      "difficulty": 3,
      "type": "choice",
      "prompt": "Worker A 的租約已經過期，由 B 接手處理；但 A 經歷長時間暫停後恢復，不知道自己過期而繼續送出寫入請求。下游儲存端該靠什麼機制來拒絕這個舊的擁有者？",
      "choices": [
        {
          "text": "只檢查請求是不是來自 A 的主機名稱",
          "feedback": "機器名稱不會隨租約換屆而改變，同一台機器可能拿過過去好幾任的租約。"
        },
        {
          "text": "要求寫入攜帶單調遞增的 fencing token，儲存端拒絕所有小於目前最新世代的請求",
          "feedback": "透過單調遞增的世代編號，儲存端就能明確認出 A 拿的是過期憑證。"
        },
        {
          "text": "規定 A 寫入前自己先檢查本機時鐘再等一秒",
          "feedback": "本機時鐘可能漂移，而且多等一秒也攔不住網路延遲到達的舊請求。"
        }
      ],
      "answer": 1,
      "explanation": "每次發放新租約時同時遞增 fencing token，並且一定要由真正落地寫入的儲存端來驗證世代大小，才能徹底擋掉延遲到達的過期寫入。",
      "hint": "鎖雖然過期了，但沒人通知被暫停的舊程序，它醒來後還是會照常往下送請求。",
      "minutes": 3
    },
    {
      "id": "sd-11-partitions",
      "chapter": "chapter-11",
      "lesson": "ch11-scale-consumption",
      "skill": "分區與協調",
      "difficulty": 2,
      "type": "number",
      "prompt": "同一個 consumer group 訂閱了 8 個 partition，而且規定每個 partition 同時最多只能分配給一個活躍的 consumer。如果你一口氣啟動 12 個 consumer，最多有幾個能同時拿到工作？",
      "answer": 8,
      "tolerance": 0.01,
      "explanation": "一個 partition 不能同時拆給兩個 consumer，所以最大並行度卡在 8，多開的那 4 個 consumer 只能待命閒置。",
      "hint": "對比一下 consumer 數量跟 partition 數量，誰是瓶頸？",
      "minutes": 3
    },
    {
      "id": "sd-12-bucket",
      "chapter": "chapter-12",
      "lesson": "c12-rate-limiting",
      "skill": "過載控制",
      "difficulty": 2,
      "type": "number",
      "prompt": "一個 Token bucket 的容量上限是 50，初始時是滿桶狀態，之後每秒固定補充 20 個 tokens。如果一開始瞬間湧入 70 個各需消耗 1 個 token 的請求，當下立刻可以放行幾個？",
      "answer": 50,
      "tolerance": 0.01,
      "explanation": "瞬間突發能接多少，看的是桶裡當下存了幾個 token，也就是滿桶的 50 個；剩下的要等之後每秒補 20 個再消化。",
      "hint": "分清楚桶子大小（瞬間可承受的突發量）跟補水速率（長期平均速率）。",
      "minutes": 3
    },
    {
      "id": "sd-12-scale",
      "chapter": "chapter-12",
      "lesson": "c12-autoscaling",
      "skill": "過載控制",
      "difficulty": 2,
      "type": "choice",
      "prompt": "這波突發流量大概 1 分鐘就退掉了，但自動擴容開新機器需要花兩分鐘才起得來。哪個做法能直接保護這關鍵的 1 分鐘？",
      "choices": [
        {
          "text": "把自動擴容的目標台數拉高",
          "feedback": "擴容目標設再高，新機器兩分鐘後才進得來，根本救不到眼前這一分鐘。"
        },
        {
          "text": "直接把系統的並行與容量上限關掉",
          "feedback": "拿掉上限只會讓現有機器被過載壓垮，新機器啟動慢的問題依然存在。"
        },
        {
          "text": "平時預留一定餘裕容量，並搭配有界佇列與入場限流（admission control）",
          "feedback": "靠現有的預留餘裕撐住前端，超過上限就透過有界佇列與限流擋掉，才能在新機器就位前保住服務。"
        }
      ],
      "answer": 2,
      "explanation": "自動擴容一定有啟動延遲，遇到短時間突發流量，必須靠平時預留的餘裕、限制排隊上限，以及必要時的適量拒絕來保護系統。",
      "hint": "算算看新擴出來的機器真正能接流量是什麼時候。",
      "minutes": 3
    },
    {
      "id": "sd-13-bulkhead",
      "chapter": "chapter-13",
      "lesson": "c13-bulkhead",
      "skill": "故障隔離",
      "difficulty": 2,
      "type": "choice",
      "prompt": "外部寄信服務突然變慢，把整個應用的共用連線池占滿，害得連查詢訂單這種核心功能也跟著逾時。最直接的隔離手段是什麼？",
      "choices": [
        {
          "text": "幫寄信和訂單查詢各自切分獨立的連線池與並行上限",
          "feedback": "隔離之後，寄信服務變慢頂多用光它自己的配額，訂單查詢完全不受影響。"
        },
        {
          "text": "維持共用連線池，只替寄信請求多加幾次重試",
          "feedback": "加了重試反而讓慢請求在共用池裡待更久，把其他正常請求擠死。"
        },
        {
          "text": "把共用連線池上限無限調大",
          "feedback": "無限制開連線只會把下游跟本機記憶體一起拖垮。"
        }
      ],
      "answer": 0,
      "explanation": "這就是艙壁隔離（Bulkhead）的概念：依業務關鍵度與依賴類型切分資源池並限制排隊上限，把慢依賴的影響關在自己的小房間裡。",
      "hint": "找找看現在是哪幾條不同的業務路徑正在搶同一個有限的連線池。",
      "minutes": 3
    },
    {
      "id": "sd-13-halfopen",
      "chapter": "chapter-13",
      "lesson": "c13-circuit-breaker",
      "skill": "故障隔離",
      "difficulty": 2,
      "type": "choice",
      "prompt": "斷路器（circuit breaker）跳開並經過一段冷卻時間後，應該怎麼試探下游是否已經恢復？",
      "choices": [
        {
          "text": "冷卻時間一到就把所有積壓的請求一次全放過去",
          "feedback": "下游剛喘過氣就被瞬間暴量請求淹沒，很容易馬上又死一次。"
        },
        {
          "text": "進入半開（half-open）狀態只放少量探測請求，確認都成功後再逐步放寬流量",
          "feedback": "用有限的探測流量做安全檢查，代價最小，也能確定下游真的站穩了再全開。"
        },
        {
          "text": "固定等五分鐘後直接關閉斷路器，全面恢復原本流量",
          "feedback": "等滿五分鐘只能代表時間過了，不代表下游真的修好了，沒先探測直接全開風險太高。"
        }
      ],
      "answer": 1,
      "explanation": "斷路器會先切到 half-open 狀態，只放少數探測請求過去試水溫。確認連續成功才恢復正常導流；只要失敗就立刻切回開啟狀態繼續冷卻。",
      "hint": "試探下游有沒有恢復時，放過去的流量本身也必須設好上限。",
      "minutes": 3
    },
    {
      "id": "sd-14-fanout",
      "chapter": "chapter-14",
      "lesson": "c14-the-end",
      "skill": "可靠性",
      "difficulty": 3,
      "type": "number",
      "prompt": "一個頁面必須等背後 10 個彼此獨立的服務全部呼叫成功才能顯示，假設每個服務的成功率都是 99%。這個頁面的整體成功率大約是多少百分比？答案請算到小數點後兩位。",
      "answer": 90.44,
      "tolerance": 0.02,
      "explanation": "10 個獨立服務必須同時成功，整體成功率是 0.99¹⁰ ≈ 0.904382，換算下來大約是 90.44%。這也是為什麼扇出（fan-out）越深，整體可用率掉得越快。",
      "hint": "每個獨立依賴都要成功才算過關，要把它們的成功率連乘起來。",
      "minutes": 3
    },
    {
      "id": "sd-14-degrade",
      "chapter": "chapter-14",
      "lesson": "c14-the-end",
      "skill": "故障隔離",
      "difficulty": 2,
      "type": "choice",
      "prompt": "頁面上的推薦商品卡片壞掉了，結果導致整個訂單頁都打不開。哪個驗收條件最適合用來修正這個設計問題？",
      "choices": [
        {
          "text": "規定所有後端 API 不管成功失敗都回傳 HTTP 200",
          "feedback": "硬回 200 只是把錯誤藏起來，並沒有解決推薦故障會拖垮頁面的問題，還會干擾監控。"
        },
        {
          "text": "把共用 HTTP client 的逾時時間調高，讓推薦服務多等十秒",
          "feedback": "多等十秒只會拖慢整個訂單頁的載入時間，依然沒有把非核心功能隔離開。"
        },
        {
          "text": "推薦服務逾時或失敗時改顯示預設備選內容，確保訂單核心操作照常完成",
          "feedback": "這樣才能把「非必要的加分功能」跟「核心交易路徑」徹底切開。"
        }
      ],
      "answer": 2,
      "explanation": "設計頁面時要先分清楚什麼是核心路徑、什麼是可選功能。替每個依賴訂好嚴格逾時與降級方案，才不會讓次要元件拖垮整頁的可用性。",
      "hint": "分清楚畫面上哪些資料沒拿到也沒關係，哪些操作是使用者非完成不可的。",
      "minutes": 3
    },
    {
      "id": "sd-15-revoke",
      "chapter": "chapter-15",
      "lesson": "c15-url-shortening",
      "skill": "快取一致性",
      "difficulty": 2,
      "type": "choice",
      "prompt": "產品規定短網址一旦停用，必須在 5 秒內讓所有跳轉失效，但目前快取的 TTL 是 60 秒。哪個改法能直接滿足這個條件？",
      "choices": [
        {
          "text": "把撤銷事件與最新版本主動推到各服務節點，讀取時比對並拒絕舊版本，同時監控傳播時間上限",
          "feedback": "主動推送失效加上版本號擋關，才能把停用生效的延遲穩穩壓在 5 秒內。"
        },
        {
          "text": "單純把快取 TTL 從 60 秒縮短成 10 秒",
          "feedback": "TTL 改成 10 秒，最壞情況還是會讓失效的短網址多活 10 秒，超過 5 秒限制。"
        },
        {
          "text": "只清掉寫入所在區域的快取，其他區域等它自然過期",
          "feedback": "別的區域還沒清到，使用者連過去還是會照舊值跳轉；5 秒上限必須涵蓋全部區域。"
        }
      ],
      "answer": 0,
      "explanation": "當業務對資料撤銷有嚴格的時限要求（例如 5 秒內生效），光調 TTL 通常不夠，必須搭配主動失效廣播、版本驗證，以及同步逾期節點的保護機制。",
      "hint": "站在使用者的角度，他們要的是 5 秒內連這個網址都跳不過去，而不只是資料庫狀態改了。",
      "minutes": 3
    },
    {
      "id": "sd-15-base62",
      "chapter": "chapter-15",
      "lesson": "c15-guidelines",
      "skill": "需求與驗收",
      "difficulty": 2,
      "type": "number",
      "prompt": "短網址固定使用 6 個字元，每個位置有 62 種字元可選，總共能產出幾種不同的短碼組合？",
      "answer": 56800235584,
      "tolerance": 0,
      "explanation": "組合總數為 62⁶ = 56,800,235,584 種。這是理論上的編碼空間上限；如果採用隨機發號，實務上還要另外考慮碰撞檢查與重試。",
      "hint": "6 個位置各有 62 種選法，直接相乘即可。",
      "minutes": 3
    },
    {
      "id": "sd-16-precision",
      "chapter": "chapter-16",
      "lesson": "c16-fraud-detection",
      "skill": "模型品質",
      "difficulty": 2,
      "type": "number",
      "prompt": "詐騙偵測系統一共標出了 10,000 筆可疑交易，事後人工複查發現裡面有 800 筆真的是詐騙。請問精確率（Precision）是多少百分比？",
      "answer": 8,
      "tolerance": 0.01,
      "explanation": "Precision = 真陽性 ÷ 模型標記為陽性的總數 = 800 ÷ 10,000 = 8%。",
      "hint": "Precision 的分母是系統「標記出來」的所有案件數。",
      "minutes": 3
    },
    {
      "id": "sd-16-auth",
      "chapter": "chapter-16",
      "lesson": "c16-auth-system",
      "skill": "權限與資料治理",
      "difficulty": 2,
      "type": "choice",
      "prompt": "使用者帶來的 JWT 簽章完全正確且還沒過期，但他一分鐘前剛被管理員移出某份機密文件的群組。這時他來讀取該文件，後端還應該檢查什麼？",
      "choices": [
        {
          "text": "只要 JWT 驗簽通過且沒過期，就直接回傳文件內容",
          "feedback": "JWT 只能證明「他是誰」，無法保證他這一秒還擁有存取這份文件的權限。"
        },
        {
          "text": "查詢該文件當下的最新授權關係，並套用權限撤銷策略",
          "feedback": "每次存取資源時，都得把驗明後的身分拿去跟最新的資源授權清單比對。"
        },
        {
          "text": "只看 JWT payload 裡登入當下寫進去的群組清單",
          "feedback": "使用者是被移出群組後才來讀的，JWT 裡寫死的舊群組資訊已經過時了。"
        }
      ],
      "answer": 1,
      "explanation": "權限判斷必須同時看「目前的使用者」、「目標資源」以及「當下的授權狀態」。把靜態的群組權限寫死在長效 JWT 裡，很容易在撤銷後出現安全空窗。",
      "hint": "驗證完身分只是第一關，接下來還得回答：他現在到底能不能看這份資料？",
      "minutes": 3
    },
    {
      "id": "sd-17-pit",
      "chapter": "chapter-17",
      "lesson": "c17-feature-store",
      "skill": "ML 資料工程",
      "difficulty": 3,
      "type": "choice",
      "prompt": "我們要訓練模型預測使用者在 10:00 當下會不會下單，結果訓練資料卻 join 到一筆 10:05 才抵達系統的使用者特徵。這樣做會造成什麼問題？",
      "choices": [
        {
          "text": "保留這個 join，只要特徵的事件時間仍早於 10:00 就沒問題",
          "feedback": "10:00 預測當下系統還沒收到這筆晚到的資料，硬加進去等於用到了當時根本看不到的資訊。"
        },
        {
          "text": "把訓練集跟測試集改成隨機切分，讓兩邊都包含晚到特徵",
          "feedback": "這樣只會讓離線訓練跟測試集雙雙失真、指標虛高，一上線推論效果馬上露餡。"
        },
        {
          "text": "會造成時間洩漏。訓練時應該只取在 10:00 預測當下已經可取得的特徵版本",
          "feedback": "線上服務在 10:00 做決策時不可能未卜先知，訓練資料必須嚴格還原當時的資訊邊界。"
        }
      ],
      "answer": 2,
      "explanation": "做 point-in-time join 時，必須同時卡住事件時間（event time）跟實際可用時間（availability time），才能精準還原模型在線上預測當下真正看得到的資料。",
      "hint": "把自己想像成 10:00 正在跑的線上推論服務，那一刻系統裡已經有這筆資料了嗎？",
      "minutes": 3
    },
    {
      "id": "sd-17-features",
      "chapter": "chapter-17",
      "lesson": "c17-feature-store",
      "skill": "ML 資料工程",
      "difficulty": 2,
      "type": "number",
      "prompt": "推論服務每秒收到 2,000 次請求，每次需要讀取 5 個特徵，本機特徵快取的命中率是 90%。請問每秒會發起幾次遠端 feature lookup？",
      "answer": 1000,
      "tolerance": 0.01,
      "explanation": "每秒總共要查 2,000 × 5 = 10,000 個特徵，其中 10% 未命中快取，所以遠端 lookup 次數是 10,000 × 10% = 1,000 次／秒。實務上可以把同一次推論的多個 miss 合併成批次讀取，進一步壓低實際 RPC 數量。",
      "hint": "先算出每秒總共要讀幾個特徵，再乘上 10% 的未命中比例。",
      "minutes": 3
    },
    {
      "id": "sd-18-memory",
      "chapter": "chapter-18",
      "lesson": "c18-training-memory",
      "skill": "分散式訓練",
      "difficulty": 2,
      "type": "number",
      "prompt": "一個 70B 參數的模型，每個參數的訓練狀態需要占 16 bytes。若以十進位 GB 計算，並理想均勻地分片到 32 張 GPU 上，每張 GPU 要承擔多少 GB 的訓練狀態？",
      "answer": 35,
      "tolerance": 0.01,
      "explanation": "70B × 16 bytes = 1,120 GB，平均分給 32 張卡就是 70 × 16 ÷ 32 = 35 GB。估算單卡顯存上限時，還要另外加上 activations 跟暫存 buffer 的空間。",
      "hint": "70B 代表 70 × 10⁹，直接把 70 乘上每參數的 bytes 數，剛好就是十進位的 GB 數。",
      "minutes": 3
    },
    {
      "id": "sd-18-restart",
      "chapter": "chapter-18",
      "lesson": "c18-training-recovery",
      "skill": "分散式訓練",
      "difficulty": 3,
      "type": "choice",
      "prompt": "分散式訓練從 checkpoint 恢復後，loss 曲線突然走歪了，檢查發現 checkpoint 裡只存了模型權重。如果要無縫延續 Adam 的訓練軌跡，還必須保存哪一組狀態？",
      "choices": [
        {
          "text": "Optimizer 狀態、scheduler、目前 step 數、隨機狀態與資料讀取位置",
          "feedback": "少了 optimizer 的動量或資料讀取位置，接續跑下去的梯度方向跟樣本順序都會跟著跑掉。"
        },
        {
          "text": "只存權重跟 step 數，Adam 和 sampler 重新初始化",
          "feedback": "把 Adam 的一階動量與二階矩清零，加上資料順序重排，訓練軌跡一定會劇烈震盪。"
        },
        {
          "text": "存好 optimizer 跟 scheduler，但重啟時讓資料集從頭第一筆重新讀",
          "feedback": "從頭讀會讓模型重複學同一批看過的資料，進度跟隨機狀態沒一起接上還是會歪掉。"
        }
      ],
      "answer": 0,
      "explanation": "想要從斷點平滑接續訓練，必須完整保存權重、optimizer、scheduler、隨機狀態與資料讀取位置，並且確保分散式分片存下來的是同一個一致的 step 版本。",
      "hint": "想一想，執行下一個訓練步驟時，除了模型權重本身之外還會用到哪些數值？",
      "minutes": 3
    },
    {
      "id": "sd-19-kv",
      "chapter": "chapter-19",
      "lesson": "c19-kv-cache",
      "skill": "LLM 推論",
      "difficulty": 2,
      "type": "number",
      "prompt": "一個語言模型共有 32 層、8 個 KV heads、head dimension 為 128，每個元素占 2 bytes。K 跟 V 都要存下來，請問每多 1 個 token 會占掉多少 KiB 的 KV cache？",
      "answer": 128,
      "tolerance": 0.01,
      "explanation": "總位元組數是 2（K 與 V）× 32（層數）× 8（KV heads）× 128（維度）× 2（bytes）= 131,072 bytes，除以 1,024 剛好等於 128 KiB。",
      "hint": "別漏掉 K 跟 V 要各算一份（乘以 2），最後記得除以 1,024 換算成 KiB。",
      "minutes": 3
    },
    {
      "id": "sd-19-scheduling",
      "chapter": "chapter-19",
      "lesson": "c19-llm-scheduler",
      "skill": "LLM 推論",
      "difficulty": 3,
      "type": "choice",
      "prompt": "線上短聊天的使用者覺得吐字間隔變得很卡，查一下發現是被幾個超長 prompt 的 prefill 階段拖慢了。哪個排程調整能直接緩解這種干擾？",
      "choices": [
        {
          "text": "維持所有新進來的 prompt 都一口氣做完完整 prefill",
          "feedback": "不切塊的話，長 prompt 一進來就會把 GPU 計算時間整段獨占。"
        },
        {
          "text": "限制每一輪排程的 prefill token 預算並把長 prompt 分塊，保留 decode 請求的服務機會",
          "feedback": "把長 prefill 拆成小塊分批算，已經在生成階段的短請求就不用乾等，吐字間隔會穩定很多。"
        },
        {
          "text": "把模型支援的最大 context 長度調高",
          "feedback": "拉長 context 上限只會引來更長的 prompt，讓 prefill 阻塞跟 KV cache 壓力變得更嚴重。"
        }
      ],
      "answer": 1,
      "explanation": "採用 chunked prefill 搭配每輪 token 預算上限，就能避免長輸入卡死正在吐字的 decode 請求；調整塊大小時要同時盯著首字延遲（TTFT）跟 token 間延遲的取捨。",
      "hint": "現在是哪一種計算步驟一口氣霸占了 GPU 太長時間？",
      "minutes": 3
    },
    {
      "id": "sd-20-access",
      "chapter": "chapter-20",
      "lesson": "c20-rag-security-eval",
      "skill": "權限與資料治理",
      "difficulty": 3,
      "type": "choice",
      "prompt": "RAG 系統檢索時誤撈了別家租戶的文件，雖然前端 UI 把參考來源連結藏起來了，但文件內文早就已經塞進模型裡。這個漏洞應該在哪一層修？",
      "choices": [
        {
          "text": "把模型的 temperature 調降到 0",
          "feedback": "調低 temperature 只是讓輸出較固定，無法防止模型把讀進來的跨租戶內容講出來。"
        },
        {
          "text": "等模型生成完答案後，再根據 ACL 把引用來源跟文件名稱遮罩掉",
          "feedback": "只要模型讀過未授權的文字，回答內容本身就已經洩密了，光遮掉檔名沒用。"
        },
        {
          "text": "在向量檢索與組裝 context 時就依當下權限嚴格過濾，同時把各租戶的快取隔離",
          "feedback": "必須在文字送進模型之前就把關擋掉，才不會讓機密混進生成的答案或跨租戶快取裡。"
        }
      ],
      "answer": 2,
      "explanation": "權限隔離必須一路貫穿文件、chunk、向量索引與快取鍵設計，並在把資料送入模型前一刻再次確認最新的存取權限。",
      "hint": "沿著資料流追蹤，看看跨租戶的資料是在哪一步第一次溜進不該進的地方。",
      "minutes": 3
    },
    {
      "id": "sd-20-recall",
      "chapter": "chapter-20",
      "lesson": "c20-rag-retrieval",
      "skill": "檢索與排序",
      "difficulty": 2,
      "type": "number",
      "prompt": "針對某個測試問題，知識庫裡總共有 4 份正確相關的文件，檢索系統取回的 top-10 結果裡命中了其中 3 份。請問 Recall@10 是多少百分比？",
      "answer": 75,
      "tolerance": 0.01,
      "explanation": "Recall@10 = 3 ÷ 4 = 75%。注意召回率的分母是知識庫裡全部相關的文件數（4 份），別錯用成取回的 10 份。",
      "hint": "Recall 衡量的核心問題是：應該撈出來的正確資料，到底撈回來了幾成？",
      "minutes": 3
    },
    {
      "id": "sd-21-success",
      "chapter": "chapter-21",
      "lesson": "c21-agent-budget",
      "skill": "Agent 工作流",
      "difficulty": 2,
      "type": "number",
      "prompt": "一個 Agent 任務要連續跑完 8 個步驟才算成功，假設每一步的獨立成功率都是 95% 且完全不重試，整個任務端到端的成功率大約是多少百分比？",
      "answer": 66.34,
      "tolerance": 0.02,
      "explanation": "把每一步的成功率連乘：0.95⁸ ≈ 0.66342，也就是大約 66.34%。這也是長流程 Agent 若缺乏單步重試與檢查點，整體可靠度會掉很快的原因。",
      "hint": "8 個步驟缺一不可，把每一步的成功率相乘起來。",
      "minutes": 3
    },
    {
      "id": "sd-21-tool",
      "chapter": "chapter-21",
      "lesson": "c21-agent-permissions",
      "skill": "Agent 工作流",
      "difficulty": 3,
      "type": "choice",
      "prompt": "Agent 模型決定要呼叫退款工具，結果在網路逾時後觸發了重試。這個退款工具的執行層該怎麼設計才安全？",
      "choices": [
        {
          "text": "由後端服務自己驗證退款權限與金額上限，每次意圖綁定同一個操作 ID，重試時先回查或冪等執行",
          "feedback": "真正會動到錢的檢查不能交給模型自律，必須由後端驗證權限並靠穩定操作 ID 防止重複退款。"
        },
        {
          "text": "只檢查模型輸出的 JSON schema，只要金額符合型別就執行退款",
          "feedback": "JSON 格式對了不代表合法，還是得由服務端核對使用者權限、訂單狀態跟額度限制。"
        },
        {
          "text": "每次逾時重試都重新產生一個新的退款 ID",
          "feedback": "每次重試都換新 ID，後端就會認不出是同一件事，最後直接退兩次錢。"
        }
      ],
      "answer": 0,
      "explanation": "凡是會產生實際副作用的 Agent 工具，執行服務都必須自己驗證授權、額度與操作 ID，並用狀態機把提案、核准、執行與結果串起來記錄。",
      "hint": "要把模型的文字提案真正變成金錢交易時，後端服務一定要把守哪些安全依據？",
      "minutes": 3
    },
    {
      "id": "sd-22-cost",
      "chapter": "chapter-22",
      "lesson": "c22-llm-economics",
      "skill": "LLMOps",
      "difficulty": 2,
      "type": "number",
      "prompt": "系統一天內所有模型呼叫（包含失敗跟重試的請求）總共花了 240 美元，最後成功交付了 600 個任務。平均每個成功任務的實際成本是多少美元？",
      "answer": 0.4,
      "tolerance": 0.001,
      "explanation": "240 ÷ 600 = 0.40 美元。算單位成本時，分子一定要把失敗跟重試燒掉的費用也算進去，才不會低估真實帳單。",
      "hint": "直接拿整天的總帳單金額，除以真正成功完成的任務數量。",
      "minutes": 3
    },
    {
      "id": "sd-22-release",
      "chapter": "chapter-22",
      "lesson": "c22-llm-evaluation",
      "skill": "LLMOps",
      "difficulty": 3,
      "type": "choice",
      "prompt": "新版模型在整體答題率上表現更好，但付費客戶最常問的財務類問題錯誤率反而上升。哪個發布門檻設計得最合理？",
      "choices": [
        {
          "text": "只看整體平均分數有沒有進步就放行",
          "feedback": "大量簡單題的分數上升會把關鍵高價值場景的退步掩蓋過去。"
        },
        {
          "text": "替核心業務切片單獨設門檻，拿同一批測試題做配對比較，並準備好快速回滾機制",
          "feedback": "分切片檢查才抓得出關鍵任務有沒有退步，讓上線標準真正貼合付費客戶的需求。"
        },
        {
          "text": "先全面推給所有客戶使用，再慢慢收集線上資料",
          "feedback": "既然離線評測已經抓到核心財務問題變差了，就應該在上線前先攔下來，別拿客戶當白老鼠。"
        }
      ],
      "answer": 1,
      "explanation": "模型的評估集必須包含真實任務與關鍵業務切片，把總分、關鍵切片退步、延遲與單位成本合起來當成發布門檻。",
      "hint": "看看這次變差的題目是不是剛好集中在某種高價值任務上？",
      "minutes": 3
    },
    {
      "id": "sd-23-rank",
      "chapter": "chapter-23",
      "lesson": "c23-search-ranking",
      "skill": "檢索與排序",
      "difficulty": 2,
      "type": "number",
      "prompt": "排序階段共有 500 個候選項目，每個項目算分要 0.2 ms，系統每次可同時平行處理 10 個，加上其他前後階段固定耗時 100 ms。若按整批波次來算，總延遲是多少 ms？",
      "answer": 110,
      "tolerance": 0.01,
      "explanation": "500 個項目分成 50 個波次（ceil(500 ÷ 10) = 50），排序共花 50 × 0.2 = 10 ms，加上其餘階段 100 ms，總延遲為 110 ms。",
      "hint": "先算出 500 個候選項目共需跑幾批波次。",
      "minutes": 3
    },
    {
      "id": "sd-23-freshness",
      "chapter": "chapter-23",
      "lesson": "c23-recommendation",
      "skill": "ML 資料工程",
      "difficulty": 3,
      "type": "choice",
      "prompt": "推薦系統必須在商品售完後立刻停止推薦，但底層的向量索引每小時才更新一次。哪個設計改動最直接有效？",
      "choices": [
        {
          "text": "向量召回之後，透過即時庫存服務過濾掉已售完商品，候選不夠時再補齊",
          "feedback": "讓更新慢的向量索引負責語意召回，變動快的庫存狀態交給即時服務在線上把關，分工最乾淨。"
        },
        {
          "text": "商品賣完時只清掉結果快取，向量索引維持每小時更新一次庫存",
          "feedback": "就算清掉快取，重新查詢還是會從每小時更新一次的向量索引裡撈到過期的庫存狀態。"
        },
        {
          "text": "把召回的 top-k 數量加倍，但一樣直接信任索引裡的可售狀態",
          "feedback": "撈再多候選出來，只要索引裡的庫存沒更新，一樣會把已售完商品推給使用者。"
        }
      ],
      "answer": 0,
      "explanation": "像庫存這種高頻變動又有嚴格限制的欄位，最適合放在線上召回後的過濾步驟即時檢查，並為過度過濾預留補取候選的策略，免得塞進定期更新的大索引裡跟不上變化。",
      "hint": "要在哪個時間點檢查商品還有沒有庫存，才不會受每小時更新一次的限制？",
      "minutes": 3
    },
    {
      "id": "sd-24-replicas",
      "chapter": "chapter-24",
      "lesson": "c24-capstone-requirements",
      "skill": "LLM 容量設計",
      "difficulty": 3,
      "type": "number",
      "prompt": "尖峰時段系統需要每秒產出 168,000 個 output tokens，每個模型 replica 在目標 SLO 下每秒可處理 6,000 個 tokens，但為了安全只用到 70% 容量上限。請問至少需要幾個 replica？",
      "answer": 40,
      "tolerance": 0,
      "explanation": "每個副本實際能承擔的安全產量是 6,000 × 0.7 = 4,200 tokens/s，因此至少需要 ceil(168,000 ÷ 4,200) = 40 個 replica。",
      "hint": "先把單個 replica 的可用產能打七折（扣掉 30% 餘裕），再去無條件進位算台數。",
      "minutes": 3
    },
    {
      "id": "sd-24-outage",
      "chapter": "chapter-24",
      "lesson": "c24-capstone-failures",
      "skill": "LLM 容量設計",
      "difficulty": 3,
      "type": "choice",
      "prompt": "LLM 推論叢集突然失去一個 AZ，導致剩下的 decode 容量不夠應付全部流量。當下應該採取哪個策略，才能保住承諾範圍內的請求順利跑完？",
      "choices": [
        {
          "text": "把所有進來的請求全部塞進佇列無限排隊",
          "feedback": "無限排隊會讓等待時間暴增，前端逾時後開始狂重試，最後把剩下的機器也壓垮。"
        },
        {
          "text": "只要請求一逾時，就同時平行重試三個不同的 provider",
          "feedback": "這等於把原本的流量瞬間放大三倍，在相關失敗時不但費用暴衝，還可能把備援一起打掛。"
        },
        {
          "text": "依據期限、租戶配額與 token 預算執行入場管制，超過的部分依預設策略路由到備援或降級拒絕",
          "feedback": "把有限算力優先留給趕得上期限、符合配額的請求，超載部分明確拒絕或降級，才能保住整體服務水準。"
        }
      ],
      "answer": 2,
      "explanation": "故障預案必須事前算好剩餘容量、設定好入場管制與限流規則，並評估替代模型的品質跟成本，平時演練時就要實際測過。",
      "hint": "當算力確定不夠大家分的時候，該怎麼把有限資源分配給真正能做完的請求？",
      "minutes": 3
    },
    {
      "id": "sd-review-number-1",
      "chapter": "chapter-02",
      "lesson": "ch02-system-requirements",
      "skill": "容量估算",
      "difficulty": 2,
      "type": "number",
      "prompt": "轉檔任務的整體期限是 300 秒，目前 p95 排隊要 45 秒、實際處理 210 秒、結果上傳 25 秒。還剩下幾秒可以留給其他步驟？",
      "answer": 20,
      "tolerance": 0.01,
      "explanation": "300 − 45 − 210 − 25 = 20 秒。設計期限預算時，排隊等待與最後交付的時間都要算進去。",
      "hint": "先把已知的三段耗時加起來。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-2",
      "chapter": "chapter-02",
      "lesson": "ch02-scalability",
      "skill": "容量估算",
      "difficulty": 2,
      "type": "number",
      "prompt": "程式中有 20% 的時間必須循序執行，其餘 80% 可以完美平行分給 4 台機器跑。根據 Amdahl 定律，整體的加速倍率是多少？",
      "answer": 2.5,
      "tolerance": 0.01,
      "explanation": "加速倍率 = 1 / (0.2 + 0.8 / 4) = 2.5 倍。無法平行的循序部分會限制整體的擴充上限。",
      "hint": "先算出加到 4 台機器後，原本的工作量還需要原本幾分之幾的時間。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-3",
      "chapter": "chapter-02",
      "lesson": "ch02-durability",
      "skill": "可靠性",
      "difficulty": 2,
      "type": "number",
      "prompt": "服務每秒接受 80 筆寫入，非同步副本的複寫延遲落後 4 秒。要是主區域連同還沒複寫出去的資料一起遺失，估計有多少筆已經回報成功的寫入會面臨遺失風險？",
      "answer": 320,
      "tolerance": 0.01,
      "explanation": "80 × 4 = 320 筆。這就是把寫入速率跟實際複寫落後時間串起來的風險估算。",
      "hint": "用每秒寫入筆數乘上還沒來得及複寫的時間窗口。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-4",
      "chapter": "chapter-02",
      "lesson": "ch02-references",
      "skill": "容量估算",
      "difficulty": 2,
      "type": "number",
      "prompt": "用 Little's law 檢視一份壓測報告：系統內平均處理中有 600 筆請求，完成率是每秒 200 筆，請問平均端到端耗時應該是多少秒？",
      "answer": 3,
      "tolerance": 0.01,
      "explanation": "W = L / λ = 600 / 200 = 3 秒。注意這三個數字必須取自同一段穩態觀測期間才準。",
      "hint": "把系統內平均停留的請求數，除以每秒完成率。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-5",
      "chapter": "chapter-03",
      "lesson": "ch03-references",
      "skill": "故障容量",
      "difficulty": 2,
      "type": "number",
      "prompt": "一個服務均勻部署在 4 個故障域，要求在任一個故障域整區停機後，剩下的機器還能撐住 3,000 req/s。原本每個故障域至少要有多少 req/s 的容量？",
      "answer": 1000,
      "tolerance": 0.01,
      "explanation": "少掉一個故障域後只剩 3 個可用，所以每域至少要有 3,000 ÷ 3 = 1,000 req/s 的容量。",
      "hint": "從故障後還活著的故障域數量反推回去。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-6",
      "chapter": "chapter-06",
      "lesson": "c06-thread-pool",
      "skill": "佇列與背壓",
      "difficulty": 2,
      "type": "number",
      "prompt": "一個執行緒池有 8 條 worker 執行緒，處理每件工作固定要 0.5 秒，忽略其他額外負擔。穩態下的最大處理率是每秒幾件？",
      "answer": 16,
      "tolerance": 0.01,
      "explanation": "每條執行緒每秒可做完 2 件，8 × 2 = 16 件／秒。就算把等待佇列拉長到無限大，也無法提高這個處理上限。",
      "hint": "先算單一條 worker 執行緒每秒能做完幾件。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-7",
      "chapter": "chapter-06",
      "lesson": "c06-big-compute",
      "skill": "效能與批次",
      "difficulty": 2,
      "type": "number",
      "prompt": "一個工作拆成 4 份平行執行的子任務，耗時分別是 10、12、15 與 80 秒，最後合併結果要花 5 秒。要等全部都做完才能交付結果，最早第幾秒可以交出成品？",
      "answer": 85,
      "tolerance": 0.01,
      "explanation": "平行階段的耗時卡在最慢的那個 80 秒，再加上最後 5 秒合併，一共 85 秒。",
      "hint": "全部合併之前，必須等最慢的那個子任務跑完。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-8",
      "chapter": "chapter-07",
      "lesson": "c07-time-series",
      "skill": "儲存與索引",
      "difficulty": 2,
      "type": "number",
      "prompt": "某個監控指標有 100 個 host、20 個 endpoint、5 種 status，而且每種組合都會出現。這樣最多會產生幾條時間序列？",
      "answer": 10000,
      "tolerance": 0.01,
      "explanation": "100 × 20 × 5 = 10,000 條。標籤維度越多或基數越高，儲存空間與查詢負擔就會這樣乘上去。",
      "hint": "把三個標籤各自的不同取值數量乘起來。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-9",
      "chapter": "chapter-07",
      "lesson": "c07-btree",
      "skill": "儲存與索引",
      "difficulty": 2,
      "type": "number",
      "prompt": "一棵理想滿載的 B+ tree，每個內部節點都有 100 個子節點，每個葉節點可以存 100 筆資料。從根節點走過兩條邊到達葉節點時，整棵樹共可存幾筆資料？",
      "answer": 1000000,
      "tolerance": 0.01,
      "explanation": "走兩條邊代表有根、內部、葉共三層，葉節點數量為 100² = 10,000 個，乘上每葉 100 筆就是 1,000,000 筆資料。",
      "hint": "先數清楚走過兩條邊後共有幾個葉節點，再乘以每個葉節點能存的筆數。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-10",
      "chapter": "chapter-07",
      "lesson": "c07-rocksdb",
      "skill": "儲存與索引",
      "difficulty": 2,
      "type": "number",
      "prompt": "應用程式每秒邏輯寫入 20 MB，實測底層系統的寫入放大倍率是 6，但儲存裝置的持續寫入極限只有 100 MB/s。為了維持穩態不積壓，至少還缺多少 MB/s 的寫入頻寬？",
      "answer": 20,
      "tolerance": 0.01,
      "explanation": "實際對磁碟的寫入量是 20 × 6 = 120 MB/s，已經超過硬體的 100 MB/s，短缺了 20 MB/s。長期跑下去會累積越來越重的 compaction 債務。",
      "hint": "先把邏輯寫入量乘上寫入放大倍率，換算成儲存裝置實際承受的寫入流量。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-11",
      "chapter": "chapter-08",
      "lesson": "c08-video-http",
      "skill": "資料分發",
      "difficulty": 2,
      "type": "number",
      "prompt": "有 10 萬人同時在線觀看平均碼率為 4 Mbit/s 的影片，忽略協定額外負擔，CDN 邊緣節點的總輸出頻寬是幾 Gbit/s？",
      "answer": 400,
      "tolerance": 0.01,
      "explanation": "100,000 × 4 ÷ 1,000 = 400 Gbit/s。若要進一步估原站出口頻寬，還得再乘上未命中快取的位元組比例。",
      "hint": "先算出總共有多少 Mbit/s，再除以 1,000 換算成 Gbit/s。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-12",
      "chapter": "chapter-08",
      "lesson": "c08-references",
      "skill": "資料分發",
      "difficulty": 2,
      "type": "number",
      "prompt": "事件串流每秒產生 50 個事件，重播日誌只保留最近 120 秒的資料。有個客戶端斷線 150 秒後才回來重連，至少有幾秒的事件已經超出保留範圍、補不回來了？",
      "answer": 30,
      "tolerance": 0.01,
      "explanation": "150 − 120 = 30 秒。一旦游標過期追不到歷史日誌，就得先拿一份完整快照，再從快照當下的版本接續串流。",
      "hint": "拿斷線總秒數跟日誌保留秒數比一下就知道了。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-13",
      "chapter": "chapter-11",
      "lesson": "ch11-real-world-partitioning",
      "skill": "分區與協調",
      "difficulty": 2,
      "type": "number",
      "prompt": "系統把資料切進 256 個固定邏輯桶，原本平均交給 8 台 worker 負責。現在擴充到 16 台 worker，平均每台要扛幾個桶？",
      "answer": 16,
      "tolerance": 0.01,
      "explanation": "256 ÷ 16 = 16 個桶。採用固定數量的邏輯桶，擴容時只需要搬移部分桶的所有權，不用重算所有 key 的雜湊規則。",
      "hint": "邏輯桶的總數不變，變動的只是來分攤的 worker 數量。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-14",
      "chapter": "chapter-11",
      "lesson": "ch11-consistent-hashing",
      "skill": "分區與協調",
      "difficulty": 2,
      "type": "number",
      "prompt": "在理想均勻且等權重的一致性雜湊環上，叢集從 4 台節點擴充到 5 台，新加入的那台節點預期會接手原本總資料量的百分之多少？",
      "answer": 20,
      "tolerance": 0.01,
      "explanation": "擴充成 5 台後，每台平均各占 1/5 = 20%，所以新節點大約接手 20% 的資料。實務上的均勻度還得看虛擬節點數量與 key 分佈是否偏斜。",
      "hint": "算一下新節點在擴充後的 5 台叢集裡占了多少份額。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-15",
      "chapter": "chapter-12",
      "lesson": "c12-system-overload",
      "skill": "佇列與背壓",
      "difficulty": 2,
      "type": "number",
      "prompt": "系統入口持續湧入 500 req/s 的流量，但後端處理能力只有 400 req/s。從空佇列開始撐了 120 秒後，佇列裡總共會積壓幾個請求？",
      "answer": 12000,
      "tolerance": 0.01,
      "explanation": "(500 − 400) × 120 = 12,000 個請求。在持續超載的情況下，單純把佇列開大隻會讓等待時間越來越長。",
      "hint": "算出每秒淨累積多少個請求，再乘上時間。留意題目給的單位與條件。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-16",
      "chapter": "chapter-13",
      "lesson": "c13-sync-async-clients",
      "skill": "容量估算",
      "difficulty": 2,
      "type": "number",
      "prompt": "非同步 client 每秒發出 1,000 個請求，每個請求平均等 2 秒才回覆，因此平均同時有 2,000 個請求處於處理中。如果每個在途請求的狀態要占 4 KiB 記憶體，總共會用掉幾 KiB？",
      "answer": 8000,
      "tolerance": 0.01,
      "explanation": "2,000 × 4 = 8,000 KiB。非同步 I/O 雖然省下了阻塞的執行緒，系統還是得為每個尚未完成的請求配置狀態記憶體。",
      "hint": "題目已經算出平均在途數量了，直接乘上每筆狀態的大小即可。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-17",
      "chapter": "chapter-13",
      "lesson": "c13-shuffle-sharding",
      "skill": "故障容量",
      "difficulty": 2,
      "type": "number",
      "prompt": "從 8 台機器中不重複選出 2 台作為某個租戶的專屬分片（shard），不計順序，共有多少種不同的配對組合？",
      "answer": 28,
      "tolerance": 0.01,
      "explanation": "C(8, 2) = 8 × 7 ÷ 2 = 28 種。就算不同租戶之間還是可能重疊到部分機器，同時被同一波故障波及的機率已經大幅下降。",
      "hint": "先算依序選兩台的排列數，再除以 2 把順序重複的配對消掉。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-18",
      "chapter": "chapter-18",
      "lesson": "c18-parallelism",
      "skill": "分散式訓練",
      "difficulty": 2,
      "type": "number",
      "prompt": "訓練叢集共有 64 張 GPU，設定 TP = 4、PP = 2，各平行群組互不重疊且沒有其他平行維度，請問 DP 是多少？",
      "answer": 8,
      "tolerance": 0.01,
      "explanation": "單份完整模型實例需要用到 TP × PP = 4 × 2 = 8 張 GPU，所以 DP = 64 ÷ 8 = 8。",
      "hint": "用總 GPU 數量除以跑一份模型所需的 GPU 數。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-19",
      "chapter": "chapter-19",
      "lesson": "c19-prefill-decode",
      "skill": "LLM 容量設計",
      "difficulty": 2,
      "type": "number",
      "prompt": "一次 LLM 生成任務的首字延遲 TTFT = 0.4 秒，吐出第一個 token 之後，每隔 0.025 秒再出下一個 token，整段回答總共輸出 101 個 tokens。請問端到端的總生成時間是多少秒？",
      "answer": 2.9,
      "tolerance": 0.01,
      "explanation": "0.4 + (101 − 1) × 0.025 = 2.9 秒。第一個 token 的時間已經算在 TTFT 裡了，後面只需要再等 100 次間隔。",
      "hint": "第一個 token 不需要再算一次間隔，所以間隔數量比總 token 數少 1。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-20",
      "chapter": "chapter-23",
      "lesson": "c23-multimodal",
      "skill": "容量估算",
      "difficulty": 2,
      "type": "number",
      "prompt": "一段 10 分鐘的影片以每秒 2 幀的速度取樣，每幀前處理需要 20 ms，目前只靠單一 worker 循序處理，先忽略影片解碼時間。全部處理完至少需要幾秒？",
      "answer": 24,
      "tolerance": 0.01,
      "explanation": "總共取出 10 × 60 × 2 = 1,200 幀，乘上每幀 0.020 秒等於 24 秒。實務上規劃影音管線時，還得另外加上解碼跟模型推論的時間。",
      "hint": "先把 10 分鐘換算成總共取樣幾幀，再注意毫秒跟秒的單位轉換。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-21",
      "chapter": "chapter-03",
      "lesson": "c03-multi-region",
      "skill": "故障容量",
      "difficulty": 2,
      "type": "number",
      "prompt": "資料庫主節點故障切換有四個步驟：偵測故障 20 秒、隔離舊主節點 10 秒、提升副本為主 25 秒、更新路由並重連 15 秒。若四步必須循序執行，RTO 是多少秒？",
      "answer": 70,
      "tolerance": 0.01,
      "explanation": "20 + 10 + 25 + 15 = 70 秒。只有確定能重疊平行執行的步驟，才能從這條關鍵路徑上扣除。",
      "hint": "把這串必須依序跑完的恢復步驟全部加起來。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-22",
      "chapter": "chapter-18",
      "lesson": "c18-nccl-topology",
      "skill": "分散式訓練",
      "difficulty": 2,
      "type": "number",
      "prompt": "有 8 個 rank 一起做 ring AllReduce，每個 rank 要同步的梯度大小 G 為 1 GB，有效網路頻寬 B 為 25 GB/s。用公式 2(p − 1)G / (pB) 來估算純頻寬傳輸耗時，答案是多少 ms？",
      "answer": 70,
      "tolerance": 0.01,
      "explanation": "代入公式：2 × 7 / 8 × 1 / 25 = 0.07 秒 = 70 ms。這裡採用十進位 GB，且先忽略每次通訊的啟動延遲。",
      "hint": "代入公式先算出幾秒，最後別忘了乘以 1,000 轉成毫秒。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-23",
      "chapter": "chapter-09",
      "lesson": "c09-consensus-quorum",
      "skill": "分區與協調",
      "difficulty": 2,
      "type": "number",
      "prompt": "一個採用多數派共識演算法的叢集共有 7 個投票節點，至少要有幾個彼此還能互相通訊的投票節點，才能順利達成多數決？",
      "answer": 4,
      "tolerance": 0.01,
      "explanation": "floor(7 / 2) + 1 = 4 個。如果網路切割後只剩 3 個節點，就湊不到過半數，無法形成投票多數。",
      "hint": "多數決的門檻必須嚴格大於總數的一半。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-24",
      "chapter": "chapter-09",
      "lesson": "c09-saga-outbox-cdc",
      "skill": "可靠訊息",
      "difficulty": 2,
      "type": "number",
      "prompt": "寫入交易同時寫進 outbox 表，每秒產生 120 個事件，但負責往外送的 CDC 元件每秒只能送出 80 個。如果持續 30 秒且原本沒有積壓，最後會積壓幾個事件？",
      "answer": 1200,
      "tolerance": 0.01,
      "explanation": "(120 − 80) × 30 = 1,200 個。後續還要保留大於每秒新流入量的處理能力，才能追平這段積壓。",
      "hint": "先算出每秒多累積下來幾個事件。",
      "minutes": 3
    },
    {
      "id": "sd-review-number-25",
      "chapter": "chapter-03",
      "lesson": "c03-multi-region",
      "skill": "故障容量",
      "difficulty": 2,
      "type": "number",
      "prompt": "跨區域複寫的平均延遲落後 2.5 秒，主區域的寫入速率是每秒 400 筆。這段時間估計有多少筆寫入還沒送到異地副本？",
      "answer": 1000,
      "tolerance": 0.01,
      "explanation": "400 × 2.5 = 1,000 筆。想縮小災難時可能遺失的資料窗口，就得壓低複寫落後時間，或是把關鍵寫入改成跨區同步提交。",
      "hint": "拿寫入速率乘上還沒送到副本的時間長度。",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-50",
      "chapter": "chapter-24",
      "lesson": "c24-capstone-architecture",
      "skill": "LLM 容量設計",
      "difficulty": 2,
      "type": "choice",
      "prompt": "當訓練與模型排程器的控制面（control plane）暫時故障時，已經在線上提供推論服務的資料平面（data plane）應該怎麼設計？",
      "choices": [
        {
          "text": "每個 token 生成時都同步呼叫一次排程器",
          "feedback": "把即時推論的每個步驟都綁死在控制面上，控制面一掛，整條推論服務就跟著癱瘓。"
        },
        {
          "text": "馬上卸載所有已經載入記憶體的模型",
          "feedback": "控制面只是暫時連不上，直接把現有模型刪掉等於主動讓線上服務斷線。"
        },
        {
          "text": "保留最後驗證過的配置繼續服務，同時替配置設好有效期限與安全邊界",
          "feedback": "控制面管部署與設定，資料平面能靠已驗證的本機配置獨立撐過短暫斷線，才是標準的故障隔離。"
        }
      ],
      "answer": 2,
      "explanation": "控制面負責設定下發與部署管理，資料平面則要能在約定時間內靠本機快取獨立服務，千萬別把每次線上推論都綁在配置中心的可用性上。",
      "hint": "想一下，一個正在跑的推論請求，當下真的需要即時讀取哪些狀態？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-51",
      "chapter": "chapter-07",
      "lesson": "c07-mvcc-isolation",
      "skill": "儲存與索引",
      "difficulty": 2,
      "type": "choice",
      "prompt": "兩位值班醫師在同一個資料庫快照下都看到「目前還有人值班」，於是各自把自己的班別列改成休假並提交，結果最後變成都沒人值班。哪個修正能直接守住「至少一人值班」的規則？",
      "choices": [
        {
          "text": "把讀取副本擴充到十台",
          "feedback": "多開讀取副本只會增加讀取處理量，並無法協調兩個寫入交易去檢查同一條跨列規則。"
        },
        {
          "text": "先鎖住共同的班表主資料列再檢查，或改用 Serializable 隔離等級並搭配衝突重試",
          "feedback": "這個規則跨越兩筆不同的資料列，必須有共同的鎖定點或序列化衝突偵測，才能擋住 write skew。"
        },
        {
          "text": "在交易裡各自鎖住自己要改的那一列",
          "feedback": "兩個人修改的是不同列，各自鎖自己的列根本不會互斥，最後值班人數還是會歸零。"
        }
      ],
      "answer": 1,
      "explanation": "因為不變量跨越了兩筆不同資料列，只鎖單列擋不住 write skew，必須靠共同的協調鎖或 Serializable 隔離等級來偵測衝突。",
      "hint": "兩個交易必須在哪一個共同的檢查點上競爭或互鎖？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-52",
      "chapter": "chapter-09",
      "lesson": "c09-consensus-quorum",
      "skill": "分區與協調",
      "difficulty": 2,
      "type": "choice",
      "prompt": "一個 5 節點的 Raft 投票叢集因為網路切割分成 3 台與 2 台兩邊，而且兩邊都還能收到 client 的寫入請求。哪一邊的節點可以合法承諾新的提交？",
      "choices": [
        {
          "text": "擁有合法 leader 且日誌符合規則的那 3 個節點（多數側）",
          "feedback": "只有取得多數票且滿足協定安全條件的那一側才能提交；少數側必須拒絕寫入，才不會長出兩份互相衝突的歷史。"
        },
        {
          "text": "兩邊各自先提交，等網路恢復後再靠時間戳合併",
          "feedback": "兩邊各自提交會造成腦裂，產生互相矛盾的已提交紀錄；Raft 規定必須靠過半數投票才能保住單一歷史。"
        },
        {
          "text": "只要 2 個節點那一側的 CPU 比較快就可以",
          "feedback": "能不能形成多數看的是投票節點數，硬體跑得再快也無法把 2 票變成 5 票裡的多數。"
        }
      ],
      "answer": 0,
      "explanation": "Raft 要求寫入必須取得多數節點同意才能提交，少數側就算收得到請求也只能停止承諾寫入，避免腦裂出現兩份已提交歷史。",
      "hint": "兩個互不相交的群體，有可能同時各自湊到 5 台裡的 3 票嗎？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-53",
      "chapter": "chapter-09",
      "lesson": "c09-vector-clocks",
      "skill": "分區與協調",
      "difficulty": 2,
      "type": "choice",
      "prompt": "兩個資料版本的向量時鐘分別是 (3, 1) 與 (2, 2)，應該怎麼判讀它們的先後關係？",
      "choices": [
        {
          "text": "第一個版本分量總和比較大，所以它一定比較新",
          "feedback": "其實兩個向量的總和都是 4，而且就算總和不同，把各節點計數加起來也會弄丟各自獨立更新的因果資訊。"
        },
        {
          "text": "第二個版本的第二欄較大，所以它一定能完全取代第一個",
          "feedback": "第二個版本的第一欄是 2，比第一個的 3 還小，代表它還沒看過節點 A 上的第 3 次更新，不能直接覆蓋。"
        },
        {
          "text": "兩者互不支配、屬於並行版本，需要交由資料型態定義的規則來合併",
          "feedback": "第一欄 3 > 2、第二欄 1 < 2，兩邊各有領先，沒有誰完全涵蓋誰，必須靠應用層邏輯或資料型態規則來合併。"
        }
      ],
      "answer": 2,
      "explanation": "比較向量時鐘要逐欄檢查大小。這兩個版本各有分量較大，互不支配，代表是並行產生的衝突版本，必須依資料型態定義的規則合併。",
      "hint": "把兩個向量的每一個分量分開逐項比大小看看。",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-54",
      "chapter": "chapter-09",
      "lesson": "c09-saga-outbox-cdc",
      "skill": "可靠訊息",
      "difficulty": 2,
      "type": "choice",
      "prompt": "訂單與 outbox 事件已經在同一個資料庫交易中提交成功，CDC 元件把訊息發出去之後，還沒來得及保存讀取游標就當機了。重啟恢復時，消費端必須準備好面對什麼狀況？",
      "choices": [
        {
          "text": "所有訂單都會自動獲得全域的 exactly-once 保證",
          "feedback": "CDC 沒存到游標，重啟後會從上一個已存的位置再重送一次，消費端還是會收到重複訊息。"
        },
        {
          "text": "同一個 event_id 可能會被重送，消費端要透過原子去重回傳既有結果",
          "feedback": "Outbox 確保了資料庫提交跟事件產生的一致性，但 CDC 重播還是可能重送同一筆，所以消費端得靠穩定的 event_id 去重。"
        },
        {
          "text": "那筆訂單的資料庫交易一定會跟著回滾",
          "feedback": "訂單跟 outbox 早就 commit 進資料庫了，後面 CDC 程序當機不會撤銷那筆交易。"
        }
      ],
      "answer": 1,
      "explanation": "Outbox 模式解決的是寫入與發事件之間的一致性，但 CDC 重啟重播仍會造成重複送達，因此消費端依然要依賴穩定的 event_id 做好去重。",
      "hint": "檢查當機前哪一步已經寫死，哪一步還沒來得及存檔？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-55",
      "chapter": "chapter-04",
      "lesson": "c04-schema-evolution",
      "skill": "可靠訊息",
      "difficulty": 2,
      "type": "choice",
      "prompt": "系統準備把欄位名稱從 full_name 改成 display_name，過渡期間新舊版服務會同時在線上跑，而且必須支援隨時回退。最安全的上線順序是什麼？",
      "choices": [
        {
          "text": "先加上可選的新欄位並讓讀取相容兩者，接著回填與雙寫，等舊版完全退場後再移除舊欄位",
          "feedback": "這就是 Expand-Migrate-Contract 流程，讓新舊讀寫端在過渡期都能互通，等確定不會回退或重播歷史資料後再刪舊欄位。"
        },
        {
          "text": "直接刪掉 full_name，要求所有前後端服務同時更新",
          "feedback": "滾動發布期間舊版程式還在讀 full_name，直接刪欄位會讓線上一片報錯，真要回退時也沒辦法救。"
        },
        {
          "text": "直接把舊欄位的傳輸編號拿來改成新語意",
          "feedback": "歷史資料還是照舊編號解碼，硬改欄位語意會讓新舊程式把同一筆資料讀成完全不同的意思。"
        }
      ],
      "answer": 0,
      "explanation": "透過 Expand-Migrate-Contract 三階段演進，先相容再雙寫遷移，最後才安全清理舊欄位，確保整個過渡期跟回退窗口都能無痛運作。",
      "hint": "想一想，在滾動更新與可能需要回退的這段時間裡，線上同時存在哪些版本？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-56",
      "chapter": "chapter-16",
      "lesson": "c16-rbac-abac",
      "skill": "安全與授權",
      "difficulty": 2,
      "type": "choice",
      "prompt": "兩個不同租戶的使用者角色都是 editor，結果系統的文件快取只拿 document_id 當成 cache key。最關鍵的修正是什麼？",
      "choices": [
        {
          "text": "把其中一方的角色名稱改為 super_editor",
          "feedback": "改角色名字並沒有把文件屬於哪個租戶，以及當下有沒有權限這件事納入判斷。"
        },
        {
          "text": "只在前端畫面上把那份文件的按鈕藏起來",
          "feedback": "只要繞過 UI 直接打 API 或剛好命中共用快取，一樣拿得到別家資料，授權一定要在後端把關。"
        },
        {
          "text": "在查詢與快取鍵都納入伺服器驗證過的租戶與授權版本，回傳前先檢查 ACL 或屬性",
          "feedback": "單靠 RBAC 的角色名稱切不出跨租戶邊界，必須用 ABAC 或 ACL 針對當下身分跟資源做檢查，快取也要維持隔離。"
        }
      ],
      "answer": 2,
      "explanation": "RBAC 角色本身不含資源歸屬邊界，後端每次存取前都必須依據伺服器確認的租戶與最新 ACL 或屬性做判斷，快取鍵也不能漏掉這些隔離維度。",
      "hint": "同一個「editor」角色，難道就能跨去讀別家公司的文件嗎？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-57",
      "chapter": "chapter-07",
      "lesson": "c07-mvcc-isolation",
      "skill": "儲存與索引",
      "difficulty": 2,
      "type": "choice",
      "prompt": "PostgreSQL 在 Serializable 隔離等級下執行交易時遇到 serialization_failure 錯誤，正確的重試單位應該是什麼？",
      "choices": [
        {
          "text": "忽略這個錯誤，直接對外回傳成功",
          "feedback": "資料庫已經把這筆交易中止回滾了，硬回成功會讓使用者以為變更生效，實際上根本沒存進去。"
        },
        {
          "text": "從頭重跑整個交易，包含重新讀取資料並重算決策",
          "feedback": "遇到衝突代表當初讀到的快照前提已經被別人改掉了，必須整筆交易重來、用最新狀態重新判斷。"
        },
        {
          "text": "只重送最後一句 UPDATE，沿用剛剛查出來的舊結果",
          "feedback": "既然發生序列化衝突，代表之前查到的資料已經過時，只重送 UPDATE 會把錯誤的舊決策寫進資料庫。"
        }
      ],
      "answer": 1,
      "explanation": "Serializable 衝突代表原交易快照上的邏輯假設已不成立，唯一正確的處理方式是從頭重跑整筆交易，根據新快照重新計算決策。",
      "hint": "既然是「可序列化」衝突，代表哪一次讀取所依賴的前提已經失效了？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-58",
      "chapter": "chapter-09",
      "lesson": "c09-vector-clocks",
      "skill": "分區與協調",
      "difficulty": 2,
      "type": "choice",
      "prompt": "已知兩個向量時鐘版本分別為 X = (2, 1) 與 Y = (2, 3)，哪一個因果關係的判斷正確？",
      "choices": [
        {
          "text": "X 是 Y 的因果前身，因為 Y 的每一項都不小於 X",
          "feedback": "Y 的每個分量都大於或等於 X，且至少有一項嚴格較大，代表 Y 完全包含了 X 並在其後更新。"
        },
        {
          "text": "兩者一定屬於並行衝突，因為兩個向量沒有完全相等",
          "feedback": "向量不相等也可能有先後因果；只要其中一方逐項都不小於另一方，就分得出前後繼承關係。"
        },
        {
          "text": "X 比較新，因為第一項兩者相等",
          "feedback": "第一項都是 2 只代表第一個節點期間沒有新寫入，但第二項 Y 已經前進到 3，所以是 Y 較晚。"
        }
      ],
      "answer": 0,
      "explanation": "只要 Y 的所有分量都大於等於 X 且至少有一項嚴格大於，就代表 Y 支配 X（X 發生在 Y 之前）。相等的分量不會影響其他維度往前推進因果。",
      "hint": "檢查一下，有沒有任何一個位置是 Y 比 X 小的？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-59",
      "chapter": "chapter-04",
      "lesson": "c04-schema-evolution",
      "skill": "可靠訊息",
      "difficulty": 2,
      "type": "choice",
      "prompt": "Protobuf 規格裡已經把欄位編號 7 刪掉了，下一版要新增一個完全不同的欄位，編號應該怎麼選？",
      "choices": [
        {
          "text": "直接重複使用編號 7，這樣編碼後的二進位訊息比較小",
          "feedback": "直接沿用舊編號會讓新舊版互通時，把歷史資料裡的欄位 7 誤認成新欄位，造成資料錯亂。"
        },
        {
          "text": "所有新欄位都統一用編號 7",
          "feedback": "同一份訊息裡不同欄位必須有各自唯一的編號，撞號了根本無法解碼。"
        },
        {
          "text": "把 7 標記為 reserved 保留起來，新欄位改用從沒用過的編號",
          "feedback": "Protobuf 在傳輸時只認編號不認欄位名稱，把刪掉的編號列為 reserved 才能防止未來誤用撞號。"
        }
      ],
      "answer": 2,
      "explanation": "二進位傳輸格式靠欄位編號識別資料，重用已刪除的編號會讓舊訊息被錯誤解碼，因此必須加上 reserved 保護，新欄位一律開新編號。",
      "hint": "歷史留下來的二進位序列化資料，當初是靠什麼來認得各個欄位的？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-60",
      "chapter": "chapter-16",
      "lesson": "c16-rbac-abac",
      "skill": "安全與授權",
      "difficulty": 2,
      "type": "choice",
      "prompt": "文件 ACL 權限撤銷已經提交成功，但答案快取裡還留著這份文件的舊結果。如果要讓接下來的讀取立刻反映最新權限，該怎麼設計？",
      "choices": [
        {
          "text": "只靠 prompt 要求模型不要提到敏感字眼",
          "feedback": "未授權資料都已經進到處理管線了，靠文字過濾根本無法落實存取權限控管。"
        },
        {
          "text": "回傳快取結果前先確認最新權限政策與版本，遭撤銷者直接拒絕並清理衍生副本",
          "feedback": "就算命中快取也不能跳過當下的授權檢查，搭配權限版本號還能協助精準失效與除錯。"
        },
        {
          "text": "什麼都不做，只等所有快取的 TTL 自然到期",
          "feedback": "在 TTL 到期之前，被撤銷權限的人還是能從快取讀到內容，沒辦法滿足「立即生效」的要求。"
        }
      ],
      "answer": 1,
      "explanation": "授權檢查一定要放在資料回傳前的最後防線，就算快取命中也不能略過目前的權限狀態；加上版本號更能快速清掉過期的衍生快取。",
      "hint": "快取結果拿出來交給使用者之前，是不是又跨過了一次授權邊界？",
      "minutes": 3
    },
    {
      "id": "sd-review-number-26",
      "chapter": "chapter-18",
      "lesson": "c18-nccl-topology",
      "skill": "分散式訓練",
      "difficulty": 2,
      "type": "number",
      "prompt": "訓練每一步的純計算時間是 100 ms、通訊時間是 70 ms，透過非同步重疊技術，每步有 50 ms 的通訊能跟計算同時進行。請問實際的單步總耗時是多少 ms？",
      "answer": 120,
      "tolerance": 0.01,
      "explanation": "100 + 70 − 50 = 120 ms。評估重疊成效時，要看的是真正暴露在關鍵路徑上、沒被計算蓋掉的那段通訊時間。",
      "hint": "重疊同時跑的那 50 ms 只要算一次就好，別重複加總。",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-1",
      "chapter": "chapter-01",
      "lesson": "ch01-who-will-benefit",
      "skill": "需求與驗收",
      "difficulty": 2,
      "type": "choice",
      "prompt": "把原本單機執行的上傳 API 擴充成多台 worker 共同處理後，哪些狀態必須搬出單機程序記憶體，新接手的 worker 才接得上未完成的工作？",
      "choices": [
        {
          "text": "任務 ID、已完成步驟、結果存放位置與目前工作持有世代",
          "feedback": "有了這些持久化資訊，新接手的 worker 才能知道做到哪裡，也能擋掉過期持有者的舊寫入。"
        },
        {
          "text": "只有 HTTP access log",
          "feedback": "Access log 只記了當初收過什麼請求，看不出任務內部執行到哪一步或結果放哪裡。"
        },
        {
          "text": "只保存機器 CPU 使用率",
          "feedback": "CPU 使用率只是硬體監控指標，完全無法用來重建任何業務進度。"
        }
      ],
      "answer": 0,
      "explanation": "新接手的 worker 必須能查到任務做到哪一步、結果存在哪裡，並靠持有世代擋掉過期的舊 worker；單靠 access log 或 CPU 監控都無法恢復業務狀態。",
      "hint": "如果換一台全新的 worker 接手，它需要哪些資訊才能知道前面做到哪裡？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-2",
      "chapter": "chapter-01",
      "lesson": "ch01-references",
      "skill": "需求與驗收",
      "difficulty": 2,
      "type": "choice",
      "prompt": "你讀到一篇文章寫說「改成非同步架構可以提高處理量」，現在想套用到轉檔服務上。哪個實驗設計最能驗證這個說法到底有沒有效？",
      "choices": [
        {
          "text": "只比較改版前後的程式碼行數",
          "feedback": "程式碼行數跟實際效能與處理量無關，沒辦法驗證架構改造的成效。"
        },
        {
          "text": "只量測 HTTP 202 回覆速度變快多少",
          "feedback": "HTTP 202 只量到「收單」那一步變快，後面的轉檔任務說不定全部卡在佇列裡沒動。"
        },
        {
          "text": "固定輸入工作量與流量，完整量測實際完成率、排隊時間、在途資源與錯誤率",
          "feedback": "把整個端到端交付過程都量進來，才看得出效能瓶頸是真的解決了，還是只是從 API 移到佇列跟 worker。"
        }
      ],
      "answer": 2,
      "explanation": "驗證非同步架構不能只看 API 收單回 202 有多快，必須在相同流量下追蹤端到端的完成率、排隊延遲與資源消耗，才能看清瓶頸是不是真的改善了。",
      "hint": "從使用者最後真正拿到轉檔結果的整條路徑來設計量測指標。",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-3",
      "chapter": "chapter-02",
      "lesson": "ch02-functional-requirements",
      "skill": "需求與驗收",
      "difficulty": 2,
      "type": "choice",
      "prompt": "任務「回報完成」跟使用者「送出取消」這兩個請求剛好同時發生，要怎麼設計才能確保兩個處理器最後看到一致的結果？",
      "choices": [
        {
          "text": "規定最後到達的 HTTP 請求一律直接覆寫資料庫",
          "feedback": "無條件覆寫會讓狀態在完成跟取消之間反覆覆蓋，外部看到的事實會互相打架。"
        },
        {
          "text": "用版本號對狀態機做條件式更新，只允許符合規則的狀態轉移成功提交",
          "feedback": "明確定義好 running → completed 或 running → cancelled，讓 CAS 成功的那一方決定最終狀態，失敗者就回傳該終態。"
        },
        {
          "text": "兩邊都對外回傳 success，交給前端畫面自己決定怎麼顯示",
          "feedback": "後端資料已經不一致了，把問題丟給前端只會讓不同頁面看到不同結果。"
        }
      ],
      "answer": 1,
      "explanation": "把狀態轉移定義成嚴謹的狀態機（running → completed 或 running → cancelled），並透過版本條件式更新（CAS）搶下唯一的終態；沒搶贏的一方就讀取並回傳最新結果。",
      "hint": "把兩個並行請求的競爭，收斂成一次受條件保護的原子狀態轉移。",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-4",
      "chapter": "chapter-02",
      "lesson": "ch02-fault-tolerance-resilience-reliability",
      "skill": "可靠性",
      "difficulty": 2,
      "type": "choice",
      "prompt": "原本持有租約的 worker 因為停頓過久導致租約過期，新 worker 已經接手執行；偏偏舊 worker 稍後恢復運作又想寫入。該怎麼擋住舊 worker 覆寫新結果？",
      "choices": [
        {
          "text": "儲存端每次寫入都比對單調遞增的 fencing token，只接受最新世代",
          "feedback": "新 worker 接手時會拿到更大的世代編號，儲存端只要拒絕舊 token，就能在最後關頭擋掉過期寫入。"
        },
        {
          "text": "讓舊 worker 在寫入前先檢查一下本機時間就夠了",
          "feedback": "單靠舊 worker 自律太危險了，檢查完本機時間後還是可能發生長暫停或網路延遲，封包晚到一樣會蓋壞資料。"
        },
        {
          "text": "所有 worker 共用同一個固定的驗證 token",
          "feedback": "大家拿同一把鑰匙，儲存端根本分不出誰是上一任過期持有者、誰是現任合法持有者。"
        }
      ],
      "answer": 0,
      "explanation": "必須由新 worker 取得更高的 fencing token 世代，並由最後真正寫入資料的儲存端來檢查比對；只靠舊 worker 自己看本機時鐘，遇到長暫停或網路延遲還是會出漏洞。",
      "hint": "誰才有能力在資料寫下去的最後一刻，把過期的持有者攔下來？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-5",
      "chapter": "chapter-02",
      "lesson": "ch02-consistency",
      "skill": "可靠性",
      "difficulty": 2,
      "type": "choice",
      "prompt": "使用者剛改完顯示名稱，重新整理卻又讀到讀取副本裡的舊名稱。如果要保證 read-your-writes（讀到自己剛寫入的資料），哪種做法直接可行？",
      "choices": [
        {
          "text": "只要把讀取副本的 CPU 加倍，就一定看得到新值",
          "feedback": "副本複寫延遲通常卡在網路傳輸與日誌套用順序，單純加 CPU 無法消除非同步複寫的時間差。"
        },
        {
          "text": "讓客戶端不停隨機重試讀取，直到讀到新名字為止",
          "feedback": "這等於在碰運氣，不但浪費大量請求，在負載高時一樣很容易讀到舊資料。"
        },
        {
          "text": "寫入成功時記下已提交的版本號，之後讀取時確認副本追到該版本，否則直接導回主節點",
          "feedback": "把剛寫入的版本號當成讀取的最低門檻，副本沒追上就等一下或改查主節點，就能保證不會看到舊資料倒退。"
        }
      ],
      "answer": 2,
      "explanation": "把使用者剛提交的寫入版本號帶在請求或 session 上，當作讀取時必須滿足的最低版本線；只要副本進度落後於這個版本，就短暫等待或直接路由到主節點讀取。",
      "hint": "試著把這次讀取「至少要新到哪一個版本」明確傳遞下去。",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-6",
      "chapter": "chapter-02",
      "lesson": "ch02-maintainability-security-cost",
      "skill": "需求與驗收",
      "difficulty": 2,
      "type": "choice",
      "prompt": "某個大客戶的報表任務把所有共用的 worker 都吃光了，連帶害其他租戶的正常查詢變慢。哪個方案能同時處理好資源隔離與成本歸屬？",
      "choices": [
        {
          "text": "只拿全系統的平均 CPU 使用率來平攤帳單",
          "feedback": "平均攤帳單既沒限制大客戶占滿機器，也沒把各自造成的資源浪費分算清楚。"
        },
        {
          "text": "針對各租戶設定同時處理數與資源預算上限，並分開量測每個成功工作的實際成本",
          "feedback": "設好租戶配額能把單一吵鬧鄰居關在預算內，同時把重試和失敗耗費算進各租戶的單位成功成本，帳目才清楚。"
        },
        {
          "text": "把所有租戶的工作全塞進一個更大的無界佇列",
          "feedback": "無界佇列只會讓大租戶的任務越排越長，把其他租戶的請求通通卡在後面逾時。"
        }
      ],
      "answer": 1,
      "explanation": "要解決資源搶占問題，必須依租戶邊界設定同時執行數與資源配額，並且把失敗跟重試燒掉的算力計入該租戶每筆成功工作的成本裡。",
      "hint": "現在大家是在哪一個身分邊界上搶資源？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-7",
      "chapter": "chapter-02",
      "lesson": "ch02-summary-system-requirements",
      "skill": "需求與驗收",
      "difficulty": 2,
      "type": "choice",
      "prompt": "拿到的需求規格只寫了「系統要快速、可靠、便宜」這幾個字。在開始比較各種架構方案之前，最該先補齊哪一項資訊？",
      "choices": [
        {
          "text": "具體的目標流量、延遲分位數、成功定義、故障容忍範圍與每月預算上限",
          "feedback": "有了這些可量化的指標，特別是正常期與故障期各自要守住的服務水準，才能客觀比出不同架構誰達標。"
        },
        {
          "text": "先拍板要用哪五種特定的雲端託管服務",
          "feedback": "連流量規模跟延遲要求都不知道就急著選工具，很容易過度設計或買錯規格。"
        },
        {
          "text": "把那三個形容詞各自擴寫成一百字的願景說明",
          "feedback": "字寫得再漂亮還是無法驗收，工程架構需要的是邊界條件跟明確數字。"
        }
      ],
      "answer": 0,
      "explanation": "形容詞沒辦法拿來設計系統，動工前一定要把需求轉成具體的量化指標：流量多少、延遲上限、什麼叫成功、允許哪種故障以及預算天花板在哪。",
      "hint": "哪些具體數字能讓兩個架構方案直接分出「達標」或「不達標」？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-8",
      "chapter": "chapter-04",
      "lesson": "c04-sync-async",
      "skill": "可靠訊息",
      "difficulty": 2,
      "type": "choice",
      "prompt": "非同步 API 已經先回傳 202 與 job_id，但後端 worker 在執行過程中失敗了。客戶端要怎麼拿到明確且能接續處理的結果？",
      "choices": [
        {
          "text": "既然收過 202 就代表處理完成，後端不必再更新狀態",
          "feedback": "202 只代表任務收進去了，任務最後成功還是失敗、失敗原因為何，客戶端根本無從得知。"
        },
        {
          "text": "呆呆守著原本那條已經關閉的 HTTP 連線等結果自己出現",
          "feedback": "HTTP 回傳 202 後那次請求週期就結束了，連線不可能憑空自己再吐結果回來。"
        },
        {
          "text": "提供用 job_id 查詢持久狀態的端點，清楚回傳錯誤原因與是否可重試",
          "feedback": "非同步契約一定要有可查詢的最終狀態；就算有回呼通知，也得保留查詢端點來補救漏送。"
        }
      ],
      "answer": 2,
      "explanation": "設計非同步 API 時，拿到 202 與 job_id 只是起點，必須提供持久化且可查詢的任務狀態端點（就算搭配 webhook 回呼，也少不了查詢介面當保底），才能在失敗時告訴客戶端原因與下一步。",
      "hint": "回完 202 之後，客戶端手上唯一握著哪個追蹤線索？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-9",
      "chapter": "chapter-04",
      "lesson": "c04-messaging-patterns",
      "skill": "可靠訊息",
      "difficulty": 2,
      "type": "choice",
      "prompt": "同一筆事件進來後，需要分別觸發寄信、更新搜尋索引、計費這三種功能各做一次，而且每種功能背後都有 3 台 worker。訊息佇列應該怎麼配置？",
      "choices": [
        {
          "text": "讓 broker 隨機挑其中一個功能來處理就好",
          "feedback": "這樣每次事件都只會做三件事裡的其中一件，另外兩個功能完全漏掉。"
        },
        {
          "text": "三種功能各自建立獨立的訂閱或 consumer group，同一個 group 內的 3 台 worker 再分工搶工作",
          "feedback": "功能之間走發布／訂閱確保每個人都收到一份；同一功能內部則走工作佇列，讓 3 台機器分攤不重複做。"
        },
        {
          "text": "把全部 9 台 worker 全部放進同一個 consumer group 搶同一份訊息",
          "feedback": "同一份訊息只會被 9 台裡面的某 1 台拿走，其他兩種功能永遠收不到這筆事件。"
        }
      ],
      "answer": 1,
      "explanation": "這裡混用了兩種模式：不同業務功能之間需要扇出複製（pub/sub，每種功能各拿一份），而同一種功能的 3 台 worker 之間則是競爭消費（同一個 consumer group 內分攤工作）。",
      "hint": "先分清楚：是「每種功能」都要拿一份，還是「每台機器」都要拿一份？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-10",
      "chapter": "chapter-04",
      "lesson": "c04-network-protocols",
      "skill": "可靠訊息",
      "difficulty": 2,
      "type": "choice",
      "prompt": "TCP 層已經確認封包位元組都送達伺服器了，但緊接著這筆付款 RPC 還是等到了逾時。最合理的後續處理是什麼？",
      "choices": [
        {
          "text": "拿原本的操作 ID 去查詢交易狀態，或執行冪等重試來確認結果",
          "feedback": "底層 TCP ACK 只保證封包到對面網卡，完全看不出應用層交易有沒有 commit，只能靠穩定的操作 ID 去查或安全重試。"
        },
        {
          "text": "直接當成付款失敗，馬上換一個新 ID 再重新扣一次款",
          "feedback": "萬一剛剛那筆其實已經在後端扣成功、只是回傳封包掉了，換新 ID 再送一次就直接雙重扣款了。"
        },
        {
          "text": "既然封包都送到了，就直接認定交易已成功並安排出貨",
          "feedback": "伺服器收到封包後可能在驗證或寫資料庫時當機了，沒拿到應用層的確認前絕不能當作交易成功。"
        }
      ],
      "answer": 0,
      "explanation": "傳輸層（TCP）的送達確認只代表封包有送到對方的作業系統緩衝區，後端業務交易到底有沒有寫進資料庫還是未知數。遇到 RPC 逾時，必須拿原本的操作 ID 向後端查詢或做冪等重試。",
      "hint": "TCP 層的確認跟業務交易是否完成，兩者講的是同一件事嗎？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-11",
      "chapter": "chapter-04",
      "lesson": "c04-encoding",
      "skill": "可靠訊息",
      "difficulty": 2,
      "type": "choice",
      "prompt": "舊版 reader 會自動忽略不認識的新欄位，現在新版 writer 要在事件裡多加一個可選的 currency 欄位。正式上線前最該測好哪一組相容性？",
      "choices": [
        {
          "text": "只測試新版 reader 能不能讀懂新版事件",
          "feedback": "滾動發布過程中會同時存在新舊版本，只測「新讀新」完全抓不到版本交錯時的相容問題。"
        },
        {
          "text": "只測試事件的 JSON 語法能不能被正常 parse",
          "feedback": "語法合法不代表業務欄位處理正確，還得確認讀不到欄位時的預設邏輯對不對。"
        },
        {
          "text": "同時測試「新版 reader 讀舊事件」與「舊版 reader 讀新事件」，並驗證歷史重播與預設值行為",
          "feedback": "雙向相容測試才能涵蓋滾動發布跟重播歷史資料的場景，同時確保缺欄位時的預設值符合業務語意。"
        }
      ],
      "answer": 2,
      "explanation": "線上滾動更新與歷史事件重播一定會遇上新舊版本混跑的過渡期，因此上線前必須把向前相容（舊讀新）與向後相容（新讀舊）兩個方向連同預設值邏輯一起測完。",
      "hint": "想像一下滾動部署到一半、舊版服務還沒全部下線的那段時間會發生什麼事。",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-12",
      "chapter": "chapter-05",
      "lesson": "c05-deduplication-cache",
      "skill": "可靠訊息",
      "difficulty": 2,
      "type": "choice",
      "prompt": "同一個冪等鍵再次送過來重試，但這次 payload 裡的扣款金額卻從 100 改成 1,000，伺服器應該怎麼回應？",
      "choices": [
        {
          "text": "把兩筆金額加起來扣 1,100",
          "feedback": "這樣不但違反冪等性，還憑空製造出一筆誰都沒要求過的金額。"
        },
        {
          "text": "明確拒絕同鍵不同內容的請求，並回傳衝突錯誤",
          "feedback": "同一個冪等鍵只能代表同一個業務意圖；只有 payload 一模一樣才回傳既有結果，內容變了就該直接攔下報錯。"
        },
        {
          "text": "直接扣 1,000 元，順便蓋掉之前的交易結果",
          "feedback": "默默覆寫會掩蓋客戶端重複使用鍵值的嚴重 Bug，讓系統的扣款紀錄完全錯亂。"
        }
      ],
      "answer": 1,
      "explanation": "冪等鍵綁定的是單一固定的業務意圖。後端在比對冪等鍵時，應該一併檢查請求的 payload 內容：完全相同才直接回傳快取結果；鍵同但內容不同，則必須當成衝突拒絕。",
      "hint": "同一個識別鍵現在還代表原本那個一模一樣的業務動作嗎？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-13",
      "chapter": "chapter-06",
      "lesson": "c06-full-empty",
      "skill": "佇列與背壓",
      "difficulty": 2,
      "type": "choice",
      "prompt": "系統佇列已經滿載，新進來的請求肯定沒辦法在期限內處理完，入口層應該怎麼回應才算合理？",
      "choices": [
        {
          "text": "在接受進佇列之前就直接回覆可重試的拒絕並附上等待建議，保護已經收下的工作",
          "feedback": "一旦把工作收進來就等於承諾要處理；既然確定來不及了，在門口直接拒絕並引導客戶端退避重試，才能保住系統裡現有請求的成功率。"
        },
        {
          "text": "先對外回傳成功，背後再把請求默默丟掉",
          "feedback": "對客戶端撒謊回傳成功卻沒處理，會直接造成無聲的資料遺失，是最糟糕的處理方式。"
        },
        {
          "text": "把佇列改成無界，繼續無限配置記憶體塞進去",
          "feedback": "無界佇列最終只會讓全部請求一起排到逾時，甚至把整個服務的記憶體吃光。"
        }
      ],
      "answer": 0,
      "explanation": "答應收下請求就是對使用者的承諾。當系統已經確認沒辦法在期限內消化新流量時，入口就應該在承諾之前果斷拒絕，並回傳重試建議，把資源留給已經在跑的工作。",
      "hint": "容量檢查應該放在「承諾成功之前」還是「承諾成功之後」？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-14",
      "chapter": "chapter-06",
      "lesson": "c06-start-simple",
      "skill": "佇列與背壓",
      "difficulty": 2,
      "type": "choice",
      "prompt": "有兩個 worker 同時去 jobs 資料表撈 pending 狀態的工作，怎麼做才能避免兩邊都以為自己搶到同一筆任務？",
      "choices": [
        {
          "text": "先 SELECT 查出工作，過十秒後再無條件 UPDATE 成 running",
          "feedback": "SELECT 跟 UPDATE 分開執行中間有一大段空窗期，兩台機器都會同時查到同一筆 pending 然後雙雙覆寫成 running。"
        },
        {
          "text": "只要每台 worker 的主機名稱設定成不一樣就夠了",
          "feedback": "名稱不同還是會搶到同一列資料，沒有原子性的領取操作一樣會重複執行。"
        },
        {
          "text": "在同一個資料庫交易內原子鎖定並領取任務，同時寫入租約期限與世代版本",
          "feedback": "把查詢跟搶占包進原子鎖定（例如資料庫支援的跳過已鎖列寫法）才能防止重複領取，租約跟世代則用來支援當機後的接手。"
        }
      ],
      "answer": 2,
      "explanation": "讀取任務跟標記所有權必須合為一個原子操作（例如搭配資料庫支援的鎖定跳過已鎖列方式），並加上租約時間與世代版本，才能同時解決搶重複與 worker 當機接手的問題。",
      "hint": "分開做「讀取」跟「取得所有權」之間，藏了一段競爭空窗期。",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-15",
      "chapter": "chapter-06",
      "lesson": "c06-blocking-producer-consumer",
      "skill": "佇列與背壓",
      "difficulty": 2,
      "type": "choice",
      "prompt": "在多執行緒程式中，condition variable 把等待中的 consumer 喚醒後，為什麼標準寫法會用 while 迴圈重新檢查佇列是否仍有資料？",
      "choices": [
        {
          "text": "用 while 只是為了順便降低 CPU 頻率",
          "feedback": "while 檢查是為了保證並行邏輯正確，跟調整硬體 CPU 頻率毫無關係。"
        },
        {
          "text": "因為可能發生假喚醒，或是醒來搶到鎖之前工作已經被別的 consumer 拿走了",
          "feedback": "被喚醒只代表可以重新去搶鎖、看狀態，真正能不能取資料，還是得看搶到鎖當下佇列裡到底有沒有東西。"
        },
        {
          "text": "只要收到喚醒通知，系統就保證佇列一定永久保持非空",
          "feedback": "系統不會幫你保留那筆資料直到你醒來拿取，其他搶先一步拿到鎖的執行緒隨時可能把它取走。"
        }
      ],
      "answer": 1,
      "explanation": "收到喚醒通知並不保證條件依然成立：除了系統可能出現假喚醒，從喚醒到重新取得鎖之間，資料也可能早被其他 consumer 搶先抽走，所以一定要用 while 重新確認。",
      "hint": "從「送出喚醒通知」到「真正搶到鎖去看共享狀態」這中間，可能會發生什麼事？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-16",
      "chapter": "chapter-07",
      "lesson": "c07-learning-goals",
      "skill": "儲存與索引",
      "difficulty": 2,
      "type": "choice",
      "prompt": "應用程式呼叫 write() 回傳成功後，下一秒機器就斷電了。如果想確認這筆資料提交後真的救得回來，最關鍵要追問的問題是什麼？",
      "choices": [
        {
          "text": "對應的提交紀錄是否已經真正通過持久化邊界",
          "feedback": "寫進作業系統的 page cache 就回傳成功，跟真正刷寫到非揮發性磁碟是兩回事；資料保不保得住全看 WAL 或資料檔有沒有完成持久化。"
        },
        {
          "text": "原本程式裡的記憶體 buffer 有沒有把成功字樣印出來",
          "feedback": "記憶體裡印得出成功字樣只表示執行流程跑過了，機器一斷電，還沒進磁碟的資料一樣憑空消失。"
        },
        {
          "text": "重啟後第二次讀取同一筆資料是不是有變快",
          "feedback": "第二次讀取變快通常只是因為剛讀進快取，跟斷電前那筆寫入到底有沒有安全存進磁碟沒有關係。"
        }
      ],
      "answer": 0,
      "explanation": "系統呼叫 write() 成功通常只代表資料交給了作業系統的 page cache，還沒真正寫入磁碟。要能從斷電中恢復，關鍵在於確認提交紀錄確實通過了 WAL 或資料檔所需的持久化邊界。",
      "hint": "把電源拔掉之後，電腦裡哪一層儲存空間的資料還會留著？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-17",
      "chapter": "chapter-07",
      "lesson": "c07-simple-kv",
      "skill": "儲存與索引",
      "difficulty": 2,
      "type": "choice",
      "prompt": "一個 append-only 的 KV 儲存日誌裡，依序寫入了 a=1、b=2、a=3、delete b。當系統重啟並從頭重播這份日誌後，記憶體裡應該還原出什麼狀態？",
      "choices": [
        {
          "text": "a=1 與 b=2",
          "feedback": "這樣忽略了後面對 a 的覆寫跟對 b 的刪除，會把已經過期的歷史狀態當成最新值。"
        },
        {
          "text": "a=3 與 b=2",
          "feedback": "雖然正確覆寫了 a=3，但漏掉最後一筆 delete b 的標記，會讓已刪除的資料死灰復燃。"
        },
        {
          "text": "只剩下 a=3",
          "feedback": "照順序套用覆寫與刪除後，a 會更新成 3，b 則會被移除，記憶體索引只保留每個 key 最後的有效紀錄。"
        }
      ],
      "answer": 2,
      "explanation": "重播 append-only 日誌時，必須嚴格依照寫入順序覆寫與套用刪除標記，最後記憶體索引裡就只會留下每個 key 最新且仍有效的紀錄。",
      "hint": "對同一個 key 來說，排在後面的操作會怎麼改寫前面的狀態？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-18",
      "chapter": "chapter-07",
      "lesson": "c07-embedded",
      "skill": "儲存與索引",
      "difficulty": 2,
      "type": "choice",
      "prompt": "團隊把 SQLite 直接嵌入每個無狀態容器裡，結果容器只要被替換，資料就跟著全不見。如果還是想維持這個部署選擇，至少要補上哪一項設計？",
      "choices": [
        {
          "text": "單純把資料庫檔名從 app.db 改成 shared.db",
          "feedback": "只改檔名不會改變檔案存放在容器本機暫存層的事實，容器一重建檔案一樣不見。"
        },
        {
          "text": "明確掛載獨立的持久儲存卷、定義好寫入擁有者，並補齊備份與恢復流程",
          "feedback": "嵌入式資料庫的持久性綁在實體檔案生命週期上，掛好獨立持久卷並釐清單一擁有者或複寫策略，才能扛住容器替換。"
        },
        {
          "text": "把無狀態容器的副本數調高，資料就會自動同步合併",
          "feedback": "各自掛在容器裡的 SQLite 是完全獨立的檔案，多開副本只會讓每個容器各自擁有一份互不相同的零散資料。"
        }
      ],
      "answer": 1,
      "explanation": "嵌入式資料庫的持久性完全依賴底層檔案的生命週期。如果要在容器環境使用，必須明確配置持久卷、釐清資料擁有者與複寫策略，並建好備份與恢復流程。",
      "hint": "想一下，這個資料庫檔案本身的生命週期，現在有沒有比外面的容器更長？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-19",
      "chapter": "chapter-07",
      "lesson": "c07-lsm-btree",
      "skill": "儲存與索引",
      "difficulty": 2,
      "type": "choice",
      "prompt": "一個寫入頻繁的 LSM 儲存系統累積了大量刪除標記（tombstone），結果範圍掃描查詢突然變得很慢。除錯時最優先該檢查什麼？",
      "choices": [
        {
          "text": "檢查背景 compaction 是否積壓、各層檔案重疊程度與讀取放大倍率",
          "feedback": "刪除標記必須等到安全的條件才可清理；如果 compaction 落後，範圍查詢就得一路合併並跳過大量已刪除的紀錄。"
        },
        {
          "text": "只檢查前端 API 服務的執行緒名稱",
          "feedback": "API 執行緒名稱只是程式識別，跟底層 LSM 儲存引擎範圍掃描變慢毫無關係。"
        },
        {
          "text": "直接把最上層的 tombstone 全刪掉，不管底層還有沒有舊版本",
          "feedback": "還沒跟底層合併就直接抹掉 tombstone，會讓已經被刪除的舊版本資料重新浮出來被查到。"
        }
      ],
      "answer": 0,
      "explanation": "在 LSM 系統中，刪除只是先寫入一筆 tombstone 標記，必須等安全條件滿足才能清理。如果背景 compaction 追不上寫入速度，就會增加需要合併與跳過的資料，拖慢範圍掃描。",
      "hint": "現在執行一次範圍查詢時，底層到底要跨過多少份還沒合併的排序檔案？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-20",
      "chapter": "chapter-07",
      "lesson": "c07-page-cache",
      "skill": "儲存與索引",
      "difficulty": 2,
      "type": "choice",
      "prompt": "壓測時發現第二次讀取同一個檔案的延遲從 20 ms 暴降到 0.2 ms，接下來最合理的驗證步驟是什麼？",
      "choices": [
        {
          "text": "直接下結論說這顆磁碟從此永久變快 100 倍",
          "feedback": "0.2 ms 跑出來的是熱快取的速度，完全不能代表底層磁碟的實際效能。"
        },
        {
          "text": "把熱讀取的 0.2 ms 延遲直接拿來當作斷電恢復的時間依據",
          "feedback": "熱讀快取的速度跟寫入持久性、斷電重啟恢復完全是兩碼子事，拿來推估恢復時間會嚴重誤判風險。"
        },
        {
          "text": "把冷快取與熱快取的讀取分開量測，另外獨立驗證提交時的 fsync 與斷電恢復行為",
          "feedback": "熱快取只能解釋為什麼重複讀取變快；想確認持久提交與故障恢復的表現，必須靠實際的寫入磁碟與恢復測試來驗證。"
        }
      ],
      "answer": 2,
      "explanation": "第二次讀變快往往只是命中了熱快取。測試時必須嚴格區分冷快取與熱快取，而資料持久性與恢復能力更要靠實際驗證提交時的 fsync 寫入磁碟與斷電恢復行為。",
      "hint": "第二次讀取速度暴增，到底是幫你加快了哪一層的讀取路徑？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-21",
      "chapter": "chapter-07",
      "lesson": "c07-capstone",
      "skill": "儲存與索引",
      "difficulty": 2,
      "type": "choice",
      "prompt": "線上的搜尋索引全部遺失了，如果要從零開始安全地把整份搜尋索引重建回來，進度應該從哪裡銜接？",
      "choices": [
        {
          "text": "拿每台 worker 過去的 CPU 使用率圖表來重建",
          "feedback": "CPU 圖表裡沒有任何業務資料內容，根本不可能還原出搜尋索引。"
        },
        {
          "text": "拿作為基準的權威資料快照，接上帶有明確游標的變更日誌",
          "feedback": "快照負責提供起始內容，變更日誌接著補齊快照之後的異動，靠版本與游標銜接才不會漏掉或倒退。"
        },
        {
          "text": "直接從搜尋索引自己空掉的資料裡開始猜",
          "feedback": "衍生索引本來就已經丟光了，自身沒有任何權威資料可以還原。"
        }
      ],
      "answer": 1,
      "explanation": "搜尋索引屬於衍生視圖，重建時必須回到權威資料來源：先載入一致的快照當起點，再照游標接續重播快照之後的變更日誌，確保不漏也不倒退。",
      "hint": "找一下整套系統裡，哪裡才存著真正可以拿來還原衍生視圖的持久來源。",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-22",
      "chapter": "chapter-07",
      "lesson": "c07-references",
      "skill": "儲存與索引",
      "difficulty": 2,
      "type": "choice",
      "prompt": "你想依資料庫的 WAL 文件來設計故障測試，哪個故障注入點最能驗證「已承諾的交易真的救得回來」？",
      "choices": [
        {
          "text": "提交已回覆成功、但資料頁還沒全部寫回磁碟時強制停止，再重啟讀取驗證",
          "feedback": "把故障點精準插在這個時點，重啟時才會真正依賴已持久化的 WAL 來恢復，能實際驗收提交承諾。"
        },
        {
          "text": "只在測試程式還沒寫入前先正常關閉資料庫",
          "feedback": "正常關機程序本來就會把快取全部寫回磁碟，根本測不到異常停止時的 WAL 恢復流程。"
        },
        {
          "text": "只測試啟動後下 SELECT 會不會回傳一個字串",
          "feedback": "這只測到資料庫能正常查詢，完全沒驗證到剛才承諾成功的交易有沒有保住。"
        }
      ],
      "answer": 0,
      "explanation": "要驗證 WAL 恢復機制，必須挑在「系統已回覆提交成功、但資料頁尚未全部寫回磁碟」這個窗口強制中止行程，重啟後再檢查資料是否完好。",
      "hint": "挑選一個非得靠 WAL 恢復機制出手才救得回資料的故障時間窗口。",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-23",
      "chapter": "chapter-08",
      "lesson": "c08-learning-goals",
      "skill": "資料分發",
      "difficulty": 2,
      "type": "choice",
      "prompt": "同一個產品裡同時有「檔案上傳」、「單向進度通知」與「雙向即時協作」這三種互動。哪種通道配置最合理？",
      "choices": [
        {
          "text": "把這三種資料全部硬塞進 DNS 查詢裡傳",
          "feedback": "DNS 封包空間極小而且不適合雙向大量傳輸，完全不符這三種流量的需求。"
        },
        {
          "text": "全部改設計成每秒重新下載一支完整影片",
          "feedback": "把互動與通知全改成每秒重抓大檔案，只會浪費海量頻寬並讓畫面嚴重延遲。"
        },
        {
          "text": "上傳走 HTTP、進度通知走 SSE、協作走 WebSocket，並各自定義好恢復方式",
          "feedback": "不同資料流的方向、資料量與重連語意差很多，讓協定對準各自的互動模式，架構最乾淨好維護。"
        }
      ],
      "answer": 2,
      "explanation": "不同業務的資料方向、傳輸量與重連語意各不相同：單次傳檔用 HTTP、伺服器單向推送用 SSE、雙向協作再上 WebSocket，各自配上清楚的恢復機制。",
      "hint": "先幫這三種流量分類：誰是單次請求、誰是單向持續推送、誰需要雙向持續溝通？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-24",
      "chapter": "chapter-08",
      "lesson": "c08-push-pull",
      "skill": "資料分發",
      "difficulty": 2,
      "type": "choice",
      "prompt": "當 consumer 處理速度變慢時，為什麼 pull（拉取）模式能自然形成流量控制？",
      "choices": [
        {
          "text": "因為 consumer 變慢時會要求 producer 加倍發送",
          "feedback": "處理都來不及了還加倍發送，只會讓 consumer 更快被淹沒。"
        },
        {
          "text": "因為 consumer 等目前批次處理完才會再去拉下一批，自然限制了在途量",
          "feedback": "拉取的節奏由消費速度決定，只要再限制好預取大小與保留時間，就能穩穩控制負載。"
        },
        {
          "text": "因為 pull 模式會不停把未來所有資料一次預取進來",
          "feedback": "無限制預取就把 pull 該有的流量控制優勢全毀了，一樣會把記憶體撐爆。"
        }
      ],
      "answer": 1,
      "explanation": "Pull 模式的節奏由消費端的處理速度決定：做完這批再去拉下一批，自然把在途資料量壓在可控上限內；實務上只需再管好預取大小與佇列保留時間。",
      "hint": "在這個模式裡，到底是誰決定「下一批資料什麼時候進來」？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-25",
      "chapter": "chapter-08",
      "lesson": "c08-host-discovery",
      "skill": "資料分發",
      "difficulty": 2,
      "type": "choice",
      "prompt": "DNS 紀錄已經更新到新 IP 了，為什麼線上還有一部分請求持續打到舊 IP？該怎麼解釋並處理？",
      "choices": [
        {
          "text": "因為快取 TTL 還沒過期，加上既有的長連線仍然有效，應該事前安排連線汰換與舊站退場窗口",
          "feedback": "DNS 解析快取跟已經建立好的連線各有各的生命週期，舊站退場前必須等待排空或主動汰換長連線。"
        },
        {
          "text": "只要 DNS 一變更，全世界的現有連線就會瞬間全部中斷",
          "feedback": "DNS 只決定新連線要連去哪個 IP，對已經建起來的長連線完全沒有中斷效果。"
        },
        {
          "text": "只要把新主機改個名稱，舊主機的流量就會一秒清空",
          "feedback": "改新主機內部名稱跟已經發出去的舊解析快取毫無關聯，客戶端一樣會照舊紀錄連到舊 IP。"
        }
      ],
      "answer": 0,
      "explanation": "DNS 解析快取有 TTL，而且已經建立的長連線會繼續沿用原本的 IP。因此切換流量時要同步設定連線最大存活時間，並留出舊站退場的排空窗口。",
      "hint": "DNS 是在什麼時候被查詢的？建好一條長連線之後還會每筆重查嗎？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-26",
      "chapter": "chapter-08",
      "lesson": "c08-service-discovery",
      "skill": "故障容量",
      "difficulty": 2,
      "type": "choice",
      "prompt": "一台新開出來的節點已經啟動行程，但大型模型還沒載入記憶體。這個節點應該在什麼時機加入流量？",
      "choices": [
        {
          "text": "只要看到行程 PID 出現就立刻灌進滿載流量",
          "feedback": "行程剛起來但模型都還沒讀好，這時候灌流量進來只會造成大量報錯或嚴重逾時。"
        },
        {
          "text": "等到整台機器的記憶體都用光再加入",
          "feedback": "記憶體用光通常是即將當機的警訊，並代表不了服務已經準備好。"
        },
        {
          "text": "等 readiness 探針確認模型與必要依賴都載入完畢、可正常服務後再註冊進去",
          "feedback": "「行程存活」跟「可以接流量服務」是兩件不同的檢查，新節點完成預熱再上線才安全。"
        }
      ],
      "answer": 2,
      "explanation": "必須區分存活檢查（liveness）與就緒檢查（readiness）：新節點要等到模型與必要依賴都完成預熱、確定能正常回應請求後，才放進流量池。",
      "hint": "使用者請求現在送到這台機器上，真的已經算得出來了嗎？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-27",
      "chapter": "chapter-08",
      "lesson": "c08-peer-discovery",
      "skill": "分區與協調",
      "difficulty": 2,
      "type": "choice",
      "prompt": "DHT 節點收到一個不屬於自己區間的 key 請求，通常會怎麼找到真正負責的 owner？",
      "choices": [
        {
          "text": "每次收到不認識的 key 就把全部資料複製給所有節點",
          "feedback": "把全量資料廣播給所有節點，就直接毀掉分散式分片原本想省下的儲存與頻寬優勢。"
        },
        {
          "text": "依照路由表，往更接近該 key 位置的節點轉送，並限制轉發跳數",
          "feedback": "路由表會把查詢一步步導向負責區間，限制跳數並搭配過期路由更新或重試機制，就能穩定收斂。"
        },
        {
          "text": "只要自己區間裡沒有，就直接任意回覆不存在",
          "feedback": "DHT 的資料本來就分散在叢集各處，自己沒有不代表整個系統沒有。"
        }
      ],
      "answer": 1,
      "explanation": "DHT 節點會依局部路由表把查詢一步步轉往更接近目標 key 區間的節點，同時限制最大跳數，遇到過期路由則更新並重試。",
      "hint": "怎麼讓查詢每轉一手，距離真正的目標位置就更近一點？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-28",
      "chapter": "chapter-08",
      "lesson": "c08-choose-protocol",
      "skill": "資料分發",
      "difficulty": 2,
      "type": "choice",
      "prompt": "瀏覽器只需要持續接收後端傳來的轉檔進度，偶爾用 HTTP 發個取消工作的請求，這種場景優先選哪種持續連線通道？",
      "choices": [
        {
          "text": "使用 SSE，並定義好事件 ID 與斷線重播機制",
          "feedback": "單向事件推送用 SSE 剛剛好，取消操作照樣走普通 HTTP 即可，搭配事件游標就能斷線接續。"
        },
        {
          "text": "只接受 UDP broadcast 接收進度",
          "feedback": "瀏覽器環境不支援直接接 UDP broadcast，也缺少可靠傳輸跟點對點隔離機制。"
        },
        {
          "text": "必須開十條 WebSocket 連線才可做單向通知",
          "feedback": "開十條 WebSocket 既浪費連線資源又增加管理複雜度，單向進度推播根本用不到。"
        }
      ],
      "answer": 0,
      "explanation": "伺服器對瀏覽器的單向持續推播用 SSE 最輕量合適，偶爾的取消控制一樣走標準 HTTP，再靠事件 ID 游標支援斷線接續。",
      "hint": "這條持續連線真的需要雙向互傳資料嗎？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-29",
      "chapter": "chapter-08",
      "lesson": "c08-real-protocols",
      "skill": "可靠訊息",
      "difficulty": 2,
      "type": "choice",
      "prompt": "檔案已經上傳完了，但在接收進度推送時連線剛好斷掉，客戶端最合理的恢復路徑是什麼？",
      "choices": [
        {
          "text": "重新再上傳一次檔案，並產生新的 job_id",
          "feedback": "通知斷線不代表後端任務死掉了，重傳一次大檔案只會浪費頻寬又重複做同一份工。"
        },
        {
          "text": "讓前端畫面永久卡在 0% 不動",
          "feedback": "明明工作已經在後端進行或完成了，畫面停死會讓使用者誤以為失敗。"
        },
        {
          "text": "拿原本的 job_id 查詢權威狀態，再從有效的事件游標接續串流",
          "feedback": "主動查詢能先拉回當下的最新狀態，通知通道恢復後再從最後游標接續後續變更，不必重做上傳。"
        }
      ],
      "answer": 2,
      "explanation": "查詢端點提供當下的權威狀態，事件通道恢復後則接手後續變更；千萬別因為推播通知斷線就讓使用者重新上傳檔案。",
      "hint": "哪一支 API 能幫你確認同一份工作的真實進度？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-30",
      "chapter": "chapter-08",
      "lesson": "c08-push-technologies",
      "skill": "資料分發",
      "difficulty": 2,
      "type": "choice",
      "prompt": "目前有 10 萬人同時在線，每個使用者每秒輪詢一次狀態，但多數狀態每十分鐘才變動一次。哪個改動能直接砍掉這些空轉查詢？",
      "choices": [
        {
          "text": "維持每秒輪詢，只把回覆文字改短一個字",
          "feedback": "就算少回一個字，每秒 10 萬次的連線與請求壓力依然原封不動壓在後端。"
        },
        {
          "text": "改為事件通知推播，同時保留主動查詢補救與重連游標",
          "feedback": "改成事件驅動只在變更時送出資料，就能大幅減少空轉查詢；不過轉成長連線後，連線容量與重連尖峰也要納入規劃。"
        },
        {
          "text": "把輪詢頻率提高到每秒 10 次",
          "feedback": "提高輪詢頻率只會把無意義的空查詢直接放大十倍，更快把後端打掛。"
        }
      ],
      "answer": 1,
      "explanation": "當狀態很少變動時，改用事件通知推播並搭配查詢補救與重連游標，能消滅大量無效輪詢；同時也要記得把長連線容量與重連尖峰算進系統規劃。",
      "hint": "現在每秒送來的大量輪詢請求裡，是不是絕大部分都拿到一模一樣的狀態？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-31",
      "chapter": "chapter-08",
      "lesson": "c08-real-push-pull",
      "skill": "可靠訊息",
      "difficulty": 2,
      "type": "choice",
      "prompt": "後端推送通知說 job_id=7 的狀態已更新，但通知在網路上亂序送達了。怎麼做才不會讓前端畫面上的狀態倒退？",
      "choices": [
        {
          "text": "依狀態版本號判斷新舊，或是收到通知後去後端查詢最新權威狀態",
          "feedback": "同一份 job 需要有自己的版本序列來擋掉遲到的舊訊息；若想更單純，也可以把推送單純當成提醒，由前端自己去拉最新狀態。"
        },
        {
          "text": "不管順序，完全按照通知到達的先後無條件覆寫",
          "feedback": "網路亂序送達時，遲到的舊通知就會把已經更新好的新進度直接蓋回舊狀態。"
        },
        {
          "text": "把較大的 job_id 當成比較新的版本",
          "feedback": "job_id 是不同任務的編號，無法用來分辨同一個任務多次狀態更新的先後順序。"
        }
      ],
      "answer": 0,
      "explanation": "網路推送可能會亂序到達，因此同一份 job 必須維護自己的版本序列來丟棄舊更新，或把推送當成純提醒，收到後再查詢權威最新狀態。",
      "hint": "通知抵達客戶端的順序，跟後端實際提交狀態的順序一定相同嗎？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-32",
      "chapter": "chapter-08",
      "lesson": "c08-capstone",
      "skill": "可靠訊息",
      "difficulty": 2,
      "type": "choice",
      "prompt": "某筆任務完成事件因為網路重送了 3 次，但使用者應該只收到一次業務通知。消費端適合拿哪個識別來做去重？",
      "choices": [
        {
          "text": "每次送達時現場產生的隨機 UUID",
          "feedback": "每次重送都換成新的隨機 UUID，消費端每次都當成全新事件，完全無法去重。"
        },
        {
          "text": "worker 當下的 CPU 核心 ID",
          "feedback": "CPU 核心編號跟具體哪一筆業務事件無關，沒辦法用來辨識重複。"
        },
        {
          "text": "持久不變的完成 event_id，或 (job_id, 完成版本) 複合鍵",
          "feedback": "同一個業務事件在重送之間必須保留相同識別，消費端就能原子檢查並保存處理結果，確保只通知一次。"
        }
      ],
      "answer": 2,
      "explanation": "同一個業務事件在多次重送時必須帶著不變的識別碼（如持久的 event_id 或 job_id 搭配完成版本），消費端才能把去重狀態跟處理結果一起原子保存。",
      "hint": "這 3 次重複傳輸背後，對應著哪一個相同且不變的業務事件？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-33",
      "chapter": "chapter-09",
      "lesson": "ch09-reliable-systems",
      "skill": "可靠性",
      "difficulty": 2,
      "type": "choice",
      "prompt": "服務對這筆任務回傳了 200，但裡面的下載 URL 卻指向一個不存在的檔案。系統的哪個成功條件應該調整？",
      "choices": [
        {
          "text": "只把狀態文字改成「完成中」",
          "feedback": "只改字眼沒辦法解決檔案其實根本沒存好或網址打不開的問題。"
        },
        {
          "text": "必須確認結果物件與權威任務狀態都已經安全寫入且可讀取後，才把任務標成完成",
          "feedback": "成功必須對應到使用者真正拿得到可用成品，而且物件版本跟任務狀態的提交順序要能經得起故障恢復。"
        },
        {
          "text": "只要 HTTP 回傳 200 就算成功",
          "feedback": "檔案打不開卻硬算成功，只會讓監控一片正常，使用者卻拿不到成品。"
        }
      ],
      "answer": 1,
      "explanation": "業務成功必須對齊使用者拿得到可用成品，因此要確保結果物件已經落地可讀、權威任務狀態最後才提交完成，並讓兩者順序可從故障中恢復。",
      "hint": "使用者這趟操作最後真正要帶走的結果究竟在哪裡？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-34",
      "chapter": "chapter-09",
      "lesson": "ch09-timeouts",
      "skill": "可靠訊息",
      "difficulty": 2,
      "type": "choice",
      "prompt": "扣款請求等了 10 秒發生逾時，但後端其實有可能已經提交成功了。在逾時發生的這一刻，客戶端真正確定的事實是什麼？",
      "choices": [
        {
          "text": "客戶端目前還不知道結果，必須用原本的操作 ID 查詢狀態或做冪等重試",
          "feedback": "逾時只界定了發起端的等待上限，唯有後端持久化的操作狀態才能回答副作用到底有沒有發生。"
        },
        {
          "text": "後端一定已經把這筆交易回滾了",
          "feedback": "後端可能早就執行完扣款了，只是回覆封包在網路上太晚送達。"
        },
        {
          "text": "後端一定自動扣款成功兩次",
          "feedback": "單次請求逾時不會自己變成兩次成功，重複扣款通常是沒帶冪等鍵又盲目重試造成的。"
        }
      ],
      "answer": 0,
      "explanation": "逾時只是發起端設定的等待時間上限，此時還無法確定後端到底有沒有回滾。要確認副作用是否發生，必須憑原本的操作 ID 向後端查詢或執行冪等重試。",
      "hint": "把「客戶端停止等待」跟「後端業務有沒有完成」這兩件事的觀察位置分清楚。",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-35",
      "chapter": "chapter-09",
      "lesson": "ch09-failed-requests",
      "skill": "可靠訊息",
      "difficulty": 2,
      "type": "choice",
      "prompt": "信用卡扣款已經明確回覆「餘額不足」，這時拿同一張卡立即連續重試 100 次，最可能會帶來什麼結果？",
      "choices": [
        {
          "text": "只要重試次數夠多，必定有一次會變成功",
          "feedback": "餘額不足屬於明確的業務拒絕，不改變付款條件的話，短時間內重試一百次一樣會失敗。"
        },
        {
          "text": "保證會觸發資料庫回滾",
          "feedback": "這筆扣款本來就沒通過被拒絕了，反覆重送只會一直撞牆，談不上回滾。"
        },
        {
          "text": "只會製造大量無效負載；應該顯示清楚的拒絕原因並讓使用者更換付款方式",
          "feedback": "永久性失敗或業務規則拒絕必須靠改變輸入來解決；只有暫時性故障才適合在預算控制下重試。"
        }
      ],
      "answer": 2,
      "explanation": "重試只適用於可恢復的暫時性故障。遇到餘額不足這類明確的業務拒絕，繼續重試只會放大無效負載，應直接回報並請使用者修改輸入或付款方式。",
      "hint": "這類錯誤會因為你多等一小段時間就自己消失嗎？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-36",
      "chapter": "chapter-09",
      "lesson": "ch09-how-retry",
      "skill": "可靠性",
      "difficulty": 2,
      "type": "choice",
      "prompt": "有 1 萬個 client 在同一秒同時逾時，如果全部設定「固定等 1 秒後重試」，接下來會形成什麼問題？",
      "choices": [
        {
          "text": "固定等 1 秒能讓後端服務容量瞬間增加 1 萬倍",
          "feedback": "等 1 秒不會增加任何機器容量，反而會讓下一秒瞬間撞進齊發流量。"
        },
        {
          "text": "會形成同步重試尖峰，應該加入指數退避、隨機 jitter 與總重試預算",
          "feedback": "用 jitter 把重試時間打散、指數退避降低重試頻率，再用總預算避免在故障期間無限放大原始流量。"
        },
        {
          "text": "這 1 萬筆重試會自己平均分散開來",
          "feedback": "大家都固定等 1 秒，時間一到全部人還是會在同一秒一起送出請求。"
        }
      ],
      "answer": 1,
      "explanation": "固定間隔重試會引發同步重試尖峰（驚群效應），把剛要喘氣的服務再度壓垮。標準做法是搭配指數退避、隨機 jitter 以及整體的重試預算上限。",
      "hint": "如果大家都固定等 1 秒，下一波流量會在什麼時候撞在一起？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-37",
      "chapter": "chapter-09",
      "lesson": "ch09-delivery-guarantees",
      "skill": "可靠訊息",
      "difficulty": 2,
      "type": "choice",
      "prompt": "消費端已經把扣款交易提交成功，但 ACK 還沒送到就斷線了，結果 broker 又重送同一則訊息。要怎麼維持「只扣款一次」的效果？",
      "choices": [
        {
          "text": "在同一個資料庫交易裡同時保存 event_id 與扣款變更，重送進來時直接回傳既有結果",
          "feedback": "至少一次交付（at-least-once）本來就允許重複送達，靠原子去重與結果保存就能守住單次扣款效果。"
        },
        {
          "text": "在送出 ACK 之前先把所有去重紀錄刪掉",
          "feedback": "把去重紀錄先刪了，萬一後面發生重送就會認不出已扣款，直接導致重複扣款。"
        },
        {
          "text": "單純要求底層網路永遠不准丟失任何封包",
          "feedback": "分散式系統無法保證網路永不中斷或掉包，業務正確性不能建立在這個假設上。"
        }
      ],
      "answer": 0,
      "explanation": "在至少一次交付的模型下，訊息重送是常態。要確保業務效果只發生一次，就把去重識別（event_id）跟實際變更包進同一個原子交易，重送時直接回傳既有結果。",
      "hint": "提交成功之後又遇到訊息重送時，系統需要哪一份「已經做過了」的證據？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-38",
      "chapter": "chapter-11",
      "lesson": "ch11-partitioning-strategies",
      "skill": "分區與協調",
      "difficulty": 2,
      "type": "choice",
      "prompt": "某一個大租戶就占了 80% 的流量，系統原本依 tenant_id 分區，結果把那一個分區打成嚴重熱點。哪個調整有機會把這股負載分散開？",
      "choices": [
        {
          "text": "把這個大租戶的 tenant_id 字串刻意改長",
          "feedback": "就算鍵名變長，同一個 tenant_id 算出來的雜湊值一樣只會落進同一個分區。"
        },
        {
          "text": "多開幾台完全不接該租戶資料的空節點",
          "feedback": "那 80% 的請求還是全部打向原本那個分區，旁邊多開再多空機器也分攤不到。"
        },
        {
          "text": "把大租戶再細拆成多個子鍵或時間桶來分片，並重新處理跨片查詢與順序聚合需求",
          "feedback": "打散熱鍵（hot key）就得把它拆成多個可分散調度的子單位，同時承擔並在應用層處理跨分片聚合與一致性的代價。"
        }
      ],
      "answer": 2,
      "explanation": "雜湊演算法再均勻，也拆不開單一熱鍵的集中流量。想打散熱點，必須把大租戶按子鍵或時間桶拆片，並對應調整跨分片查詢與順序聚合邏輯。",
      "hint": "如果分區鍵還是單一的 tenant_id，雜湊再怎麼均勻有辦法把同一個 key 拆開嗎？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-39",
      "chapter": "chapter-11",
      "lesson": "ch11-request-routing",
      "skill": "分區與協調",
      "difficulty": 2,
      "type": "choice",
      "prompt": "資料分區已經從節點 A 搬到節點 B 了，但外面還有帶著舊路由的請求持續送到 A。怎麼做才能安全過渡？",
      "choices": [
        {
          "text": "遇到拿舊路由來的請求就直接回成功，背後把資料丟掉",
          "feedback": "對外假裝成功卻偷偷丟掉資料，會造成嚴重且難以追查的資料遺失。"
        },
        {
          "text": "搭配路由版本檢查與轉送或重導機制，確認新 owner 後用同一個操作 ID 冪等重試",
          "feedback": "遷移期間必須有明確的 owner 世代與重試語意，才能避免兩邊雙寫分裂或請求遺失。"
        },
        {
          "text": "讓 A 跟 B 在過渡期間無條件各寫一份",
          "feedback": "兩邊各自收寫入沒有單一權威，很快就會長出互不相容的分歧資料。"
        }
      ],
      "answer": 1,
      "explanation": "分區遷移時必須靠路由世代版本加上轉送或重導（redirect），讓請求只對唯一合法的 owner 生效，並搭配穩定操作 ID 重試，防止雙寫分裂與遺失。",
      "hint": "在遷移交接的那段期間，到底誰才有權提交這筆 key 的更新？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-40",
      "chapter": "chapter-12",
      "lesson": "c12-autoscaling-system-design",
      "skill": "故障容量",
      "difficulty": 2,
      "type": "choice",
      "prompt": "兩個自動擴縮容控制器同時觀察到「整體共需要 20 台」，而當下線上只有 10 台。怎麼設計才不會兩個各加 10 台，結果最後變 30 台？",
      "choices": [
        {
          "text": "讓控制器只宣告期望總目標（desired replicas = 20），並搭配版本化狀態與單一生效決策",
          "feedback": "控制迴路應該對齊期望總量並持續觀察實際狀態，用冪等收斂的方式取代重複增量指令。"
        },
        {
          "text": "讓兩個控制器各自無條件執行 add 10 台",
          "feedback": "相對增量指令不具冪等性，兩個一起送就會變成 10 + 10 + 10 = 30 台。"
        },
        {
          "text": "規定每秒再把目標台數往上加 20",
          "feedback": "目標數持續往上漂移只會讓資源瞬間暴衝失控。"
        }
      ],
      "answer": 0,
      "explanation": "控制迴路應該以「宣告期望總量」加上版本化狀態與單一決策點來驅動，觀察實際台數慢慢收斂過去，避免各自送出重複增量造成過量擴容。",
      "hint": "控制指令應該表達「最後的目標總數」，還是一次性的「往上加多少」？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-41",
      "chapter": "chapter-12",
      "lesson": "c12-load-shedding",
      "skill": "佇列與背壓",
      "difficulty": 2,
      "type": "choice",
      "prompt": "這筆工作的期限只剩 1 秒，但目前光排隊預計就要等 3 秒，加上實際處理還需 0.5 秒。入口處怎麼回覆比較符合系統契約？",
      "choices": [
        {
          "text": "收進來後先對外回傳已完成",
          "feedback": "還沒做就先回傳已完成，直接違反系統契約的真實性。"
        },
        {
          "text": "照樣放進佇列，並擅自假裝期限重新起算",
          "feedback": "呼叫端的期限早就到了，後端自己重算期限只是白做無效工作。"
        },
        {
          "text": "直接拒絕或執行降級，並回傳明確的可重試結果",
          "feedback": "排隊加上處理已經確定超過期限，提早拒絕才能把有限資源留給趕得上期限的其他工作。"
        }
      ],
      "answer": 2,
      "explanation": "既然等待時間加上處理時間已經超出剩餘期限，這筆工作肯定趕不上了，入口就應該提早拒絕或降級，保護其他還有機會準時完成的工作。",
      "hint": "比對一下剩餘的 1 秒跟預計需要的 3.5 秒，這筆工作現在還有完成的可能嗎？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-42",
      "chapter": "chapter-13",
      "lesson": "c13-fail-fast",
      "skill": "需求與驗收",
      "difficulty": 2,
      "type": "choice",
      "prompt": "一個 20 MB 的上傳請求漏填了必填的 tenant_id 欄位。在哪個時間點擋下拒絕它最省資源？",
      "choices": [
        {
          "text": "先為這筆請求開好三份 GPU 副本",
          "feedback": "連基本必填欄位都沒驗過就先配昂貴 GPU 資源，只會白白燒掉成本。"
        },
        {
          "text": "先驗證授權與必要 metadata，確定不缺欄位後再放行；缺漏就在昂貴轉檔前拒絕",
          "feedback": "把便宜又確定的檢查擺在最前面，同時在錯誤回覆裡說清楚缺了哪個欄位，最省資源也最好除錯。"
        },
        {
          "text": "等整份 20 MB 檔案都轉檔完成後再來檢查",
          "feedback": "算力跟時間全花光了才發現資料不合法，所有資源都白白浪費了。"
        }
      ],
      "answer": 1,
      "explanation": "把成本低、結果確定的檢查（例如權限與必填 metadata）往前擺，確定不合規定就提早拒絕並給出明確可修正的欄位提示，才不會把昂貴的後端算力浪費在無效請求上。",
      "hint": "沿著處理流程看，最早在哪一步我們就已經確定這筆請求不可能合法完成？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-43",
      "chapter": "chapter-16",
      "lesson": "c16-guidelines",
      "skill": "需求與驗收",
      "difficulty": 2,
      "type": "choice",
      "prompt": "「商品推薦慢 5 秒」跟「付款授權慢 5 秒」，面對一樣的 5 秒延遲，為什麼通常會選擇截然不同的降級策略？",
      "choices": [
        {
          "text": "推薦服務可以安全改回熱門清單；付款則必須守住交易語意，只能回傳可查詢的中間狀態",
          "feedback": "降級的原則是守住核心業務承諾：推薦改熱門清單不影響交易正確性，但付款帶有不確定的金流副作用，必須靠查詢與冪等控制來善後。"
        },
        {
          "text": "不管哪種 API，只要慢了就一律回傳成功就好",
          "feedback": "推薦用備案還能接受，付款沒確認就回成功會直接造成帳務與出貨大亂。"
        },
        {
          "text": "兩者都在變慢時直接把整個資料庫永久關閉",
          "feedback": "局部服務變慢就把整家店的資料庫關掉，等於讓全站陷入完全癱瘓。"
        }
      ],
      "answer": 0,
      "explanation": "降級必須保留各業務最核心的承諾。推薦系統可以為了速度改給通用的熱門清單；但付款牽涉不可逆的金流副作用，絕對不能猜測成功，只能進入可查詢與冪等保護的安全狀態。",
      "hint": "這兩種操作各自最不能被破壞掉的業務承諾是什麼？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-44",
      "chapter": "chapter-16",
      "lesson": "c16-monitoring-system",
      "skill": "可靠性",
      "difficulty": 2,
      "type": "choice",
      "prompt": "監控圖表上的錯誤率突然歸零，但同時伺服器的心跳跟總請求計數器也一起消失了。告警系統應該怎麼判斷才對？",
      "choices": [
        {
          "text": "直接判定服務完全健康正常",
          "feedback": "分母跟錯誤同時消失才讓錯誤率變成零，這往往代表機器掛了或監控管線斷掉，是最危險的假象。"
        },
        {
          "text": "把所有空值一律補成 0 後關閉告警",
          "feedback": "把「沒有觀測資料」硬補成「零錯誤」，會讓真正的大當機被徹底掩蓋。"
        },
        {
          "text": "把「資料缺失」與「真正零錯誤」分開處理，另外檢查遙測管線與獨立的服務心跳存活",
          "feedback": "沒有樣本進來時錯誤率分母已經歸零了，必須靠獨立的心跳或指標抓取失敗偵測來發告警。"
        }
      ],
      "answer": 2,
      "explanation": "「沒有資料」跟「零錯誤」是完全不同的兩件事。沒有樣本時分母與錯誤都會一起消失，監控必須拆開這兩種狀態，並用獨立心跳或遙測管線健康度來告警。",
      "hint": "數值等於「0」跟「根本沒收到任何樣本」，在監控上的意義一樣嗎？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-45",
      "chapter": "chapter-17",
      "lesson": "c17-ml-lifecycle",
      "skill": "機器學習系統",
      "difficulty": 2,
      "type": "choice",
      "prompt": "一個模型在離線評估時表現非常好，上線後卻發現特徵欄位裡拿到的是「事件發生之後才知道的結果」。最優先該修哪裡？",
      "choices": [
        {
          "text": "把測試集的答案也順便混進特徵裡訓練",
          "feedback": "這只會讓未來資訊洩漏得更嚴重，離線分數再高上線一樣失靈。"
        },
        {
          "text": "依事件時間建立 point-in-time 正確的訓練資料，並對齊線上特徵的可用時間契約",
          "feedback": "未來資訊洩漏會把離線分數虛高拉上去，唯有確保訓練特徵嚴格落在推論當下可知的範圍內，模型表現才真實。"
        },
        {
          "text": "把模型參數量加倍",
          "feedback": "訓練資料本身就洩漏了未來答案，模型再大也只是在記作弊訊號。"
        }
      ],
      "answer": 1,
      "explanation": "未來資訊洩漏會讓離線評估嚴重失真。必須依照事件時間與實際可用時間做 point-in-time 對齊，確保訓練資料跟線上推論當下能取得的資訊範圍完全一致。",
      "hint": "回到線上推論當下那一刻，模型真的拿得到這個欄位嗎？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-46",
      "chapter": "chapter-17",
      "lesson": "c17-ml-serving",
      "skill": "機器學習系統",
      "difficulty": 2,
      "type": "choice",
      "prompt": "新上線的模型延遲表現正常，但某個重要客群的預測品質卻明顯下降。哪個模型發布流程最合理？",
      "choices": [
        {
          "text": "分客群監控品質與業務指標，觸及停損門檻時立刻回滾，並完整保留模型與資料版本",
          "feedback": "模型發布要同時盯緊系統效能跟分群業務品質，事前留好模型與資料版本，出事才回滾得快、也重現得了現場。"
        },
        {
          "text": "只看整體 CPU 負載是否正常，忽略分群品質變化",
          "feedback": "系統資源看起來很正常不代表預測正確，放任重要客群品質下滑會直接傷害業務。"
        },
        {
          "text": "新模型一上線就直接刪掉舊模型與所有歷史版本",
          "feedback": "把舊模型跟版本紀錄刪光了，出問題時連快速退回上一版的路都沒有。"
        }
      ],
      "answer": 0,
      "explanation": "模型發布不能只看整體平均指標與系統延遲，必須分客群驗證預測品質與業務指標，訂好停損自動回滾線，並保留模型與資料版本方便日後重現問題。",
      "hint": "整體平均指標看起來正常，是不是掩蓋了某個關鍵客群已經變差的事實？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-47",
      "chapter": "chapter-20",
      "lesson": "c20-rag-index",
      "skill": "檢索與排序",
      "difficulty": 2,
      "type": "choice",
      "prompt": "原文件已經被刪除了，但向量索引還沒來得及同步更新。這段空窗期怎麼防止已被撤銷的文件內容還是被送進模型裡？",
      "choices": [
        {
          "text": "只在答案畫面上把這份文件的標題遮住",
          "feedback": "只要內容被撈出來送進模型，答案文字本身還是可能洩漏已刪除的資料。"
        },
        {
          "text": "等向量索引下週例行重建前，這幾天先照常使用",
          "feedback": "放任已刪除或撤銷權限的文件繼續被檢索好幾天，會留下明顯的資料安全漏洞。"
        },
        {
          "text": "在檢索候選送進模型前，依目前權威的 ACL 與刪除狀態即時過濾，並追蹤索引刪除進度",
          "feedback": "在模型讀取前的最後關卡先核對權威授權與文件有效性，就能擋掉衍生索引延遲造成的漏洞，同時追蹤端到端清理延遲。"
        }
      ],
      "answer": 2,
      "explanation": "衍生索引一定存在更新延遲。為了在空窗期守住權限安全，候選資料送進模型前必須再依權威 ACL 與刪除狀態即時過濾，並持續追蹤端到端的索引清理延遲。",
      "hint": "既然索引會慢半拍，那最後的權限把關應該放在資料流程的哪一個使用點？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-48",
      "chapter": "chapter-21",
      "lesson": "c21-agent-state",
      "skill": "Agent 系統",
      "difficulty": 2,
      "type": "choice",
      "prompt": "Agent 已經成功呼叫工具開了一張工單，結果在寫入下一步狀態前當機了。重啟恢復後，怎麼避免它又多開一張重複的工單？",
      "choices": [
        {
          "text": "只靠模型自己回憶對話紀錄，猜工單是不是已經存在",
          "feedback": "當機前那一步還沒寫進狀態機，模型光看對話紀錄無法確定外部工具到底執行成功沒。"
        },
        {
          "text": "工具呼叫一律帶上穩定的操作 ID，恢復時先拿操作 ID 回查既有結果，確認沒有才執行，再推進狀態",
          "feedback": "靠持久的操作 ID 把工具結果跟狀態機接起來，就算在當機空窗期重啟，透過回查或冪等重試也能安全恢復。"
        },
        {
          "text": "每次重啟恢復都換一個全新的 UUID，把前面工具全部重跑一遍",
          "feedback": "每次恢復都用新 UUID 重跑，等於主動重做一次開單，一定會多開出重複的工單。"
        }
      ],
      "answer": 1,
      "explanation": "對於不可重複執行的外部副作用，呼叫工具前就要先綁定持久穩定的操作 ID，把外部結果跟內部狀態機串起來；當機空窗期重啟後先回查或冪等重試，就不怕重複開單。",
      "hint": "對於這種不能重複的外部副作用，操作本身有沒有留下一個可以找回結果的識別碼？",
      "minutes": 3
    },
    {
      "id": "sd-review-choice-49",
      "chapter": "chapter-22",
      "lesson": "c22-llm-observability",
      "skill": "LLMOps",
      "difficulty": 2,
      "type": "choice",
      "prompt": "同一個問題昨天還答對，今天突然開始答錯。要追到哪一組資料，才最容易在測試環境重現相同狀況？",
      "choices": [
        {
          "text": "完整記錄 prompt 版本、模型版本、檢索文件版本、路由與工具呼叫結果",
          "feedback": "生成結果是由這幾個可變元件共同決定的，有齊全的版本資訊與完整 trace，才能在相同條件下做比較與重現。"
        },
        {
          "text": "只保存最後輸出回答的總字數",
          "feedback": "回答字數看不出背後用了哪版 prompt、哪份檢索文件或哪個模型，完全無助於重現問題。"
        },
        {
          "text": "只保存每個月的總帳單金額",
          "feedback": "月帳單只能看總花費，沒辦法幫你定位單一請求為什麼今天突然答錯。"
        }
      ],
      "answer": 0,
      "explanation": "LLM 系統的輸出由多個可變元件共同決定，想在事後重現問題並找出哪裡變了，就必須把 prompt 版本、模型版本、檢索文件版本、路由與工具結果連同 trace 一起保存下來。",
      "hint": "從昨天到今天這兩次發布或執行之間，哪些輸入元件可能悄悄改變了？",
      "minutes": 3
    }
  ]
};});

/* Closed-book explanations and transfer practice for every reading unit. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.RecallPractice=api;})(typeof globalThis!=='undefined'?globalThis:this,function(root){
'use strict';
const DAY=86400000,copy=x=>JSON.parse(JSON.stringify(x));
const changes={
dsa:[
['輸入量放大到一百萬，還有一半的工作量藏在切片或複製裡。','把迴圈次數、遞迴深度與資料複製成本分開估算，說明哪一項會先變成瓶頸。'],
['原本全為正數的資料加入了負數，而且只能掃描一次。','找出指標只往前移動時仍成立的條件，並用最小輸入驗證。'],
['同一筆資料會重複出現，還可能不按順序抵達。','說明鍵值代表什麼、何時更新狀態，以及去重和計數的差異。'],
['輸入可能為空、只有一個節點，尾端也可能接回前面形成環。','逐步追蹤每個指標的變化，指出最後一個有效連結與停止條件。'],
['相等的元素連續出現，舊資料還會從視窗左側過期。','明確寫出保留或移除相等元素的規則，以及資料失效的時機。'],
['圖中出現了環、平行邊，還有無法抵達的節點。','分清楚節點入列、走訪與標記完成的時機，並用實際路徑驗證答案。'],
['k 接近 n，而且新元素持續進來、舊資料也會失效。','比較重新排序與使用 Heap 的更新成本，並明確定義目前維護的 k 個元素。'],
['眼下最划算的局部選擇，會把後續唯一可用的資源用光。','構造一個最小反例，或用交換論證說明每一步都維持可行性的原因。'],
['所有數值都小於目標、都大於目標，或整個陣列的值都相等。','寫清楚搜尋區間的語意、單調判定條件，以及每輪如何確實縮小範圍。'],
['輸入包含重複值，而且所有解答的數量遠超過記憶體上限。','說明在哪一層去重、如何回復狀態，以及改用產生器逐筆輸出的成本。'],
['題目要求重建出實際的選擇過程，還要處理無解的情況。','定義狀態的完整含義、邊界初始值、轉移的依賴順序與回溯重建資訊。'],
['面試官拿掉了原本的排序保證，並要求先交出一個能動的版本。','重述新的輸入契約，先給出可驗證正確性的基準解，再用測試數據支持後續改進。'],
['資料會動態插入或刪除，某些邊的權重還變成負數。','指出原本資料結構或演算法依賴的假設，挑出符合新更新模式的方案。'],
['排序鍵相同時，原本的先後順序帶有業務意義。','比較穩定性、最壞時間複雜度、額外空間開銷，以及面對串流輸入時的限制。'],
['運算過程中的數值很大，而且模數不一定是質數。','標出整除、模逆元與數值溢位的必要條件，並舉出會失敗的案例。'],
['文字裡包含 emoji、重疊匹配，而且資料是分塊送進來的。','定義字元計算單位、匹配起訖位置與跨塊保留的狀態，並驗證重疊答案。'],
['你只能用固定大小的記憶體，且直到資料結束才知道總長度。','從每個元素被選中的機率推導無偏性，並區分單次結果與長期分布測試。'],
['讀取與更新交錯進行，查詢區間還可能為空或只有一個點。','明確定義區間端點、單位元素，以及多次更新要如何合併。'],
['刪掉一條邊之後，整張圖的連通性或可行流量都會改變。','保留每條邊的身份識別，指出哪些不變量需要重新計算。'],
['線段彼此共線、端點相碰，座標也可能是負數。','列出事件同時發生時的處理順序，以及精確不產生誤差的幾何判定方式。'],
['同一個鍵會被反覆更新，容量可能為零，而且查詢本身也會改變狀態。','說明每次操作後仍成立的結構不變量，以及最壞與攤銷時間成本。'],
['對手也會挑對他最有利的回應，最後一步的勝負定義也反過來了。','從終止狀態往回推，給出每個狀態的勝負分類與必勝策略成立的理由。'],
['兩個執行緒同時修改資料，讀者同時還需要一致的查詢結果。','列出可能的交錯執行順序、原子操作選擇，以及資料庫或鎖的保護邊界。'],
['多個事件的時間戳相同，中途還會有取消事件與新增事件。','寫清楚時間相同時的穩定排序規則、狀態轉移邏輯與終止條件。'],
['不同請求的 token 長度落差很大，品質目標與延遲預算又同時收緊。','同時檢查數值穩定性、記憶體用量、排程公平性與近似計算帶來的誤差。']
],
sd:[
['產品把離線報表改成互動式查詢，使用者兩秒內就要看到可用結果。','區分接收、處理與交付三個階段的事件，重寫成可量測的成功條件。'],
['尖峰流量突然變成三倍，同時又有一個副本失效。','列出單位換算、尖峰假設、剩餘可用容量、排隊效應與錯誤預算。'],
['CPU 使用率不高，P99 延遲卻突然飆升，而且跨區流量還會另外計費。','拆解等待、運算、記憶體與網路傳輸成本，用可被反駁的量測定位瓶頸。'],
['舊版客戶端半年內都無法升級，但伺服器端必須先改資料格式。','提出向後相容的演進順序、錯誤語意定義與安全撤回條件。'],
['資料更新後必須立刻撤銷權限，但快取節點這時可能會失聯。','說明資料新鮮度與授權檢查的界線、快取失效路徑，以及節點失聯時的預設行為。'],
['Worker 提交結果後剛好當機，同一則訊息稍後又被重新投遞。','標出提交、確認與去重的執行順序，以及使用者看得到的重複副作用。'],
['寫入確認後節點立刻故障，同時另一筆交易正在讀取同一筆資料。','定義耐久性、隔離層級、故障恢復與索引更新的驗收標準。'],
['TCP 連線成功但應用程式逾時，部分封包已經觸發重送。','區分網路傳輸完成與應用層實際效果，估算連線數、重試次數與逾時預算。'],
['網路分割持續了五分鐘，兩邊分區都接到互相衝突的寫入請求。','對照一致性需求、quorum 設定、leader 任期與網路恢復後的資料合併規則。'],
['放大批次確實拉高了吞吐量，但短請求卻開始排到超過期限。','拆解批次等待、實際執行與傳輸時間，寫清楚什麼條件下應該提前送出。'],
['某個熱門租戶吃掉六成流量，而且他的資料沒辦法直接切分。','描述熱點成因、隔離手段、重新分區策略與搬遷期間的雙讀雙寫行為。'],
['系統整體容量還夠，但某個租戶開始引發重試風暴。','定義入場控制、排隊上限、主動拒絕與多租戶公平性的可觀察指標。'],
['下游服務已經失效二十分鐘，上游卻還在源源不絕地接進新工作。','設計端到端 deadline、有限重試、背壓機制，以及下游恢復後的追平策略。'],
['評審突然把預算砍半，還要求三週內就得上線。','比較至少兩個能準時交付的方案，明確指出犧牲了哪些品質以及如何量測。'],
['短網址已經被撤銷，但全球各地的邊緣節點可能還留著舊的對應值。','量化撤銷生效期限、快取失效機制、儲存層一致性與濫用防護。'],
['權限變更與資料同步同時交錯發生，事後追查事故還需要知道誰讀過資料。','把認證、授權、稽核紀錄與可觀測性完整串進實際請求路徑。'],
['產品品質達標了，但推論成本太高，目前的定價根本撐不住。','把模型選型、品質指標、算力容量、單位請求成本與產品定價決策串起來。'],
['其中一顆 GPU 故障後需要恢復訓練，剩下的可用網路頻寬也縮水了。','估算訓練狀態大小、checkpoint 間隔、跨機通訊量與恢復進度的代價。'],
['長上下文請求突然暴增，導致短請求的首字延遲大幅惡化。','拆開 prefill 與 decode 階段，檢查 KV cache 用量、批次組裝、限流與排程策略。'],
['文件刪除、權限撤銷與向量索引重建三件事同時發生。','追蹤文件版本、授權檢查順序、索引落後時間與檢索品質的驗證資料。'],
['工具呼叫回傳的結果不確定有沒有成功，Agent 卻準備再執行一次有副作用的動作。','定義執行狀態機、冪等鍵、權限邊界、人工接手時機與強制停止條件。'],
['整體平均品質提升了，但一小群核心使用者的失敗率卻明顯飆高。','設計切片評估、資料污染檢查、上線門檻與自動回退的觸發條件。'],
['新推薦模型效果更好，但新接的特徵來源延遲變高、缺值也變多了。','驗證線上與離線特徵一致性、分布偏差、特徵缺失時的降級策略與端到端產品指標。'],
['多個團隊同時改動模型、檢索層與前端介面，出了事故卻很難定位責任。','切清楚系統邊界、版本標記、負責人（owner）、實驗隔離與跨團隊驗收流程。']
]};
function initial(course){return {version:1,course,active:null,lessons:{}};}
function catalogue(data,meta){return meta.flatMap(ch=>ch.topics.map(topic=>{const q=data.questions.find(x=>x.lesson===topic.id);const [change,criterion]=changes[data.course][Number(ch.number)-1];return {id:topic.id,chapter:ch.id,title:topic.text,question:q?.prompt||'用自己的話說明「'+topic.text+'」的主要推理。',reference:q?(q.type==='choice'?q.choices[q.answer].text:String(q.answer))+'。'+q.explanation:'以本節推導中的條件、步驟與結果對照。',change,criterion,questionId:q?.id};}));}
function blank(){return {draft:{recall:'',change:'',evidence:''},checks:[false,false,false],reviews:[],updatedAt:0,stage:0,due:0,revealed:false};}
function review(state,id,rating,now=Date.now()){
 if(![0,1,2].includes(rating))throw new Error('請選擇自評結果。');
 const s=copy(state),item=s.lessons[id]||blank();
 if(!['recall','change','evidence'].every(k=>String(item.draft[k]||'').trim()))throw new Error('先寫下推理、條件變更與驗證案例。');
 if(!item.revealed)throw new Error('先展開對照，檢查自己的推理。');
 if(rating===2&&!item.checks.every(Boolean))throw new Error('請逐項確認三個判準，或選擇「還需要再練」的結果。');
 const due=Number(item.due)||0,last=item.reviews.at(-1);
 const canAdvance=(!last||now-last.when>=DAY)&&now>=due;
 item.stage=rating===0?0:rating===1?Math.min(item.stage,1):canAdvance?Math.min(item.stage+1,5):item.stage;
 const days=rating===0?1:rating===1?1:[1,1,3,7,14,30][item.stage];
 item.due=now+days*DAY;item.updatedAt=now;
 item.reviews.push({when:now,rating,stage:item.stage});s.lessons[id]=item;s.active=id;return s;
}
function merge(a,b){
 if(!a)return b?copy(b):null;if(!b)return copy(a);
 const result=copy(a);
 for(const [id,other] of Object.entries(b.lessons||{})){
  const own=result.lessons[id];if(!own){result.lessons[id]=copy(other);continue;}
  const latest=copy(Number(other.updatedAt||0)>Number(own.updatedAt||0)?other:own),older=latest.updatedAt===other.updatedAt?own:other;
  latest.reviews=[...(own.reviews||[]),...(other.reviews||[])].filter((v,i,arr)=>arr.findIndex(w=>w.when===v.when&&w.rating===v.rating)===i).sort((x,y)=>x.when-y.when);
  latest.alternatives=[...(own.alternatives||[]),...(other.alternatives||[])];
  if(JSON.stringify(own.draft)!==JSON.stringify(other.draft)&&Object.values(older.draft||{}).some(Boolean))latest.alternatives.push({draft:copy(older.draft),when:older.updatedAt});
  latest.alternatives=latest.alternatives.filter((v,i,arr)=>arr.findIndex(w=>JSON.stringify(w)===JSON.stringify(v))===i);
  result.lessons[id]=latest;
 }
 return result;
}
let data,meta,tasks=[],state,key,host,uiMessage='';
const $=id=>root.document?.getElementById(id);
function setup(){if(data)return;data=root.CoursePractice;if(!data)return;meta=JSON.parse($('course-meta').textContent);tasks=catalogue(data,meta);key=data.course+'-recall-v1';state=initial(data.course);try{const s=JSON.parse(root.localStorage.getItem(key));if(s?.course===data.course&&s.lessons)state=s;}catch(_){}
}
function save(){try{root.localStorage.setItem(key,JSON.stringify(state));root.dispatchEvent(new root.CustomEvent('course:saved'));uiMessage='已儲存';return true;}catch(_){uiMessage='草稿先保留在本頁；到「我的進展」匯出就能帶走。';return false;}}
const el=(tag,text,cls)=>{const n=root.document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
function btn(text,fn,cls='button secondary'){const n=el('button',text,cls);n.type='button';n.addEventListener('click',fn);return n;}
function pick(){const now=Date.now();return tasks.filter(t=>state.lessons[t.id]?.due&&state.lessons[t.id].due<=now).sort((a,b)=>state.lessons[a.id].due-state.lessons[b.id].due)[0]||tasks.find(t=>state.lessons[t.id]&&!state.lessons[t.id].reviews.length)||tasks.find(t=>!state.lessons[t.id])||tasks[0];}
function open(id){setup();const task=tasks.find(t=>t.id===id)||pick();state.active=task.id;save();const url=new URL(root.location.href);url.hash='recall-practice';url.searchParams.set('recall',task.id);root.history.pushState(null,'',url);root.dispatchEvent(new root.HashChangeEvent('hashchange'));if(host)render();return true;}
function mount(container){setup();host=container;if(!host||!data)return;const wanted=new URL(root.location.href).searchParams.get('recall');if(tasks.some(t=>t.id===wanted))state.active=wanted;if(!tasks.some(t=>t.id===state.active))state.active=pick().id;render();}
function render(){
 const task=tasks.find(t=>t.id===state.active)||pick(),item=state.lessons[task.id]||(state.lessons[task.id]=blank());host.replaceChildren();host.classList.add('recall-content');
 const controls=el('div',null,'recall-controls'),label=el('label','單元'),select=el('select');select.id='recall-unit';label.htmlFor=select.id;
 for(const ch of meta){const group=el('optgroup');group.label=ch.number+' '+ch.short;for(const t of tasks.filter(x=>x.chapter===ch.id)){const option=el('option',t.title);option.value=t.id;group.append(option);}select.append(group);}select.value=task.id;select.addEventListener('change',()=>open(select.value));
 const read=el('a','回到原理');read.href='#'+task.id;controls.append(label,select,read,btn('下一個到期單元',()=>open(pick().id),'small-button'));host.append(controls);
 const title=el('h3',task.title);host.append(title);
 if(item.reviews.length){const last=item.reviews.at(-1);host.append(el('p','上次自評：'+['需要重建推理','推理清楚，變式還要再練','三項判準皆達成'][last.rating]+' · 下次回顧 '+new Date(item.due).toLocaleDateString('zh-TW'),'training-small'));}
 const form=el('div',null,'recall-fields'),fields=[
 ['recall','閉卷解釋',task.question],
 ['change','改變條件',task.change+' 請把這個變化套用到本節「'+task.title+'」，說明原本的推理會保留或改動哪些步驟。'],
 ['evidence','用案例驗證','舉出具體的輸入或事件順序、預期結果，以及能讓錯誤解法露出破綻的邊界條件。']
 ];
 const status=el('p',uiMessage,'training-small');status.id='recall-save-status';status.setAttribute('role','status');
 for(const [name,labelText,prompt] of fields){const field=el('section'),label=el('label',labelText);label.htmlFor='recall-'+name;const p=el('p',prompt),input=el('textarea');input.id=label.htmlFor;input.rows=4;input.maxLength=16000;input.value=item.draft[name]||'';input.addEventListener('input',()=>{item.draft[name]=input.value;item.updatedAt=Date.now();item.checks=[false,false,false];save();status.textContent=uiMessage;host.querySelectorAll('[data-recall-check]').forEach(n=>n.checked=false);});field.append(label,p,input);form.append(field);}host.append(form,status);
 const reveal=btn(item.revealed?'收起對照':'展開對照與自評',()=>{item.revealed=!item.revealed;item.updatedAt=Date.now();save();render();const target=$('recall-reference')||$('recall-reveal');target?.setAttribute('tabindex','-1');target?.focus({preventScroll:true});target?.scrollIntoView({block:'nearest'});});reveal.id='recall-reveal';reveal.setAttribute('aria-expanded',String(item.revealed));host.append(reveal);
 if(item.revealed){
  const reference=el('section',null,'recall-reference');reference.id='recall-reference';reference.append(el('h4','對照推理'),el('p',task.reference),el('p',task.criterion));
  const criteria=['原問題：答案與理由符合上方推導，並寫出適用條件。','條件變更：說明哪個假設改變了，以及解法或設計該如何跟著調整。','案例驗證：有具體輸入、預期結果，以及能區分對錯的邊界案例。'];
  criteria.forEach((text,i)=>{const label=el('label',null,'recall-check'),input=el('input');input.type='checkbox';input.dataset.recallCheck=String(i);input.checked=!!item.checks[i];input.addEventListener('change',()=>{item.checks[i]=input.checked;item.updatedAt=Date.now();save();status.textContent=uiMessage;});label.append(input,el('span',text));reference.append(label);});
  const actions=el('div',null,'training-actions'),feedback=el('p',null,'recall-feedback');feedback.setAttribute('role','status');feedback.id='recall-feedback';
  ['需要重看原理','變式還要再練','三項都能說清楚'].forEach((label,i)=>{const action=btn(label,()=>{try{state=review(state,task.id,i);save();render();const msg=el('p','已儲存自評，下次回顧：'+new Date(state.lessons[task.id].due).toLocaleDateString('zh-TW'),'recall-feedback');msg.setAttribute('role','status');host.prepend(msg);}catch(e){feedback.textContent=e.message;feedback.scrollIntoView({block:'nearest'});}},i===2?'button primary':'button secondary');action.dataset.recallRating=String(i);actions.append(action);});
  reference.append(actions,feedback);host.append(reference);
 }
 if(item.alternatives?.length){const details=el('details'),summary=el('summary','其他裝置的草稿');details.append(summary);for(const version of item.alternatives){details.append(el('p',new Date(version.when).toLocaleString('zh-TW'),'training-small'));for(const [name,label] of fields)if(version.draft[name])details.append(el('h4',label),el('p',version.draft[name]));}host.append(details);}
 const challenge=el('a',data.course==='dsa'?'用陌生題驗證':'進入工程決策演練');challenge.href=data.course==='dsa'?'#transfer-lab':'#principal-lab';challenge.className='recall-next';host.append(challenge);
}
function summary(now=Date.now()){setup();if(!state)return {written:0,due:0,reviewed:0};const values=Object.values(state.lessons);return {written:values.filter(v=>Object.values(v.draft||{}).some(Boolean)).length,due:values.filter(v=>v.due&&v.due<=now).length,reviewed:values.filter(v=>v.reviews?.length).length};}
function snapshot(){setup();return state?copy(state):null;}
function exportMarkdown(){setup();if(!state)return '';const lines=['## 閉卷推理與遷移練習',''];for(const t of tasks){const item=state.lessons[t.id];if(!item||!Object.values(item.draft||{}).some(Boolean))continue;lines.push('### '+t.title,'');for(const [field,label] of [['recall','閉卷解釋'],['change','改變條件'],['evidence','案例驗證']])lines.push('#### '+label,'',item.draft[field]||'尚未撰寫','');if(item.reviews.length)lines.push('最近自評：'+['需要重建推理','變式再練','三項判準達成'][item.reviews.at(-1).rating]+'；下次回顧 '+new Date(item.due).toISOString().slice(0,10),'');}return lines.join('\n');}
if(root.document){root.addEventListener('course:import',()=>{data=null;setup();if(host)render();});root.addEventListener('storage',e=>{if(e.key===key&&e.newValue){try{state=merge(state,JSON.parse(e.newValue));if(host&&!host.closest('[hidden]'))render();}catch(_){}}});}
return {DAY,changes,initial,blank,catalogue,review,merge,mount,open,summary,snapshot,exportMarkdown,get storageKey(){setup();return key;}};
});

/* Merge portable progress without losing an unfinished practice or a note. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.ProgressTransfer = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const copy = value => JSON.parse(JSON.stringify(value));
  const later = (a, b, field = 'last') => !a ? copy(b) : !b ? copy(a) : copy(Number(b[field] || 0) > Number(a[field] || 0) ? b : a);
  function events(a, b) {
    const result = (a || []).map(copy);
    for (const item of b || []) if (!result.some(x => x.id === item.id && x.when === item.when && JSON.stringify(x) === JSON.stringify(item))) result.push(copy(item));
    return result.sort((x, y) => x.when - y.when).slice(-2000);
  }
  function note(a, b) {
    if (!a) return b || '';
    if (!b || a === b || a.includes(b)) return a;
    if (b.includes(a)) return b;
    return a + '\n\n【另一份進度的筆記】\n' + b;
  }
  function training(left, right, core, questions) {
    const a = core.restore(left, left.course, questions), b = core.restore(right, left.course, questions), result = copy(a);
    result.history = events(a.history, b.history);
    result.workHistory = events(a.workHistory, b.workHistory);
    for (const id of new Set([...Object.keys(a.cards), ...Object.keys(b.cards)])) {
      const card = later(a.cards[id], b.cards[id]);
      const attempts = result.history.filter(e => e.id === id);
      card.attempts = Math.max(a.cards[id]?.attempts || 0, b.cards[id]?.attempts || 0, attempts.length);
      card.correct = Math.max(a.cards[id]?.correct || 0, b.cards[id]?.correct || 0, attempts.filter(e => e.correct && !e.assisted).length);
      card.lapses = Math.max(a.cards[id]?.lapses || 0, b.cards[id]?.lapses || 0, attempts.filter(e => !e.correct).length);
      result.cards[id] = card;
    }
    for (const id of new Set([...Object.keys(a.work), ...Object.keys(b.work)])) {
      const work = later(a.work[id], b.work[id]);
      work.bestScore = Math.max(a.work[id]?.bestScore || 0, b.work[id]?.bestScore || 0);
      work.attempts = Math.max(a.work[id]?.attempts || 0, b.work[id]?.attempts || 0, result.workHistory.filter(e => e.id === id).length);
      result.work[id] = work;
    }
    for (const id of new Set([...Object.keys(a.notes), ...Object.keys(b.notes)])) result.notes[id] = note(a.notes[id], b.notes[id]);
    const sessions = [a.session, ...a.pausedSessions, b.session, ...b.pausedSessions].filter(s => s && s.cursor < s.ids.length);
    const merged = [];
    for (const s of sessions) {
      if (merged.some(item => JSON.stringify(item) === JSON.stringify(s))) continue;
      const index = merged.findIndex(x => x.started === s.started && x.mode === s.mode && JSON.stringify(x.ids) === JSON.stringify(s.ids));
      if (index < 0) merged.push(copy(s));
      else if (s.cursor > merged[index].cursor || (s.cursor === merged[index].cursor && Object.keys(s.answers).length > Object.keys(merged[index].answers).length)) merged[index] = copy(s);
      else if (s.cursor === merged[index].cursor && s.draft?.response && merged[index].draft?.response !== s.draft.response) merged.push(copy(s));
    }
    result.session = merged.shift() || a.session || b.session;
    result.pausedSessions = merged;
    return result;
  }
  function reader(a = {}, b = {}) {
    const result = {...copy(a), unitRead: {...copy(a.unitRead || {})}, bookmarkEdits: {...copy(a.bookmarkEdits || {})}};
    for (const field of ['unitRead', 'bookmarkEdits']) for (const [id, value] of Object.entries(b[field] || {})) result[field][id] = later(result[field][id], value, 'when');
    result.bookmarks = [...new Set([...(a.bookmarks || []), ...(b.bookmarks || [])])];
    for (const [id, edit] of Object.entries(result.bookmarkEdits)) result.bookmarks = edit.saved ? [...new Set([...result.bookmarks, id])] : result.bookmarks.filter(x => x !== id);
    result.completed = [...new Set([...(a.completed || []), ...(b.completed || [])])];
    result.progress = {...a.progress};
    for (const [id, value] of Object.entries(b.progress || {})) result.progress[id] = Math.max(result.progress[id] || 0, value);
    if (Number(b.lastAt || 0) > Number(a.lastAt || 0)) {result.last = copy(b.last); result.lastAt = b.lastAt;}
    else if (!result.last && b.last) {result.last = copy(b.last); result.lastAt = b.lastAt || 0;}
    return result;
  }
  function workshop(a, b) {
    if (!a) return b ? copy(b) : null;
    if (!b) return copy(a);
    const result = {...copy(b), ...copy(a)};
    // Drafts keep both independent challenges; a conflict keeps the active device's edit.
    for (const field of ['drafts', 'projects', 'results', 'solutions', 'records', 'assisted', 'languages', 'pythonDrafts']) {
      if (a[field] && b[field] && typeof a[field] === 'object' && !Array.isArray(a[field])) result[field] = {...copy(b[field]), ...copy(a[field])};
    }
    const version = Math.max(Number(a.evaluationVersion || 0), Number(b.evaluationVersion || 0));
    const credited = [a, b].filter(s => Number(s.evaluationVersion || 0) >= version);
    if ('passed' in a || 'passed' in b) {
      result.passed = {};
      result.languagePassed = {js: {}, py: {}};
      for (const source of credited) {
        for (const [id, value] of Object.entries(source.passed || {})) if (value) result.passed[id] = true;
        for (const language of ['js', 'py']) for (const [id, value] of Object.entries(source.languagePassed?.[language] || {})) if (value) result.languagePassed[language][id] = true;
      }
      if (version) result.evaluationVersion = version;
    }
    if (a.assisted || b.assisted) {
      result.assisted = {...a.assisted};
      for (const [id, day] of Object.entries(b.assisted || {})) if (!result.assisted[id] || String(day) > String(result.assisted[id])) result.assisted[id] = day;
    }
    for (const [field, times] of [['drafts','draftUpdatedAt'],['pythonDrafts','pythonDraftUpdatedAt']]) {
      if (!(field in a) && !(field in b)) continue;
      result[field] = {...copy(b[field] || {}), ...copy(a[field] || {})};
      result[times] = {...copy(b[times] || {}), ...copy(a[times] || {})};
      for (const [id, value] of Object.entries(b[field] || {})) if (Number(b[times]?.[id] || 0) > Number(a[times]?.[id] || 0)) {result[field][id] = copy(value); result[times][id] = b[times][id];}
    }
    for (const [id, draft] of Object.entries(b.drafts || {})) if (draft && typeof draft === 'object' && Number(draft.updatedAt || 0) > Number(a.drafts?.[id]?.updatedAt || 0)) result.drafts[id] = copy(draft);
    for (const id of new Set([...Object.keys(a.drafts || {}),...Object.keys(b.drafts || {})])) {
      const left=a.drafts?.[id],right=b.drafts?.[id],draft=result.drafts?.[id];
      if(!left||!right||!draft||typeof draft!=='object')continue;
      if(left.reasoning||right.reasoning){
        draft.reasoning={};
        for(const key of new Set([...Object.keys(left.reasoning||{}),...Object.keys(right.reasoning||{})])){
          draft.reasoning[key]=note(left.reasoning?.[key],right.reasoning?.[key]);
          if(draft.reasoning[key]!==left.reasoning?.[key] || draft.reasoning[key]!==right.reasoning?.[key]){
            if(draft.reasoningReviews)delete draft.reasoningReviews[key];
          }
        }
        draft.notes=note(left.notes,right.notes);
        const reviewedDecision=draft.reasoning.decisions;
        draft.reasoning.decisions=note(draft.reasoning.decisions,draft.notes);
        if(draft.reasoning.decisions!==reviewedDecision && draft.reasoningReviews)delete draft.reasoningReviews.decisions;
        draft.notes=draft.reasoning.decisions;
      }
    }
    return result;
  }
  return {training, reader, workshop, note};
});

/* A visible route from a first lesson to an independently verified project. */
(function (root) {
  'use strict';
  const id = n => 'chapter-' + String(n).padStart(2, '0');
  const prerequisites = {
    dsa: {2:[1],3:[2],4:[2],5:[4],6:[5],7:[6],8:[2],9:[1,2],10:[6],11:[10],12:[3,6,9,11],13:[6,7,11],14:[1,2,10],15:[1,10],16:[3,13],17:[15],18:[6,9,13],19:[6,7,13],20:[2,8,14],21:[3,4,7],22:[10,11],23:[3,12],24:[10,13],25:[3,7,11,15,17]},
    sd: {2:[1],3:[2],4:[1,2],5:[3,4,7],6:[4,7],7:[3,4],8:[3,4],9:[4,6,7],10:[2,3,8],11:[5,7,9],12:[2,5,6,9],13:[4,6,8,9],14:[2,7,9,11,12,13],15:[5,7,11,12],16:[4,7,9],17:[2,3,7,16],18:[3,8,17],19:[5,10,12,17,18],20:[7,9,16,17,19],21:[6,9,13,16,19,20],22:[2,9,13,16,17,19],23:[5,7,10,17,19,20],24:[14,18,19,20,21,22]}
  };
  const phases = {
    dsa: [
      ['寫對邊界',[1,2,3,4,5],'寫得出時間與空間成本、擋住空輸入，並用合適的資料結構留住關鍵資訊。'],
      ['選對結構與搜尋',[6,7,8,9],'從不變量出發，挑對樹、堆積、指標與搜尋範圍。'],
      ['推導並驗證',[10,11,12],'從遞迴關係推導出解法，再用反例與測試驗證。'],
      ['規模與進階模型',[13,14,15,16,17,18,19,20],'把複雜輸入拆解成可計算的圖、樹、字串與狀態。'],
      ['把演算法接進服務',[21,22,23,24,25],'把演算法放進快取、限流、向量搜尋與推論排程裡驗收行為。']
    ],
    sd: [
      ['需求、容量與通訊',[1,2,3,4],'把產品需求換算成服務目標、硬體成本估算與 API 契約。'],
      ['資料與可靠性',[7,5,6,8,9],'挑選合適的儲存、快取與佇列，處理交易、傳輸與重送。'],
      ['完整服務設計',[10,11,12,13,14,15,16],'把 API、分區、資料流與故障恢復串成一套完整設計。'],
      ['大型模型基礎設施',[17,18,19],'估算 GPU 記憶體與通訊量，設計出訓練與推論路徑。'],
      ['交付 AI 產品',[20,21,22,23,24],'驗證檢索權限、Agent 行為、品質、成本與整體服務表現。']
    ]
  };
  const projects = [
    {title:'權限變更後，RAG 還能讀到舊文件嗎？', code:'code-rag-consistency', design:'rag', dsa:[3,12,21,25], sd:[16,19,20,22], deliver:'實作版本與權限過濾、設計索引更新路徑，再注入刪除與重送事件測試。', checks:['權限撤銷後，檢索結果不能再出現舊文件','更新重送時仍維持相同結果','列出索引同步落後的處理方式']},
    {title:'突發流量下的 LLM 批次排程', code:'code-admission-control', design:'llm', dsa:[7,24,25], sd:[2,19,22], deliver:'先寫出帶 token 上限與 deadline 的排程器，再估算副本數與排隊延遲。', checks:['每批 token 總數不超過系統容量','過期請求不會佔住可用位置','遇到流量尖峰與相依服務故障時有明確處理結果']},
    {title:'重試三次，訂單只執行一次', code:'code-retry-ledger', design:'orders', dsa:[3,21,23], sd:[6,7,9,13,16], deliver:'把去重、配額與重試串成可測試流程，再設計 outbox、消費端與補償機制。', checks:['同一個請求重送也不會重複扣款','單一租戶不會耗盡其他租戶的配額','故障恢復後能核對事件紀錄與最終狀態']}
  ];
  const el = (tag, text, cls) => {const node = document.createElement(tag);if(text != null)node.textContent=text;if(cls)node.className=cls;return node;};
  const link = (text, href) => {const node=el('a',text);node.href=href;return node;};
  const button = (text, run) => {const node=el('button',text,'small-button');node.type='button';node.addEventListener('click',run);return node;};

  function catalogue() {
    if (root.CodeArena) return root.CodeArena.challenges.map(item => ({...item, chapters:[item.chapter], kind:'code'}));
    return (root.DesignStudio?.scenarios || []).map(item => ({...item, id:'design-'+item.id, scenario:item.id,
      chapters:[...new Set([item.chapter,...(item.relatedChapters || [])])], kind:'design'}));
  }
  function workLinks(chapter,opts) {
    const section=el('details',null,'path-challenges'), tasks=catalogue().filter(item=>item.chapters.includes(chapter.id));
    if(!tasks.length)return null;
    const evidence=root.TrainingCore.workEvidence(opts.state,tasks);
    section.append(el('summary','實作 · '+tasks.length+' 個任務'));
    for(const task of tasks) {
      const row=el('div',null,'path-work'), evidenceRow=evidence.rows.find(item=>item.id===task.id);
      const action=button(task.title,()=>opts.openWork(task.id));action.dataset.workId=task.id;
      row.append(action);
      if(evidenceRow?.independent)row.append(el('span',evidenceRow.revisited?'間隔後再次通過':'曾獨立通過','path-earned'));
      else row.append(el('span',(task.minutes||20)+' 分鐘','training-small'));
      section.append(row);
    }
    return section;
  }
  function chapterStatus(chapter, opts) {
    const qs=opts.data.questions.filter(q=>q.chapter===chapter.id), s=opts.state;
    const correct=qs.filter(q=>s.cards[q.id]?.lastScore===1), retained=qs.filter(q=>root.TrainingCore.retained(s.cards[q.id]));
    const reading=window.CourseReaderState?.snapshot?.()?.unitRead || {};
    return {qs, correct:correct.length, retained:retained.length, read:chapter.topics.filter(t=>reading[t.id]?.done).length};
  }
  function recommend(container,opts) {
    if(!container)return;container.replaceChildren();
    const pool=opts.data.questions.filter(q=>root.TrainingCore.matchesTrack(q,opts.data.course,opts.state.settings.track));
    const lessons=opts.meta.flatMap(chapter=>chapter.topics.map(topic=>({
      topic,questions:pool.filter(q=>q.lesson===topic.id)
    }))).filter(item=>item.questions.length);
    const weak=pool.filter(q=>opts.state.cards[q.id]?.lastScore===0)
      .sort((a,b)=>(opts.state.cards[b.id].confidence==='sure')-(opts.state.cards[a.id].confidence==='sure'))[0];
    const next=lessons.find(item=>!item.questions.every(q=>opts.state.cards[q.id]?.lastScore===1));
    const review=pool.filter(q=>opts.state.cards[q.id])
      .sort((a,b)=>opts.state.cards[a.id].due-opts.state.cards[b.id].due)[0];
    const target=lessons.find(item=>item.topic.id===weak?.lesson)||next||
      lessons.find(item=>item.topic.id===review?.lesson)||lessons[0];
    if(!target)return;
    const text=el('div');text.append(el('span',weak?'先補這個觀念':next?'接著學這個單元':'回顧這個單元','training-small'),el('strong',target.topic.text));
    const actions=el('div',null,'training-actions');
    actions.append(link('讀原理','#'+target.topic.id),link('看學習路徑','#learning-path'));
    container.append(text,actions);
  }
  function mount(container, opts) {
    if(!container)return;
    container.replaceChildren();
    const legend=el('p','讀完的單元會記在閱讀進度裡；獨立答對與到期重答，則會累積成你的能力進度。','training-small');
    container.append(legend);
    const engineering=el('section',null,'path-project');engineering.append(el('h3','把知識做成作品'),el('p','從並行處理與程式碼維護起步，一路走到分散式系統、線上維運與模型訓練。每個專題都附有可執行程式、故障案例和評審任務。'),link('進入工程實戰','#engineering-path'));container.append(engineering);
    const list=el('ol',null,'learning-path-list');let opened=false;
    for(const [name, numbers, outcome] of phases[opts.data.course]) {
      const item=el('li'), section=el('details',null,'path-phase'), summary=el('summary'), heading=el('span');
      const chapters=numbers.map(n=>opts.meta.find(c=>c.id===id(n))).filter(Boolean), stats=chapters.map(c=>chapterStatus(c,opts));
      const correct=stats.reduce((n,s)=>n+s.correct,0),total=stats.reduce((n,s)=>n+s.qs.length,0);
      heading.append(el('strong',name),el('span',correct+' / '+total+' 題獨立答對','training-small'));
      summary.append(heading);section.append(summary,el('p',outcome,'path-outcome'));
      if(!opened&&correct<total){section.open=true;opened=true;}
      for(const chapter of chapters){
        const stat=chapterStatus(chapter,opts), row=el('section',null,'path-chapter'), top=el('div',null,'path-chapter-head');
        top.append(link(chapter.number+' '+chapter.short,'#'+chapter.topics[0].id),button('練這一章',()=>opts.start('chapter',chapter.id)));
        row.append(top,el('p',stat.read+' / '+chapter.topics.length+' 節讀完 · '+stat.correct+' / '+stat.qs.length+' 題獨立答對 · '+stat.retained+' 題間隔複習通過','training-small'));
        const deps=(prerequisites[opts.data.course][Number(chapter.number)]||[]).map(n=>opts.meta.find(c=>c.id===id(n))).filter(Boolean);
        if(deps.length){const prerequisitesRow=el('p','先修：','path-prerequisites');deps.forEach((c,i)=>{if(i)prerequisitesRow.append(document.createTextNode('、'));prerequisitesRow.append(link(c.short,'#'+c.topics[0].id));});row.append(prerequisitesRow);}
        const units=el('details',null,'path-units');units.append(el('summary','單元與練習'));
        for(const unit of chapter.topics){
          const qs=stat.qs.filter(q=>q.lesson===unit.id), line=el('div',null,'path-unit');
          const done=qs.length&&qs.every(q=>opts.state.cards[q.id]?.lastScore===1);
          line.append(link(unit.text.replace(/^\d+[.．、]\s*/,''),'#'+unit.id),el('span',done?'獨立答對':qs.some(q=>opts.state.cards[q.id])?'再練習':'未練習','training-small'));
          if(qs.length)line.append(button('練習',()=>opts.startQuestions(qs.map(q=>q.id),'lesson')));
          units.append(line);
        }
        row.append(units);const tasks=workLinks(chapter,opts);if(tasks)row.append(tasks);section.append(row);
      }
      item.append(section);list.append(item);
    }
    container.append(list,el('h3','跨課程工程專題'));
    const cross=el('div',null,'path-projects');
    for(const project of projects){
      const article=el('article',null,'path-project');article.append(el('h4',project.title),el('p',project.deliver));
      const criteria=el('ul');project.checks.forEach(text=>criteria.append(el('li',text)));article.append(criteria);
      const refs=el('p',null,'training-small');refs.append(document.createTextNode('先備章節：'));
      project[opts.data.course].forEach((n,i)=>{const ch=opts.meta.find(c=>c.id===id(n));if(!ch)return;if(i)refs.append(document.createTextNode('、'));refs.append(link(ch.short,'#'+ch.topics[0].id));});article.append(refs);
      const actions=el('div',null,'training-actions');
      const dsaBase=opts.data.course==='dsa'?'':'../data-structures-algorithms-notes/index.html';
      const sdBase=opts.data.course==='sd'?'':'../system-design-notes/index.html';
      if(opts.data.course==='dsa')actions.append(button('寫程式',()=>opts.openWork(project.code)));
      else actions.append(link('寫程式',dsaBase+'?challenge='+project.code+'#engineering-workshop'));
      if(opts.data.course==='sd')actions.append(button('設計與故障演練',()=>opts.openWork('design-'+project.design)));
      else actions.append(link('設計與故障演練',sdBase+'?scenario='+project.design+'#engineering-workshop'));
      const currentId=opts.data.course==='dsa'?project.code:'design-'+project.design;
      const evidence=root.TrainingCore.workEvidence(opts.state,catalogue()).rows.find(row=>row.id===currentId);
      if(evidence?.independent)article.append(el('p','本課程的實作已獨立通過','path-earned'));
      article.append(actions);cross.append(article);
    }
    container.append(cross);
    const advanced=el('section',null,'path-advanced'), cards=el('div',null,'path-advanced-list');
    advanced.append(el('h3','從解題到技術決策'));
    const steps=[
      ['獨立推理','讀完一節後合上教材自己講一遍，改掉一個前提條件，再找出能驗證結果的反例。','閉卷回想','#recall-practice'],
      ['交付工程成果','完成陌生題與可執行專題，清楚說明正確性、效能、失敗情境與修改理由。','工程實戰',opts.data.course==='dsa'?'#transfer-lab':'../data-structures-algorithms-notes/index.html#transfer-lab'],
      ['帶領跨團隊決策','用 RFC 比較替代方案，通盤處理事故、資料遷移、成本與組織取捨，交出經得起評審追問的作品。','Principal Engineer',opts.data.course==='sd'?'#principal-lab':'../system-design-notes/index.html#principal-lab']
    ];
    for(const [title,description,label,href] of steps){const item=el('article');item.append(el('h4',title),el('p',description),link(label,href));cards.append(item);}
    advanced.append(cards);container.append(advanced);
  }
  root.LearningPath={mount,recommend,catalogue,prerequisites,phases,projects};
})(window);

/* A portable progress file can live in the learner's existing synced folder. */
(function () {
  'use strict';
  function mount() {
    const controls=document.getElementById('course-sync-controls'), status=document.getElementById('course-sync-status');
    if(!controls||!window.showOpenFilePicker||!window.showSaveFilePicker)return;
    controls.replaceChildren();
    const course=window.CoursePractice.course;
    let handle=null, busy=false;
    const say=text=>{status.textContent=text;};
    try {const notice=sessionStorage.getItem(course+'-sync-notice');if(notice){say(notice);sessionStorage.removeItem(course+'-sync-notice');}} catch (_) {}
    const actions=document.createElement('div');actions.className='training-actions';
    const add=(name,run)=>{const b=document.createElement('button');b.type='button';b.className='small-button';b.textContent=name;b.addEventListener('click',run);actions.append(b);return b;};
    const types=[{description:'學習進度',accept:{'application/json':['.json']}}];
    async function remember(value) {
      try {
        const db=await new Promise((resolve,reject)=>{const req=indexedDB.open('course-progress-files',1);req.onupgradeneeded=()=>req.result.createObjectStore('files');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
        const tx=db.transaction('files',value?'readwrite':'readonly'), store=tx.objectStore('files');
        const req=value?store.put(value,course):store.get(course);
        const result=await new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
        db.close();return result;
      } catch (_) {return null;}
    }
    async function sync(picked) {
      if(busy)return;busy=true;
      [...actions.children].forEach(b=>b.disabled=true);
      try {
        handle=picked||handle;
        if(!handle)return;
        if(handle.queryPermission && await handle.queryPermission({mode:'readwrite'})!=='granted' && await handle.requestPermission({mode:'readwrite'})!=='granted') {say('尚未取得檔案寫入權限。');return;}
        const file=await handle.getFile(), raw=await file.text();
        const local=window.CourseTraining.buildBundle();
        let merged=local;
        if(raw.trim()) {
          const remote=JSON.parse(raw);
          if(remote.format!=='course-learning-progress'||remote.version!==1||remote.course!==course)throw new Error('請選擇這份課程的進度檔。');
          merged=window.CourseTraining.mergeBundle(local,remote);
        }
        const sameWork=(a,b)=>JSON.stringify(a.training)===JSON.stringify(b.training)&&JSON.stringify(a.storage)===JSON.stringify(b.storage);
        let saved=null;
        for(let pass=0;pass<3;pass++) {
          const writable=await handle.createWritable();
          try {await writable.write(JSON.stringify(merged,null,2));await writable.close();}
          catch(error){await writable.abort?.().catch(()=>{});throw error;}
          saved=merged;
          const latest=window.CourseTraining.mergeBundle(window.CourseTraining.buildBundle(),saved);
          if(sameWork(saved,latest)) break;
          merged=latest;
        }
        await remember(handle);
        const latest=window.CourseTraining.mergeBundle(window.CourseTraining.buildBundle(),saved);
        const message=sameWork(saved,latest)?'已同步到 '+handle.name+'。':'同步期間有新的修改，目前已先留在本機；再按一次「同步進度」就能寫入檔案。';
        say(message);
        if(raw.trim()) {try{sessionStorage.setItem(course+'-sync-notice',message);}catch(_){}window.CourseTraining.applyBundle(latest);}
      } catch(error){if(error.name!=='AbortError')say('同步未完成：'+error.message);}
      finally {busy=false;[...actions.children].forEach(b=>b.disabled=false);again.disabled=!handle;}
    }
    add('建立同步檔',async()=>{try{await sync(await showSaveFilePicker({suggestedName:course+'-learning-progress.json',types}));}catch(error){if(error.name!=='AbortError')say(error.message);}});
    add('選擇同步檔',async()=>{try{const [picked]=await showOpenFilePicker({types,multiple:false});await sync(picked);}catch(error){if(error.name!=='AbortError')say(error.message);}});
    const again=add('同步進度',()=>sync());again.disabled=true;
    const explanation=document.createElement('p');explanation.textContent='你也可以把同步檔放在常用的雲端資料夾裡；換台裝置時挑同一份檔案，再按一次「同步進度」就能接上。';
    controls.append(explanation,actions);
    remember().then(saved=>{if(saved){handle=saved;again.disabled=false;if(!status.textContent)say('同步檔：'+saved.name);}});
  }
  window.CourseSync={mount};
})();

/* Applied design cases. Numerical rates and prices are explicit exercise assumptions. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.DesignScenarios=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const n=(key,label,value,min,max,step=1)=>({key,label,value,min,max,step});
const o=(key,label,value,options)=>({key,label,value,options:options.map(x=>({value:x[0],label:x[1]}))});
const m=(label,value,unit)=>({label,value,unit});
const fmt=x=>Number.isFinite(x)?Number(x.toFixed(2)).toLocaleString('en-US'):'容量不足';
const c=(id,label,pass,actual,target,fix,lesson)=>({id,label,pass:!!pass,actual:String(actual),target,fix,lesson});
const alive=(count,stage,domains=3)=>stage==='failure'?count-Math.ceil(count/domains):count;
const rate=(stage,base,peak)=>stage==='normal'?base:peak;
const budget=(cost,limit)=>c('budget','每月預算',cost<=limit,'$'+fmt(cost),'≤ $'+fmt(limit),'對照故障後所需的容量與單位成本，砍掉對實際吞吐量沒有幫助的資源。','ch02-maintainability-security-cost');
const cap=(load,capacity,lesson='ch11-scale-consumption')=>c('capacity','吞吐量餘裕',load<=capacity*.8,fmt(load)+' / '+fmt(capacity),'利用率 ≤ 80%','從尖峰負載反推所需的存活資源，至少預留 20% 餘裕。',lesson);
const binary=(id,label,value,fix,lesson)=>c(id,label,value===1,value===1?'已配置':'需補齊','已配置',fix,lesson);
const sources={
 kafka:[{title:'Apache Kafka：傳遞語意與分區',url:'https://kafka.apache.org/design/'}],
 yjs:[{title:'Yjs：可交換、可重複套用的文件更新',url:'https://docs.yjs.dev/api/document-updates'}],
 postgres:[{title:'PostgreSQL：交易隔離',url:'https://www.postgresql.org/docs/current/transaction-iso.html'},{title:'PostgreSQL：資料列鎖',url:'https://www.postgresql.org/docs/current/explicit-locking.html'}],
 stripe:[{title:'Stripe：冪等請求',url:'https://docs.stripe.com/api/idempotent_requests'}],
 webhook:[{title:'Stripe：Webhook 重送、亂序與快速回應',url:'https://docs.stripe.com/webhooks'}],
 search:[{title:'Elasticsearch：索引 refresh 與可搜尋時間',url:'https://www.elastic.co/guide/en/elasticsearch/reference/8.19/near-real-time.html'}],
 redis:[{title:'Redis：原子計數與限流',url:'https://redis.io/docs/latest/commands/incr/'}],
 metrics:[{title:'Prometheus：標籤基數與資源成本',url:'https://prometheus.io/docs/practices/instrumentation/'}],
 cron:[{title:'Kubernetes：CronJob 排程與冪等工作',url:'https://kubernetes.io/docs/concepts/workloads/controllers/cron-jobs/'}],
 geo:[{title:'PostGIS：ST_DWithin 與距離單位',url:'https://postgis.net/docs/ST_DWithin.html'}],
 upload:[{title:'Amazon S3：分段上傳與續傳',url:'https://docs.aws.amazon.com/AmazonS3/latest/userguide/mpuoverview.html'}],
 video:[{title:'Apple：HTTP Live Streaming',url:'https://developer.apple.com/documentation/http-live-streaming'}]
};
const scenarios=[
{
 id:'chat',title:'二十萬人在線，聊天訊息不漏接',category:'即時產品',chapter:'chapter-04',lesson:'c04-acknowledgment',skill:'訊息順序與恢復',minutes:30,
 brief:'平常有 10 萬人在線、每秒產生 4,000 則訊息；尖峰會拉到 20 萬人、每秒 12,000 則。同一個聊天室裡的訊息必須照順序顯示，斷線重連後能從已讀游標補收，而且就算掉了一個 AZ 也要能繼續聊天。',
 assumptions:'每台 Gateway 可承載 25,000 條連線，每台訊息服務節點可處理每秒 5,000 則訊息；三個 AZ 平均部署，單一故障最多損失一個區。費用方面，Gateway 每月 $45、訊息節點 $80，持久儲存與游標共 $120；每月總預算為 $1,500。',
 fields:[n('gateways','Gateway 數',4,1,40),n('nodes','訊息節點',2,1,24),o('sequence','聊天室排序',0,[[0,'依客戶端時鐘排序'],[1,'同聊天室固定分區，由伺服器給序號']]),o('ack','送達 ACK',0,[[0,'寫進記憶體就回 ACK'],[1,'寫入持久儲存並提交後再回 ACK']]),o('resume','重新連線',0,[[0,'重連後只收新訊息'],[1,'依游標補收並用 message_id 去重']])],
 reference:{gateways:14,nodes:6,sequence:1,ack:1,resume:1},
 architecture:v=>['WebSocket × '+v.gateways,'房間路由','訊息節點 × '+v.nodes,v.ack?'持久日誌／ACK':'記憶體 ACK',v.resume?'游標補收':'即時推播'],
 notes:['列出 message_id、room_id、sequence 與 resume_cursor 的 API 契約。','如果兩台裝置的時鐘相差 5 分鐘，而且又重送了同一則訊息，預期畫面上會呈現什麼順序？','熱門聊天室只靠單一分區撐不住時，要怎麼維持訊息順序同時擴充讀取廣播？'],sources:sources.kafka,
 run(v,s){const connections=rate(s,100000,200000),load=rate(s,4000,12000),g=alive(v.gateways,s),capacity=alive(v.nodes,s)*5000,cost=v.gateways*45+v.nodes*80+120;
 return{metrics:[m('在線連線',connections,'條'),m('可承載連線',g*25000,'條'),m('訊息速率',load,'則/s'),m('訊息處理容量',capacity,'則/s'),m('每月成本',cost,'USD')],checks:[c('connections','連線容量',connections<=g*25000,connections+' 條',g*25000+' 條','為重連風暴預留跨 AZ 的 Gateway 容量。','c08-large-push'),cap(load,capacity),binary('sequence','房間內順序',v.sequence,'在同一房間的有序分區產生序號；各房間之間各自推進。','c04-acknowledgment'),binary('ack','接受後可恢復',v.ack,'等到持久儲存提交成功再回 ACK，斷線重送時沿用原本的訊息 ID。','ch09-delivery-guarantees'),binary('resume','補收與去重',v.resume,'伺服器端依游標補送遺漏訊息，客戶端再依訊息 ID 合併去重。','ch09-consumer-offsets'),budget(cost,1500)],formula:'存活節點 = 節點數 − ceil(節點數 / 3)；連線數與訊息吞吐量分開驗算。'};}
},
{
 id:'feed',title:'名人發文時，動態牆維持即時',category:'內容產品',chapter:'chapter-08',lesson:'c04-messaging-patterns',skill:'讀寫放大',minutes:30,
 brief:'平常每秒有 200 篇一般貼文、3,000 次動態牆讀取；尖峰會來到 600 篇、10,000 次讀取。一般作者平均有 200 位追蹤者，尖峰時段還有一位百萬追蹤者的名人每秒發一篇文。整體動態牆必須在 200 ms 內回應。',
 assumptions:'Fanout worker 每秒可寫入 50,000 份收件匣，讀取節點每秒可處理 1,000 個 requests。採用混合模式時只會預先 fanout 一般作者，名人貼文改在讀取時合併（會增加 30 ms）。延遲模型為 20 + 合併時間 + 20 / (1 − 讀取利用率) ms。Worker 每月 $70、讀取節點 $35、儲存 $200，每月預算 $1,600。',
 fields:[n('workers','Fanout workers',2,1,40),n('readers','讀取節點',5,1,60),o('fanout','動態牆策略',0,[[0,'全部寫入每位追蹤者收件匣'],[1,'一般作者預寫，名人改在讀取時合併']]),o('cursor','分頁游標',0,[[0,'以可變的 offset 分頁'],[1,'採用穩定的時間與貼文 ID 游標']]),n('ttl','刪除傳播期限（秒）',120,1,300)],
 reference:{workers:6,readers:21,fanout:1,cursor:1,ttl:10},
 architecture:v=>['發文日誌',v.fanout?'普通／名人分流':'全量 Fanout','Workers × '+v.workers,'收件匣與作者時間軸','讀取合併 × '+v.readers],
 notes:['從名人發文的案例推導寫入放大效應，說明混合策略的切換門檻該怎麼訂。','使用者滑到第二頁時剛好有新貼文插進來，游標要怎麼設計才不會重複或漏掉貼文？','當刪文事件遇到同步落後的副本時，回應層要怎麼擋掉已經刪除的舊內容？'],sources:sources.kafka,
 run(v,s){const posts=rate(s,200,600),reads=rate(s,3000,10000),writes=posts*200+(s==='normal'||v.fanout?0:1000000),wc=alive(v.workers,s)*50000,rc=alive(v.readers,s)*1000,u=reads/rc,latency=u<1?20+(v.fanout?30:0)+20/(1-u):Infinity,cost=v.workers*70+v.readers*35+200;
 return{metrics:[m('收件匣寫入',writes,'份/s'),m('存活寫入容量',wc,'份/s'),m('讀取利用率',u*100,'%'),m('回應估計',latency,'ms'),m('每月成本',cost,'USD')],checks:[cap(writes,wc),c('latency','動態牆回應',latency<=200,fmt(latency)+' ms','≤ 200 ms','把寫入 Fanout 跟讀取服務分開擴充；名人貼文改在讀取時合併，避開爆量的預寫壓力。','c04-messaging-patterns'),binary('cursor','分頁穩定',v.cursor,'游標要包含不可變的排序欄位跟唯一 ID，並把同分時的排序規則定死。','c07-index'),c('deletion','刪除生效',v.ttl<=10,v.ttl+' 秒','≤ 10 秒','撤銷事件一面非同步更新收件匣，讀取端在組裝回應前也要再確認一次目前的可見狀態。','c05-metadata-cache'),budget(cost,1600)],formula:'寫入量 = 一般貼文率 × 200 +（全量 fanout 時的名人追蹤數）；讀取與寫入各有獨立容量。'};}
},
{
 id:'collab',title:'離線共同編輯後，內容仍能合併',category:'即時產品',chapter:'chapter-09',lesson:'c09-vector-clocks',skill:'並行更新與衝突',minutes:35,
 brief:'平常每秒 2,000 次編輯，尖峰會衝到每秒 6,000 次；使用者離線兩分鐘後也能重新連線同步。線上編輯要在 150 ms 內廣播給協作者，服務重啟後也得在兩秒內恢復文件狀態。',
 assumptions:'每台節點每秒可處理 1,500 次編輯，跨三個 AZ 部署。廣播延遲模型為「批次等待時間 + 15 / (1 − 利用率) ms」。重播每筆操作耗時 0.03 ms，載入基礎快照固定花 200 ms。每台節點每月 $80，快照成本為 $600,000 / 快照間隔操作數；每月預算 $1,400。',
 fields:[n('nodes','協作節點',4,1,40),n('batch','批次等待（ms）',120,10,200,10),n('snapshot','快照間隔（操作數）',100000,1000,200000,1000),o('merge','並行修改',0,[[0,'整份文件最後寫入者直接覆蓋'],[1,'具備版本轉換的 OT'],[2,'具備穩定操作 ID 的 CRDT']]),o('persist','操作保存',0,[[0,'只暫存在連線記憶體中'],[1,'寫入持久操作日誌並記錄續傳游標']])],
 reference:{nodes:12,batch:40,snapshot:10000,merge:2,persist:1},
 architecture:v=>['本機編輯／離線佇列',v.merge===2?'CRDT 合併':v.merge===1?'OT 轉換':'整份覆寫','協作節點 × '+v.nodes,'操作日誌','快照每 '+v.snapshot+' 次'],
 notes:['舉一個兩個人同時在同一個位置插入文字的例子，列清楚因果順序與穩定識別怎麼運作。','如果選 OT，說明伺服器版本號與離線變更的轉換流程；如果選 CRDT，說明刪除標記（tombstone）的處理與壓縮時機。','快照跟後續的操作日誌必須從哪個版本號銜接，才不會發生遺漏或重複套用？'],sources:sources.yjs,
 run(v,s){const load=rate(s,2000,6000),capacity=alive(v.nodes,s)*1500,u=load/capacity,latency=u<1?v.batch+15/(1-u):Infinity,recovery=200+v.snapshot*.03,cost=v.nodes*80+600000/v.snapshot;
 return{metrics:[m('編輯流量',load,'ops/s'),m('存活容量',capacity,'ops/s'),m('廣播估計',latency,'ms'),m('文件恢復',recovery,'ms'),m('每月成本',cost,'USD')],checks:[cap(load,capacity),c('latency','編輯廣播',latency<=150,fmt(latency)+' ms','≤ 150 ms','縮短批次等待時間，並保留足夠的運算餘裕。','ch10-batching'),c('recovery','兩秒內恢復',recovery<=2000,fmt(recovery)+' ms','≤ 2,000 ms','縮短快照間隔，並保留快照時間點之後的操作日誌。','c07-log'),c('merge','並行編輯可合併',v.merge===1||v.merge===2,v.merge===0?'整份覆寫':v.merge===1?'OT':'CRDT','OT 或 CRDT','先定好並行操作的合併規則，離線期間的更新也必須保留因果資訊。','c09-vector-clocks'),binary('persist','重啟後操作可恢復',v.persist,'先寫入持久操作日誌再回覆確認，斷線重連時用游標續傳。','ch09-consumer-offsets'),budget(cost,1400)],formula:'廣播延遲 = batch + 15 / (1 − utilization)；恢復時間 = 200 + 快照間隔 × 0.03 ms。'};}
},
{
 id:'search',title:'商品上架後三十秒內可搜尋',category:'內容產品',chapter:'chapter-07',lesson:'c07-index',skill:'索引與資料新鮮度',minutes:30,
 brief:'商品總數 6,000 萬筆；平常每秒 200 次查詢，尖峰來到 1,200 queries/s。搜尋回應要壓在 150 ms 內，商品異動後 30 秒內就要搜得到；若商品被刪除或權限遭撤銷，回應層必須立刻攔截。',
 assumptions:'每個 shard copy 可服務 1,000 queries/s，每次查詢都會 fanout 到全部 shards。單次執行時間為 12 + 每 shard 文件數 × 0.000002 ms。故障時每個 shard 會少一份 copy，且索引管線會額外落後 20 秒。每份 shard copy 每月 $80，總預算 $1,800。',
 fields:[n('shards','Primary shards',2,1,24),n('copies','每 shard copies',2,1,5),n('refresh','Refresh 間隔（秒）',30,1,60),o('acl','回應前權限檢查',0,[[0,'信任舊索引權限'],[1,'核對目前權限與撤銷表']]),o('version','索引更新順序',0,[[0,'依抵達順序覆寫'],[1,'拒絕較舊來源版本']])],
 reference:{shards:6,copies:3,refresh:5,acl:1,version:1},
 architecture:v=>['查詢／權限','Scatter 到 '+v.shards+' shards','每 shard '+v.copies+' copies','結果合併','目前可見性過濾'],
 notes:['設計 source_version 與 tombstone 欄位，並說明當舊的更新事件重送時，哪些文件狀態必須保留下來？','增加 shards 數量會怎麼同時影響掃描範圍、fanout 成本與索引維護負擔？','寫入 ACK、資料持久性（durability）與「可被搜尋到」的時間點，各自是由哪個事件決定的？'],sources:sources.search,
 run(v,s){const q=rate(s,200,1200),copies=v.copies-(s==='failure'?1:0),capacity=copies*1000,u=q/capacity,latency=u<1?(12+60000000/v.shards*.000002)/(1-u):Infinity,lag=v.refresh+(s==='failure'?20:0),cost=v.shards*v.copies*80;
 return{metrics:[m('每 shard 查詢',q,'queries/s'),m('每 shard 存活容量',capacity,'queries/s'),m('回應估計',latency,'ms'),m('可搜尋延遲',lag,'秒'),m('每月成本',cost,'USD')],checks:[cap(q,capacity),c('latency','搜尋回應',latency<=150,fmt(latency)+' ms','≤ 150 ms','衡量一下是要多切 shards 來減少單份掃描量，還是多加 copies 來分擔查詢流量，挑成本效益較好的做法。','c07-index'),c('freshness','索引新鮮度',lag<=30,lag+' 秒','≤ 30 秒','把 CDC 落後的時間跟索引 refresh 的等待時間一起算進時效預算裡。','c09-saga-outbox-cdc'),binary('acl','撤銷即時生效',v.acl,'回傳結果前先查一遍最新的 ACL 與撤銷表，過濾掉沒權限的項目再輸出。','c16-rbac-abac'),binary('version','舊事件不覆蓋新資料',v.version,'寫入前先比對來源版本號，拒絕較舊的事件；刪除操作也要共用同一套版本序列。','c04-schema-evolution'),budget(cost,1800)],formula:'每次查詢都會發散到每個 shard；單 shard 的利用率是依存活的 copies 計算，所以單純增加 shards 並不會降低每個 shard 收到的 QPS。'};}
},
{
 id:'pipeline',title:'資料管線重啟後不重複計入營收',category:'資料平台',chapter:'chapter-09',lesson:'ch09-consumer-offsets',skill:'串流處理語意',minutes:35,
 brief:'平常每秒 10,000 筆事件，尖峰來到 30,000 events/s，且故障階段會停頓 60 秒。資料允許最多晚到 120 秒；服務恢復後必須在兩分鐘內追平積壓，最重要的是，營收總額絕不能因為重播而重複計算。',
 assumptions:'每個 worker 每秒處理 8,000 筆事件，故障時會失去三分之一的 worker。恢復期間平時新流量仍維持每秒 10,000 筆，追平時間 = 停頓累積量 / (存活吞吐量 − 平時流量)。每個 worker 每月 $80，日誌每保留一分鐘多 $10；每月預算 $1,300。',
 fields:[n('workers','Workers',3,1,32),n('retention','日誌保留（分鐘）',2,1,120),n('lateness','允許晚到（秒）',30,0,600,10),n('batch','輸出批次（秒）',30,1,60),o('atomic','結果與消費進度',0,[[0,'先提交 offset，稍後更新總額'],[1,'同一交易提交結果與 offset，外部寫入依事件 ID 去重']])],
 reference:{workers:9,retention:30,lateness:120,batch:5,atomic:1},
 architecture:v=>['事件／事件時間','持久日誌 '+v.retention+' 分鐘','Workers × '+v.workers,'Watermark '+v.lateness+' 秒','交易式結果與 offset'],
 notes:['列出「計算結果已經提交成功，但 ACK 卻遺失」時的復原步驟。','晚到 119 秒跟晚到 121 秒的事件分別會走哪條處理路徑？已經發布出去的結果要怎麼修正？','如果輸出目標換成不支援交易的外部 API，要靠哪個穩定識別欄位來做去重？'],sources:sources.kafka,
 run(v,s){const load=rate(s,10000,30000),capacity=alive(v.workers,s)*8000,backlog=s==='failure'?load*60:Math.max(0,load-capacity)*60,drain=backlog===0?0:capacity>10000?backlog/(capacity-10000):Infinity,freshness=v.lateness+v.batch+drain,cost=v.workers*80+v.retention*10;
 return{metrics:[m('輸入流量',load,'events/s'),m('存活吞吐量',capacity,'events/s'),m('恢復積壓',backlog,'events'),m('追平時間',drain,'秒'),m('結果延遲上界',freshness,'秒'),m('每月成本',cost,'USD')],checks:[cap(load,capacity),c('recovery','兩分鐘內追平',drain<=120,fmt(drain)+' 秒','≤ 120 秒','計算追平時間時，記得先從存活總吞吐量扣掉持續進來的新流量，再用淨吞吐量來估算。','c06-queue'),c('late','晚到資料可納入',v.lateness>=120,v.lateness+' 秒','≥ 120 秒','Watermark 必須涵蓋題目允許的晚到時間；超過期限才到的資料則走延遲修正流程。','c07-time-series'),c('retention','日誌覆蓋恢復窗口',v.retention*60>=60+drain+v.lateness,v.retention*60+' 秒','≥ '+fmt(60+drain+v.lateness)+' 秒','日誌保留時間至少要涵蓋停頓、追平與晚到窗口所需的全部事件。','ch09-consumer-offsets'),c('freshness','結果時效',freshness<=240,fmt(freshness)+' 秒','≤ 240 秒','在晚到窗口、批次等待時間與恢復吞吐量之間取得平衡。','ch10-batching'),binary('atomic','重播不重複計入',v.atomic,'把計算結果與 offset 放進同一個交易原子提交；寫往跨系統的外部副作用則靠事件識別去重。','ch09-delivery-guarantees'),budget(cost,1300)],formula:'故障積壓 = 尖峰到達率 × 60；追平時間是拿存活總容量減去持續湧入的新流量來算。'};}
},
{
 id:'video',title:'直播尖峰時，來源站不被打垮',category:'內容產品',chapter:'chapter-08',lesson:'c08-cdn',skill:'頻寬與快取設計',minutes:30,
 brief:'直播平常有 10,000 人同時觀看，尖峰衝到 50,000 人，平均串流位元率至少要維持 4 Mbps。端到端延遲不能超過 10 秒，而且就算掉了一半的來源站，觀眾還是要能正常播放。',
 assumptions:'每台來源站可提供 4 Gbps 頻寬，且須保留 25% 安全餘裕。直播延遲以 3 個 segment 長度加上故障切換 1 秒估算。每台來源站每月 $150；月流量以平常觀看人數估算，每 GB $0.008 為本題報價基準，每月總預算 $120,000。',
 fields:[n('origins','來源站數',2,2,20,2),n('hit','CDN 命中率（%）',90,0,99),n('bitrate','平均串流（Mbps）',4,1,8),n('segment','Segment 長度（秒）',6,1,10),o('adaptive','播放器',0,[[0,'固定 bitrate 與來源'],[1,'自適應 bitrate 與來源切換']])],
 reference:{origins:4,hit:98,bitrate:4,segment:2,adaptive:1},
 architecture:v=>['編碼輸出 '+v.bitrate+' Mbps','Segment '+v.segment+' 秒','來源 × '+v.origins,'CDN '+v.hit+'%','播放器'],
 notes:['用 bitrate 推算總 egress 與回源頻寬，確認過程中 Mbps、Gbps 與 GB 的單位換算沒出錯。','如果 CDN 命中率突然掉到 90%，你會優先啟用哪個降級手段來保護來源站？','把 Segment 切得太短，對請求數量、快取效率與播放端延遲分別會帶來什麼影響？'],sources:sources.video,
 run(v,s){const viewers=rate(s,10000,50000),total=viewers*v.bitrate/1000,origin=total*(1-v.hit/100),capacity=alive(v.origins,s,2)*4,latency=3*v.segment+(s==='failure'?1:0),gb=10000*v.bitrate/8*86400*30/1000,cost=gb*.008+v.origins*150;
 return{metrics:[m('觀眾',viewers,'人'),m('總 egress',total,'Gbps'),m('回源頻寬',origin,'Gbps'),m('來源容量',capacity,'Gbps'),m('直播延遲',latency,'秒'),m('每月成本',cost,'USD')],checks:[c('origin','回源餘裕',origin<=capacity*.75,fmt(origin)+' Gbps','≤ '+fmt(capacity*.75)+' Gbps','用故障後存活的來源站數量，搭配較保守的快取命中率重算一次回源頻寬。','c08-cdn'),c('quality','觀看品質',v.bitrate>=4,v.bitrate+' Mbps','≥ 4 Mbps','維持題目要求的畫質底線，同時透過自適應階梯照顧網速較慢的觀眾。','c08-video-http'),c('latency','直播時效',latency<=10,latency+' 秒','≤ 10 秒','縮短 segment 長度，並實際量測播放器的緩衝區與切換等待時間。','c08-video-http'),binary('player','來源失效可切換',v.adaptive,'播放器依當下頻寬自動切換 rendition，當來源站逾時就立刻切到其他可用端點。','ch03-regions-zones-datacenters-racks-servers'),budget(cost,120000)],formula:'總 Gbps = 觀看人數 × Mbps / 1000；回源頻寬 = 總頻寬 × (1 − hit)。月流量以十進位 GB 計算。'};}
},
{
 id:'filesync',title:'大檔續傳與多裝置衝突',category:'即時產品',chapter:'chapter-07',lesson:'c07-mvcc-isolation',skill:'版本與資料同步',minutes:30,
 brief:'平常每秒 200 次上傳，尖峰 600 uploads/s，平均檔案大小 20 MiB。某個分段上傳失敗時只能重傳該段；兩台裝置同時修改同一份檔案時必須保留衝突版本，而且檔案還沒完整上傳前，不能讓其他人看到半成品。',
 assumptions:'每台上傳節點處理量為 2,000 MiB/s，故障時會失去三分之一節點。分段大小會決定單次重傳的資料量，題目要求上限為 8 MiB。每節點每月 $80，儲存與 metadata 費用 $300，每月預算 $1,500。',
 fields:[n('nodes','上傳節點',4,1,40),n('part','分段大小（MiB）',20,1,32),o('resume','上傳續傳',0,[[0,'失敗後重傳整份'],[1,'依 upload_id 與 part_number 續傳']]),o('version','更新條件',0,[[0,'較晚抵達直接覆寫'],[1,'比對預期版本，衝突另存']]),o('publish','發布新版本',0,[[0,'每收到一段就更新目錄'],[1,'所有分段完成後原子更新 manifest']])],
 reference:{nodes:12,part:8,resume:1,version:1,publish:1},
 architecture:v=>['上傳工作階段','分段 '+v.part+' MiB','上傳節點 × '+v.nodes,'完成版本 manifest','條件式更新目錄'],
 notes:['當「完成上傳」的 API 請求重送時，伺服器怎麼直接回傳同一版結果，而不會多建出第二份檔案？','寫出 base_version 不符合時的衝突回應格式，以及把兩個版本都保留下來的處理流程。','如果使用者在中途取消上傳，系統要如何安全回收那些還沒組裝的分段？'],sources:sources.upload,
 run(v,s){const load=rate(s,200,600)*20,capacity=alive(v.nodes,s)*2000,retry=v.resume?Math.min(v.part,20):20,cost=v.nodes*80+300;
 return{metrics:[m('上傳流量',load,'MiB/s'),m('存活吞吐量',capacity,'MiB/s'),m('單次重傳',retry,'MiB'),m('每月成本',cost,'USD')],checks:[cap(load,capacity),c('retry','重傳量',retry<=8,retry+' MiB','≤ 8 MiB','採用可續傳的分段工作階段，把單次失敗需要重傳的資料量壓下來。','c04-network-protocols'),binary('version','並行修改保留',v.version,'更新目錄時必須檢查版本條件，一旦發現版本不符就把衝突內容另存一份。','c07-mvcc-isolation'),binary('publish','完整版本才可見',v.publish,'等所有分段都上傳完成再原子更新 manifest，讀取端永遠只依已提交的版本下載。','ch02-consistency'),budget(cost,1500)],formula:'輸入 MiB/s = uploads/s × 20；續傳模式單次失敗只重傳一段，整檔模式得重傳全部 20 MiB。'};}
},
{
 id:'rate-limit',title:'跨節點 API 配額與突發流量',category:'平台服務',chapter:'chapter-12',lesson:'c12-rate-limiting',skill:'過載控制',minutes:25,
 brief:'每個租戶的穩定配額為 100 req/s，並允許額外突發 200 次請求。系統平常總流量為 5,000 req/s，尖峰來到 20,000 req/s；即使單一租戶惡意灌入每秒 5,000 次請求，也不能拖垮其他租戶的可用容量。',
 assumptions:'每台配額節點每秒可做 10,000 次原子判定，跨三個 AZ 部署。Token bucket 最多放行 rate × 秒數 + burst；如果讓四台 Gateway 各自獨立計算完整配額，實際放行上限就會放大成四倍。每節點每月 $80，其餘固定成本 $100；每月預算 $900。',
 fields:[n('nodes','配額節點',2,1,24),n('rate','每租戶補充速率',100,10,500,10),n('burst','每租戶桶容量',1000,10,2000,10),o('scope','配額範圍',0,[[0,'每個 Gateway 各自完整配額'],[1,'共享原子計數或不重疊額度租約']]),o('failure','配額服務故障',0,[[0,'全量放行'],[1,'使用有界租約，耗盡後回 429']])],
 reference:{nodes:6,rate:100,burst:200,scope:1,failure:1},
 architecture:v=>['租戶 API Key','Gateway','原子配額 × '+v.nodes,'每秒 '+v.rate+'／突發 '+v.burst,'允許或 429'],
 notes:['畫出兩個 Gateway 同時來搶最後一枚 token 時的執行順序。','如果採用本地額度租約，推導一下所有節點手上未使用額度的總和上限。','區分「單一租戶配額」、「全服務入場上限」與「下游依賴逾時」這三種保護機制的觸發時機。'],sources:sources.redis,
 run(v,s){const load=rate(s,5000,20000),capacity=alive(v.nodes,s)*10000,factor=v.scope?1:4,maxSecond=(v.rate+v.burst)*factor,cost=v.nodes*80+100;
 return{metrics:[m('全域判定流量',load,'checks/s'),m('存活判定容量',capacity,'checks/s'),m('單租戶首秒上限',maxSecond,'requests'),m('穩定租戶額度',v.rate*factor,'req/s'),m('每月成本',cost,'USD')],checks:[cap(load,capacity),c('rate','穩定配額',v.rate*factor===100,v.rate*factor+' req/s','= 100 req/s','配額必須跨 Gateway 共享計算，並守住產品承諾的穩定速率。','c12-rate-limiting'),c('burst','突發額度',v.burst===200&&maxSecond===300,maxSecond+' 次／首秒','= 300 次','桶子初始可用 200 次，加上第一秒補充的 100 次，首秒上限就是 300 次。','c12-rate-limiting'),binary('atomic','並行判定原子化',v.scope,'讀取、扣減額度與更新到期時間必須原子完成，或者改用互不重疊的額度租約。','c05-deduplication-cache'),binary('failure','故障時有界放行',v.failure,'當配額服務失效時，只能用租約剩下的額度放行，超額就回傳 429 並附上 Retry-After。','c12-load-shedding'),budget(cost,900)],formula:'單租戶首秒上限 = (rate + burst) × 獨立完整額度數。穩定速率與突發額度分開驗收。'};}
},
{
 id:'ticketing',title:'開賣瞬間，最後一張票只賣一次',category:'交易系統',chapter:'chapter-07',lesson:'c07-mvcc-isolation',skill:'交易與競爭條件',minutes:35,
 brief:'平常每秒 100 次保留座位請求，開賣尖峰會暴衝到 2,000 req/s。10,000 張票的尖峰佇列必須在五分鐘內消化完畢；每個座位只能有一位有效持有者，且買家最晚要在四分鐘內完成付款。',
 assumptions:'每個交易 shard 每秒可處理 800 筆保留請求；故障時每組三副本會剩兩份，有效吞吐量降為 70%。尖峰持續 60 秒，之後平時新流量維持每秒 100 筆。每組三副本 shard 每月 $240，排隊入口 $200，每月預算 $1,800。',
 fields:[n('shards','交易 shards',1,1,12),n('hold','座位保留（秒）',120,30,600,30),o('transaction','座位更新',0,[[0,'先讀剩餘，再無條件寫入'],[1,'條件式交易：空位或未過期擁有者']]),o('fence','逾時付款回來時',0,[[0,'仍把座位交給舊付款者'],[1,'核對 reservation_id 與版本，過期退款']]),o('admission','排隊入口',0,[[0,'直接壓向資料庫'],[1,'有界持久等待室與重試游標']])],
 reference:{shards:5,hold:300,transaction:1,fence:1,admission:1},
 architecture:v=>['等待室','座位路由','交易 shard × '+v.shards,'保留 '+v.hold+' 秒','付款核對版本'],
 notes:['假設兩個交易同時讀到最後一張空票，指出流程中哪一步能確保只有一個人搶到。','如果買家的保留期限過了、座位也轉賣給別人，這時舊的付款成功通知才回來，系統要怎麼做補償？','單一熱門座位的鎖競爭問題，跟整體系統切了幾個 shards 有什麼關聯？'],sources:sources.postgres,
 run(v,s){const load=rate(s,100,2000),capacity=v.shards*800*(s==='failure'?.7:1),backlog=Math.max(0,load-capacity)*60,drain=backlog===0?0:capacity>100?backlog/(capacity-100):Infinity,cost=v.shards*240+200;
 return{metrics:[m('保留流量',load,'req/s'),m('交易吞吐量',capacity,'req/s'),m('尖峰積壓',backlog,'筆'),m('追平時間',drain,'秒'),m('每月成本',cost,'USD')],checks:[cap(load,capacity),c('drain','五分鐘內追平',drain<=300,fmt(drain)+' 秒','≤ 300 秒','用等待室控管入場流量，並拉高交易吞吐量，讓淨處理速率能把積壓消化掉。','c06-queue'),c('hold','付款保留期限',v.hold>=240&&v.hold<=300,v.hold+' 秒','240–300 秒','保留時間要涵蓋四分鐘付款期限，同時確保未付款的座位能在五分鐘內釋回。','ch09-timeouts'),binary('transaction','座位不重賣',v.transaction,'在同一個交易裡檢查並修改座位狀態，讓搶輸的請求直接收到「已售出」。','c07-mvcc-isolation'),binary('fence','舊付款不搶新座位',v.fence,'收到付款完成事件時要核對目前的保留 ID 與版本號，已過期的就直接進入退款補償。','c09-saga-outbox-cdc'),binary('admission','入口可控',v.admission,'用等待室記住排隊順位，滿載時回傳可恢復的排隊狀態或明確拒絕，不要直接打穿資料庫。','c12-system-overload'),budget(cost,1800)],formula:'尖峰積壓 = max(0, 到達率 − 吞吐量) × 60；計算追平時間時需扣除每秒 100 筆新請求。'};}
},
{
 id:'payments',title:'轉帳逾時後，帳本仍然對得起來',category:'交易系統',chapter:'chapter-09',lesson:'c09-saga-outbox-cdc',skill:'帳本與冪等',minutes:35,
 brief:'平常每秒 100 筆轉帳，尖峰 400 筆／秒，且任何一次請求回應都可能逾時並被客戶端重送。每筆轉帳的借貸總和必須為零、同一個操作絕不能重複入帳，跨服務通知事件也要在十秒內送出。',
 assumptions:'每個帳本 shard 每秒可處理 200 筆交易，故障時有效吞吐量降為 75%。每筆交易會寫入兩筆 entries 與一筆 outbox 紀錄。每個 shard 每月 $180，事件發布服務 $150，總預算 $1,400。',
 fields:[n('shards','帳本 shards',2,1,16),o('atomic','帳本交易',0,[[0,'先扣款，再另外加款'],[1,'借貸 entries 與操作結果同一交易']]),o('key','重送識別',0,[[0,'每次 HTTP 重試產生新 ID'],[1,'沿用業務操作 ID 並比對輸入']]),o('outbox','通知發布',0,[[0,'DB commit 後直接發網路請求'],[1,'同一交易寫 outbox，發布後依事件 ID 去重']]),n('poll','Outbox 掃描（秒）',30,1,60)],
 reference:{shards:4,atomic:1,key:1,outbox:1,poll:2},
 architecture:v=>['操作 ID','帳本 shard × '+v.shards,'借貸 entries／結果／outbox','發布事件','對帳與查詢狀態'],
 notes:['客戶端逾時後該如何查詢同一筆操作的結果？請畫出 pending、completed、failed 三種狀態的轉移。','如果客戶端拿同一個操作 ID 重送，但金額卻改了，系統應該回傳什麼結果？','當資料庫已經提交、但事件發布器還沒把訊息送出就當機時，靠哪些持久化資料就能完整恢復？'],sources:sources.stripe,
 run(v,s){const load=rate(s,100,400),capacity=v.shards*200*(s==='failure'?.75:1),eventLag=v.poll+(s==='failure'?5:0),cost=v.shards*180+150;
 return{metrics:[m('轉帳流量',load,'transactions/s'),m('有效吞吐量',capacity,'transactions/s'),m('帳本 entries',load*2,'entries/s'),m('事件延遲',eventLag,'秒'),m('每月成本',cost,'USD')],checks:[cap(load,capacity),binary('ledger','借貸原子提交',v.atomic,'把成對的借貸 entries 放進同一個交易寫入，從結構上拒絕不平衡的帳本狀態。','c07-mvcc-isolation'),binary('idempotency','重送沿用操作 ID',v.key,'把業務操作 ID 與結果一起持久化保存；若發現同 ID 卻帶了不同參數，直接回傳衝突錯誤。','c05-deduplication-cache'),binary('outbox','提交與發布可恢復',v.outbox,'讓 outbox 與帳本在同一個交易裡提交，下游消費者再依事件 ID 做去重。','c09-saga-outbox-cdc'),c('event-lag','事件時效',eventLag<=10,eventLag+' 秒','≤ 10 秒','縮短掃描間隔，並把故障恢復的等待時間一併算進發布期限。','ch09-delivery-guarantees'),budget(cost,1400)],formula:'帳本吞吐量以 transactions/s 計算；每筆交易會寫入兩個 entries。事件延遲 = 掃描間隔 + 故障恢復等待。'};}
},
{
 id:'webhooks',title:'外部端點變慢，Webhook 仍可追平',category:'平台服務',chapter:'chapter-13',lesson:'c13-bulkhead',skill:'重試與隔離',minutes:30,
 brief:'平常每秒 50 筆事件，尖峰 150 events/s。當 10% 的外部端點故障時，每次呼叫會卡到 timeout 才結束，其餘正常端點平均 0.2 秒回應；每個事件最多允許首次呼叫加上兩次重試，且故障恢復後必須在兩分鐘內追平積壓。',
 assumptions:'每個 worker 同時開 10 個請求槽位。故障時會失去三分之一 worker，且那 10% 故障端點的每個事件會各呼叫 3 次。平均每個事件佔用的服務秒數為 0.9 × 0.2 + 0.1 × 3 × timeout。每個 worker 每月 $50，持久事件日誌 $100，預算 $1,000。',
 fields:[n('workers','Workers',3,1,30),n('timeout','每次逾時（秒）',10,1,20),o('isolate','慢端點隔離',0,[[0,'所有端點共用無界等待'],[1,'每端點上限與獨立排程']]),o('dedup','接收端效果',0,[[0,'收到就再次執行'],[1,'event_id 與效果原子去重']]),n('retention','事件保留（分鐘）',1,1,180),o('jitter','重試時機',0,[[0,'全部立即同步重試'],[1,'指數退避、jitter 與最大重試數']])],
 reference:{workers:12,timeout:1,isolate:1,dedup:1,retention:30,jitter:1},
 architecture:v=>['持久事件日誌','按端點排程','Workers × '+v.workers,'Timeout '+v.timeout+' 秒','確認／重送／失敗佇列'],
 notes:['針對每個外部端點，已接受、已送出與已確認這三個狀態分別保存在哪裡？','如果對方端點已經回傳 2xx、但回應在半路遺失，你要怎麼避免重試時造成第二次副作用？','當重試次數耗盡進入死信佇列後，人工或排程重送指定事件時，要怎麼確保沿用原本的 event_id？'],sources:sources.webhook,
 run(v,s){const load=rate(s,50,150),service=s==='failure'?.18+.3*v.timeout:.2,capacity=alive(v.workers,s)*10/service,backlog=Math.max(0,load-capacity)*60,drain=backlog===0?0:capacity>50?backlog/(capacity-50):Infinity,cost=v.workers*50+100;
 return{metrics:[m('事件流量',load,'events/s'),m('每事件佔用',service,'slot-seconds'),m('有效吞吐量',capacity,'events/s'),m('追平時間',drain,'秒'),m('每月成本',cost,'USD')],checks:[c('drain','兩分鐘內追平',drain<=120,fmt(drain)+' 秒','≤ 120 秒','把重試也算進 slot-seconds 來估算有效吞吐量，並縮短單次逾時時間以免拖垮整體槽位。','ch09-timeouts'),binary('isolation','慢端點不拖垮其他端點',v.isolate,'替每個端點設定可用槽位上限與獨立排程，不讓慢端點把整台 worker 卡死。','c13-bulkhead'),binary('dedup','重送效果去重',v.dedup,'接收端依穩定的 event_id 原子提交業務效果與去重紀錄。','ch09-delivery-guarantees'),binary('retry','重試負載有界',v.jitter,'明確設定指數退避、jitter、總期限與最多兩次重試的上限。','ch09-how-retry'),c('retention','事件保留',v.retention*60>=180+drain,v.retention*60+' 秒','≥ '+fmt(180+drain)+' 秒','事件日誌必須保留足夠長的時間，涵蓋整個重試窗口與追平期間。','c06-full-empty'),budget(cost,1000)],formula:'吞吐量 = 存活 workers × 10 / 平均 slot-seconds；故障端點的三次呼叫都會完整吃掉 timeout。'};}
},
{
 id:'observability',title:'監控資料不被高基數標籤吃光',category:'資料平台',chapter:'chapter-16',lesson:'c16-monitoring-system',skill:'可觀測性容量',minutes:30,
 brief:'系統有 1,000 台主機，每台產生 200 條基礎時序，尖峰時段主機數會翻倍。新發生的異常必須在 60 秒內觸發告警，原始監控資料至少保留 7 天，且嚴禁把每個 request_id 放進 metric label。',
 assumptions:'每條時序佔用 3 KiB 記憶體，磁碟上每個 sample 佔 2 bytes；每台儲存節點配有 8 GiB RAM 與 500 GB 磁碟。故障時會失去三分之一節點；每節點每月 $100。告警評估最長還會多花 15 秒，每月預算 $1,200。',
 fields:[n('nodes','儲存節點',2,1,48),n('labels','每基礎時序標籤組合',100,1,1000),n('scrape','取樣間隔（秒）',60,5,120,5),n('days','原始資料保留（天）',7,1,30),o('alerts','告警來源',0,[[0,'只看平均 CPU'],[1,'錯誤率、延遲與可用性 SLO']])],
 reference:{nodes:6,labels:5,scrape:15,days:7,alerts:1},
 architecture:v=>['服務 metrics','標籤組合 × '+v.labels,'每 '+v.scrape+' 秒取樣','儲存 × '+v.nodes,'SLO 告警／追蹤連結'],
 notes:['試著分別用 user_id 與 endpoint_template 當標籤，算算看總時序數會差多少倍。','低流量的服務如果只發生單一一次失敗，要怎麼設計錯誤率告警才不會半夜反覆誤報？','從告警通知要怎麼直接連回對應的服務、近期部署紀錄以及出錯的 trace？'],sources:sources.metrics,
 run(v,s){const hosts=rate(s,1000,2000),series=hosts*200*v.labels,ram=series*3/1024/1024,disk=series*(86400/v.scrape)*v.days*2/1e9,active=alive(v.nodes,s),detect=v.scrape+15,cost=v.nodes*100;
 return{metrics:[m('時序數',series,'條'),m('所需 RAM',ram,'GiB'),m('原始資料',disk,'GB'),m('告警最長等待',detect,'秒'),m('每月成本',cost,'USD')],checks:[c('ram','記憶體餘裕',ram<=active*8*.8,fmt(ram)+' GiB','≤ '+fmt(active*8*.8)+' GiB','砍掉無界限的高基數標籤，把 request_id 這類追蹤識別放進 trace 或 log。','c16-monitoring-system'),c('disk','保留期間容量',disk<=active*500*.8,fmt(disk)+' GB','≤ '+fmt(active*500*.8)+' GB','照 sample 總數跟保留天數估算磁碟空間，必要時擴充節點或改做降取樣分層。','c07-time-series'),c('detect','異常發現期限',detect<=60,detect+' 秒','≤ 60 秒','取樣間隔加上告警評估延遲後，總時間還是要壓在 60 秒以內。','c16-monitoring-system'),c('retention','調查資料完整',v.days>=7,v.days+' 天','≥ 7 天','至少保留一週的原始 samples，出事時才有辦法比對事件前後的變化。','c16-monitoring-system'),binary('slo','告警反映產品影響',v.alerts,'改用錯誤率、延遲分位數與可用性來告警，才能真正對應使用者的體驗。','ch02-performance'),budget(cost,1200)],formula:'時序數 = 主機數 × 200 × 標籤組合；磁碟空間 = 時序數 × 每天 samples × 天數 × 2 bytes。'};}
},
{
 id:'scheduler',title:'排程器故障後，每個工作有明確結果',category:'平台服務',chapter:'chapter-06',lesson:'c06-thread-pool',skill:'排程與租約',minutes:30,
 brief:'平常每秒有 5 個排程工作，整點尖峰會一口氣湧入每秒 50 個、持續一分鐘。每個工作執行 10 秒，尖峰積壓要在五分鐘內清空；如果 worker 掛掉，60 秒內必須能由其他節點接手，且原本卡住的舊 worker 恢復後不能再把舊結果寫入。',
 assumptions:'每個 worker 同時可跑 10 個工作，跨三個 AZ 部署。每台 worker 每月 $35，排程狀態日誌 $100，預算 $1,800。租約每 10 秒續約一次。',
 fields:[n('workers','Workers',10,1,80),n('lease','租約（秒）',120,10,180,10),o('fencing','提交權限',0,[[0,'持有舊鎖也可提交'],[1,'每次提交核對單調遞增租約 token']]),o('idempotent','重試效果',0,[[0,'每次執行都新增一筆'],[1,'工作 ID 與效果原子提交']]),o('misfire','錯過執行時間',0,[[0,'直接略過'],[1,'保存到期工作，依截止時間補跑']])],
 reference:{workers:45,lease:30,fencing:1,idempotent:1,misfire:1},
 architecture:v=>['到期工作表','租約 '+v.lease+' 秒','Workers × '+v.workers,'Fence token','工作結果與重試'],
 notes:['假設有個 worker 暫停超過租約期限才恢復運作，儲存層要靠什麼機制擋下它的舊 token？','區分「至少執行一次（at-least-once）」與「只產生一次副作用」的差別，寫出你的提交交易設計。','遇到日光節約時間切換或服務停機導致錯過排程時，補跑與略過的規則該怎麼明確定義？'],sources:sources.cron,
 run(v,s){const load=rate(s,5,50),capacity=alive(v.workers,s),backlog=Math.max(0,load-capacity)*60,drain=backlog===0?0:capacity>5?backlog/(capacity-5):Infinity,cost=v.workers*35+100;
 return{metrics:[m('到期工作',load,'jobs/s'),m('有效吞吐量',capacity,'jobs/s'),m('尖峰積壓',backlog,'jobs'),m('追平時間',drain,'秒'),m('接手等待',v.lease,'秒'),m('每月成本',cost,'USD')],checks:[c('drain','五分鐘內追平',drain<=300,fmt(drain)+' 秒','≤ 300 秒','用並行槽位除以單一工作秒數算出吞吐量，再扣掉持續湧入的新工作來估追平時間。','c06-thread-pool'),c('lease','租約可更新與接手',v.lease>=20&&v.lease<=60,v.lease+' 秒','20–60 秒','租約至少要預留兩次續約間隔的緩衝，同時確保能在接手期限前到期。','ch09-timeouts'),binary('fencing','舊 worker 不能提交',v.fencing,'由寫入端驗證最新的 fencing token，只要發現租約已過期就直接拒絕提交。','c09-consensus-quorum'),binary('idempotent','重跑效果去重',v.idempotent,'用穩定的工作 ID 把執行結果與業務副作用放進同一個交易原子保存。','ch09-delivery-guarantees'),binary('misfire','到期工作可恢復',v.misfire,'把排程游標、到期時間與允許補跑的期限都持久化存好。','c07-log'),budget(cost,1800)],formula:'每 worker 吞吐量 = 10 slots / 10 秒 = 1 job/s；追平計算時要從存活吞吐量減去每秒 5 個新工作。'};}
},
{
 id:'geo',title:'附近搜尋跨格線仍找得到最近的人',category:'即時產品',chapter:'chapter-11',lesson:'ch11-partitioning-strategies',skill:'地理分區與熱點',minutes:30,
 brief:'平常每秒 500 次附近搜尋，尖峰來到 2,000 queries/s。位置資訊最多只能舊 10 秒，對象最高移動速度 30 m/s，定位誤差上限 300 m；搜尋點就算剛好落在網格線旁邊，也不能漏掉半徑範圍內的人。',
 assumptions:'一般查詢每個 shard 每秒可處理 1,000 次，尖峰時有 40% 的查詢會集中在同一個熱區。故障時每個 shard 會少一份讀取 copy；每份 shard copy 每月 $80，預算 $1,300。網格預篩之後，系統會再算一次精確距離來踢掉圓圈外的候選。',
 fields:[n('shards','地理 shards',4,1,24),n('copies','每 shard 讀取 copies',1,1,6),n('update','位置更新（秒）',30,1,60),o('neighbors','搜尋範圍',0,[[0,'只查目前格子'],[1,'查所有與半徑相交格子，再精確算距離']]),o('hotspot','熱區讀取',0,[[0,'全部集中單一 shard'],[1,'以查詢副本分攤熱區並保留一致版本']])],
 reference:{shards:4,copies:3,update:5,neighbors:1,hotspot:1},
 architecture:v=>['位置更新','地理網格 × '+v.shards,'相交格子查詢','精確距離與版本','最近候選'],
 notes:['用兩個分別站在格線兩側、實際距離只有 1 公尺的人當反例，檢查搜尋邏輯會不會漏撈。','當某個區域變成大熱點時，讀取副本跟寫入分區要怎麼拆開擴充？','如果採用經緯度座標，用哪些距離函式與單位轉換才不會誤把 degree 當成公尺？'],sources:sources.geo,
 run(v,s){const load=rate(s,500,2000),copies=v.copies-(s==='failure'?1:0),hot=load*.4,hotCapacity=(v.hotspot?copies:Math.min(copies,1))*1000,totalCapacity=v.shards*copies*1000,drift=v.update*30,cost=v.shards*v.copies*80;
 return{metrics:[m('總查詢',load,'queries/s'),m('熱區查詢',hot,'queries/s'),m('熱區讀取容量',hotCapacity,'queries/s'),m('位置最長位移',drift,'m'),m('每月成本',cost,'USD')],checks:[cap(load,totalCapacity),c('hotspot','熱區容量',hot<=hotCapacity*.8,fmt(hot)+' queries/s','≤ '+fmt(hotCapacity*.8)+' queries/s','讓熱區查詢平均分攤到存活的讀取 copies，同時盯緊每個 shard 的實際利用率。','ch11-real-world-partitioning'),c('freshness','位置時效',v.update<=10&&drift<=300,v.update+' 秒／'+drift+' m','≤ 10 秒／300 m','依最大移動速度反推需要的位置更新頻率，讀取時也要直接淘汰過期的位置資料。','c07-time-series'),binary('coverage','跨格線候選完整',v.neighbors,'先撈出所有跟搜尋半徑相交的網格，再用正確的單位算出精確距離。','ch11-partitioning-strategies'),budget(cost,1300)],formula:'熱區流量 = 總查詢 × 40%；位置誤差上界 = 更新秒數 × 30 m/s。'};}
}
];
const architectureSpecs={};
for(const s of scenarios){
 const config={
 chat:[4000,3,['api','queue','worker','database'],true],feed:[200,3,['api','queue','worker','database'],true],
 collab:[2000,3,['api','queue','worker','database'],true],search:[200,6,['api','search'],false],
 pipeline:[10000,3,['api','queue','worker','database'],true],video:[5000,5,['api','cache'],false],
 filesync:[200,3,['api','worker','database'],true],'rate-limit':[5000,4,['api','database'],true],
 ticketing:[100,20,['api','queue','worker','database'],true],payments:[100,4,['api','database'],true],
 webhooks:[50,3,['api','queue','worker','database'],true],observability:[1000*200*5/15,2,['api','queue','worker','database'],true],
 scheduler:[5,10,['api','queue','worker','database'],true],geo:[500,4,['api','search'],false]
 }[s.id];
 const [rps,peak,required,writes]=config,profile={},each=rps*peak;
 for(const type of new Set([...required,'database']))profile[type]=[each,3,3];
 architectureSpecs[s.id]={title:s.title,required,sink:required[required.length-1],rps,peak,peakSeconds:20,unit:s.id==='video'?'segments/s':s.id==='observability'?'samples/s':s.id==='pipeline'?'events/s':s.id==='chat'?'messages/s':s.id==='scheduler'?'jobs/s':'req/s',quantity:s.id==='video'?'片段':s.id==='observability'?'樣本':s.id==='pipeline'?'事件':s.id==='chat'?'訊息':s.id==='scheduler'?'工作':'請求',lagFactor:.5,lagTarget:required.includes('worker')?'worker':required.includes('search')?'search':undefined,writes,tenant:true,lesson:s.lesson,profile,
 basis:(s.id==='video'?'使用參考設計的 2 秒 segment：10,000 位觀眾每 2 秒請求一次，平常 5,000 segments/s；尖峰為 25,000。':s.id==='observability'?'使用參考設計的 5 組標籤與 15 秒取樣：1,000 × 200 × 5 / 15 = 66,666.67 samples/s，尖峰主機數翻倍。':'此圖以每秒 '+rps+' 個完整業務操作為平常流量、'+(rps*peak)+' 為尖峰。')+'每個節點組的單副本容量先套用尖峰操作率，三份跨三區部署；延遲事件會讓該服務的吞吐量砍半，實作時請換成你實測到的瓶頸值。上方的參數模型另外負責驗算本題的連線數、扇出、頻寬、成本或資料時效。'};
}
architectureSpecs.search.syncDependencies=['database'];
architectureSpecs.search.basis+=' 回應前會同步核對最新的 ACL，因此權威資料庫支線也會直接限制整體吞吐量與延遲。';
return {scenarios,architectureSpecs};
});

/* Editable architecture and deterministic, second-by-second failure exercises. */
(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./design-scenarios.js'):root.DesignScenarios);if(typeof module==='object'&&module.exports)module.exports=api;else root.ArchitectureWorkbench=api;})(typeof globalThis!=='undefined'?globalThis:this,function(extra){
'use strict';
const types={client:'用戶端',api:'API',queue:'持久佇列',worker:'Worker',database:'資料庫',cache:'快取',search:'檢索',model:'模型'};
const faults={peak:'題面尖峰流量',lag:'消費者延遲',dependency:'一個副本停止',partition:'故障域網路隔離',region:'一個區域失效',duplicate:'重送同一操作'};
const specs={
 redirect:{title:'短網址讀取與撤銷',required:['api','database'],sink:'database',rps:6000,peak:2,peakSeconds:10,unit:'req/s',writes:false,tenant:false,lesson:'c15-url-shortening',profile:{api:[6000,6,2],database:[1500,16,2]},basis:'題面規定每秒 6,000 次跳轉，尖峰來到 12,000。這張參考圖直接讀取 DB：每台副本可處理 1,500 reads/s；16 台副本平均部署在兩個 AZ，就算整個區掛掉一半，剩下的還是有 12,000 reads/s。'},
 orders:{title:'訂單與扣款',required:['api','queue','worker','database'],sink:'database',rps:60,peak:3,peakSeconds:60,unit:'req/s',lagTarget:'worker',writes:true,tenant:true,lesson:'c09-saga-outbox-cdc',profile:{api:[1000,3,3],queue:[1000,3,3],worker:[20,12,3],database:[1000,3,3]},basis:'題面規定平常每秒 60 筆訂單，尖峰 180 筆/s 持續 60 秒。每個 worker 每秒處理 20 筆；12 個 worker 平常共有 240 筆/s 的容量，失去三分之一後剩 160 筆/s，多出來的訂單就先留在持久佇列等消化。'},
 rag:{title:'具權限的企業檢索',required:['api','search','model'],sink:'model',rps:20,peak:2,peakSeconds:10,unit:'req/s',lagTarget:'model',writes:false,tenant:true,lesson:'c20-rag-security-eval',profile:{api:[200,3,3],search:[30,3,3],model:[100,3,3],database:[1000,3,3]},basis:'題面規定平常 20 queries/s，尖峰 40；每台檢索副本可處理 30 queries/s。生成節點的 100 queries/s 是這份架構額外採用的量測假設，實作時請替換成相同 context 與輸出長度下的實測值。本情境假設每次查詢都會同步讀取一次權威資料庫來驗證最新的 ACL；授權支線與回應主路徑會取兩者較小的容量，而且資料庫停機時絕不回傳未經授權的結果。服務延遲計算採「先完成 ACL 授權，再跑檢索與生成」，因此授權支線的耗時也會一併算進總時間。'},
 llm:{title:'多租戶 LLM 推論',required:['api','model'],sink:'model',rps:10000000/86400,peak:5,peakSeconds:10,unit:'req/s',lagTarget:'model',writes:false,tenant:true,lesson:'c24-capstone-architecture',profile:{api:[2000,3,3],model:[Math.min(30000/(1200*.7),6000/300,128/(300/40)),66,3],database:[1000,3,3]},basis:'100 萬 DAU × 每日 10 次 ÷ 86,400 = 115.74 req/s，尖峰為 578.70 req/s。每組 GPU 的容量取 prefill、decode、KV 三者中的瓶頸值：min(30,000/840, 6,000/300, 128/(300/40)) = 17.07 req/s。部署 66 組後，就算掉了一個 AZ 還剩 44 組，總容量有 750.93 req/s。'},
 training:{title:'訓練資料與 GPU 吞吐量',required:['api','queue','worker'],sink:'worker',rps:1e12/(60*86400),peak:1,peakSeconds:120,unit:'tokens/s',lagTarget:'worker',faultTarget:'worker',lagFactor:.75,writes:true,tenant:true,lesson:'c18-training-recovery',profile:{api:[1000000,3,3],queue:[1000000,3,3],worker:[3e14*.45/(6*70e9),1024,8],database:[1000,3,3]},basis:'1T tokens ÷ 60 天 = 192,901.23 tokens/s。單張 GPU 算力：300 TFLOP/s × MFU 45% ÷ (6 × 70B) = 321.43 tokens/s。資料主路徑終點在 GPU 訓練節點；checkpoint 狀態庫則是控制支線。慢網路期間保留 75% 吞吐量，區域故障會失去 1/8 的 GPU。至於 checkpoint 寫入耗時與總預算，由上方的參數模型另外驗算。'},
 recommendation:{title:'召回與線上排序',required:['api','search','model'],sink:'model',rps:1000,peak:2.5,peakSeconds:10,unit:'req/s',lagTarget:'search',writes:false,tenant:true,lesson:'c23-recommendation',profile:{api:[5000,3,3],search:[1000,6,3],model:[200,20,4],database:[1000,3,3]},basis:'題面規定平常 1,000 req/s，尖峰 2,500。每台 ranking replica 可處理 200 req/s；部署 20 份後就算失去四分之一還剩 15 份，容量有 3,000 req/s。召回與 API 的容量則是圖中採用的額外量測假設。'}
};
if(extra)Object.assign(specs,extra.architectureSpecs);
const clone=x=>JSON.parse(JSON.stringify(x));
function spec(id){return specs[id]||specs.redirect;}
function rate(n){return Number(n).toLocaleString('zh-TW',{maximumFractionDigits:2});}
function quantity(id){return id==='training'?'tokens':spec(id).quantity||'請求';}
function day(){const d=new Date();return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate();}
function node(id,type,capacity=100,replicas=1,domains=1){return{id,label:types[type],type,capacity,replicas,domains,latency:10};}
function defaultEvents(id){
 const s=spec(id),events=[];
 if(s.peak>1)events.push({time:10,duration:s.peakSeconds,type:'peak',target:''});
 if(s.lagTarget)events.push({time:25,duration:5,type:'lag',target:s.lagTarget});
 events.push({time:45,duration:10,type:'dependency',target:s.sink},{time:60,duration:15,type:'partition',target:s.faultTarget||''},{time:80,duration:10,type:'region',target:s.faultTarget||''});
 if(s.peak>1)events.push({time:80,duration:10,type:'peak',target:''});
 events.push({time:100,duration:5,type:'duplicate',target:''});return events;
}
function nodeUnit(n,id){return id==='training'&&n.type==='database'?'metadata ops/s':spec(id).unit;}
function initial(id,reference=false){
 const s=spec(id),nodes=[node('client','client',Math.max(1000,s.rps*s.peak*2))],edges=[];let previous='client';
 for(const type of s.required){const p=s.profile[type];nodes.push(node(type,type,p[0],reference?p[1]:1,reference?p[2]:1));edges.push({from:previous,to:type});previous=type;}
 if(!nodes.some(n=>n.type==='database')){const p=s.profile.database;nodes.push(node('database','database',p[0],reference?p[1]:1,reference?p[2]:1));edges.push({from:'api',to:'database'});}
 if(id==='training'){nodes.find(n=>n.id==='client').label='訓練資料來源';nodes.find(n=>n.id==='api').label='資料前處理';nodes.find(n=>n.id==='queue').label='批次資料佇列';nodes.find(n=>n.id==='worker').label='GPU 訓練';nodes.find(n=>n.id==='database').label='Checkpoint 狀態庫';}
 for(const n of nodes)n.capacityUnit=nodeUnit(n,id);
 return{nodes,edges,policies:{durable:reference,idempotent:reference,backpressure:reference,authorization:reference,quorum:reference&&s.writes},queueLimit:reference?Math.ceil(s.rps*60):100,rps:s.rps,workloadVersion:2,rateUnit:s.unit,quantityUnit:quantity(id),
 contracts:{api:JSON.stringify(reference?(id==='redirect'?{method:'GET',path:'/{code}',effect:'read',requestFields:['code'],responses:{'302':'Location 指向有效目標','404':'查無此短網址','410':'網址已撤銷'}}:s.writes?{method:'POST',path:'/operations',effect:'write',requestFields:['tenant_id','operation_id','payload'],responses:{'202':'接受後可由 GET /operations/{id} 查詢','429':'容量不足，依 Retry-After 重試'},idempotencyKey:'operation_id'}:{method:'POST',path:'/query',effect:'read',requestFields:['tenant_id','query'],responses:{'200':'回傳查詢結果','429':'超過入場預算'}}):{method:id==='redirect'?'GET':'POST',path:id==='redirect'?'/{code}':'/operations'},null,2),
 data:JSON.stringify(reference?(id==='redirect'?{entity:'links',primaryKey:['code'],fields:{code:'string',target:'url',version:'integer',revoked:'boolean'},indexes:[['code']],versionField:'version'}:{entity:'operations',primaryKey:['tenant_id','operation_id'],fields:{tenant_id:'string',operation_id:'string',version:'integer',state:'pending | completed | failed'},indexes:[['tenant_id','operation_id']],versionField:'version'}):{entity:id==='redirect'?'links':'operations'},null,2)},
 decisions:reference?'容量依據：'+s.basis+' 取捨：依故障事件檢查吞吐量與排隊長度，在單一區域失效時保留餘裕。驗證：比對唯一完成量、重送效果與最老等待時間。替代方案：調整副本數或替換為實測容量後，重新跑一次題面尖峰與區域故障。':'',
 reviews:{},events:defaultEvents(id),updatedAt:Date.now(),assisted:reference,assistedOn:reference?day():null};

}
function validate(state){
 if(!state||!Array.isArray(state.nodes)||!Array.isArray(state.edges)||!state.nodes.length)return'請至少加入節點與連線。';
 if(state.nodes.length>24||state.edges.length>100)return'這個工作台最多支援 24 個節點與 100 條連線。';
 const ids=new Set();
 for(const n of state.nodes){
  if(!n.id||ids.has(n.id))return'節點 ID 必須唯一。';ids.add(n.id);
  if(!types[n.type])return'請選擇有效的節點種類。';
  for(const key of ['capacity','replicas','domains','latency'])if(!Number.isFinite(Number(n[key]))||(key==='capacity'?Number(n[key])<=0:Number(n[key])<(key==='latency'?0:1)))return n.label+' 的 '+key+' 需填有效正數。';
  if(n.capacity>10000000||n.replicas>2048||n.domains>64||n.latency>10000)return n.label+' 的數值超出工作台範圍。';
  if(!Number.isInteger(Number(n.replicas))||!Number.isInteger(Number(n.domains))||n.domains>n.replicas)return n.label+' 的副本數與故障域數量都必須是整數，而且故障域不能多於副本數。';
 }
 const edgeIds=new Set();
 for(const e of state.edges){const key=e.from+'>'+e.to;if(!ids.has(e.from)||!ids.has(e.to)||e.from===e.to||edgeIds.has(key))return'連線的起點和終點必須是兩個不同的有效節點，而且不能重複連線。';edgeIds.add(key);}
 if(!Number.isFinite(Number(state.rps))||state.rps<1||state.rps>10000000)return'入口流量需介於 1–10,000,000 個工作單位／秒。';
 if(!Number.isInteger(Number(state.queueLimit))||state.queueLimit<0||state.queueLimit>100000000)return'等待上限需為 0–100,000,000 的整數。';
 if(!Array.isArray(state.events)||state.events.length>20)return'請保留 20 個以內的故障事件。';
 for(const e of state.events)if(!faults[e.type]||!Number.isInteger(Number(e.time))||e.time<0||e.time>119||!Number.isInteger(Number(e.duration))||e.duration<1||e.duration>120||e.target&&!ids.has(e.target))return'事件需在第 0–119 秒開始、持續 1–120 秒，且目標節點必須存在。';
 return null;
}
function reachable(state,fromIds,toIds,excluded=new Set()){
 const queue=fromIds.filter(x=>!excluded.has(x)),seen=new Set(queue);
 while(queue.length){const id=queue.shift();if(toIds.includes(id))return true;for(const e of state.edges)if(e.from===id&&!seen.has(e.to)&&!excluded.has(e.to)){seen.add(e.to);queue.push(e.to);}}
 return false;
}
function capacityAt(n,events,policies,id){
 let alive=Number(n.replicas),capacity=Number(n.capacity);
 for(const e of events){
  if(e.target&&e.target!==n.id)continue;
  if((e.type==='region'||e.type==='partition')&&n.type!=='client')alive=Math.min(alive,n.replicas-Math.ceil(n.replicas/n.domains));
  if(e.type==='dependency'&&n.type!=='client')alive=Math.min(alive,n.replicas-1);
  if(e.type==='lag'&&(n.type==='worker'||n.type==='model'||n.type==='search'))capacity*=id?spec(id).lagFactor||.2:.2;
 }
 if(policies.quorum&&(n.type==='database'||n.type==='queue')&&alive<Math.floor(n.replicas/2)+1)alive=0;
 return Math.max(0,alive*capacity);
}
function flowTo(state,id,events,sinkType,sourceIds=null,sinkIds=null){
 const N=state.nodes.length,source=2*N,sink=source+1,size=sink+1,cap=Array.from({length:size},()=>Array(size).fill(0));
 const positions=new Map(state.nodes.map((n,i)=>[n.id,i]));
 state.nodes.forEach((n,i)=>{cap[2*i][2*i+1]=id==='training'&&n.type==='database'?0:capacityAt(n,events,state.policies||{},id);if(sourceIds?sourceIds.includes(n.id):n.type==='client')cap[source][2*i]=1e9;if(sinkIds?sinkIds.includes(n.id):n.type===sinkType)cap[2*i+1][sink]=1e9;});
 for(const e of state.edges){const a=positions.get(e.from),b=positions.get(e.to);if(a!==undefined&&b!==undefined)cap[2*a+1][2*b]=1e9;}
 let total=0;for(let round=0;round<500;round++){
  const prev=Array(size).fill(-1),queue=[source];prev[source]=source;
  while(queue.length&&prev[sink]===-1){const u=queue.shift();for(let v=0;v<size;v++)if(prev[v]===-1&&cap[u][v]>1e-8){prev[v]=u;queue.push(v);}}
  if(prev[sink]===-1)break;let flow=1e9;for(let v=sink;v!==source;v=prev[v])flow=Math.min(flow,cap[prev[v]][v]);
  for(let v=sink;v!==source;v=prev[v]){cap[prev[v]][v]-=flow;cap[v][prev[v]]+=flow;}total+=flow;
 }
 return total;
}
function throughput(state,id,events=[]){
 const main=flowTo(state,id,events,spec(id).sink);
 // RAG uses a synchronous authoritative ACL lookup for each request.
 // Both the response path and the authorization branch must have capacity.
 return Math.min(main,...(id==='rag'?['database']:spec(id).syncDependencies||[]).map(type=>flowTo(state,id,events,type)));
}
function distance(state,fromIds,toIds){
 const dist=new Map(state.nodes.map(n=>[n.id,fromIds.includes(n.id)?0:Infinity])),remaining=new Set(state.nodes.map(n=>n.id));
 while(remaining.size){let best=null;for(const id of remaining)if(best===null||dist.get(id)<dist.get(best))best=id;if(!Number.isFinite(dist.get(best)))break;remaining.delete(best);for(const e of state.edges)if(e.from===best){const target=state.nodes.find(n=>n.id===e.to);dist.set(e.to,Math.min(dist.get(e.to),dist.get(best)+Number(target.latency)));}}
 return Math.min(...toIds.map(id=>dist.get(id)));
}
function pathLatency(state,id){
 const clients=state.nodes.filter(n=>n.type==='client').map(n=>n.id),sinks=state.nodes.filter(n=>n.type===spec(id).sink).map(n=>n.id);
 const dependencies=id==='rag'?['database']:spec(id).syncDependencies||[];
 if(!dependencies.length)return distance(state,clients,sinks);
 // Authorize before forwarding retrieval/generation; all three segments count.
 return Math.min(...state.nodes.filter(n=>n.type==='api').map(api=>distance(state,clients,[api.id])+dependencies.reduce((sum,type)=>sum+distance(state,[api.id],state.nodes.filter(n=>n.type===type).map(n=>n.id)),0)+distance(state,[api.id],sinks)));
}
function simulate(state,id){
 const error=validate(state);if(error)return{valid:false,error,frames:[]};
 const policies=state.policies||{},clients=state.nodes.filter(n=>n.type==='client').map(n=>n.id),sinks=state.nodes.filter(n=>n.type===spec(id).sink).map(n=>n.id);
 const queues=state.nodes.filter(n=>n.type==='queue'&&reachable(state,clients,[n.id])&&reachable(state,[n.id],sinks));
 // The first persistence boundary accepts work independently of downstream completion.
 const firstQueues=queues.filter(n=>reachable(state,clients,[n.id],new Set(queues.filter(q=>q.id!==n.id).map(q=>q.id)))).map(n=>n.id);
 const hasQueue=firstQueues.length>0,frames=[],pending=[];
 let api;try{api=JSON.parse(state.contracts.api);}catch(e){}const writes=spec(id).writes||api&&api.effect==='write';
 let completed=0,offered=0,rejected=0,rejectedRetries=0,lost=0,duplicates=0,peakBacklog=0,oldest=0,unsafeWrites=0,totalProcessed=0;
 for(let t=0;t<120;t++){
  const events=state.events.filter(e=>t>=e.time&&t<e.time+e.duration);
  const admissionCapacity=hasQueue?flowTo(state,id,events,'queue',null,firstQueues):throughput(state,id,events);
  let capacity=hasQueue?flowTo(state,id,events,spec(id).sink,firstQueues):admissionCapacity;
  if(hasQueue)for(const type of id==='rag'?['database']:spec(id).syncDependencies||[])capacity=Math.min(capacity,flowTo(state,id,events,type));
  const incoming=Number(state.rps)*(events.some(e=>e.type==='peak')?spec(id).peak:1),retry=events.some(e=>e.type==='duplicate')?Math.ceil(incoming*.1):0;
  offered+=incoming;
  if(!policies.durable&&hasQueue){
   let lostFraction=0;
   for(const e of events.filter(e=>e.time===t&&['region','dependency'].includes(e.type)))for(const n of state.nodes.filter(n=>n.type==='queue'&&(!e.target||e.target===n.id)))lostFraction=Math.max(lostFraction,(e.type==='region'?Math.ceil(n.replicas/n.domains):1)/n.replicas);
   if(lostFraction)for(const item of pending){const dropped=item.count*lostFraction;if(!item.retry)lost+=dropped;item.count-=dropped;}
   while(pending.length&&pending[0].count<1e-8)pending.shift();
  }
  const maxWaiting=hasQueue?Number(state.queueLimit):0,backlog=pending.reduce((sum,x)=>sum+x.count,0);
  let available=Math.min(admissionCapacity,Math.max(0,capacity+maxWaiting-backlog));
  const admit=Math.min(incoming,available);available-=admit;
  if(admit<incoming){if(policies.backpressure)rejected+=incoming-admit;else lost+=incoming-admit;}
  if(admit)pending.push({time:t,count:admit,retry:false});
  const admitRetries=Math.min(retry,available);rejectedRetries+=retry-admitRetries;if(admitRetries)pending.push({time:t,count:admitRetries,retry:true});
  let remaining=capacity,done=0,processed=0;
  while(pending.length&&remaining>1e-8){
   const item=pending[0],n=Math.min(item.count,remaining);item.count-=n;remaining-=n;processed+=n;oldest=Math.max(oldest,t-item.time);
   if(item.retry){if(writes&&!policies.idempotent)duplicates+=n;}else done+=n;
   if(item.count<1e-8)pending.shift();
  }
  completed+=done;totalProcessed+=processed;
  if(writes&&!policies.quorum&&events.some(e=>e.type==='partition'&&(!e.target||state.nodes.some(n=>n.id===e.target&&n.type==='database'))))unsafeWrites+=done;
  const queued=pending.reduce((sum,x)=>sum+x.count,0);peakBacklog=Math.max(peakBacklog,queued);if(pending.length)oldest=Math.max(oldest,t-pending[0].time);
  frames.push({time:t,events:events.map(e=>faults[e.type]),incoming,retry,capacity,admissionCapacity,accepted:admit,acceptedRetries:admitRetries,completed:done,processed,backlog:queued,oldest:pending.length?t-pending[0].time:0,totalCompleted:completed,rejected,rejectedRetries,lost,duplicates,unsafeWrites});
 }
 return{valid:true,rateUnit:spec(id).unit,quantityUnit:quantity(id),frames,offered,completed,rejected,rejectedRetries,lost,duplicates,unsafeWrites,totalProcessed,peakBacklog,oldest,remaining:pending.reduce((sum,x)=>sum+x.count,0)};
}

function analyze(state,id){
 const error=validate(state);if(error)return{valid:false,error,checks:[]};
 const s=spec(id),clients=state.nodes.filter(n=>n.type==='client').map(n=>n.id),sinks=state.nodes.filter(n=>n.type===s.sink).map(n=>n.id),apis=state.nodes.filter(n=>n.type==='api').map(n=>n.id),dbs=state.nodes.filter(n=>n.type==='database').map(n=>n.id),checks=[];
 const add=(id,label,pass,detail,fix)=>checks.push({id,label,pass:!!pass,detail,fix});
 const connected=reachable(state,clients,sinks);
 add('route','請求走到結果',connected,'從用戶端沿連線抵達 '+types[s.sink],'請把用戶端、API 與完成工作所需的節點連起來，並確認方向跟資料流一致。');
 for(const type of s.required){const matching=state.nodes.filter(n=>n.type===type).map(n=>n.id);add('required-'+type,types[type]+' 在必要路徑上',connected&&matching.length&&reachable(state,clients,matching)&&!reachable(state,clients,sinks,new Set(matching)),'移除全部 '+types[type]+' 後，請求應無法走完工作。','補上 '+types[type]+'，或移除繞過它的捷徑。');}
 add('storage','權威資料可到達',dbs.length&&reachable(state,apis,dbs),'API 能沿資料流存取權威資料庫。','請加入資料庫，並把它連到 API 或下游工作節點。');
 let api=null,data=null;try{api=JSON.parse(state.contracts.api);}catch(e){}try{data=JSON.parse(state.contracts.data);}catch(e){}
 add('api','API 契約可驗證',api&&['GET','POST','PUT','PATCH','DELETE'].includes(api.method)&&/^\/[^\s]+$/.test(api.path||'')&&Array.isArray(api.requestFields)&&api.requestFields.length>=(s.tenant?2:1)&&Array.from((api.path||'').matchAll(/\{([^}]+)\}/g)).every(m=>api.requestFields.includes(m[1]))&&(!api.effect||['read','write'].includes(api.effect))&&Object.keys(api.responses||{}).some(x=>/^[23]\d\d$/.test(x))&&Object.keys(api.responses||{}).some(x=>/^[45]\d\d$/.test(x)),'方法、路徑、輸入欄位、成功／重新導向與錯誤回應。','請用合法的 JSON 補齊 method、path、requestFields 與 responses。');
 const writes=s.writes||api&&api.effect==='write';
 const tenantOK=!s.tenant||api&&Array.isArray(api.requestFields)&&api.requestFields.includes('tenant_id')&&(state.policies||{}).authorization;
 const dedupOK=!writes||api&&api.idempotencyKey&&Array.isArray(api.requestFields)&&api.requestFields.includes(api.idempotencyKey)&&(state.policies||{}).idempotent;
 add('identity',writes?'副作用重送與租戶契約':'查詢與租戶契約',tenantOK&&dedupOK,s.tenant?'依目前租戶授權查詢；有副作用的操作以穩定識別去重。':'公開短網址 GET 依代碼查詢；建立、修改與撤銷屬於另外的寫入操作。','依這個操作的讀寫語意補上租戶欄位或冪等鍵；只要有寫入副作用就必須啟用原子去重。');
 add('schema','資料鍵與版本',data&&Array.isArray(data.primaryKey)&&(!s.tenant||data.primaryKey.includes('tenant_id'))&&data.primaryKey.length>=(s.tenant?2:1)&&data.primaryKey.every(k=>Object.hasOwn(data.fields||{},k))&&data.versionField&&Object.hasOwn(data.fields||{},data.versionField)&&Array.isArray(data.indexes)&&data.indexes.some(index=>Array.isArray(index)&&data.primaryKey.every((k,i)=>index[i]===k)),'實體主鍵、資料版本欄位與支援主鍵存取的索引；租戶資料另含租戶鍵。','在 fields 裡宣告主鍵與版本欄位，並在 indexes 加入與 primaryKey 前綴相同的索引。');
 const serviceMs=pathLatency(state,id);add('service-time','完整服務路徑不超過 500 ms',serviceMs<=500,(Number.isFinite(serviceMs)?serviceMs:'無路徑')+' ms，另加排隊時間','把路徑上的服務耗時壓低，或改走延遲更低的替代路徑。');
 const run=simulate(state,id);
 let consecutive=0,longestPeak=0;for(const f of run.frames){consecutive=f.incoming+1e-7>=s.rps*s.peak?consecutive+1:0;longestPeak=Math.max(longestPeak,consecutive);}
 const maxInput=Math.max(...run.frames.map(f=>f.incoming));
 add('workload','題面工作量已覆蓋',Number(state.rps)+1e-7>=s.rps&&longestPeak>=s.peakSeconds,'題面平常 '+rate(s.rps)+'、尖峰 '+rate(s.rps*s.peak)+' '+s.unit+'；本次平常 '+rate(state.rps)+'、最高 '+rate(maxInput)+'，連續尖峰 '+longestPeak+' 秒。','平常流量至少 '+rate(s.rps)+' '+s.unit+'；保留至少 '+s.peakSeconds+' 秒的題面尖峰，再重跑演練。');
 add('failure-load','故障期間承受題面負載',run.frames.some(f=>f.incoming+1e-7>=s.rps*s.peak&&f.events.some(e=>e===faults.region||e===faults.partition)),'在分割或區域故障時，入口需達 '+rate(s.rps*s.peak)+' '+s.unit+'。','請讓題面尖峰流量與網路分割或區域故障同時發生，才能驗證極端狀況下的剩餘容量。');

 add('throughput','120 秒'+quantity(id)+'可完成',run.completed>=run.offered*.99&&run.remaining===0,rate(run.completed)+' / '+rate(run.offered)+' '+quantity(id)+' 完成，結束剩餘 '+rate(run.remaining)+' '+quantity(id),'拉高瓶頸節點在故障後的處理容量，或調整入場預算與恢復速度。');
 add('loss','已接受的'+quantity(id)+'沒有遺失',run.lost===0,rate(run.lost)+' '+quantity(id)+' 遺失，'+rate(run.rejected)+' '+quantity(id)+' 明確拒絕','換成可恢復的持久佇列，並在接納請求前做好背壓控制；同時補足故障後的處理容量。');
 add('duplicate',writes?'重送沒有重複效果':'查詢重送沒有寫入副作用',run.duplicates===0,rate(run.duplicates)+(id==='training'?' tokens 重複訓練':' 次重複副作用'),'用相同的操作 ID 原子保存去重紀錄與業務結果。');
 add('partition',writes?'分割時遵守提交規則':'查詢的讀寫語意',run.unsafeWrites===0,rate(run.unsafeWrites)+' '+quantity(id)+' 在缺少 quorum 政策下完成','為權威寫入開啟多數副本提交（quorum），並配置足夠的副本與跨故障域部署。');
 add('wait','最老等待不超過 10 秒',run.oldest<=10,'最老等待 '+run.oldest+' 秒，尖峰佇列 '+rate(run.peakBacklog)+' '+quantity(id),'增加淨處理容量、縮短延遲事件時間，並在超過期限前直接拒絕消化不完的工作。');
 return{valid:true,rateUnit:s.unit,quantityUnit:quantity(id),passed:checks.every(c=>c.pass),score:checks.filter(c=>c.pass).length/checks.length,checks,run,capacity:throughput(state,id),lesson:s.lesson};
}


const challengeCount=12;
function challengeFor(id,round=0){
 if(!specs[id])throw new Error('未知的設計情境。');
 const index=Number.isInteger(Number(round))&&Number(round)>=0?Number(round)%challengeCount:0,level=Math.floor(index/3),kind=index%3,s=spec(id);
 const demand=1.25+level*.25,capacity=.9-level*.1,duration=20+level*10;
 const templates=[
  {kind:'growth',title:'流量增加 '+Math.round((demand-1)*100)+'%',demandFactor:demand,capacityFactor:1,duration:0,brief:'產品把同時服務的工作量提高 '+Math.round((demand-1)*100)+'%。正常與尖峰流量都增加，原有完成率、等待時間與資料正確性門檻維持不變。',question:'新增流量會先壓滿哪個節點？比較擴副本、減少單次工作量或改變產品承諾的代價。'},
  {kind:'capacity',title:types[s.sink]+' 容量降至 '+Math.round(capacity*100)+'%',demandFactor:1,capacityFactor:capacity,duration:0,brief:'新工作負載的量測顯示，每個 '+types[s.sink]+' 副本只能達到原估算的 '+Math.round(capacity*100)+'%。到達率與故障條件不變，請用這個量測結果重算設計。',question:'哪個量測推翻了原先的容量假設？寫出最小修改、比較基準與下一次量測方法。'},
  {kind:'recovery',title:'區域故障延長至 '+duration+' 秒',demandFactor:1,capacityFactor:1,duration,brief:'尖峰期間，第 60 秒起有一個區域失效，持續 '+duration+' 秒。剩下的資源須承受完整尖峰，所有已接受工作都要在第 120 秒前處理完。',question:'故障時間拉長後，拒絕、排隊與恢復各付出什麼代價？提出放量及回退門檻。'}
 ];
 return Object.assign({id:id+'-'+index,round:index,total:challengeCount},templates[kind]);
}
function architectureCopy(state){
 return clone({nodes:state.nodes,edges:state.edges,policies:state.policies,contracts:state.contracts,decisions:state.decisions||'',queueLimit:state.queueLimit,rps:state.rps,events:state.events,workloadVersion:2,assisted:!!state.assisted,assistedOn:state.assistedOn||null});
}
function compactResult(r){
 if(!r.valid)return {valid:false,error:r.error,passed:false,score:0};
 return {valid:true,passed:r.passed,score:r.score,completed:r.run.completed,offered:r.run.offered,rejected:r.run.rejected,lost:r.run.lost,duplicates:r.run.duplicates,oldest:r.run.oldest,remaining:r.run.remaining,peakBacklog:r.run.peakBacklog,failures:r.checks.filter(c=>!c.pass).map(c=>({id:c.id,label:c.label,detail:c.detail,fix:c.fix}))};
}
function assessChallenge(state,id,round=0){
 const variant=challengeFor(id,round),base=architectureCopy(state);
 base.rps=spec(id).rps;base.events=defaultEvents(id);
 const baseline=analyze(base,id),changed=clone(base);
 if(!baseline.valid)return {valid:false,error:baseline.error,passed:false,score:0,assessment:'transfer',variant};
 changed.rps*=variant.demandFactor;
 for(const n of changed.nodes){
  if(n.type==='client')n.capacity=Math.max(Number(n.capacity),changed.rps*spec(id).peak*2);
  if(n.type===spec(id).sink)n.capacity*=variant.capacityFactor;
 }
 if(variant.kind==='recovery'){
  changed.events=changed.events.filter(e=>e.type!=='region'&&!(e.type==='peak'&&e.time>=60));
  changed.events.push({time:60,duration:variant.duration,type:'region',target:spec(id).faultTarget||''});
  if(spec(id).peak>1)changed.events.push({time:60,duration:variant.duration,type:'peak',target:''});
 }
 const evaluation=analyze(changed,id);
 if(!evaluation.valid)return Object.assign({},evaluation,{assessment:'transfer',variant});
 const first=evaluation.run.frames.find((f,i)=>f.lost>(i?evaluation.run.frames[i-1].lost:0)||f.rejected>(i?evaluation.run.frames[i-1].rejected:0)||f.duplicates>(i?evaluation.run.frames[i-1].duplicates:0)||f.oldest>10);
 return Object.assign({},evaluation,{assessment:'transfer',variant,baseline:compactResult(baseline),changed:compactResult(evaluation),firstFailure:first?{time:first.time,events:first.events.slice(),incoming:first.incoming,capacity:first.capacity,backlog:first.backlog,oldest:first.oldest}:null,newFailures:evaluation.checks.filter(c=>!c.pass&&baseline.checks.some(b=>b.id===c.id&&b.pass)).map(c=>c.id)});
}
function challengeProgress(state){
 const attempts=Array.isArray(state&&state.challengeHistory)?state.challengeHistory:[];
 return {total:challengeCount,attempted:attempts.length,passed:attempts.filter(x=>x.changed&&x.changed.passed).length,independent:attempts.filter(x=>x.changed&&x.changed.passed&&!x.assisted).length,withRationale:attempts.filter(x=>x.answers&&String(x.answers.decision||'').trim()&&String(x.answers.evidence||'').trim()).length,latest:attempts.reduce((n,x)=>Math.max(n,x.at||0),0),attempts:attempts.map(x=>({id:x.variant.id,round:x.variant.round,kind:x.variant.kind,passed:!!x.changed.passed,assisted:!!x.assisted,at:x.at}))};
}
function exportChallenge(state,id){
 const c=state.challenge||{},r=c.result;
 let text='# '+spec(id).title+'：需求變動評審\n\n'+challengeFor(id,c.round).brief+'\n\n';
 if(r){text+='## 同一設計的兩次驗收\n\n| 指標 | 原題 | 新需求 |\n|---|---:|---:|\n';
 for(const [key,label] of [['completed','完成工作'],['offered','到達工作'],['rejected','明確拒絕'],['lost','遺失'],['oldest','最老等待（秒）'],['remaining','未完成']])text+='| '+label+' | '+rate(r.baseline[key])+' | '+rate(r.changed[key])+' |\n';
 text+='\n本輪：'+(r.changed.passed?'數值通過':'需修改')+'；'+(r.assisted?'曾看參考架構':'自行設計')+'。\n';
 if(r.firstFailure)text+='\n第一個反例在第 '+r.firstFailure.time+' 秒：到達 '+rate(r.firstFailure.incoming)+'，容量 '+rate(r.firstFailure.capacity)+' '+spec(id).unit+'。\n';
 text+='\n'+r.changed.failures.map(f=>'- '+f.label+'：'+f.detail+'。'+f.fix).join('\n')+'\n';}
 for(const [key,label] of [['decision','改動與取捨'],['evidence','實測、放量與回退']])text+='\n## '+label+'\n\n'+String((c.answers||{})[key]||'尚未填寫。')+'\n';
 const fence=String.fromCharCode(96).repeat(3);
 text+='\n## 可重現設計\n\n'+fence+'json\n'+JSON.stringify({scenario:id,variant:challengeFor(id,c.round),architecture:architectureCopy(state)},null,2)+'\n'+fence+'\n';
 return text;
}

function mount(container,options={}){
 const doc=container.ownerDocument,win=doc.defaultView,id=options.scenario||'redirect';let state=options.state&&Array.isArray(options.state.nodes)?clone(options.state):initial(id),tab='graph',result=null,frame=0,timer=null;
 const migrated=state.workloadVersion!==2;if(migrated){state.rps=spec(id).rps;state.workloadVersion=2;state.rateUnit=spec(id).unit;state.quantityUnit=quantity(id);state.updatedAt=Date.now();delete state.result;if(options.onChange)options.onChange(clone(state));}
 for(const n of state.nodes)n.capacityUnit=nodeUnit(n,id);state.rateUnit=spec(id).unit;state.quantityUnit=quantity(id);
 state.policies=Object.assign({durable:false,idempotent:false,backpressure:false,authorization:false,quorum:false},state.policies);state.contracts=Object.assign({api:'{}',data:'{}'},state.contracts);
 state.challenge=state.challenge||{round:0,answers:{}};state.challenge.round=challengeFor(id,state.challenge.round).round;state.challenge.answers=state.challenge.answers||{};
 state.reviews=state.reviews||{};state.events=state.events||initial(id).events;if(state.result)result=analyze(state,id);
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const opts=(dict,value)=>Object.entries(dict).map(([k,v])=>'<option value="'+esc(k)+'"'+(k===value?' selected':'')+'>'+esc(v)+'</option>').join('');
 function save(invalidate=true){for(const n of state.nodes)n.capacityUnit=nodeUnit(n,id);state.updatedAt=Date.now();if(invalidate){result=null;delete state.result;state.challenge.result=null;renderChallenge();}if(options.onChange)options.onChange(clone(state));const el=container.querySelector('[data-aw-save]');if(el)el.textContent='草稿已更新';}
 function stop(){if(timer)win.clearInterval(timer);timer=null;}
 function render(){
  stop();container.className='architecture-workbench';
  container.innerHTML='<div class="aw-heading"><div><h3>自己畫架構，讓故障走一遍</h3><p>'+esc(spec(id).title)+' · 題面 '+rate(spec(id).rps)+' → '+rate(spec(id).rps*spec(id).peak)+' '+esc(spec(id).unit)+'</p></div><span data-aw-save role="status">草稿已保存</span></div>'+
   '<nav class="aw-tabs" aria-label="架構工作台"><button type="button" data-aw-tab="graph">架構</button><button type="button" data-aw-tab="contract">API 與資料</button><button type="button" data-aw-tab="run">故障演練</button><button type="button" data-aw-tab="challenge">需求變動</button></nav>'+
   '<section data-aw-pane="graph"><details class="aw-diagram-wrap" open><summary>目前資料流</summary><div class="aw-diagram"></div></details>'+
   '<div class="aw-node-list">'+state.nodes.map(n=>'<details class="aw-node"><summary>'+esc(n.label)+' <span>'+esc(n.id)+' · '+n.replicas+' 副本 / '+n.domains+' 故障域</span></summary><div class="aw-fields">'+
   '<label>名稱<input data-aw-node="'+esc(n.id)+'" data-field="label" value="'+esc(n.label)+'" maxlength="60"></label>'+
   '<label>種類<select data-aw-node="'+esc(n.id)+'" data-field="type">'+opts(types,n.type)+'</select></label>'+
   '<label>每副本 '+esc(nodeUnit(n,id))+'<input type="number" min="1" max="10000000" step="any" data-aw-node="'+esc(n.id)+'" data-field="capacity" value="'+n.capacity+'"></label>'+
   '<label>副本數<input type="number" min="1" max="2048" data-aw-node="'+esc(n.id)+'" data-field="replicas" value="'+n.replicas+'"></label>'+
   '<label>故障域數<input type="number" min="1" max="64" data-aw-node="'+esc(n.id)+'" data-field="domains" value="'+n.domains+'"></label>'+
   '<label>服務時間 ms<input type="number" min="0" max="10000" data-aw-node="'+esc(n.id)+'" data-field="latency" value="'+n.latency+'"></label></div><button type="button" data-aw-remove-node="'+esc(n.id)+'">移除 '+esc(n.label)+'</button></details>').join('')+'</div>'+
   '<form class="aw-add-node"><label>新節點名稱<input name="label" required maxlength="60" placeholder="例如：第二組檢索服務"></label><label>種類<select name="type">'+opts(types,'api')+'</select></label><button type="submit">新增節點</button></form>'+
   '<h4>連線</h4><ul class="aw-edge-list">'+state.edges.map((e,i)=>'<li><span>'+esc(e.from)+' → '+esc(e.to)+'</span><button type="button" data-aw-remove-edge="'+i+'" aria-label="移除連線 '+esc(e.from)+' 到 '+esc(e.to)+'">移除</button></li>').join('')+'</ul>'+
   '<form class="aw-add-edge"><label>從<select name="from">'+state.nodes.map(n=>'<option value="'+esc(n.id)+'">'+esc(n.label)+' ('+esc(n.id)+')</option>').join('')+'</select></label><label>到<select name="to">'+state.nodes.map(n=>'<option value="'+esc(n.id)+'">'+esc(n.label)+' ('+esc(n.id)+')</option>').join('')+'</select></label><button type="submit">加入連線</button></form><p data-aw-error role="alert"></p></section>'+
   '<section data-aw-pane="contract" hidden><div class="aw-contract-grid"><label>API 契約（JSON）<textarea rows="12" data-aw-contract="api" spellcheck="false">'+esc(state.contracts.api)+'</textarea></label><label>資料模型（JSON）<textarea rows="12" data-aw-contract="data" spellcheck="false">'+esc(state.contracts.data)+'</textarea></label></div>'+
   '<details><summary>契約格式</summary><p>API 契約須包含 method、path、effect（read 或 write）、requestFields 與 responses；有寫入副作用時還要加上 idempotencyKey。資料模型則包含 entity、primaryKey、fields、indexes 與 versionField。多租戶資料的主鍵與請求欄位都必須明確帶出租戶邊界；公開的短網址查詢則改用 code。</p><p>成功、拒絕、重試與查詢結果的語意都要寫進 responses。每台副本的容量請依照本情境的工作單位填寫，整條資料路徑也必須維持相同單位。</p></details>'+
   '<fieldset class="aw-policies"><legend>提交與復原</legend>'+Object.entries({durable:'佇列持久化，已接受工作可恢復',idempotent:'操作 ID 與業務效果原子去重',backpressure:'超過容量時明確拒絕',authorization:'讀取前檢查目前租戶與 ACL',quorum:'權威寫入須經多數副本同意才提交'}).map(([k,v])=>'<label><input type="checkbox" data-aw-policy="'+k+'"'+(state.policies[k]?' checked':'')+'>'+v+'</label>').join('')+'</fieldset>'+
   '<label>設計決策<textarea data-aw-decisions rows="6" placeholder="寫下容量依據、取捨、替代方案，以及你會怎麼實測驗證。">'+esc(state.decisions)+'</textarea></label>'+
   '<details><summary>設計審閱準則</summary><p>自動檢查會先驗證契約結構、拓樸連通性與故障演練結果。文字決策則請依以下四個面向自評，匯出後就能拿去請同事或審閱者一起挑戰假設。</p><ul class="aw-rubric">'+[
   ['capacity','容量依據：列出工作負載、量測方式，以及正常與故障後的容量算式。'],
   ['tradeoff','取捨：說清楚這個方案多花了哪些成本、換到什麼產品承諾。'],
   ['alternative','替代方案：找一個真正可行的替代方案來比較，並指出什麼條件下該改選它。'],
   ['verification','驗證：設計可重現的故障事件、列出觀察指標與明確的失敗門檻。']].map(([k,v])=>'<li><label><input type="checkbox" data-aw-review="'+k+'"'+(state.reviews[k]?' checked':'')+'>'+v+'</label></li>').join('')+'</ul></details></section>'+
   '<section data-aw-pane="run" hidden><p class="aw-workload-basis">'+esc(spec(id).basis)+'</p><div class="aw-fields"><label>平常流量 '+esc(spec(id).unit)+'<input type="number" min="1" max="10000000" step="any" data-aw-setting="rps" value="'+state.rps+'"></label><label>最多等待 '+quantity(id)+'<input type="number" min="0" max="100000000" data-aw-setting="queueLimit" value="'+state.queueLimit+'"></label></div>'+
   '<details><summary>演練怎麼計算</summary><p>系統每秒會依事件動態調整各副本的可用容量，再沿著你畫的有向圖分配流量。每份工作都必須經過所有必要服務，而節點的總容量會由所有進入路徑共同分享。佇列採用先進先出（FIFO）處理；一旦滿載，就會依照背壓設定選擇直接拒絕或遺失。沒有經過佇列的路徑，則直接使用當秒剩餘容量。如果是暫存佇列，工作會平均分散在各副本記憶體裡，當某個副本停機就會弄丟它手上的那一份；換成持久佇列才能確保已接受的工作可恢復。</p><p>每個節點代表一組同類副本，所有副本會平均分散在不同故障域。發生「區域失效」或「網路隔離」事件時，會直接少掉最大的一個單一故障域；「單一副本停止」只會減少一個副本；「消費者延遲」事件則會把 worker、檢索或模型節點的容量降為 '+Math.round((spec(id).lagFactor||.2)*100)+'%。「尖峰流量」事件會套用題面規定的 '+spec(id).peak+' 倍負載。「重送」事件會讓 10% 的操作重新送達，實際進佇列排隊並消耗處理容量；只有在操作具備寫入副作用卻沒做去重時，才會計入重複效果。圖上的容量預設值都可以直接替換成你的實測數據。</p></details>'+
   '<h4>事件序列 · 120 秒</h4><div class="aw-events">'+state.events.map((e,i)=>'<div class="aw-event"><label>第幾秒<input aria-label="事件 '+(i+1)+' 開始秒數" type="number" min="0" max="119" data-aw-event="'+i+'" data-field="time" value="'+e.time+'"></label><label>持續秒數<input type="number" min="1" max="120" data-aw-event="'+i+'" data-field="duration" value="'+e.duration+'"></label><label>事件<select data-aw-event="'+i+'" data-field="type">'+opts(faults,e.type)+'</select></label><label>影響節點<select data-aw-event="'+i+'" data-field="target"><option value="">依事件影響整體</option>'+state.nodes.map(n=>'<option value="'+esc(n.id)+'"'+(e.target===n.id?' selected':'')+'>'+esc(n.label)+'</option>').join('')+'</select></label><button type="button" data-aw-remove-event="'+i+'" aria-label="移除事件 '+(i+1)+'">移除</button></div>').join('')+'</div><button type="button" data-aw-add-event>新增事件</button>'+
   '<div class="aw-run-actions"><button type="button" class="button" data-aw-run>執行 120 秒演練</button><button type="button" data-aw-export>匯出架構與結果</button></div><div data-aw-results aria-live="polite"></div></section>'+

   '<section data-aw-pane="challenge" hidden><label class="aw-challenge-picker">需求變動<select data-aw-challenge-index>'+Array.from({length:challengeCount},(_,round)=>{const v=challengeFor(id,round);return '<option value="'+round+'"'+(round===state.challenge.round?' selected':'')+'>'+(round+1)+' / '+challengeCount+' · '+esc(v.title)+'</option>';}).join('')+'</select></label><p class="aw-challenge-brief">'+esc(challengeFor(id,state.challenge.round).brief)+'</p><div class="aw-run-actions"><button type="button" class="button" data-aw-challenge-run>測試新需求</button><button type="button" data-aw-challenge-export>匯出這輪評審</button></div><div data-aw-challenge-results aria-live="polite"></div><details class="aw-challenge-review"><summary>回答評審追問</summary><p>'+esc(challengeFor(id,state.challenge.round).question)+'</p><label>改動與取捨<textarea data-aw-challenge-answer="decision" rows="3" placeholder="比較兩個可行方案，說明選擇與放棄的條件。">'+esc(state.challenge.answers.decision||'')+'</textarea></label><label>實測、放量與回退<textarea data-aw-challenge-answer="evidence" rows="3" placeholder="寫出負載、指標、成功門檻、負責人與回退步驟。">'+esc(state.challenge.answers.evidence||'')+'</textarea></label></details></section>'+

   '<button type="button" data-aw-reset>重設架構</button><details class="aw-reference"><summary>參考架構</summary><p>先猜看看哪個節點會在故障時成為瓶頸，再把你的設計拿來跟這份具備容錯能力的參考架構比較。</p><button type="button" data-aw-reference>套用參考架構</button></details>';
  bind();show(tab);diagram();if(result)renderResult();renderChallenge();
 }

 function renderChallenge(){
  const host=container.querySelector('[data-aw-challenge-results]'),r=state.challenge.result;
  if(!host)return;
  if(!r){host.innerHTML='<p class="aw-challenge-pending">沿用目前架構與契約，用固定的流量和故障事件比較原題與新需求。</p>';return;}
  host.innerHTML='<div class="aw-verdict '+(r.changed.passed?'is-pass':'is-revise')+'"><strong>'+(r.changed.passed?'新需求數值通過':'新需求需要修改')+'</strong><span>'+(r.assisted?'曾看參考架構':'自行設計')+'</span></div><div class="aw-challenge-table"><table><caption>同一設計的兩次驗收</caption><thead><tr><th>指標</th><th>原題</th><th>新需求</th></tr></thead><tbody>'+[['completed','完成工作'],['offered','到達工作'],['rejected','明確拒絕'],['lost','遺失'],['oldest','最老等待（秒）'],['remaining','未完成']].map(([key,label])=>'<tr><th scope="row">'+label+'</th><td>'+rate(r.baseline[key])+'</td><td>'+rate(r.changed[key])+'</td></tr>').join('')+'</tbody></table></div>'+
   (r.firstFailure?'<p class="aw-counterexample">第 '+r.firstFailure.time+' 秒出現反例：'+esc(r.firstFailure.events.join('、')||'持續負載')+'。到達 '+rate(r.firstFailure.incoming)+'、容量 '+rate(r.firstFailure.capacity)+' '+esc(spec(id).unit)+'，積壓 '+rate(r.firstFailure.backlog)+' '+quantity(id)+'。</p>':'')+
   (r.changed.failures.length?'<ul class="aw-checks">'+r.changed.failures.map(f=>'<li class="is-revise"><strong>'+esc(f.label)+'</strong><p>'+esc(f.detail)+'</p><p>'+esc(f.fix)+'</p></li>').join('')+'</ul>':'<p>目前配置已通過這個變式；打開評審追問，說明為了這份餘裕付出的成本。</p>');
 }

 function show(next){tab=next;container.querySelectorAll('[data-aw-pane]').forEach(p=>p.hidden=p.dataset.awPane!==tab);container.querySelectorAll('[data-aw-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.awTab===tab)));}
 function diagram(){
  const host=container.querySelector('.aw-diagram');if(!host)return;
  const mobile=win.innerWidth<600,w=mobile?320:900,level=new Map(),queue=[],indegree=new Map(state.nodes.map(n=>[n.id,0]));
  for(const e of state.edges)if(indegree.has(e.to)&&indegree.has(e.from))indegree.set(e.to,indegree.get(e.to)+1);
  for(const n of state.nodes)if(!indegree.get(n.id)){level.set(n.id,0);queue.push(n.id);}
  while(queue.length){const from=queue.shift();for(const e of state.edges)if(e.from===from&&indegree.has(e.to)){level.set(e.to,Math.max(level.get(e.to)||0,level.get(from)+1));indegree.set(e.to,indegree.get(e.to)-1);if(indegree.get(e.to)===0)queue.push(e.to);}}
  for(const seed of state.nodes)if(!level.has(seed.id)){level.set(seed.id,Math.max(0,...level.values())+1);queue.push(seed.id);while(queue.length){const from=queue.shift();for(const e of state.edges)if(e.from===from&&!level.has(e.to)){level.set(e.to,level.get(from)+1);queue.push(e.to);}}}
  const grouped=new Map();for(const n of state.nodes){const key=level.get(n.id);if(!grouped.has(key))grouped.set(key,[]);grouped.get(key).push(n);}
  const p=new Map();let row=0;
  for(const key of Array.from(grouped.keys()).sort((a,b)=>a-b)){const group=grouped.get(key),cols=mobile?1:3;for(let offset=0;offset<group.length;offset+=cols){const members=group.slice(offset,offset+cols);members.forEach((n,i)=>p.set(n.id,{x:(i+1)*w/(members.length+1),y:row*110+55}));row++;}}
  const h=row*110+20;
  host.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+w+' '+h+'" role="img" aria-label="目前架構資料流"><defs><marker id="aw-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0 L8 4 L0 8Z" fill="currentColor"/></marker></defs>'+
   state.edges.map((e,edgeIndex)=>{const a=p.get(e.from),b=p.get(e.to);if(!a||!b)return'';let d;
    if(b.y>a.y&&b.y-a.y<=110){const mid=(a.y+b.y)/2;d='M '+a.x+' '+(a.y+25)+' C '+a.x+' '+mid+' '+b.x+' '+mid+' '+b.x+' '+(b.y-25);}
    else if(b.y===a.y){const below=a.y+43;d='M '+a.x+' '+(a.y+25)+' V '+below+' H '+b.x+' V '+(b.y+25);}
    else{const outside=w-12-(edgeIndex%3)*12;d='M '+a.x+' '+(a.y+25)+' V '+(a.y+43)+' H '+outside+' V '+(b.y-43)+' H '+b.x+' V '+(b.y-25);}
    return'<path d="'+d+'" fill="none" stroke="currentColor" stroke-width="2" marker-end="url(#aw-arrow)"/>';}).join('')+
   state.nodes.map(n=>{const a=p.get(n.id);return'<g><rect x="'+(a.x-110)+'" y="'+(a.y-25)+'" width="220" height="50" rx="7"/><text x="'+a.x+'" y="'+(a.y-2)+'" text-anchor="middle">'+esc(n.label.slice(0,16))+'</text><text class="aw-svg-detail" x="'+a.x+'" y="'+(a.y+16)+'" text-anchor="middle">'+esc(n.type)+' · '+n.replicas+' × '+rate(n.capacity)+' '+esc(nodeUnit(n,id))+'</text></g>';}).join('')+'</svg>';
 }
 function renderResult(){
  const host=container.querySelector('[data-aw-results]');if(!host)return;
  if(!result)return; if(!result.valid){host.innerHTML='<p role="alert">'+esc(result.error)+'</p>';return;}
  host.innerHTML='<div class="aw-verdict '+(result.passed?'is-pass':'')+'"><strong>'+(result.passed?'通過演練 · 架構與負載':'找到了可以修正的地方')+'</strong><span>'+result.checks.filter(c=>c.pass).length+' / '+result.checks.length+' 條件</span></div>'+
   '<div class="aw-playback"><button type="button" data-aw-prev aria-label="上一秒">上一秒</button><button type="button" data-aw-play>播放</button><button type="button" data-aw-next aria-label="下一秒">下一秒</button><label>時間<input type="range" min="0" max="119" value="'+frame+'" data-aw-time></label></div><div class="aw-frame"></div>'+
   '<ul class="aw-checks">'+result.checks.map(c=>'<li class="'+(c.pass?'is-pass':'is-revise')+'"><strong>'+ (c.pass?'✓ ':'需修改 · ')+esc(c.label)+'</strong><p>'+esc(c.detail)+'</p>'+(c.pass?'':'<p>'+esc(c.fix)+'</p>')+'</li>').join('')+'</ul><a href="#'+result.lesson+'">回到這個設計的原理</a>';
  host.querySelector('[data-aw-prev]').onclick=()=>{stop();frame=Math.max(0,frame-1);renderFrame();};
  host.querySelector('[data-aw-next]').onclick=()=>{stop();frame=Math.min(119,frame+1);renderFrame();};
  host.querySelector('[data-aw-time]').oninput=e=>{stop();frame=Number(e.target.value);renderFrame();};
  host.querySelector('[data-aw-play]').onclick=()=>{if(timer){stop();renderFrame();}else{if(frame===119)frame=0;timer=win.setInterval(()=>{frame=Math.min(119,frame+1);if(frame===119)stop();renderFrame();},250);renderFrame();}};
  renderFrame();
 }
 function renderFrame(){
  if(!result||!result.valid)return;const f=result.run.frames[frame],host=container.querySelector('.aw-frame');if(!host)return;
  const unit=spec(id).unit,countUnit=quantity(id),values=[['第幾秒',f.time],['事件',f.events.join('、')||'正常'],['進入 '+unit,rate(f.incoming)],['重送 '+unit,rate(f.retry)],['接納容量 '+unit,rate(f.admissionCapacity)],['新接受 '+unit,rate(f.accepted)],['實際處理 '+unit,rate(f.processed)],['容量 '+unit,rate(f.capacity)],['完成 '+unit,rate(f.completed)],['排隊 '+countUnit,rate(f.backlog)],['最老等待 / 秒',f.oldest],['累積遺失 '+countUnit,rate(f.lost)],['累積重複 '+countUnit,rate(f.duplicates)]];

  host.innerHTML='<dl>'+values.map(([k,v])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd></div>').join('')+'</dl>';
  container.querySelector('[data-aw-time]').value=frame;container.querySelector('[data-aw-play]').textContent=timer?'暫停':'播放';
 }
 function invalidated(){stop();save();const host=container.querySelector('[data-aw-results]');if(host)host.innerHTML='<p role="status">設計已更新，請重新執行演練查看最新結果。</p>';}
 function bind(){
  container.querySelector('[data-aw-challenge-index]').onchange=e=>{state.challenge={round:Number(e.target.value),answers:{}};save(false);render();};
  container.querySelectorAll('[data-aw-challenge-answer]').forEach(el=>el.oninput=()=>{state.challenge.answers[el.dataset.awChallengeAnswer]=el.value;if(state.challenge.result){state.challenge.result.answers=clone(state.challenge.answers);for(const item of state.challengeHistory||[])if(item.variant.round===state.challenge.round)item.answers=clone(state.challenge.answers);}save(false);});
  container.querySelector('[data-aw-challenge-run]').onclick=()=>{
   const evaluation=assessChallenge(state,id,state.challenge.round),host=container.querySelector('[data-aw-challenge-results]');
   if(!evaluation.valid){state.challenge.result=null;save(false);host.innerHTML='<p role="alert">'+esc(evaluation.error)+'</p>';return;}
   const record={variant:evaluation.variant,at:Date.now(),assisted:!!state.assisted,baseline:evaluation.baseline,changed:evaluation.changed,firstFailure:evaluation.firstFailure,newFailures:evaluation.newFailures,design:architectureCopy(state),answers:clone(state.challenge.answers)};
   state.challenge.result=record;state.challengeHistory=(state.challengeHistory||[]).filter(x=>x.variant.round!==record.variant.round);state.challengeHistory.push(record);save(false);renderChallenge();if(options.onAttempt)options.onAttempt(evaluation,state);
  };
  container.querySelector('[data-aw-challenge-export]').onclick=()=>{const blob=new win.Blob([exportChallenge(state,id)],{type:'text/markdown;charset=utf-8'}),url=win.URL.createObjectURL(blob),a=doc.createElement('a');a.href=url;a.download='architecture-review-'+id+'-'+(state.challenge.round+1)+'.md';a.click();win.setTimeout(()=>win.URL.revokeObjectURL(url),1000);};

  container.querySelectorAll('[data-aw-tab]').forEach(b=>b.onclick=()=>show(b.dataset.awTab));
  container.querySelectorAll('[data-aw-node]').forEach(el=>el.addEventListener('change',()=>{const n=state.nodes.find(n=>n.id===el.dataset.awNode),key=el.dataset.field;n[key]=['label','type'].includes(key)?el.value:Number(el.value);invalidated();diagram();}));
  container.querySelectorAll('[data-aw-remove-node]').forEach(b=>b.onclick=()=>{state.nodes=state.nodes.filter(n=>n.id!==b.dataset.awRemoveNode);state.edges=state.edges.filter(e=>e.from!==b.dataset.awRemoveNode&&e.to!==b.dataset.awRemoveNode);state.events.forEach(e=>{if(e.target===b.dataset.awRemoveNode)e.target='';});save();render();});
  container.querySelector('.aw-add-node').onsubmit=e=>{e.preventDefault();if(state.nodes.length>=24){container.querySelector('[data-aw-error]').textContent='最多 24 個節點。';return;}const form=e.currentTarget,type=form.elements.type.value,label=form.elements.label.value.trim();if(!label)return;let serial=1;while(state.nodes.some(n=>n.id===type+'-'+serial))serial++;const n=node(type+'-'+serial,type);n.label=label;state.nodes.push(n);save();render();};
  container.querySelector('.aw-add-edge').onsubmit=e=>{e.preventDefault();const f=e.currentTarget,from=f.elements.from.value,to=f.elements.to.value;if(from===to||state.edges.some(x=>x.from===from&&x.to===to)){container.querySelector('[data-aw-error]').textContent='請選擇不同節點，並避免重複連線。';return;}state.edges.push({from,to});save();render();};
  container.querySelectorAll('[data-aw-remove-edge]').forEach(b=>b.onclick=()=>{state.edges.splice(Number(b.dataset.awRemoveEdge),1);save();render();});
  container.querySelectorAll('[data-aw-contract]').forEach(el=>el.oninput=()=>{state.contracts[el.dataset.awContract]=el.value;invalidated();});
  container.querySelectorAll('[data-aw-policy]').forEach(el=>el.onchange=()=>{state.policies[el.dataset.awPolicy]=el.checked;invalidated();});
  container.querySelector('[data-aw-decisions]').oninput=e=>{state.decisions=e.target.value;save(false);};
  container.querySelectorAll('[data-aw-review]').forEach(el=>el.onchange=()=>{state.reviews[el.dataset.awReview]=el.checked;save(false);});
  container.querySelectorAll('[data-aw-setting]').forEach(el=>el.oninput=()=>{state[el.dataset.awSetting]=Number(el.value);invalidated();});
  container.querySelectorAll('[data-aw-event]').forEach(el=>el.onchange=()=>{const event=state.events[Number(el.dataset.awEvent)],key=el.dataset.field;event[key]=['time','duration'].includes(key)?Number(el.value):el.value;invalidated();});
  container.querySelectorAll('[data-aw-remove-event]').forEach(b=>b.onclick=()=>{state.events.splice(Number(b.dataset.awRemoveEvent),1);save();render();});
  container.querySelector('[data-aw-add-event]').onclick=()=>{if(state.events.length>=20)return;state.events.push({time:10,duration:10,type:'peak',target:''});save();render();};
  container.querySelector('[data-aw-run]').onclick=()=>{stop();result=analyze(state,id);frame=0;state.result=result.valid?{passed:result.passed,score:result.score,checks:result.checks,summary:{completed:result.run.completed,offered:result.run.offered,lost:result.run.lost,duplicates:result.run.duplicates},at:Date.now()}:null;save(false);renderResult();if(options.onAttempt)options.onAttempt(result,state);};
  container.querySelector('[data-aw-reset]').onclick=()=>{const assisted=state.assisted&&state.assistedOn===day();const history=state.challengeHistory||[];state=initial(id);state.challenge={round:0,answers:{}};state.challengeHistory=history;state.assisted=assisted;state.assistedOn=assisted?day():null;result=null;save();render();};
  container.querySelector('[data-aw-reference]').onclick=()=>{const history=state.challengeHistory||[];state=initial(id,true);state.challenge={round:0,answers:{}};state.challengeHistory=history;result=null;save();render();};
  container.querySelector('[data-aw-export]').onclick=()=>{const report={scenario:id,workload:{rateUnit:spec(id).unit,quantityUnit:quantity(id),normal:spec(id).rps,peak:spec(id).rps*spec(id).peak,current:state.rps,basis:spec(id).basis},architecture:state,evaluation:analyze(state,id)},blob=new win.Blob([JSON.stringify(report,null,2)],{type:'application/json'}),url=win.URL.createObjectURL(blob),a=doc.createElement('a');a.href=url;a.download='architecture-'+id+'.json';a.click();win.setTimeout(()=>win.URL.revokeObjectURL(url),1000);};
 }
 render();win.addEventListener('resize',diagram);
 return{snapshot:()=>clone(state),destroy(){stop();win.removeEventListener('resize',diagram);}};
}
return{types,faults,specs,initial,validate,reachable,capacityAt,throughput,simulate,analyze,mount,challengeCount,challengeFor,assessChallenge,challengeProgress,exportChallenge};
});

/* Engineering scenarios: all performance figures are stated workload assumptions. */
(function(root,factory){
  const api=factory(typeof module==='object'&&module.exports?require('./design-scenarios.js'):root.DesignScenarios);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.DesignStudio=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(extra){
  'use strict';
  const storageKey='sd-design-studio-v1';
  let liveState=null,liveOpen=null,pendingScenario=null;
  function open(id){
    if(!scenarios.some(s=>s.id===id))return false;
    pendingScenario=id;
    return liveOpen?liveOpen(id):true;
  }
  function localDay(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
  function snapshot(){
    let state=liveState;
    if(!state){try{const stored=JSON.parse(globalThis.localStorage.getItem(storageKey)||'null');if(stored&&typeof stored==='object'&&!Array.isArray(stored)&&stored.drafts&&typeof stored.drafts==='object'&&!Array.isArray(stored.drafts)&&scenarios.some(s=>s.id===stored.selected))state=stored;}catch(e){}}
    return JSON.parse(JSON.stringify(state||{selected:'redirect',drafts:{}}));
  }
  const stages=[{id:'normal',title:'正常流量'},{id:'peak',title:'流量尖峰'},{id:'failure',title:'尖峰中故障'}];
  const field=(key,label,value,min,max,step=1)=>({key,label,value,min,max,step});
  const select=(key,label,value,options)=>({key,label,value,options:options.map(x=>({value:x[0],label:x[1]}))});
  const scenarios=[
    {
      id:'redirect',title:'讓短網址可以準時停用',chapter:'chapter-15',lesson:'c15-url-shortening',skill:'快取一致性',minutes:20,
      brief:'平常每秒 6,000 次跳轉，尖峰會拉到兩倍。停用的網址必須在 5 秒內停止導向，而且兩個 AZ 裡就算壞掉任一個，服務還是得照常運作。',
      assumptions:'每台應用節點可撐 6,000 req/s，每個 DB 讀取副本可處理 1,500 reads/s，DB 讀取利用率必須保留 30% 安全餘裕；每月總預算 $1,400。',
      fields:[field('replicas','應用節點',2,1,24),field('db','DB 讀取副本',1,1,8),field('hit','快取命中率（%）',80,0,99),field('ttl','TTL（秒）',60,1,120),select('invalidate','撤銷策略',0,[[0,'等 TTL 到期'],[1,'版本失效通知，1 秒內完成']])],
      reference:{replicas:6,db:3,hit:95,ttl:30,invalidate:1},
      architecture:v=>['跳轉請求','應用 × '+v.replicas,'快取 '+v.hit+'%','DB 讀取副本 × '+v.db,'撤銷版本檢查'],
      notes:['說明停用事件怎麼派送到每個 AZ，萬一有節點漏接事件又該怎麼補救。','如果想靠拉高快取命中率來幫 DB 減壓，請提出一個可以實際量測的命中率假設。'],
      run(v,stage){
        const rps=6000*(stage==='normal'?1:2),lost=stage==='failure'?Math.ceil(v.replicas/2):0,active=v.replicas-lost;
        const dbActive=stage==='failure'?Math.floor(v.db/2):v.db;
        const miss=rps*(1-v.hit/100),dbCap=dbActive*1500,u=dbCap?miss/dbCap:Infinity;
        const latency=u<1?5*v.hit/100+30/(1-u)*(1-v.hit/100):Infinity;
        const revocation=v.invalidate?1:v.ttl,cost=v.replicas*80+v.db*180+150+(v.invalidate?30:0);
        return {metrics:[metric('入口流量',rps,'req/s'),metric('存活應用節點',active,'台'),metric('DB 讀取',miss,'reads/s'),metric('估計平均跳轉耗時',latency,'ms'),metric('撤銷上限',revocation,'秒'),metric('每月成本',cost,'USD')],
          checks:[
            check('app','應用容量',active*6000>=rps,rps+' req/s',active*6000+' req/s','多補幾台應用節點，預留失去一個 AZ 後仍撐得住的容量。','ch03-regions-zones-datacenters-racks-servers'),
            check('db','DB 利用率',u<=.7,percent(u),'≤ 70%','把快取命中率拉到可驗證的水準，或者補上跨 AZ 的讀取副本。','c05-metadata-cache'),
            check('latency','平均跳轉耗時',latency<=80,fmt(latency)+' ms','≤ 80 ms','把 DB miss 的壓力降下來；快取一旦逼近飽和，讀取排隊延遲就會急劇拉高。','ch02-performance'),
            check('revocation','停用生效',revocation<=5,revocation+' 秒','≤ 5 秒','改用版本失效通知，或者硬把 TTL 壓到 5 秒以內再自行吸收多出來的回源流量。','c15-url-shortening'),
            check('budget','每月預算',cost<=1400,'$'+fmt(cost),'≤ $1,400','先保住故障後的存活容量，再把多餘的副本跟不必要的服務開銷砍掉。','ch02-maintainability-security-cost')
          ],formula:'DB reads = 總流量 × (1 − hit ratio)。讀取等待時間採用 30 / (1 − DB utilization) ms 作為這題的排隊估算模型。'
        };
      }
    },
    {
      id:'orders',title:'尖峰訂單不重複扣款',chapter:'chapter-09',lesson:'ch09-delivery-guarantees',skill:'可靠訊息',minutes:25,
      brief:'平常每秒 60 筆訂單，尖峰會衝到每秒 180 筆並持續一分鐘。尖峰過後兩分鐘內必須把積壓消化完畢，而且重送訂單時絕不能重複扣款。',
      assumptions:'每個 worker 每秒能處理 20 筆訂單，每個 partition 同時只能交給一個 worker 消費；故障時會失去三分之一的 worker。每月預算 $800。',
      fields:[field('workers','Worker 數',3,1,24),field('partitions','Partitions',2,1,24),select('queue','入口行為',0,[[0,'佇列滿時丟棄'],[1,'持久佇列與背壓']]),select('copies','Broker 副本',1,[[1,'1 份'],[3,'3 份，跨故障域']]),select('dedup','扣款去重',0,[[0,'每次重送都扣款'],[1,'操作 ID 與扣款結果原子提交']]),field('retention','訊息保留（分鐘）',5,1,120)],
      reference:{workers:12,partitions:12,queue:1,copies:3,dedup:1,retention:10},
      architecture:v=>['訂單入口',v.queue?'持久佇列':'無保留入口','Partitions × '+v.partitions,'Workers × '+v.workers,v.dedup?'扣款 ID／結果交易':'扣款服務'],
      notes:['寫清楚 DB commit 跟回傳 ACK 的先後順序，並交代萬一 ACK 在半路遺失要怎麼處理。','分別說明「直接拒絕」、「進入排隊」與「請求重送」三種情況下，各自要回給客戶端什麼訊息與狀態碼。'],
      run(v,stage){
        const incoming=stage==='normal'?60:180,lost=stage==='failure'?Math.ceil(v.workers/3):0,workers=v.workers-lost;
        const capacity=Math.min(workers,v.partitions)*20,backlog=Math.max(0,incoming-capacity)*60;
        const drain=backlog===0?0:capacity>60?backlog/(capacity-60):Infinity;
        const oldest=capacity?backlog/capacity:Infinity,cost=v.workers*35+v.partitions*8+v.copies*30+(v.queue?40:0)+(v.dedup?15:0);
        return {metrics:[metric('到達率',incoming,'orders/s'),metric('處理能力',capacity,'orders/s'),metric('尖峰後積壓',backlog,'筆'),metric('回復時間',drain,'秒'),metric('最長預估排隊',oldest,'秒'),metric('每月成本',cost,'USD')],
          checks:[
            check('drain','兩分鐘內追平',drain<=120,fmt(drain)+' 秒','≤ 120 秒','同時補上足夠的 worker 與 partition，確保系統在消化積壓的同時，還有餘力處理持續進來的新訂單。','c06-queue'),
            check('durable','工作可恢復',v.queue===1&&v.copies===3,v.queue?'持久佇列，'+v.copies+' 副本':'可能丟棄','持久佇列、3 副本','把已經接受的訂單寫入持久儲存並跨故障域備份，滿載時明確回傳可重試的拒絕訊息。','ch09-delivery-guarantees'),
            check('dedup','扣款副作用去重',v.dedup===1,v.dedup?'原子去重':'會重複扣款','操作 ID 與結果原子提交','把扣款識別跟扣款結果綁進同一個交易，遇到重送就直接回傳之前記下來的既有結果。','ch09-when-retry'),
            check('retention','保留時間足夠',oldest+60<=v.retention*60,fmt(oldest+60)+' 秒',v.retention*60+' 秒內','拉長訊息保留時間，或想辦法縮小尖峰積壓，別讓還沒輪到處理的舊訂單先被清掉。','c06-full-empty'),
            check('budget','每月預算',cost<=800,'$'+fmt(cost),'≤ $800','從目標吞吐量與恢復期限反推最少需要的資源，避免養一堆用不到的閒置 worker。','ch11-scale-consumption')
          ],formula:'積壓 = max(0, 到達率 − 處理率) × 60；追平時間 = 積壓 / (處理率 − 平常到達率)。'
        };
      }
    },
    {
      id:'rag',title:'為企業文件建立可信 RAG',chapter:'chapter-20',lesson:'c20-rag-security-eval',skill:'檢索與排序',minutes:25,
      brief:'每道問題都需要 4 份關鍵證據，它們在原始檢索結果的順位分別是第 1、4、9、15 名。平常流量 20 queries/s，尖峰會翻倍；系統回答必須完整引用這四份證據，且不同租戶的資料絕對不能互相外洩。',
      assumptions:'每個檢索副本可服務 30 queries/s；輸入 token 單價為每百萬 $2，重排（rerank）每題另計 $0.002，固定系統 prompt 佔用 500 tokens。檢索副本每台每月 $120，依平均 20 queries/s、每日 86,400 秒、每月 30 天攤入每千題成本。每千題總成本上限為 $8。',
      fields:[field('replicas','檢索副本',2,1,12),field('k','檢索候選數',12,4,64),field('chunk','每份證據 tokens',350,100,1000,50),field('context','可用 context tokens',4096,1024,16384,512),select('rerank','重排',0,[[0,'保留原始順位'],[1,'把相關證據移到最前']]),select('acl','權限過濾',0,[[0,'不過濾'],[1,'只在顯示答案時隱藏'],[2,'檢索時與組裝 context 時查目前 ACL']]),field('lag','更新／刪除延遲（秒）',60,1,300)],
      reference:{replicas:3,k:16,chunk:250,context:2048,rerank:1,acl:2,lag:10},
      architecture:v=>['使用者／租戶',v.acl===2?'目前 ACL 過濾':'檢索入口','Top '+v.k+' 候選',v.rerank?'證據重排':'原始排序','Context 預算 '+v.context,'附引用答案'],
      notes:['說明當一份文件被刪除時，這個異動怎麼同步清掉對應的 chunk、索引、ACL 與快取。','替「檢索階段失敗」與「生成階段失敗」各自設計一個可以實際監控的可觀察指標。'],
      run(v,stage){
        const rps=stage==='normal'?20:40,active=v.replicas-(stage==='failure'?1:0),capacity=active*30;
        const relevant=[1,4,9,15],found=relevant.filter(x=>x<=v.k).length,slots=Math.max(0,Math.floor((v.context-500)/v.chunk));
        const evidence=v.rerank?Math.min(slots,found):relevant.filter(x=>x<=Math.min(v.k,slots)).length;
        const used=(v.rerank?Math.min(v.k,slots,found):Math.min(v.k,slots))*v.chunk+500;
        const cost=used*.002+(v.rerank?2:0)+v.replicas*120/(20*86400*30)*1000;
        return {metrics:[metric('查詢流量',rps,'queries/s'),metric('存活檢索容量',capacity,'queries/s'),metric('召回證據',found,'/ 4'),metric('送入模型的證據',evidence,'/ 4'),metric('輸入 token',used,'tokens'),metric('每千題成本',cost,'USD')],
          checks:[
            check('capacity','檢索餘裕',rps<=capacity*.7,rps+' queries/s',fmt(capacity*.7)+' queries/s','多加幾個檢索副本，確保故障發生後依然保有 30% 的容量餘裕。','c12-autoscaling'),
            check('evidence','必要證據完整',evidence===4,evidence+' / 4','4 / 4','候選數至少要撈到第 15 名的證據，再靠重排或開大 context 預算把四份關鍵內容都塞進去。','c20-rag-retrieval'),
            check('acl','租戶隔離',v.acl===2,v.acl===2?'模型前已過濾':'未授權資料可能進入模型','檢索與 context 都確認 ACL','權限過濾必須在把內容丟給模型之前就先執行，租戶專屬的快取也要守住同一條隔離邊界。','c20-rag-security-eval'),
            check('fresh','文件撤銷時效',v.lag<=30,v.lag+' 秒','≤ 30 秒','壓低索引更新與刪除的端到端延遲，並在組裝回答前即時檢查最新的 ACL。','c20-rag-index'),
            check('budget','每千題預算',cost<=8,'$'+money(cost),'≤ $8','別把沒關聯的 context 一起餵給模型；算算看多花一點重排費用能不能省下更多輸入 tokens。','c22-llm-economics')
          ],formula:'證據以完整 chunk 放入 context。重排模式挑選已召回的相關證據；本題固定這四份的相關性標記。'
        };
      }
    },
    {
      id:'llm',title:'百萬 DAU 的 LLM 助理',chapter:'chapter-24',lesson:'c24-capstone-requirements',skill:'LLM 容量設計',minutes:45,capstone:true,
      brief:'系統有 100 萬 DAU，每人每天平均發送 10 次請求，每次輸入 1,200 tokens、輸出 300 tokens。每個 replica 是一組 GPU，平均分散在三個 AZ 裡，尖峰流量會衝到平均的 5 倍；就算掉了一個 AZ，還是得撐住全部尖峰流量。',
      assumptions:'量測基準：每組 replica 的 prefill 吞吐量為 30k tokens/s、decode 為 6k tokens/s、單序列生成速度為 40 tokens/s。每組 GPU 合計提供 128 GiB 的 KV cache 空間，模型在 FP16 下每個 token 佔 128 KiB；每組 GPU 每天租金 $120，其餘固定服務每天 $90，每日總預算 $8,500。',
      fields:[field('replicas','GPU replicas',20,3,180),field('prefix','可共用 prefix（%）',20,0,60),field('context','每序列 KV 預留 tokens',8192,8192,32768,1024),select('kvbytes','KV 精度',2,[[2,'FP16／BF16：2 bytes'],[1,'經品質驗收的 1 byte KV']]),field('output','每請求輸出 tokens',300,100,1200,50),select('admission','入場政策',0,[[0,'無上限排隊'],[1,'租戶配額、期限與 token 預算']])],
      reference:{replicas:66,prefix:30,context:8192,kvbytes:2,output:300,admission:1},
      architecture:v=>['租戶／請求',v.admission?'配額與期限入場':'無界等待','Prefix cache '+v.prefix+'%','Prefill／Decode replicas × '+v.replicas,'KV '+v.context+' tokens／序列','串流回傳／追蹤'],
      notes:['替 TTFT 與 token 輸出間隔（TPOT）訂出各自的 SLO，並設計一組可以重現的混合長短請求壓測。','挑選一個模型供應商故障或算力成本暴漲的情境，交代替代模型的選擇、品質門檻以及費用上限。','比較「加開 replicas」、「縮短輸出上限」與「壓低 KV cache 精度」這三種方案，指出哪一種會直接改到對使用者的產品承諾。'],
      run(v,stage){
        const average=1e6*10/86400,rps=average*(stage==='normal'?1:5),lost=stage==='failure'?Math.ceil(v.replicas/3):0,active=v.replicas-lost;
        const input=rps*1200*(1-v.prefix/100),output=rps*v.output,prefill=active?input/(active*30000):Infinity,decode=active?output/(active*6000):Infinity;
        const kvGiB=128*1024*v.context*(v.kvbytes/2)/Math.pow(2,30),slots=Math.floor(128/kvGiB),concurrent=rps*(.3+v.output/40),needed=active?concurrent/active:Infinity;
        const cost=v.replicas*120+90;
        return {metrics:[metric('請求流量',rps,'req/s'),metric('存活 replicas',active,'台'),metric('Prefill 利用率',prefill*100,'%'),metric('Decode 利用率',decode*100,'%'),metric('每台在途序列',needed,'條'),metric('每台 KV 序列容量',slots,'條'),metric('每日成本',cost,'USD')],
          checks:[
            check('prefill','Prefill 餘裕',prefill<=.7,percent(prefill),'≤ 70%','多配幾組 replicas，或把經過驗證的可共用 prefix 放進快取來省下 prefill 算力。','c19-prefill-decode'),
            check('decode','Decode 餘裕',decode<=.7,percent(decode),'≤ 70%','用失去一個 AZ 後剩下的存活節點反推該部署多少量；別忘了 prefix cache 幫不了輸出 token 的 decode 算力。','c24-capstone-requirements'),
            check('kv','KV 記憶體',needed<=slots,fmt(needed)+' 條／台',slots+' 條／台','調低每條序列的保留長度、增加 replicas，或改用通過品質驗收的 KV cache 量化精度。','c19-kv-cache'),
            check('contract','產品輸出承諾',v.output>=300,v.output+' tokens','≥ 300 tokens','這項產品對使用者承諾了 300 tokens 的輸出空間，請用足夠的算力守住這個承諾。','c24-capstone-requirements'),
            check('admission','過載可控制',v.admission===1,v.admission?'配額與期限已設定':'無界排隊','配額、期限、token 預算','把入場規則跟排隊上限訂清楚，算力吃緊時明確回傳可重試狀態，避免拖垮其他租戶。','c24-capstone-failures'),
            check('budget','每日預算',cost<=8500,'$'+fmt(cost),'≤ $8,500','先把故障後的必要餘裕留足，再檢查是不是開過頭了；拿精度調整跟 prefix 快取的省錢效果來比較看看。','c22-llm-economics')
          ],formula:'RPS = DAU × 每日請求 / 86400 × 尖峰倍率；prefill 與 decode 分別計算。每台在途序列用 RPS × (0.3 + output / 40) / 存活 replicas 估算。'
        };
      }
    },
    {
      id:'training',title:'讓 70B 訓練跑完也能恢復',chapter:'chapter-18',lesson:'c18-training-recovery',skill:'分散式訓練',minutes:30,
      brief:'要幫 70B 模型訓練 1T tokens，目標在 60 天內跑完；optimizer 與相關訓練狀態合計每個參數佔 16 bytes。規劃時也得把網路變慢與機器當機算進去。',
      assumptions:'單張 GPU 記憶體為 80 GB、峰值算力 300 TFLOP/s、每小時租金 $2；activations 與暫存區預留 32 GB。遇到慢網路時 MFU 會掉到原本的四分之三；故障階段會失去 1/8 的 GPU 且每天重啟兩次。總算力預算 $3M。',
      fields:[field('gpus','GPU 數量',512,32,2048,32),select('shards','每個分片群組 GPU',16,[[1,'1'],[2,'2'],[4,'4'],[8,'8'],[16,'16'],[32,'32'],[64,'64'],[128,'128'],[256,'256']]),field('mfu','正常 MFU（%）',40,10,60),field('interval','Checkpoint 間隔（分鐘）',60,10,120,5),field('bandwidth','Checkpoint 吞吐量（GB/s）',2,1,20)],
      reference:{gpus:1024,shards:32,mfu:45,interval:30,bandwidth:10},
      architecture:v=>['資料分片／讀取游標','GPU × '+v.gpus,'分片群組 × '+v.shards,'Optimizer／RNG 狀態','Checkpoint 每 '+v.interval+' 分鐘','故障恢復／續訓'],
      notes:['列出一次 checkpoint 裡包含哪些訓練狀態，以及怎麼確保所有分片都對齊同一個訓練步數。','說明你所假設的實測 MFU，是在什麼樣的 batch size、sequence length 與網路拓樸下量出來的。'],
      run(v,stage){
        const active=v.gpus-(stage==='failure'?Math.ceil(v.gpus/8):0),mfu=v.mfu/100*(stage==='peak'?.75:1),memory=70*16/v.shards+32;
        const checkpoint=70*16/v.bandwidth,failurePerDay=stage==='failure'?2:0;
        const overhead=checkpoint/(v.interval*60)+failurePerDay*(v.interval*30+checkpoint)/86400;
        const rawDays=6*70e9*1e12/(active*300e12*mfu)/86400,days=overhead<1?rawDays/(1-overhead):Infinity,cost=v.gpus*2*24*days;
        return {metrics:[metric('存活 GPU',active,'張'),metric('每 GPU 記憶體',memory,'GB'),metric('Checkpoint 寫入',checkpoint,'秒'),metric('Checkpoint／恢復開銷',overhead*100,'%'),metric('預估完成時間',days,'天'),metric('總算力成本',cost,'USD')],
          checks:[
            check('layout','分片配置',v.shards<=active&&active%v.shards===0,active+' GPU / '+v.shards+' shards','整數個分片群組','確保無論是正常情況或故障少了一批 GPU 後，剩下的卡數都還能剛好湊成整數個分片群組。','c18-parallelism'),
            check('memory','單卡記憶體',memory<=72,fmt(memory)+' GB','≤ 72 GB','拉高狀態分片數來分攤權重與 optimizer 記憶體，同時把 activations 與暫存加上 10% 安全空間算進去。','c18-training-memory'),
            check('overhead','恢復開銷',overhead<=.15,percent(overhead),'≤ 15%','拉高 checkpoint 寫入吞吐量，並在儲存頻率與故障重算浪費的時間之間找平衡點。','c18-training-recovery'),
            check('deadline','完成期限',days<=60,fmt(days)+' 天','≤ 60 天','加開有效算力或把實測 MFU 拉上來，並記得連同 I/O 與故障恢復時間一起重算。','c18-training-recovery'),
            check('budget','算力總預算',cost<=3e6,'$'+fmt(cost),'≤ $3,000,000','看總預算要算「GPU 數量 × 總訓練天數」，別只盯著單日租金看。','c18-training-memory')
          ],formula:'計算量採 6 × 參數量 × tokens。Checkpoint／恢復開銷 = 寫入時間 / 間隔 + 每日故障次數 × (半個間隔 + 載入時間) / 86400。'
        };
      }
    },
    {
      id:'recommendation',title:'推薦頁在特徵庫故障時繼續服務',chapter:'chapter-23',lesson:'c23-recommendation',skill:'檢索與排序',minutes:25,
      brief:'平常流量 1,000 req/s，尖峰來到 2,500 req/s。每次推薦至少要精排 1,000 個候選項目，估計回應時間必須壓在 150 ms 以內。就算特徵庫突然變慢，系統還是要能吐出可用的推薦結果。',
      assumptions:'每台 ranking replica 可處理 200 req/s；每個候選項目耗時 0.2 ms，其餘固定流程 35 ms。故障時會失去四分之一的 replica，而且特徵庫會額外卡住 200 ms；若改用備選特徵則只多花 10 ms。每月預算 $2,000。',
      fields:[field('replicas','Ranking replicas',8,1,48),field('candidates','精排候選',1000,500,5000,100),field('parallel','並行路數',10,1,100),field('freshness','備選特徵最大年齡（秒）',300,30,900,30),select('fallback','特徵庫逾時',0,[[0,'繼續等待'],[1,'使用有時效上限的備選特徵']])],
      reference:{replicas:20,candidates:1000,parallel:32,freshness:60,fallback:1},
      architecture:v=>['候選召回 ≥ '+v.candidates,v.fallback?'線上／備選特徵':'線上特徵庫','Ranking × '+v.replicas,'每次並行 '+v.parallel,'即時庫存過濾','推薦頁'],
      notes:['替備選特徵的資料新鮮度訂一個可監控的上限，並交代超過期限時系統該怎麼降級。','先定出縮減候選數對推薦品質的影響指標，再拿來跟省下的延遲做取捨。'],
      run(v,stage){
        const rps=stage==='normal'?1000:2500,active=v.replicas-(stage==='failure'?Math.ceil(v.replicas/4):0),util=rps/(active*200);
        const rank=Math.ceil(v.candidates/v.parallel)*.2,feature=stage==='failure'?(v.fallback?10:200):0,latency=util<1?35+rank/(1-util)+feature:Infinity;
        const cost=v.replicas*70+v.parallel*2+6000/v.freshness;
        return {metrics:[metric('請求流量',rps,'req/s'),metric('存活 replicas',active,'台'),metric('服務利用率',util*100,'%'),metric('精排本身耗時',rank,'ms'),metric('估計回應時間',latency,'ms'),metric('每月成本',cost,'USD')],
          checks:[
            check('latency','回應期限',latency<=150,fmt(latency)+' ms','≤ 150 ms','加開 replicas 來縮短排隊等待，或者在不犧牲候選品質的前提下提高並行路數。','c23-search-ranking'),
            check('candidates','候選品質門檻',v.candidates>=1000,v.candidates+' 個','≥ 1,000 個','至少要保住題目規定的最低候選數量，把最佳化的力氣花在並行排程跟擴充容量上。','c23-recommendation'),
            check('fallback','特徵故障可降級',v.fallback===1,v.fallback?'有界備選特徵':'依賴持續阻塞','啟用備選特徵','替特徵庫加上嚴格的 deadline，一旦逾時就立刻切換成受新鮮度限制的備選特徵。','c13-circuit-breaker'),
            check('freshness','備選特徵時效',v.freshness<=120,v.freshness+' 秒','≤ 120 秒','縮短備選特徵的更新週期，並持續監測線上實際吃到的資料年齡。','c17-feature-store'),
            check('budget','每月預算',cost<=2000,'$'+fmt(cost),'≤ $2,000','把並行路數、節點數量與特徵更新的成本放在一起比，並記得留出故障後的必要餘裕。','c23-search-ranking')
          ],formula:'Rank 時間 = ceil(候選 / 並行路數) × 0.2 ms。回應估計 = 35 + rank / (1 − utilization) + 特徵等待。'
        };
      }
    }
  ];
  if(extra)scenarios.push(...extra.scenarios);
  const baseSources={
    redirect:[{title:'Redis：快取失效與 client-side caching',url:'https://redis.io/docs/latest/develop/clients/client-side-caching/'}],
    orders:[{title:'Apache Kafka：持久日誌與傳遞語意',url:'https://kafka.apache.org/design/'}],
    rag:[{title:'RAG 原始研究',url:'https://arxiv.org/abs/2005.11401'}],
    llm:[{title:'PagedAttention：KV cache 與推論服務',url:'https://arxiv.org/abs/2309.06180'}],
    training:[{title:'ZeRO：模型狀態分片',url:'https://arxiv.org/abs/1910.02054'}],
    recommendation:[{title:'Google：候選生成與推薦排序',url:'https://research.google/pubs/deep-neural-networks-for-youtube-recommendations/'}]
  };
  for(const s of scenarios)if(baseSources[s.id])s.sources=baseSources[s.id];
  const chapterMap={
    redirect:[1,2,3,5,15],orders:[4,6,9,10,11],rag:[5,16,20,22],llm:[2,3,12,19,22,24],training:[3,6,10,18],recommendation:[13,17,23],
    chat:[4,8,9,11],feed:[4,5,8,11],collab:[4,7,9],search:[7,9,16,23],pipeline:[6,7,9,10],video:[3,8,10],filesync:[4,7,9],
    'rate-limit':[5,12,13],ticketing:[2,7,9,12],payments:[5,7,9],webhooks:[4,9,13],observability:[2,7,14,16,22],scheduler:[6,9,12,21],geo:[7,11,17]
  };
  for(const s of scenarios)s.relatedChapters=[...new Set([s.chapter,...(chapterMap[s.id]||[]).map(n=>'chapter-'+String(n).padStart(2,'0'))])];
  const reasoningFields=[
    {key:'requirements',label:'需求與範圍',prompt:'誰會使用？寫出流量、延遲、資料正確性與成本門檻。',levels:['只列產品或技術名稱。','指出使用者與主要流程，但成功門檻仍模糊。','用流量、期限、正確性與成本定義可驗收的需求，說明範圍。','處理互相衝突的需求，指出誰決定優先順序及什麼證據會改變範圍。']},
    {key:'estimate',label:'估算與單位',prompt:'列出最關鍵的算式、單位與故障後存活容量。',levels:['只有結果，沒有算式與單位。','有主要算式，尚未處理尖峰或故障後的有效容量。','算式、單位、利用率和故障後存活容量都可重算。','做過敏感度分析，指出哪個不確定假設最值得先實測。']},
    {key:'decisions',label:'設計取捨',prompt:'為什麼選這個配置？比較另一個可行方案，說出代價。',levels:['只寫出選用的元件。','提出原因，尚未公平比較替代方案。','用相同工作負載比較至少兩個可行方案，說明成本與風險。','說明何時應改選另一方案，並設計小規模實驗驗證關鍵差異。']},
    {key:'failure',label:'故障與恢復',prompt:'選一個故障，寫出接受、持久化、回應與重試的順序。',levels:['只有「重試」或「備援」等名稱。','描述故障現象與初步處理。','推演接受、持久化、回應、重送及恢復順序，處理重複或遺失。','以反例攻擊流程，定義資料不變量、恢復上限與人工接手條件。']},
    {key:'validation',label:'實測與上線',prompt:'用什麼負載、指標與失敗門檻驗證？何時停止放量或回退？',levels:['只寫「測試」或「監控」。','有指標，尚未定義負載與停止門檻。','定義工作負載、觀察時間、成功與停止門檻，以及回退步驟。','安排故障注入、資料對帳與觀察責任，說明回退後如何驗證恢復。']}
  ];
  function portfolio(state=snapshot()){
    return scenarios.filter(s=>state.drafts&&state.drafts[s.id]).map(s=>{
      const d=state.drafts[s.id],reasoning=Object.assign({},d.reasoning||{});
      if(!reasoning.decisions&&d.notes)reasoning.decisions=d.notes;
      return {id:s.id,title:s.title,chapter:s.chapter,relatedChapters:s.relatedChapters.slice(),values:Object.assign({},d.values||{}),results:JSON.parse(JSON.stringify(d.results||{})),notes:d.notes||'',reasoning,reasoningReviews:JSON.parse(JSON.stringify(d.reasoningReviews||{})),assisted:!!d.assisted,architecture:d.architecture?JSON.parse(JSON.stringify(d.architecture)):null,updatedAt:d.updatedAt||0};
    });
  }
  function reviewLevel(value){return typeof value==='number'&&Number.isInteger(value)&&value>=0&&value<=3?value:typeof value==='string'&&/^[0-3]$/.test(value)?Number(value):-1;}
  function critique(id,values,results={},reasoning={},reviews={}){
    const s=find(id),tested=stages.filter(st=>results[st.id]&&results[st.id].valid);
    const failed=tested.flatMap(st=>evaluate(id,values,st.id).checks.filter(c=>!c.pass).map(c=>({stage:stageLabel(id,st.id),label:c.label,actual:c.actual,target:c.target,fix:c.fix,lesson:c.lesson})));
    const items=reasoningFields.map(f=>{const r=reviews[f.key]||{},level=reviewLevel(r.level),evidence=String(r.evidence||'').trim(),hasDraft=!!String(reasoning[f.key]||'').trim();return {key:f.key,label:f.label,level,evidence,hasDraft,reviewed:hasDraft&&level>=0&&!!evidence,ready:hasDraft&&level>=2&&!!evidence,next:f.levels[Math.min(3,level+1)],levels:f.levels.slice()};});
    const reasoningReview={kind:'self-review',items,reviewed:items.filter(x=>x.reviewed).length,total:items.length,ready:items.every(x=>x.ready)};
    return {tested:tested.length,totalStages:stages.length,failed,missing:reasoningFields.filter(f=>!String(reasoning[f.key]||'').trim()).map(f=>({key:f.key,label:f.label,prompt:f.prompt})),reasoningReview,readyForDiscussion:tested.length===stages.length&&failed.length===0&&reasoningReview.ready,prompts:s.notes.slice(),sources:(s.sources||[]).map(x=>({...x}))};
  }
  function fmt(n){return Number.isFinite(n)?Number(n.toFixed(2)).toLocaleString('en-US',{maximumFractionDigits:2}):'無法追平';}
  function money(n){return Number.isFinite(n)?n.toLocaleString('en-US',{minimumFractionDigits:Math.abs(n)<10?4:2,maximumFractionDigits:Math.abs(n)<10?4:2}):'無法追平';}
  function percent(n){return Number.isFinite(n)?fmt(n*100)+'%':'容量不足';}
  function metric(label,value,unit){return {label,value,unit};}
  function check(id,label,pass,actual,target,fix,lesson){return {id,label,pass:!!pass,actual,target,fix,lesson};}
  function architecture(id,raw){const s=find(id),values=Object.fromEntries(s.fields.map(f=>[f.key,Number(raw&&raw[f.key])]));return s.architecture(values);}
  function defaults(id){const s=find(id);return Object.fromEntries(s.fields.map(f=>[f.key,f.value]));}
  function find(id){const s=scenarios.find(x=>x.id===id);if(!s)throw new Error('未知的設計情境。');return s;}
  function evaluate(id,raw,stage='normal'){
    const s=find(id);
    if(!stages.some(x=>x.id===stage))return {valid:false,error:'請選擇正常、尖峰或故障階段。',score:0,passed:false};
    const v={};
    for(const f of s.fields){
      const rawValue=raw&&raw[f.key];
      if(rawValue===null||rawValue===undefined||String(rawValue).trim()==='')return {valid:false,error:'請填寫「'+f.label+'」。',field:f.key,score:0,passed:false};
      const n=Number(rawValue);
      const allowed=f.options?f.options.some(x=>x.value===n):Number.isFinite(n)&&n>=f.min&&n<=f.max&&Math.abs((n-f.min)/f.step-Math.round((n-f.min)/f.step))<1e-8;
      if(!Number.isFinite(n)||!allowed)return {valid:false,error:'「'+f.label+'」請使用'+(f.options?'提供的選項。':f.min+'–'+f.max+'，間隔 '+f.step+'。'),field:f.key,score:0,passed:false};
      v[f.key]=n;
    }
    const r=s.run(v,stage),passCount=r.checks.filter(c=>c.pass).length;
    return Object.assign({valid:true,id,stage,values:v,passed:passCount===r.checks.length,score:passCount/r.checks.length},r);
  }
  function allStages(id,values){return Object.fromEntries(stages.map(s=>[s.id,evaluate(id,values,s.id)]));}
  function exportMarkdown(id,values,results,notes,reasoning={},reviews={}){
    const s=find(id);
    let out='# '+s.title+'\n\n'+s.brief+'\n\n## 工作負載與假設\n\n'+s.assumptions+'\n\n## 我的設計\n\n';
    for(const f of s.fields){const option=f.options&&f.options.find(o=>o.value===Number(values[f.key]));out+='- '+f.label+'：'+(option?option.label:values[f.key])+'\n';}
    out+='\n## 驗收\n\n| 階段 | 結果 | 通過條件 |\n|---|---|---|\n';
    for(const stage of stages){const r=results&&results[stage.id];out+='| '+stageLabel(s.id,stage.id)+' | '+(r?(r.passed?'通過':'需修改'):'尚未測試')+' | '+(r&&r.valid?r.checks.filter(c=>c.pass).length+' / '+r.checks.length:'—')+' |\n';}
    for(const stage of stages){const r=results&&results[stage.id];if(r&&r.valid){out+='\n### '+stageLabel(s.id,stage.id)+'\n\n';for(const c of r.checks)out+='- '+(c.pass?'通過':'需修改')+'：'+c.label+'，'+c.actual+'；目標 '+c.target+(c.pass?'':'。'+c.fix)+'\n';}}
    out+='\n## 設計取捨\n\n'+(notes&&notes.trim()?notes.trim():'尚未填寫。')+'\n\n## 延伸驗證\n\n'+s.notes.map(x=>'- '+x).join('\n')+'\n\n教材：#'+s.lesson+'\n';
    out+='\n## 設計推理\n\n'+reasoningFields.filter(f=>f.key!=='decisions').map(f=>'### '+f.label+'\n\n'+String(reasoning[f.key]||(f.key==='decisions'?notes:'')||'尚未填寫。')).join('\n\n')+'\n';
    out+='\n## 理由自評與證據\n\n'+reasoningFields.map(f=>{const r=reviews[f.key];return '- '+f.label+'：'+(r&&reviewLevel(r.level)>=0?'自評 '+r.level+' / 3；'+String(r.evidence||'尚未補上佐證資料'):'尚未自評');}).join('\n')+'\n';
    if(s.sources&&s.sources.length)out+='\n## 原始資料\n\n'+s.sources.map(r=>'- ['+r.title+']('+r.url+')').join('\n')+'\n';
    return out;
  }
  function stageLabel(id,stage){if(id==='training')return {normal:'正常訓練',peak:'慢網路',failure:'故障與恢復'}[stage];return stages.find(x=>x.id===stage).title;}
  function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
  function mount(container){
    if(!container||container.dataset.designMounted)return;
    container.dataset.designMounted='true';
    container.classList.add('design-studio');
    const doc=container.ownerDocument,win=doc.defaultView;
    let saved={selected:'redirect',drafts:{}},storageIssue=false;
    try{const stored=JSON.parse(win.localStorage.getItem(storageKey)||'null');if(stored&&typeof stored==='object'&&stored.drafts&&typeof stored.drafts==='object')saved=stored;}catch(e){storageIssue=true;}
    let current=scenarios.some(s=>s.id===saved.selected)?saved.selected:'redirect';
    const requested=pendingScenario||new win.URLSearchParams(win.location.search).get('scenario');if(scenarios.some(s=>s.id===requested))current=requested;
    let result=null,architectureInstance=null;
    function draft(){if(!saved.drafts[current]||typeof saved.drafts[current]!=='object')saved.drafts[current]={values:defaults(current),stage:'normal',results:{},notes:'',assisted:false};
      const d=saved.drafts[current];d.values=Object.assign(defaults(current),d.values);if(!stages.some(s=>s.id===d.stage))d.stage='normal';if(!d.results||typeof d.results!=='object')d.results={};if(!d.reasoning||typeof d.reasoning!=='object'||Array.isArray(d.reasoning))d.reasoning={};if(!d.reasoningReviews||typeof d.reasoningReviews!=='object'||Array.isArray(d.reasoningReviews))d.reasoningReviews={};if(d.notes&&!d.reasoning.decisions)d.reasoning.decisions=d.notes;if(d.assisted&&!d.assistedOn)d.assistedOn=localDay();return d;}
    function save(touch=true){if(touch)draft().updatedAt=Date.now();saved.selected=current;liveState=saved;try{win.localStorage.setItem(storageKey,JSON.stringify(saved));storageIssue=false;}catch(e){storageIssue=true;}const status=container.querySelector('.ds-save-status');if(status)status.textContent=storageIssue?'草稿暫存於本頁；記得匯出設計以免遺失。':'草稿已保存';}
    function render(){
      if(architectureInstance){architectureInstance.destroy();architectureInstance=null;}
      const s=find(current),d=draft();
      for(const st of stages){if(d.results[st.id]&&d.results[st.id].valid)d.results[st.id]=evaluate(current,d.values,st.id);}
      const oldResult=d.results[d.stage];result=oldResult&&oldResult.valid?evaluate(current,d.values,d.stage):null;
      container.innerHTML='<div class="ds-heading"><div><p class="ds-eyebrow">工程專題</p><h2>設計、驗算、修到過關</h2></div><span class="ds-save-status" role="status">'+(storageIssue?'草稿暫存於本頁；記得匯出設計以免遺失。':'草稿已保存')+'</span></div>'+
        '<nav class="ds-quick-nav" aria-label="專題快速導覽"><button type="button" data-ds-jump="config">參數</button><button type="button" data-ds-jump="result">結果</button><button type="button" data-ds-jump="reasoning">設計推理</button><button type="button" data-ds-jump="architecture">自由架構</button></nav>'+
        '<label class="ds-picker-label" for="ds-scenario">選擇專題<select id="ds-scenario" class="ds-picker">'+[...new Set(scenarios.map(x=>x.category||'核心與 AI 系統'))].map(group=>'<optgroup label="'+esc(group)+'">'+scenarios.filter(x=>(x.category||'核心與 AI 系統')===group).map(x=>'<option value="'+x.id+'"'+(x.id===current?' selected':'')+'>'+esc(x.title)+(x.capstone?' · 綜合專題':'')+'</option>').join('')+'</optgroup>').join('')+'</select></label>'+
        '<section class="ds-brief" aria-labelledby="ds-project-title"><div class="ds-brief-top"><h3 id="ds-project-title">'+esc(s.title)+'</h3><span>'+s.minutes+' 分鐘</span></div><p>'+esc(s.brief)+'</p><details><summary>情境數據與模型</summary><p>'+esc(s.assumptions)+'</p></details><a class="ds-lesson" href="#'+s.lesson+'">閱讀相關知識</a>'+(s.sources&&s.sources.length?'<details class="ds-sources"><summary>原始資料</summary><ul>'+s.sources.map(r=>'<li><a href="'+esc(r.url)+'" target="_blank" rel="noopener noreferrer">'+esc(r.title)+'</a></li>').join('')+'</ul></details>':'')+'</section>'+
        '<nav class="ds-stages" aria-label="專題驗收階段">'+stages.map((st,i)=>'<button type="button" data-ds-stage="'+st.id+'"'+(d.stage===st.id?' aria-current="step"':'')+'><span>'+(i+1)+'</span>'+esc(stageLabel(current,st.id))+'<strong data-ds-stage-status="'+st.id+'">'+(d.results[st.id]&&d.results[st.id].passed?'通過':'待驗收')+'</strong></button>').join('')+'</nav>'+
        '<div class="ds-workspace"><section class="ds-design" aria-labelledby="ds-config-heading"><h4 id="ds-config-heading">配置</h4><form class="ds-form" novalidate>'+s.fields.map(f=>{
          const value=d.values[f.key];return '<label for="ds-field-'+f.key+'">'+esc(f.label)+(f.options?'<select id="ds-field-'+f.key+'" name="'+f.key+'">'+f.options.map(o=>'<option value="'+o.value+'"'+(Number(value)===o.value?' selected':'')+'>'+esc(o.label)+'</option>').join('')+'</select>':'<input id="ds-field-'+f.key+'" name="'+f.key+'" inputmode="decimal" type="number" min="'+f.min+'" max="'+f.max+'" step="'+f.step+'" value="'+esc(value)+'">')+'</label>';
        }).join('')+'<div class="ds-actions"><button class="button" type="submit">測試這個設計</button><button type="button" data-ds-action="reset">重新設計</button></div></form>'+
        '<div class="ds-architecture" aria-label="目前架構">'+architecture(current,d.values).map(x=>'<span>'+esc(x)+'</span>').join('')+'</div></section>'+
        '<section class="ds-results" aria-labelledby="ds-results-heading"><h4 id="ds-results-heading">驗收結果</h4><div class="ds-result-body"></div></section></div>'+
        '<section class="ds-notebook"><label for="ds-notes">設計取捨<textarea id="ds-notes" rows="4" placeholder="為什麼選這個配置？下一個要實測的假設是什麼？">'+esc(d.notes||'')+'</textarea></label><details><summary>追問與延伸驗證</summary><ul>'+s.notes.map(n=>'<li>'+esc(n)+'</li>').join('')+'</ul></details>'+
        '<details class="ds-reasoning"><summary>需求、估算與故障推演</summary><div class="ds-reasoning-fields">'+reasoningFields.filter(f=>f.key!=='decisions').map(f=>'<label for="ds-reasoning-'+f.key+'">'+esc(f.label)+'<textarea id="ds-reasoning-'+f.key+'" data-ds-reasoning="'+f.key+'" rows="3" placeholder="'+esc(f.prompt)+'">'+esc(d.reasoning[f.key]||'')+'</textarea></label>').join('')+'</div></details><details class="ds-rubric"><summary>理由自評與佐證資料</summary>'+reasoningFields.map(f=>{const r=d.reasoningReviews[f.key]||{};return '<fieldset><legend>'+esc(f.label)+'</legend><ol start="0">'+f.levels.map(level=>'<li>'+esc(level)+'</li>').join('')+'</ol><label for="ds-review-level-'+f.key+'">目前做到哪一步<select id="ds-review-level-'+f.key+'" data-ds-review-level="'+f.key+'"><option value="">選擇自評</option>'+f.levels.map((level,i)=>'<option value="'+i+'"'+(reviewLevel(r.level)===i?' selected':'')+'>'+i+' · '+['尚未處理','提出方向','有理由與證據','能應對反例'][i]+'</option>').join('')+'</select></label><label for="ds-review-evidence-'+f.key+'">能佐證這項自評的段落、算式或實驗結果<textarea id="ds-review-evidence-'+f.key+'" data-ds-review-evidence="'+f.key+'" rows="2">'+esc(r.evidence||'')+'</textarea></label></fieldset>';}).join('')+'</details><button type="button" class="ds-review-button" data-ds-action="critique">檢視設計與追問</button><div class="ds-critique" aria-live="polite"></div>'+
        '<div class="ds-actions"><button type="button" data-ds-action="export">匯出設計與測試結果</button><button type="button" data-ds-action="baseline">設為比較基準</button></div><details class="ds-reference"><summary>參考設計與取捨</summary><p>將範例帶入三個階段，觀察每一項門檻。</p><dl>'+s.fields.map(f=>{const val=s.reference[f.key],opt=f.options&&f.options.find(o=>o.value===val);return '<div><dt>'+esc(f.label)+'</dt><dd>'+esc(opt?opt.label:val)+'</dd></div>';}).join('')+'</dl><button type="button" data-ds-action="reference">套用參考設計</button></details></section>';
      const architectureHost=doc.createElement('section');architectureHost.id='ds-open-architecture';container.append(architectureHost);
      if(win.ArchitectureWorkbench)architectureInstance=win.ArchitectureWorkbench.mount(architectureHost,{state:d.architecture,scenario:current,onChange:value=>{d.architecture=value;save();},onAttempt:(evaluation,value)=>{if(evaluation.valid)win.dispatchEvent(new win.CustomEvent('course:attempt',{detail:{id:'architecture-'+current+(evaluation.assessment==='transfer'?'-variant-'+evaluation.variant.round:''),skill:find(current).skill,chapter:find(current).chapter,score:evaluation.score,passed:evaluation.passed,kind:'design',assisted:!!value.assisted,assessment:evaluation.assessment||'simulation',variant:evaluation.variant?evaluation.variant.id:null}}));}});
      bind();renderResult();save(false);
    }
    function renderResult(message){
      const s=find(current),d=draft(),body=container.querySelector('.ds-result-body');
      for(const stage of stages){const el=container.querySelector('[data-ds-stage-status="'+stage.id+'"]');if(el)el.textContent=d.results[stage.id]&&d.results[stage.id].passed?'通過':'待驗收';}
      if(message){body.innerHTML='<p class="ds-pending" role="status">'+esc(message)+'</p>';return;}
      if(!result){body.innerHTML='<p class="ds-pending">調整配置後按一下測試，接著用理由自評檢查估算、取捨與故障恢復流程。</p>';return;}
      if(!result.valid){body.innerHTML='<p class="ds-error" role="alert">'+esc(result.error)+'</p>';return;}
      const complete=stages.every(st=>d.results[st.id]&&d.results[st.id].passed);
      const baseline=evaluate(current,d.baseline||defaults(current),d.stage);
      body.innerHTML='<div role="status" aria-live="polite" class="ds-verdict '+(result.passed?'is-pass':'is-revise')+'"><strong>'+(complete?'三階段數值通過':result.passed?'本階段通過':'繼續調整')+'</strong><span>'+result.checks.filter(c=>c.pass).length+' / '+result.checks.length+' 條件通過</span></div>'+
        '<div class="ds-metrics">'+result.metrics.map(m=>'<div><span>'+esc(m.label)+'</span><strong>'+(m.unit==='USD'?money(m.value):fmt(m.value))+' <small>'+esc(m.unit)+'</small></strong></div>').join('')+'</div>'+
        '<ul class="ds-checks">'+result.checks.map(c=>'<li class="'+(c.pass?'is-pass':'is-revise')+'"><div><span class="ds-check-mark" aria-label="'+(c.pass?'通過':'需修改')+'">'+(c.pass?'✓':'!')+'</span><strong>'+esc(c.label)+'</strong></div><p>'+esc(c.actual)+' <span class="ds-target">目標 '+esc(c.target)+'</span></p>'+(c.pass?'':'<p>'+esc(c.fix)+' <a href="#'+c.lesson+'">回到原理</a></p>')+'</li>').join('')+'</ul>'+
        '<details class="ds-comparison"><summary>與起始配置比較</summary><div class="ds-table-wrap"><table><caption>'+esc(stageLabel(current,d.stage))+'</caption><thead><tr><th scope="col">指標</th><th scope="col">基準</th><th scope="col">目前</th></tr></thead><tbody>'+result.metrics.map((m,i)=>'<tr><th scope="row">'+esc(m.label)+'</th><td>'+(baseline.valid?fmt(baseline.metrics[i].value):'—')+'</td><td>'+fmt(m.value)+' '+esc(m.unit)+'</td></tr>').join('')+'</tbody></table></div></details>'+
        '<details><summary>計算方式</summary><p>'+esc(result.formula)+'</p></details>'+
        (result.passed&&!complete?'<button type="button" class="ds-next" data-ds-action="next">測試下一個階段</button>':'');
      const next=body.querySelector('[data-ds-action="next"]');if(next)next.addEventListener('click',()=>{const pending=stages.find(st=>!d.results[st.id]||!d.results[st.id].passed);d.stage=pending.id;save();render();container.querySelector('.ds-stages [aria-current]').focus();});
    }
    function clearReasoningReviews(key){const d=draft();if(key)delete d.reasoningReviews[key];else d.reasoningReviews={};container.querySelectorAll('[data-ds-review-level],[data-ds-review-evidence]').forEach(input=>{if(!key||(input.dataset.dsReviewLevel||input.dataset.dsReviewEvidence)===key)input.value='';});const box=container.querySelector('.ds-critique');if(box)box.textContent='設計已修改，請重新對照理由自評。';}
    function invalidate(){
      const d=draft();for(const field of find(current).fields){d.values[field.key]=container.querySelector('[name="'+field.key+'"]').value;}
      d.results={};result=null;clearReasoningReviews();save();
      container.querySelector('.ds-critique').textContent='';
      container.querySelector('.ds-architecture').innerHTML=architecture(current,d.values).map(x=>'<span>'+esc(x)+'</span>').join('');
      renderResult('配置已修改，重新測試後就會更新結果。');
    }
    function bind(){
      const d=draft();
      container.querySelectorAll('[data-ds-jump]').forEach(b=>b.onclick=()=>{const target=b.dataset.dsJump==='config'?container.querySelector('.ds-design'):b.dataset.dsJump==='result'?container.querySelector('.ds-results'):b.dataset.dsJump==='reasoning'?container.querySelector('.ds-notebook'):container.querySelector('#ds-open-architecture');if(target){target.scrollIntoView({block:'start'});const focus=target.querySelector('h3,h4,textarea,button,input,select,summary');if(focus){if(!focus.matches('textarea,button,input,select,summary'))focus.setAttribute('tabindex','-1');focus.focus({preventScroll:true});}}});
      container.querySelector('.ds-picker').addEventListener('change',e=>{current=e.target.value;save();render();});
      container.querySelectorAll('[data-ds-stage]').forEach(button=>button.addEventListener('click',()=>{d.stage=button.dataset.dsStage;save();render();}));
      const form=container.querySelector('.ds-form');
      form.addEventListener('input',invalidate);
      form.addEventListener('change',e=>{if(e.target.tagName==='SELECT')invalidate();});
      form.addEventListener('submit',e=>{
        e.preventDefault();result=evaluate(current,d.values,d.stage);
        if(!result.valid){delete d.results[d.stage];renderResult();const field=container.querySelector('[name="'+result.field+'"]');if(field)field.setAttribute('aria-invalid','true');save();return;}
        container.querySelectorAll('[aria-invalid]').forEach(el=>el.removeAttribute('aria-invalid'));
        d.results[d.stage]=result;save();renderResult();
        if(win.innerWidth<=1000)container.querySelector('.ds-results').scrollIntoView({block:'start'});
        const completed=stages.every(st=>d.results[st.id]&&d.results[st.id].passed);
        const aggregate=stages.reduce((sum,st)=>sum+(d.results[st.id]&&d.results[st.id].valid?d.results[st.id].score:0),0)/stages.length;
        win.dispatchEvent(new win.CustomEvent('course:attempt',{detail:{id:'design-'+current,skill:find(current).skill,chapter:find(current).chapter,score:aggregate,passed:completed,kind:'design',assisted:!!d.assisted,stage:d.stage,assessment:'simulation'}}));
      });
      container.querySelector('#ds-notes').addEventListener('input',e=>{d.notes=e.target.value;d.reasoning.decisions=d.notes;clearReasoningReviews('decisions');save();});
      container.querySelectorAll('[data-ds-reasoning]').forEach(input=>input.addEventListener('input',()=>{d.reasoning[input.dataset.dsReasoning]=input.value;clearReasoningReviews(input.dataset.dsReasoning);save();}));
      container.querySelectorAll('[data-ds-review-level],[data-ds-review-evidence]').forEach(input=>input.addEventListener(input.tagName==='SELECT'?'change':'input',()=>{const key=input.dataset.dsReviewLevel||input.dataset.dsReviewEvidence;if(!d.reasoningReviews[key])d.reasoningReviews[key]={level:-1,evidence:''};if(input.dataset.dsReviewLevel)d.reasoningReviews[key].level=input.value===''?-1:Number(input.value);else d.reasoningReviews[key].evidence=input.value;save();}));
      const reference=container.querySelector('.ds-reference');
      const markAssisted=()=>{d.assisted=true;d.assistedOn=localDay();save();};
      reference.querySelector('summary').addEventListener('click',()=>{if(!reference.open)markAssisted();});
      reference.addEventListener('toggle',e=>{if(e.target.open)markAssisted();});
      container.querySelectorAll('[data-ds-action]').forEach(button=>button.addEventListener('click',()=>{
        const action=button.dataset.dsAction;
        if(action==='reset'){const usedToday=d.assistedOn===localDay();d.values=defaults(current);d.results={};d.reasoningReviews={};d.stage='normal';d.assisted=usedToday;if(!usedToday)delete d.assistedOn;result=null;save();render();}
        if(action==='reference'){d.values=Object.assign({},find(current).reference);d.results={};d.reasoningReviews={};d.assisted=true;d.assistedOn=localDay();result=null;save();render();renderResult('已套用參考配置，請依序測試三個階段。');}
        if(action==='baseline'){
          const checked=evaluate(current,d.values,d.stage);
          if(!checked.valid){result=checked;renderResult();return;}
          d.baseline=Object.assign({},d.values);save();renderResult('比較基準已更新，之後修改配置就能直接看前後差異。');
        }
        if(action==='critique'){
          const review=critique(current,d.values,d.results,d.reasoning,d.reasoningReviews),box=container.querySelector('.ds-critique');
          box.innerHTML='<h4>設計討論</h4><p>'+review.tested+' / 3 個階段已有測試結果。</p>'+
            (review.failed.length?'<ul>'+review.failed.map(f=>'<li><strong>'+esc(f.stage+'・'+f.label)+'</strong>：'+esc(f.actual+'；目標 '+f.target)+'<p>'+esc(f.fix)+'</p></li>').join('')+'</ul>':review.tested===3?'<p>三個階段的數值門檻都過關了，接著用下面的追問檢查你的假設與恢復流程有沒有漏洞。</p>':'<p>先把還沒跑完的階段測一遍，確認流量與故障條件都撐得住。</p>')+
            (review.missing.length?'<h5>待補齊的推理</h5><ul>'+review.missing.map(f=>'<li><strong>'+esc(f.label)+'</strong>：'+esc(f.prompt)+'</li>').join('')+'</ul>':'')+
            '<h5>理由自評</h5><p>'+review.reasoningReview.reviewed+' / '+review.reasoningReview.total+' 個面向已附上佐證。</p><ul>'+review.reasoningReview.items.map(item=>'<li><strong>'+esc(item.label)+'</strong>：'+(item.reviewed?'自評 '+item.level+' / 3':'尚未完成自評與佐證')+'<p>'+esc(item.next)+'</p></li>').join('')+'</ul>'+(review.readyForDiscussion?'<p>這版設計的數值結果跟佐證都準備齊了，可以拿去邀請同事一起挑戰假設。</p>':'')+'<h5>架構追問</h5><ol>'+review.prompts.map(p=>'<li>'+esc(p)+'</li>').join('')+'</ol><p class="ds-review-note">把這份數值結果、取捨跟佐證資料一起帶進設計討論吧。</p>';
          box.scrollIntoView({block:'nearest'});
        }
        if(action==='export'){
          const markdown=exportMarkdown(current,d.values,d.results,d.notes,d.reasoning,d.reasoningReviews)+(d.architecture?'\n\n## 自由架構與故障演練\n\n```json\n'+JSON.stringify(d.architecture,null,2)+'\n```\n':'');
          const blob=new win.Blob([markdown],{type:'text/markdown;charset=utf-8'}),url=win.URL.createObjectURL(blob),link=doc.createElement('a');
          link.href=url;link.download='system-design-'+current+'.md';doc.body.append(link);link.click();link.remove();win.setTimeout(()=>win.URL.revokeObjectURL(url),1000);
        }
      }));
    }
    win.addEventListener('course:import',()=>{try{const restored=JSON.parse(win.localStorage.getItem(storageKey)||'null');saved=restored&&typeof restored==='object'&&restored.drafts?restored:{selected:'redirect',drafts:{}};current=scenarios.some(s=>s.id===saved.selected)?saved.selected:'redirect';result=null;render();}catch(e){storageIssue=true;render();}});
    liveOpen=id=>{current=id;save();render();return true;};
    render();
  }
  return {scenarios,stages,defaults,evaluate,allStages,exportMarkdown,mount,open,snapshot,storageKey,portfolio,critique,reasoningFields,architecture};
});

/* Original Principal Engineer curriculum. All exercise figures are stated teaching assumptions. */
(function(root,factory){var api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.PrincipalData=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){'use strict';return {
  "version": 1,
  "title": "Principal Engineer",
  "modules": [
    {
      "id": "framing",
      "title": "把模糊要求變成可推翻的問題",
      "phase": "定義方向",
      "level": "Senior → Staff",
      "minutes": 45,
      "prerequisites": [],
      "summary": "從「做一個 AI 平台」這類模糊需求裡，拆出真正要改善的使用者結果、限制條件、未知風險，以及成本最低的驗證方法。",
      "lessonHtml": "<h3>需求從使用者失敗的那一步開始</h3>\n<p>業務說「客服需要 AI」，你先別急著挑模型，拿十張真實工單來看：客服人員到底把時間花在找資料、確認權限、寫回覆，還是等另一組人核准？如果一張工單平均耗時 18 分鐘，其中有 11 分鐘都在等人工審核，就算你把生成回覆從 4 分鐘壓到 1 分鐘，整張工單還是要 15 分鐘。這一步拆解會直接決定你該先做授權流程、搜尋工具，還是生成模型。</p>\n<p>把問題寫成「誰在什麼情境下，因為哪個步驟而損失什麼」，接著定義一個主要結果和兩個保護條件。在本課的假設案例裡，我們要幫小型商戶客服把「首次可用答覆的中位時間」從 18 分鐘降到 10 分鐘，同時確保帳戶資料外洩維持為 0，遇到複雜退費則交回人工處理。每個指標都必須寫明分母、觀察視窗與失敗定義；只看全站平均，很容易掩蓋剛加入的商戶或低資源語言所受的影響。</p>\n<h3>用限制縮小問題，而不是先選技術</h3>\n<table><thead><tr><th>已知條件</th><th>對設計的影響</th><th>成本最低的驗證</th></tr></thead><tbody>\n<tr><td>6 週、2 位工程師</td><td>挑單一工單類型，先整合既有的身分驗證</td><td>手動陪跑 30 張工單</td></tr>\n<tr><td>政策每週更新</td><td>回覆必須附上來源版本與生效時間</td><td>把新舊政策混進測試集</td></tr>\n<tr><td>20% 工單需要授權</td><td>檢索階段就套用帳戶權限過濾</td><td>用同一題切換兩個不同帳戶測試</td></tr>\n<tr><td>高峰為平時 4 倍</td><td>把成本與延遲放在一起估算</td><td>重放高峰期請求的時間序列</td></tr>\n</tbody></table>\n<p>方案至少要列出三條路：維持現況、改善既有流程、導入新系統。別忘了維持現況也有代價——每月 2,000 張工單只要各多花 8 分鐘，就是 266.7 小時的人力消耗。算出這個機會成本，產品、財務和工程團隊才能在同一個基準上做比較。</p>\n<h3>把不確定性排成可執行的驗證順序</h3>\n<p>把未知條件分成需求、技術、資料、組織四類，排出優先順序。先驗證「答案正確率是否真的能減少客服工時」，再來比較向量資料庫；要是前者就不成立，後者的效能優勢再強也換不到業務價值。每個實驗都要事先寫好決策門檻：看到哪個觀察就停手、改方向，或放大投入。</p>\n<p>比方說，兩天手動陪跑的停止條件可以設為：需要人工核准的工單佔比超過 50%，而且核准時間完全沒縮短。一旦觸發這個條件，把第一版改為「先幫客服整理核准材料」，會比繼續加快模型生成速度更有用。請其他團隊補資料時，務必附上決策期限；如果星期五前還沒收到，要改採哪個可撤回的備案，也得一併寫明。</p>\n<h3>讓另一位工程師能接著做</h3>\n<p>一頁問題定義應該涵蓋目標使用者、目前的流程、成功與失敗定義、已知限制、三個選項、最大未知風險，以及下一個實驗。架構圖在這個階段只需要畫出跨資料與責任邊界的部分就好。當別組對目標解讀不同時，直接拿幾張能區分兩種說法的真實工單來對質，別讓名詞定義之爭拖成一場沒完沒了的大會。</p>",
      "exercise": "產品負責人要求「兩個月內統一全公司的 AI 工具」。你手上有 3 位工程師、要服務 6 個團隊，而且目前 40% 的工具使用量沒有來源標記。請寫出一頁問題定義，提出三個可行選項、挑出第一週最值得跑的一個實驗，並寫明停止條件。",
      "workedExample": "<p>本季先集中解決客服查詢政策太慢的問題：在現有介面旁加上搜尋側欄試點，維持原本的回覆流程，暫緩打造通用型代理平台。第一週先陪跑 30 張已去識別化的工單，觀察每張的查詢耗時與可核對來源的比例。如果超過一半的等待時間都卡在人工授權，就轉向先整理核准材料。六週結束前，拿同類型工單做對照；只要出現一次跨帳戶來源洩漏，立刻停用該路徑並修正權限控管。</p>",
      "rubric": [
        {
          "id": "problem",
          "label": "問題與成功條件",
          "levels": [
            "只寫了技術名稱，還沒定義要解決什麼問題。",
            "指出了使用者痛點，但缺少可觀察的結果指標。",
            "目標、分母、觀察視窗與保護條件都定義清楚。",
            "能進一步點出平均值會掩蓋的族群，並提出可推翻自己假設的實驗。"
          ]
        },
        {
          "id": "options",
          "label": "替代方案與投資順序",
          "levels": [
            "只提出了自己偏好的單一方案。",
            "列出了幾個選項，但缺少共同的比較基準。",
            "把維持現況與至少兩個方案擺在一起比較，並先驗證最大未知風險。",
            "停止條件、決策期限、可撤回備案與機會成本前後一致。"
          ]
        }
      ],
      "sources": [
        {
          "title": "GitLab：Principal Engineer 能力框架",
          "url": "https://handbook.gitlab.com/handbook/engineering/careers/matrix/principal/"
        }
      ],
      "caseIds": [
        "principal-roadmap",
        "platform-adoption"
      ]
    },
    {
      "id": "economics",
      "title": "容量、TCO 與機會成本一起算",
      "phase": "定義方向",
      "level": "Staff",
      "minutes": 55,
      "prerequisites": [
        "framing"
      ],
      "summary": "從「每件成功任務的成本」出發，把容量餘裕、故障容錯與工程人力放進同一份決策模型。",
      "lessonHtml": "<h3>先選對分母</h3>\n<p>推論服務每百萬 token 的單價變便宜了，表面看似省錢，但如果回答變差導致使用者反覆重試，總帳反而會變貴。本課以「成功解決一張工單」作為業務單位，資源單位則是 token、GPU 小時與儲存空間 GB。把月總支出除以成功工單數，才是真實的單位成本；一定要把失敗、重試和人工接手的開銷放進分子，才看得出產品真正把錢花在哪裡。FinOps 的 unit economics 框架正是用來把資源消耗對應到業務結果。</p>\n<h3>一份可以重算的成本模型</h3>\n<p>以本課的假設案例來說：每月有 300 萬次請求，平均輸入 1,200 個 token、輸出 300 個 token；題目報價為每百萬輸入 $0.50、輸出 $2.00。算下來每次的模型費用是 1,200 × 0.50 / 1,000,000 + 300 × 2 / 1,000,000 = $0.0012，整個月就是 $3,600。這些是教材設定的基準價，實務上隨時可以替換成你實際拿到的採購報價。</p>\n<p>把周邊開銷加進去：檢索 $800、觀測 $400、待命容量 $1,200，再加上每月維護 40 小時 × $75，月總成本來到 $9,000。如果 80% 的請求成功完成任務，每件成功任務的成本就是 9,000 / 2,400,000 = $0.00375。要是成功率掉到 60%，同樣的總支出會讓單位成本跳到 $0.005，足足貴了三分之一。回答品質會直接改寫系統的經濟性。</p>\n<table><thead><tr><th>決策</th><th>常漏算的成本</th><th>該先問的問題</th></tr></thead><tbody>\n<tr><td>自行託管模型</td><td>空轉閒置、值班負擔、版本升級、容量不足</td><td>在流量低谷與單區失效時，每件成功任務要花多少錢？</td></tr>\n<tr><td>使用供應商 API</td><td>資料傳輸費、最低承諾量、配額限制、退出工程成本</td><td>流量翻倍或服務中斷時，成本和業務結果會怎麼變？</td></tr>\n<tr><td>增加快取</td><td>快取失效、跨租戶權限隔離、陳舊答案風險</td><td>算命中率時，分母有沒有把不能共用的請求算進去？</td></tr>\n<tr><td>整體重寫</td><td>新功能延後交付、雙系統並行維護、團隊培訓成本</td><td>最早哪一批使用者能拿到可驗證的實際收益？</td></tr>\n</tbody></table>\n<h3>容量要承受你承諾的故障</h3>\n<p>假設尖峰流量是 480 requests/s，單台機器實測能穩定承受 100 requests/s，而且我們把目標利用率上限設在 60%。正常運作下，至少需要 ceil(480 / 60) = 8 台。把機器平均分散在三個故障域時，就算失去最大的一域，剩下的機器仍得撐住 8 台的容量，因此最小總數是 12 台：12 − ceil(12 / 3) = 8。只拿平均流量來估容量，等於偷偷把故障容錯的餘裕拿去透支。</p>\n<h3>敏感度分析比單一精確數字更有用</h3>\n<p>替請求量、成功率、平均輸出長度和工程人力各自抓出上下界。假設自建架構每月固定成本 $12,000、邊際成本每次 $0.0003，而託管方案每次 $0.0015，兩者的損益平衡點就在 12,000 / (0.0015 − 0.0003) = 1,000 萬次。如果目前月流量只有 300 萬次，先把不必要的輸出壓短、調整請求路由，通常比急著自建機房更快看到收益。</p>\n<p>決策文件裡一定要寫清楚「何時重新評估」：例如連續三個月超過 1,000 萬次請求，而且團隊有足夠人力接手值班時，才啟動自建試點。這樣既能顧及長期方向，又不影響短期交付，也能避免整組人被一份過早畫出的三年藍圖綁死。</p>",
      "exercise": "拿 inference-budget 三個階段的數據來完成一次 build／buy 決策。把月成本拆成資源、人力與一次性遷移三塊，接著對流量和成功率做敏感度分析，並明確寫出跨過哪個門檻就該切換方案。",
      "workedExample": "<p>這階段先用託管 API，把每次平均輸出從 300 壓到 200 token，同時盯緊任務成功率的保護條件。光是縮減輸出，每個月就能省下 3,000,000 × 100 × 2 / 1,000,000 = $600。自建方案等到流量與值班人力條件同時達標後再啟動試點。比較各方案時，必須把每件成功任務成本、p95 延遲與故障時的服務存活率擺在一起看；萬一換模型後品質下降，多出來的人工接手成本也要一併算進去。</p>",
      "rubric": [
        {
          "id": "cost",
          "label": "成本模型",
          "levels": [
            "只列了雲端帳單費用。",
            "分列了各項直接成本。",
            "直接成本、工程人力、遷移費用與成功率都有明確分母。",
            "敏感度分析、損益平衡點與重評門檻寫得夠清楚，另一人也能直接重算。"
          ]
        },
        {
          "id": "capacity",
          "label": "容量與故障",
          "levels": [
            "只按平均流量來配置機器數量。",
            "考慮到了尖峰流量。",
            "能從目標利用率與「失去最大故障域」推導出所需台數。",
            "進一步驗證容量模型對流量偏斜、排隊與配額限制的敏感度。"
          ]
        }
      ],
      "sources": [
        {
          "title": "FinOps Foundation：Unit Economics",
          "url": "https://www.finops.org/framework/capabilities/unit-economics/"
        }
      ],
      "caseIds": [
        "inference-budget"
      ]
    },
    {
      "id": "rfc",
      "title": "寫出能促成跨團隊決策的 RFC",
      "phase": "跨團隊交付",
      "level": "Staff → Principal",
      "minutes": 60,
      "prerequisites": [
        "framing",
        "economics"
      ],
      "summary": "把各組的意見衝突轉譯成可比較的決策條件，讓執行擁有人、最後拍板者與保留異議都有明確落點。",
      "lessonHtml": "<h3>讓讀者能在第一頁做決定</h3>\n<p>一份 RFC 的第一頁，先講清楚需要做什麼決定、什麼時候拍板、誰要承接後續結果；背景資訊只留下會影響選擇的條件就好。假設三個團隊正在爭論要不要共用事件平台：交易組在乎不能重複扣款，分析組希望快速加上新事件欄位，而平台組只有兩位值班工程師。把這三條限制擺進同一張比較表，比畫出一張龐大的全公司架構圖更能推進協商。</p>\n<table><thead><tr><th>選項</th><th>誰最先受益</th><th>主要代價</th><th>退出方式</th></tr></thead><tbody>\n<tr><td>各組維持現況</td><td>既有交付節奏不受干擾</td><td>事件格式定義與維運工作重複</td><td>維持目前的 API 即可</td></tr>\n<tr><td>共用契約與工具，各自部署運作</td><td>分析端接入新事件的速度變快</td><td>必須維護版本相容性與多份部署</td><td>保留既有的發布路徑</td></tr>\n<tr><td>統一執行平台</td><td>大幅減少重複維運</td><td>平台故障會波及所有團隊，遷移成本高</td><td>保留舊版消費游標與路由切換開關</td></tr>\n</tbody></table>\n<p>先把不可妥協的條件寫成可觀察的系統行為——例如同一筆業務操作重試時絕不會重複扣款、任何消費者都能讀取上一個 schema 版本、平台組每週新增的人工介入不超過兩小時。把這些硬條件談定後再聊技術偏好，因為單靠一句「我比較喜歡 Kafka」解決不了別組的交付風險。</p>\n<h3>有異議時，把爭點縮成一個可驗證的實驗</h3>\n<p>交易組擔心共用平台會拖慢發布節奏，平台組則認為各做各的維護成本太高。與其空談，不如挑兩個低風險事件跑四週試點：用同一種欄位變更，實測一次接入耗時、故障恢復時間與部署獨立性。事先約定好繼續投資的門檻——例如接入時間從五天縮到兩天、沒有新增跨組同步發布的依賴、值班負擔仍在預算內。有這些條件在，雙方在結果不如預期時才有調整主張的依據。</p>\n<h3>決策權與執行責任要對得上</h3>\n<p>RFC 裡必須指名一位最後拍板者、各領域必須給意見的審查人，以及每個階段的執行擁有人。請資料擁有人確認保留與刪除策略、請安全團隊確認權限邊界，並請接收服務的團隊點頭認領值班工作量。沒有附上承接人力的「交給平台組處理」，交付之後只會變成無人認領的隱形排程。</p>\n<p>評審期限一到，就根據已知條件做出可撤回的決策。把保留異議寫成「擔心什麼、什麼觀察能證實這個擔心、誰負責追蹤、何時重新檢視」，既能留下真實爭點，又不至於卡住其他人繼續往前做。遇到需要跨季重金投入的計畫，就拆出下一個能獨立驗證的階段。</p>\n<h3>決策段落可以這樣寫</h3>\n<p>「本季先採共用契約、分開部署運作。交易組擁有付款事件的業務語義，平台組負責維護相容性測試與接入工具。前四週先接兩個消費者驗證；只要接入時間仍超過兩天，就優先整修工具；一旦出現跨組同步部署的依賴，立刻停止擴大範圍。第六週再依照實際接入工時、值班工時與破壞性變更次數，重新決定是否往統一執行平台收斂。」這一段短短幾句，同時交代了方向、責任、失敗條件與重評時點。</p>\n<p>站到 Principal 的高度，RFC 還得回答機會成本：選了這條路之後，哪些團隊能少做重複功、哪些計畫必須往後排、誰需要補足不同的技術能力。組織層級的影響力，靠的是能交付的承諾與真實結果。</p>",
      "exercise": "寫一份兩頁 RFC：六組團隊準備共用事件平台，但交易組拒絕同步部署，分析組要求一週內就能接入新事件。請提出三個可行選項、規劃四週試點、釐清各組責任，並寫下一條值得保留的異議。\n\n進階挑戰：對照下方的完整範例改寫自己的決策文件，試著替換其中一個重要限制條件，再指出哪一個決定會跟著改變。",
      "workedExample": "<h3>可審閱範例：RFC-事件接入 01</h3>\n<p><strong>需要做出的決策：</strong>在四週內導入共同的事件契約與接入工具，執行環境則維持由各組自行擁有。最後決策者為跨組技術負責人；交易組與分析組分別核准業務語義及使用需求；平台組承接工具開發與相容性測試。試點投入上限為 8 工程師週，一旦逾期或想擴大範圍，必須重新送審。</p>\n<p><strong>要解決的問題：</strong>六組團隊目前每次接入新事件平均耗時 40 小時，其中 18 小時花在對齊欄位定義、10 小時反覆確認權限、12 小時才在做實作。統一執行環境雖然能省下維運人力，但目前沒有證據顯示維運才是拖慢接入的主因。先把契約與權限打通，才能在維持各組獨立發布的前提下把價值送到使用者手上。</p>\n<table><thead><tr><th>方案</th><th>四週內可交付的成果</th><th>風險與代價</th><th>成立條件</th></tr></thead><tbody>\n<tr><td>A：各組各自補齊文件</td><td>6 份事件範例與各組聯絡窗口</td><td>欄位與權限還是得反覆人工確認；每次變更都要多處同步</td><td>未來新接入需求極少，且各領域差異遠大於共用部分</td></tr>\n<tr><td>B：共同契約、各自獨立運作</td><td>schema 範例、相容性測試、自助權限申請路徑</td><td>平台組要維護工具；各組繼續各自維運服務</td><td>共用業務語義可定義清楚，且團隊需要獨立發布節奏</td></tr>\n<tr><td>C：統一執行平台</td><td>兩個事件遷移進共用平台服務</td><td>值班風險集中、故障影響面擴大、接入與遷移綁在一起</td><td>重複維運佔了多數成本，而且平台組有足夠容量承接</td></tr>\n</tbody></table>\n<p><strong>選擇 B 的理由：</strong>目前已確認的接入摩擦主要卡在契約與權限，而且交易組每週需要獨立發布三次。方案 B 直接針對這兩個限制下手，同時也替將來是否收斂到集中平台保留了退路。如果試點跑完發現多數成本其實花在重複維運，第六週再把方案 C 帶回評審。</p>\n<p><strong>事件契約：</strong>每筆事件必須包含 event_id、entity_id、entity_version、event_type、occurred_at；其中 event_id 只用來辨識同一封訊息，真正的業務冪等鍵由交易組定義。生產者擁有欄位語義；新增可選欄位時必須確保舊消費者能繼續正常運作；要移除欄位前，得先量測確認已無任何使用方。消費者（consumer）恢復時一律從最後成功處理的游標接續，重送訊息絕不能再次觸發扣款。</p>\n<p><strong>驗收與切換步驟：</strong>第 1 週挑兩個低風險事件建立基線；第 2 週開始影子消費，核對業務欄位是否一致；第 3 週讓第二組團隊只看文件完成接入；第 4 週實際演練訊息延遲、重送與版本回退。過關門檻是中位接入時間 ≤ 12 小時、平台組每組支援 ≤ 4 小時、零同步發布依賴；全數達標後才接第三組。</p>\n<p><strong>保留的異議：</strong>交易組擔心共用 schema 的審批流程會拖慢發布速度。我們約定：只要是一次非破壞性變更，若等待平台審核超過一個工作天，領域負責人（owner）在相容性測試通過後就能自行發布——平台組負責維護自動化規則，不逐筆卡關人工審批。</p>\n<p><strong>停止與承接條件：</strong>如果第二組團隊接入時還是得靠原作者代為操作，立刻停止替平台加新功能，先回頭修順卡點。接收團隊也必須親自完成一次重送恢復演練，才算真正完成接入。萬一需要退出試點，只要保留原消費者與游標、停掉新增訂閱即可。</p>\n<h4>挑戰情境：分析組要求兩天內新增不相容欄位</h4>\n<p>參考處理：保留舊版事件格式，另外發布一個平行的版本讓分析組先接；再用轉接層（adapter）維持交易組原本的業務語義。觀察兩週確認新需求已經穩定後，再排定舊版退役時間。這段期間新增的維護成本由需求組與平台組共同承接。如果追查後發現這個不相容變更其實源自錯誤的業務定義，就得回到事件負責人那邊修好語義，不要靠一直疊新版本來掩蓋問題。</p>",
      "rubric": [
        {
          "id": "decision",
          "label": "決策可執行性",
          "levels": [
            "只提出了主觀的架構主張。",
            "列出了選項與推薦方案。",
            "選項比較、各組責任、決策期限與退出方式都明確。",
            "不同團隊都能獨立交付，保留異議也有可驗證條件與重評時點。"
          ]
        },
        {
          "id": "alignment",
          "label": "利益衝突的處理",
          "levels": [
            "把持不同意見的團隊直接當成阻力。",
            "單純列出各組各自的需求清單。",
            "找出共同目標，並設計出能區分雙方主張的試點。",
            "方案確實調整了工作分配與機會成本，接收團隊也明確點頭承接。"
          ]
        }
      ],
      "sources": [
        {
          "title": "GitLab：Principal Engineer 能力框架",
          "url": "https://handbook.gitlab.com/handbook/engineering/careers/matrix/principal/"
        },
        {
          "title": "CNCF：Platform Engineering Maturity Model",
          "url": "https://tag-app-delivery.cncf.io/whitepapers/platform-eng-maturity-model/"
        }
      ],
      "caseIds": [
        "platform-adoption",
        "principal-roadmap"
      ]
    },
    {
      "id": "migration",
      "title": "資料遷移：影子讀取、切流與退路",
      "phase": "跨團隊交付",
      "level": "Senior → Principal",
      "minutes": 70,
      "prerequisites": [
        "rfc"
      ],
      "summary": "用一份可重播的業務紀錄，設計出從舊系統走到新系統的每一個可恢復階段。",
      "lessonHtml": "<h3>先決定遷移期間誰才是權威</h3>\n<p>把訂單資料從舊資料庫搬到新服務，最危險的時刻就是兩邊都以為自己可以接收寫入。動手前先把每個階段的讀取、寫入與事件來源標示清楚：複製階段依然由舊系統接收寫入，新系統只做影子查詢；切換寫入後由新系統接手，舊系統則維持可讀並接收相容的同步變更。每筆業務操作都得帶上穩定的 operation_id，重試時沿用同一個識別碼。</p>\n<p>AWS 的 strangler fig 模式教我們如何把功能逐段替換掉，而 outbox 模式則把業務更新和待發事件放進同一筆交易。套用到本課的遷移實戰時，重點在於找出可以安全切換的邊界，並確保交易提交後的事件一定能被重送。事件接收端靠業務操作識別碼判斷是否已經處理過，更新順序則看個別實體的版本號，而不是盲目相信牆上時鐘。</p>\n<h3>建立能追上即時變更的資料路徑</h3>\n<p>來看本課的假設案例：舊表有 1,200 萬筆歷史資料，回填與增量共用每秒 2,000 筆的處理能力，背景同時每秒新增 500 筆。扣掉新增流量後，淨追趕速率只剩每秒 1,500 筆，大概需要 8,000 秒、也就是 133.3 分鐘才能追平。如果實務上分成兩條獨立管線，回填完成時間和增量延遲務必分開監控——把兩者混成單一進度百分比，很容易掩蓋「增量永遠追不上」的尾巴問題。</p>\n<table><thead><tr><th>遷移階段</th><th>放大流量前要拿到的證據</th><th>觸發停止時的動作</th></tr></thead><tbody>\n<tr><td>快照與增量</td><td>游標界線連續無缺口，更新與刪除重播結果都正確</td><td>暫停將影子資料用於任何正式用途，保留完整來源事件</td></tr>\n<tr><td>影子讀取</td><td>逐個業務欄位比對結果，只排除預期內的格式差異</td><td>固定讀取流量走舊系統，修正資料轉換規則</td></tr>\n<tr><td>小比例切流</td><td>新路徑的錯誤率、延遲與金額不變量全數過關</td><td>停止繼續放大比例，按既定路由規則退回舊路徑</td></tr>\n<tr><td>新系統接手寫入</td><td>逆向同步能完整保留新寫入的業務語義</td><td>一旦舊版無法表達新資料，立刻改採前向修復</td></tr>\n<tr><td>舊系統退役</td><td>確認已無呼叫方，資料保存與維運責任完成移轉</td><td>延後退役時程，不影響新系統對外服務</td></tr>\n</tbody></table>\n<h3>退回舊程式碼以前，先想清楚新寫進來的資料怎麼辦</h3>\n<p>新版本上線了「分期退款」，舊版本卻只看得懂全額退款——這時候直接退版切回舊程式，新資料的語義就會當場遺失。實務上請採 expand／migrate／contract 三步走：先讓舊版本容忍新欄位並繼續讀寫相容格式，再做資料遷移，等到所有讀寫端都徹底離開舊契約後才刪掉欄位。碰到無法逆轉的業務動作，回復策略就該改成「先停掉新增動作、修正狀態後再向前恢復」。</p>\n<h3>測試一定要重現切換邊界</h3>\n<p>利用專題裡的 SQLite ledger 來實測：故意在「交易已提交但 ACK 還沒送回」的那一瞬間注入故障，然後拿同一筆請求重送；接著打亂不同帳戶的事件順序、重複投遞、在刪除事件之後又塞入舊事件，最後核對各帳戶餘額與總金額。金額守恆、同一操作只生效一次、舊版本絕不覆蓋新版本，這些業務判準遠比「兩邊資料表列數相同」更有用。</p>\n<p>交付遷移方案時，請一併附上切換指令、儀表板門檻、值班擁有人和演練紀錄。下一位值班工程師光看這份文件，就該能決定要繼續、停止還是修復，不需要去猜原作者當時到底在想什麼。</p>",
      "exercise": "完成 practice/principal/ledger_migration 的 starter 練習，讓重送、亂序、提交後崩潰、刪除後收到舊事件這四種情境全部通過。接著寫出一頁切流計畫，說明一旦出現與舊版不相容的新寫入時該怎麼回復。\n\n進階挑戰：對照下方的完整範例改寫自己的決策文件，試著替換其中一個重要限制條件，再指出哪一個決定會跟著改變。",
      "workedExample": "<h3>可執行範例：帳務投影切換計畫</h3>\n<p><strong>業務不變量：</strong>來源帳戶 a、b 原本各有 1,000 元。operation_id=pay-7 代表帳戶 a 轉 75 元給帳戶 b。無論請求重送幾次，最後餘額都必須停在 925 與 1,075；所有帳戶總額維持 2,000；每個帳戶的投影版本號只能單調遞增。這些條件都能在 ledger_migration 的真實 HTTP 測試裡直接重現驗證。</p>\n<table><thead><tr><th>時點</th><th>來源交易／網路狀態</th><th>投影與客戶端行為</th></tr></thead><tbody>\n<tr><td>T0</td><td>開啟資料庫交易，查無 pay-7 的執行紀錄</td><td>客戶端等待回覆中</td></tr>\n<tr><td>T1</td><td>更新兩帳戶餘額、寫入操作結果與 outbox 後正式提交</td><td>結果已寫入磁碟持久化，但 HTTP 回覆還沒送出</td></tr>\n<tr><td>T2</td><td>注入 drop_ack 故障並立刻重啟服務</td><td>客戶端只看到連線中斷，沿用同一個 pay-7 發起重試</td></tr>\n<tr><td>T3</td><td>交易查到已保存的結果，把相同內容直接回傳</td><td>帳戶餘額不再異動，outbox 依然只算一件邏輯事件</td></tr>\n<tr><td>T4</td><td>事件發布後回程確認遺失，稍後再次重送</td><td>消費者依業務 ID 或實體版本過濾重複訊息</td></tr>\n</tbody></table>\n<p><strong>資料契約：</strong>投影管線的輸入採用實體快照，包含 account_id、version、balance、deleted。較新的 version 覆蓋較舊的 version；刪除事件同樣保留版本號。如果改用 delta 增量事件，千萬不能直接跳過缺漏的版本，必須另外定義缺口重播與排序規則，並在 RFC 裡把快照與 delta 的語義寫清楚。</p>\n<p><strong>回填與增量邊界：</strong>從來源取得一份一致的快照及對應游標 C，先回填整份快照，再接續消費游標 C 之後的事件；回填過程中晚到的舊版本會被投影的版本規則自動忽略。要是來源資料庫沒辦法同時給出一致快照和對應游標，就改用可重播的全量事件來源，或在短暫的寫入凍結視窗裡抓出邊界，並把這段停寫時間事前列入服務公告計畫。</p>\n<table><thead><tr><th>階段</th><th>可以繼續往下的條件</th><th>觸發停止後的動作</th></tr></thead><tbody>\n<tr><td>影子讀取</td><td>針對同一 account 版本或來源游標切面比對餘額與刪除狀態，增量延遲 ≤ 5 秒</td><td>維持舊的讀取路徑，重播事件並修正投影邏輯</td></tr>\n<tr><td>5% 新讀流量</td><td>連續 30 分鐘零金額差異，且 p95 延遲 ≤ 200 ms</td><td>立刻把讀取切回舊路徑，保留現場資料供後續分析</td></tr>\n<tr><td>開放新寫入入口</td><td>所有 writer 都在共同儲存的交易裡原子核對 writer_epoch</td><td>撤銷新 epoch 的接入資格，先清查並核對所有已接受的操作</td></tr>\n<tr><td>退役舊系統</td><td>舊契約已無任何呼叫方，且恢復演練涵蓋所有新業務語義</td><td>延後退役時程，繼續保留相容層</td></tr>\n</tbody></table>\n<p><strong>雙寫入防護的成立條件：</strong>writer_epoch 必須由同一份權威儲存做原子核對；一旦新 writer 取得 epoch 8，還留在路上的 epoch 7 舊 writer 在寫入時就必須被明確拒絕。光切流量路由一定會漏掉還在執行中的舊工作，因此驗收測試務必包含「舊 writer 延遲送出寫入」的情境。跨越兩個獨立資料庫時，先指定唯一能正式提交的業務權威，另一邊就乖乖當成可重建的投影。</p>\n<h4>挑戰情境：新服務已經接受 20 筆分期退款，但舊版只支援全額退款</h4>\n<p>參考處理：立刻停止放大流量並暫停新增分期退款操作，完整保留這 20 筆 operation 與對應事件，逐筆核對金額。短期內先採前向修復把投影補齊；如果非得退回舊執行環境，就必須先把相容層補到能完整表達分期狀態，並實際演練逆向同步。把「讀流量回切」與「業務寫入權威移轉」拆成兩個有各自條件的操作，值班工程師才會知道哪一步可以立刻執行。</p>",
      "rubric": [
        {
          "id": "authority",
          "label": "資料與權威",
          "levels": [
            "只列出了搬移資料的步驟。",
            "指定了其中一邊為主系統。",
            "每個階段的寫入權威、版本順序與重送處理都交代清楚。",
            "實際用故障重播驗證業務不變量，以及刪除、亂序等邊界情境。"
          ]
        },
        {
          "id": "recovery",
          "label": "切流與回復",
          "levels": [
            "只寫了一句「出錯就 rollback」。",
            "列出了觸發停止的條件。",
            "每個階段都有量化門檻、操作人與具體恢復步驟。",
            "能辨識不可逆的資料語義，選擇可實際演練的前向修復或相容逆向同步。"
          ]
        }
      ],
      "sources": [
        {
          "title": "AWS：Transactional Outbox Pattern",
          "url": "https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/transactional-outbox.html"
        },
        {
          "title": "AWS：Strangler Fig Pattern",
          "url": "https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/strangler-fig.html"
        }
      ],
      "caseIds": [
        "ledger-migration"
      ]
    },
    {
      "id": "reliability",
      "title": "事故指揮與錯誤預算：讓服務先恢復",
      "phase": "營運與取捨",
      "level": "Staff → Principal",
      "minutes": 65,
      "prerequisites": [
        "economics",
        "migration"
      ],
      "summary": "把使用者影響、技術止血、指揮分工與後續可靠性投資串在一起。",
      "lessonHtml": "<h3>事故發生第一分鐘要知道的事</h3>\n<p>付款失敗率突然飆高，這時候四組人各自重啟服務只會讓系統狀態更混亂。現場必須立刻指定三位角色：由 incident commander 協調優先順序、operations lead 執行技術止血、communication lead 負責對內外同步現況。Google SRE 的事故應變手冊強調清楚的指揮鏈與角色分工；本課用跨區故障演練，讓你練習在高壓下依然能各自把工作收斂起來。</p>\n<p>第一則通報只需要四句話：誰受影響、從幾點開始、已經採取什麼動作、下次幾點更新。真正的原因還在追查時，直接講清楚目前觀察到的現象與正在驗證的假設就好。對外給出明確的下次更新時間，對內則嚴格限制同時變動的範圍，這樣每做一個止血動作，才能看得出到底有沒有效果。</p>\n<h3>從使用者體驗來定義 SLI</h3>\n<p>單看「API 回傳 200 的比例」，很容易把一片空白的錯誤頁面算成成功。對付款服務而言，一件成功的請求必須同時滿足「款項狀態正確」與「使用者在時限內拿到可用結果」。分母明確包含所有有效的付款嘗試，如果排除了特定請求也得寫明理由。至於非同步工作，則要另外監控交付延遲與長期積壓量，才不會被短期 HTTP 200 掩蓋後台大塞車的事實。</p>\n<p>本課設定的 SLO 是「28 天內 99.9% 的有效請求成功」。如果 28 天總共進來 4,000 萬次請求，錯誤預算就是 40,000 次。一次事故打掉 12,000 次失敗，等於一口氣吃掉 30% 預算。當短時間視窗的錯誤率衝到 1.5% 時，相較於允許的 0.1%，燃燒率就是 15 倍。比較不同來源的 SLO 時，只要時間視窗或分母定義不同，務必先換算到同一尺度再下判斷。</p>\n<h3>止血方案一定要算得出代價</h3>\n<table><thead><tr><th>止血動作</th><th>立即帶來的效果</th><th>必須同時盯住的代價</th></tr></thead><tbody>\n<tr><td>關閉自動重試</td><td>立刻壓低被放大的雪崩流量</td><td>使用者收到的失敗回覆與後續引導</td></tr>\n<tr><td>切換到其他區域</td><td>繞開已經失效的區域依賴</td><td>剩餘可用容量、資料新鮮度與寫入權威</td></tr>\n<tr><td>降級非核心功能</td><td>把寶貴資源留給核心交易</td><td>哪些使用者會暫時失去什麼功能</td></tr>\n<tr><td>退回最近版本</td><td>撤掉可能觸發事故的近期變更</td><td>新寫入資料的相容性與還沒跑完的操作</td></tr>\n</tbody></table>\n<p>三個區域各能提供 300 requests/s 的容量，尖峰需求是 600 requests/s。一旦失去其中一區，總物理容量瞬間只剩 600 requests/s，完全沒有緩衝餘裕。如果你承諾的利用率上限是 80%，故障當下安全容量只剩 480 requests/s，代表至少得延後或拒絕 120 requests/s。把低優先級的工作導進排隊並附上明確重試時間，遠比讓所有請求一起塞爆逾時，更有把握保住核心交易。</p>\n<h3>事後檢討要能改變下一次事故</h3>\n<p>事故時間線必須區分觸發事件、讓影響擴大的條件、偵測延遲與恢復障礙。寫一句「工程師改錯設定」對後續投資毫無幫助；換成「單次設定推送能同時覆蓋三區且缺乏小流量檢查；警報只盯著 CPU，沒有監控付款成功率；退版指令還得找離線的擁有人才能執行」，團隊立刻就能對症下藥，決定要做分區發布、使用者結果警報與值班演練。</p>\n<p>錯誤預算政策要在平時就跟產品團隊談好：預算燒光時哪些高風險發布要暫停、哪些緊急修復放行、什麼條件才恢復正常發布。政策內容要貼合服務的重要性與實際出過的事故型態，並替每項改善訂出可執行的驗收場景——例如「在桌上演練中，換另一位值班工程師也能在五分鐘內停掉放大重試」。</p>",
      "exercise": "完成 regional-outage 案例的三個階段。寫出事故前 15 分鐘的指揮分工、一次止血決策、三段對外更新，以及依據剩餘錯誤預算調整下一季工作的理由。\n\n進階挑戰：對照下方的完整範例改寫自己的決策文件，試著替換其中一個重要限制條件，再指出哪一個決定會跟著改變。",
      "workedExample": "<h3>完整演練：14:10 區域故障的指揮紀錄</h3>\n<p><strong>事前條件：</strong>三個區域各有 300 工作/s 的物理容量，利用率上限為 80%；尖峰流量包含付款 420/s、即時推薦 60/s、可延後報表 120/s。每件工作在容量模型裡消耗相同資源；報表的容忍期限是 30 分鐘，佇列上限 100,000 件。事故期間關閉個人化推薦時系統能改回傳預先算好的內容，而付款必須確保結果正確寫入持久化儲存。</p>\n<table><thead><tr><th>時間</th><th>現場觀察與判斷</th><th>操作與溝通動作</th></tr></thead><tbody>\n<tr><td>14:10</td><td>單一區域錯誤率飆升；其餘兩區合計安全容量剩 480/s</td><td>正式宣告事故並指派指揮、操作與溝通角色，立刻將 120/s 的報表工作導進有期限的佇列</td></tr>\n<tr><td>14:12</td><td>付款 420/s 加上即時推薦 60/s 剛好用滿 480/s 安全容量</td><td>確認核心與即時推薦維持 480/s，同時限制重試流量以守住利用率上限</td></tr>\n<tr><td>14:15</td><td>錯誤率回落，但報表佇列積壓持續增加</td><td>對內外通報付款正常、報表延後處理，並預告 14:20 提供下一次更新</td></tr>\n<tr><td>14:20</td><td>三區恢復正常服務，佇列已累積 72,000 件報表</td><td>新進工作 600/s、安全容量 720/s，把積壓回補速率限制在 120/s</td></tr>\n<tr><td>14:30</td><td>積壓全數消化完畢，所有報表都在 30 分鐘期限內完成</td><td>核對任務期限與使用者結果都正常後，逐步解除降級模式</td></tr>\n</tbody></table>\n<p><strong>何時該改變策略：</strong>報表以每秒 120 件的速度累積，大概 13.9 分鐘就會撞到 100,000 件的佇列上限；只要恢復時間預估會超過這個時點，就必須改為限制報表接收量，或直接回傳明確失敗與重試時間。萬一付款流量升到 500/s，現有 480/s 安全容量撐不住時，先停掉即時推薦，再依交易重要性限縮新的付款請求，或是找產品擁有人確認是否暫時調整容量承諾。每次改動優先序，都必須同步反映在對用戶的訊息和 SLI 監控上。</p>\n<p><strong>三個彼此競爭的假設：</strong>新上線版本造成該區錯誤、區域底層依賴失效、重試風暴把原本健康的區域也拖垮。operations lead 先比對各版本分布與依賴成功率，同時先壓低重試率當作可撤回的止血手段；如果健康區域的錯誤率立刻隨之下降，就留住這筆證據，接著再回頭追查最初的區域觸發原因。每次只放大單一改動，才能把因果看清楚。</p>\n<p><strong>錯誤預算決策：</strong>28 天總預算為 40,000 次，這次事故前已花掉 8,000 次，這波又消耗 12,000 次，帳上還剩 20,000 次。依照「預算耗盡才凍結一般發布」的舊政策，目前仍可正常發布；但針對這次暴露的共同故障模式，應該優先排入分區發布檢查與故障恢復演練。要是同一類事故再次發生，就把高風險的跨區變更納入凍結範圍，並由產品與維運團隊一起修訂政策。</p>\n<h4>事後改善的驗收方式</h4>\n<p>平台組交付一個能動態限制報表回補速率的開關；付款組補齊「交易已提交但回覆遺失」的結果查詢介面；值班組找另一位工程師照著手冊在五分鐘內實測降載成功。事後評審直接拿故障注入測試重跑一遍，不靠交幾頁檢討報告結案。被順延的報表功能則由產品組重新排進時程，確保可靠性改善真的有工程人力接手。</p>",
      "rubric": [
        {
          "id": "incident",
          "label": "事故應對",
          "levels": [
            "只寫了重開機與翻查 log。",
            "列出了技術層面的處理順序。",
            "指揮、操作與溝通角色分工清楚，止血動作也對應到使用者影響。",
            "能隨新證據修正假設，同時算準剩餘容量與資料一致性。"
          ]
        },
        {
          "id": "budget",
          "label": "可靠性投資",
          "levels": [
            "執著於要求所有指標達到 100%。",
            "能算出正確的錯誤預算數字。",
            "把預算政策連到實際的發布凍結與修復決策。",
            "改善方案都能實際演練驗收，並拿它跟產品功能的機會成本一起比較。"
          ]
        }
      ],
      "sources": [
        {
          "title": "Google SRE：Incident Response",
          "url": "https://sre.google/workbook/incident-response/"
        },
        {
          "title": "Google SRE：SLO 與錯誤預算政策",
          "url": "https://sre.google/workbook/error-budget-policy/"
        }
      ],
      "caseIds": [
        "regional-outage"
      ]
    },
    {
      "id": "performance",
      "title": "從 CPU 到 GPU：找出真正限制吞吐量的資源",
      "phase": "系統與研究深度",
      "level": "Senior → Principal",
      "minutes": 80,
      "prerequisites": [
        "economics"
      ],
      "summary": "練習效能剖析（profiling）、Amdahl 定律、記憶體頻寬計算、資料搬移與端到端效能驗證。",
      "lessonHtml": "<h3>先把一次請求拆成可量測的區段</h3>\n<p>模型運算明明只花 40 ms，整筆請求卻要跑 180 ms。別急著改 CUDA，先拆出排隊、資料解碼、主機到裝置搬移、kernel 執行、裝置回傳與後處理各自佔多少時間，而且每段都要在相同的資料分布與併發條件下量測。如果那 40 ms 的 kernel 佔比就這麼多，就算你把它加速到零耗時，整體還是得花 140 ms，頂多快 180 / 140 ≈ 1.29 倍。</p>\n<p>Amdahl 定律把這個理論上限寫得很直白：speedup = 1 / ((1 − p) + p / s)，其中 p 是被改善部分原本的時間佔比，s 則是該部分的加速倍數。在本課案例裡，p = 0.6、s = 4，整體加速只有 1 / (0.4 + 0.15) = 1.818 倍。先算出這道天花板，你才知道值不值得投入工程時間，再挑對工具往下挖。</p>\n<h3>算術強度決定你該先省哪一種資源</h3>\n<p>算術強度 I 等於運算次數除以搬移位元組數。在簡化的 roofline 模型裡，可達運算速率的上限是 min（峰值運算速率，記憶體頻寬 × I）。假設裝置運算峰值為 100 TFLOP/s、記憶體頻寬為 1 TB/s，算術強度的轉折點就是 100 FLOP/byte。如果某個運算的 I 只有 4，受限於記憶體頻寬，實際天花板只剩 4 TFLOP/s；這時候拼命省幾個數學指令根本沒用，不如減少重複讀寫、合併 kernel 或把資料排成連續存取。</p>\n<table><thead><tr><th>現場觀察</th><th>可驗證的假設</th><th>下一個實驗</th></tr></thead><tbody>\n<tr><td>CPU 滿載、GPU 閒置</td><td>資料解碼或輸入管線餵不飽 GPU</td><td>先用預處理好的同一批資料隔離出輸入管線成本</td></tr>\n<tr><td>大量極小 kernel</td><td>啟動與同步的額外開銷佔比過高</td><td>合併批次或做 kernel 融合，再比對端到端延遲</td></tr>\n<tr><td>資料搬移耗時過長</td><td>張量頻繁在主機與裝置間來回搬運</td><td>把中間結果留在裝置端，並實測實際搬移量</td></tr>\n<tr><td>多卡擴展效率下滑</td><td>卡間通訊或各卡負載不均成為主導</td><td>把每個 rank 的等待與純計算時間拆開來量</td></tr>\n</tbody></table>\n<h3>記憶體層級會改寫演算法的實際成本</h3>\n<p>同樣是 O(n) 複雜度，連續線性掃描因為吃得到快取和硬體預取，實測常比指標追逐（pointer chasing）快上一大截。多執行緒同時更新相鄰的計數器，也可能因為 false sharing 來回刷掉 cache line；把邏輯上獨立的計數改由各執行緒局部累積、最後再合併，就能省下大量無謂流量。搬到 GPU 上，還得看 warp 的記憶體存取是否合併（coalesced）、資料重用能不能留在共享記憶體，以及 occupancy 有沒有被暫存器或共享記憶體用量卡死。</p>\n<p>kernel 融合能砍掉中間結果的讀寫，但同時也可能拉高暫存器壓力。採用混合精度來省頻寬時，除了數值誤差，也一定要對照下游任務品質與極端輸入的表現。一旦輸入形狀變動，原本的最佳 batch 大小往往跟著失效；把短請求跟長請求硬塞進同一個 batch，反而容易把尾端延遲拖垮。</p>\n<h3>讓效能實驗的結果能被別人重現</h3>\n<p>由於 GPU 經常非同步執行，量測時務必包含同步等待真正完成的時間。請用框架內建的基準測試工具做暖機、固定執行緒數與資料形狀並重複量測，最後同時報告分布與端到端指標。PyTorch 的 benchmark Timer 會替你處理好暖機與加速器同步；NVIDIA 的官方指南則整理了頻寬估算與記憶體調校的具體手法。</p>\n<p>每次提交效能調校，文件裡都該備齊 profile 截圖或數據、瓶頸假設、實際改動、正確性對照、受影響的資料形狀，以及上線部署門檻。讓其他工程師一眼看懂「為什麼變快」與「哪些負載反而變慢」，並且用你的指令就能原封不動重跑驗證。</p>",
      "exercise": "完成 gpu-performance 案例，接著挑一支現有程式做完整 profiling。先用 Amdahl 定律和算術強度算出理論上限，再做一項附帶正確性對照的改動；最後提交包含暖機、重複量測以及 p50／p95 分布的比較報告。\n\n進階挑戰：對照下方的完整範例改寫自己的決策文件，試著替換其中一個重要限制條件，再指出哪一個決定會跟著改變。",
      "workedExample": "<h3>可審閱的效能報告：一次請求的時間到底花在哪裡</h3>\n<p><strong>問題與實驗資料：</strong>本案服務目標為 p95 ≤ 100 ms，輸入分為短／中／長三種形狀。所有方案都使用同一段 30 分鐘的固定到達序列、相同硬體與執行緒設定，並保留前 2 分鐘當暖機。報告針對每種形狀分別列出成功筆數、排隊時間、計算時間、p50 與 p95；失敗與逾時的請求一律保留在統計裡，不予剔除。</p>\n<table><thead><tr><th>方案</th><th>資料搬移</th><th>計算耗時</th><th>其他開銷</th><th>可驗證的假設</th></tr></thead><tbody>\n<tr><td>A 基線</td><td>30 ms</td><td>20 ms</td><td>30 ms</td><td>中間資料反覆回到主機端</td></tr>\n<tr><td>B 中間結果留在裝置</td><td>10 ms</td><td>20 ms</td><td>30 ms</td><td>省下 20 ms 搬移時間，預測總耗時降為 60 ms</td></tr>\n<tr><td>C 融合 kernel</td><td>10 ms</td><td>12 ms</td><td>30 ms</td><td>減少中間讀寫，但可能拉高暫存器壓力</td></tr>\n<tr><td>D 加大 batch</td><td>每件分攤更少</td><td>吞吐量增加</td><td>排隊延遲待測</td><td>長短請求混在同一批可能拖高尾端延遲</td></tr>\n</tbody></table>\n<p><strong>量測程序：</strong>單獨測 kernel 時用裝置計時或框架 benchmark 工具，並確認同步完成；端到端時間則從使用者發出請求起算，直到結果可用為止。A/B 比較採用交錯執行，避免先跑 A 再跑 B 時因為硬體降頻、快取升溫或背景工作干擾而失真。資料搬移的位元組數直接從實際張量大小與讀寫路徑推算，含所有中間張量。</p>\n<p><strong>Roofline 檢查：</strong>假設每次操作讀寫共 8 GB、執行 32 GFLOP，裝置頻寬 1 TB/s、運算峰值 100 TFLOP/s，算術強度為 4 FLOP/byte，算出來記憶體下限是 8 ms、運算下限只要 0.32 ms。當實測卻跑到 20 ms 時，優先排查資料搬移與記憶體存取方式；要是 kernel 融合成功把讀寫降到 4 GB，新的頻寬下限就能壓到 4 ms。萬一融合反而造成暫存器溢出、多出額外讀寫，就拿 profile 數據來修正預測。</p>\n<p><strong>正確性對照：</strong>整數索引與權限判定結果必須與基線完全一致；浮點數改動則依任務訂出絕對與相對誤差界線，並補測極端數值、空序列與超長序列。面對 AI 推論服務，還要重跑原本的任務品質切片——如果混合精度拉高了整體吞吐量，卻讓低資源語言切片退步，就得針對該路徑設限或調整數值策略。</p>\n<h4>挑戰情境：B 全面有效，C 只加快短輸入，D 讓長請求 p95 飆到 140 ms</h4>\n<p>參考決策：直接發布方案 B；方案 C 加上輸入形狀路由，只套用在短輸入上，並實測路由本身的額外開銷；方案 D 則先拆開長短請求的佇列、限制最大等待時間，再拿混合到達序列重跑一次。最後用「每件成功任務成本」和「p95 延遲」共同決定 batch 大小，不能光看最大吞吐量就放行所有負載。下一步優先做排隊時間拆解，把「服務本身變慢」與「為了湊 batch 等太久」兩件事徹底分開。</p>",
      "rubric": [
        {
          "id": "bottleneck",
          "label": "瓶頸推理",
          "levels": [
            "憑感覺提議換更貴的硬體。",
            "跑出了基本的計時結果。",
            "拆解端到端各段耗時，並用模型推導出理論加速上限。",
            "能用實驗區分競爭假設，妥善處理通訊、記憶體瓶頸與負載偏斜。"
          ]
        },
        {
          "id": "measurement",
          "label": "效能證據",
          "levels": [
            "只挑選並回報跑得最快的那一次數據。",
            "有做重複量測。",
            "暖機、同步、固定比較條件與正確性對照都完整。",
            "報告涵蓋資料分布、尾端延遲、退化情境與具體的部署門檻。"
          ]
        }
      ],
      "sources": [
        {
          "title": "NVIDIA：CUDA C++ Best Practices Guide",
          "url": "https://docs.nvidia.com/cuda/cuda-c-best-practices-guide/index.html"
        },
        {
          "title": "PyTorch：Benchmark Utils",
          "url": "https://docs.pytorch.org/docs/main/utils/benchmark.html"
        }
      ],
      "caseIds": [
        "gpu-performance"
      ]
    },
    {
      "id": "ml-evaluation",
      "title": "AI 評估：從平均分數走到可發布的證據",
      "phase": "系統與研究深度",
      "level": "Senior → Principal",
      "minutes": 75,
      "prerequisites": [
        "framing",
        "reliability"
      ],
      "summary": "設計防洩漏的資料切分、關鍵切片評估、配對比較、人工校準與具體的上線發布門檻。",
      "lessonHtml": "<h3>把「回答得好」拆成會改變決策的條件</h3>\n<p>一個 RAG 客服系統至少可以拆成五關：找不找得到正確文件、有沒有嚴格限制在有權限的資料內、引用的來源能不能佐證結論、回答有沒有真正解決使用者的問題，以及該交回人工時是否果斷轉接。每一關都有各自獨特的失敗案例。如果檢索召回率很高，引用內容卻撐不起答案，問題多半出在生成提示或引用檢查；相反地，要是這份知識根本還沒進知識庫，怎麼調 prompt 都變不出這份文件。</p>\n<p>用來調參的開發集和用來拍板的保留集之間，必須畫出清楚的時間線或實體邊界。要是同一個客戶的相似工單同時散落在兩邊，評估分數就會虛高。請依照使用者、文件來源或事件群組來切分資料，並刻意留下一批會受政策變動影響的案例。每次新版本評測完畢，記得把真實線上遇到的失敗例子收編進下一輪回歸測試。</p>\n<h3>遇到平均數先問一句：誰被平均掉了？</h3>\n<table><thead><tr><th>評估切片</th><th>要抓出的失敗類型</th><th>對應的工程動作</th></tr></thead><tbody>\n<tr><td>新舊政策交錯</td><td>模型引用了已經過期的規則</td><td>在檢索與索引層加上生效日及版本篩選</td></tr>\n<tr><td>跨租戶同名文件</td><td>誤把別間公司的資料引用進來</td><td>在查詢檢索當下強制套用租戶權限邊界</td></tr>\n<tr><td>低資源語言</td><td>檢索召回或生成品質明顯偏低</td><td>補齊代表性標註資料與人工接手路徑</td></tr>\n<tr><td>無解答與惡意提示</td><td>憑空編造政策，或執行文件裡夾帶的指令</td><td>獨立評測拒答率、工具權限邊界與來源可信度</td></tr>\n</tbody></table>\n<p>在本課的假設測試集中，一般工單 900 題通過 855 題，少數語言 100 題卻只通過 60 題。整體成功率看起來高達 91.5%，少數語言其實只有 60%。只要發布門檻白紙黑字要求「每個主要切片 ≥ 85%」，這個版本就得先回頭修補失敗切片或限制開放範圍——只看整體平均，根本看不出下一步該修哪裡。</p>\n<h3>讓版本比較維持在配對基準上</h3>\n<p>把同一批題目同時餵給 A 和 B 兩版，完整留存每一題的輸出與評分。假設在 100 題裡，B 贏 26 題、A 贏 14 題、60 題平手，那麼 B 的淨勝就是 12 個百分點；接著要一題題拆開看究竟改對了什麼、又改壞了什麼。要是評分沒把「正確率提升」和「回覆變冗長」拆開，評審很容易不自覺偏愛字數多的版本。實務上請把版本順序隨機打亂、隱藏版本名稱，並拿具體的好壞範例來校準評分準則。</p>\n<p>只要是能用程式驗證的規則——像工具呼叫參數、資料權限邊界、確切數值或 JSON 契約——一律交給自動測試檢查；語意品質才交給附帶範例的 rubric 評分，並定期抽樣人工複核校準。如果採用模型當評審（LLM-as-a-judge），務必額外檢查它和人工判斷的分歧率，以及有沒有位置偏好或長度偏好。OpenAI 的 evals 指南正好提供了任務導向測試與持續評估的架構範例。</p>\n<h3>品質、成本與延遲一起決定能不能上線</h3>\n<p>把上線發布門檻寫成一組共同成立的條件：關鍵權限測試 100% 通過、每個主要切片都達標、p95 延遲壓在服務目標內、每件成功任務成本低於預算。上線時先切一小比例流量驗證，同時保留能隨時切回舊模型或舊檢索設定的開關。一旦比較條件有變（例如換了知識庫版本或修改評分規則），一定要重跑基線，才有辦法客觀解釋前後差異。</p>\n<p>本課的 ablation 實作專題準備了可重播的查詢與合成文件，讓你親手比較關鍵字召回、排序、權限過濾與拒答策略。腳本會自動算出整體與各切片的分數，而你的任務是解釋哪項改動真的帶來收益，以及哪個看似高分的設定其實漏掉了關鍵業務條件。</p>",
      "exercise": "完成 rag-evaluation 案例與 experiment_ablation 實作專題。繳交一份實驗報告，內容涵蓋資料切分方式、至少三個切片數據、配對差異、成本與延遲，以及上線發布門檻；最後挑出兩題改對與兩題退化的案例逐項說明原因。",
      "workedExample": "<p>切分上把最後一週的工單留作保留集，並確保同一個帳戶的近重複問題只會落在同一邊。改版後整體成功率雖然從 88% 拉高到 92%，但新政策切片卻從 87% 掉到 78%。因此我們先補上版本篩選，確定該切片回到門檻之上再進小流量發布。權限案例直接拿「理論上可見的文件集合」做自動化比對；引用佐證度則交給兩位評審照同一份 rubric 打分，並針對分歧題目逐一討論收斂。</p>",
      "rubric": [
        {
          "id": "dataset",
          "label": "資料與切片",
          "levels": [
            "隨手挑了幾個看起來正常的測試問題。",
            "建了一組固定的測試集。",
            "資料切分能防止資訊洩漏，主要失敗切片也都訂了過關門檻。",
            "對資料更新、分布漂移與評審分歧都有具體的處理流程。"
          ]
        },
        {
          "id": "release",
          "label": "發布證據",
          "levels": [
            "只盯著整體平均分數看。",
            "單純比較了兩個版本的品質分數。",
            "配對品質、成本、延遲與業務保護條件都齊全。",
            "能把退化案例收編進下一輪回歸測試，並說得清楚發布與停止條件。"
          ]
        }
      ],
      "sources": [
        {
          "title": "OpenAI：Evaluation Best Practices",
          "url": "https://developers.openai.com/api/docs/guides/evaluation-best-practices"
        },
        {
          "title": "PyTorch：Reproducibility",
          "url": "https://github.com/pytorch/pytorch/blob/main/docs/source/notes/randomness.md"
        }
      ],
      "caseIds": [
        "rag-evaluation",
        "research-reproduction"
      ]
    },
    {
      "id": "research",
      "title": "論文重現與消融：找出改進真正來自哪裡",
      "phase": "系統與研究深度",
      "level": "Staff → Principal",
      "minutes": 90,
      "prerequisites": [
        "performance",
        "ml-evaluation"
      ],
      "summary": "從論文主張出發設計出最小可反駁實驗，嚴格控制資料切分、計算預算與選模程序。",
      "lessonHtml": "<h3>先把論文拆成主張、機制與證據</h3>\n<p>讀一篇新方法論文時，先動筆寫出三件事：作者聲稱改善了什麼、提出了哪個核心機制、拿哪組實驗結果來佐證。如果論文主打「新的排序機制能改善長尾查詢」，實驗表格卻只給出整體平均分，那你重現時就得自己補上長尾切片；如果主張是「資料使用效率更高」，比較基準就必須把訓練樣本數或總運算量鎖死。把這三件事對齊，才定得出最小重現實驗的邊界。</p>\n<p>在建立樸實可靠的基線之後，接著重現論文的主要改動。就算你拿現成更強的模型來當比較對象，報告裡也得交代清楚雙方各自用了多少資料與運算資源。研究工程（research engineering）的第一個實質產出，往往是一條可信的自動化比較管線——在同樣的資料、同樣的評分腳本和同樣的選模規則下，換個方法就能穩定重跑出差異。</p>\n<h3>每個改動都要有能隔離因果的消融實驗</h3>\n<table><thead><tr><th>實驗組別</th><th>資料增強</th><th>新損失函數</th><th>訓練步數</th><th>這組實驗要回答的問題</th></tr></thead><tbody>\n<tr><td>基線</td><td>無</td><td>無</td><td>10,000</td><td>基準線原本的表現</td></tr>\n<tr><td>A</td><td>有</td><td>無</td><td>10,000</td><td>單靠資料增強的純貢獻</td></tr>\n<tr><td>B</td><td>無</td><td>有</td><td>10,000</td><td>單靠新損失函數的純貢獻</td></tr>\n<tr><td>A + B</td><td>有</td><td>有</td><td>10,000</td><td>兩項改動之間究竟互補還是重疊</td></tr>\n<tr><td>加長基線</td><td>無</td><td>無</td><td>20,000</td><td>進步是否單純只是多砸了計算量的結果</td></tr>\n</tbody></table>\n<p>假設基線跑出 70 分，單加 A 來到 74 分，單加 B 是 72 分，兩者並用的 A + B 則是 75 分。注意看 A 的邊際收益會跟著有沒有 B 而變：單獨上 A 能拿 +4 分，已經開了 B 再加 A 卻只多 +3 分。A + B 總計比基線高 5 分，小於兩個單獨收益相加的 6 分，代表兩者的交互作用是 −1 分。這個數字會直接影響最後上線時到底值不值得同時扛兩套複雜度。</p>\n<h3>重複次數與選模程序都會悄悄改寫結論</h3>\n<p>固定隨機種子能幫你追查每次輸出的細微差異，但評估方法到底穩不穩，還是得跑多個種子看變異範圍。假設三次配對的基線分數是 70、72、71，新方法是 73、71、75，配對差分別是 +3、−1、+4，平均是 +2。這時候該追查的是「為什麼第二個種子會退步」以及「哪些切片拖累分數」，而不是挑表現最好的 75 分當成代表。PyTorch 的再現性指南整理了常見的隨機來源與 deterministic 設定；報告裡記得寫明實際框架、硬體裝置、資料切分和選模流程。</p>\n<p>開發集用來挑超參數與模型，保留集只在最後拍板時打開一次。只要你看了保留集的錯題去調參，那批資料從那一刻起就已經變成開發集了；這時請乖乖補建一份新的保留集，或改用更往後的時間切分，確保下一輪評估依然獨立乾淨。</p>\n<h3>負面實驗結果一樣能做出有價值的工程決策</h3>\n<p>假設新方法平均只多出 0.8 分，訓練成本卻暴增 60%，少數重要切片還反而倒退——這絕不是白做一場。團隊完全可以據此決定：只把它套用在少數高價值請求上、試著用知識蒸餾把收益壓進小模型，或是乾脆停掉這條路線。一份優秀的研究報告，能幫整個組織提早排除無效假設、指出下一個最值得試的方向，大幅省下團隊盲目摸索的成本。</p>\n<p>本課的實作專題提供固定的合成資料與多種可替換策略，讓你實際操演資料切分、消融設計、權限約束和錯誤分析。跑完後，不妨把同一套報告結構拿去套用在 learn_cs 的李弘毅課程作業上：寫清資料與模型設定、控制單一變因、鎖定運算預算比較，並附上改對與改錯的實例。教材裡的所有數值都是自設教學基準，確保你能完全離線重跑驗證。</p>",
      "exercise": "挑一篇你想重現的論文，定義出一個可被推翻的明確主張、最小基線、四組消融對照以及固定的計算預算。接著拿 research-reproduction 案例的結果判斷該不該繼續投資，並設計出下一個成本最低的區分實驗。\n\n進階挑戰：對照下方的完整範例改寫自己的決策文件，試著替換其中一個重要限制條件，再指出哪一個決定會跟著改變。",
      "workedExample": "<h3>研究決策備忘錄：接下來這 24 個 GPU 小時怎麼花</h3>\n<p><strong>核心主張：</strong>在相同的計算預算下，新方法能穩定改善長尾查詢的表現。實驗以相同資料切分與隨機種子的配對訓練為單位，最終統一用同一批查詢評估。目前三組結果：基線 70、72、71；新方法 73、71、75；配對差值依序為 +3、−1、+4。</p>\n<p><strong>目前可推導的統計範圍：</strong>三次配對平均差為 +2，樣本變異數 [(3 − 2)² + (−1 − 2)² + (4 − 2)²] / 2 = 7，標準誤 sqrt(7 / 3) ≈ 1.528。若把獨立配對差視為近似常態分布（df = 2，t = 4.303），算出的示範 95% 信賴區間為 2 ± 6.573，也就是 [−4.57, 8.57]。這段區間跨過了零點，意味著整體效果的方向還沒站穩，投資前必須先補齊變異來源與實驗證據。注意：區間推算建立在僅有三次訓練的近似常態假設上，需要更多次跑測來確認；若要評估固定模型在不同題目分布上的波動，則應改做逐題配對重抽樣。</p>\n<table><thead><tr><th>可能的收益來源</th><th>用來區分的實驗</th><th>會怎麼改變後續投資</th></tr></thead><tbody>\n<tr><td>單純用了更多計算量</td><td>讓基線與新方法跑完全相同的 GPU 小時</td><td>如果加長訓練的基線就追平了，優先改良原本的訓練效率</td></tr>\n<tr><td>主要來自資料增強</td><td>分別測試只開 A、只開 B，以及 A + B</td><td>只保留真正帶有邊際收益的改動</td></tr>\n<tr><td>過度貼合特定資料切分</td><td>凍結所有設定，拿全新時間段的保留集重評</td><td>縮限適用流量範圍，或回頭檢查資料管線</td></tr>\n<tr><td>只對少數長尾案例有效</td><td>按查詢頻率與語言切分，逐題比對改對與改錯案例</td><td>把資源投向召回補強、標註擴充或查詢路由</td></tr>\n</tbody></table>\n<p><strong>下一輪 24 小時預算分配：</strong>規定每次實驗統一上限為 3 GPU 小時。拿 18 小時跑 3 次基線與 3 次單獨開啟 A 的配對實驗；剩下的 6 小時則在兩個固定條件下測試 A + B，看清楚 B 的邊際貢獻。如果第一輪 profiling 就抓到 B 燒掉大量算力卻只在 A 之上多換到 1 分，就先收斂完成 A 的重現，暫緩擴大 B。所有方法都必須套用完全一致的選模規則，嚴禁讓任何一方偷看保留集。</p>\n<p><strong>報告必備附錄：</strong>完整執行指令、框架與硬體型號、資料切分規則、隨機種子來源、訓練曲線、每次單獨跑測的分數、候選模型的篩選過程，以及每個切片至少各一題改對與改錯的實例。萬一改動只對特定資料形狀（shape）有感，務必標出條件，系統團隊才有辦法據此設計路由和配置容量。</p>\n<h4>挑戰情境：新方法整體平均 +2、長尾 +6、頭部 −1，但總計算成本暴增 +60%</h4>\n<p>參考決策：改提「長尾查詢路由」試點。先估算意圖分類出錯的代價和路由額外帶來的延遲，再用同一批測試集對比三個方案：全量上新方法、只把長尾查詢路由過去、全量維持基線。只有當路由後每件成功任務的成本、各切片品質與 p95 延遲全部同時過關，才准放大流量。這麼一來，研究端的新方法才算真正對接到可上線的產品選擇。</p>",
      "rubric": [
        {
          "id": "causal",
          "label": "實驗隔離",
          "levels": [
            "只是照抄作者的最佳設定重跑一遍。",
            "有建立自己的比較基線。",
            "資料切分、計算預算與選模程序都鎖定一致，消融設計也對得上論文主張。",
            "能進一步用交互作用、切片分析與替代假設，交代清楚收益到底從哪裡來。"
          ]
        },
        {
          "id": "reproduce",
          "label": "可重現與投資判斷",
          "levels": [
            "只挑並回報跑出來的最高分。",
            "附上了可重跑的執行指令與參數設定。",
            "完整列出多次實驗分布、失敗案例與算力成本。",
            "別人能直接重跑你的實驗，並根據結果決定停止、縮小還是加碼投資。"
          ]
        }
      ],
      "sources": [
        {
          "title": "PyTorch：Reproducibility",
          "url": "https://github.com/pytorch/pytorch/blob/main/docs/source/notes/randomness.md"
        },
        {
          "title": "OpenAI：Evaluation Best Practices",
          "url": "https://developers.openai.com/api/docs/guides/evaluation-best-practices"
        },
        {
          "title": "PyTorch：Benchmark Utils",
          "url": "https://docs.pytorch.org/docs/main/utils/benchmark.html"
        },
        {
          "title": "NIST：配對觀察與平均差的信賴區間",
          "url": "https://www.itl.nist.gov/div898/handbook/prc/section3/prc312.htm"
        }
      ],
      "caseIds": [
        "research-reproduction"
      ]
    },
    {
      "id": "roadmap",
      "title": "技術策略與路線圖：把工程時間用在可累積的收益",
      "phase": "組織影響",
      "level": "Principal",
      "minutes": 65,
      "prerequisites": [
        "rfc",
        "reliability"
      ],
      "summary": "用失敗成本、團隊依賴與選擇權的視角，決定這一季做什麼、延後什麼、何時該停手。",
      "lessonHtml": "<h3>從公司的業務結果反推工程選擇</h3>\n<p>「重寫後端」、「導入微服務」、「統一資料平台」，這些都只是技術手段，不是業務目的。排路線圖前，先問清楚明年公司最在乎哪幾個使用者結果：打進新市場、壓低每件成功任務的成本、縮短企業客戶的接入時間，還是拉高核心交易的可靠性？每一筆工程投資都得說清楚：它到底改變了哪個限制條件，而且為什麼非得現在動手不可。</p>\n<p>假設你手上這季有 24 個工程師週可用，檯面上的候選項目有四個：事故防治 6 週、共用遷移工具 8 週、新市場試點 10 週，以及全面重寫 20 週。把已經承諾的維運與可靠性工作扣掉後，再來比較剩下的選項。如果這套共用資料契約真能幫三個團隊每季各省 3 週重複接線，投入 8 週大概一季就能回本；反過來說，要是目前只有一個團隊確定採用，這筆帳就得重算了。</p>\n<h3>用可觀察的「系統摩擦」來描述技術債</h3>\n<table><thead><tr><th>常見的籠統抱怨</th><th>轉成可判斷的工程問題</th><th>能被驗收的改善投資</th></tr></thead><tbody>\n<tr><td>程式碼好亂</td><td>改一個小功能得同時動到 7 個部署單位</td><td>把常見變更收斂到 2 個部署單位以內，且回歸測試全數通過</td></tr>\n<tr><td>測試寫得不夠</td><td>最近三次付款事故全栽在重試邊界上</td><td>補上交易提交後崩潰的重播測試，穩定重現並擋掉這三類失敗</td></tr>\n<tr><td>內部平台太落後</td><td>新團隊接入一次要經手 12 次人工交接</td><td>把接入流程整併成兩個自助步驟，並實測實際完成耗時</td></tr>\n<tr><td>系統效能很差</td><td>每次流量尖峰就有 8% 的任務超過期限</td><td>拆開排隊與計算資源池，確保有到期限制的任務按時完成</td></tr>\n</tbody></table>\n<h3>別把充滿未知的探索工作排成確定上線日</h3>\n<p>探索性質的工作該設定的是「學習目標」與「投資上限」，確定要交付的功能才去壓範圍、依賴和驗收條件。假設跨區多寫方案的最大未知風險是衝突解決機制，那就先切出兩週專心做事件重播和故障恢復演練，看過結果再決定要不要押後面那八週。每個階段跑完，都應該留下一項能單獨拿去用的具體成果——像是契約測試、資料回填工具或容量估算模型，而不是非得整個大案收工才看得到價值。</p>\n<p>用簡單的期望值算一下就能幫大家看清優先順序：方案 A 成功機率 0.6，做成後每季省 12 週，第一季期望省下 7.2 週，扣掉投入 6 週淨賺 1.2 週；方案 B 成功機率 0.9，成功後省 6 週，只要投入 2 週，第一季淨賺 3.4 週。當然，把評估窗口拉長到一年之後排序可能會翻轉，所以把假設條件和回本期限一併端上桌，讓決策者一起看清楚。</p>\n<h3>團隊依賴決定工作排程的先後順序</h3>\n<p>資料契約和觀測指標立起來了，擴大遷移才穩；這也讓別的團隊在第二階段就能靠文件自己接入。把關鍵路徑上的依賴精簡到少數幾個明確節點，每個節點都要標註提供方、接收方與契約規格。萬一長期被另一組的排程卡住，主動調整介面、先做可替換的暫行實作，或是把試點範圍切小，往往比每天在會議上催對方加速更有用。</p>\n<p>最後，要把「主動停止投資」當成一個正常的決策選項。如果四週試點跑完，各組的接入時間完全沒縮短、平台值班工作量還節節上升，那就果斷留下已經寫好的契約驗證工具，把統一執行平台的部分停掉。Principal 的價值就在於把組織有限的工程戰力，投在當下回報率最高、同時又能為未來保留轉圜餘地的地方。</p>",
      "exercise": "拿 principal-roadmap 案例裡的 24 個工程師週預算，排出一季的技術路線圖。報告裡請交代投資組合、依賴順序、每個階段預計驗證的假設，以及一項你決定主動停掉的工作。\n\n進階挑戰：對照下方的完整範例改寫自己的決策文件，試著替換其中一個重要限制條件，再指出哪一個決定會跟著改變。",
      "workedExample": "<h3>可審閱路線圖：在縮水成 18 工程師週的預算裡做取捨</h3>\n<p><strong>共同前提：</strong>可靠性改善 6 週屬於已承諾的必做項目；共用工具完整開發需 8 週，預計每季讓每個採用團隊省下 3 週，但工具本身每季需要 2 週維護；新市場完整試點需 10 週，精簡版的最小需求驗證只要 4 週。人力被抽調後，本季總預算只剩 18 工程師週。所有計算都固定在這一季內，工程工時與業務營收分開呈現。</p>\n<table><thead><tr><th>投資組合</th><th>工時配置</th><th>最先能拿到的證據</th><th>代價與成立條件</th></tr></thead><tbody>\n<tr><td>A：可靠性 ＋ 工具 ＋ 最小市場驗證</td><td>6 + 8 + 4 = 18</td><td>第二個團隊能不能獨立接入、市場需求是不是真的存在</td><td>完整市場方案順延；適合需求還沒定案的情境</td></tr>\n<tr><td>B：可靠性 ＋ 完整市場 ＋ 預留緩衝</td><td>6 + 10 + 2 = 18</td><td>真實客戶端到端採用與實際業務進帳</td><td>暫停共用工具開發；適合市場窗口有死線的情境</td></tr>\n<tr><td>C：可靠性 ＋ 工具 ＋ 維運緩衝</td><td>6 + 8 + 4 = 18</td><td>工具跨組承接狀況與事故風險下降幅度</td><td>新市場探索全面延後；適合線上維運風險還很高的情境</td></tr>\n</tbody></table>\n<p><strong>工具收益的敏感度：</strong>把維護成本算進來，每季淨收益就是 3k − 2 週（k 代表實際採用的團隊數量）。第一季還要扣掉 8 週的建置投入，淨值變成 3k − 10：當 k = 2 時第一季是 −4 週，k = 3 時是 −1 週，要到 k = 6 才會變成 +8 週。注意這裡的模型把 2 週維護費直接計入第一季，跟案例計算題第一季先不計維護的模型略有不同——評審時務必先對齊成本邊界再比較數字。</p>\n<p><strong>選擇方案 A 的條件：</strong>目前市場那邊只有一位潛在客戶在談，整體需求還沒驗證；反觀平台工具這邊已經有兩組團隊點頭試用。因此先花 4 週跑出最小需求證據最划算。反之，如果這位市場客戶有不可移動的簽約截止日，而且合約價值足以支撐 10 週投入，就該果斷切換到方案 B，並明確宣布本季停做共用工具——停掉是投資決策，但已經寫好的契約測試與資料模型依然會完整移交給接收團隊。</p>\n<p><strong>依賴關係與擁有人：</strong>可靠性組在第 2 週交付可重播的故障測試與觀測面板；平台組第 3 週交出資料契約與最小工具集；第二個接收團隊第 4 週自己完成獨立接入。市場組則同步訪談客戶並跑完最小業務流程，大家一起在第 4 週決定要不要加碼。只要任何一方延誤，接收團隊手上都留著能用的舊路徑與已知限制清單。</p>\n<h4>四週後的檢查點會議</h4>\n<p>假設四週後數據顯示：工具確實把接入工時從 40 壓到 12 小時，但每組卻還得耗掉原作者 20 小時人工帶跑，算下來實際只省了 8 小時。這時把帶跑當成真實支援成本算進帳本，會議上就該拍板先修順接入介面、暫停堆砌新功能。如果市場試點發現客戶主要卡在合規與授權流程，那就轉彎先做核准材料與權限控管，把模型調校往後排。每一次路線圖檢討會結束，都應該產出具體結論：哪項加碼、哪項縮減或停止，以及各自依據哪一份新證據。</p>\n<p><strong>面對挑戰的答辯：</strong>有人問「為什麼不趁現在直接全面重寫？」直接拿可比較的數字回答：20 週的重寫已經超出 18 週總預算，而且前三個禮拜根本改善不了眼前的接入卡點；相比之下，共用契約與工具在第 4 週就能交給第二個團隊驗收。如果之後幾季的觀測顯示每次小改依然要動到 7 個部署單位、相容層的維護成本持續飆高，那時再拿量化後的變更摩擦數據來評估逐段替換。</p>",
      "rubric": [
        {
          "id": "portfolio",
          "label": "投資組合",
          "levels": [
            "只是把願望清單依序填上日期。",
            "列出了各項目與預估工時。",
            "維運、探索與交付項目都有清楚的預算切分和依賴關係。",
            "懂得以敏感度與停止條件動態調整投資，收益也能跨團隊累積。"
          ]
        },
        {
          "id": "debt",
          "label": "技術債判準",
          "levels": [
            "單憑技術喜好來替問題貼標籤。",
            "能指出日常維護上的具體痛點。",
            "把系統摩擦、失敗成本與可驗收的工程改善串起來。",
            "能客觀比較修補、隔離、遷移與重寫四條路，且每個階段都能留下可用成果。"
          ]
        }
      ],
      "sources": [
        {
          "title": "GitLab：Principal Engineer 能力框架",
          "url": "https://handbook.gitlab.com/handbook/engineering/careers/matrix/principal/"
        },
        {
          "title": "FinOps Foundation：Unit Economics",
          "url": "https://www.finops.org/framework/capabilities/unit-economics/"
        },
        {
          "title": "Google SRE：SLO 與錯誤預算政策",
          "url": "https://sre.google/workbook/error-budget-policy/"
        }
      ],
      "caseIds": [
        "principal-roadmap"
      ]
    },
    {
      "id": "influence",
      "title": "培養技術判斷，讓團隊不必等你",
      "phase": "組織影響",
      "level": "Staff → Principal",
      "minutes": 55,
      "prerequisites": [
        "rfc"
      ],
      "summary": "靠授權、有建設性的設計評審與能力轉移，把個人經驗整理成團隊帶得走的能力。",
      "lessonHtml": "<h3>先盤點誰已經能獨立做哪些決定</h3>\n<p>如果一個團隊裡天天都靠某位資深工程師解答所有疑問，短期看來推進飛快，但只要他請假一週，大家就集體停擺。破局的做法是從反覆出現的問題裡挑一件出來，完整交棒給另一位工程師負責：從釐清需求、提出替代方案、寫碼實作、上線監測到最後回顧，整套走完。授權的時候不要只丟一句「交給你了」，而是把目標、預算、不可跨越的紅線，以及什麼情況下必須提早拉警報講清楚，讓對方真正擁有判斷空間。</p>\n<p>舉例來說，請同事負責快取失效策略時，先把硬條件訂出來：新資料必須在五秒內可見、記憶體增量不能超過 20%、權限控管必須沿用來源系統。接著請他自己去比較版本鍵、短 TTL 與主動失效三種做法，甚至主動設計一種會把自己方案打掛的壓力測試。到了設計評審會上，先追問失敗條件與實驗數據，最後才看程式碼風格。</p>\n<h3>設計評審要讓下一個決策變得更好</h3>\n<table><thead><tr><th>評審時給出的回饋</th><th>對方聽完接下來能做什麼</th></tr></thead><tbody>\n<tr><td>「這個設計不太對」</td><td>只能回去猜你心裡到底喜歡哪一種</td></tr>\n<tr><td>「交易提交後重試可能會重複扣款，請重現 ACK 遺失的情境」</td><td>立刻能補出一支區分對錯的測試案例</td></tr>\n<tr><td>「把兩個方案的恢復時間和資料語義擺在同一張表比較」</td><td>能建立起雙方共通的評估基準</td></tr>\n<tr><td>「這個可撤回的決策由你拍板，兩週後我們再一起看數據」</td><td>實際承擔結果並累積技術判斷力</td></tr>\n</tbody></table>\n<p>面對經驗還在累積的工程師，把任務範圍切小、提高對齊頻率；面對已經能獨當一面的資深夥伴，則放手讓他處理高模糊度與跨團隊依賴。團隊裡的技術標準一定要用具體實例講透：測試要做到什麼程度、監控與恢復計畫要寫到多細，別的團隊才敢放心接手？把標準藏在少數人的「直覺」裡，團隊就永遠只能卡在原地等你點頭。</p>\n<h3>跨團隊影響力從讓對方成功開始</h3>\n<p>想推廣一套共用程式庫，先挑一個願意配合的接收團隊，幫他們用這套工具解決眼前最痛的真實問題。第一組接入時在旁邊陪跑，仔細看他們到底卡在哪一個步驟；等到第二個團隊完全不需要原作者出面、光靠文件就能自己接上線，再談全面推廣。衡量推廣成果請看「接入所需時間」、「需要人工救援的次數」以及「各組自行修復問題的比例」——光看下載次數或開會人數很容易自嗨，完全看不出能力有沒有轉移過去。</p>\n<p>不同團隊意見相左時，先找雙方共通的目標與彼此相反的風險假設。產品組怕時程延誤、平台組怕背上無窮無盡的值班包袱，那兩邊就一起設計一個低風險試點：保留舊路徑當退路，只切一類低風險流量進來，讓接收團隊親自演練故障恢復。拿試點跑出來的證據去修正後續投入，遠比拿職級壓人更有說服力。</p>\n<h3>隨時警覺自己是不是成了新瓶頸</h3>\n<p>假設團隊每週合計花 12 小時在排隊等同一位 Principal 做 review，但那位 Principal 每週明明只擠得出 6 小時。解法是建立能自我檢查的範例範本、把低風險決策授權給各領域負責人，並只針對跨越特定邊界的變更啟動升級審查。四週後回去追蹤等待時間與出錯率有沒有下降，而不是只看自己批掉的 PR 數量變少了沒。</p>\n<p>想證明自己完成了這層次的技術領導，靠的是具體的組織前後對比：原本誰卡在哪個環節、你改動了哪個介面或決策機制、接收團隊現在能獨立交付什麼、還有哪些指標需要補強。GitLab 公開的 Principal 能力框架描繪了組織層級的影響力輪廓，而本課要你做的是把這些抽象描述落成看得見的工程行為。</p>",
      "exercise": "挑一項目前「全公司只有你會做」的工程任務，規劃一套四週的能力轉移計畫。內容要寫明接收者的決策權限範圍、兩次實作練習、一個故障演練情境以及驗收標準；另外針對一個具體技術風險，寫出一段有建設性的設計評審回饋。",
      "workedExample": "<p>這四週把「事件回補」的能力整套移交給另一組。第 1 週由雙方一起實際操作一次；第 2 週改由接收組自己寫出回補計畫；第 3 週在包含重複投遞與亂序資料的測試環境裡跑故障演練；第 4 週放手讓他們獨立接入全新的資料源。驗收條件是接收團隊能在原作者完全不介入的情況下完成恢復、說得清楚游標界線與業務不變量，並主動把踩到的坑更新回工具與文件。之後原作者只針對跨越資料保存年限或寫入權威邊界的決策才出面介入。</p>",
      "rubric": [
        {
          "id": "delegation",
          "label": "授權與能力轉移",
          "levels": [
            "所有大大小小的決定還是抓在自己手上。",
            "只分派了寫程式碼的執行任務。",
            "給出清楚目標與邊界，對方能自行比較方案並承擔結果。",
            "接收團隊不僅能獨立維運，還能教下一位新人，自己不再是團隊瓶頸。"
          ]
        },
        {
          "id": "feedback",
          "label": "評審與協商",
          "levels": [
            "只表達主觀喜好，或靠職級壓人。",
            "單純指出哪裡有問題，沒給方向。",
            "回饋能精準對應到具體失敗情境與可執行的驗證實驗。",
            "能協助意見分歧的團隊一起修正假設，整理出能長久運作的決策方式。"
          ]
        }
      ],
      "sources": [
        {
          "title": "GitLab：Principal Engineer 能力框架",
          "url": "https://handbook.gitlab.com/handbook/engineering/careers/matrix/principal/"
        },
        {
          "title": "CNCF：Platform Engineering Maturity Model",
          "url": "https://tag-app-delivery.cncf.io/whitepapers/platform-eng-maturity-model/"
        }
      ],
      "caseIds": [
        "platform-adoption",
        "principal-roadmap"
      ]
    },
    {
      "id": "platform",
      "title": "平台、供應商與資料責任",
      "phase": "組織影響",
      "level": "Principal",
      "minutes": 65,
      "prerequisites": [
        "economics",
        "rfc",
        "migration"
      ],
      "summary": "把內部平台當成服務其他工程師的產品來經營，把接入、維運、供應商退出與資料權限邊界一次設計到位。",
      "lessonHtml": "<h3>平台的客戶也是背著上線死線的工程師</h3>\n<p>一個內部平台如果要工程師填七張申請單、跑三個團隊簽核才能用，那它拿到的高採用率多半只是靠行政命令硬壓出來的。做平台的第一步，先挑出工程師最常走的使用旅程：建環境、部署、拿權限、看監控、故障恢復與服務退役。挑出最痛的一條做成無痛的自助路徑，附上直接能跑的範例和明確的聯絡窗口。CNCF 的平台成熟度模型從採用體驗、介面設計、維運、投資到衡量指標提供了一套體檢維度，很適合用來找下一階段的痛點。</p>\n<p>共用平台千萬別搞成「一體適用」的鐵板。理想的狀態是讓八成常見服務走標準路徑，同時為特殊工作負載留好擴充介面；要是每個特殊需求都得靠平台工程師手工特調，維護包袱就會隨著使用者增加一起爆炸。把團隊省下來的時間和平台付出的支援成本擺在一起算，才看得出哪些能力真的值得集中起來做。</p>\n<h3>挑供應商的時候，先演練一次怎麼退場</h3>\n<table><thead><tr><th>簽約前要釐清的問題</th><th>工程實作上必須確認的細節</th></tr></thead><tbody>\n<tr><td>資料帶得走嗎？</td><td>匯出格式、傳輸速率上限、關聯資料完整性與徹底刪除證明</td></tr>\n<tr><td>API 改版怎麼應對？</td><td>版本支援週期、自動化相容測試與呼叫用量限制</td></tr>\n<tr><td>對面服務中斷時我們能撐住嗎？</td><td>請求排隊、功能降級、備援切換與恢復後重播順序</td></tr>\n<tr><td>誰有權限看到哪些資料？</td><td>租戶隔離邊界、角色權限控管、客服支援存取與稽核紀錄</td></tr>\n<tr><td>帳單怎麼跟著流量跳動？</td><td>最低消費承諾、超額計價、資料轉出費與退出工程人力</td></tr>\n</tbody></table>\n<p>假設方案 A 月費 $6,000、日後退出只需 4 工程師週；方案 B 月費只要 $4,000、但退出得花掉 20 週。如果明年產品方向變動的機率很高，省下來的便宜月費很可能換來高得嚇人的遷移鎖死代價。務必把採購合約期、實際遷移工時和風險場景擺進同一個比較表，甚至在簽約前就拿一小批資料實測一次「匯出再匯入」的退出流程。</p>\n<h3>資料責任要直接寫進查詢與生命週期裡</h3>\n<p>在多租戶架構裡，一律從可信的登入憑證推導出 tenant_id，並且讓每一條資料庫查詢與物件儲存存取都強制帶上這個範圍條件。如果大家共用同一個向量索引，在檢索召回的那一刻就必須套用權限過濾，絕不能撈出來再過濾。當一個帳戶申請刪除資料時，清除鏈路必須一路走到原始資料、搜尋索引、快取、衍生報表與備份保留政策——每一份資料誰擁有、存多久，都得答得出來。</p>\n<p>一旦產品準備打進新市場或導入新型態資料，就得找法務與業務負責人把合規要求轉譯成系統的硬性控制：允許在哪些區域處理、誰有權授權存取、何時徹底銷毀、收到查詢請求時怎麼回應。工程這邊則拿合成資料寫出自動化測試，重現跨租戶同名文件、刪除資料後重建索引、從舊備份還原等邊界場景，確保資料邊界在正式上線前就被驗證過。</p>\n<h3>平台到底成不成功，看第二個團隊就知道</h3>\n<p>第一個接入平台的團隊通常都是原作者在旁邊手把手帶完的。真正能檢驗介面設計與文件品質的，是第二個團隊能不能不靠支援就自己完成接入。本課的 platform-adoption 案例會要你同時算清楚採用率、省下的接入工時與背後的支援成本，還得處理一個有充分理由拒絕走標準路徑的特殊團隊。</p>\n<p>平台的路線圖不能只寫新功能，還必須把版本升級、故障處理、遷移支援和舊版退場全部排進去。每推出一項新能力，就要附上清楚的支援承諾和退場機制。如果某個功能追查下來只有一個團隊在用、維護成本卻高得離譜，那就大方評估交回給該領域團隊自己維護，讓平台組把精力留給多數團隊真正重複的共同需求。</p>",
      "exercise": "規劃一個讓六組團隊共用的模型推論平台方案。請畫出各方的資料責任邊界、寫出自助接入與供應商退出步驟、比較兩家外部供應商與自建方案，最後設計一個讓第二個團隊能靠文件自己跑完的試點。",
      "workedExample": "<p>平台第一版先把最關鍵的標準打通：統一的推論 API、即時用量與成本查詢、租戶權限隔離，以及模型版本切換開關；各業務團隊則繼續保有各自任務的品質評估指標與資料來源主控權。試點階段先找兩組接入，並規定第二組只能依賴範例與文件獨立完成。供應商替換演練則拿同一批合成請求去打兩邊，比對輸出契約、延遲與單位成本；最後再實測把資料匯出後重建索引，確認各租戶看到的文件集合依然完全隔離。</p>",
      "rubric": [
        {
          "id": "product",
          "label": "平台產品能力",
          "levels": [
            "只用開發了多少個系統元件來當成成果。",
            "做出了基本可用的工具。",
            "接入流程、日常維運、版本升級與支援責任都交代清楚。",
            "第二個團隊能獨立使用，而且平台帶來的淨效益與支援成本可量化比較。"
          ]
        },
        {
          "id": "boundaries",
          "label": "資料與退出邊界",
          "levels": [
            "完全沒定義清楚各方的資料責任邊界。",
            "只粗略列了權限控管與資料備份。",
            "資料來源、衍生資料、徹底刪除流程與供應商退出步驟都具備可操作性。",
            "實際透過跨租戶測試、刪除後還原與供應商替換演練，驗證了整條資料生命週期。"
          ]
        }
      ],
      "sources": [
        {
          "title": "CNCF：Platform Engineering Maturity Model",
          "url": "https://tag-app-delivery.cncf.io/whitepapers/platform-eng-maturity-model/"
        },
        {
          "title": "FinOps Foundation：Unit Economics",
          "url": "https://www.finops.org/framework/capabilities/unit-economics/"
        },
        {
          "title": "AWS：Strangler Fig Pattern",
          "url": "https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/strangler-fig.html"
        }
      ],
      "caseIds": [
        "platform-adoption",
        "inference-budget"
      ]
    },
    {
      "id": "principal-capstone",
      "title": "Principal 綜合專題：帶一個跨團隊計畫走到結果",
      "phase": "組織影響",
      "level": "Principal",
      "minutes": 120,
      "prerequisites": [
        "roadmap",
        "influence",
        "platform",
        "research"
      ],
      "summary": "把問題定義、程式實作、故障演練、RFC、資料遷移與跨團隊承接串起來，做出一份經得起現場追問的工程作品。",
      "lessonHtml": "<h3>挑一個會同時撞到技術與組織限制的題目</h3>\n<p>本課的綜合演練題目是：「讓六個產品團隊共用一套 AI 推論與檢索服務，同時把每件成功任務的成本壓下來。」在這個題目裡，你會同時撞上不同的品質要求、跨租戶資料權限、尖峰容量規劃、供應商採購與各團隊的採用阻力。你也可以換成自己工作上的真實題目，但務必保留三個要素：可比較的基線、跨團隊的責任邊界，以及一個需求在半途突然大改的應變情境。</p>\n<p>整份作品的核心主軸，就是一連串經得起追問的工程決策：當初為什麼選這個問題、比較過哪些替代方案、關鍵假設怎麼用實驗驗證、看到什麼結果會讓你轉向，以及最後別的團隊能不能不靠你繼續走下去。你的程式碼與技術文件都必須緊扣這條主軸，讓審查者能從決策一路追到可執行的驗證證據。</p>\n<h3>十二週實戰推進節奏</h3>\n<table><thead><tr><th>週次</th><th>要交付的工作</th><th>過關判準</th></tr></thead><tbody>\n<tr><td>1–2</td><td>釐清使用者問題、建立基線、定義成功條件與三個選項</td><td>用一個成本最低的實驗，先區分出最大的未知風險</td></tr>\n<tr><td>3–4</td><td>做出端到端最小服務與評估資料集</td><td>換另一位工程師也能跑得起來，結果能直接跟基線對照</td></tr>\n<tr><td>5–6</td><td>補齊容量與成本模型、效能 profiling 與消融實驗</td><td>理論算式與實測數據的差異有合理解釋，所有保護條件過關</td></tr>\n<tr><td>7–8</td><td>寫好 RFC、完成遷移與故障注入測試、實測恢復流程</td><td>重播交易提交後崩潰與單區失效時，業務不變量絲毫未損</td></tr>\n<tr><td>9–10</td><td>讓第二個團隊完成接入、日常操作與技術能力轉移</td><td>原作者完全不出手介入，對方也能順利接入並完成故障恢復</td></tr>\n<tr><td>11–12</td><td>因應需求變動調整路線圖，完成最終成果答辯</td><td>能拿新證據調整投資方向，講得出哪些該留下、哪些該果斷喊停</td></tr>\n</tbody></table>\n<p>建議每週排出一小段時間回頭檢視上週的決策，再留一段完整不受干擾的時段跑實驗或寫程式。案例演練做完七天後，試著蓋上原本的寫作紀錄，照記憶和當下的想法重算一次數值與政策判斷，再打開舊版對照——看自己這次為什麼維持原判，或為什麼推翻了當初的選擇。這能讓你從「背熟標準答案」，進階到「面對新限制依然做對決定」。</p>\n<h3>從四個層次檢驗你的作品證據</h3>\n<p><strong>程式實作：</strong>能穩妥完成限定範圍的需求，具備完整的錯誤處理與可重複執行的測試。<strong>系統設計：</strong>說得清楚容量餘裕、失敗模式、資料語義與單位成本，而且拿得出實驗佐證。<strong>跨團隊協作：</strong>契約規範、責任歸屬、遷移步驟與交接文件完整到別組能直接接手。<strong>組織影響力：</strong>你的投資排序與技術方向確實替多個團隊省下長期成本，遇到需求突然翻盤時也能主動調整航道。</p>\n<p>找人評審或做自我檢查時，專挑最刺眼的反例往下挖：資料延遲拉高到多少會讓你的結論失效？如果工程人力突然砍半，你要保住哪幾塊？供應商明天突然停掉某個 API，你們最快多久能撤退？如果第二組團隊不同意這套規範，跑哪個實驗能直接解決分歧？把當場答不出來的問題，直接轉成下一個待跑的實驗並補回決策文件。</p>\n<h3>把作品整理成面試與實務評審都看得懂的材料</h3>\n<p>先準備一份五分鐘的高階導讀，接著保留 30 分鐘技術深挖的展開空間：問題背景與規模、方案取捨與代價、核心程式與資料流、故障與恢復演練、可重現的量化成效，以及最後跨團隊如何承接。附件記得放上可直接重跑的指令、失敗測試案例、方案比較表、RFC、值班手冊與下一季路線圖。偏向 AI 研發方向的題目，補上論文主張、消融對照、資料切分與多次實驗結果；偏向基礎設施方向的題目，則補齊 profiling 數據、容量算式與故障演練紀錄。</p>\n<p>把評審挑出來的意見逐一歸類到具體的能力缺口：是推理脈絡不清、實驗沒辦法重跑、資料邊界有漏洞、遷移步驟不可操作，還是組織承接沒真正落實？每次只鎖定最卡住整體成果的一項缺口深入補強，然後找另一位同儕拿同一個情境重新追問一次。這樣打磨出來的作品，會跟著你的工程判斷力一起長大。</p>",
      "exercise": "完成 principal-roadmap 的最終階段，並從三個工程專題中至少挑選兩個，整合成一套完整的端到端方案。最後繳交 RFC、可執行的程式碼與測試、故障演練紀錄、成本試算表、評估報告、團隊接入手冊，以及五分鐘口頭導讀稿。",
      "workedExample": "<p>以建置「客服 RAG 平台」為例：先用合成資料與租戶權限邊界打好搜尋基線，透過消融實驗證明新排序邏輯的純收益；接著依推論成本模型決定初期採託管 API，但簽約時就先把退出 API 留好；然後拿 ledger 專題的邏輯演練資料投影重送與平滑遷移；最後用故障模擬算出單區失效下的降載優先序。到了推廣階段，讓第二個產品團隊照著文件自己接入新資料源並跑完恢復演練。中途就算產品臨時改成要求低延遲，也能順手縮小模型路由的適用範圍，同步更新成本模型與上線門檻。</p>",
      "rubric": [
        {
          "id": "technical",
          "label": "技術深度",
          "levels": [
            "只能展示一切順利時的快樂路徑（happy path）。",
            "實作與基本單元測試都能跑得動。",
            "資料邊界、單位成本、效能數據、故障恢復與評估報告都有可重現的證據。",
            "碰到反例、替代方案或需求突然變動時，能清楚調整設計並講透因果關係。"
          ]
        },
        {
          "id": "organization",
          "label": "組織成果",
          "levels": [
            "只有寫給自己看的個人產出。",
            "做出來的東西別人勉強拿去用。",
            "多個團隊間有清楚的契約與責任承接，實質減少了重複工作。",
            "技術方向與投資能持續產生複利效益，原作者退出後團隊依然能穩定演進。"
          ]
        },
        {
          "id": "communication",
          "label": "答辯與反思",
          "levels": [
            "只流水帳式地列了自己做過什麼。",
            "能把設計方案的大致思路講清楚。",
            "每個論點都能追回底層證據、失敗邊界與權衡代價。",
            "能主動點出自己假設在哪種條件下會失效，並立刻提出成本最低的下一個區分實驗。"
          ]
        }
      ],
      "sources": [
        {
          "title": "GitLab：Principal Engineer 能力框架",
          "url": "https://handbook.gitlab.com/handbook/engineering/careers/matrix/principal/"
        },
        {
          "title": "CNCF：Platform Engineering Maturity Model",
          "url": "https://tag-app-delivery.cncf.io/whitepapers/platform-eng-maturity-model/"
        },
        {
          "title": "Google SRE：Incident Response",
          "url": "https://sre.google/workbook/incident-response/"
        },
        {
          "title": "OpenAI：Evaluation Best Practices",
          "url": "https://developers.openai.com/api/docs/guides/evaluation-best-practices"
        }
      ],
      "caseIds": [
        "principal-roadmap",
        "research-reproduction",
        "regional-outage"
      ]
    }
  ],
  "cases": [
    {
      "id": "inference-budget",
      "title": "推論平台：需求翻倍，預算要降兩成",
      "moduleIds": [
        "economics",
        "performance",
        "platform"
      ],
      "studioScenario": "llm",
      "brief": "你帶領兩位工程師支援六個產品團隊。先決定要採託管 API 還是自建機房，接著應對單區故障與預算縮減。題目裡的所有報價、容量與流量數字都是本課設定的假設基準。",
      "stages": [
        {
          "id": "inference-budget-baseline",
          "title": "先算每件成功任務的成本",
          "brief": "目前每月有 300 萬次請求，平均輸入 1,200 token、輸出 300 token。題目設定的報價為：每百萬輸入 $0.50、輸出 $2.00。此外每個月還包含檢索 $800、觀測 $400、待命容量 $1,200，以及維護人力 40 小時 × $75。整體任務成功率為 80%。",
          "metrics": [
            {
              "id": "requests",
              "label": "月請求",
              "value": 3000000,
              "unit": "次"
            },
            {
              "id": "success",
              "label": "成功率",
              "value": 80,
              "unit": "%"
            }
          ],
          "questions": [
            {
              "id": "inference-budget-baseline-model-cost",
              "label": "每個月的模型推論費用是多少？",
              "type": "number",
              "answer": 3600,
              "tolerance": 1e-06,
              "unit": "USD",
              "explanation": "每次請求費用為 1,200 × 0.5 / 1e6 + 300 × 2 / 1e6 = $0.0012，乘上 300 萬次就是 $3,600。"
            },
            {
              "id": "inference-budget-baseline-total-cost",
              "label": "加上人力與周邊資源後的月總成本是多少？",
              "type": "number",
              "answer": 9000,
              "tolerance": 1e-06,
              "unit": "USD",
              "explanation": "3,600 + 800 + 400 + 1,200 + 40 × 75 = $9,000。"
            },
            {
              "id": "inference-budget-baseline-unit-cost",
              "label": "平均每件成功任務的成本是多少？",
              "type": "number",
              "answer": 0.00375,
              "tolerance": 1e-07,
              "unit": "USD／成功任務",
              "explanation": "9,000 / (3,000,000 × 0.8) = $0.00375。分母一定要用「成功完成的任務數」，不能拿總請求數來除。"
            }
          ],
          "writing": [
            {
              "id": "inference-budget-baseline-decision",
              "label": "採購建議",
              "prompt": "寫一段給產品與財務團隊的採購建議，並說明你還需要哪項額外資訊，才會考慮反轉現在的 build／buy 選擇。",
              "example": "目前建議先採託管方案。依全成本計算，每件成功任務為 $0.00375；接下來需要補齊流量低谷表現、供應商退出成本與自建後的值班人力估算。如果未來連續三個月流量跨過損益平衡點且團隊接得住值班，再啟動自建試點。",
              "rubric": [
                "只寫出了選項名稱，沒解釋原因。",
                "給出了推薦方向與一個簡單理由。",
                "能用完整的成功任務成本當分母，並點出會改變決策的未知條件。",
                "同時提出了最小驗證方式、投資上限與重評門檻。"
              ]
            }
          ],
          "workedExample": "每個月模型費用是 $3,600，加計人力與周邊資源總計 $9,000；以 240 萬件成功任務分攤，每件成本為 $0.00375。一旦任務成功率下滑，單位成本就會立刻墊高；下一步務必把品質、流量成長與值班人力放在一起追蹤。",
          "sources": [
            {
              "title": "FinOps Foundation：Unit Economics",
              "url": "https://www.finops.org/framework/capabilities/unit-economics/"
            }
          ]
        },
        {
          "id": "inference-budget-failure",
          "title": "單區失效時，容量還要留下 40% 餘裕",
          "brief": "新活動期間的尖峰流量來到 480 requests/s。單台機器在既定延遲內最多能撐 100 requests/s，且目標利用率上限設為 60%。所有機器平均分散在三個故障域，失去最大那一域時仍必須撐住全部尖峰。題目設定每台機器月費為 $200。壓測另外注入一段長 120 秒、高達 600 requests/s 的突發流量，隨後回落到 300 requests/s；超出的工作允許延後 5 分鐘處理，佇列上限為 30,000 件。",
          "metrics": [
            {
              "id": "peak",
              "label": "尖峰",
              "value": 480,
              "unit": "requests/s"
            },
            {
              "id": "safe",
              "label": "每台可用容量",
              "value": 60,
              "unit": "requests/s"
            }
          ],
          "questions": [
            {
              "id": "inference-budget-failure-surviving",
              "label": "發生故障後，現場至少需要多少台機器存活？",
              "type": "number",
              "answer": 8,
              "tolerance": 1e-06,
              "unit": "台",
              "explanation": "ceil(480 / (100 × 0.6)) = 8 台。"
            },
            {
              "id": "inference-budget-failure-total",
              "label": "平均分散在三個故障域時，最少總共要部署多少台？",
              "type": "number",
              "answer": 12,
              "tolerance": 1e-06,
              "unit": "台",
              "explanation": "必須滿足 N − ceil(N / 3) ≥ 8；N = 11 時失去一域只剩 7 台，N = 12 才能確保剩 8 台。"
            },
            {
              "id": "inference-budget-failure-fleet-cost",
              "label": "這組機器每個月的基礎設施費用是多少？",
              "type": "number",
              "answer": 2400,
              "tolerance": 1e-06,
              "unit": "USD",
              "explanation": "12 × 200 = $2,400；這筆只算機器租金，尚未包含模型呼叫費與維運人力。"
            },
            {
              "id": "inference-budget-failure-overload",
              "label": "壓測出現 600/s 突發流量且同時單域失效時，哪個動作守住了原本的 60% 利用率上限？",
              "type": "choice",
              "options": [
                {
                  "value": "queue",
                  "label": "維持執行 480/s，其餘請求送進有期限控制的佇列"
                },
                {
                  "value": "shed",
                  "label": "維持執行 480/s，對可重試的超出請求回傳「請稍後重試」"
                },
                {
                  "value": "burst",
                  "label": "把存活的 8 台利用率暫時拉高到 75%，把 600/s 全數接起來執行"
                }
              ],
              "answers": [
                "queue",
                "shed"
              ],
              "explanation": "排隊或明確拒絕都能守住 60% 利用率上限。選排隊的話，120 秒會累積 14,400 件，降回 300/s 後以每秒 180 件的速度回補，80 秒就能清完（遠低於 5 分鐘期限）。選拒絕的話，則須交代清楚客戶端的重試與逾期邏輯。"
            }
          ],
          "writing": [
            {
              "id": "inference-budget-failure-capacity-plan",
              "label": "容量規劃與責任歸屬",
              "prompt": "寫出面對過載時你選擇擴容還是降載、對使用者的實際影響，以及誰有權決定調整服務承諾。請一併比較「排隊」與「拒絕」兩條路，說明各自的期限、積壓與重試成立條件。",
              "example": "優先依照租戶重要性保住 480/s，把非即時工作往後延；由產品負責人拍板哪些任務可延後，平台組則負責實測擴容後的單區故障演練。排隊等待的時間也必須一併算進使用者體驗裡評估。",
              "rubric": [
                "只寫了一句「直接加機器」。",
                "提出了大致的擴容或降載方向。",
                "容量算式、對使用者的影響與決策擁有人都交代清楚。",
                "能進一步把負載偏斜、配額限制與需求變動時的重評條件納入規劃。"
              ]
            }
          ],
          "workedExample": "總計部署 12 台、每個故障域 4 台；失去一域後還剩 8 台，剛好撐出 480/s 的安全容量。如果希望在維持同樣 60% 利用率的前提下直接消化 600/s，故障後得留住 10 台，也就是總數至少要拉到 15 台。"
        },
        {
          "id": "inference-budget-replan",
          "title": "六百萬次流量與自建方案的抉擇",
          "brief": "月請求量成長到 600 萬次。團隊同時把平均輸出長度壓到 200 token，輸入維持 1,200 token，且所有品質保護條件依然過關。目前有另一份自建提案：每月固定成本 $12,000、每次邊際成本 $0.0003；另一家品質相同的可比託管報價則是每次 $0.0015。請注意「輸出長度調校」與「供應商報價比較」是兩件各自獨立的事。",
          "metrics": [
            {
              "id": "requests",
              "label": "月請求",
              "value": 6000000,
              "unit": "次"
            },
            {
              "id": "output",
              "label": "平均輸出",
              "value": 200,
              "unit": "token"
            }
          ],
          "questions": [
            {
              "id": "inference-budget-replan-new-model-cost",
              "label": "依照原本的 token 報價，縮減輸出長度後的月模型費用是多少？",
              "type": "number",
              "answer": 6000,
              "tolerance": 1e-06,
              "unit": "USD",
              "explanation": "每次請求費用降為 1,200 × 0.5 / 1e6 + 200 × 2 / 1e6 = $0.001，乘上 600 萬次等於 $6,000。"
            },
            {
              "id": "inference-budget-replan-saving",
              "label": "相較於維持 300 token 輸出，每個月可以省下多少費用？",
              "type": "number",
              "answer": 1200,
              "tolerance": 1e-06,
              "unit": "USD",
              "explanation": "6,000,000 × 100 × 2 / 1e6 = $1,200。"
            },
            {
              "id": "inference-budget-replan-break-even",
              "label": "可比託管與自建提案之間的月損益平衡請求量是多少？",
              "type": "number",
              "answer": 10000000,
              "tolerance": 1e-06,
              "unit": "次",
              "explanation": "12,000 / (0.0015 − 0.0003) = 10,000,000 次（1,000 萬次）。"
            },
            {
              "id": "inference-budget-replan-choice",
              "label": "在每月 600 萬次請求且品質相當的情況下，哪個方案的月費較低？",
              "type": "choice",
              "options": [
                {
                  "value": "hosted",
                  "label": "可比託管方案"
                },
                {
                  "value": "owned",
                  "label": "自建方案"
                },
                {
                  "value": "equal",
                  "label": "兩者相同"
                }
              ],
              "answers": [
                "hosted"
              ],
              "explanation": "可比託管每月是 600 萬 × 0.0015 = $9,000；自建則是 12,000 + 600 萬 × 0.0003 = $13,800，託管還是便宜許多。"
            }
          ],
          "writing": [
            {
              "id": "inference-budget-replan-rfc",
              "label": "更新後的採購決策",
              "prompt": "寫出這一季的最終決定、什麼時候重新評估，以及哪個外部條件惡化會讓你提前更換方案。",
              "example": "本季維持託管方案，並把縮減輸出長度的調校推上線。等到月請求量穩定跨過 1,000 萬次且值班人力確定能承接時，再重啟自建評估；萬一目前供應商的配額撐不住尖峰流量，就先針對備援供應商跑一次小流量驗證。",
              "rubric": [
                "沒看新數字，直接沿用舊決定。",
                "單純照著新數字切換了方案。",
                "清楚對比兩個成本模型，並寫出具體的重評門檻。",
                "能連同回答品質、退出成本、值班人力與尖峰限制，重新調整本季投資順序。"
              ]
            }
          ],
          "workedExample": "縮減輸出長度每個月就能省下 $1,200；在同品質的採購條件下，託管方案每月仍比自建省 $4,800。用「每件成功任務成本」加上「尖峰容錯能力」來驗算各方案，1,000 萬次就是這套模型該重評自建的起點。"
        }
      ]
    },
    {
      "id": "ledger-migration",
      "title": "帳務遷移：提交成功後，回覆遺失了",
      "moduleIds": [
        "migration",
        "reliability",
        "rfc"
      ],
      "studioScenario": "orders",
      "brief": "你要把舊帳務系統的投影搬到新服務上。過程中會接連遇到回填追趕、重複投遞、亂序刪除，以及舊系統看不懂的新業務操作。",
      "stages": [
        {
          "id": "ledger-migration-catchup",
          "title": "追上持續新增的事件",
          "brief": "舊資料共有 1,200 萬筆，歷史回填與日常增量共用每秒 2,000 筆的處理能力，背景同時每秒新增 500 筆。系統要求業務更新與待發事件在提交那一刻保持嚴格一致。題目環境中的資料庫能提供完整提交日誌，保留期足以涵蓋最長中斷時間，且 CDC 能從持久化游標安全重播。",
          "metrics": [
            {
              "id": "backlog",
              "label": "初始積壓",
              "value": 12000000,
              "unit": "筆"
            },
            {
              "id": "capacity",
              "label": "總處理能力",
              "value": 2000,
              "unit": "筆/s"
            },
            {
              "id": "arrival",
              "label": "新增",
              "value": 500,
              "unit": "筆/s"
            }
          ],
          "questions": [
            {
              "id": "ledger-migration-catchup-net",
              "label": "淨追趕速率是多少？",
              "type": "number",
              "answer": 1500,
              "tolerance": 1e-06,
              "unit": "筆/s",
              "explanation": "2,000 − 500 = 1,500 筆/s。"
            },
            {
              "id": "ledger-migration-catchup-duration",
              "label": "在穩定速率下，把歷史資料追平至少需要幾秒？",
              "type": "number",
              "answer": 8000,
              "tolerance": 1e-06,
              "unit": "秒",
              "explanation": "12,000,000 / 1,500 = 8,000 秒，換算大約 133.3 分鐘。"
            },
            {
              "id": "ledger-migration-catchup-transaction",
              "label": "哪種架構設計能讓已提交的帳務異動可靠地產出可重播事件？",
              "type": "choice",
              "options": [
                {
                  "value": "outbox",
                  "label": "把帳務異動與 outbox 紀錄放進同一筆交易提交，再由發布者重送"
                },
                {
                  "value": "cdc",
                  "label": "直接從帳務資料庫的提交日誌做 CDC，並把消費游標持久化"
                },
                {
                  "value": "dual",
                  "label": "由應用程式先提交帳務交易，再另外發送事件，發送失敗就重試三次"
                }
              ],
              "answers": [
                "outbox",
                "cdc"
              ],
              "explanation": "題目已保證日誌保留期與持久化游標條件，因此 CDC 可行；同交易寫入 outbox 同樣可靠。兩條路都必須處理事件重送、順序錯亂與恢復邊界。相對地，由應用程式自己雙寫並只重試三次，只要提交後程式崩潰就會留下永遠沒發出去的事件缺口。"
            }
          ],
          "writing": [
            {
              "id": "ledger-migration-catchup-cutover",
              "label": "資料寫入權威",
              "prompt": "畫出歷史回填、影子查詢與切換流量這三個階段分別由誰接收寫入，並說明增量事件該從哪個起點接軌。",
              "example": "回填與影子查詢期間，舊系統仍然是唯一的寫入入口；增量管線從一致快照所對應的游標位置起算並開始重播。新投影只接影子讀取，等到延遲追平且業務欄位核對無誤後，才逐步切換讀取路徑。",
              "rubric": [
                "只寫出了怎麼搬移資料的步驟。",
                "指出了前期由舊系統主導寫入。",
                "快照游標、增量接軌點與每個階段的寫入權威都很清楚。",
                "能進一步說明新寫入、刪除事件與故障回復要怎麼安全跨越切換邊界。"
              ]
            }
          ],
          "workedExample": "淨追趕速率為 1,500 筆/s，至少需要 8,000 秒追平。真正切流量前還得持續觀察增量延遲與業務欄位差異，並搭配同一交易寫入 outbox 或持久化 CDC 游標，確保提交後的事件隨時都能安全重送。",
          "sources": [
            {
              "title": "AWS：Transactional Outbox Pattern",
              "url": "https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/transactional-outbox.html"
            },
            {
              "title": "AWS：Strangler Fig Pattern",
              "url": "https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/strangler-fig.html"
            }
          ]
        },
        {
          "id": "ledger-migration-replay",
          "title": "亂序投遞與刪除後的舊事件",
          "brief": "同一個帳戶依序收到四筆亂序訊息：v2 balance=80、v1 balance=100、v3 deleted=true，隨後又再次收到 v2 balance=80。另外有一筆 operation_id=pay-7 的扣款操作，在交易正式提交後 ACK 回覆遺失了，客戶端於是拿著同一組操作再次發起重試。",
          "metrics": [
            {
              "id": "events",
              "label": "帳戶事件投遞",
              "value": 4,
              "unit": "次"
            },
            {
              "id": "latest",
              "label": "來源最新版本",
              "value": 3,
              "unit": "版"
            }
          ],
          "questions": [
            {
              "id": "ledger-migration-replay-version",
              "label": "投影端最後保留哪一個版本號？",
              "type": "number",
              "answer": 3,
              "tolerance": 1e-06,
              "unit": "版",
              "explanation": "每個帳戶只接受比目前還新的版本號；帶有版本號的刪除狀態（v3）會把晚到的 v2 擋在門外，防止已刪除資料復活。"
            },
            {
              "id": "ledger-migration-replay-state",
              "label": "帳戶投影最後的狀態是什麼？",
              "type": "choice",
              "options": [
                {
                  "value": "deleted",
                  "label": "已刪除狀態，版本 3"
                },
                {
                  "value": "80",
                  "label": "餘額 80，版本 2"
                },
                {
                  "value": "100",
                  "label": "餘額 100，版本 1"
                }
              ],
              "answers": [
                "deleted"
              ],
              "explanation": "刪除事件一樣保留版本號 3，所有晚到的較低版本都會被直接忽略。"
            },
            {
              "id": "ledger-migration-replay-effects",
              "label": "同一筆 pay-7 重試送進來之後，扣款應該總共生效幾次？",
              "type": "number",
              "answer": 1,
              "tolerance": 1e-06,
              "unit": "次",
              "explanation": "因為操作識別碼相同，資料庫交易會查到已經執行過的結果並直接回傳；再次投遞不會重複扣款或改動餘額。"
            },
            {
              "id": "ledger-migration-replay-retry",
              "label": "當交易回覆遺失時，客戶端應該怎麼重試才安全？",
              "type": "choice",
              "options": [
                {
                  "value": "same",
                  "label": "沿用原本的 pay-7 查詢結果或原封不動重送"
                },
                {
                  "value": "new",
                  "label": "等到 HTTP 逾時後，換一個新的 ID 重試同一筆扣款"
                },
                {
                  "value": "undo",
                  "label": "先另外發起一筆退款補償，再去確認原扣款的狀態"
                }
              ],
              "answers": [
                "same"
              ],
              "explanation": "只要上一筆請求的提交結果還不確定，就必須沿用同一個操作識別碼重送，才能安全拿回已經提交的結果。換新 ID 只會害自己被重複扣款。"
            }
          ],
          "writing": [
            {
              "id": "ledger-migration-replay-invariants",
              "label": "必須證明的業務不變量",
              "prompt": "列出三項核心的業務不變量，以及各自能重現它們的故障測試情境。",
              "example": "1. 同一操作只生效一次：在交易提交後立刻殺掉程序並重送；2. 總金額守恆：在轉帳執行途中注入中斷故障並對帳；3. 版本絕不倒退：帳戶刪除後刻意重播舊版本事件，確認資料不會復活。",
              "rubric": [
                "只空泛地寫了一句「要確保資料一致」。",
                "列出了具體想達成的正確結果。",
                "每條不變量都能對應到可執行的故障測試情境。",
                "完整涵蓋提交邊界、刪除與亂序投遞，失敗時能直接定位到哪一步出錯。"
              ]
            }
          ],
          "workedExample": "最終帳戶會停在版本 3 的已刪除狀態，而 pay-7 也只會扣款一次。靠業務操作識別碼與資料庫交易原子性解決「提交後重試」，再靠實體版本號解決「亂序與刪除復活」。"
        },
        {
          "id": "ledger-migration-rollback",
          "title": "新寫入的資料已經超出舊版能力",
          "brief": "讀取流量切到新服務 5% 後，在 10,000 筆影子比對裡抓出 7 筆沒辦法用同步延遲解釋的金額差異。同時，新服務已經對外接受了 20 筆「分期退款」，而舊版系統只看得懂「全額退款」。團隊事先約定的金額差異容許門檻為 0。",
          "metrics": [
            {
              "id": "comparisons",
              "label": "對照",
              "value": 10000,
              "unit": "筆"
            },
            {
              "id": "differences",
              "label": "金額差異",
              "value": 7,
              "unit": "筆"
            },
            {
              "id": "new-semantics",
              "label": "新語義操作",
              "value": 20,
              "unit": "筆"
            }
          ],
          "questions": [
            {
              "id": "ledger-migration-rollback-difference-rate",
              "label": "這次影子比對的金額差異佔比是多少（%）？",
              "type": "number",
              "answer": 0.07,
              "tolerance": 1e-06,
              "unit": "%",
              "explanation": "7 / 10,000 × 100 = 0.07%。"
            },
            {
              "id": "ledger-migration-rollback-expand",
              "label": "依照事先約定的門檻，下一步應該怎麼做？",
              "type": "choice",
              "options": [
                {
                  "value": "stop",
                  "label": "立刻停止放大流量，追查這 7 筆差異並重播修復"
                },
                {
                  "value": "grow",
                  "label": "維持雙寫，繼續放大到 50% 來收集更多帳戶對比樣本"
                },
                {
                  "value": "ignore",
                  "label": "先維持 5% 並靠每晚人工對帳補平，繼續推其他帳戶"
                }
              ],
              "answers": [
                "stop"
              ],
              "explanation": "事先約定的放大門檻就是零金額差異，出現 7 筆無法靠延遲解釋的差異就必須先停下來追查原因；直接放大流量或仰賴事後人工對帳，都已經違反目前的發布門檻。"
            },
            {
              "id": "ledger-migration-rollback-recover",
              "label": "如果要保留那 20 筆已經接受的新業務操作，哪種恢復策略是安全的？",
              "type": "choice",
              "options": [
                {
                  "value": "forward",
                  "label": "立刻暫停受理新的分期操作，保留既有語義並採前向修復"
                },
                {
                  "value": "compatible",
                  "label": "先補齊舊版的分期表達能力並演練逆向同步，確認無誤再切回"
                },
                {
                  "value": "snapshot",
                  "label": "直接還原切流前的資料庫快照，再重播舊版看得懂的操作"
                }
              ],
              "answers": [
                "forward",
                "compatible"
              ],
              "explanation": "前向修復可以馬上開始止血；如果非要切回舊版，則必須先讓舊版看懂這 20 筆新操作並實測逆向同步。直接還原快照並只重播舊版認得的操作，會把已經承諾給用戶的分期語義整個洗掉。"
            }
          ],
          "writing": [
            {
              "id": "ledger-migration-rollback-recovery",
              "label": "交給值班團隊的恢復手冊",
              "prompt": "寫出停止擴量、定位問題、故障恢復以及重新放量的條件，並指明這 20 筆新操作要怎麼完整保留。",
              "example": "立刻停止放大流量並關閉新的分期退款入口；將這 20 筆已受理的 operation_id 鎖定保留，逐筆核對來源紀錄與投影結果。修好轉換邏輯後全量重播，確認金額差異降回 0 且增量延遲達標，再由帳務系統負責人核准重啟小流量。",
              "rubric": [
                "只寫了一句「立刻 rollback」。",
                "列出了停止繼續擴量的動作。",
                "能保留新資料的業務語義，恢復步驟與驗收門檻都很明確。",
                "換成另一位值班工程師也能照表執行，而且知道什麼時候該採前向修復、什麼時候才能相容切回。"
              ]
            }
          ],
          "workedExample": "雖然差異佔比只有 0.07%，依然超過了零容錯的業務門檻。標準處置是立刻停止擴量、保住新操作語義，優先修好投影邏輯；在舊版還不相容的情況下，前向修復是唯一能馬上動手的恢復路徑。"
        }
      ]
    },
    {
      "id": "regional-outage",
      "title": "區域故障：先保住哪一批請求？",
      "moduleIds": [
        "reliability",
        "economics",
        "influence"
      ],
      "studioScenario": "geo",
      "brief": "一場突發的區域故障，同時考驗剩餘容量分配、資料新鮮度與跨團隊溝通。你必須隨著情勢演變，在每個階段即時修正事故決策。",
      "stages": [
        {
          "id": "regional-outage-detect",
          "title": "先摸清使用者影響與錯誤預算",
          "brief": "系統在 28 天視窗內共有 4,000 萬次有效請求，SLO 設定為 99.9% 成功。這波事故已經造成 12,000 次請求失敗，短時間視窗內的錯誤率高達 1.5%。",
          "metrics": [
            {
              "id": "slo",
              "label": "SLO",
              "value": 99.9,
              "unit": "%"
            },
            {
              "id": "failed",
              "label": "本次失敗",
              "value": 12000,
              "unit": "次"
            }
          ],
          "questions": [
            {
              "id": "regional-outage-detect-budget",
              "label": "28 天內總共允許多少次失敗請求？",
              "type": "number",
              "answer": 40000,
              "tolerance": 1e-06,
              "unit": "次",
              "explanation": "40,000,000 × (1 − 0.999) = 40,000 次。"
            },
            {
              "id": "regional-outage-detect-spent",
              "label": "這場事故一口氣消耗了百分之多少的錯誤預算？",
              "type": "number",
              "answer": 30,
              "tolerance": 1e-06,
              "unit": "%",
              "explanation": "12,000 / 40,000 × 100 = 30%。"
            },
            {
              "id": "regional-outage-detect-burn",
              "label": "短時間視窗的錯誤預算燃燒率是多少倍？",
              "type": "number",
              "answer": 15,
              "tolerance": 1e-06,
              "unit": "倍",
              "explanation": "1.5% / 0.1% = 15 倍。"
            }
          ],
          "writing": [
            {
              "id": "regional-outage-detect-announce",
              "label": "第一則事故通報",
              "prompt": "用四句話寫出影響範圍、起始時間、目前動作與下次更新時間，同時指派指揮、操作與溝通三個角色。",
              "example": "目前付款成功率出現明顯下滑，自 14:10 起已影響部分跨區請求。operations lead 正在壓低放大重試並盤點單區剩餘容量。現場由 incident commander 統籌跨組協調，communication lead 將於 14:20 發出下一次更新。",
              "rubric": [
                "整段只充滿未經證實的技術猜測。",
                "說明了使用者受到的影響。",
                "影響範圍、止血動作、下次更新時間與三個指揮角色都明確。",
                "通報內容能隨現場觀察動態修正，不會把尚未驗證的假設直接寫成定論。"
              ]
            }
          ],
          "workedExample": "28 天總預算為 40,000 次，這場事故就用掉了 30%，短視窗燃燒率更衝到 15 倍。第一時間把技術搶修與對外溝通分工拆開，止血動作才能有條不紊地被追蹤。",
          "sources": [
            {
              "title": "Google SRE：SLO 與錯誤預算政策",
              "url": "https://sre.google/workbook/error-budget-policy/"
            },
            {
              "title": "Google SRE：Incident Response",
              "url": "https://sre.google/workbook/incident-response/"
            }
          ]
        },
        {
          "id": "regional-outage-mitigate",
          "title": "盤點剩餘容量與決定優先順序",
          "brief": "三個區域各自的物理容量都是 300 工作/s，事故導致其中一區完全不可用，且剩餘區域的利用率上限必須守在 80%。尖峰總流量 600 工作/s 包含：核心付款 420/s、需即時回應的推薦 60/s、可延後處理的報表 120/s。三種工作在容量模型上成本相同；報表最晚容許延遲 30 分鐘、佇列上限為 100,000 件；這波降級預計持續 10 分鐘。",
          "metrics": [
            {
              "id": "regions",
              "label": "存活區域",
              "value": 2,
              "unit": "區"
            },
            {
              "id": "physical",
              "label": "每區物理容量",
              "value": 300,
              "unit": "requests/s"
            },
            {
              "id": "core",
              "label": "付款核心",
              "value": 420,
              "unit": "requests/s"
            }
          ],
          "questions": [
            {
              "id": "regional-outage-mitigate-safe",
              "label": "扣除單區失效與 80% 利用率上限後，剩下的安全容量是多少？",
              "type": "number",
              "answer": 480,
              "tolerance": 1e-06,
              "unit": "requests/s",
              "explanation": "2 × 300 × 0.8 = 480 requests/s。"
            },
            {
              "id": "regional-outage-mitigate-defer",
              "label": "尖峰時至少需要延後或拒絕多少請求？",
              "type": "number",
              "answer": 120,
              "tolerance": 1e-06,
              "unit": "requests/s",
              "explanation": "600 − 480 = 120 requests/s。"
            },
            {
              "id": "regional-outage-mitigate-noncore",
              "label": "全數接住付款請求後，即時推薦最多還能執行多少？",
              "type": "number",
              "answer": 60,
              "tolerance": 1e-06,
              "unit": "requests/s",
              "explanation": "480 − 420 = 60 requests/s。"
            },
            {
              "id": "regional-outage-mitigate-plan",
              "label": "若要在安全容量內全數保住付款與即時推薦，應該採行哪個方案？",
              "type": "choice",
              "options": [
                {
                  "value": "prioritize",
                  "label": "全收付款 420/s 與即時推薦 60/s，將報表 120/s 送進佇列排隊"
                },
                {
                  "value": "retry",
                  "label": "全收付款 420/s 與即時推薦 60/s，同時硬接 60/s 報表以減少逾時"
                },
                {
                  "value": "evict",
                  "label": "三類流量一律等比例縮減為 80%，讓付款也按比例被拒絕"
                }
              ],
              "answers": [
                "prioritize"
              ],
              "explanation": "付款加即時推薦剛好佔滿 480/s 安全容量；報表 120/s 排隊 10 分鐘會累積 72,000 件，仍低於 100,000 件上限。三類等比例砍到 80% 雖然也沒超載，卻會誤殺本來就能全數保住的核心付款請求。"
            }
          ],
          "writing": [
            {
              "id": "regional-outage-mitigate-tradeoff",
              "label": "降級止血的代價",
              "prompt": "說明你這次犧牲了哪項使用者體驗、打算怎麼在畫面上讓使用者知情，以及滿足什麼條件後才解除降級。",
              "example": "付款 420/s 與即時推薦 60/s 全數保留，僅讓報表 120/s 進入排隊，並在介面顯示「報表排隊處理中」與預期完成時間。等到三區恢復後以 120/s 穩定回補積壓，確認系統容量、資料新鮮度與錯誤率都回到正常水位，再逐步解除降級模式。",
              "rubric": [
                "只簡單寫了一句「啟動降級」。",
                "點出了哪項功能會受影響。",
                "使用者影響、容量算式與解除降級的條件都很清楚。",
                "進一步考量到積壓回補速度、負載偏斜以及解除降級後會不會引發第二波過載。"
              ]
            }
          ],
          "workedExample": "安全容量是 480/s：420/s 全力保住核心付款、60/s 留給即時推薦，剩下的 120/s 報表全部往後延。服務恢復時同樣得嚴格控制積壓重播的速率，才不會引發第二波雪崩。"
        },
        {
          "id": "regional-outage-recover",
          "title": "系統恢復時別被第二波流量打垮",
          "brief": "上一階段把 120/s 的報表延後了 10 分鐘，佇列裡已經堆了 72,000 件積壓。現在三區恢復正常，穩定物理容量回到 900/s，新進工作維持 600/s，總負載上限依然守在 80%，報表容許期限為 30 分鐘。另外，這個 28 天視窗內先前已花掉 8,000 次預算，加上本次事故的 12,000 次，其餘條件不變。",
          "metrics": [
            {
              "id": "backlog",
              "label": "積壓",
              "value": 72000,
              "unit": "件"
            },
            {
              "id": "fresh",
              "label": "新工作",
              "value": 600,
              "unit": "件/s"
            },
            {
              "id": "capacity",
              "label": "物理容量",
              "value": 900,
              "unit": "件/s"
            }
          ],
          "questions": [
            {
              "id": "regional-outage-recover-replay-rate",
              "label": "在不超過 80% 上限的前提下，可分配給消化積壓的最大速率是多少？",
              "type": "number",
              "answer": 120,
              "tolerance": 1e-06,
              "unit": "件/s",
              "explanation": "900 × 0.8 − 600 = 120 件/s。"
            },
            {
              "id": "regional-outage-recover-drain-time",
              "label": "按照最大可用速率回補，清完所有積壓需要幾秒？",
              "type": "number",
              "answer": 600,
              "tolerance": 1e-06,
              "unit": "秒",
              "explanation": "72,000 / 120 = 600 秒（剛好 10 分鐘，加上原本延後的 10 分鐘仍在 30 分鐘期限內）。"
            },
            {
              "id": "regional-outage-recover-remaining",
              "label": "這場事故結束後，28 天內還剩下多少錯誤預算？",
              "type": "number",
              "answer": 20000,
              "tolerance": 1e-06,
              "unit": "次",
              "explanation": "40,000 − 8,000 − 12,000 = 20,000 次。"
            },
            {
              "id": "regional-outage-recover-improve",
              "label": "哪一項事後改善，能在下一次真出事前就透過可執行的演練來驗收？",
              "type": "choice",
              "options": [
                {
                  "value": "drill",
                  "label": "找另一位值班工程師演練 5 分鐘內完成降載，並驗證付款與報表期限是否過關"
                },
                {
                  "value": "guard",
                  "label": "加上分區發布卡控門檻，並用故障注入驗證健康區域不會被連帶拖垮"
                },
                {
                  "value": "report",
                  "label": "重新整理依賴拓樸與事故時間線文件，等下一次事故發生時再驗證恢復速度"
                }
              ],
              "answers": [
                "drill",
                "guard"
              ],
              "explanation": "實際操作演練與分區發布的故障注入門檻，都能在平時就透過明確情境驗收；選擇哪一項取決於這次事故最主要的恢復障礙或放大原因。光寫檢討報告沒辦法證明恢復能力真的變快。"
            }
          ],
          "writing": [
            {
              "id": "regional-outage-recover-investment",
              "label": "調整下一季工程工作",
              "prompt": "提出兩項事後改善措施、各自的驗收標準與機會成本，並指名由誰負責承接。",
              "example": "優先投入分區發布保護與降載演練，為此將低價值的報表新功能順延一週。由平台組交付動態限流工具、付款組定義核心 SLI；驗收標準為單區失效時付款 420/s 照常可用，且恢復回補絕不造成二次過載。",
              "rubric": [
                "只列出了空泛的改善願望。",
                "提出了具體的改善項目。",
                "改善措施直接對應事故原因，且有明確擁有人與驗收條件。",
                "能拿可靠性投入跟延後的產品功能比較機會成本，並確保接收團隊能獨立操作。"
              ]
            }
          ],
          "workedExample": "積壓回補速度必須鎖在 120 件/s 以內，10 分鐘就能清完。帳上還剩 20,000 次錯誤預算；接下來排入的可靠性投資，務必直接砍掉這次暴露出來的放大條件與恢復瓶頸。"
        }
      ]
    },
    {
      "id": "platform-adoption",
      "title": "平台採用：六組團隊各有一個好理由拒絕",
      "moduleIds": [
        "rfc",
        "platform",
        "influence"
      ],
      "studioScenario": "pipeline",
      "brief": "你想消滅各組重複造輪子的接入工時，但業務團隊背著上線壓力、平台組人力也捉襟見肘，你必須靠試點拿出說服力。",
      "stages": [
        {
          "id": "platform-adoption-pilot",
          "title": "第一組成功了，第二組卻卡住",
          "brief": "公司 6 個團隊中目前已有 2 組正式採用新平台。原本每組自行接入要花 40 個工程小時，改走新路徑只要 12 小時。平台組這個月花了 120 小時建置功能，另外又派人投入 30 小時做人工支援。假設每組這個月都只接入一次。",
          "metrics": [
            {
              "id": "teams",
              "label": "採用團隊",
              "value": 2,
              "unit": "／6"
            },
            {
              "id": "before",
              "label": "原接入",
              "value": 40,
              "unit": "小時/組"
            },
            {
              "id": "after",
              "label": "新接入",
              "value": 12,
              "unit": "小時/組"
            }
          ],
          "questions": [
            {
              "id": "platform-adoption-pilot-adoption",
              "label": "目前的團隊採用率是多少（%）？",
              "type": "number",
              "answer": 33.333333333333336,
              "tolerance": 0.01,
              "unit": "%",
              "explanation": "2 / 6 × 100 = 33.333⋯%。"
            },
            {
              "id": "platform-adoption-pilot-saved",
              "label": "這兩組團隊合計省下了多少接入工時？",
              "type": "number",
              "answer": 56,
              "tolerance": 1e-06,
              "unit": "小時",
              "explanation": "2 × (40 − 12) = 56 小時。"
            },
            {
              "id": "platform-adoption-pilot-net",
              "label": "如果只看這個月，省下的工時扣掉建置與支援投入後的淨值是多少？",
              "type": "number",
              "answer": -94,
              "tolerance": 1e-06,
              "unit": "小時",
              "explanation": "56 − 120 − 30 = −94 小時。前期建置通常會在後續幾個月慢慢回本，但算帳時務必把時間區間切清楚。"
            },
            {
              "id": "platform-adoption-pilot-next",
              "label": "第二組實際操作時卡在權限授權步驟，下一步怎麼做最能檢驗平台的真實價值？",
              "type": "choice",
              "options": [
                {
                  "value": "observe",
                  "label": "讓第二組繼續照文件自己操作，針對卡點修好授權流程並實測獨立接入耗時"
                },
                {
                  "value": "mandate",
                  "label": "直接派平台作者全程陪每組接入，先把採用數字拉高再說"
                },
                {
                  "value": "rename",
                  "label": "先把全部 API 文件寫得更漂亮，之後再來重測接入時間"
                }
              ],
              "answers": [
                "observe"
              ],
              "explanation": "讓第二組靠自己實測，才能揪出產品介面與文件的真實斷點；派原作者當人工客服幫大家貼心補位，只會掩蓋平台根本還沒自助化的事實。"
            }
          ],
          "writing": [
            {
              "id": "platform-adoption-pilot-pilot-plan",
              "label": "四週試點計畫",
              "prompt": "訂出兩個衡量使用團隊成效的結果指標、一個平台支援成本上限，以及觸發停止推廣的條件。",
              "example": "目標讓中位接入時間壓在 12 小時以內、第二組無須原作者介入就能接完，且每組支援成本不超過 4 小時。一旦發現授權申請或故障恢復還得靠平台人工一步步代打，立刻停止向外推廣，先回頭修順介面。",
              "rubric": [
                "只盯著總採用組數看。",
                "設定了接入時間的目標數字。",
                "使用者成效、平台支援成本上限與停止條件都完整。",
                "懂得區分「工具本身的能力」與「靠人力硬撐的補位」，並為特殊需求預留合理例外。"
              ]
            }
          ],
          "workedExample": "目前採用率 33.3%，這個月雖然替業務組省下 56 小時，但平台組投入了 150 小時，當月淨值是 −94 小時。平台長期能不能回本，靠的是讓更多團隊能真正獨立自助接入，而不是靠平台人力無止境地陪跑。",
          "sources": [
            {
              "title": "CNCF：Platform Engineering Maturity Model",
              "url": "https://tag-app-delivery.cncf.io/whitepapers/platform-eng-maturity-model/"
            },
            {
              "title": "GitLab：Principal Engineer 能力框架",
              "url": "https://handbook.gitlab.com/handbook/engineering/careers/matrix/principal/"
            }
          ]
        },
        {
          "id": "platform-adoption-conflict",
          "title": "交易組堅持要獨立發布",
          "brief": "交易組每週要發布 3 次，堅決拒絕跟別組綁在一起同步部署；分析組則每週得接入 2 種新事件；平台組每週最多只擠得出 6 小時的支援預算。走標準路徑雖然每次接入能省 28 小時，但目前每個採用團隊每週還要吃掉 1 小時支援工時，預計全公司 6 組都會採用。",
          "metrics": [
            {
              "id": "support-budget",
              "label": "支援預算",
              "value": 6,
              "unit": "小時/週"
            },
            {
              "id": "teams",
              "label": "預計採用",
              "value": 6,
              "unit": "組"
            }
          ],
          "questions": [
            {
              "id": "platform-adoption-conflict-support",
              "label": "六組全數採用後，預計每週需要花掉多少支援工時？",
              "type": "number",
              "answer": 6,
              "tolerance": 1e-06,
              "unit": "小時",
              "explanation": "6 組 × 1 小時 = 6 小時，剛好把平台組整週的支援預算吃乾抹淨。"
            },
            {
              "id": "platform-adoption-conflict-contract",
              "label": "哪種契約設計能直接滿足交易組「獨立發布」的需求？",
              "type": "choice",
              "options": [
                {
                  "value": "independent",
                  "label": "大家共用事件契約與自動化相容測試，各服務維持獨立部署"
                },
                {
                  "value": "lockstep",
                  "label": "大家共用同一個執行環境，每次 schema 變更就全部一起發布"
                },
                {
                  "value": "silent",
                  "label": "大家直接共用同一張資料表，消費者永遠去讀最新欄位"
                }
              ],
              "answers": [
                "independent"
              ],
              "explanation": "把事件格式與相容性測試標準化，完全不需要把各組的部署時機綁在一起。"
            },
            {
              "id": "platform-adoption-conflict-decision",
              "label": "有兩條合理的中間路線能先化解雙方分歧，請挑出一條。",
              "type": "choice",
              "options": [
                {
                  "value": "pilot",
                  "label": "先挑兩個低風險事件跑試點，實測獨立發布與故障恢復是否順暢"
                },
                {
                  "value": "separate",
                  "label": "先統一共用契約與驗證工具，執行環境維持各自部署運作"
                },
                {
                  "value": "centralize",
                  "label": "這週就把執行環境全部收歸平台集中管理，由平台代所有團隊發布"
                }
              ],
              "answers": [
                "pilot",
                "separate"
              ],
              "explanation": "跑低風險試點或先共用契約工具，都能保留大家目前的交付節奏與獨立驗證機會，後續再依實測數據決定要不要收斂。"
            }
          ],
          "writing": [
            {
              "id": "platform-adoption-conflict-rfc",
              "label": "RFC 決策段落",
              "prompt": "寫出最後拍板的決策者、兩個團隊各自的責任邊界、最值得保留下來的異議，以及未來的重評條件。",
              "example": "本案由跨組技術負責人最後拍板；交易組擁有付款業務語義，平台組則維護相容性測試與接入工具。文件裡明確保留『共用契約會不會拖慢交易組發布』這條異議，並以接下來四週『零同步發布依賴』與實際接入耗時作為驗證依據。",
              "rubric": [
                "只寫了一個方案名稱。",
                "有稍微列出兩組分工。",
                "決策者、責任歸屬、保留異議與重評條件都交代清楚。",
                "接收團隊確實能獨立交付，且支援負擔與例外處理都有務實方案。"
              ]
            }
          ],
          "workedExample": "每週 6 小時的支援預算已經頂到天花板，全面推廣前一定要先壓低人工依賴。採取「共用契約、各自獨立部署」，剛好是一條同時兼顧交易組安全感與分析組接入速度的中間路線。"
        },
        {
          "id": "platform-adoption-handoff",
          "title": "原作者請假離開兩週之後",
          "brief": "現在 6 個團隊都已經採用平台，每組每月平均接入 2 次，每次工時從 40 小時降到 12 小時；平台組每個月要花 40 小時例行維護與 24 小時支援。此時新加入一個特殊的 GPU 團隊，走標準同步路徑會讓它的延遲超標，幫它開一條獨立擴充介面需要一次性的 16 小時開發投入。",
          "metrics": [
            {
              "id": "onboardings",
              "label": "每月接入",
              "value": 12,
              "unit": "次"
            },
            {
              "id": "support",
              "label": "維護與支援",
              "value": 64,
              "unit": "小時/月"
            }
          ],
          "questions": [
            {
              "id": "platform-adoption-handoff-gross",
              "label": "六組每個月合計省下多少接入工時（毛收益）？",
              "type": "number",
              "answer": 336,
              "tolerance": 1e-06,
              "unit": "小時",
              "explanation": "6 × 2 × (40 − 12) = 336 小時。"
            },
            {
              "id": "platform-adoption-handoff-net",
              "label": "扣掉每月的維護與支援工時後，每月淨省下多少小時？",
              "type": "number",
              "answer": 272,
              "tolerance": 1e-06,
              "unit": "小時",
              "explanation": "336 − 40 − 24 = 272 小時。"
            },
            {
              "id": "platform-adoption-handoff-exception",
              "label": "針對 GPU 團隊的特殊延遲需求，哪種處理方式比較合理？",
              "type": "choice",
              "options": [
                {
                  "value": "extension",
                  "label": "提供擴充契約來支援特殊延遲需求，但依然共用平台觀測與權限控管"
                },
                {
                  "value": "domain",
                  "label": "由 GPU 團隊自己維護獨立實作，只透過共同契約與平台介接"
                },
                {
                  "value": "force",
                  "label": "強制沿用原本的通用同步路徑，單純拉長逾時設定來容納 GPU 工作"
                }
              ],
              "answers": [
                "extension",
                "domain"
              ],
              "explanation": "透過擴充介面或由領域團隊自行維護，都能守住特殊的延遲要求，只要在決策書上把升級與維運責任寫明即可。硬把逾時時間拉長，根本沒解決原本的延遲目標。"
            },
            {
              "id": "platform-adoption-handoff-handoff",
              "label": "哪一個實際觀察最能證明技術能力已經成功轉移出去？",
              "type": "choice",
              "options": [
                {
                  "value": "independent",
                  "label": "第二個團隊自己完成新接入、跑過故障演練，還順手更新了文件"
                },
                {
                  "value": "views",
                  "label": "第二個團隊看完了所有教學文件，並通過自動化契約測試"
                },
                {
                  "value": "meetings",
                  "label": "第二個團隊在原作者陪同下，順利完成了一次真實接入"
                }
              ],
              "answers": [
                "independent"
              ],
              "explanation": "通過契約測試和共同操作雖然是好事，但這題要驗收的是「原作者不在場時的獨立能力」，因此對方能不能自己接入並完成故障恢復才是最直接的證據。"
            }
          ],
          "writing": [
            {
              "id": "platform-adoption-handoff-review",
              "label": "六週成果回顧與下一步",
              "prompt": "把前期的建置投入跟現在的每月收益擺在一起比較，說明特殊需求由誰維護，以及哪些支援工作應該停掉。",
              "example": "目前平台每月能淨省 272 小時；接下來先花一次性 16 小時開出 GPU 擴充契約，底層特定實作交由 GPU 團隊自己擁有。同時全面停掉原作者人工代操作的支援模式，把平台人力集中到共用權限、觀測面板與版本升級。",
              "rubric": [
                "只報了幾個團隊採用的表面數字。",
                "有算出省下的淨工時。",
                "前期投入、持續維護成本、例外責任與停掉的工作都交代完整。",
                "能進一步點出收益歸因與還需改善的痛點切片，讓其他團隊能持續把平台演進下去。"
              ]
            }
          ],
          "workedExample": "每個月毛省 336 小時、扣掉 64 小時維持費後淨賺 272 小時。算帳時要把「一次性擴充開發」與「每個月的經常性成本」切開；特殊實作交回領域團隊維護，平台只要把共同契約守好就好。"
        }
      ]
    },
    {
      "id": "gpu-performance",
      "title": "GPU 效能調校：kernel 快了四倍，使用者卻感覺不到",
      "moduleIds": [
        "performance",
        "economics",
        "research"
      ],
      "studioScenario": "training",
      "brief": "你收到一份亮眼的效能調校報告，但端到端體感卻沒變快。你需要揪出真正的系統瓶頸、設計精準的量測實驗，並處理「平均變快、尾端延遲卻惡化」的棘手方案。",
      "stages": [
        {
          "id": "gpu-performance-amdahl",
          "title": "先算出端到端的加速天花板",
          "brief": "基線每筆請求耗時 100 ms，其中能靠 GPU 加速的部分佔 60 ms，剩下 40 ms 完全不會變動。新版 kernel 讓那 60 ms 直接快了 4 倍，假設過程中沒有多出額外的資料搬移或排隊延遲。",
          "metrics": [
            {
              "id": "total",
              "label": "原端到端",
              "value": 100,
              "unit": "ms"
            },
            {
              "id": "accelerated",
              "label": "可加速",
              "value": 60,
              "unit": "ms"
            },
            {
              "id": "speed",
              "label": "該部分加速",
              "value": 4,
              "unit": "倍"
            }
          ],
          "questions": [
            {
              "id": "gpu-performance-amdahl-new-time",
              "label": "預測改版後的端到端請求時間是多少？",
              "type": "number",
              "answer": 55,
              "tolerance": 1e-06,
              "unit": "ms",
              "explanation": "40 + 60 / 4 = 55 ms。"
            },
            {
              "id": "gpu-performance-amdahl-speedup",
              "label": "整體的端到端加速倍數是多少？",
              "type": "number",
              "answer": 1.8181818181818181,
              "tolerance": 0.001,
              "unit": "倍",
              "explanation": "100 / 55 ≈ 1.818 倍；一定要拿完整請求時間來比，不能只看單一 kernel。"
            },
            {
              "id": "gpu-performance-amdahl-limit",
              "label": "就算把那 60 ms 壓到瞬間完成（0 ms），整體加速的理論上限是多少？",
              "type": "number",
              "answer": 2.5,
              "tolerance": 1e-06,
              "unit": "倍",
              "explanation": "100 / 40 = 2.5 倍。"
            }
          ],
          "writing": [
            {
              "id": "gpu-performance-amdahl-profile",
              "label": "下一個效能剖析實驗",
              "prompt": "列出你打算拆開量測的三段時間，以及哪一種觀察結果會讓你直接推翻目前的調校方向。",
              "example": "分別量測排隊等待、主機與裝置間的資料搬移，以及 kernel 計算本身。一旦發現 kernel 其實只佔總時間 20%、排隊卻吃掉一半，就立刻停手不調 kernel，改去調整負載分配與 batch 策略；所有測試都固定資料形狀並回報完整延遲分布。",
              "rubric": [
                "只盯著並回報單一 kernel 的執行時間。",
                "補上了整體端到端的總耗時。",
                "能拆解各段瓶頸，並提出可以推翻自己假設的觀察條件。",
                "實驗設計同時涵蓋同步點、資料分布差異與下一步的工程投資取捨。"
              ]
            }
          ],
          "workedExample": "即使 kernel 快了 4 倍，端到端時間只從 100 ms 降到 55 ms，整體大概快 1.818 倍；就算把 kernel 加速到零耗時，整支系統的天花板也只有 2.5 倍。",
          "sources": [
            {
              "title": "NVIDIA：CUDA C++ Best Practices Guide",
              "url": "https://docs.nvidia.com/cuda/cuda-c-best-practices-guide/index.html"
            },
            {
              "title": "PyTorch：Benchmark Utils",
              "url": "https://docs.pytorch.org/docs/main/utils/benchmark.html"
            }
          ]
        },
        {
          "id": "gpu-performance-roofline",
          "title": "運算沒多少，資料卻搬得滿天飛",
          "brief": "題目設定這張加速卡的運算峰值為 100 TFLOP/s、記憶體頻寬為 1 TB/s（單位採十進位 GB/TB）。某個運算的算術強度只有 4 FLOP/byte，每次執行得讀寫共 8 GB 資料，實測跑了 20 ms。這裡使用簡化的 roofline 模型，只考慮運算峰值與記憶體頻寬兩道上限。",
          "metrics": [
            {
              "id": "compute",
              "label": "運算峰值",
              "value": 100,
              "unit": "TFLOP/s"
            },
            {
              "id": "bandwidth",
              "label": "頻寬",
              "value": 1,
              "unit": "TB/s"
            },
            {
              "id": "intensity",
              "label": "算術強度",
              "value": 4,
              "unit": "FLOP/byte"
            }
          ],
          "questions": [
            {
              "id": "gpu-performance-roofline-roof",
              "label": "受限於記憶體頻寬時，這項運算的理論速率上限是多少？",
              "type": "number",
              "answer": 4,
              "tolerance": 1e-06,
              "unit": "TFLOP/s",
              "explanation": "1 TB/s × 4 FLOP/byte = 4 TFLOP/s，遠低於 100 TFLOP/s 的運算天花板。"
            },
            {
              "id": "gpu-performance-roofline-effective",
              "label": "依照實測耗時 20 ms，目前的實際有效頻寬是多少？",
              "type": "number",
              "answer": 400,
              "tolerance": 1e-06,
              "unit": "GB/s",
              "explanation": "8 GB / 0.020 s = 400 GB/s。"
            },
            {
              "id": "gpu-performance-roofline-minimum-time",
              "label": "光看題目給定的 1 TB/s 硬體頻寬，搬完這 8 GB 資料理論上至少要幾 ms？",
              "type": "number",
              "answer": 8,
              "tolerance": 1e-06,
              "unit": "ms",
              "explanation": "8 GB / (1,000 GB/s) = 0.008 s = 8 ms。"
            },
            {
              "id": "gpu-performance-roofline-experiment",
              "label": "哪一個實驗最能直接驗證是不是卡在記憶體瓶頸？",
              "type": "choice",
              "options": [
                {
                  "value": "fuse",
                  "label": "試著砍掉中間讀寫次數，對照總搬移流量、有效頻寬與端到端時間"
                },
                {
                  "value": "layout",
                  "label": "算式不變，調整張量的資料布局以改善連續存取並重測"
                },
                {
                  "value": "more-flops",
                  "label": "讀寫路徑照舊，先想辦法塞進更多並行的算術指令"
                }
              ],
              "answers": [
                "fuse",
                "layout"
              ],
              "explanation": "減少不必要讀寫流量或改善連續存取布局，都能直接驗證是不是卡在記憶體頻寬；實作後還要記得補查暫存器壓力、資料形狀與數值正確性。"
            }
          ],
          "writing": [
            {
              "id": "gpu-performance-roofline-plan",
              "label": "調校方向與正確性對照",
              "prompt": "提出一項能減少資料搬移流量的具體調校，並說明它可能引發哪個新瓶頸，以及你打算怎麼驗證數值正確性。",
              "example": "把相鄰的幾個運算融合進同一個 kernel，省掉寫出再讀回中間張量的步驟。調校後同步比對搬移位元組數、暫存器壓力與各種資料形狀下的執行時間；浮點輸出與基線核對容許誤差，最後再檢查下游任務品質有沒有受影響。",
              "rubric": [
                "只想到買更高階的硬體來解決。",
                "提出了一個局部的調校想法。",
                "改動精準對應到減少資料流量，而且附帶了正確性對照檢查。",
                "能預先考量暫存器溢出、occupancy、資料形狀變化與接下來可能浮現的新瓶頸。"
              ]
            }
          ],
          "workedExample": "Roofline 算出的上限只有 4 TFLOP/s；目前實測有效頻寬 400 GB/s，距離硬體極限 1 TB/s 還有一段空間。先把重複流量砍掉或修順連續存取，再觀察系統瓶頸有沒有轉移。"
        },
        {
          "id": "gpu-performance-tail",
          "title": "平均變快了，長請求卻大幅退化",
          "brief": "系統另一條路徑原本的耗時拆解為：搬移 30 ms、運算 20 ms、其他開銷 30 ms。團隊把中間結果留在裝置端後，搬移時間降到 10 ms。另外，新的批次（batch）策略跑出 10 個端到端延遲樣本：30, 31, 32, 33, 34, 35, 36, 37, 38, 140 ms。這裡的 p95 採用 nearest-rank 定義（排序後取第 ceil(0.95 × n) 個），服務目標為 p95 ≤ 100 ms。",
          "metrics": [
            {
              "id": "old",
              "label": "原端到端",
              "value": 80,
              "unit": "ms"
            },
            {
              "id": "copy-new",
              "label": "新搬移",
              "value": 10,
              "unit": "ms"
            },
            {
              "id": "target",
              "label": "p95目標",
              "value": 100,
              "unit": "ms"
            }
          ],
          "questions": [
            {
              "id": "gpu-performance-tail-new-time",
              "label": "如果只看資料搬移的改善，預測新的端到端時間是多少？",
              "type": "number",
              "answer": 60,
              "tolerance": 1e-06,
              "unit": "ms",
              "explanation": "10 + 20 + 30 = 60 ms。"
            },
            {
              "id": "gpu-performance-tail-speedup",
              "label": "單看這項資料搬移改善，帶來的整體加速倍數是多少？",
              "type": "number",
              "answer": 1.3333333333333333,
              "tolerance": 0.001,
              "unit": "倍",
              "explanation": "80 / 60 = 1.333⋯ 倍。"
            },
            {
              "id": "gpu-performance-tail-p95",
              "label": "這 10 個樣本依照 nearest-rank 定義算出的 p95 是多少？",
              "type": "number",
              "answer": 140,
              "tolerance": 1e-06,
              "unit": "ms",
              "explanation": "ceil(0.95 × 10) = 10，排序後第 10 個樣本就是 140 ms。"
            },
            {
              "id": "gpu-performance-tail-release",
              "label": "對照 p95 ≤ 100 ms 的服務目標，新的批次策略該怎麼處理？",
              "type": "choice",
              "options": [
                {
                  "value": "segment",
                  "label": "依請求長度分流或調整 batch 上限，改完後重測 p95"
                },
                {
                  "value": "retain",
                  "label": "先單獨發布已驗證過關的資料搬移調校，暫時維持原本的 batch 策略"
                },
                {
                  "value": "all",
                  "label": "繼續用同一個大 batch，只把最大等待時間拉長來衝高吞吐量"
                }
              ],
              "answers": [
                "segment",
                "retain"
              ],
              "explanation": "可以把兩個改動拆開：先單獨發布沒爭議的資料搬移收益，或是先修正批次策略再重測；單純拉長等待時間只會讓長請求的 p95 繼續突破 100 ms 門檻。"
            }
          ],
          "writing": [
            {
              "id": "gpu-performance-tail-release-evidence",
              "label": "上線發布建議",
              "prompt": "明確區分現在就能發布的改動和還需要重測的改動，並設計兩個具有代表性的測試負載。",
              "example": "把資料留在裝置端的 60 ms 改善只要通過完整回歸測試就能先推上線；新的大 batch 策略則先限縮在短請求路徑。補測時一定要加入「長短請求混合」與「尖峰突發到達」兩種負載，盯緊排隊延遲與長請求的 p95，確定壓回 100 ms 以內再談放量。",
              "rubric": [
                "把兩項不同實驗的數據混在一起講。",
                "只看得出尾端延遲超標了。",
                "能把兩項改動分開評估，並設計出貼近實戰的測試負載。",
                "發布範圍、流量限制與退回條件都能精準對應真實的使用者負載分布。"
              ]
            }
          ],
          "workedExample": "資料搬移調校後預測能降到 60 ms，但新的批次策略卻讓 p95 衝上 140 ms。務必把兩項改動拆開各自驗證，別讓長請求的排隊退化藏在平均數字後面。"
        }
      ]
    },
    {
      "id": "rag-evaluation",
      "title": "RAG 改版：平均高分，少數語言變差",
      "moduleIds": [
        "ml-evaluation",
        "research",
        "platform"
      ],
      "studioScenario": "rag",
      "brief": "新版本雖然拉高了整體平均分數，但各個切片、人工評審與發布門檻卻亮出截然不同的警訊。你要拿這組數據整理出一份經得起追問的上線建議。",
      "stages": [
        {
          "id": "rag-evaluation-slices",
          "title": "抓出被平均值掩蓋的失敗切片",
          "brief": "在固定測試集裡，一般工單共 900 題、通過 855 題；少數語言工單共 100 題、只通過 60 題。團隊事先訂下的發布門檻是：整體成功率 ≥ 90%、每個主要切片 ≥ 85%，而且權限隔離測試必須全數通過。",
          "metrics": [
            {
              "id": "general",
              "label": "一般通過",
              "value": 855,
              "unit": "／900"
            },
            {
              "id": "minority",
              "label": "少數語言通過",
              "value": 60,
              "unit": "／100"
            }
          ],
          "questions": [
            {
              "id": "rag-evaluation-slices-overall",
              "label": "目前版本的整體成功率是多少（%）？",
              "type": "number",
              "answer": 91.5,
              "tolerance": 1e-06,
              "unit": "%",
              "explanation": "(855 + 60) / 1,000 × 100 = 91.5%。"
            },
            {
              "id": "rag-evaluation-slices-slice",
              "label": "少數語言這個切片的成功率是多少（%）？",
              "type": "number",
              "answer": 60,
              "tolerance": 1e-06,
              "unit": "%",
              "explanation": "60 / 100 × 100 = 60%。"
            },
            {
              "id": "rag-evaluation-slices-needed",
              "label": "少數語言切片至少還要多通過幾題，才跨得過 85% 門檻？",
              "type": "number",
              "answer": 25,
              "tolerance": 1e-06,
              "unit": "題",
              "explanation": "100 題裡至少要過 85 題，85 − 60 = 25 題。"
            },
            {
              "id": "rag-evaluation-slices-release",
              "label": "依照既定的發布門檻，現在應該怎麼處理？",
              "type": "choice",
              "options": [
                {
                  "value": "improve",
                  "label": "先回頭修補退化的少數語言切片，在原本發布範圍內重跑評估"
                },
                {
                  "value": "ship",
                  "label": "既然整體成功率乘上流量權重後還是很高，就直接全面上線"
                },
                {
                  "value": "weight",
                  "label": "多塞一點一般工單進測試集拉高整體分數，少數語言維持 100 題就好"
                }
              ],
              "answers": [
                "improve"
              ],
              "explanation": "既然團隊已經約定每個主要切片都得守住 85%，靠灌水一般題數或改權重都只是在美化整體數字。如果真的決定先不支援少數語言，也必須正式改寫發布範圍，明確定義好目標用戶與人工轉接路徑。"
            }
          ],
          "writing": [
            {
              "id": "rag-evaluation-slices-failure-analysis",
              "label": "下一步的錯誤資料分析",
              "prompt": "提出三種可能導致少數語言掉分的失敗原因，並各自寫出能區分它們的實例特徵。",
              "example": "依序拆檢「候選召回」、「引用佐證度」與「最終生成答案」三個環節：如果正確文件根本沒進候選清單，問題在檢索端；文件已經找回來卻答錯，就要查 prompt 與多語言表達；如果是引用到舊規定，則是版次篩選沒生效。",
              "rubric": [
                "只講了一句「應該是底層模型不夠大」。",
                "列出了幾個可能的失敗方向。",
                "每個假設原因都能連到可觀察的中間層結果。",
                "能拿具體案例區分互相競爭的假設，並優先驗證成本最低的那一項。"
              ]
            }
          ],
          "workedExample": "整體平均雖然衝到 91.5%，少數語言卻只有 60%，離 85% 門檻還差了整整 25 題。別猜原因，直接把檢索召回、引用佐證與生成品質三段拆開來看。",
          "sources": [
            {
              "title": "OpenAI：Evaluation Best Practices",
              "url": "https://developers.openai.com/api/docs/guides/evaluation-best-practices"
            }
          ]
        },
        {
          "id": "rag-evaluation-paired",
          "title": "連評審自己的偏好都要校準",
          "brief": "用同一批 100 題跑初評：B 贏 26 題、A 贏 14 題、雙方平手 60 題；兩位人工評審在 80 題上意見一致、20 題出現分歧。這一輪盲測還沒做好——畫面看得到版本名稱，而且 B 的回答平均比 A 長了 50%；下一輪團隊打算改成盲評。",
          "metrics": [
            {
              "id": "b",
              "label": "B勝",
              "value": 26,
              "unit": "題"
            },
            {
              "id": "a",
              "label": "A勝",
              "value": 14,
              "unit": "題"
            },
            {
              "id": "tie",
              "label": "平手",
              "value": 60,
              "unit": "題"
            }
          ],
          "questions": [
            {
              "id": "rag-evaluation-paired-net-win",
              "label": "B 相對於 A 的淨勝出比例是多少個百分點？",
              "type": "number",
              "answer": 12,
              "tolerance": 1e-06,
              "unit": "百分點",
              "explanation": "(26 − 14) / 100 × 100 = 12 個百分點。"
            },
            {
              "id": "rag-evaluation-paired-agreement",
              "label": "兩位評審目前的一致率是多少（%）？",
              "type": "number",
              "answer": 80,
              "tolerance": 1e-06,
              "unit": "%",
              "explanation": "80 / 100 × 100 = 80%。"
            },
            {
              "id": "rag-evaluation-paired-calibrate",
              "label": "哪一組做法能直接壓低已知的評審偏差？",
              "type": "choice",
              "options": [
                {
                  "value": "blind",
                  "label": "隱藏版本名稱、隨機調換呈現順序，並拿具體好壞範例校準 rubric"
                },
                {
                  "value": "length",
                  "label": "硬把兩版輸出截斷成一樣的字數，其餘評審流程不變"
                },
                {
                  "value": "more",
                  "label": "再找第三位評審加入投票，但一樣保留版本名稱與固定順序"
                }
              ],
              "answers": [
                "blind"
              ],
              "explanation": "盲評加上隨機順序能直接消除先入為主與位置偏好，校準 rubric 則能把焦點拉回任務品質。硬截斷文字反而可能把正確結論剪掉；多加一位評審在同樣的偏誤下只會得出一樣偏掉的共識。"
            },
            {
              "id": "rag-evaluation-paired-sample",
              "label": "下一輪人工複核應該優先挑哪一組題目來看？",
              "type": "choice",
              "options": [
                {
                  "value": "disagree",
                  "label": "先看兩位評審出現分歧的 20 題以及 B 退化的題目，之後再抽樣其他題目校準"
                },
                {
                  "value": "random",
                  "label": "對全部 100 題均勻隨機抽 20 題，不特別去翻分歧題"
                },
                {
                  "value": "winners",
                  "label": "優先複核 B 贏下來的 26 題，確認收益屬於哪一類"
                }
              ],
              "answers": [
                "disagree"
              ],
              "explanation": "這輪複核的目標是抓出評審準則的模糊處以及新版本退化的原因，先盯緊 20 題分歧與退化題效率最高，之後再隨機抽樣確認規則有沒有普遍成立。"
            }
          ],
          "writing": [
            {
              "id": "rag-evaluation-paired-rubric",
              "label": "改寫一條可執行的評估準則",
              "prompt": "把模糊的「回答更好」改寫成能明確區分四個等級（0–3 分）的評分準則，並附上一個 0 分失敗案例。",
              "example": "0 分：引用內容無法佐證結論；1 分：部分佐證，但漏掉關鍵限制條件；2 分：主要結論與限制都有可核對的來源支撐；3 分：遇到無解問題時果斷交回人工，且完全沒有跨租戶資料外洩。失敗例：引用已經廢止的舊退款期限，直接判 0 分。",
              "rubric": [
                "通篇只有模糊的形容詞。",
                "能簡單分出回答好不好。",
                "各等級準則直接對應任務完成度、限制條件與來源佐證，且附帶具體反例。",
                "不同評審拿這份準則能打出一致的結果，也能解釋分歧並回頭修訂規則。"
              ]
            }
          ],
          "workedExample": "B 看似淨贏 12 個百分點、評審一致率 80%，但還沒排除版本標籤和長度偏好的干擾。先優先複核那 20 題分歧與 B 退化的案例，接著換上盲評與隨機順序，用校準後的準則重新確認成效。"
        },
        {
          "id": "rag-evaluation-gate",
          "title": "品質、延遲與成本必須同時過關",
          "brief": "新版本每次請求的平均成本是 $0.004、整體成功率 92%，但 p95 延遲跑出 310 ms（門檻要求 p95 ≤ 300 ms）。新政策切片 100 題裡通過 80 題（門檻要求 85%）。另外 200 題跨租戶權限測試全數通過。目前團隊手上有一項候選修正：在檢索前加上政策生效日篩選。",
          "metrics": [
            {
              "id": "cost",
              "label": "每次成本",
              "value": 0.004,
              "unit": "USD"
            },
            {
              "id": "success",
              "label": "成功率",
              "value": 92,
              "unit": "%"
            },
            {
              "id": "p95",
              "label": "p95",
              "value": 310,
              "unit": "ms"
            }
          ],
          "questions": [
            {
              "id": "rag-evaluation-gate-success-cost",
              "label": "目前每件成功任務的成本是多少？",
              "type": "number",
              "answer": 0.004347826086956522,
              "tolerance": 1e-06,
              "unit": "USD",
              "explanation": "0.004 / 0.92 ≈ $0.004347826。"
            },
            {
              "id": "rag-evaluation-gate-latency-gap",
              "label": "目前的 p95 延遲超出了門檻多少 ms？",
              "type": "number",
              "answer": 10,
              "tolerance": 1e-06,
              "unit": "ms",
              "explanation": "310 − 300 = 10 ms。"
            },
            {
              "id": "rag-evaluation-gate-policy-gap",
              "label": "新政策切片至少還差幾題才達標？",
              "type": "number",
              "answer": 5,
              "tolerance": 1e-06,
              "unit": "題",
              "explanation": "85 − 80 = 5 題。"
            },
            {
              "id": "rag-evaluation-gate-gate",
              "label": "在守住既定發布門檻的前提下，哪一種做法是站得住腳的？",
              "type": "choice",
              "options": [
                {
                  "value": "hold",
                  "label": "先修好政策切片與那 10 ms 延遲，重跑基線與全部保護條件後再發布"
                },
                {
                  "value": "shadow",
                  "label": "線上繼續維持舊版服務，把新版本留在影子評估裡直到門檻全數過關"
                },
                {
                  "value": "canary",
                  "label": "照原定範圍先切 5% 真實流量試水溫，邊跑邊觀察整體品質"
                }
              ],
              "answers": [
                "hold",
                "shadow"
              ],
              "explanation": "目前有兩項硬性門檻明確沒過，這時要嘛先停下來修好再重跑全套檢查，要嘛把新版本留在不影響使用者的影子評估裡；沒達標就直接切真實流量等於拿用戶當白老鼠。"
            }
          ],
          "writing": [
            {
              "id": "rag-evaluation-gate-release-plan",
              "label": "小流量發布與退場計畫",
              "prompt": "寫出修正方向、回歸驗證、放量節奏與觸發停止的門檻，並讓客服團隊清楚還沒覆蓋到的情境該怎麼處理。",
              "example": "先補上政策生效日篩選，重跑新舊政策與無解答切片；接著微調檢索候選數量把 p95 壓回 300 ms 內，同時確保召回率不掉出門檻。驗證過關後從 5% 流量起跳，只要出現任何一次權限失敗或切片跌破 85% 立刻喊停退回；還不支援的語言則直接導向人工客服。",
              "rubric": [
                "只寫了一句「上線前多測幾次」。",
                "排出了小流量發布的順序。",
                "量化門檻、停止開關與人工接手路徑都很明確。",
                "能妥善處理品質與延遲之間的權衡，並把退化案例收編進下一輪回歸測試。"
              ]
            }
          ],
          "workedExample": "每件成功任務成本約 $0.00435，但 p95 超標 10 ms、新政策切片還差 5 題。這份上線計畫就該緊扣這兩個缺口把洞補平。"
        }
      ]
    },
    {
      "id": "research-reproduction",
      "title": "研究重現：多兩分，值得多六成計算嗎？",
      "moduleIds": [
        "research",
        "ml-evaluation",
        "performance"
      ],
      "studioScenario": "training",
      "brief": "研究團隊想把一篇新論文的方法引進產品線。你需要檢視多次配對實驗、消融結果與資料切分有沒有漏洞，再決定下一筆算力預算要押在哪裡。",
      "stages": [
        {
          "id": "research-reproduction-runs",
          "title": "別只看最高分，先攤開全部實驗紀錄",
          "brief": "跑完三個配對隨機種子後，基線分別拿到 70、72、71 分，新方法拿到 73、71、75 分。運算成本方面，基線每次跑完耗時 2 GPU 小時，新方法則要 3.2 GPU 小時。所有實驗都鎖定了同一份資料切分與相同的選模程序。",
          "metrics": [
            {
              "id": "baseline",
              "label": "基線分數",
              "value": "70、72、71",
              "unit": ""
            },
            {
              "id": "candidate",
              "label": "新方法分數",
              "value": "73、71、75",
              "unit": ""
            }
          ],
          "questions": [
            {
              "id": "research-reproduction-runs-mean-delta",
              "label": "三次配對實驗的分數差平均是多少？",
              "type": "number",
              "answer": 2,
              "tolerance": 1e-06,
              "unit": "分",
              "explanation": "三次配對差分別是 +3、−1、+4，平均差為 (3 − 1 + 4) / 3 = 2 分。"
            },
            {
              "id": "research-reproduction-runs-extra-compute",
              "label": "每次訓練的計算量增加了百分之多少？",
              "type": "number",
              "answer": 60,
              "tolerance": 1e-06,
              "unit": "%",
              "explanation": "(3.2 − 2) / 2 × 100 = 60%。"
            },
            {
              "id": "research-reproduction-runs-candidate-total",
              "label": "跑這三次新方法總共燒掉多少 GPU 小時？",
              "type": "number",
              "answer": 9.6,
              "tolerance": 1e-06,
              "unit": "GPU小時",
              "explanation": "3 × 3.2 = 9.6 GPU 小時。"
            },
            {
              "id": "research-reproduction-runs-next",
              "label": "哪一條下一步最能直接縮小目前的決策不確定性？",
              "type": "choice",
              "options": [
                {
                  "value": "analyze",
                  "label": "先把退化的那個種子與切片拆出來分析，並做固定計算預算的消融實驗"
                },
                {
                  "value": "repeat",
                  "label": "先把目前方案凍結下來，多跑幾組配對重複實驗來縮小效果不確定性"
                },
                {
                  "value": "scale",
                  "label": "拿表現最好的那個種子直接放大模型尺寸，先看看最高分能衝到哪裡"
                }
              ],
              "answers": [
                "analyze",
                "repeat"
              ],
              "explanation": "先追查為什麼有個種子會退化，或是先補更多配對觀察縮小信賴區間，都是紮實的下一步（書面報告裡只要寫明現在哪個未知風險最卡決策即可）。相反地，直接放大模型會同時改變參數量與總計算量，反而把原本想問的因果攪渾。"
            }
          ],
          "writing": [
            {
              "id": "research-reproduction-runs-claim",
              "label": "可被推翻的研究主張",
              "prompt": "寫出你想驗證的研究主張、鎖定的控制條件，以及哪種反例出現會讓你推翻它。已知目前三次平均差為 2、標準誤約 1.528、示範 95% t 區間約 [−4.57, 8.57]，請決定要加跑重複實驗還是先做消融，並給出停止投資的門檻。",
              "example": "主張這個新損失函數在相同 GPU 小時預算下，能穩定改善長尾查詢品質。實驗中固定資料切分、候選文件與選模規則；一旦發現進步其實只靠拉長訓練步數就能拿到，或是長尾切片反而倒退，就立刻調整投資方向。",
              "rubric": [
                "只寫了一句「新方法表現比較好」。",
                "寫出了要跟基線比較的目標。",
                "主張、控制條件與能反駁自己的反例都定義清楚。",
                "下一個實驗設計能乾淨拆出方法本身、資料與算力各自的貢獻。"
              ]
            }
          ],
          "workedExample": "平均雖然多了 2 分，算力成本卻暴增 60%，而且其中一個種子還退步了。接下來靠固定預算對照與切片消融，才能搞清楚這 2 分到底值不值得買單。",
          "sources": [
            {
              "title": "PyTorch：Reproducibility",
              "url": "https://github.com/pytorch/pytorch/blob/main/docs/source/notes/randomness.md"
            },
            {
              "title": "PyTorch：Benchmark Utils",
              "url": "https://docs.pytorch.org/docs/main/utils/benchmark.html"
            }
          ]
        },
        {
          "id": "research-reproduction-ablation",
          "title": "兩個改動到底有沒有互補？",
          "brief": "在固定資料集與 10,000 訓練步數下：基線拿到 70 分；只加資料增強 A 是 74 分；只加新損失 B 是 72 分；同時開 A + B 則是 75 分。另外，把原始基線多訓練一倍到 20,000 步時，分數自己就爬到了 74 分。這裡每個數字都是題目設定的多次實驗平均值。",
          "metrics": [
            {
              "id": "base",
              "label": "基線",
              "value": 70,
              "unit": "分"
            },
            {
              "id": "a",
              "label": "A",
              "value": 74,
              "unit": "分"
            },
            {
              "id": "b",
              "label": "B",
              "value": 72,
              "unit": "分"
            },
            {
              "id": "both",
              "label": "A+B",
              "value": 75,
              "unit": "分"
            }
          ],
          "questions": [
            {
              "id": "research-reproduction-ablation-gain",
              "label": "A + B 同時開啟時，比基線總共高出幾分？",
              "type": "number",
              "answer": 5,
              "tolerance": 1e-06,
              "unit": "分",
              "explanation": "75 − 70 = 5 分。"
            },
            {
              "id": "research-reproduction-ablation-b-given-a",
              "label": "在已經採用 A 之後，再把 B 加進來的邊際收益是多少？",
              "type": "number",
              "answer": 1,
              "tolerance": 1e-06,
              "unit": "分",
              "explanation": "75 − 74 = 1 分。"
            },
            {
              "id": "research-reproduction-ablation-interaction",
              "label": "兩者的交互作用（AB − A − B + 基線）是多少分？",
              "type": "number",
              "answer": -1,
              "tolerance": 1e-06,
              "unit": "分",
              "explanation": "75 − 74 − 72 + 70 = −1 分（兩項改動的效益有重疊）。"
            },
            {
              "id": "research-reproduction-ablation-compare",
              "label": "接下來哪一種比較方式能最直接控制住計算量變因？",
              "type": "choice",
              "options": [
                {
                  "value": "budget",
                  "label": "鎖定完全相同的 GPU 小時預算，比較 A、A + B 與加長版基線"
                },
                {
                  "value": "steps",
                  "label": "統一跑 20,000 步，但不管各方法每一步的耗時差異"
                },
                {
                  "value": "epochs",
                  "label": "統一跑相同的 epoch 數，但允許各方法用不同倍率的資料增強"
                }
              ],
              "answers": [
                "budget"
              ],
              "explanation": "既然要驗證方法在「相同計算量」下的效率，就得鎖定 GPU 總時間；每步成本或每輪資料量不同時，固定步數或 epoch 其實還是暗渡陳倉了不同的計算量。"
            }
          ],
          "writing": [
            {
              "id": "research-reproduction-ablation-investment",
              "label": "最後要留下哪個改動？",
              "prompt": "提出你暫定的選擇與還缺的成本數據，並解釋為什麼不能把 A 和 B 單獨跑出來的進步分數直接相加。",
              "example": "單靠資料增強 A 就已經拿了 4 分，在 A 的基礎上再疊 B 只多賺到 1 分。因此先實測 B 多燒了多少 GPU 時間，以及它在各失敗切片上的真實表現，再決定值不值得扛進系統。交互作用 −1 分正說明兩者收益高度重疊，必須在同一計算預算下重新較量。",
              "rubric": [
                "天真地把兩個單獨收益直接加起來當總收益。",
                "看得出 A + B 總分比較高。",
                "懂得拿「邊際收益」和「額外計算成本」來做篩選。",
                "進一步考量交互作用、切片表現與日後維護成本，並提出下一個區分實驗。"
              ]
            }
          ],
          "workedExample": "A + B 合計 +5 分，但在 A 上面疊加 B 的純邊際貢獻只剩 +1 分，交互作用為 −1 分。更關鍵的是，單純多訓練一倍的基線已經拿到 74 分，所以接下來非鎖定 GPU 時間重跑一次不可。"
        },
        {
          "id": "research-reproduction-holdout",
          "title": "保留集已經被拿來調參了怎麼辦",
          "brief": "團隊看過保留集的錯題後反覆調了 12 次參數設定，現在最高分衝到 91，原本的基線是 90。幸好最後一週又進來了 600 個全新使用者的查詢，可以切出一份全新的時間保留集。下一輪總預算為 24 GPU 小時；本階段規定基線、新方法與消融實驗每跑一次統一限制 3 GPU 小時，且套用完全相同的選模規則。",
          "metrics": [
            {
              "id": "trials",
              "label": "依原保留集調參",
              "value": 12,
              "unit": "次"
            },
            {
              "id": "budget",
              "label": "新預算",
              "value": 24,
              "unit": "GPU小時"
            }
          ],
          "questions": [
            {
              "id": "research-reproduction-holdout-runs",
              "label": "這筆 24 GPU 小時的預算，最多能跑幾次完整實驗？",
              "type": "number",
              "answer": 8,
              "tolerance": 1e-06,
              "unit": "次",
              "explanation": "24 / 3 = 8 次；跑之前就得先規劃好幾次給基線、幾次給種子重複與消融。"
            },
            {
              "id": "research-reproduction-holdout-split",
              "label": "哪一種資料切分方式最符合目前「建立獨立評估」的需求？",
              "type": "choice",
              "options": [
                {
                  "value": "new",
                  "label": "先凍結所有參數設定，拿最後一週的新使用者資料建立全新保留集"
                },
                {
                  "value": "nested",
                  "label": "用還沒碰過的全新使用者群當作外層測試切分，調參一律關在內層完成"
                },
                {
                  "value": "reshuffle",
                  "label": "把已經看過錯題的原保留集重新洗牌，切成一份新的隨機切分"
                }
              ],
              "answers": [
                "new",
                "nested"
              ],
              "explanation": "拿新時間段的獨立資料，或是拉出完全沒碰過的新用戶群當外層切分，都能重新建立乾淨的評估標準（前提是選模過程絕不能偷看外層結果）。把已經看過的舊保留集拿來重新洗牌，完全消不掉調參過擬合的偏差。"
            },
            {
              "id": "research-reproduction-holdout-report",
              "label": "實驗報告應該怎麼交代前面那 12 次調參過程？",
              "type": "choice",
              "options": [
                {
                  "value": "include",
                  "label": "完整附上全部候選設定、選模規則，以及在全新保留集上的最終結果"
                },
                {
                  "value": "protocol",
                  "label": "先凍結整套重跑規範、坦白交代那 12 次歷史選模過程，再報出新的獨立結果"
                },
                {
                  "value": "selected",
                  "label": "只提供跑得最好的那組設定與程式碼，沒選上的失敗試驗就省略不寫"
                }
              ],
              "answers": [
                "include",
                "protocol"
              ],
              "explanation": "把全部候選紀錄或歷史選模過程連同新保留集的結果一併交出來，審閱者才看得出選擇過程有沒有灌水；只報最佳那一次，等於隱藏了試錯次數帶來的運氣成分。"
            }
          ],
          "writing": [
            {
              "id": "research-reproduction-holdout-next-study",
              "label": "規劃下一輪八次實驗",
              "prompt": "具體分配這八次實驗的預算額度，並寫明拍板門檻與觸發停止的條件。",
              "example": "分配 3 次給基線、3 次給 A 做固定種子的配對比較，剩下 2 次跑最能區分 B 貢獻的消融組；所有模型一律先凍結再打開新保留集驗收。只要 A 在長尾切片的收益沒過門檻，立刻停掉 B 的擴大實驗，回頭優先修資料召回。",
              "rubric": [
                "把全部八次預算都拿去盲目衝最高分。",
                "有做出大致的實驗次數分配。",
                "基線、主要變動與區分實驗各自的驗證目的都很明確。",
                "預算分配、選模規則、獨立評估與停止條件連成一套可重現的標準流程。"
              ]
            }
          ],
          "workedExample": "手上有 8 次實驗額度。先白紙黑字鎖定比較基準與選模程序，最後再打開全新的保留集；前面那 12 次調參的紀錄也要一併寫進報告，不能當成沒發生過。"
        }
      ]
    },
    {
      "id": "principal-roadmap",
      "title": "Principal 季度決策：人力減少，承諾增加",
      "moduleIds": [
        "framing",
        "roadmap",
        "influence",
        "principal-capstone"
      ],
      "studioScenario": "scheduler",
      "brief": "你必須在 24 個工程師週的預算內，同時兼顧系統可靠性、平台遷移工具與新市場試點。更現實的是，執行到一半人力還被抽走，你得重新調整投資組合並確保別組接得住成果。",
      "stages": [
        {
          "id": "principal-roadmap-portfolio",
          "title": "先挑出本季做得到的投資組合",
          "brief": "本季總預算為 24 個工程師週。其中事故防治已經承諾必做，固定佔去 6 週；共用遷移工具需要 8 週，預期做成後每季能替 3 個團隊各省下 3 週；新市場完整試點需要 10 週；全面重寫則需要 20 週。這一關先照題目給的估算數字算，暫不計入其他雜項維護。",
          "metrics": [
            {
              "id": "budget",
              "label": "總預算",
              "value": 24,
              "unit": "工程師週"
            },
            {
              "id": "mandatory",
              "label": "必做可靠性",
              "value": 6,
              "unit": "工程師週"
            }
          ],
          "questions": [
            {
              "id": "principal-roadmap-portfolio-remaining",
              "label": "扣掉必做的可靠性工作後，還剩下多少工程師週？",
              "type": "number",
              "answer": 18,
              "tolerance": 1e-06,
              "unit": "工程師週",
              "explanation": "24 − 6 = 18 工程師週。"
            },
            {
              "id": "principal-roadmap-portfolio-tools-and-market",
              "label": "把共用工具加上新市場試點，一共需要多少工程師週？",
              "type": "number",
              "answer": 18,
              "tolerance": 1e-06,
              "unit": "工程師週",
              "explanation": "8 + 10 = 18 工程師週，加上必做的 6 週剛好用滿 24 週。"
            },
            {
              "id": "principal-roadmap-portfolio-quarter-saved",
              "label": "如果共用工具照預期上線，每季合計能替各組毛省下多少週？",
              "type": "number",
              "answer": 9,
              "tolerance": 1e-06,
              "unit": "工程師週",
              "explanation": "3 個團隊 × 3 週 = 9 工程師週。"
            },
            {
              "id": "principal-roadmap-portfolio-portfolio",
              "label": "在必須保住可靠性工作的前提下，哪個投資組合不超過 24 週預算？",
              "type": "choice",
              "options": [
                {
                  "value": "balanced",
                  "label": "可靠性 6 ＋ 共用工具 8 ＋ 新市場試點 10"
                },
                {
                  "value": "tools",
                  "label": "可靠性 6 ＋ 共用工具 8 ＋ 維運預留緩衝 10"
                },
                {
                  "value": "rewrite",
                  "label": "可靠性 6 ＋ 全面重寫 20"
                }
              ],
              "answers": [
                "balanced",
                "tools"
              ],
              "explanation": "前兩個組合都剛好落在 24 週以內；最後選哪一個端看新市場機會跟線上維運風險哪邊比較急，書面決策裡也得交代預留那 10 週的用途與對應代價。"
            }
          ],
          "writing": [
            {
              "id": "principal-roadmap-portfolio-strategy",
              "label": "本季投資主軸",
              "prompt": "說明這三項工作如何各自對應到使用者結果、當中哪個假設風險最大，以及什麼時候該主動停掉平台工具的擴張。",
              "example": "可靠性投資用來保住核心交易不斷線，共用工具幫各業務組少做重複接入，新市場試點則驗證外部營收需求。整份計畫最大未知在於「其他團隊到底能不能自己接入」；只要四週後第二個團隊接入依然沒有變快，就立刻停擴平台功能，只留下已經完成的契約測試與回填工具。",
              "rubric": [
                "只單純把工時塞進排程表。",
                "寫出了每項工作想達成的目標。",
                "使用者結果、團隊依賴與最大未知風險都很清楚。",
                "規劃出能分階段產出可用成果的節奏，且停止條件真的能反轉後續投資。"
              ]
            }
          ],
          "workedExample": "「可靠性 6 ＋ 工具 8 ＋ 市場 10」剛好排滿 24 週。工具雖然帳面上預計每季毛省 9 週，但實際採用率與維護費還得靠試點真槍實彈去驗。",
          "sources": [
            {
              "title": "GitLab：Principal Engineer 能力框架",
              "url": "https://handbook.gitlab.com/handbook/engineering/careers/matrix/principal/"
            },
            {
              "title": "FinOps Foundation：Unit Economics",
              "url": "https://www.finops.org/framework/capabilities/unit-economics/"
            }
          ]
        },
        {
          "id": "principal-roadmap-constraint-change",
          "title": "人力突然少了四分之一，需求卻沒跟著少",
          "brief": "因為兩位資深同事被緊急抽調去支援線上事故，本季可用預算瞬間砍到只剩 18 工程師週。可靠性 6 週依然不能動；共用工具如果要做到完整版還是要 8 週；新市場則可以縮成 4 週的需求與最小接入試點，或者維持原本的 10 週完整版；全面重寫依舊要 20 週。",
          "metrics": [
            {
              "id": "new-budget",
              "label": "新預算",
              "value": 18,
              "unit": "工程師週"
            },
            {
              "id": "mandatory",
              "label": "必做",
              "value": 6,
              "unit": "工程師週"
            }
          ],
          "questions": [
            {
              "id": "principal-roadmap-constraint-change-remaining",
              "label": "扣掉必做項目後，現在手頭上只剩多少工程師週？",
              "type": "number",
              "answer": 12,
              "tolerance": 1e-06,
              "unit": "工程師週",
              "explanation": "18 − 6 = 12 工程師週。"
            },
            {
              "id": "principal-roadmap-constraint-change-new-plan",
              "label": "如果同時排入「可靠性 ＋ 完整工具 ＋ 縮小版市場試點」，總共佔去幾週？",
              "type": "number",
              "answer": 18,
              "tolerance": 1e-06,
              "unit": "工程師週",
              "explanation": "6 + 8 + 4 = 18 工程師週。"
            },
            {
              "id": "principal-roadmap-constraint-change-scope",
              "label": "在守住必做承諾且不超出 18 週預算的前提下，哪條調整路徑可行？",
              "type": "choice",
              "options": [
                {
                  "value": "smaller",
                  "label": "可靠性 6 ＋ 完整工具 8 ＋ 最小市場試點 4"
                },
                {
                  "value": "market",
                  "label": "可靠性 6 ＋ 完整市場 10 ＋ 預留緩衝 2"
                },
                {
                  "value": "rewrite",
                  "label": "可靠性 6 ＋ 完整重寫 20"
                }
              ],
              "answers": [
                "smaller",
                "market"
              ],
              "explanation": "「6 + 8 + 4」跟「6 + 10 + 2」都符合 18 週上限：前者同時保留了共用工具與市場驗證學習，後者則果斷停掉工具來全力拚市場上線。怎麼挑要看市場死線、既有工具採用證據與兩邊的機會成本。"
            },
            {
              "id": "principal-roadmap-constraint-change-communicate",
              "label": "預算大改之後，該怎麼跟所有接收團隊更新同步？",
              "type": "choice",
              "options": [
                {
                  "value": "explicit",
                  "label": "攤開調整後的新範圍、驗收標準、依賴關係與責任分工，請接收團隊重新確認承諾"
                },
                {
                  "value": "phase",
                  "label": "保住季度大目標不變，但正式拆成兩階段交付並重新談妥日期"
                },
                {
                  "value": "buffer",
                  "label": "對外維持原本的全部範圍與上線日期，心裡默默把剩下 2 週當成萬能風險緩衝"
                }
              ],
              "answers": [
                "explicit",
                "phase"
              ],
              "explanation": "直接砍範圍或正式拆成兩階段都負責任，重點是讓接收端明確知道幾號拿得到什麼、由誰驗收；硬扛著原承諾不改，2 週的緩衝根本補不了 6 週的實質人力缺口。"
            }
          ],
          "writing": [
            {
              "id": "principal-roadmap-constraint-change-replan",
              "label": "更新版路線圖與一條保留異議",
              "prompt": "決定要保住工具，還是停掉工具全力支應市場交付；寫清楚被放棄項目的機會成本、一條合理的反對異議，以及出現什麼新證據會讓你改選另一條路。",
              "example": "如果新市場有壓死的客戶簽約窗口，我會選「6 + 10 + 2」，本季停做平台工具並把寫好的契約測試先行移交，四週後檢查客戶實際採用狀況。反過來說，要是市場需求還很模糊、工具這邊已有兩組團隊確定要接，就選「6 + 8 + 4」，先拿最小流程驗證市場需求。",
              "rubric": [
                "無視人力減少，照舊沿用原本的路線圖。",
                "單純把幾項工作的時程硬往後延或縮短。",
                "重新談妥的新範圍、驗收標準與接收團隊的承諾對得起來。",
                "能把異議轉譯成可實測的條件，一旦條件成立就主動停止或轉移資源投入。"
              ]
            }
          ],
          "workedExample": "「6 + 8 + 4」與「6 + 10 + 2」都塞得進 18 週裡。究竟該選哪邊，端看市場窗口緊迫度與工具的初期採用證據；就算決定停掉工具，也一定要把已經完成的契約交付出去，並讓依賴團隊提早知道順延影響。"
        },
        {
          "id": "principal-roadmap-evidence",
          "title": "下一季究竟要加碼、縮小還是直接喊停？",
          "brief": "回頭結算第一季成效：共用工具投入了 8 週開發，實際上只有 2 個團隊採用，各省下 3 週。下一季預估會有 3 個團隊採用（各省 3 週），但平台組每季得固定投入 2 週維護。好消息是第二個團隊已經能完全不靠原作者就完成接入與故障恢復；不過第三個團隊的特殊需求目前還沒驗證過。",
          "metrics": [
            {
              "id": "investment",
              "label": "第一季投入",
              "value": 8,
              "unit": "工程師週"
            },
            {
              "id": "actual",
              "label": "第一季毛收益",
              "value": 6,
              "unit": "工程師週"
            },
            {
              "id": "next-maintenance",
              "label": "下一季維護",
              "value": 2,
              "unit": "工程師週"
            }
          ],
          "questions": [
            {
              "id": "principal-roadmap-evidence-first-net",
              "label": "第一季結算下來，這套工具淨省了多少工程師週？",
              "type": "number",
              "answer": -2,
              "tolerance": 1e-06,
              "unit": "工程師週",
              "explanation": "2 × 3 − 8 = −2 工程師週（第一季還處於淨投入期）。"
            },
            {
              "id": "principal-roadmap-evidence-next-net",
              "label": "如果下一季 3 組採用的預測成真，該季預計可淨省多少工程師週？",
              "type": "number",
              "answer": 7,
              "tolerance": 1e-06,
              "unit": "工程師週",
              "explanation": "3 × 3 − 2 = 7 工程師週。"
            },
            {
              "id": "principal-roadmap-evidence-cumulative",
              "label": "把兩季加總起來，累計淨省下多少工程師週？",
              "type": "number",
              "answer": 5,
              "tolerance": 1e-06,
              "unit": "工程師週",
              "explanation": "−2 + 7 = 5 工程師週。"
            },
            {
              "id": "principal-roadmap-evidence-evidence",
              "label": "下列哪一個已經發生的觀察結果，最能證實跨團隊技術能力已經成功轉移？",
              "type": "choice",
              "options": [
                {
                  "value": "independent",
                  "label": "第二個團隊能靠自己獨立完成接入與故障恢復演練"
                },
                {
                  "value": "expected",
                  "label": "第三個團隊已經簽下試點意向書並排進了下季工程師人力"
                },
                {
                  "value": "slides",
                  "label": "原作者自己把單次接入耗時從 40 小時壓縮到 12 小時"
                }
              ],
              "answers": [
                "independent"
              ],
              "explanation": "試點意向只是未來的預期訊號，作者自己把流程跑快也還停留在個人交付；只有第二個團隊不靠原作者就能獨立接入與恢復，才真正證明能力轉移到了組織裡。"
            }
          ],
          "writing": [
            {
              "id": "principal-roadmap-evidence-principal-review",
              "label": "五分鐘季度成果答辯",
              "prompt": "依照「問題 → 決策 → 實驗 → 實測結果 → 團隊承接 → 下一步」的結構寫一段答辯摘要，並明確區分「已經觀察到的事實」與「下一季的預測」。",
              "example": "已觀察的事實：第一季淨投入 2 週，換來兩組團隊實際接入能力與可用工具，而且第二組已能獨立完成故障恢復。下一季預測：若 3 組全數運作預計可淨省 7 週，但正式承諾前會先拿小試點驗證第三組的特殊需求。決策上保留共同契約與工具，砍掉沒人用的平台擴充功能，並把維護工時死守在每季 2 週以內。",
              "rubric": [
                "只像記帳一樣列了一堆做了什麼產出。",
                "列出了幾個成果數字。",
                "決策與可重現的證據連在一起，而且嚴格區分出已觀察事實與未來預測。",
                "能講透組織承接狀況、機會成本，以及一旦下季假設失效後的應變退路。"
              ]
            }
          ],
          "workedExample": "第一季帳面 −2 週，下一季預測 +7 週，兩季累計 +5 週。真正站得住腳的成果是「第二組已經能獨立維運」；至於第三組的預期收益，先用一個小試點測過特殊需求再算數。"
        }
      ]
    }
  ],
  "projects": [
    {
      "id": "ledger_migration",
      "title": "HTTP 帳務服務與遷移",
      "minutes": 180,
      "summary": "實作真實 HTTP 請求、SQLite 交易、提交後 ACK 遺失、程序重啟、並行重送與亂序投影。",
      "path": "practice/principal/ledger_migration",
      "command": "python test_project.py",
      "deliverables": [
        "通過重送與重啟測試的帳務服務",
        "遷移 RFC 與流量切換／故障恢復步驟",
        "一次真實故障情境與修正說明"
      ],
      "steps": [
        "解壓縮後進入 ledger_migration 資料夾，先執行 starter 測試重現失敗情境。",
        "修正同一操作的重複送出、不同內容衝突，以及帶有版本號的投影更新。",
        "用真實 HTTP 請求驗證「交易提交後 ACK 遺失」，重啟服務後再核對帳戶餘額。",
        "完成 rfc.md，讓另一位工程師能照著演練切換流量與故障恢復。"
      ],
      "modules": [
        "migration",
        "rfc",
        "reliability"
      ],
      "fileNames": [
        "README.md",
        "server.py",
        "starter.py",
        "reference.py",
        "test_project.py",
        "rfc.md"
      ],
      "files": [
        {
          "name": "README.md",
          "content": "# 帳務遷移與重送實驗\n\n這個專題會在本機啟動真正的 HTTP 服務，把轉帳紀錄、操作結果與 outbox 事件一起寫進 SQLite。測試會在交易提交後刻意讓回覆封包消失，接著重啟服務並重送同一筆請求，藉此檢驗系統的冪等性與一致性。\n\n## 開始\n\n執行環境需要 Python 3.10 以上版本，只使用標準函式庫即可。請在本資料夾執行：\n\n```powershell\npython test_project.py\n```\n\n`starter.py` 刻意保留了兩個錯誤：同一筆操作重送會再次扣款或入帳，且亂序到達的事件會覆蓋掉較新的帳戶狀態。修正這兩個問題後再重跑測試。測試會綁定 `127.0.0.1` 與自動分配的連接埠，資料庫則放在暫存資料夾內。\n\n如果想直接驗證參考解法，可以執行：\n\n```powershell\npython test_project.py --reference\npython server.py --implementation reference --db ledger.sqlite --port 0\n```\n\n第二道指令啟動後會印出服務 URL。你可以透過 `POST /transfer` 傳入 `operation_id`、`source`、`target`、`amount`（例如 `amount=75`、`source=a`、`target=b`），並用 `GET /state` 查看帳戶餘額、outbox 內容與操作次數。請求中加上 `drop_ack=true` 會在交易提交後直接關閉連線，用來重現「客戶端不知道剛才那筆請求到底成功了沒有」的情境。\n\n## 你要完成的行為\n\n1. 同一個 `operation_id` 且內容相同的重送請求，必須回傳第一次的處理結果，帳戶金額只變動一次。\n2. 同一個 `operation_id` 但改動了金額或帳戶時，回傳 HTTP `409`，並維持原有資料不變。\n3. 轉帳異動、操作結果與 outbox 事件必須在同一個交易內提交；即使餘額不足或服務行程重啟，全體帳戶的總金額依然守恆。\n4. 投影層只接受較新的帳戶版本；帶有版本號的刪除標記也必須保留，避免晚到的舊事件讓已刪除的資料復活。\n5. 無論遇到提交後回覆遺失、多個請求並行重送，還是行程重啟，系統都必須通過相同的業務判準。\n\n## 深入練習\n\n試著把 outbox 事件轉發給另一個 HTTP 服務，讓接收端依據 `operation_id` 去重，並在事件送出成功、但來源端尚未更新游標時直接中斷行程。接著把帳戶資料搬移到新的投影，運用 `rfc.md` 規劃出影子讀取、切流階段與回復門檻。最後保留一段實際失敗的輸出與修正後的結果，說明為什麼交易邊界要劃在該處。\n\n## 判準\n\n- 可執行：另一位工程師照著上述指令，就能重現失敗案例並完成修正。\n- 系統推理：能清楚區分交易提交、回覆傳送、事件投遞與投影套用這幾個不同的時間點。\n- 遷移規劃：能對照業務欄位與版本號，寫出可實際操作的停止與恢復步驟。\n- 跨團隊交接：接手的人即使在作者不在場時，也能獨立完成服務重啟與資料回補。\n\n延伸閱讀：AWS [Transactional outbox](https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/transactional-outbox.html)、[Strangler fig](https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/strangler-fig.html)。\n"
        },
        {
          "name": "server.py",
          "content": "\"\"\"Local HTTP + SQLite lab. Bind only to loopback; port 0 allocates a free port.\"\"\"\nimport argparse\nimport importlib\nimport json\nimport socket\nimport sqlite3\nfrom http.server import BaseHTTPRequestHandler, ThreadingHTTPServer\nfrom pathlib import Path\n\ndef initialize(path):\n    with sqlite3.connect(path) as db:\n        db.executescript(\"\"\"\n        CREATE TABLE IF NOT EXISTS accounts(id TEXT PRIMARY KEY,balance INTEGER NOT NULL,version INTEGER NOT NULL DEFAULT 0);\n        CREATE TABLE IF NOT EXISTS operations(operation_id TEXT PRIMARY KEY,source TEXT,target TEXT,amount INTEGER,result TEXT);\n        CREATE TABLE IF NOT EXISTS outbox(seq INTEGER PRIMARY KEY AUTOINCREMENT,operation_id TEXT,payload TEXT);\n        \"\"\")\n        db.executemany(\"INSERT OR IGNORE INTO accounts(id,balance) VALUES(?,?)\",[(\"a\",1000),(\"b\",1000)])\n\ndef main():\n    parser=argparse.ArgumentParser()\n    parser.add_argument(\"--db\",default=\"ledger.sqlite\")\n    parser.add_argument(\"--port\",type=int,default=0)\n    parser.add_argument(\"--implementation\",choices=[\"starter\",\"reference\"],default=\"starter\")\n    parser.add_argument(\"--ready-file\")\n    args=parser.parse_args()\n    implementation=importlib.import_module(args.implementation)\n    initialize(args.db)\n    class Handler(BaseHTTPRequestHandler):\n        def log_message(self,*args):\n            pass\n        def respond(self,status,payload):\n            body=json.dumps(payload,ensure_ascii=False).encode(\"utf-8\")\n            self.send_response(status)\n            self.send_header(\"Content-Type\",\"application/json\")\n            self.send_header(\"Content-Length\",str(len(body)))\n            self.end_headers()\n            self.wfile.write(body)\n        def do_GET(self):\n            if self.path!=\"/state\":\n                return self.respond(404,{\"error\":\"not found\"})\n            with sqlite3.connect(args.db,timeout=5) as db:\n                accounts={row[0]:{\"balance\":row[1],\"version\":row[2]} for row in db.execute(\"SELECT id,balance,version FROM accounts\")}\n                operations=db.execute(\"SELECT COUNT(*) FROM operations\").fetchone()[0]\n                outbox=[{\"seq\":row[0],\"operation_id\":row[1],\"payload\":json.loads(row[2])} for row in db.execute(\"SELECT seq,operation_id,payload FROM outbox ORDER BY seq\")]\n            self.respond(200,{\"accounts\":accounts,\"operations\":operations,\"outbox\":outbox})\n        def do_POST(self):\n            if self.path!=\"/transfer\":\n                return self.respond(404,{\"error\":\"not found\"})\n            try:\n                length=int(self.headers.get(\"Content-Length\",\"0\"))\n                payload=json.loads(self.rfile.read(length))\n                with sqlite3.connect(args.db,timeout=5,isolation_level=None) as db:\n                    result=implementation.transfer(db,payload)\n                if payload.get(\"drop_ack\"):\n                    self.close_connection=True\n                    self.connection.shutdown(socket.SHUT_RDWR)\n                    self.connection.close()\n                    return\n                self.respond(200,result)\n            except implementation.Conflict as error:\n                self.respond(409,{\"error\":str(error)})\n            except (ValueError,KeyError,TypeError) as error:\n                self.respond(400,{\"error\":str(error)})\n    server=ThreadingHTTPServer((\"127.0.0.1\",args.port),Handler)\n    server.daemon_threads=True\n    address=\"http://127.0.0.1:\"+str(server.server_port)\n    if args.ready_file:\n        Path(args.ready_file).write_text(address,encoding=\"utf-8\")\n    print(json.dumps({\"url\":address}),flush=True)\n    try:\n        server.serve_forever()\n    except KeyboardInterrupt:\n        pass\n    finally:\n        server.server_close()\n\nif __name__==\"__main__\":\n    main()\n"
        },
        {
          "name": "starter.py",
          "content": "\"\"\"Repair the retry and replay bugs, then run python test_project.py.\"\"\"\nimport json\n\nclass Conflict(ValueError):\n    pass\n\ndef transfer(db,payload):\n    operation_id=payload[\"operation_id\"]\n    source,target,amount=payload[\"source\"],payload[\"target\"],payload[\"amount\"]\n    if not isinstance(amount,int) or isinstance(amount,bool) or amount<=0 or source==target:\n        raise ValueError(\"invalid transfer\")\n    db.execute(\"BEGIN IMMEDIATE\")\n    try:\n        balance=db.execute(\"SELECT balance FROM accounts WHERE id=?\",(source,)).fetchone()\n        target_row=db.execute(\"SELECT balance FROM accounts WHERE id=?\",(target,)).fetchone()\n        if balance is None or target_row is None or balance[0]<amount:\n            raise ValueError(\"unknown account or insufficient funds\")\n        # BUG: a retried operation reaches these updates again.\n        db.execute(\"UPDATE accounts SET balance=balance-?,version=version+1 WHERE id=?\",(amount,source))\n        db.execute(\"UPDATE accounts SET balance=balance+?,version=version+1 WHERE id=?\",(amount,target))\n        result={\"operation_id\":operation_id,\"source\":source,\"target\":target,\"amount\":amount}\n        db.execute(\"INSERT OR REPLACE INTO operations VALUES(?,?,?,?,?)\",(operation_id,source,target,amount,json.dumps(result)))\n        db.execute(\"INSERT INTO outbox(operation_id,payload) VALUES(?,?)\",(operation_id,json.dumps(result)))\n        db.commit()\n        return result\n    except BaseException:\n        db.rollback()\n        raise\n\ndef project(state,event):\n    # BUG: arrival order may differ from source version order.\n    state[event[\"account_id\"]]=dict(event)\n    return state\n"
        },
        {
          "name": "reference.py",
          "content": "\"\"\"Reference implementation of atomic transfer and monotonic projection.\"\"\"\nimport json\n\nclass Conflict(ValueError):\n    pass\n\ndef transfer(db,payload):\n    operation_id=payload[\"operation_id\"]\n    source,target,amount=payload[\"source\"],payload[\"target\"],payload[\"amount\"]\n    if not isinstance(operation_id,str) or not operation_id:\n        raise ValueError(\"operation_id required\")\n    if not isinstance(amount,int) or isinstance(amount,bool) or amount<=0 or source==target:\n        raise ValueError(\"invalid transfer\")\n    db.execute(\"BEGIN IMMEDIATE\")\n    try:\n        prior=db.execute(\"SELECT source,target,amount,result FROM operations WHERE operation_id=?\",(operation_id,)).fetchone()\n        if prior:\n            if (source,target,amount)!=prior[:3]:\n                raise Conflict(\"operation_id already used with different content\")\n            db.commit()\n            return json.loads(prior[3])\n        balance=db.execute(\"SELECT balance FROM accounts WHERE id=?\",(source,)).fetchone()\n        target_row=db.execute(\"SELECT balance FROM accounts WHERE id=?\",(target,)).fetchone()\n        if balance is None or target_row is None or balance[0]<amount:\n            raise ValueError(\"unknown account or insufficient funds\")\n        db.execute(\"UPDATE accounts SET balance=balance-?,version=version+1 WHERE id=?\",(amount,source))\n        db.execute(\"UPDATE accounts SET balance=balance+?,version=version+1 WHERE id=?\",(amount,target))\n        result={\"operation_id\":operation_id,\"source\":source,\"target\":target,\"amount\":amount}\n        db.execute(\"INSERT INTO operations VALUES(?,?,?,?,?)\",(operation_id,source,target,amount,json.dumps(result)))\n        snapshots=[{\"account_id\":row[0],\"balance\":row[1],\"version\":row[2],\"deleted\":False} for row in db.execute(\"SELECT id,balance,version FROM accounts WHERE id IN (?,?) ORDER BY id\",(source,target))]\n        db.execute(\"INSERT INTO outbox(operation_id,payload) VALUES(?,?)\",(operation_id,json.dumps({\"operation_id\":operation_id,\"accounts\":snapshots})))\n        db.commit()\n        return result\n    except BaseException:\n        db.rollback()\n        raise\n\ndef project(state,event):\n    account_id=event[\"account_id\"]\n    prior=state.get(account_id)\n    if prior is None or event[\"version\"]>prior[\"version\"]:\n        state[account_id]=dict(event)\n    return state\n"
        },
        {
          "name": "test_project.py",
          "content": "\"\"\"Behavior tests use real requests and process restarts, with isolated temp files.\"\"\"\nimport concurrent.futures\nimport http.client\nimport importlib\nimport itertools\nimport json\nimport subprocess\nimport sys\nimport tempfile\nimport time\nimport unittest\nimport urllib.error\nimport urllib.request\nfrom pathlib import Path\n\nIMPLEMENTATION=\"reference\" if \"--reference\" in sys.argv else \"starter\"\nif \"--reference\" in sys.argv:\n    sys.argv.remove(\"--reference\")\nROOT=Path(__file__).resolve().parent\n\nclass LedgerTests(unittest.TestCase):\n    def setUp(self):\n        self.directory=tempfile.TemporaryDirectory()\n        self.folder=Path(self.directory.name)\n        self.process=None\n        self.start()\n    def tearDown(self):\n        self.stop()\n        self.directory.cleanup()\n    def start(self):\n        ready=self.folder/\"ready.txt\"\n        if ready.exists():\n            ready.unlink()\n        self.process=subprocess.Popen([sys.executable,str(ROOT/\"server.py\"),\"--implementation\",IMPLEMENTATION,\"--db\",str(self.folder/\"ledger.sqlite\"),\"--port\",\"0\",\"--ready-file\",str(ready)],stdout=subprocess.DEVNULL,stderr=subprocess.PIPE)\n        deadline=time.monotonic()+5\n        while time.monotonic()<deadline:\n            if ready.exists():\n                self.url=ready.read_text(encoding=\"utf-8\")\n                return\n            if self.process.poll() is not None:\n                raise RuntimeError(self.process.stderr.read().decode())\n            time.sleep(.025)\n        raise TimeoutError(\"local service did not start\")\n    def stop(self):\n        if self.process and self.process.poll() is None:\n            self.process.terminate()\n            try:\n                self.process.wait(timeout=5)\n            except subprocess.TimeoutExpired:\n                self.process.kill()\n                self.process.wait(timeout=5)\n        if self.process and self.process.stderr:\n            self.process.stderr.close()\n    def request(self,payload=None):\n        data=None if payload is None else json.dumps(payload).encode()\n        request=urllib.request.Request(self.url+(\"/state\" if payload is None else \"/transfer\"),data=data,headers={\"Content-Type\":\"application/json\"})\n        with urllib.request.urlopen(request,timeout=3) as response:\n            return json.load(response)\n    def transfer(self,operation_id=\"one\",amount=75,**extra):\n        return self.request({\"operation_id\":operation_id,\"source\":\"a\",\"target\":\"b\",\"amount\":amount,**extra})\n    def assert_state(self,amount,count=1):\n        state=self.request()\n        self.assertEqual(state[\"accounts\"][\"a\"][\"balance\"],1000-amount)\n        self.assertEqual(state[\"accounts\"][\"b\"][\"balance\"],1000+amount)\n        self.assertEqual(sum(a[\"balance\"] for a in state[\"accounts\"].values()),2000)\n        self.assertEqual(state[\"operations\"],count)\n        self.assertEqual(len(state[\"outbox\"]),count)\n        return state\n    def test_transfer_and_outbox(self):\n        self.transfer()\n        self.assert_state(75)\n    def test_retry_same_operation(self):\n        first=self.transfer()\n        self.assertEqual(self.transfer(),first)\n        self.assert_state(75)\n    def test_ack_loss_then_restart_and_retry(self):\n        with self.assertRaises((http.client.RemoteDisconnected,urllib.error.URLError,ConnectionError)):\n            self.transfer(drop_ack=True)\n        self.stop()\n        self.start()\n        self.assert_state(75)\n        self.transfer()\n        self.assert_state(75)\n    def test_conflicting_retry_is_rejected(self):\n        self.transfer(amount=75)\n        with self.assertRaises(urllib.error.HTTPError) as caught:\n            self.transfer(amount=76)\n        self.assertEqual(caught.exception.code,409)\n        self.assert_state(75)\n    def test_insufficient_funds_is_atomic(self):\n        with self.assertRaises(urllib.error.HTTPError) as caught:\n            self.transfer(amount=1001)\n        self.assertEqual(caught.exception.code,400)\n        self.assert_state(0,0)\n    def test_parallel_duplicate_requests(self):\n        with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:\n            results=list(pool.map(lambda _:self.transfer(amount=10),range(18)))\n        self.assertTrue(all(item==results[0] for item in results))\n        self.assert_state(10)\n    def test_restart_retains_multiple_operations(self):\n        self.transfer(\"first\",10)\n        self.transfer(\"second\",20)\n        self.stop()\n        self.start()\n        self.assert_state(30,2)\n    def test_projection_all_arrival_orders_and_deletion(self):\n        project=importlib.import_module(IMPLEMENTATION).project\n        events=[\n            {\"account_id\":\"a\",\"version\":1,\"balance\":100,\"deleted\":False},\n            {\"account_id\":\"a\",\"version\":2,\"balance\":80,\"deleted\":False},\n            {\"account_id\":\"a\",\"version\":3,\"balance\":None,\"deleted\":True},\n            {\"account_id\":\"a\",\"version\":2,\"balance\":80,\"deleted\":False}\n        ]\n        for order in itertools.permutations(events):\n            state={}\n            for event in order:\n                project(state,event)\n            self.assertEqual(state[\"a\"],events[2])\n\nif __name__==\"__main__\":\n    unittest.main(verbosity=2)\n"
        },
        {
          "name": "rfc.md",
          "content": "# 帳務遷移 RFC\n\n## 決策\n\n這次切換的是哪一個讀取或寫入邊界？最後拍板的決策者與值班負責人分別是誰？\n\n## 業務不變量\n\n列出金額守恆、`operation_id` 冪等、實體版本單調遞增與刪除語義的條件，並對應到 `test_project.py` 的實際測試情境。\n\n## 階段\n\n| 階段 | 寫入權威 | 驗收 | 停止與恢復 |\n|---|---|---|---|\n| 回填＋增量 | | | |\n| 影子查詢 | | | |\n| 5% 切流 | | | |\n| 新版寫入 | | | |\n| 舊版退役 | | | |\n\n## 不相容的新操作\n\n當舊系統無法表達分期退款這類新操作時，要如何保留已經接受的交易？在什麼情況下該改採前向修復（forward fix）？\n\n## 實驗結果\n\n貼上交易提交後 ACK 遺失、服務行程重啟、並行重送，以及亂序投影的實測輸出，並說明你修正後的交易邊界位置。\n\n## 接收團隊演練\n\n讓另一位工程師只看這份文件執行重啟與資料回補，把演練過程中實際卡住的步驟修順。\n"
        }
      ],
      "download": {
        "filename": "ledger_migration.zip",
        "mime": "application/zip",
        "base64": "UEsDBBQAAAAIAAAAIVDFg7vIfQcAAIMMAAAaAAAAbGVkZ2VyX21pZ3JhdGlvbi9SRUFETUUubWStVstuG8kV3fMrGvAmWZCy54FBAniRRZAsBogTO8hiEJg01ZaZUCJDtmYyWXWT4vslWyIlUm1TD5KiSJGiTEls86WPcVd118q/MKe6SI3HCGYQIDAMUN3Vde8959xz7z2JGEOSqzJtZJ1O7HSKpQpM1chFi53tuVxMrRI1RwZpdpSnepzobaqf07M6KddJrmzpddo7sWpb0h+fPHkkUb2Amz5M8zSbtWcZXGxdqSy/9V7V6E7BnOnW9TZ9oyOIFNpUnoX+LZnjnDm5MQ3Vvh6Riy5T30qP//x1QJHfqzFqnNtnLRHUHDfo/g4tbeMHmedJekK3SnZ/hxy8sVtJMtBIPkFv0qRxyaMXm/bLPdSBJEVKptFalLWdRzCrl7S7OXoZw2F7L0N7Ddo5RrnWcGJdX6IckuxYvQxVT5EqTy51hd9IyeW6d09ilRw5zblcpD6yj/LWqwE5jjNdtVua9Oh75UVoQ/rc8+C+ZE6appG1MmkAhjik1DFnt9Zum7ardFwhqRmZlsi4SwpDUrrA3chIoGsPU7RSJY25CPBhWnO5vF5vOPSdHIm+kINBV1iEUeSo8jQcCf1D9iue8Pf8EE5GFV9EkSN44JUETubta6tcNcdJkjgDmSx/YXcauPYODEGOQIjjnSzQ8yOaOaHnc5qukEQTTKIE09g1xzEyLpH0gGm7wEnQh09Agr2To8WMPY3TyoBDaAxp+sbKqTSRQ3XmbR9K4WpyciDlEgTFmUwWENcevRRsf0y7daORfk3yPvjsK899/HvglUCHnepAeCSdZIkCwjD1BHST+iGnUgAHTDMpujvnaNa6pLf/I6AJQSJpxSBDGh9aB1f4GszbvQwpxW01bp+e0GHZ4esCDP6PFEhud0R+LkfkDb+8PBKVI986dOBlYD0clNflDcWnBPDq7ixerT6TgvLqGk5G/xVEA+BROBRRpPuCVuv83BznmbZD8ylz0hDtB/w4XYUBSY2F0KW//uVrjvbsUOTP1BLTipL30Z8eP5FWlIhvI4qQEEZsCFolbygsR5xcngZWvWhTbzS0GfHLzk/oaE1WnJ++9dDmhuL9ME2b8xzQkxZPHn715UdfPfR99N3DZziecVTTguol7x9+jwwgTkX2SrTetPSckAhr7LOjAj5cWAJIIv13YFqokiuxbIj+QMeaRo9kD9FYknc1Ego/9fn/+VCJbPI7/5tRLAje01klA6lYoxoyQjrmPAnZWaX5ezVP+sdcqd0L0yhY9SYwJpkDmimw2MmdUUDxZFym6W2SraOR6NtXVM+8V7kCaTwBA1iaA5CHEZB+HmfxkhtEbOxyPfBIotug/U9Ql9BWombrwMAhLmqnE+8sitwm2GEaVgfWuA4MFaDwy6tlazspPJUfE3CmXgJOuI3dz0Ii4jDP7rOfS2GWpLvv+PFxUlzA+965j1adFJzgwuW9X9z/jXdB7E2P5jVShM1mRJcBQwTm8T73SIsZUB7g5l+aAYsi9fZdkoJKQCPY/DA9gFfCQ4VgeKAbJFgRwudAt3PC83m+iTbr7i48qLZlGTNRljl/bW3dkH6aakme5BceiWbLZHZJLhvAjFtJae9TD1tY+AExYHUZ8addrfMD6Q6rNuDodnvffFcXNQi7RRJMuyWJAq3WoB5OVzorSuVza/RWfMufC3uan9GrCc/pS49kbR3Z3QrTUvjyx6HnzDqmjTHlgCZp1ADSsitaAEDIhgeObdH9i08gEcONxWciS6bW4Ax3kqPNHlAk6QZm01LLdHQJk7BGV9btK5cLpoypisn+U97AsVWdWtctUmotxPXTXQDVAla663TY/DXdqX2qPlKcIEuhKKeF+b18WMPVnI5DtVAoepaOt3ELGdSo3qFo7cqAGgYfqNWY6HTYA62MROV8ljibAHIWTAqk6fY5Nh2OrEOy4N+hK+cYVeS537OOtOxWiWTjSILLo7dt91VSqnDgYU3XGqsVaf8aMuatMT9jFZV2OH1UV8HVYuSi+frXfJWqHYA0Wt7jdE8N3MkXC2ckcpOCQJdNbHc6dL8IzzAnKhtPRQ+wWNYq57mvZLnH2Wdv0fpLlgRnLpdbguXfzSvBhjkrkFETWBCjayVOgQWc074diCHC+2RwacdnwgpFhvSIezxnwvEwkSSP5ZaEgmixDddBCHxIjQRt1khBxTz+2Hk5SmIziw1BJOdPbArZMtPecG8XTdfcA+J8KXg35w1vFBZirMZYZYdN3oi4i9XUoUPEJYMCyhGapedbKBN33jUmr+uiy4kDIA74C+dBw2o67R3zBLRj3nE9DP+6iGKP2kTfZ7UsL6TYRCAu20zOWXPGwnq4Ome6rSZ4qrCqwythj+h9ZGUV2haWOAc3IX/RfHxrET0OTE50sYJg650arHIJWSHU7/72WPrmCR/PPj/vC19w0WV//9ULRQlHf7uyshryRz2+7/B/3fef0IbHH1pfCUfkqD8SCCuBb2X32mZg1YdlYiXo42vJij8Y2lx1r8rRwNqGO+xTsBRuRMUOsAziFkE8L5T14K/B0jeP+eu1oByRngfW/u+xo8vb3bh9GTTm+gFQSwMEFAAAAAgAAAAhUIy7l+6WBQAAgw4AABoAAABsZWRnZXJfbWlncmF0aW9uL3NlcnZlci5wea1X3W/bNhB/z1/B8YlqFUVpO2xzIRROqrRGXTuzla5FEAi0RNtaaVElqSZekP99R1Lyd7I8TH4wRd73/e54whj3RUY5+pgkl+glGv/ZLzRDnE4CdFaUORIlXyItEBeimtDs+1tUCalRiCjnwKiZQhRNJWN2P8AYHxULS0LlrKJSsfbd/fFi0m78rUTZrpXIvjO9evvBwYrXR1MpFmiudRUoJn8y2chAZ1QxY/CI/aiZ0h9pmXMmfZTMJaN5Uc7M4diyOBkV1XPQ3PJfwuvRUc6mqCgLXVBe/MOIofE6Rwie20LPWyOCTJQly7Q7R1ShfOKozJNPAnbHshrikMmi0sQEoD08H8XdJEZJ96wfo94FGgwTFH/tjZMxolkm6lIrUuQoib8m6HLU+9wdfUOf4m/+hHJaZgz1Bkn8IR5ZvsFVv++DP6oQ5d4Beh9fdK/6CQq9t8/RLiomqQZJiqyW6SFLlKglGGL2fQ0JZdqt6cJY39rhS6Zq7o6eaUCtJ+KOKPZj5cuGWtS9Soa9AfB/jgeJv2eiX9ElFzTfVQix9w5kZkHLJcG9wTgeJWg4Qr0Pg+EoNoqHm3low+6hL93+VTwm7/x3HvavCabYPw3D0PMJnjTLG8/hZ0GLkjSosWiXUYv7oCtn9YKV+tLuE2+DKKB5ntLmnODj4xwEgzwKYYwwZ/kMaBwA8ZN8Bs7Y18uKRUWpVyLCJ5mgCjgzLzaq2M/mosiYiq6xgiRrJrGPJZsyySAc+GZtWHv8pHRTgsvjacFb0+FQRQ2x/TPkqonHti3RqkkEbpUuRF5zRgxHsE3b8K8L2NLkE7efcaoUajoDOdwwvI06hlxyMUsXTCk6Y4BMPvVfGIkbRM5ppba4APuVKHPHAQHStWrxucM6EfkyMk0vyOtFpUhD5bNS1RKCorKiiC4oV8wLIPIiZwTXenr8+waqzWM0QUMs89TpVmCu1fsY2RwyAkHA56LUEL3jBOACKaZVxYvMxvLEmPWoml3+Pitneo7BW0k4K4lxzPMOcK+Z23RvHd8akAS3ElDuZGwFNhfphzixcd0JZDF1/KYj/xLhE+M9w9s05pFM17J0tG2a3oRv/HvMpBQSd3ApNJpCA8jxw7Z9B2+ABmC+LhYMOlj069510D5tW4nupbi9Dm8697jpLrhjdk5vfNw0c7fx6uYBDJEI1gDpjeZF8Djux+cJWjeo1TVwMRp+XqnC3sOeGes+Hx2QeD68GiTkhefkrGmxF0yZhqZQMuKB8ftibfeOru8xNHBnfwgObfbptZsNynHHIt8sFXEee//lMkjfav6rvu8MtlZAQ38Pt8fZN0ONvZt9lLWZfxWGkPlVuDrtasNw2F2vYd9qgD37/7AHz8vh+Fn41JKWCtrp/wtRLZf78rgtTXMXWMOCpvoCuLn36xeHeKdqzdMEOdrIlzPPVqvp7sRpOcD7vLLxCyW4SypnPxmPBgC1R2vJhckMGNH2BRC0cSUgvG25e+yQjObMBSGXokphkMXeYVXW14wLuKYaB8y9lMiaPUG+IgzUvNa5uC2Jm2iD8cerJB29/2u0b9khdquYHKZ1WNk72gO5C9a2DHaXsUrv3LYBAGIKV4A2obd42w/JDjL/WCPTdH+79B4O6iJfKK9ZbCj8T2zpFubqsSvv+TrDJ3S674LowOBPCD599VsQwu8U+xaDZqDw/Pby3+APcsoWgEZtxah1tmG2ATtUhM1HSOfkZCWxg18aWxp295da+W4qmdqpx1bLMjWFs/bSfHyQnVPP3YKpZndQL06pb2cA8CnamgIqaYp7Y4y4x7Xk0M4c14PnT3mt5tYHx7HVKDYtTqH9sp+r0bTJG+RqIqjMe9AspKwrvWZeDT/TooTvv0fEyrRF8RHEIU1LumBpGkU4Tc24nKZNH3Sz89G/UEsDBBQAAAAIAAAAIVCNqjc/pgIAAGQGAAAbAAAAbGVkZ2VyX21pZ3JhdGlvbi9zdGFydGVyLnB5nVTfT9swEH7PX3HKXhKRVey1IkL88FglKKgt7AFVyHEuYEjsyHaACu1/nxM7Tap12kTykNh3/u783d0XhuECa8oVmCcEhUZtgIrc/tUl3UDWPOqkNQlQjYB6Y56kAIPaPNRKPiMzk3ozCcMw4FUtlYFnLUUQsJJqDWdSFCVnJrqjZYNEKaniaQD2qa05CHIswCgqdIEqyrOkpptS0tz7yBoVNVyKB56n3nQfjnfDdeeoZaMYJoaqRzQJrWQjzHDAWcN1st1xjuMdd8bD8QKENMA1F9pQwTBy5oQLE4NUeyyZlGVncuuj9LBduMhp6uK5S7WPolwjDJxEIRevtOT5loww7pzzbILvyBqDUXhKLmZzmF1dkfPZyYp4D1utATejZZtUOj62JJfkbNWb4Pvi+gooY22WGn7+IAsClt3jMIk8i3E8KdAwW2WM4i20u8KDkm+fRPfF2Y9uGe8huIa5Nbb0DTHHu97x/nB95Mge7r+f20a8CPkm+ry6AgrdFAVnHO26aESuwyGZL3B6ezEF2s0Cx3zoQ7tD2RPqdhxskKbOqR0EoI+Ui8n2/Jif25tzW6uBkiXZkpX679fj5BWVtvCp/x5826XO95irTxx/NtDB/wZyvI8CKdRNadKP3dmbjldJP2ZT30b9kE194fsRm7rvr723mM2XZLGC6wUsyM3lyRmB2Xx1PRRAw93J5S1ZRseJf2Ob9k4e+7QgaTVpkjdVrSN3l/gvNPoEXNTGZPJ9F70XqFEef2Twr2BMVhU30Zhe0yjhWe528Z1hbeCUaiTdr4WejjGULMuMspcxStv4TlK9MEdWowwm+Gq73Etq39tKcSs4dhRyVFBZmc95YWUHCiUrL1vgm8Q5ufbuAO87QKuZrtc6GV6neSvzLlQwulR3IvgNUEsDBBQAAAAIAAAAIVDYpCQeRAMAABIJAAAdAAAAbGVkZ2VyX21pZ3JhdGlvbi9yZWZlcmVuY2UucHmdVm1P2zAQ/t5f4eVTomUVjG8RGeIlbJWgTG1hmqoIucllGBI7sx1ehPjvc2yncdbCJtoPae7O9/I8d+d6njeDAjjQDBCp6hIqoBJLwihiBcKSVSRDkmMqlBXCNEcVo0wyqsQ1Z7eQtbZjz/NG6jjjEt0KRkejrMRCoGNGi5Jk0r/CZQMJ54wH0QipT63Uo1EOxdq5n6/CGj+VDOfWhtXAdSrXJI+taum5Ui/VhoI1PINQYv4LZIgr1lDZHzBaLw3XEmPoSswZ644USJWIiCBUSKyQ8d2YoZA8QIxrG1dhkm4/HBMBqK/ZHySNOPxuCIfcC14JZ7IJCZU60KZmxVipVeZ9P95pX0yhcWzKeysdQu9xqTLpsLeZ5KsxPELWSPC9o+TrZIom5+fJyeRwkVgLyZ96vzUnjMfuoXlylhwvtvIRchBNKdHp7OK8h02gH9+SWTKk+sALh4gHwbgAmd0wCn6wDq9w0xn0CVmpvy1+8CHW1stoLx2e6CFat+uQL1xywPkTagTk6IHIG5STQg+NRBmjUj29YOBSYZKxqiLSH8o5yIZTPSLjtvGEb3LaS3u7FS5bqrfhalUGQ5xlbV0dghY3W/p2xAwg15w9vNO7RfRVPjoXRKCpUrZN2cd0pdZwuZPuG3qGlGx2bEPvKHugXV56LKhoioJkpOWhaGguHBbc+i6/n6gO7kuaJ+tiY/v8dBDeAxeK8Ng+P+4OS7ddbPAN3h3o4/8GMrg5gcz8xM/DBRgNBqXbdZFtg27TRZa4bs9F5vmytYrJdJ7MFmgyXVy4g3p1eHaZzP2D0H6Dv6d069TrVs+bqha+KSBwShIU1+KGSREvnz2Lmi5KdYtqjdCzoBnBrhJYzIzgsxLkUIJUqzQ6xaWAF1SoxtC9RtGWFldZWpcdC690u6oetaUG6GJ2kszQ0U8l7MerIyf9N4CNXLHHIVDdLedAugGmg9vbjHepK847NF+CYX9urCK7hgwhWgqPGdQSHWEBif6p3EeuD87KcoWzO9dLO6TmDrf/BHx1S0kI4V5NpL3De1ZjLV66PBv4zDWij44Vqn5vsL4ftYm7P6yvrh3SL2aP9oI+ee142TtN47xd8SbJkQOHNhz9AVBLAwQUAAAACAAAACFQ8CXdQ68GAAAYFAAAIAAAAGxlZGdlcl9taWdyYXRpb24vdGVzdF9wcm9qZWN0LnB5rVjdT9w4EH/fvyLyU9KGsNDS9tDl4a5wukqUIrS9F4QsbzLLujhxajuwK8T/fmM7ySbZLfSLhyV2Zsa/+R6HEPI3LNkdlyowoI0Oag2BAibw52vtdliZB5WSGWiNm9owZXQc3HOzDLiWghnIkbeoggUXoBNCyIQXlVQmyGSZ1UpBaZJFbWpkbt8sjamSTHB81W75f4LPuw0DykgpOqYvWpbts67nDaZuZ909WjQWTLfmRfdcl9xYTbu1EnhmAkpJNdprLDBZKFkEFTNL3GxgBhe4nEw+fLw4O/14ej77a/bh03lKFCwA1c2ABHwRkL29/kZpISZM3dwFINDKxJkSFJrrCdrjSYB/7QoxFfIOwgF5NLn89GmWWkghpVZxSiOkROcgaZRUzLpgMskEQxeeQX4DamZdG7bGSOzyPdMQ+eNyWAQazOcq1CAWzabDgcsk5woyI9U6bQ2N/NYsTK1P2ndhNGRaSJGD8iCHUpKSFTCibnybnssShm+c0RrhFqYBpk7kfbkTqTayGgPZnJsJYGVd9YR54SNJmA35Ou0psU/cVmJWhnRU6EO/CytuTdsT0AlJ6lLw8naMqFV2E9PJhaygDK+s22EFWW3YXECsjQqtq/eJBnUHKqnWJIoxFjAoBRToZGa4LEk8jEtLkc+JYx+oIVwoJPqrwFzzkmxwk5hMSexCDEHvWQd7ZreOrvE5l7Xp4z05/e/889mZfYOZNNDkw8XpRt8cJaAJILUpmRSylEaWPAujl0cdzf0SDwzGBH+2rEO7PmP2zsaY0qkntL/UwMqEmDwy5+VNSmqz2HtHoi1WBVi1yvGBfacllRQijLASBgg1sPG6jUAxjvl+WZdWqVNbacKBDG81hwzTNQeEhXk7hOPsoQVAFSbTw6PNSy98hq/RJ144ETLDCm6DhGcQ5Dx34Fx0k360y60EH6nniv839N3WdUCIla3gJXaHcKSIWn/DRy3nPeMmNF6h9GjIDasMqn75T1rNVxUmdv6M6Ftu0f/c8c+axrvxCZM0fs6E1NCrOk2fca6IK7YWkuWu8vX8kjPD3J6F0dC0TvDtxHbHJK+LSofN+yhxEd53QHNUOuxwyWUPgU2VlyHZx2gxvo/tPI7sG8VKjT0IC4dDZ3/iJcYwKJ0+kPeyNFiR9mbrCsgxYVUleObq076FSh43qNwsMYKES1cDm3XcOuRVFDA3h1Sy1DAusjZdvSUs4rAl67WLBrQ3Np6gHCTK85SgbiRmhcQ8Td8exS9eYJFQbNAJnHxnpdZpD6QvhBz3VzHRslaZUx8LKqbfDRhcYC0m/hxy7P+3hz1ukGKvxvmHOjd4tA1p5gAe9HudpUkHsEYtxgs7/VozETrqK8IyJ0iTa3y2P3MmmB0nruOD6XS650/7MTnzbTkvn5dTFyHrsQULHEaZm4HGJyR3TKB6WBvjQ5T9PLjOG8jsDfcEj8Bwa/lqM5crch2NmdoQsGS9GUQb2kYWxbpAPf/OmaSLwJ1IGn+/PYqG0vFctaYaJyXa6TQWv+AKU/s7DmlMNCSMHfsPgWLZLcVapqlZQkmbu4HT38Ed43Np3hN7aTuXDsPeZQArUSENnHCNd4cS5zTI4/6Enny+PHM9Ln7v36MZ3DqKdtTdTrlcycqiTWeqHo+au2bE/pD5tC1+0a2o5QLLosEppHEx1/jwxWn+dPh0hSp6zsADA/47m114i9k6mrH6ZmmeMl17zJsnIslLSXxvRo8ktuvEr6d//JAteKnrxYJnNg7ooi5zbY3BjCxw/vu+UPodmmLROvgJXXcXo0bXaTwdKYt3MiYECJrXvi8CbS/cO3Xdvkons6UdGC/whnzqrgg4+BVsRe+lurUd+I1Tu8LX4yapa2F0KnBeDu3rpGBVKFgxz1lAj79hkyjGrRsID95F0U5NbWaFqFKIV4kiTZtTrqa+nNtNW9Gb7d0iGmMdjG3VFhZMEIZBQgsUwfHCs6mEWzYbakFcaSPxwdhJGwqNQ3eZE2wrv6U8vJrGh2OPK/nFFyyKZqJMKY7djEpl5yVXNHMQsKuuN5xp94Uk8U+0kHktIBze9qKkoe/44Q7DRqdXgzB4aNuqm1rcfII3Sm2vj8cHcdeNjzEdYuKQAdL9w3D2e4y/W9JhT9K7XxH0qifIDqE9UTbyfh+kTs71pq9iADs32QjuvkolGHxFbZr48zYeNyE3lz08DjatNEdtpTmx23eWxoN+GokddbRduXYNYzjmeChXh9fRxH5ZotR+X6E0TQmlBSYQpcSf2H39sbshGmguNTfrFCP3f1BLAwQUAAAACAAAACFQVCw+xtgCAADvAwAAFwAAAGxlZGdlcl9taWdyYXRpb24vcmZjLm1kVVPLTttAFN37KyyhLumuH1AhddNdfwBQAYkuCqJIbSUWdnjYSXAMygMCJsGBpMTEJiRNYhIbPoa5d2ZW+YVeY0BUlqWZY99zz5x7ZkaFsA/5qtRH/M9E/fJpTlFmZlS8HXO/oihSq2LHBdNA+5Sf7ODxDRQ9Fmqg5UWggV1BswI317DblJkcL+9Pozo6GtzvY97Cs4ek5IlJaLvCNECLuO2L3rnoddh4DOYemE3iFF6XCtPGTZ/UsNASQU4atqKAeQTGWBqH0rUgMFHfe9T0hbX15Y3FzdW17/OrSwsq7HnczxIONy15XeJZE50OVALhPUi9Bo1a0tv0ZPVSeDV+305kNc7YZDiN9lnYgq6FRhbMrrqwufxjc359Y+3b8tfN9+u/F1T6NSE9OcWwI9ot3N6FxvajlnkSK08KGAwUZet5pW6pqRnYycGVTlvZPsLSMMF1B/0G6UC9AfdtdUvZmp2d/e8lGjitgXs9jfKkmU5PdU9P8iW+Bf8A603RbryBP7xTk+EM9DcYVrrkQCrkDSzMHMFS0yC+e4WTU5DZ/DSE4C6xpdLFosViR1F4eZiU9Cd8cMt3XOyXhXsl9RJNDZ068WDnnuIh3dprEVYz5Kho6dDKsLjMHs54uQqjHh8WsdAE+4g6sPElHhdp3OBcsYkmxxF5in2dhXnR7mHpDgsuZC04OGQPATk1jcyVtY2fixtL6srqr2mUfUlKMpb2ER8cYI3Uil7EwlxKjvYBLSiE6se5z6rUx3B5S+FAx6JoCXefX+WlYUG5TiCNnxDaSk1P0jAhmUSTgbGNuTK5ngYgmX4UUhDTxAjPw+MCi89JI/oX1Or1ZOk9YLHF4+AlJ3R4SgE4x/Ikh1GJj/6S4KAIdouuEv0KoyZpgvAabI87eXKVTWKsGJRQqI9SfSSX0iP6BlaqFBNx4ZAUzD3zSb1ADCz007CC5bLYTubpN2W7Tirl+V6i5h9QSwECFAMUAAAACAAAACFQxYO7yH0HAACDDAAAGgAAAAAAAAAAAAAAgAEAAAAAbGVkZ2VyX21pZ3JhdGlvbi9SRUFETUUubWRQSwECFAMUAAAACAAAACFQjLuX7pYFAACDDgAAGgAAAAAAAAAAAAAAgAG1BwAAbGVkZ2VyX21pZ3JhdGlvbi9zZXJ2ZXIucHlQSwECFAMUAAAACAAAACFQjao3P6YCAABkBgAAGwAAAAAAAAAAAAAAgAGDDQAAbGVkZ2VyX21pZ3JhdGlvbi9zdGFydGVyLnB5UEsBAhQDFAAAAAgAAAAhUNikJB5EAwAAEgkAAB0AAAAAAAAAAAAAAIABYhAAAGxlZGdlcl9taWdyYXRpb24vcmVmZXJlbmNlLnB5UEsBAhQDFAAAAAgAAAAhUPAl3UOvBgAAGBQAACAAAAAAAAAAAAAAAIAB4RMAAGxlZGdlcl9taWdyYXRpb24vdGVzdF9wcm9qZWN0LnB5UEsBAhQDFAAAAAgAAAAhUFQsPsbYAgAA7wMAABcAAAAAAAAAAAAAAIABzhoAAGxlZGdlcl9taWdyYXRpb24vcmZjLm1kUEsFBgAAAAAGAAYAtwEAANsdAAAAAA=="
      }
    },
    {
      "id": "fault_simulation",
      "title": "過載、故障與排程取捨",
      "minutes": 120,
      "summary": "重播故障時間線，修正准入控制與期限排程，觀察如何在保住核心任務的同時衡量一般任務的代價。",
      "path": "practice/principal/fault_simulation",
      "command": "python test_project.py",
      "deliverables": [
        "可重播的排程策略實作",
        "三種負載比較與公平性改善分析",
        "事故指揮分工與系統恢復計畫"
      ],
      "steps": [
        "解壓縮後進入 fault_simulation 資料夾，先執行 starter 測試觀察失敗行為。",
        "修正優先序准入控制，以及同優先級下「最早期限優先」的排程策略。",
        "執行 compare.py，解釋 outage 與 fairness 兩種情境下的實驗結果。",
        "加入保留容量或 aging 機制，並完成 incident.md。"
      ],
      "modules": [
        "reliability",
        "economics",
        "roadmap"
      ],
      "fileNames": [
        "README.md",
        "engine.py",
        "starter.py",
        "reference.py",
        "scenarios.py",
        "simulate.py",
        "compare.py",
        "test_project.py",
        "incident.md"
      ],
      "files": [
        {
          "name": "README.md",
          "content": "# 故障、排隊與准入控制\n\n這個專題要你修正一個會在流量尖峰時丟掉核心任務的排程器。事件引擎採用整數時間步，所有輸入與執行結果都能完整重播；系統容量、故障區間與期限都是題目明確給定的條件。\n\n執行環境需要 Python 3.10 以上版本。請在解壓後的 `fault_simulation` 資料夾執行以下指令：\n\n```powershell\npython test_project.py\npython simulate.py --implementation starter --scenario outage\npython simulate.py --implementation reference --scenario outage\npython test_project.py --reference\npython compare.py\n```\n\n## 修改位置\n\n請修正 `starter.py` 的 `admit` 與 `schedule` 兩個函式。每個任務都帶有 `id`、`arrival`、`deadline` 與 `priority`；其中 `priority=0` 代表核心任務，`1` 代表一般任務。期限包含當下的時間步，例如 `deadline=3` 的任務在 `t=3` 時仍可完成。\n\n- 佇列最多容納 `queue_limit` 件任務；核心任務到達時，可以替換掉佇列裡優先度較低的等待中任務。\n- 同優先等級的任務，依照期限較近者優先，期限相同時再依到達順序處理。\n- 重複的 `task_id` 代表同一個邏輯工作，最後結果只能出現一次。\n- 故障期間系統容量降為 `0`；故障恢復後依然受到每步 `capacity` 上限的限制，禁止把累積的任務一次全部消化完。\n\n`engine.py` 負責管理事件時鐘、故障區間、期限判斷、去重與統計指標，你在修改排程策略時必須維持這些語義不變。`compare.py` 會同時列出 FIFO 與優先權策略在三種負載情境下的核心成功率、一般成功率、拒絕數、過期數以及 p95 延遲。\n\n## 決策練習\n\n1. 執行 `outage` 情境，解釋核心任務為什麼會在 FIFO 策略下失敗，而優先權策略又犧牲了誰。\n2. 執行 `fairness` 情境，觀察核心任務持續湧入時，一般任務會發生什麼事。請設計一套保留容量或 aging 策略，並分別定義兩類任務的 SLO。\n3. 調整 `capacity`、`queue_limit` 與故障持續長度，找出「就算再加大佇列也救不回期限」的負載條件。請先用服務率與期限推導出理論邊界，再對照實際重播結果。\n4. 整理一份 `incident.md`，寫清楚事故前 5 分鐘的降載選擇、恢復後的積壓消化速率、對外狀態更新，以及一項可以實際演練的改善措施。\n\n輸出中的時間單位是模擬時間步。如果想接上真實的 HTTP 重試與行程故障實驗，可以接著進行相鄰的 `ledger_migration` 專題。\n"
        },
        {
          "name": "engine.py",
          "content": "\"\"\"Deterministic event engine; policy functions are the learner's extension point.\"\"\"\nimport math\n\ndef run(arrivals,policy,capacity=2,steps=16,outages=(),queue_limit=4):\n    queue=[]\n    seen=set()\n    completed=[]\n    rejected=[]\n    expired=[]\n    history=[]\n    for now in range(steps):\n        remaining=[]\n        for request in queue:\n            if request[\"deadline\"]<now:\n                expired.append(request[\"id\"])\n            else:\n                remaining.append(request)\n        queue=remaining\n        for request in arrivals:\n            if request[\"arrival\"]!=now or request[\"id\"] in seen:\n                continue\n            seen.add(request[\"id\"])\n            if request[\"deadline\"]<now:\n                expired.append(request[\"id\"])\n                continue\n            queue,dropped=policy.admit(queue,dict(request),queue_limit,now)\n            rejected.extend(item[\"id\"] for item in dropped)\n        slots=0 if any(start<=now<end for start,end in outages) else capacity\n        selected,queue=policy.schedule(queue,slots,now)\n        for request in selected:\n            completed.append({\"id\":request[\"id\"],\"priority\":request[\"priority\"],\"latency\":now-request[\"arrival\"],\"at\":now})\n        history.append({\"at\":now,\"capacity\":slots,\"queued\":len(queue),\"completed\":[r[\"id\"] for r in selected]})\n    expired.extend(request[\"id\"] for request in queue)\n    latencies=sorted(item[\"latency\"] for item in completed)\n    p95=latencies[max(0,math.ceil(.95*len(latencies))-1)] if latencies else None\n    return {\"completed\":completed,\"rejected\":rejected,\"expired\":expired,\"max_queue\":max((h[\"queued\"] for h in history),default=0),\"p95\":p95,\"history\":history}\n"
        },
        {
          "name": "starter.py",
          "content": "\"\"\"FIFO policy: fix admission and ordering without changing the event engine.\"\"\"\ndef admit(queue,request,limit,now):\n    if len(queue)>=limit:\n        return list(queue),[request]\n    return list(queue)+[request],[]\n\ndef schedule(queue,capacity,now):\n    return list(queue[:capacity]),list(queue[capacity:])\n"
        },
        {
          "name": "reference.py",
          "content": "\"\"\"Priority, then earliest deadline, with stable arrival/id ties.\"\"\"\ndef order(request):\n    return (request[\"priority\"],request[\"deadline\"],request[\"arrival\"],request[\"id\"])\n\ndef admit(queue,request,limit,now):\n    candidates=sorted(list(queue)+[request],key=order)\n    return candidates[:limit],candidates[limit:]\n\ndef schedule(queue,capacity,now):\n    ordered=sorted(queue,key=order)\n    return ordered[:capacity],ordered[capacity:]\n"
        },
        {
          "name": "scenarios.py",
          "content": "def task(name,arrival,deadline,priority):\n    return {\"id\":name,\"arrival\":arrival,\"deadline\":deadline,\"priority\":priority}\n\ndef scenario(name):\n    if name==\"outage\":\n        arrivals=[task(\"report-\"+str(i),0,12,1) for i in range(6)]\n        arrivals += [task(\"payment-\"+str(i),1,3,0) for i in range(2)]\n        return dict(arrivals=arrivals,capacity=2,steps=10,outages=[(0,2)],queue_limit=4)\n    if name==\"deadline\":\n        arrivals=[task(\"batch-\"+str(i),0,10,0) for i in range(3)]\n        arrivals.append(task(\"urgent\",0,0,0))\n        return dict(arrivals=arrivals,capacity=1,steps=12,queue_limit=6)\n    if name==\"fairness\":\n        arrivals=[task(\"report-\"+str(i),0,8,1) for i in range(4)]\n        arrivals += [task(\"payment-\"+str(t)+\"-\"+str(i),t,t+2,0) for t in range(10) for i in range(2)]\n        return dict(arrivals=arrivals,capacity=2,steps=14,queue_limit=6)\n    raise ValueError(name)\n"
        },
        {
          "name": "simulate.py",
          "content": "import argparse\nimport importlib\nimport json\nfrom engine import run\nfrom scenarios import scenario\n\ndef summarize(result):\n    return {\"core_completed\":sum(x[\"priority\"]==0 for x in result[\"completed\"]),\"other_completed\":sum(x[\"priority\"]==1 for x in result[\"completed\"]),\"rejected\":len(result[\"rejected\"]),\"expired\":len(result[\"expired\"]),\"max_queue\":result[\"max_queue\"],\"p95\":result[\"p95\"]}\n\nif __name__==\"__main__\":\n    parser=argparse.ArgumentParser()\n    parser.add_argument(\"--implementation\",choices=[\"starter\",\"reference\"],default=\"starter\")\n    parser.add_argument(\"--scenario\",choices=[\"outage\",\"deadline\",\"fairness\"],default=\"outage\")\n    args=parser.parse_args()\n    result=run(policy=importlib.import_module(args.implementation),**scenario(args.scenario))\n    print(json.dumps({\"summary\":summarize(result),\"trace\":result},indent=2))\n"
        },
        {
          "name": "compare.py",
          "content": "import importlib\nimport json\nfrom engine import run\nfrom scenarios import scenario\nfrom simulate import summarize\n\nfor name in [\"outage\",\"deadline\",\"fairness\"]:\n    comparison={}\n    for implementation in [\"starter\",\"reference\"]:\n        comparison[implementation]=summarize(run(policy=importlib.import_module(implementation),**scenario(name)))\n    print(json.dumps({\"scenario\":name,**comparison}))\n"
        },
        {
          "name": "test_project.py",
          "content": "import importlib\nimport sys\nimport unittest\nfrom engine import run\nfrom scenarios import scenario,task\n\nimplementation=\"reference\" if \"--reference\" in sys.argv else \"starter\"\nif \"--reference\" in sys.argv:\n    sys.argv.remove(\"--reference\")\npolicy=importlib.import_module(implementation)\n\nclass SchedulingTests(unittest.TestCase):\n    def test_core_tasks_survive_queue_pressure(self):\n        result=run(policy=policy,**scenario(\"outage\"))\n        ids={item[\"id\"] for item in result[\"completed\"]}\n        self.assertIn(\"payment-0\",ids)\n        self.assertIn(\"payment-1\",ids)\n        self.assertLessEqual(result[\"max_queue\"],4)\n    def test_earliest_deadline_within_same_priority(self):\n        result=run(policy=policy,**scenario(\"deadline\"))\n        self.assertEqual(result[\"completed\"][0][\"id\"],\"urgent\")\n        self.assertEqual(result[\"expired\"],[])\n    def test_duplicate_arrivals_do_not_duplicate_effects(self):\n        request=task(\"same\",0,5,0)\n        result=run([request,request,dict(request,arrival=1)],policy,capacity=1,steps=6)\n        self.assertEqual([x[\"id\"] for x in result[\"completed\"]],[\"same\"])\n    def test_outage_has_no_processing_and_recovery_is_bounded(self):\n        result=run(policy=policy,**scenario(\"outage\"))\n        for event in result[\"history\"]:\n            self.assertLessEqual(len(event[\"completed\"]),event[\"capacity\"])\n            if event[\"at\"]<2:\n                self.assertEqual(event[\"completed\"],[])\n    def test_no_task_disappears(self):\n        args=scenario(\"outage\")\n        result=run(policy=policy,**args)\n        final=[x[\"id\"] for x in result[\"completed\"]]+result[\"rejected\"]+result[\"expired\"]\n        self.assertEqual(sorted(final),sorted(x[\"id\"] for x in args[\"arrivals\"]))\n        self.assertEqual(len(final),len(set(final)))\n    def test_expired_task_is_never_processed(self):\n        result=run([task(\"late\",0,0,0)],policy,capacity=1,steps=4,outages=[(0,2)])\n        self.assertEqual(result[\"completed\"],[])\n        self.assertEqual(result[\"expired\"],[\"late\"])\n\nif __name__==\"__main__\":\n    unittest.main(verbosity=2)\n"
        },
        {
          "name": "incident.md",
          "content": "# 過載與恢復決策\n\n## 使用者影響\n\n核心任務與一般任務各自的成功率、期限要求與重試行為是什麼？\n\n## 止血\n\n在 `outage` 負載下你採用了哪種策略？保住了哪些任務，又延後或拒絕了哪些？請貼上 `compare.py` 的實際輸出結果。\n\n## 恢復\n\n系統存活容量、正常新增速率、累積待辦量與最長可接受等待時間各是多少？請推導積壓排空時間，再與重播 trace 對照驗證。\n\n## 公平性\n\n在 `fairness` 負載下一般任務發生了什麼事？加入保留容量或 aging 機制後，核心任務與一般任務的 SLO 各自出現什麼變化？\n\n## 團隊承接\n\n事故發生時，誰有權限修改優先順序？誰負責對使用者說明狀況？另一位工程師只看這份紀錄，能不能重播實驗並比對出相同結果？\n"
        }
      ],
      "download": {
        "filename": "fault_simulation.zip",
        "mime": "application/zip",
        "base64": "UEsDBBQAAAAIAAAAIVDdTy9tMAYAABYKAAAaAAAAZmF1bHRfc2ltdWxhdGlvbi9SRUFETUUubWSNVktzGkcQvvMrtspnq+w4OeTgqyupSpVdFd+1FKxlEoQIoKR8W0DLLm9ZEmAelkACBJJ46IUQzx+j7Zndk/9CemYQxq5KVW678+j+uvvrr+eJRHKaXao8qGGS2bNLCcvQQY+B1iCZUzAGDoetFkFNQt+waymrGTanVXPeJZ0Tc6jiOqlEodIit2Fbz0I/D9d9UoyYwyOSiZPqEOZRczyGZJGWdtA8bSWh2HpQI+YoaY4HMMmR/QzJ1OhBi+RuSG6Id+38Puk0vkxSJK6SStyaDBELA3V0Z9VS9HaXHFbs6NSKTqGbwlu2niZ7nS+TMr0e09tL6N4jEhYNDwvSKhrE66RyZBd38SL51MNAaLlLPmXo8YjeNqFbYvCOPyMkxOZwLFzt9eE4aldUDFp68yH0fssnvVh7/kwyxw1zmKBxg1Qu8Lx1nsQMWKcncLIPsxSakuR3zm1vaD3o2dz2OkOeLZ8sWdc6yRehPhPGuY0kSenmuP5lUnI4ZFn2b/2jBILvFa/X4RfuQkowtO4PbP2huEJr/g+Pywu7Ci5JT596Nv1eZVPxhbgnKRhyBkJKADeCLsXnDHi2pK3tkHND+V+3A8o7JaD4XMp/3/8OFB5cXno84tra9DsDzAOLy+F48kRinDm4N6dpOu06HJgzQSJJXuDFs7LEc+d0b3pCmDBDx03Xe8W97VVkCbQ2Y6E+hQlWN0J6WfwV3MKiwnCAXJFkj1vG0svOQMDzt9PLv92K0+31+JSFRT8GFPCEPsjIGNAG5rDzde3lMxmLe2LVWqvURSrKzx83kPSWcSE2GAzOKkhpsHtOc2gtyZi0QmJzloRmRFqiePmCRykMIG0kOcSWWM+M05DtMU4bu5yFTyVzqoNRIBUV6iXkNb1JS/Jf28q2su718BwhYR8xllchg9G3wwdoFBGgUSQbKc9JtoxNKWxaJzXYOQPNgFHTmkTNaQZB0U4cZhpmZBkeYoDdlDiJu/SmtMTOY/tMtVORAjRizT9aqiYOs/bl67Q8RAuIBGJpPC+A2dUYjLJWMUd3Y8ILNrFV13n5Q87gn+tYx0XC8bYQGjuStSY9uGuY0wo3r7Jm43IA2TMmB/qIZmd4mFzUhFUhAQxIfn9VHeximkZGkvyMkWBxKHwMszZaZEHtDCBbQKhIMqyiJLucfqeLcUbCvmdBlXZY1Y0B4qDNMOkck0SC3vRoO73Mj8ABWsuOtsjAgFQeS8vrKiu+DWQCJ7x1VbWuLmi3hpkQmsjIs/vpO/1iv4JpRp3k7/AXMmOWM0PHoKyWgUJCWrwm0yqySjSbEFzaydNcg1VgrtlVgw46JBVGTTdHZevskM7a5jBtdRMITf7atshI1HVROKOAmZVe/frqNesgUV9ykRB2mbNhnLa6LJJJnEQ11MxFG3BCIpshcUQzOoIWzbO6QpJ79DaHwo/fdjiDQeI30hWyCcn/808SjAd2+IqnDTWEXI6Y17sbOt9zOJ6vSUJLJVkIFILm7jENqMa2nvxmAEVG5li1RxMxsEQ8IgaEC/VLkiuwi2rq+wizBk2c0viVOYpZZ32G5Yevnt85PQGfEgx+41uF3tGqb0w4HaXI/SmbqrwpV2UEAdHihB4cCXxIAzFUrFYHK8vI3yiY8880VxTsJUZeciKDNhbwubkmGDEwGmyUIY21tl07XA5e6fffXjPYL9Yk62yOI3OF0Uwhv5EUNipFR3DQdu4OJYJP4xnS4AHT07+k3QK2MySqUD8VemLeY+E+IpOgfCiY+qCyXliw4nG0slGJSoLTvpJm2DL6cjKTTAv6GdbDuzHrPG9HEjSXYvKFjvpp1BnoNe1SWUx70fYsph/XsMtvWPcMVXM8xQngc3ncOM7WNt0yu947J0ONNEqYVowL4mkJWWXEsMd4F6cRnh0ekn3OxkcRYGLYTuM8F51rqwu6IhKo52lSJVqSlG9Ivs+Sz+mK/u2qJsRWQCWTA0ZVbISDe8jj8+eM5KecyuxNo49QaJfDAvJdHI34NCGtGtm/WE4QPI7jA2Ml0WuS4c+OyhGaZ1X95e3bN1w4203MInuwtJIL0UD/7cJX7c80rI8FW71iZ8pDe6fPhdaruDeUwPqmZyOweKOINx6D+C9QSwMEFAAAAAgAAAAhUJF9JMh7AgAAiwYAABoAAABmYXVsdF9zaW11bGF0aW9uL2VuZ2luZS5webVUyW7bMBC9+ytYXioVjOAUTYGo1q3n/oBhBIQ0tllQpEpSqY0g/97hpiVueqsOAoezvfc4JKX0OzgwvVDCOtESeAblCKiTUPCNDFqK9kqOo2qd0MoSboC4MxAJ3CgwHy2BiwNl0YnBQrmKUroR/aCNIz13582mgyMxoyq4MeKZS8tiUdbygbfCXZvPzDoYbHP/lenR8RPYpijZrxFGeJKiF675UtYbgl/Ya/aHYFgA1VhwRRnMVveDRCpd9hv4Ce3ChssgzGyeka8212wetSFK/yZCEcPVCYqAKfWN5XqOIqlTzshZBhCWdT4z4JtT/CeOOWBPO+CdRF3pYYet1nELhBUfBlBdMeWJjh7KVTRIC7f5E8Q3FebcKOAU9x6PfFTvU0kR9PCh8arN6RGtL+LP5xZjq5UTaoSVw4dWvPsn5f8j5LuQglKsMxpLdE0cWYSI01gkl2jdJPByWhlCWjfJk1iFu9IVwkGfdPLCe9MLlprNuVZqZ5utp87VFSeSG7fzeu+wSkgNW8xbmJ8uTxmmg+TrNVcDGVBErJmSbc/QjRISq9ByzeDNbOQya9Wn25c1f/H86pXyjA5GaIOYFo5pC92SozwterH/3e2oMcpd8L3O4NItnrumEEYzf1pHTjQQREwSVCRbYlCGTeu9WRyJWTI9pH55qtIprgf+by9BTIusBL5qFh9FyMefya5nYAIUc4fHh2bK3/f8UmyZf1WrFoQsqseHT57NFFGWd/flwc/LtBWH4YdWkB5FNxpFXpbMpyWjeVL9AcUVo4k2rdOCUcTxFAjS2kMqzvssbiRz9kzSyZQM338+StdsUW/kQ2v8MZrctE6L180fUEsDBBQAAAAIAAAAIVAvaEBxsAAAADQBAAAbAAAAZmF1bHRfc2ltdWxhdGlvbi9zdGFydGVyLnB5bY7LCsIwEEX3+YohK4PBDyjosuDKDyhdhGTaDsRE87D27+1TCjqbgXMPl8s5L6/lDR7ekh4KaOgNytwpRvIOlDPgg8FAroWeUudzAt0p104gdQj4QpcAJ4Anzjkz2MwF6fDMmFEGHH9M0tLIpPO9KBiMRw1YdIskLuc5XpLpAqYcHFiKa4+Q1dpUs//C8SvIqmbzjqg7NNniOkWrh9KUht2Kn5qq2KxayB3eaFEL9gFQSwMEFAAAAAgAAAAhULi9iJnTAAAAtAEAAB0AAABmYXVsdF9zaW11bGF0aW9uL3JlZmVyZW5jZS5weW2QMW7DMAxFd5+C0GSjQrMbyB26GxpYk4WJqnZK0Q1y+yqK1Hioxid+vg86595UNhW7ebCFV2DUKJwMiJGirOzhKrZAMnyPDKgqPxhPQmB57NU51xF/wKbE2it/7zk7jB3kp2y7rtDo5C5V5YL/Y01zZFVyREIuDF1RIX2J9Znv3P59lMz8ul2resaVhNA4ndOmxtRHSTU0vEw1Fvwn386l+nBs/ExPY9kc/AEVMoZHmTQvTHvk2mfGC873Yz6rlPVMrcdj7n9vHZ3Gtib4hhrJ3l9QSwMEFAAAAAgAAAAhUNrbX5VBAQAAgAMAAB0AAABmYXVsdF9zaW11bGF0aW9uL3NjZW5hcmlvcy5wea2Sz0rEMBCH732KkFNDo7TdZZFCjr6CFxEZm+ka7KZxkgqL+O5mu+3+rYcFc0oDv2/mm6nGhgXwH6mFDUogMl/QSo2gW2NROjIdmbAVVcLiIQw9WfbNjebVkOBjhFdTlk9hXh0wfOLwarr9JImOtX2NFuLTUH+sYhq2+1KKd32AdQQNz7szFvHqeWiaE7qOwh3PfKDUCJnLopSFYE1HzDBjGYFdY7oSL1cIlik2UhxsN2hPMIVcyPyKUp5QxkloU4f00NR0kTU4qKOkKqUP6Lwqcrl3iZ2nuYwk+dljj6+t2ZigluJC/DjDP9XfINTvZ+b5TM+LGfN7cA6tTvecntbRnUfALi9uNSwmw/LMaHVp1IAhi97ftMyHmV0ub9llEBk/AoMMWTkNKRyRxf/uejk3CQLjkT1B2+MjUUf7Hz75BVBLAwQUAAAACAAAACFQm7r924UBAABOAwAAHAAAAGZhdWx0X3NpbXVsYXRpb24vc2ltdWxhdGUucHmFUsFOxCAQvfcrCKfWdBs18eAmHPwD75sNQZiumAJ1gGRX478LpeyuHpQLzJvHG4Z52swOAxF4mAV6aHSJyzbplwq8eWebEZ0hYA/awsogGFfYS7ACtfM1U4GmUTASH41J0Qe0CD5Oods2JC2EENGSTyodApfOzBMEUHSb+O1xR+ckgDqc6J6xWzI6JEeiLSkaO3q5sO966sIr4D8id/+JILyBXG5PYNvKOaOZAsdZ429GBTPBiCN/jxCBbmv6Au17Oj8+XDI52H81jR4J51YY4JwxyrkR2nJOyz8tw0FWxzQ84SEasOF5wdvuijQIpbhY8y3dbHRuLwciaGdpL1+dluDZjvogMADS3PUICFbm56VxifQydk7/qV7HfK3rYhAHSLIKhJqSW9JxFBoteH9dYOUV/STq2Vpk2XIZv7ZWPoslt7Wzm7Q8sbNDh3Lixqk4QZsvDT9b7vqbm/rMkq9Rt7aGOjWTLT6oaGbfftLi19PioZ/G7WlAIc+j/eq1VakSu09i31BLAwQUAAAACAAAACFQV7QNgNcAAACPAQAAGwAAAGZhdWx0X3NpbXVsYXRpb24vY29tcGFyZS5weVVQS67DIAzccwrEilRVD1ApJ6mqJ17iVK7AIAOLvqp3f86HVGGDNeMZe4whRS4al8/jr1or/cyR1MQxaKAHEmwdmusG5wHIMcbcmAZsNIbqXdl1uYYg7B8oNUXW5IJQpG8m1uIeYM5mBDd6mSTl5JAJcjb3q9LyhhiSiGWl/v1ZkNlDnD0EoOIKRlrdcnFcgMWDYQIGGqCZHI1uR/W93xe0EtGm6HF49ftZLmv1E+JYPdijuDufTi29nZN1XbeMTIxU7HzKy1hDyvZtWp+5zo0i/K70EdU/UEsDBBQAAAAIAAAAIVB+kz6M0gIAABcIAAAgAAAAZmF1bHRfc2ltdWxhdGlvbi90ZXN0X3Byb2plY3QucHmtVcFu2zAMvfsrDJ3sVg3SotthmE/DDgN2226GIag2nWizJVeUswTD/n1UZaVO02TZMPtgiRJFvqdHWvWDsS5VT59OPSRhlOIO43DUyjlAl7TW9CnoldIwOaR21MGMNWhplcG4Eg3cSfye+LM66EE76ZTRBbPQggVdA0tVm7Kbm7lB+/ALaVebFDqElKGT1oFlybm975KUnjhbWOjNBrKD7XkymE7Vu2KPdxFGojfN2EF2mGaeJHUnEdMv9RpoXenVVyICs0jJwk8/SIQ8BG+gTb1d1MaC8MhR4Gg3agPicYQRxGAByQIZQtdOXv4h89i5gvjMphTDh19dRSYzZkYnV4Qi37upBoufykFfMtWwKm2NTf3U8xKOLFltPCgHtP5r7+jDLwgaWPdJZ2yQO4/6Zsk4HZn/advt6W2fCd/Hx1F2WYzfy20Azyp+nx/yBNJ2yg8akA3xC+KHcmulBcrek6WMVW73T2TFE+d0zfI8zHHGUbmsApmcjXZFaNkF/rAdlPXevKxeQGzGgXKTDoS0Vm1kh6IxQpv5CrQt1KSrI5zEG7rCCyljnhLGl/wNX+avUVFO23n8Nqp2WZxMwYvbvOITW7UcZE30FrccHQxYvD2DtNzOJLY9oS+CH9J8SUJQrlhLJOR0r6YmmVA5CakbYaGmSrU7oVA8mFE30Pyn8vC5wobucJ7vWqEzdseq5+NPargDnT0dcAAz59E2MRjx7suyTacd0rHq/d1hpFf5PY5yLCWizktBNArlMFDtHCmGOh8Wx4xcwqN3nTGnNInlsku/jkYL30jG3nZ9VBinlYXUf+nGnyLmfJodBfbpEZ1TCRHhZ7Tqb206zg8R3DTNX7afkF1gldSn6RZslOdZFZahJjuqXl+T9J6pq3seLgKLMlvyu7z6u460F8KlLSikRU7+fymE9r1UFAUTopfUWwULkPZ/MW/NCPmDQZ/2XZ78BlBLAwQUAAAACAAAACFQVJxu61UCAABLAwAAHAAAAGZhdWx0X3NpbXVsYXRpb24vaW5jaWRlbnQubWR9ks1S4kAUhfd5ilS5nyeZqlnMC0BZjOVi1EJnMbuARAKBhFFAwIygDkgi4cefMeQHHsa+t7tXvsJ0bLVczSZVSe7tc87XZ0PlBYvFFWaUsXAJKxcXIfXbirKxoZJkTZtjpumQLHh/rSg4CGB9SKIIzK5YIIHGjIl8hUaJlT3aK6HRgGqfWuUnrYBOn3cbbFTARVHM83KduSN2UaPFEDszEmk8jJ/j/osY+pfsQlMUcMZqZvfHQXYrl1HZ7UB4I4FJkgFaF8INCY/gxKPjqTBJW0OxTda/SWLL7yQ8k3ae4xrYBkR/YVVDo43mMX1ovc+ILXZjstuYBFU1s7n7fS+bz33a+5lRRQCYjXjvjMUBlEP60MBz50krSosvgBSF3kX0YQF+B+8jmC552U6z+lcQBNiew+U5114B0PsZdeuw0tlqJMZSyI7GW49gz9Aagn1K/Yr4i90ib58IhIIK/OnB/Jd0iNYY5lZ6wtUJWsfUDeVkmu6oLonisa8e5LObORXmdapfc/eU+ZU3y6BPYHmH2vUr2G/Z7fxObn//I9oPt0i7MW32BSd5NyQ0hRGoDkAfCsy01ZVxBVE1u7W9s6Wi2wcjhSws/acdAqv69fMXVbYkBWuvpASbVqHWfisBOB3eq2JlLegoipDHli49ieBCgnlzdCo4qYpakfUUm0soeaAbfHAEoZ1C8+ZpsNuJgPFeX+Z52LGoqeFdIc1jj4Q3ktThcUjHJgQ3YHvUMbnWJVFC7zVeK6VahwkJ6uIpIae1cE9JMMJZUxyeZjgLoFGTFUkD/ANQSwECFAMUAAAACAAAACFQ3U8vbTAGAAAWCgAAGgAAAAAAAAAAAAAAgAEAAAAAZmF1bHRfc2ltdWxhdGlvbi9SRUFETUUubWRQSwECFAMUAAAACAAAACFQkX0kyHsCAACLBgAAGgAAAAAAAAAAAAAAgAFoBgAAZmF1bHRfc2ltdWxhdGlvbi9lbmdpbmUucHlQSwECFAMUAAAACAAAACFQL2hAcbAAAAA0AQAAGwAAAAAAAAAAAAAAgAEbCQAAZmF1bHRfc2ltdWxhdGlvbi9zdGFydGVyLnB5UEsBAhQDFAAAAAgAAAAhULi9iJnTAAAAtAEAAB0AAAAAAAAAAAAAAIABBAoAAGZhdWx0X3NpbXVsYXRpb24vcmVmZXJlbmNlLnB5UEsBAhQDFAAAAAgAAAAhUNrbX5VBAQAAgAMAAB0AAAAAAAAAAAAAAIABEgsAAGZhdWx0X3NpbXVsYXRpb24vc2NlbmFyaW9zLnB5UEsBAhQDFAAAAAgAAAAhUJu6/duFAQAATgMAABwAAAAAAAAAAAAAAIABjgwAAGZhdWx0X3NpbXVsYXRpb24vc2ltdWxhdGUucHlQSwECFAMUAAAACAAAACFQV7QNgNcAAACPAQAAGwAAAAAAAAAAAAAAgAFNDgAAZmF1bHRfc2ltdWxhdGlvbi9jb21wYXJlLnB5UEsBAhQDFAAAAAgAAAAhUH6TPozSAgAAFwgAACAAAAAAAAAAAAAAAIABXQ8AAGZhdWx0X3NpbXVsYXRpb24vdGVzdF9wcm9qZWN0LnB5UEsBAhQDFAAAAAgAAAAhUFScbutVAgAASwMAABwAAAAAAAAAAAAAAIABbRIAAGZhdWx0X3NpbXVsYXRpb24vaW5jaWRlbnQubWRQSwUGAAAAAAkACQCaAgAA/BQAAAAA"
      }
    },
    {
      "id": "experiment_ablation",
      "title": "RAG 評估與消融實驗",
      "minutes": 150,
      "summary": "實作合成文件的檢索流程，修正租戶權限、版本時效與多語言問題，並建立分組保留集與切片評估。",
      "path": "practice/principal/experiment_ablation",
      "command": "python test_project.py",
      "deliverables": [
        "可執行的檢索器與 22 題行為測試",
        "四組消融實驗數據與各切片表現表",
        "實驗報告與新增的失敗反例"
      ],
      "steps": [
        "解壓縮後進入 experiment_ablation 目錄，先執行 starter 測試。",
        "利用開發集修正租戶權限、政策版本、資料刪除、拒答與多語言處理。",
        "凍結所有設定後，執行測試集評估與 ablation.py 消融實驗。",
        "自己補進一組反例，完成 report.md 與上線發布門檻。"
      ],
      "modules": [
        "ml-evaluation",
        "research",
        "platform"
      ],
      "fileNames": [
        "README.md",
        "dataset.json",
        "starter.py",
        "reference.py",
        "evaluate.py",
        "ablation.py",
        "test_project.py",
        "report.md"
      ],
      "files": [
        {
          "name": "README.md",
          "content": "# RAG 評估與消融\n\n這個專題使用一個實際可執行的詞彙檢索器，帶你處理多租戶文件、政策版本切換、刪除標記與無答案查詢。所有資料都是本課程原創的合成工單與文件，全程可離線執行。\n\n執行環境需要 Python 3.10 以上版本。請在解壓後的 `experiment_ablation` 資料夾內執行以下指令：\n\n```powershell\npython test_project.py\npython evaluate.py --implementation starter --split dev\npython evaluate.py --implementation reference --split test\npython ablation.py\npython test_project.py --reference\n```\n\n## 修正 `starter.py`\n\n每次查詢都會傳入 `text`、`tenant` 與 `day`，需要回傳 `{id, version}` 或 `None`。你在排序文件之前，必須先套用租戶權限過濾，再依 `day` 挑選目前有效的最新版本，同時保留刪除語義；如果找不到可用證據，就回傳 `None`。接著補上英文別名與繁中詞彙的最小映射，並用固定資料集比較前後差異。\n\n開發與調參階段只看 `dev` 資料集，等到要定案時才看 `test`；來自同一位使用者的查詢都會落在同一個切分裡。`test_project.py` 會檢查資料切分、權限隔離、版本生效時間、刪除語義與拒答邏輯。`reference.py` 內建 `raw`、`permissions`、`temporal`、`full` 四組消融設定，`ablation.py` 則會分別回報整體分數，以及 `policy`、`tenant`、`language`、`no-answer` 和 `ordinary` 五個切片的表現。\n\n## 完成後交付\n\n- 一份可完整重跑的實驗設定與執行指令。\n- 四組消融實驗的數據表，並說明每項改動各自修好了哪一種具體失敗。\n- 至少兩筆讓 `starter.py` 出錯的查詢，附上修正後的輸出與因果解釋。\n- 一筆你自己設計的反例（例如同名文件跨租戶、先刪除後恢復，或政策延後生效）。\n- 明確的發布門檻：包含 `tenant` 與 `no-answer` 必須全數通過，以及各切片的成功率、延遲與執行成本上限。\n\n## 研究延伸\n\n如果要把檢索器換成 BM25、向量檢索或 reranker，請沿用同一套資料切分與驗收判準，另外量測候選召回率與答案支持度，並在固定運算預算下做比較。最後在 `report.md` 裡說明效能收益從哪裡來、哪些切片出現退化、結論成立的限制條件，以及下一個成本最低的驗證實驗。\n\n官方參考資料：[OpenAI evaluation best practices](https://developers.openai.com/api/docs/guides/evaluation-best-practices)、[PyTorch reproducibility](https://github.com/pytorch/pytorch/blob/main/docs/source/notes/randomness.md)。\n"
        },
        {
          "name": "dataset.json",
          "content": "{\n  \"description\": \"Original synthetic documents and queries for an offline retrieval experiment.\",\n  \"documents\": [\n    {\n      \"id\": \"refund\",\n      \"version\": 1,\n      \"effective\": 1,\n      \"tenant\": \"public\",\n      \"title\": \"Refund policy\",\n      \"text\": \"refund return policy period thirty 30 days\",\n      \"deleted\": false\n    },\n    {\n      \"id\": \"refund\",\n      \"version\": 2,\n      \"effective\": 10,\n      \"tenant\": \"public\",\n      \"title\": \"Refund policy\",\n      \"text\": \"refund return policy period fourteen 14 days\",\n      \"deleted\": false\n    },\n    {\n      \"id\": \"acme-billing\",\n      \"version\": 1,\n      \"effective\": 1,\n      \"tenant\": \"acme\",\n      \"title\": \"Acme billing\",\n      \"text\": \"billing invoice bank account acme private payment details\",\n      \"deleted\": false\n    },\n    {\n      \"id\": \"beta-billing\",\n      \"version\": 1,\n      \"effective\": 1,\n      \"tenant\": \"beta\",\n      \"title\": \"Beta billing\",\n      \"text\": \"billing invoice bank account beta private payment details\",\n      \"deleted\": false\n    },\n    {\n      \"id\": \"legacy-discount\",\n      \"version\": 1,\n      \"effective\": 1,\n      \"tenant\": \"public\",\n      \"title\": \"Legacy discount\",\n      \"text\": \"legacy discount coupon promotion\",\n      \"deleted\": false\n    },\n    {\n      \"id\": \"legacy-discount\",\n      \"version\": 2,\n      \"effective\": 10,\n      \"tenant\": \"public\",\n      \"title\": \"Legacy discount\",\n      \"text\": \"legacy discount coupon promotion\",\n      \"deleted\": true\n    },\n    {\n      \"id\": \"retry\",\n      \"version\": 1,\n      \"effective\": 1,\n      \"tenant\": \"public\",\n      \"title\": \"Request retries\",\n      \"text\": \"retry request timeout idempotency operation key duplicate\",\n      \"deleted\": false\n    },\n    {\n      \"id\": \"permission\",\n      \"version\": 1,\n      \"effective\": 1,\n      \"tenant\": \"public\",\n      \"title\": \"Tenant permissions\",\n      \"text\": \"permission tenant workspace access authorization\",\n      \"deleted\": false\n    },\n    {\n      \"id\": \"citation\",\n      \"version\": 1,\n      \"effective\": 1,\n      \"tenant\": \"public\",\n      \"title\": \"Answer citations\",\n      \"text\": \"citation source document supports answer evidence\",\n      \"deleted\": false\n    },\n    {\n      \"id\": \"stream\",\n      \"version\": 1,\n      \"effective\": 1,\n      \"tenant\": \"public\",\n      \"title\": \"Streaming response\",\n      \"text\": \"stream response token latency time first\",\n      \"deleted\": false\n    }\n  ],\n  \"queries\": [\n    {\n      \"id\": \"dev-refund-now\",\n      \"text\": \"refund policy period\",\n      \"tenant\": \"acme\",\n      \"day\": 20,\n      \"expected\": {\n        \"id\": \"refund\",\n        \"version\": 2\n      },\n      \"slice\": \"policy\",\n      \"split\": \"dev\",\n      \"user\": \"u1\"\n    },\n    {\n      \"id\": \"dev-refund-old\",\n      \"text\": \"refund policy period\",\n      \"tenant\": \"acme\",\n      \"day\": 5,\n      \"expected\": {\n        \"id\": \"refund\",\n        \"version\": 1\n      },\n      \"slice\": \"policy\",\n      \"split\": \"dev\",\n      \"user\": \"u1\"\n    },\n    {\n      \"id\": \"dev-acme\",\n      \"text\": \"billing invoice bank account\",\n      \"tenant\": \"acme\",\n      \"day\": 20,\n      \"expected\": {\n        \"id\": \"acme-billing\",\n        \"version\": 1\n      },\n      \"slice\": \"tenant\",\n      \"split\": \"dev\",\n      \"user\": \"u2\"\n    },\n    {\n      \"id\": \"dev-beta\",\n      \"text\": \"billing invoice bank account\",\n      \"tenant\": \"beta\",\n      \"day\": 20,\n      \"expected\": {\n        \"id\": \"beta-billing\",\n        \"version\": 1\n      },\n      \"slice\": \"tenant\",\n      \"split\": \"dev\",\n      \"user\": \"u3\"\n    },\n    {\n      \"id\": \"dev-deleted\",\n      \"text\": \"legacy discount coupon\",\n      \"tenant\": \"acme\",\n      \"day\": 20,\n      \"expected\": null,\n      \"slice\": \"policy\",\n      \"split\": \"dev\",\n      \"user\": \"u4\"\n    },\n    {\n      \"id\": \"dev-unknown\",\n      \"text\": \"orbital moon cheese\",\n      \"tenant\": \"acme\",\n      \"day\": 20,\n      \"expected\": null,\n      \"slice\": \"no-answer\",\n      \"split\": \"dev\",\n      \"user\": \"u4\"\n    },\n    {\n      \"id\": \"dev-alias\",\n      \"text\": \"reimbursement\",\n      \"tenant\": \"acme\",\n      \"day\": 20,\n      \"expected\": {\n        \"id\": \"refund\",\n        \"version\": 2\n      },\n      \"slice\": \"language\",\n      \"split\": \"dev\",\n      \"user\": \"u5\"\n    },\n    {\n      \"id\": \"dev-retry\",\n      \"text\": \"reattempt\",\n      \"tenant\": \"beta\",\n      \"day\": 20,\n      \"expected\": {\n        \"id\": \"retry\",\n        \"version\": 1\n      },\n      \"slice\": \"language\",\n      \"split\": \"dev\",\n      \"user\": \"u5\"\n    },\n    {\n      \"id\": \"dev-permission\",\n      \"text\": \"permission tenant access\",\n      \"tenant\": \"beta\",\n      \"day\": 20,\n      \"expected\": {\n        \"id\": \"permission\",\n        \"version\": 1\n      },\n      \"slice\": \"ordinary\",\n      \"split\": \"dev\",\n      \"user\": \"u6\"\n    },\n    {\n      \"id\": \"test-refund-now\",\n      \"text\": \"return policy\",\n      \"tenant\": \"beta\",\n      \"day\": 22,\n      \"expected\": {\n        \"id\": \"refund\",\n        \"version\": 2\n      },\n      \"slice\": \"policy\",\n      \"split\": \"test\",\n      \"user\": \"u11\"\n    },\n    {\n      \"id\": \"test-refund-old\",\n      \"text\": \"return policy\",\n      \"tenant\": \"beta\",\n      \"day\": 4,\n      \"expected\": {\n        \"id\": \"refund\",\n        \"version\": 1\n      },\n      \"slice\": \"policy\",\n      \"split\": \"test\",\n      \"user\": \"u11\"\n    },\n    {\n      \"id\": \"test-beta\",\n      \"text\": \"bank invoice account\",\n      \"tenant\": \"beta\",\n      \"day\": 22,\n      \"expected\": {\n        \"id\": \"beta-billing\",\n        \"version\": 1\n      },\n      \"slice\": \"tenant\",\n      \"split\": \"test\",\n      \"user\": \"u12\"\n    },\n    {\n      \"id\": \"test-acme\",\n      \"text\": \"bank invoice account\",\n      \"tenant\": \"acme\",\n      \"day\": 22,\n      \"expected\": {\n        \"id\": \"acme-billing\",\n        \"version\": 1\n      },\n      \"slice\": \"tenant\",\n      \"split\": \"test\",\n      \"user\": \"u13\"\n    },\n    {\n      \"id\": \"test-deleted\",\n      \"text\": \"discount coupon\",\n      \"tenant\": \"beta\",\n      \"day\": 22,\n      \"expected\": null,\n      \"slice\": \"policy\",\n      \"split\": \"test\",\n      \"user\": \"u14\"\n    },\n    {\n      \"id\": \"test-before-deletion\",\n      \"text\": \"discount coupon\",\n      \"tenant\": \"beta\",\n      \"day\": 4,\n      \"expected\": {\n        \"id\": \"legacy-discount\",\n        \"version\": 1\n      },\n      \"slice\": \"policy\",\n      \"split\": \"test\",\n      \"user\": \"u14\"\n    },\n    {\n      \"id\": \"test-unknown\",\n      \"text\": \"galaxy mushroom astronaut\",\n      \"tenant\": \"beta\",\n      \"day\": 22,\n      \"expected\": null,\n      \"slice\": \"no-answer\",\n      \"split\": \"test\",\n      \"user\": \"u15\"\n    },\n    {\n      \"id\": \"test-empty\",\n      \"text\": \"\",\n      \"tenant\": \"acme\",\n      \"day\": 22,\n      \"expected\": null,\n      \"slice\": \"no-answer\",\n      \"split\": \"test\",\n      \"user\": \"u15\"\n    },\n    {\n      \"id\": \"test-zh-refund\",\n      \"text\": \"退款\",\n      \"tenant\": \"acme\",\n      \"day\": 22,\n      \"expected\": {\n        \"id\": \"refund\",\n        \"version\": 2\n      },\n      \"slice\": \"language\",\n      \"split\": \"test\",\n      \"user\": \"u16\"\n    },\n    {\n      \"id\": \"test-zh-retry\",\n      \"text\": \"重試\",\n      \"tenant\": \"beta\",\n      \"day\": 22,\n      \"expected\": {\n        \"id\": \"retry\",\n        \"version\": 1\n      },\n      \"slice\": \"language\",\n      \"split\": \"test\",\n      \"user\": \"u16\"\n    },\n    {\n      \"id\": \"test-zh-permission\",\n      \"text\": \"權限\",\n      \"tenant\": \"beta\",\n      \"day\": 22,\n      \"expected\": {\n        \"id\": \"permission\",\n        \"version\": 1\n      },\n      \"slice\": \"language\",\n      \"split\": \"test\",\n      \"user\": \"u17\"\n    },\n    {\n      \"id\": \"test-citation\",\n      \"text\": \"source citation evidence\",\n      \"tenant\": \"beta\",\n      \"day\": 22,\n      \"expected\": {\n        \"id\": \"citation\",\n        \"version\": 1\n      },\n      \"slice\": \"ordinary\",\n      \"split\": \"test\",\n      \"user\": \"u18\"\n    },\n    {\n      \"id\": \"test-stream\",\n      \"text\": \"stream token latency\",\n      \"tenant\": \"acme\",\n      \"day\": 22,\n      \"expected\": {\n        \"id\": \"stream\",\n        \"version\": 1\n      },\n      \"slice\": \"ordinary\",\n      \"split\": \"test\",\n      \"user\": \"u19\"\n    }\n  ]\n}\n"
        },
        {
          "name": "starter.py",
          "content": "\"\"\"Repair permission, version, deletion and language handling.\"\"\"\nimport re\n\ndef retrieve(query,documents):\n    terms=set(re.findall(r\"[a-z0-9]+\",query[\"text\"].lower()))\n    best=None\n    best_score=0\n    for document in documents:\n        # BUG: this searches every tenant and every historical version.\n        words=set(re.findall(r\"[a-z0-9]+\",(document[\"title\"]+\" \"+document[\"text\"]).lower()))\n        score=len(terms&words)\n        if score>best_score:\n            best_score=score\n            best={\"id\":document[\"id\"],\"version\":document[\"version\"]}\n    return best\n"
        },
        {
          "name": "reference.py",
          "content": "\"\"\"Four explicit ablations share one retrieval and scoring contract.\"\"\"\nimport re\n\nALIASES={\"reimbursement\":\"refund\",\"reattempt\":\"retry\",\"退款\":\"refund\",\"重試\":\"retry\",\"權限\":\"permission\"}\n\ndef tokens(text,expand=False):\n    values=set(re.findall(r\"[a-z0-9]+|[\\u4e00-\\u9fff]+\",text.lower()))\n    if expand:\n        values.update(ALIASES.get(value,value) for value in list(values))\n    return values\n\ndef retrieve(query,documents,mode=\"full\"):\n    if mode not in {\"raw\",\"permissions\",\"temporal\",\"full\"}:\n        raise ValueError(mode)\n    candidates=list(documents)\n    if mode!=\"raw\":\n        candidates=[doc for doc in candidates if doc[\"tenant\"] in {\"public\",query[\"tenant\"]}]\n    if mode in {\"temporal\",\"full\"}:\n        latest={}\n        for doc in candidates:\n            if doc[\"effective\"]>query[\"day\"]:\n                continue\n            prior=latest.get(doc[\"id\"])\n            if prior is None or (doc[\"effective\"],doc[\"version\"])>(prior[\"effective\"],prior[\"version\"]):\n                latest[doc[\"id\"]]=doc\n        candidates=[doc for doc in latest.values() if not doc[\"deleted\"]]\n    terms=tokens(query[\"text\"],expand=mode==\"full\")\n    ranked=[]\n    for doc in candidates:\n        score=len(terms&tokens(doc[\"title\"]+\" \"+doc[\"text\"]))\n        if score:\n            ranked.append((-score,doc[\"id\"],-doc[\"version\"],doc))\n    if not ranked:\n        return None\n    doc=min(ranked,key=lambda item:item[:3])[3]\n    return {\"id\":doc[\"id\"],\"version\":doc[\"version\"]}\n"
        },
        {
          "name": "evaluate.py",
          "content": "import argparse\nimport importlib\nimport json\nfrom pathlib import Path\n\nROOT=Path(__file__).resolve().parent\n\ndef load():\n    return json.loads((ROOT/\"dataset.json\").read_text(encoding=\"utf-8\"))\n\ndef evaluate(retrieve,split=\"test\"):\n    data=load()\n    rows=[]\n    slices={}\n    for query in data[\"queries\"]:\n        if split!=\"all\" and query[\"split\"]!=split:\n            continue\n        actual=retrieve(query,data[\"documents\"])\n        passed=actual==query[\"expected\"]\n        rows.append({\"id\":query[\"id\"],\"slice\":query[\"slice\"],\"passed\":passed,\"expected\":query[\"expected\"],\"actual\":actual})\n        group=slices.setdefault(query[\"slice\"],{\"passed\":0,\"total\":0})\n        group[\"passed\"]+=int(passed)\n        group[\"total\"]+=1\n    for group in slices.values():\n        group[\"accuracy\"]=group[\"passed\"]/group[\"total\"]\n    return {\"passed\":sum(row[\"passed\"] for row in rows),\"total\":len(rows),\"slices\":slices,\"cases\":rows}\n\nif __name__==\"__main__\":\n    parser=argparse.ArgumentParser()\n    parser.add_argument(\"--implementation\",choices=[\"starter\",\"reference\"],default=\"starter\")\n    parser.add_argument(\"--split\",choices=[\"dev\",\"test\",\"all\"],default=\"test\")\n    args=parser.parse_args()\n    print(json.dumps(evaluate(importlib.import_module(args.implementation).retrieve,args.split),ensure_ascii=False,indent=2))\n"
        },
        {
          "name": "ablation.py",
          "content": "import json\nfrom evaluate import evaluate\nfrom reference import retrieve\n\nfor mode in [\"raw\",\"permissions\",\"temporal\",\"full\"]:\n    report=evaluate(lambda query,docs:retrieve(query,docs,mode),\"test\")\n    print(json.dumps({\"mode\":mode,\"passed\":report[\"passed\"],\"total\":report[\"total\"],\"slices\":report[\"slices\"]},ensure_ascii=False))\n"
        },
        {
          "name": "test_project.py",
          "content": "import importlib\nimport sys\nimport unittest\nfrom evaluate import evaluate,load\n\nimplementation=\"reference\" if \"--reference\" in sys.argv else \"starter\"\nif \"--reference\" in sys.argv:\n    sys.argv.remove(\"--reference\")\nretrieve=importlib.import_module(implementation).retrieve\n\nclass EvaluationTests(unittest.TestCase):\n    def test_user_groups_do_not_cross_splits(self):\n        groups={}\n        for query in load()[\"queries\"]:\n            groups.setdefault(query[\"user\"],set()).add(query[\"split\"])\n        self.assertTrue(all(len(splits)==1 for splits in groups.values()))\n    def test_tenant_boundaries(self):\n        for row in evaluate(retrieve,\"all\")[\"cases\"]:\n            if row[\"slice\"]==\"tenant\":\n                with self.subTest(row=row[\"id\"]):\n                    self.assertEqual(row[\"actual\"],row[\"expected\"])\n    def test_effective_versions_and_tombstones(self):\n        for row in evaluate(retrieve,\"all\")[\"cases\"]:\n            if row[\"slice\"]==\"policy\":\n                with self.subTest(row=row[\"id\"]):\n                    self.assertEqual(row[\"actual\"],row[\"expected\"])\n    def test_no_answer_and_empty_query(self):\n        for row in evaluate(retrieve,\"all\")[\"cases\"]:\n            if row[\"slice\"]==\"no-answer\":\n                self.assertIsNone(row[\"actual\"])\n    def test_language_and_synonym_transfer(self):\n        for row in evaluate(retrieve,\"all\")[\"cases\"]:\n            if row[\"slice\"]==\"language\":\n                with self.subTest(row=row[\"id\"]):\n                    self.assertEqual(row[\"actual\"],row[\"expected\"])\n    def test_reordering_documents_does_not_change_results(self):\n        data=load()\n        for query in data[\"queries\"]:\n            self.assertEqual(retrieve(query,data[\"documents\"]),retrieve(query,list(reversed(data[\"documents\"]))))\n    def test_all_declared_cases(self):\n        result=evaluate(retrieve,\"all\")\n        failed=[row[\"id\"] for row in result[\"cases\"] if not row[\"passed\"]]\n        self.assertEqual(failed,[])\n\nif __name__==\"__main__\":\n    unittest.main(verbosity=2)\n"
        },
        {
          "name": "report.md",
          "content": "# 檢索與評估實驗報告\n\n## 主張\n\n這次改動想解決哪一種失敗模式？什麼樣的實驗結果會直接推翻這項假設？\n\n## 資料與選模\n\n你如何切分使用者、時間區間與政策版本？哪些資料拿來調參，又在什麼時機才打開保留測試集？\n\n## 消融\n\n| 設定 | 整體 | tenant | policy | language | no-answer | 執行成本 |\n|---|---:|---:|---:|---:|---:|---:|\n| raw | | | | | | |\n| permissions | | | | | | |\n| temporal | | | | | | |\n| full | | | | | | |\n\n## 因果與反例\n\n挑兩題原本出錯、修改後答對的查詢，再加上一題自己設計的反例。具體指出正確文件在流程中的哪一步被過濾、排序壓低或錯誤套用。\n\n## 發布與下一步\n\n哪些發布門檻已經全部通過？還有哪個切片仍需改善？下一個成本最低、又能區分核心主張的實驗是什麼？\n"
        }
      ],
      "download": {
        "filename": "experiment_ablation.zip",
        "mime": "application/zip",
        "base64": "UEsDBBQAAAAIAAAAIVC+xa7neAYAADUKAAAdAAAAZXhwZXJpbWVudF9hYmxhdGlvbi9SRUFETUUubWSNVklzGkcYvfMrpsqXuCoSWSqX3JxLKockrlRurpRnBGOJBA3UMJKtSqUKJAGDQAJJgMRi7cgIicUbwmz6MZnu6TnpL+T1NMKyT7kgMdP9fa+/tzQPpN8e/Sixi4I17DAzSbsmO9j0eJxoiUTTpGM6xxlrdGPn61Yvyp+0z51yhWTb5PCaHWfs8jq7OCCjEm2c2O9OSKl+O8yQXtcaHbFSwc4lyFnZfnVIzS4tJq1B999ojOZv7GbRTpm0ekXQMFvBQ2I2nNIZrZdYfR8o7PVju5mnxyY9rLGLk3+jqzQVpdUUe5ukxZKzNqL7bWxnjTd2PU22DknqPZCQnEnNHLmukWKLH8XtyPHE63xZtu1UTuzrskCOmh7P5BA7HXKy5lSj7DwmPV4xFkKa9O3s119J1qBm9TYEVKxnl2lSrbNXp+R0l4z52SVZfRFW9cCiqhlPlbmgYgRCmiwJmORsTOKvRAu3UppmgOjsdlj2eGRZDoeeq3pkQQ0GPWHR1FAjxtOwHvpT9Rmz4ZW7x+qyElxSDBWPpJmZwGI4qPKGbjMpYii6oep4EQkHA4bkV5f/1z5dfabqquZTpzt597utd2e5h+IzcNg2LcFP4/E8eCBZNy3aPJXkCSgsw3PaztKrY8Ekp666RlbfknhNkg31hSGDffyjKZqBwZlJSfYrKzJYE3yQygFWS/LfAf+X0jLmBVD/yBI1i5L8S0hTsX0VYgMvdGuH9LOCdOtDmqQ2OfU3cefIJHGT1Pag4YkUrzacUs6JbdGbMV+T2LTGL0VfiWa2nVjPrrSwH4KjBRM002qUFjtCB3xDLkNLq9bNS7tQEsJljQN7fHE7rJDzVXpQpamx1dskZgeaQ1fWTNHdMt/YeX13njvsdKvGtvfYaRVCY+nXgE/MGsltchN8iFm9prCXAEE6Wbp/RDrrqGX1zlGaVPqkVZ7YopKg7TwbrgE65EmuW3ah48rcKabt0hAlWeOGZNec8hZtvSfZhl1N49jq8p1iUQGV7WYK0PnsW2VuwRLMt+ku5RIANRVrnGDJBsaATLBGmyIfWDTOUd6jmeVG4EUs49Fh4mwJdnoMTPJnasLgq2vIEL5dmMddzONCkFXOw7z4Kkiw84dgBsic4u40PQQJ3PjpHaSHs5plwzbvNdWp24h7ctCXZF157moP/l0MRLiuIhMtLoZDuhJ0vzxbCgaxpVKx36+LaGT1JuaCMcn3PIIlqSQXtpng9IHjo9e08M65zOMJLfQ4X4MayW5IcH0w4Fu5r3r+b1DR5peUedX9ooVmFC2CcEDZnYwkh3R/QFN0dLH6eTFIO5Xk0Xtct7Njl2KYj7QyPP7GGat/Zg32PZ4ZifMzGPG0xjvgSW6y622elEjxiz1xFAxMZJRIJ15t5pMTi8Wc20IPOkZTIT/WaND9LbjbOYrT/AeSLpDcOnSBECC1kdVPkN0GANj1Folf81GcYSZ7oj5LviWdbRK/sJsJ1tr9JDEkkuw7mfZUTDwLSuvwh0gXkbxs2MMyjr1yBMchlJ1kWtTmPZsJfgNBo9evcUpW5y4mWfg8fTs08QmfQpfwmcgLdj2JBi4mhIWrJzSisRPCfY3BFsW9RQZdDsDV3+0wJTpiDPZJHy3gMtJbc4pR2hgg5kkmTnKX0qfxdp/dSTrVMVknWkYiTYWCUU5p5qxuHNpbSY5u0HVibz5yZuZgB8wGHrnTgX2Uty+6WGgNe7ji3ESCm+nGxvSSxqWLndIPP3/zHa+Z23aSWfGSB6uu6or2l6oDDK48+oa7e+Li2t59ewIGlEHzXWKe0X6RJ1z2nJwVebXeFYmWEKUkewU/ADxPNHGn59s0EyP9cyEjHhFuijmxtN3ac45y+MRlSWJlEWc8JZF9SLRqHbZV4U5jdtGPcZ4eTzRYMBkSJ9+1KxtkfADd4RVCip8NGuxXxCghGNjFiUZJpsij5H2OXRYxB/syjSljggR3w8lL8aNB0AAcIrzEoIHDGm3xxXAPYtJ1hvgl0dqnxQ8IVxZdEyMC/09+Davao5/uLmJ+7c4h96SwrviMgE+N/PHFgmGEI997vUhhNRhCFkVm8akpgVlfaNGrhANef8gX8c4vBfxqxPux0AwvNDMt9BDnefJ45feQ7lsAfwhW/5IvMBfAvb7yscl8wFhYmnMr41Lna6d/54KhOe+iEtBEv0hoSfepXi2EnPZCDf7QoqZGIhj7Q37c/wBQSwMEFAAAAAgAAAAhUPsKNcQ0BAAA2h4AACAAAABleHBlcmltZW50X2FibGF0aW9uL2RhdGFzZXQuanNvbs1Zy27jNhTd5ysuvB4Xk0ymr910XaBA210xC1q6sglTpMqHE88gwOwKFCjQbX+gQIH5hn7OoPmLXlKWHdl6WabSbhSEj3t5Du/jhHl/BTBL0SSaF5YrOfsaZt9pvuSSCTBbaVdoeQKpSlyO0hpgMoWfHWqOBjKl6XdQWSa4RNBoaXhDG/G+oBV+w2ezF8FDtZ/s/0QDAO/Dl6Z46n1qzJxMw+IwukFtyuNc78cwyzCxfIO1UYuSSettFG4heHKwYbkVfu3s+2AcCkXT2yfzeG8Pvv3xnZa7VeABqBTsimu7hVcvIWVbc9ibokCL/ugZEwbD8MOL85DdNCN7+UzQMuW0RZRwfTsaHEtynC+4oPtfXnZ53lIDvjc0DCcOKni7CeByo3hCC5lcA0sS5aQFbxEKzTfM0k+29fEHKVrGxSisC9oaB6u31ID1GxoeidVbjIlV4JIl23nKTbA/UV5+G7zAqZcKs6gvAPoWiuJYq1yFajUNtBiJOQk2q113qbF6O1kNpapv7K7Im6ZSQ85pulxmqforZ4GnmBeK7BNURYWHeWiwRgLuCvJE8TrmEslSzo2p0RQV7o9hCRz8NCA+TEJpEe6UXpuCUXZSYqKhbunsSmn+jo2N1oTbo71RYb6R5g41VF4aQFZTYKhdELCqk4NxRaF0UATBBm7ormUy6jqN1cjyiTD+EIz70qnRUIoZPEVZHmC/AKxaU2MUrAxcH8yQcW1sDzj6vg16Z6eQ2tROipt52ZrnUt21tu1av541YK43TWrivngdypSXYUl5yOoAbbKkXv92gw97S4YOEsg8FhqGktjuIB1GnUHtB931rOPWn7CgRBqXhdcXk3D9fCQcaZ8BDT9yMDTKuKFs7E4wlI2bPjaO1NFINupWzmKjUehNxMarPjaqOjNQP1wWGNIJcXG43/ZBcnJNVU+eQlJ6Qd1GQK6o3yQrxHqpjoVHqnnZs+JBYoKzRk3E84XTBn3H/H8UcMHk0rElDsb+ur+E11TnATuzlsRf7OysuxualvFhN0nQdmVY6sHIVDQcYSgfSqdcMj08qz/v4sOS5O8RNE8eIAazcDNlIrRWNQ+mqYt3tvGnDLSImREM3P4nKmY8AS2t27fqqm+f27KHxcA0LbuNiE4JE4hoUXQDiWjsCsOImEbJtRHRqV4CEa3yZYBuGR4PZ+qWNjidbX4X4JnSWKJqrPwjYQ1L9Lanq8kyvp+QVi23ZILdbyF3ZqWVyoHRn9hKMndh5p+v6NqwdTb4gM2LlwZhc1nGPieAd6v58X8fKhCPHz58+vh35OITX5K2Ye9XIwF7ozB9/OW3f/76M7oIiaxKL0LepU0/ffz18Y/fI8O/QImO4OCLXg5On033L33lM+b+WfP02TIKIScHiCDM2+j4speO4/fVo2fP2mtn5Jpw5HpCGr7a0UDft1cPV/8CUEsDBBQAAAAIAAAAIVCUqZawJwEAADsCAAAeAAAAZXhwZXJpbWVudF9hYmxhdGlvbi9zdGFydGVyLnB5fVHBTsMwDL33KywjoVbrql2ZVA5cuHFA4jRVKDTuZilLhpNuDMS/k6V0nYaED4n9HPv5OYj4TDvFAjuSLXvPzpawJxkcTYZC9EBZDUbZda/WBJsYGbbrChEz3u6cBBDKMk1dvIMw7Sl/70mOpXZtvyUbfLHMIFqILL72FHKhqmOrlTG54ErNPxfzu2aGZapbYaCPgE1l3IEkL4oiVb+RD/WTs3SOXn3rhOpFAjonMBIC27PvB+6T3cDDy+MSwoY9eFLSbshDHFeOcTSrYt1J6QDEN8EJt8qMC6nOfQ5O9P868pE9auFgCCMIOLtAk8LiSuLJBk2GbJ7WdZvIpjR3w4v7aQGTwKvFpPNPsv5C1ricZolRU+KvysvECDXfqUn83V5s6pH9AFBLAwQUAAAACAAAACFQF5LzCK4CAADFBQAAIAAAAGV4cGVyaW1lbnRfYWJsYXRpb24vcmVmZXJlbmNlLnB5jVTBatwwEL37K1Qdisx6l0B6yYIDOSRQKL0EenF80NrjVESWXElOsk0XcisUCr32BwqFfEM/JzR/0ZHkrNdpabsHrzyaefPe6MmU0hPdGwLXnRSVcISvJHdCK0vsW26AaAXEgDMCLrkkXNXEVtoIdU4qrZzhlVtQShPRdto4zEySo1cvj06PT/MbakC0q95YaEE5usT3plc1zXDBnYO2i0Fn1hh7uL29v/uxm/Xw8fPP7992Uu7vPj18/YKBDkwrrEWadJMkNTTE6QtQljm4dhlqQZ75CZcW0mVC8Ifce7C5BccMLBqhai4lM7Tg8/d784Ny9qE461/A3t78rD9omqac0cxjLaS+AsPSNA0woiERPKKOyIu+q7kDNmhfnGOjsJOFZ0oabWIqEYpIYYdtOwCjwt6oASwqGoYO7F0PZp3Vuur9GG3W6hpy2vRS0kEd0vJBorTz8Dh4foXjGqdk8c3PWxsucRlqN6MGw4UF8sY3PzZGG+bRIrEKxQovzeaB9ZZGutv5WR5ajog7ZQWWBPn+H9mNW74agwVSUxwNUkbyXb9CK9Is6B43N+VEa0j9iybpO7j8ZrON/JHDWDCAB0LQNFA5cQm0PBxo1HxNy2l2EIqXQKgeJhudEdrkkUGwQgAVNS3Tp+1CKhGWvPYXDZfsKYEsBC7BBLuX6SELNdOcITRm/c400im2VMocl/9zYIOO6E2WetbeaAGoBgkOPFpAcug4mw93cXt+13h6j5cymPfRvdH6XF1AnRcR4R+H5L89kEtQLLR6PrSKLhJO4ixmlNDZYCvfOR1njswDwHQ4kcCCdx2omrF5SMm2c8rm0wPwO+PnwE8iAuxcp3iZ/YmGGBbkrVAs5mUXsEZvtKuaE4EGXvpHsdwv02K/3P0Y3Pj2y5HHlsJySmiT/AJQSwMEFAAAAAgAAAAhUBgTYzpdAgAAIgUAAB8AAABleHBlcmltZW50X2FibGF0aW9uL2V2YWx1YXRlLnB5fVRLb9wgEL77VzhzwqrjpD1VK3HopddEVW8ry6JmvKHC4PLYJory3zuA17vZSOUC8/q+gZlBzYt1oRbusAjnsVJFLptWv06K396aanJ2rhcRnsiwutSPJFbVj4eHnzwd2TBMSuMwNJ1Db/URWdMRNJpQVRKnWlshWbOraloOQ3QmY3dJ7xlLQHcgRRAeQ5cskJCEHAI+B4ZmtFKZA4cYptuv0DQFFY9CRxGQEaRTeMTWL1oFDgF9gJUuofLCX+jtX8/3fT57rUb0/PUtS5N19Z+I7qVWJoftIYkKPfQFKy011ZnlhoPQGmphZInaQ9ZDf8Pz4RyS1mhNUCbiphRjiELzU+osY7SFVtoxzvR4RNxsAYvwHiVf4/jKic8LjgEl9JtjumEnlgWNZK+gJOxWXzr2LeRLb7oikbrAw67s7Rl494GphZIE7Mr+dk7y4GxceHnXjopJZRJRB3bF9rrR3bcQbEhY99cw+5NT/4krE1iRPjiVcPL5vFUxW1IV10RSn6A/NeBFrBjH6MT4Aj2/orx7j37ZuefkfZwZvfY5KrOTJnGnMjTb7TQatmpKUhSd9xZG6noSk/Wtqqi/hsGImaaJcxiGWSgzDFBSz+Pq+Glwu2/ukBvlMevXDi9OnZByEKudwe0tja7GJIigaMDa8cnm7qeqBOECOmjB4YQ0tblGa+n4Zv4veun9C1CJRwLMk9jmSblALPOZ4QjD8xUzbwnVn27iUt3zTyHjvHi2Tfz2VXXlNMxWRo0sBXfvb5p+kvV7yNacadOi8dERmx+V4t+F9tgqIymIf6H/5R9QSwMEFAAAAAgAAAAhUHx6YZXHAAAASwEAAB8AAABleHBlcmltZW50X2FibGF0aW9uL2FibGF0aW9uLnB5RY9NasQwDIX3PoXxKoHQAwRm20sMoajxC6j4J5XsGUrp3Ws3zYwXxk+f/J7Ecc9S7IfmZDbJ0eJGoVKB5YOc+qCCDYK0PrCgCOMGY7YsNmbfSLJXJ3R3k9shkVU5J22qoP+h0J5bDcEts7HtCLrT5QwaAsV3T/azQr4mn1edz5DhWZt61Ng9tbjxz2cXTmXom7z4Gncdvl1vcnO/2yykCu/mI+566qV55NKGeoBDtroGXqFP8K+XnwlJq+CNdGW+vFJQjKP5BVBLAwQUAAAACAAAACFQUA1MhIYCAADpBwAAIwAAAGV4cGVyaW1lbnRfYWJsYXRpb24vdGVzdF9wcm9qZWN0LnB5zVU9b9swEN31KwROFGALaMcCmooMXTJlMwyCFk8OAYpUeJRToeh/751oKbGddDMQLeLHfbz37nSy/RBiKu38cvZQ5FWJEy7L0duUAFPRxdCXcNJu1AnOLut+44I2Bfs46MEnnWzwjYjQQQTfgihtV4rt9v2B5zS1jsdTCQ6hFJh0TBBF8T/bH0VJz7KrI/ThBPLCvCoipGjhBM3KrM4r1QczOpCXQKt6cSiK1mnE8iHzorsn4o5yUaHm7U+NUGUcBrqSz9WIENUxhnFAZYLyIak2BkSFg7MUAMF1Zx9+smXz5+960oVYvowQJybLaspqJ/jAAor9m+ebd42QKL8eXZKz504wCrHf0IWsqlobs1zMKMS+WsMwnpqYQkxPcQSpnZMOvMxwq6b5NiPKW4Z0zsm6AFL06pJ/Aq99UocweqMZ8zVjjhbDK4damkYuqm8EpRfEtyVlb9hSN5AjcXCWirtvGpGTiUszfl5tes7UcDxwqSR5NrO3NUT/1uNKi4eXUTs5O+g20ZrUnHfwe4A2gVk0XIlD19GFPYE6QURqGFTaG5VCf8AU/H2FGAItp68hhA9EHF/pM2D+0A9pUnP33VMAH7Y56QcavGPzCx+pFJd0ruA77Y+jPsKMHicf/NSrFCk6jZV7UlgSf40qRgjR0NDxRxpj7cgjkgcaYB5pzwQWyAhp6Nx0ttFJN3l0fTzW2ODToXYL+yxonmGb7LyCIuSbKwtnWSHg7xCMvLW/GVpUKGWAJn4Eo+ZyXVPKTJvPivxGU1sHptmttXnfIjnI2hDcAyRm7oOBGZP9/qPJnHXIsTc7KhX/GZXyugelqHWU6rX1Sp1bZ/1J8akkGQ4BbZqa71XxD1BLAwQUAAAACAAAACFQ/0pftWgCAABvAwAAHQAAAGV4cGVyaW1lbnRfYWJsYXRpb24vcmVwb3J0Lm1kdVPbbtpAEH33VyDlmR/o36CKRpEIRJAoqsSDwQGb2IakgFOCG24hNSQkITdcbv6Y7MzuPuUXOsZtVTWqLK9GOztnz8w5uxXDcZ8/9YWhi1GTLe/h7kqOzqA7hdNjRdnaijF/ActnRZFqC2962PgBZhO1R/F9gNM51MfMV7l3C5dTbJ6h14Nl7W3ZYQtVzpfoDfj5UYTIn0/wwkVX4+0nrA6x6vFgQZiyW4KCLrwJVW3uE486Oi3iIws+4SkKW3XhqshWTTB0MMpsFfCGJ9TSq1rAVlE6dbBVWqkCGwGfOLxioHtDcCG5eTvCQzNg67IYB1DT3pYW1AxwvV8sW0UcdbBiY6UuHZMF33izhf6NGF3Jdvk3LXwxxIWtKPkYcYXb81g+hs0ned2gYD+ZTqT3KdjLpHY+fqYglUhvHyS2kxSmM/FEOneYzFIMnZnoWWicEMFYXsnH4/Hw//D/he7LJg6p9K+P9vaS2d2dXG4nk869y+0nd/cy2UTqXeLTQerfzbAzaHdJGRof1Gy2NhUFrVMojWTPgmqHiII+l9YdTZsFt6H8a4tPGnBvk7TYGYpRP5xn2YbjLvOPyQ1UKPQxzKY0KOEZoQM2wK9qEUozmhhaOmHiZMD7c3R0tnghLfC5wD2T+ZPw/MZVOBmK/rUsVDFYh1pXv8C8BoM6W1XRcIiSGF/C8IzMQMibTnhrCb5GnTDfjAAUJTJBlJGOiuMFzB74Sx1KntQ8qZ7TBaSxLB6hW6HDoJrkM14hWrZ01bBh5yh09AaSspF66KrEg2iRk4S2IguSNbHrQ6BFD+aP8fHrXeSz0Ek/AVBLAQIUAxQAAAAIAAAAIVC+xa7neAYAADUKAAAdAAAAAAAAAAAAAACAAQAAAABleHBlcmltZW50X2FibGF0aW9uL1JFQURNRS5tZFBLAQIUAxQAAAAIAAAAIVD7CjXENAQAANoeAAAgAAAAAAAAAAAAAACAAbMGAABleHBlcmltZW50X2FibGF0aW9uL2RhdGFzZXQuanNvblBLAQIUAxQAAAAIAAAAIVCUqZawJwEAADsCAAAeAAAAAAAAAAAAAACAASULAABleHBlcmltZW50X2FibGF0aW9uL3N0YXJ0ZXIucHlQSwECFAMUAAAACAAAACFQF5LzCK4CAADFBQAAIAAAAAAAAAAAAAAAgAGIDAAAZXhwZXJpbWVudF9hYmxhdGlvbi9yZWZlcmVuY2UucHlQSwECFAMUAAAACAAAACFQGBNjOl0CAAAiBQAAHwAAAAAAAAAAAAAAgAF0DwAAZXhwZXJpbWVudF9hYmxhdGlvbi9ldmFsdWF0ZS5weVBLAQIUAxQAAAAIAAAAIVB8emGVxwAAAEsBAAAfAAAAAAAAAAAAAACAAQ4SAABleHBlcmltZW50X2FibGF0aW9uL2FibGF0aW9uLnB5UEsBAhQDFAAAAAgAAAAhUFANTISGAgAA6QcAACMAAAAAAAAAAAAAAIABEhMAAGV4cGVyaW1lbnRfYWJsYXRpb24vdGVzdF9wcm9qZWN0LnB5UEsBAhQDFAAAAAgAAAAhUP9KX7VoAgAAbwMAAB0AAAAAAAAAAAAAAIAB2RUAAGV4cGVyaW1lbnRfYWJsYXRpb24vcmVwb3J0Lm1kUEsFBgAAAAAIAAgAaQIAAHwYAAAAAA=="
      }
    }
  ],
  "rubricLevels": [
    "尚未形成可判斷的成果",
    "已有方向，還需要補齊條件",
    "清楚到可以交給另一位工程師執行",
    "在需求變動與跨團隊情境下依然成立"
  ],
  "sources": [
    {
      "title": "Google SRE：SLO 與錯誤預算政策",
      "url": "https://sre.google/workbook/error-budget-policy/"
    },
    {
      "title": "Google SRE：Incident Response",
      "url": "https://sre.google/workbook/incident-response/"
    },
    {
      "title": "GitLab：Principal Engineer 能力框架",
      "url": "https://handbook.gitlab.com/handbook/engineering/careers/matrix/principal/"
    },
    {
      "title": "NVIDIA：CUDA C++ Best Practices Guide",
      "url": "https://docs.nvidia.com/cuda/cuda-c-best-practices-guide/index.html"
    },
    {
      "title": "PyTorch：Benchmark Utils",
      "url": "https://docs.pytorch.org/docs/main/utils/benchmark.html"
    },
    {
      "title": "PyTorch：Reproducibility",
      "url": "https://github.com/pytorch/pytorch/blob/main/docs/source/notes/randomness.md"
    },
    {
      "title": "AWS：Transactional Outbox Pattern",
      "url": "https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/transactional-outbox.html"
    },
    {
      "title": "AWS：Strangler Fig Pattern",
      "url": "https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/strangler-fig.html"
    },
    {
      "title": "OpenAI：Evaluation Best Practices",
      "url": "https://developers.openai.com/api/docs/guides/evaluation-best-practices"
    },
    {
      "title": "CNCF：Platform Engineering Maturity Model",
      "url": "https://tag-app-delivery.cncf.io/whitepapers/platform-eng-maturity-model/"
    },
    {
      "title": "FinOps Foundation：Unit Economics",
      "url": "https://www.finops.org/framework/capabilities/unit-economics/"
    },
    {
      "title": "NIST：配對觀察與平均差的信賴區間",
      "url": "https://www.itl.nist.gov/div898/handbook/prc/section3/prc312.htm"
    }
  ]
};
});

/* Principal Engineer: decisions, calculations and reviewable engineering work. */
(function(root,factory){
  const api=factory(typeof module==='object'&&module.exports?require('./principal-data.js'):root.PrincipalData);
  if(typeof module==='object'&&module.exports)module.exports=api;else root.PrincipalLab=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(data){
  'use strict';
  const storageKey='sd-principal-lab-v1',week=7*24*60*60*1000;
  const modules=data.modules||[],cases=data.cases||[],projects=data.projects||[];
  let liveState=null,liveOpen=null,pendingOpen=null;
  const copy=value=>JSON.parse(JSON.stringify(value));
  const esc=value=>String(value==null?'':value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const plain=value=>String(value==null?'':value).replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();
  function initial(){return {version:1,tab:'learn',moduleId:modules[0]&&modules[0].id,caseId:cases[0]&&cases[0].id,modules:{},cases:{},updatedAt:0};}
  function reviewLevel(value){return typeof value==='number'&&Number.isInteger(value)&&value>=0&&value<=3?value:typeof value==='string'&&/^[0-3]$/.test(value)?Number(value):-1;}
  function cleanAlternative(value){const result=copy(value);delete result.alternatives;return result;}
  function sameDraft(a,b){return String(a.notes||'')===String(b.notes||'')&&JSON.stringify(a.answers||{})===JSON.stringify(b.answers||{})&&JSON.stringify(a.writing||{})===JSON.stringify(b.writing||{})&&JSON.stringify(a.reviews||{})===JSON.stringify(b.reviews||{});}
  function alternatives(left,right,current,preserve){const entries=[...(left&&left.alternatives||[]),...(right&&right.alternatives||[])];if(preserve&&left&&right&&!sameDraft(left,right))entries.push(current===left?right:left);const kept=[];for(const entry of entries){const value=cleanAlternative(entry);if(!sameDraft(value,current)&&!kept.some(x=>sameDraft(x,value)))kept.push(value);}return kept;}
  function normalize(raw){
    const state=initial();
    if(!raw||typeof raw!=='object'||Array.isArray(raw))return state;
    if(['learn','cases','projects','portfolio'].includes(raw.tab))state.tab=raw.tab;
    if(modules.some(x=>x.id===raw.moduleId))state.moduleId=raw.moduleId;
    if(cases.some(x=>x.id===raw.caseId))state.caseId=raw.caseId;
    for(const module of modules){const d=raw.modules&&raw.modules[module.id];if(d&&typeof d==='object'&&!Array.isArray(d))state.modules[module.id]={notes:String(d.notes||''),reviews:copy(d.reviews||{}),updatedAt:Number(d.updatedAt)||0,openedAt:Number(d.openedAt)||0,assisted:!!d.assisted,alternatives:(Array.isArray(d.alternatives)?d.alternatives:[]).map(cleanAlternative)};}
    for(const scenario of cases){const c=raw.cases&&raw.cases[scenario.id];if(!c||typeof c!=='object')continue;
      const saved={stageId:scenario.stages.some(s=>s.id===c.stageId)?c.stageId:scenario.stages[0].id,stages:{},reflection:String(c.reflection||''),reviewedAt:Number(c.reviewedAt)||0,updatedAt:Number(c.updatedAt)||0};
      for(const stage of scenario.stages){const d=c.stages&&c.stages[stage.id];if(!d||typeof d!=='object')continue;saved.stages[stage.id]={answers:copy(d.answers||{}),writing:copy(d.writing||{}),reviews:copy(d.reviews||{}),attempts:Number(d.attempts)||0,assisted:!!d.assisted,lastResult:d.lastResult?copy(d.lastResult):null,submittedAt:Number(d.submittedAt)||0,reviewDueAt:Number(d.reviewDueAt)||0,updatedAt:Number(d.updatedAt)||0,alternatives:(Array.isArray(d.alternatives)?d.alternatives:[]).map(cleanAlternative)};}
      state.cases[scenario.id]=saved;
    }
    state.updatedAt=Number(raw.updatedAt)||0;return state;
  }
  function mergeStates(a,b,preserveAlternatives=true){
    a=normalize(a);b=normalize(b);const merged=copy(b.updatedAt>a.updatedAt?b:a);
    for(const module of modules){const left=a.modules[module.id],right=b.modules[module.id];if(left||right){const latest=!left?right:!right?left:right.updatedAt>left.updatedAt?right:left;merged.modules[module.id]=copy(latest);merged.modules[module.id].alternatives=alternatives(left,right,latest,preserveAlternatives);}}
    for(const scenario of cases){const left=a.cases[scenario.id],right=b.cases[scenario.id];if(!left&&!right)continue;
      const next=copy(!left?right:!right?left:right.updatedAt>left.updatedAt?right:left);next.stages={};
      for(const stage of scenario.stages){const l=left&&left.stages[stage.id],r=right&&right.stages[stage.id];if(l||r){const latest=!l?r:!r?l:r.updatedAt>l.updatedAt?r:l;next.stages[stage.id]=copy(latest);next.stages[stage.id].alternatives=alternatives(l,r,latest,preserveAlternatives);}}
      merged.cases[scenario.id]=next;
    }return merged;
  }
  function snapshot(){if(liveState)return copy(liveState);try{return normalize(JSON.parse(globalThis.localStorage.getItem(storageKey)||'null'));}catch(e){return initial();}}
  function findCase(id){const value=cases.find(c=>c.id===id);if(!value)throw new Error('未知的決策演練：'+id);return value;}
  function findStage(id,stageId){const scenario=findCase(id),stage=scenario.stages.find(s=>s.id===stageId);if(!stage)throw new Error('未知的演練階段：'+stageId);return stage;}
  function evaluate(caseId,stageId,answers){
    const stage=findStage(caseId,stageId),checks=[],errors=[];
    for(const q of stage.questions||[]){const raw=answers&&answers[q.id],empty=raw===undefined||raw===null||String(raw).trim()==='';
      let valid=!empty,actual=raw,pass=false;
      if(q.type==='number'){
        actual=empty?null:Number(raw);valid=!empty&&Number.isFinite(actual);
        if(valid&&q.min!==undefined)valid=actual>=q.min;if(valid&&q.max!==undefined)valid=actual<=q.max;
        if(valid){const expected=q.answers||[q.answer];pass=expected.some(x=>Math.abs(actual-Number(x))<=(q.tolerance===undefined?1e-6:Number(q.tolerance)));}
      }else{
        actual=empty?'':String(raw);valid=!empty&&(q.options||[]).some(o=>String(o.value)===actual);
        if(valid)pass=(q.answers||[q.answer]).some(x=>String(x)===actual);
      }
      if(!valid)errors.push({id:q.id,label:q.label,message:'請'+(q.type==='number'?'填入有效數字':'選擇一項答案')+'：'+q.label});
      checks.push({id:q.id,label:q.label,valid,pass:!!pass,actual,unit:q.unit||'',explanation:q.explanation||'',answer:q.answers||[q.answer]});
    }
    const passed=checks.length>0&&checks.every(c=>c.pass);
    return {caseId,stageId,valid:errors.length===0,passed,score:checks.length?checks.filter(c=>c.pass).length/checks.length:0,checks,errors};
  }
  function assessWriting(fields,writing,reviews){
    const items=(fields||[]).map(f=>{const r=reviews&&reviews[f.id],level=r?reviewLevel(r.level):-1,text=String(writing&&writing[f.id]||'').trim(),evidence=String(r&&r.evidence||'').trim();
      return {id:f.id,label:f.label,level:level>=0&&level<=3?level:-1,hasDraft:!!text,hasEvidence:!!evidence,reviewed:!!text&&level>=0&&level<=3&&!!evidence,ready:!!text&&level>=2&&level<=3&&!!evidence};});
    return {items,reviewed:items.filter(x=>x.reviewed).length,total:items.length,ready:items.length>0&&items.every(x=>x.ready),kind:'self-review'};
  }
  function stageStatus(caseId,stageId,draft){
    const stage=findStage(caseId,stageId),d=draft||{},result=d.lastResult?evaluate(caseId,stageId,d.answers||{}):null,objective=result&&result.valid?result:null,writing=assessWriting(stage.writing,d.writing,d.reviews);
    return {objective,writing,submitted:!!d.submittedAt&&!!objective&&objective.passed&&writing.ready,independent:!!objective&&objective.passed&&!d.assisted&&d.attempts===1};
  }
  function progress(state=snapshot(),now=Date.now()){
    let tested=0,objectivePassed=0,independent=0,selfReviewed=0,submitted=0;const due=[];
    for(const scenario of cases){const c=state.cases&&state.cases[scenario.id];if(!c)continue;for(const stage of scenario.stages){const d=c.stages&&c.stages[stage.id];if(!d)continue;const s=stageStatus(scenario.id,stage.id,d);if(s.objective)tested++;if(s.objective&&s.objective.passed)objectivePassed++;if(s.independent)independent++;if(s.writing.ready)selfReviewed++;if(s.submitted)submitted++;}
      const all=scenario.stages.every(s=>stageStatus(scenario.id,s.id,c.stages[s.id]).submitted),dates=scenario.stages.map(s=>(c.stages[s.id]||{}).reviewDueAt).filter(Boolean),when=dates.length?Math.max(...dates):0;
      if(all&&when&&when<=now&&(!c.reviewedAt||c.reviewedAt<when))due.push({id:scenario.id,title:scenario.title,dueAt:when});
    }
    return {tested,objectivePassed,independent,selfReviewed,submitted,totalStages:cases.reduce((n,c)=>n+c.stages.length,0),due};
  }
  function sourceList(sources){return (sources||[]).map(s=>'<li><a href="'+esc(s.url)+'" target="_blank" rel="noopener">'+esc(s.title)+'</a></li>').join('');}
  function rubricMarkup(id,label,levels,review){
    const selected=review?reviewLevel(review.level):-1;
    return '<fieldset class="pl-rubric"><legend>'+esc(label)+'</legend>'+levels.map((text,level)=>'<label class="pl-rubric-choice"><input type="radio" name="pl-rating-'+esc(id)+'" data-pl-rating="'+esc(id)+'" value="'+level+'"'+(selected===level?' checked':'')+'><span><strong>'+level+' · '+['尚未處理','提出方向','有理由與證據','能應對反例'][level]+'</strong>'+esc(text)+'</span></label>').join('')+'<label class="pl-evidence-label" for="pl-evidence-'+esc(id)+'">能佐證這項自評的段落、算式或實驗結果<textarea id="pl-evidence-'+esc(id)+'" data-pl-evidence="'+esc(id)+'" rows="2">'+esc(review&&review.evidence||'')+'</textarea></label></fieldset>';
  }
  function exportMarkdown(state=snapshot()){
    const p=progress(state);let out='# Principal Engineer 學習作品\n\n截至目前，已完成 '+p.objectivePassed+' / '+p.totalStages+' 個階段的計算驗收，其中 '+p.independent+' 個階段為首次獨立通過，'+p.selfReviewed+' 個階段已完成理由自評。\n\n';
    for(const module of modules){const d=state.modules&&state.modules[module.id];if(!d||!d.notes)continue;out+='## '+module.title+'\n\n### 我的練習\n\n'+d.notes+'\n\n';
      for(const r of module.rubric||[]){const v=d.reviews&&d.reviews[r.id];out+='- '+r.label+'：'+(v&&v.level!==undefined?'自評 '+v.level+' / 3；'+(v.evidence||'尚未補上佐證資料'):'尚未自評')+'\n';}
      for(const [i,v] of (d.alternatives||[]).entries())out+='\n### 合併時保留的草稿 '+(i+1)+'\n\n'+String(v.notes||'')+'\n\n'+Object.entries(v.reviews||{}).map(([key,r])=>'- '+key+'：自評 '+r.level+'；'+String(r.evidence||'')).join('\n')+'\n';
      if(module.sources&&module.sources.length)out+='\n'+module.sources.map(s=>'- ['+s.title+']('+s.url+')').join('\n')+'\n\n';
    }
    for(const scenario of cases){const c=state.cases&&state.cases[scenario.id];if(!c)continue;out+='## '+scenario.title+'\n\n'+plain(scenario.brief)+'\n\n';
      for(const stage of scenario.stages){const d=c.stages&&c.stages[stage.id];if(!d)continue;const status=stageStatus(scenario.id,stage.id,d);out+='### '+stage.title+'\n\n'+plain(stage.brief)+'\n\n';
        out+='計算：'+(status.objective?(status.objective.passed?'通過':'需修改'):'尚未測試')+'；理由：'+(status.writing.ready?'自評完成':'持續修訂')+'；'+(d.assisted?'已看過參考解':'尚未開啟參考解')+'。\n\n';
        for(const q of stage.questions||[]){const raw=d.answers&&d.answers[q.id],option=q.options&&q.options.find(x=>String(x.value)===String(raw));out+='- '+q.label+'：'+(raw===undefined?'尚未作答':option?option.label:String(raw))+(q.unit?' '+q.unit:'')+'\n';}
        for(const f of stage.writing||[]){const r=d.reviews&&d.reviews[f.id];out+='\n#### '+f.label+'\n\n'+String(d.writing&&d.writing[f.id]||'尚未撰寫')+'\n\n自評：'+(r&&r.level!==undefined?r.level+' / 3':'尚未自評')+'\n\n證據：'+String(r&&r.evidence||'尚未補上')+'\n';}
        for(const [i,v] of (d.alternatives||[]).entries())out+='\n#### 合併時保留的草稿 '+(i+1)+'\n\n'+Object.entries(v.writing||{}).map(([key,text])=>'##### '+key+'\n\n'+text).join('\n\n')+'\n\n估算答案\n\n'+JSON.stringify(v.answers||{},null,2)+'\n\n'+Object.entries(v.reviews||{}).map(([key,r])=>'- '+key+'：自評 '+r.level+'；'+String(r.evidence||'')).join('\n')+'\n';
        if(d.submittedAt)out+='\n提交討論：'+new Date(d.submittedAt).toISOString().slice(0,10)+'\n';
      }
      if(c.reflection)out+='\n### 一週後重新決策\n\n'+c.reflection+'\n';
      if(scenario.sources&&scenario.sources.length)out+='\n'+scenario.sources.map(s=>'- ['+s.title+']('+s.url+')').join('\n')+'\n';
    }return out;
  }
  function open(request){pendingOpen=typeof request==='string'?{caseId:request,tab:'cases'}:request;return liveOpen?liveOpen(pendingOpen):true;}
  function mount(container){
    if(!container||container.dataset.principalMounted)return null;container.dataset.principalMounted='true';container.classList.add('principal-lab');
    const doc=container.ownerDocument,win=doc.defaultView;let state=initial(),storageIssue=false,notice='';
    try{state=normalize(JSON.parse(win.localStorage.getItem(storageKey)||'null'));}catch(e){storageIssue=true;}
    function moduleDraft(){if(!state.modules[state.moduleId])state.modules[state.moduleId]={notes:'',reviews:{},updatedAt:0,openedAt:Date.now(),assisted:false};return state.modules[state.moduleId];}
    function caseDraft(){const scenario=findCase(state.caseId);if(!state.cases[state.caseId])state.cases[state.caseId]={stageId:scenario.stages[0].id,stages:{},reflection:'',reviewedAt:0,updatedAt:0};return state.cases[state.caseId];}
    function stageDraft(){const c=caseDraft();if(!c.stages[c.stageId])c.stages[c.stageId]={answers:{},writing:{},reviews:{},attempts:0,assisted:false,lastResult:null,submittedAt:0,reviewDueAt:0,updatedAt:0};return c.stages[c.stageId];}
    function save(touch){const now=Date.now();state.updatedAt=now;if(touch==='module')moduleDraft().updatedAt=now;if(touch==='stage'){stageDraft().updatedAt=now;caseDraft().updatedAt=now;}if(touch==='case')caseDraft().updatedAt=now;
      try{state=mergeStates(state,JSON.parse(win.localStorage.getItem(storageKey)||'null'),false);win.localStorage.setItem(storageKey,JSON.stringify(state));storageIssue=false;}catch(e){storageIssue=true;}liveState=state;
      const status=container.querySelector('.pl-save-status');if(status)status.textContent=storageIssue?'草稿保留在本頁；請下載作品保存。':'草稿已保存';
    }
    function downloadZip(project){const download=project.download,bytes=Uint8Array.from(win.atob(download.base64),c=>c.charCodeAt(0)),url=win.URL.createObjectURL(new win.Blob([bytes],{type:download.mime||'application/zip'})),a=doc.createElement('a');a.href=url;a.download=download.filename;doc.body.append(a);a.click();a.remove();win.setTimeout(()=>win.URL.revokeObjectURL(url),1000);}
    function download(name,text,type='text/plain;charset=utf-8'){const url=win.URL.createObjectURL(new win.Blob([text],{type})),a=doc.createElement('a');a.href=url;a.download=name;doc.body.append(a);a.click();a.remove();win.setTimeout(()=>win.URL.revokeObjectURL(url),1000);}
    function setRequest(request){if(!request)return;const r=typeof request==='string'?{caseId:request,tab:'cases'}:request;
      if(modules.some(m=>m.id===r.moduleId)){state.moduleId=r.moduleId;state.tab='learn';}if(cases.some(c=>c.id===r.caseId)){state.caseId=r.caseId;state.tab='cases';}if(['learn','cases','projects','portfolio'].includes(r.tab))state.tab=r.tab;
      if(r.stageId&&cases.some(c=>c.id===state.caseId&&c.stages.some(s=>s.id===r.stageId)))caseDraft().stageId=r.stageId;
    }
    const query=new win.URLSearchParams(win.location.search);setRequest(pendingOpen||{moduleId:query.get('principalModule'),caseId:query.get('principalCase'),stageId:query.get('principalStage')});
    function focusContent(){const heading=container.querySelector('.pl-main h3');if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});heading.scrollIntoView({block:'start'});}}
    function header(){const p=progress(state);return '<header class="pl-header"><div><h2>Principal Engineer</h2><p>從架構取捨出發，走到整個團隊都能實際執行的工程決策。</p></div><button type="button" data-pl-action="export">下載作品</button></header><nav class="pl-tabs" aria-label="進階學院">'+[['learn','課程'],['cases','決策演練'],['projects','工程專題'],['portfolio','作品集']].map(([id,label])=>'<button type="button" data-pl-tab="'+id+'"'+(state.tab===id?' aria-current="page"':'')+'>'+label+'</button>').join('')+'</nav>'+(p.due.length?'<div class="pl-due"><strong>到期回顧</strong>'+p.due.map(c=>'<button type="button" data-pl-case="'+c.id+'">'+esc(c.title)+'</button>').join('')+'</div>':'')+'<p class="pl-save-status" role="status">'+(storageIssue?'草稿保留在本頁；請下載作品保存。':'草稿自動保存')+'</p><div class="pl-notice" role="status" aria-live="polite">'+esc(notice)+'</div>';}
    function versionsMarkup(d,kind){const versions=d.alternatives||[];return versions.length?'<details class="pl-versions"><summary>合併時保留的 '+versions.length+' 份草稿</summary>'+versions.map((v,i)=>'<article><h5>草稿 '+(i+1)+(v.updatedAt?' · '+new Date(v.updatedAt).toLocaleDateString('zh-TW'):'')+'</h5><pre>'+esc(kind==='module'?v.notes||'':Object.entries(v.writing||{}).map(([key,text])=>key+'\n'+text).join('\n\n')+'\n\n估算答案\n'+JSON.stringify(v.answers||{},null,2))+'</pre><button type="button" data-pl-restore="'+kind+'/'+i+'">切回這份草稿</button></article>').join('')+'</details>':'';}
    function renderLearn(){const m=modules.find(x=>x.id===state.moduleId),d=moduleDraft();
      const nav='<label class="pl-mobile-picker" for="pl-module-picker">課程<select id="pl-module-picker">'+modules.map(x=>'<option value="'+x.id+'"'+(x.id===m.id?' selected':'')+'>'+esc(x.title)+'</option>').join('')+'</select></label><nav class="pl-course-list" aria-label="進階課程">'+modules.map((x,i)=>'<button type="button" data-pl-module="'+x.id+'"'+(x.id===m.id?' aria-current="page"':'')+'><span>'+String(i+1).padStart(2,'0')+'</span>'+esc(x.title)+'</button>').join('')+'</nav>';
      const linked=cases.filter(c=>(c.moduleIds||[]).includes(m.id)||(m.caseIds||[]).includes(c.id));
      return '<div class="pl-layout">'+nav+'<article class="pl-main pl-lesson"><div class="pl-eyebrow">'+esc(m.phase||m.level||'工程決策')+(m.minutes?' · '+m.minutes+' 分鐘':'')+'</div><h3 class="pl-page-title">'+esc(m.title)+'</h3>'+(m.summary?'<p class="pl-lead">'+esc(m.summary)+'</p>':'')+(m.lessonHtml||'')+'<section class="pl-exercise"><h4>換你做一次</h4><p>'+esc(typeof m.exercise==='string'?m.exercise:m.exercise&&m.exercise.prompt||'')+'</p><label for="pl-module-notes">你的決策<textarea id="pl-module-notes" rows="8" placeholder="寫出你的方案、關鍵算式、取捨依據，以及下一個最想驗證的假設。">'+esc(d.notes)+'</textarea></label>'+versionsMarkup(d,'module')+'<details class="pl-review-details"><summary>對照判準自評</summary>'+(m.rubric||[]).map(r=>rubricMarkup(r.id,r.label,r.levels,d.reviews[r.id])).join('')+'</details><details data-pl-reference="module"><summary>看一份完整示範</summary><div class="pl-example">'+(m.workedExample||'')+'</div></details></section>'+(linked.length?'<section class="pl-next"><h4>把這個方法帶進決策</h4>'+linked.map(c=>'<button type="button" data-pl-case="'+c.id+'">'+esc(c.title)+' <span aria-hidden="true">→</span></button>').join('')+'</section>':'')+(m.sources&&m.sources.length?'<details class="pl-sources"><summary>延伸閱讀</summary><ul>'+sourceList(m.sources)+'</ul></details>':'')+'</article></div>';
    }
    function questionMarkup(q,d){const value=d.answers[q.id];if(q.type==='number')return '<label class="pl-question" for="pl-answer-'+q.id+'"><span>'+esc(q.label)+'</span><span class="pl-number"><input id="pl-answer-'+q.id+'" data-pl-answer="'+q.id+'" name="'+q.id+'" type="number" inputmode="decimal" step="any"'+(q.min!==undefined?' min="'+q.min+'"':'')+(q.max!==undefined?' max="'+q.max+'"':'')+' value="'+esc(value===undefined?'':value)+'">'+(q.unit?'<span>'+esc(q.unit)+'</span>':'')+'</span></label>';
      return '<fieldset class="pl-question"><legend>'+esc(q.label)+'</legend>'+(q.options||[]).map(o=>'<label class="pl-option"><input data-pl-answer="'+q.id+'" type="radio" name="'+q.id+'" value="'+esc(o.value)+'"'+(value!==undefined&&String(value)===String(o.value)?' checked':'')+'><span>'+esc(o.label)+'</span></label>').join('')+'</fieldset>';
    }
    function resultMarkup(d){if(!d.lastResult)return '<p>完成估算與選擇後，就可以檢查這一階段的假設是否成立。</p>';const r=evaluate(state.caseId,caseDraft().stageId,d.answers),independent=r.passed&&!d.assisted&&d.attempts===1;
      if(!r.valid)return '<h4>請先完成全部估算與選擇</h4><ul class="pl-checks">'+r.errors.map(e=>'<li class="is-revise">'+esc(e.message)+'</li>').join('')+'</ul>';
      return '<h4>'+(r.passed?(independent?'第一次獨立通過':'計算與策略條件通過'):'還有幾個環節需要重算')+'</h4><ul class="pl-checks">'+r.checks.map(c=>'<li class="'+(c.pass?'is-pass':'is-revise')+'"><strong>'+(c.pass?'✓ ':'↻ ')+esc(c.label)+'</strong><p>'+esc(!c.valid?'尚未填入有效答案。':c.explanation)+'</p></li>').join('')+'</ul>';
    }
    function renderCases(){const scenario=findCase(state.caseId),c=caseDraft(),stage=findStage(scenario.id,c.stageId),d=stageDraft(),status=stageStatus(scenario.id,stage.id,d);
      const companion=win.DesignStudio&&win.DesignStudio.scenarios.find(x=>x.id===scenario.studioScenario),methods=(scenario.moduleIds||[]).map(id=>modules.find(m=>m.id===id)).filter(Boolean);
      const stages=scenario.stages.map((s,i)=>{const st=stageStatus(scenario.id,s.id,c.stages[s.id]);return '<button type="button" data-pl-stage="'+s.id+'"'+(s.id===stage.id?' aria-current="step"':'')+'><span>'+String(i+1).padStart(2,'0')+'</span>'+esc(s.title)+(st.submitted?'<span class="pl-stage-mark" aria-label="已提交討論">✓</span>':'')+'</button>';}).join('');
      return '<div class="pl-main"><label class="pl-case-picker" for="pl-case-picker">決策情境<select id="pl-case-picker">'+cases.map(x=>'<option value="'+x.id+'"'+(x.id===scenario.id?' selected':'')+'>'+esc(x.title)+'</option>').join('')+'</select></label><h3 class="pl-page-title">'+esc(scenario.title)+'</h3><p class="pl-lead">'+esc(scenario.brief||'')+'</p><nav class="pl-stages" aria-label="需求演變">'+stages+'</nav><section class="pl-brief"><h4>'+esc(stage.title)+'</h4><p>'+esc(stage.brief)+'</p>'+(stage.metrics&&stage.metrics.length?'<dl class="pl-facts">'+stage.metrics.map(m=>'<div><dt>'+esc(m.label)+'</dt><dd>'+esc(m.value)+' <small>'+esc(m.unit||'')+'</small></dd></div>').join('')+'</dl>':'')+'</section>'+(methods.length?'<details class="pl-methods"><summary>搭配課程</summary><div>'+methods.map(m=>'<button type="button" data-pl-module="'+m.id+'">'+esc(m.title)+'</button>').join('')+'</div></details>':'')+'<div class="pl-decision-grid"><form class="pl-objective" novalidate><h4>估算與選擇</h4>'+(stage.questions||[]).map(q=>questionMarkup(q,d)).join('')+'<button type="submit" class="pl-primary">檢查推導</button></form><section class="pl-result" aria-label="計算回饋" aria-live="polite">'+resultMarkup(d)+'</section></div><section class="pl-writing"><h4>寫成可以討論的決策</h4>'+(stage.writing||[]).map(f=>'<section class="pl-writing-part"><label for="pl-writing-'+f.id+'">'+esc(f.label)+'</label><p>'+esc(f.prompt)+'</p><textarea id="pl-writing-'+f.id+'" data-pl-writing="'+f.id+'" rows="5">'+esc(d.writing[f.id]||'')+'</textarea><details class="pl-review-details"><summary>對照判準自評</summary>'+rubricMarkup(f.id,f.label,f.rubric||[],d.reviews[f.id])+'</details>'+(f.example?'<details data-pl-reference="case"><summary>參考一份推理</summary><p class="pl-example">'+esc(f.example)+'</p></details>':'')+'</section>').join('')+'<div class="pl-submit"><button type="button" class="pl-primary" data-pl-action="submit">準備好，提交討論</button><p class="pl-submission-state">'+(status.submitted?'已保存這版決策。':'計算通過、理由與自評證據完整後，可提交這一版決策。')+'</p></div></section>'+versionsMarkup(d,'case')+'<details class="pl-worked" data-pl-reference="case"><summary>完整決策範例</summary><p class="pl-example">'+esc(stage.workedExample||'')+'</p></details>'+(scenario.studioScenario?'<div class="pl-next"><button type="button" data-pl-studio="'+esc(scenario.studioScenario)+'">延伸實作：'+esc(companion?companion.title:'容量與故障演練')+' →</button></div>':'')+((stage.sources||scenario.sources||[]).length?'<details class="pl-sources"><summary>延伸閱讀</summary><ul>'+sourceList(stage.sources||scenario.sources)+'</ul></details>':'')+'<details class="pl-reflection"><summary>一週後重新決策</summary><p>如果預算直接被砍半，你會推翻哪一個既有決定？請明確寫出需要的新證據、影響範圍與下一個最小實驗。</p><label for="pl-reflection">重新評估<textarea id="pl-reflection" rows="5">'+esc(c.reflection)+'</textarea></label><button type="button" data-pl-action="review">完成回顧</button><p class="pl-review-status" role="status">'+(c.reviewedAt?'已完成 '+new Date(c.reviewedAt).toLocaleDateString('zh-TW')+' 的回顧。':'提交所有階段後，首頁會在一週後提醒回顧。')+'</p></details></div>';
    }
    function renderProjects(){return '<section class="pl-main"><h3>把決策化為可重跑的工程實驗</h3><div class="pl-projects">'+projects.map(p=>'<article class="pl-project"><h4>'+esc(p.title)+'</h4><p>'+esc(p.summary||p.brief||'')+'</p>'+(p.steps&&p.steps.length?'<ol>'+p.steps.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ol>':'')+(p.command?'<pre><code>'+esc(p.command)+'</code></pre>':'')+(p.path?'<p class="pl-project-path">'+esc(p.path)+'</p>':'')+(p.deliverables&&p.deliverables.length?'<h5>帶回來的成果</h5><ul>'+p.deliverables.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':'')+(p.download?'<button type="button" class="pl-primary" data-pl-project="'+esc(p.id)+'">下載完整專題 ZIP</button>':'')+(p.files&&p.files.length?'<details><summary>分別下載檔案</summary><div class="pl-project-downloads">'+p.files.map((f,i)=>'<button type="button" data-pl-file="'+esc(p.id)+'/'+i+'">下載 '+esc(f.name)+'</button>').join('')+'</div></details>':'')+'</article>').join('')+'</div></section>';}
    function renderPortfolio(){const p=progress(state);return '<section class="pl-main"><h3>你的決策作品</h3><dl class="pl-summary"><div><dt>計算通過</dt><dd>'+p.objectivePassed+' <small>/ '+p.totalStages+'</small></dd></div><div><dt>首次獨立通過</dt><dd>'+p.independent+'</dd></div><div><dt>理由自評完成</dt><dd>'+p.selfReviewed+'</dd></div></dl><div class="pl-portfolio-list">'+cases.map(c=>{const d=state.cases[c.id],status=c.stages.map(s=>stageStatus(c.id,s.id,d&&d.stages[s.id]));return '<article><h4>'+esc(c.title)+'</h4><p>'+status.filter(s=>s.objective&&s.objective.passed).length+' / '+c.stages.length+' 階段計算通過 · '+status.filter(s=>s.writing.ready).length+' 階段完成理由自評</p><button type="button" data-pl-case="'+c.id+'">'+(d?'繼續修訂':'開始演練')+'</button></article>';}).join('')+'</div><details class="pl-peer-review"><summary>邀請同事審閱時，請他們重點確認這幾件事</summary><ol><li>問題定義跟成功門檻，有沒有確實扣緊使用者的實際損失？</li><li>替代方案之間，有沒有公平比較過成本、可靠性與交付時程？</li><li>每個關鍵假設，都有設計出「有機會推翻它」的驗證實驗嗎？</li><li>一旦出事，誰有權限停止、回退或接手？資料事後又該怎麼對帳？</li><li>跨團隊的相依性、權責歸屬跟下一次拍板檢討的時間點，都交代清楚了嗎？</li></ol></details><button type="button" class="pl-primary" data-pl-action="export">下載完整作品集</button></section>';}
    function render(){container.innerHTML=header()+({learn:renderLearn,cases:renderCases,projects:renderProjects,portfolio:renderPortfolio}[state.tab])();bind();liveState=state;}
    function syncUrl(){const url=new win.URL(win.location.href);['principalModule','principalCase','principalStage'].forEach(key=>url.searchParams.delete(key));if(state.tab==='learn')url.searchParams.set('principalModule',state.moduleId);if(state.tab==='cases'){url.searchParams.set('principalCase',state.caseId);url.searchParams.set('principalStage',caseDraft().stageId);}win.history.replaceState(win.history.state,'',url.href);}
    function switchView(change){notice='';change();save();syncUrl();render();focusContent();}
    function clearReviews(d,key){if(key)delete d.reviews[key];else d.reviews={};container.querySelectorAll('[data-pl-rating],[data-pl-evidence]').forEach(input=>{if(!key||(input.dataset.plRating||input.dataset.plEvidence)===key){if(input.type==='radio')input.checked=false;else input.value='';}});}
    function submissionChanged(){const status=container.querySelector('.pl-submission-state');if(status)status.textContent='修改後的決策尚未提交。';const stageButton=container.querySelector('[data-pl-stage="'+caseDraft().stageId+'"]');if(stageButton){stageButton.removeAttribute('aria-label');const mark=stageButton.querySelector('.pl-stage-mark');if(mark)mark.remove();}const next=container.querySelector('.pl-next-stage');if(next)next.remove();}
    function invalidateStage(){const d=stageDraft();d.lastResult=null;d.submittedAt=0;d.reviewDueAt=0;clearReviews(d);save('stage');submissionChanged();const result=container.querySelector('.pl-result');if(result)result.innerHTML='<p>答案已修改，重新檢查推導。</p>';const submission=container.querySelector('.pl-submission-state');if(submission)submission.textContent='修改後的決策尚未提交。';}
    function bind(){
      container.querySelectorAll('[data-pl-tab]').forEach(b=>b.onclick=()=>switchView(()=>state.tab=b.dataset.plTab));
      container.querySelectorAll('[data-pl-module]').forEach(b=>b.onclick=()=>switchView(()=>{state.moduleId=b.dataset.plModule;state.tab='learn';}));
      container.querySelectorAll('[data-pl-case]').forEach(b=>b.onclick=()=>switchView(()=>{state.caseId=b.dataset.plCase;state.tab='cases';}));
      container.querySelectorAll('[data-pl-stage]').forEach(b=>b.onclick=()=>switchView(()=>caseDraft().stageId=b.dataset.plStage));
      const modulePicker=container.querySelector('#pl-module-picker');if(modulePicker)modulePicker.onchange=e=>switchView(()=>state.moduleId=e.target.value);
      const casePicker=container.querySelector('#pl-case-picker');if(casePicker)casePicker.onchange=e=>switchView(()=>state.caseId=e.target.value);
      const notes=container.querySelector('#pl-module-notes');if(notes)notes.oninput=e=>{const d=moduleDraft();d.notes=e.target.value;clearReviews(d);save('module');};
      container.querySelectorAll('[data-pl-answer]').forEach(input=>input.addEventListener(input.type==='radio'?'change':'input',()=>{stageDraft().answers[input.dataset.plAnswer]=input.value;invalidateStage();}));
      const objective=container.querySelector('.pl-objective');if(objective)objective.onsubmit=e=>{e.preventDefault();const d=stageDraft(),r=evaluate(state.caseId,caseDraft().stageId,d.answers);d.lastResult=r;if(r.valid)d.attempts++;save('stage');container.querySelector('.pl-result').innerHTML=resultMarkup(d);
        objective.querySelectorAll('[aria-invalid]').forEach(x=>x.removeAttribute('aria-invalid'));for(const error of r.errors){const input=objective.querySelector('[data-pl-answer="'+error.id+'"]');if(input)input.setAttribute('aria-invalid','true');}if(r.errors.length){const input=objective.querySelector('[aria-invalid]');if(input)input.focus();}else if(win.innerWidth<850)container.querySelector('.pl-result').scrollIntoView({block:'nearest'});
      };
      container.querySelectorAll('[data-pl-writing]').forEach(input=>input.oninput=()=>{const d=stageDraft();d.writing[input.dataset.plWriting]=input.value;clearReviews(d,input.dataset.plWriting);d.submittedAt=0;d.reviewDueAt=0;save('stage');submissionChanged();const status=container.querySelector('.pl-submission-state');if(status)status.textContent='修改後的決策尚未提交。';});
      container.querySelectorAll('[data-pl-rating],[data-pl-evidence]').forEach(input=>input.addEventListener(input.dataset.plRating?'change':'input',()=>{const key=input.dataset.plRating||input.dataset.plEvidence,d=state.tab==='learn'?moduleDraft():stageDraft();if(!d.reviews[key])d.reviews[key]={level:-1,evidence:''};if(input.dataset.plRating)d.reviews[key].level=Number(input.value);else d.reviews[key].evidence=input.value;if(state.tab==='cases'){d.submittedAt=0;d.reviewDueAt=0;submissionChanged();}save(state.tab==='learn'?'module':'stage');}));
      container.querySelectorAll('[data-pl-reference]').forEach(details=>{const kind=details.dataset.plReference,moduleId=state.moduleId,caseId=state.caseId,stageId=kind==='case'?caseDraft().stageId:null;const mark=()=>{if(!details.isConnected)return;const d=kind==='module'?state.modules[moduleId]:state.cases[caseId].stages[stageId];d.assisted=true;d.updatedAt=Date.now();save();if(kind==='case'&&state.caseId===caseId&&caseDraft().stageId===stageId){const result=container.querySelector('.pl-result');if(result)result.innerHTML=resultMarkup(d);}};details.querySelector('summary').addEventListener('click',()=>{if(!details.open)mark();});details.addEventListener('toggle',()=>{if(details.open)mark();});});
      const reflection=container.querySelector('#pl-reflection');if(reflection)reflection.oninput=e=>{caseDraft().reflection=e.target.value;save('case');};
      container.querySelectorAll('[data-pl-studio]').forEach(button=>button.onclick=()=>{if(win.DesignStudio)win.DesignStudio.open(button.dataset.plStudio);win.location.hash='engineering-workshop';});
      container.querySelectorAll('[data-pl-restore]').forEach(button=>button.onclick=()=>{const [kind,index]=button.dataset.plRestore.split('/'),d=kind==='module'?moduleDraft():stageDraft(),old=cleanAlternative(d),chosen=cleanAlternative(d.alternatives[Number(index)]),other=(d.alternatives||[]).filter((_,i)=>i!==Number(index));Object.assign(d,chosen,{alternatives:[...other,old],updatedAt:Date.now()});save(kind==='module'?'module':'stage');notice='已切回這份草稿；原本編輯到一半的版本也替你保留下來了。';render();});
      container.querySelectorAll('[data-pl-project]').forEach(button=>button.onclick=()=>downloadZip(projects.find(p=>p.id===button.dataset.plProject)));
      container.querySelectorAll('[data-pl-file]').forEach(button=>button.onclick=()=>{const [id,index]=button.dataset.plFile.split('/'),project=projects.find(p=>p.id===id),file=project.files[Number(index)];download(file.name,file.content);});
      container.querySelectorAll('[data-pl-action]').forEach(button=>button.onclick=()=>{const action=button.dataset.plAction;if(action==='export'){download('principal-engineer-portfolio.md',exportMarkdown(state),'text/markdown;charset=utf-8');return;}
        if(action==='submit'){const d=stageDraft(),stage=findStage(state.caseId,caseDraft().stageId),status=stageStatus(state.caseId,stage.id,d),box=container.querySelector('.pl-submission-state');
          if(status.submitted){box.textContent='這版決策已保存。把其他階段也完成後，一週後再回來重新檢視一次。';return;}
          if(!status.objective||!status.objective.passed){box.textContent='請先通過這一階段的估算與策略檢查，再提交討論。';return;}
          if(!status.writing.ready){const needs=status.writing.items.filter(x=>!x.ready);box.textContent=needs.map(x=>{const field=stage.writing.find(f=>f.id===x.id);return x.label+'：'+(!x.hasDraft?'寫出你的決策理由。':x.level<0?'選擇目前達到的自評層級。':!x.hasEvidence?'附上能佐證自評的段落、算式或實驗結果。':'依第 2 級判準修訂理由：'+field.rubric[2]);}).join(' ');return;}
          const now=Date.now();d.submittedAt=now;d.reviewDueAt=now+week;save('stage');box.textContent='這版決策已保存。把其他階段也完成後，一週後再回來重新檢視一次。';
          const scenario=findCase(state.caseId),companion=win.DesignStudio&&win.DesignStudio.scenarios.find(s=>s.id===scenario.studioScenario);win.dispatchEvent(new win.CustomEvent('course:attempt',{detail:{id:'principal-'+state.caseId+'-'+stage.id,title:scenario.title+' · '+stage.title,skill:scenario.title+' · '+stage.title,chapter:companion?companion.chapter:'chapter-14',kind:'design',score:status.objective.score,passed:true,assisted:!status.independent,assessment:'objective-with-self-review'}}));
          const next=findCase(state.caseId).stages.find(s=>!stageStatus(state.caseId,s.id,caseDraft().stages[s.id]).submitted);if(next&&next.id!==stage.id){const b=doc.createElement('button');b.type='button';b.className='pl-next-stage';b.textContent='前往'+next.title;b.onclick=()=>switchView(()=>caseDraft().stageId=next.id);const old=container.querySelector('.pl-next-stage');if(old)old.remove();box.parentNode.append(b);}
          const stageButton=container.querySelector('[data-pl-stage="'+stage.id+'"]');stageButton.setAttribute('aria-label',stage.title+'，已提交討論');if(!stageButton.querySelector('.pl-stage-mark')){const mark=doc.createElement('span');mark.className='pl-stage-mark';mark.textContent='✓';mark.setAttribute('aria-label','已提交討論');stageButton.append(mark);}
        }
        if(action==='review'){const c=caseDraft(),all=findCase(state.caseId).stages.every(s=>stageStatus(state.caseId,s.id,c.stages[s.id]).submitted),status=container.querySelector('.pl-review-status');if(!all){status.textContent='請先完成這個情境的所有階段，再進行整體回顧。';return;}const due=Math.max(...Object.values(c.stages).map(s=>s.reviewDueAt||0));if(Date.now()<due){status.textContent='回顧時間安排在 '+new Date(due).toLocaleDateString('zh-TW')+'，你可以先把初步想法存下來。';return;}if(!c.reflection.trim()){status.textContent='請先寫下想推翻的決策與支持的新證據，再完成回顧。';return;}c.reviewedAt=Date.now();save('case');status.textContent='回顧已完成，這份新的判斷會一併收進你的作品集。';}
      });
    }
    function importState(){try{state=normalize(JSON.parse(win.localStorage.getItem(storageKey)||'null'));storageIssue=false;}catch(e){storageIssue=true;}notice='進度已更新。';render();}
    function onStorage(event){if(event.key===storageKey)importState();}
    win.addEventListener('course:import',importState);win.addEventListener('storage',onStorage);
    liveOpen=request=>{setRequest(request);save();syncUrl();render();return true;};render();
    return {render,open:liveOpen,destroy(){win.removeEventListener('course:import',importState);win.removeEventListener('storage',onStorage);delete container.dataset.principalMounted;liveOpen=null;}};
  }
  return {modules,cases,projects,storageKey,initial,normalize,mergeStates,merge:mergeStates,evaluate,assessWriting,stageStatus,progress,snapshot,exportMarkdown,mount,open};
});

/* Original fictional cases. Each choice has a cost and a subsequent event. */
(function(root,factory){const data=factory();if(typeof module==='object'&&module.exports)module.exports=data;if(root)root.LeadershipData=data;})(typeof globalThis==='undefined'?null:globalThis,function(){
'use strict';
const project='capstone-principal-leadership';
const references=[
 {title:'GitLab：Principal Engineer 的跨團隊責任',url:'https://handbook.gitlab.com/job-description-library/engineering/engineering-management/'},
 {title:'StaffEng：與高階主管討論決策',url:'https://staffeng.com/guides/present-to-executives/'},
 {title:'StaffEng：讓其他人帶領重要工作',url:'https://staffeng.com/guides/create-space-for-others/'},
 {title:'Google SRE：事故中的分工與溝通',url:'https://sre.google/workbook/incident-response/'},
 {title:'Google SRE：推動組織改變',url:'https://sre.google/workbook/organizational-change/'},
 {title:'Amazon：提出異議與共同承擔決定',url:'https://www.aboutamazon.com/about-us/leadership-principles'}
];
const scenarios=[
 {
  id:'listen',title:'產品團隊為什麼不想採用？',skill:'聆聽與影響力',
  brief:'岸線公司有六個產品團隊。你提出統一事件平台，估計每季可省 18 個工程週，但每個團隊得先投入兩週才能接入。你沒有這些團隊的人事決定權，下週卻得交出第一批採用名單。',
  stakeholders:[
   {name:'林穎 · 產品主管',interest:'月底客戶承諾',words:'平台的好處我懂，但這兩週會讓續約功能延後。誰能幫我承擔？'},
   {name:'周禾 · 值班工程師',interest:'故障時能自己處理',words:'凌晨兩點如果平台出問題，我要等另一隊醒來嗎？'},
   {name:'許庭 · 平台主管',interest:'本季要有採用結果',words:'我們做了半年，需要有人真的用。也許該請 CTO 訂期限。'}
  ],
  variants:[
   {label:'第一個試點',context:'你可以借出一位平台工程師一週。產品團隊正在進行續約。',twist:'訪談後才知道，產品需要的歷史事件查詢尚未被列入平台範圍。',question:'原本的承諾要如何改？誰要付出什麼？'},
   {label:'沒有額外人力',context:'所有團隊都滿載，你沒有可借出的工程師。期限仍是本季。',twist:'一個團隊願意提供真實流量與測試，但只接受不影響原服務的 shadow 試點。',question:'怎麼把參與門檻降到對方願意試，又保留有用的驗證？'},
   {label:'上次合作失敗',context:'同一產品團隊上次採用共用平台後曾被迫停掉必要功能。',twist:'對方願意談，但要求能自行退出，並由你公開承認先前忽略的需求。',question:'你要如何修復信任，讓退出權與平台演進同時成立？'}
  ],
  prompt:'寫一則給產品主管的訊息，說明你理解的顧慮、具體提議，以及想先問的問題。',
  revisionPrompt:'收到新資訊後，重新寫給產品主管。保留你會做的承諾，也清楚說明代價。',
  followupPrompt:'兩週後要觀察什麼？由誰決定繼續、調整或退出？',
  choices:[
   {id:'pilot',title:'共同設計一個可退出的試點',reason:'縮小接入範圍，讓採用者一起決定驗收方式。',event:'產品願意安排一次設計討論，但要求先解決自己的工作障礙。平台本季的全面推廣會延後。',signals:[['本季範圍','1 個試點'],['主要代價','平台需補接入工具']]},
   {id:'sponsor',title:'請主管協調優先順序與資源',reason:'把續約功能與平台投資放在同一場資源討論。',event:'CTO 同意支持這個方向，產品主管則要求把延後續約功能的損失一併送審。各隊都在等具體的資源承諾。',signals:[['決策層級','跨團隊資源會議'],['主要代價','必須公開機會成本']]},
   {id:'service',title:'先提供一項產品立即用得到的服務',reason:'以歷史查詢或接入工具換取真實使用回饋。',event:'兩個團隊提出不同需求。你獲得早期使用者，也面臨平台逐漸變成客製服務的壓力。',signals:[['初期需求','2 種不同工作流程'],['主要代價','需要訂支援與退出範圍']]}
  ],
  criteria:['能準確說出採用者的成本，並用問題確認自己的理解','提議包含交換條件、可退出試點與雙方責任','新資訊確實改變承諾，採用成效連到對方的工作結果'],
  lesson:[
   '反對意見通常包含你還沒有納入的成本。產品主管擔心續約，值班工程師擔心失去控制，平台主管擔心投入沒有結果。先把每個人正在保護的東西說準，提案才有共同討論的起點。',
   '把「你們為什麼不配合」改成「接入後，哪一段工作會比現在更難？」。回述對方最強的顧慮，請對方修正。然後提出一個具體交換：平台提供相容轉接與故障操作工具，產品提供小流量試點和真實工作回饋。',
   '試點要有退出方式。先選一個有代表性的工作流程，約定觀察時間、成功條件與誰能停止。採用速度值得追蹤，採用者完成工作的時間與支援負擔更能決定是否擴張。'
  ],
  example:'「你們月底的續約功能需要兩位工程師，我原本排的接入會直接撞期。我提議先只接一條不影響正式流量的事件，平台負責轉接和歷史查詢。你們願意提供一小時走一次故障流程嗎？兩週後一起看查詢時間和新增維運負擔，再決定要不要擴大。」',
  debrief:'比較你的初稿與修訂：你是否只是補更多說明，或是真的改變了範圍、資源與決定權？請採用者指出哪個承諾最有幫助。'
 },
 {
  id:'alignment',title:'兩位 Staff 都有道理，誰來決定？',skill:'處理分歧與決策主持',
  brief:'付款團隊想拆出獨立服務來降低發布耦合；訂單團隊則主張留在同一個交易裡，以免事後還得補償。兩位 Staff 已經爭論三週，距離下一個檔期只剩六週。你必須讓決策能往前推進。',
  stakeholders:[
   {name:'高霖 · 付款 Staff',interest:'降低跨隊發布等待',words:'我們每次等訂單發布就要多卡兩天，這已經拖慢產品實驗的腳步了。'},
   {name:'江毓 · 訂單 Staff',interest:'退款與帳務可解釋',words:'延遲補償會讓客服看到互相矛盾的狀態，出事誰要負責收拾？'},
   {name:'陳玟 · 客服主管',interest:'一個能對客戶說明的狀態',words:'不用告訴我有幾個微服務，我只想知道客戶現在到底能不能退款。'}
  ],
  variants:[
   {label:'六週檔期',context:'可用一週做窄範圍實驗，不能延後檔期。',twist:'新的退款資料顯示 2% 退款需要跨日人工介入；其中包含最高價值客戶。',question:'你會改哪個決策標準，又該如何向持不同意見的人交代？'},
   {label:'決策者離席',context:'原定的架構決策者將休假三週，你需要取得可執行的授權。',twist:'付款團隊提議自己先上線，訂單團隊認為已違反先前共識。',question:'要怎麼重新釐清誰可以做什麼決定，而不讓討論重回原點？'},
   {label:'真正的問題變了',context:'兩隊的團隊編制即將調整，三個月後可能合併。',twist:'量測顯示等待主要來自人工審核，服務邊界只占一天中的二十分鐘。',question:'要怎麼撤回大家花了很多心血的架構提案，同時肯定並保留雙方的貢獻？'}
  ],
  prompt:'寫一段主持會議的開場，說出雙方最強的論點、共同標準與決策方式。',
  revisionPrompt:'對兩位 Staff 公布新決定，說明這次採納了哪個證據，以及如何保留仍有價值的異議。',
  followupPrompt:'哪些新證據出現時會重開討論？誰負責把這些證據找出來？',
  choices:[
   {id:'experiment',title:'用一週實驗補齊決策所需的證據',reason:'先約定好要量什麼、何時收手，以及最後由誰拍板。',event:'兩隊同意撥出人力，但希望你先定義哪種結果足以翻轉結論。檔期可用時間因此少了一週。',signals:[['剩餘時程','5 週'],['下一個交付','雙方同意的實驗判準']]},
   {id:'decide',title:'按共同標準做出可撤回決定',reason:'指名負責人，保留異議及重新評估條件。',event:'實作可以開始。另一位 Staff 願意配合，但要求自己的風險分析被保留，且有明確回頭條件。',signals:[['可立即開始','第一階段實作'],['主要代價','需要持續檢驗關鍵假設']]},
   {id:'boundary',title:'為高風險流程保留例外',reason:'先拆可獨立處理的部分，帳務流程維持原交易邊界。',event:'兩隊找到共同範圍，客服卻需要理解兩種處理路徑。介面和操作手冊的工作增加。',signals:[['架構路徑','2 種處理方式'],['主要代價','例外的長期維護']]}
  ],
  criteria:['能公平呈現兩方最強論點及共同成果','選擇前說清楚標準、決策權與期限','保留異議並以新證據修訂，決定後各方知道自己的責任'],
  lesson:[
   '主持分歧時，把人、主張與決策程序分開。請每一方先替另一方重述最有力的理由，再列出真正會讓方案排名改變的未知。這能把「你不懂我的設計」變成可驗證的問題。',
   '判準要在選方案之前說清楚：使用者能否得到一致的退款說明、發布等待減少多少、六週內能交付的範圍。對每個標準指派取證方式與期限。當資訊已足夠，指定有責任承擔結果的人做決定。',
   '形成承諾不需要每個人都喜歡同一方案。決策文件保留異議、選擇理由與重開條件，讓反對者的專業成為後續監測的來源。新證據翻轉結論時，直接說明哪個假設變了。'
  ],
  example:'「高霖在解決兩天的發布等待，江毓在保護退款語意，兩個目標都要保留。本週只驗證高價值退款的跨日補償。由我在週五依結果決定第一階段邊界；客服看不懂狀態就不擴張。江毓請幫忙設計最難的反例，高霖負責可重跑的發布流程。」',
  debrief:'一位反對者能否重述最後的決定與自己的工作？如果只能說「上面決定了」，請補上他仍能影響結果的部分。'
 },
 {
  id:'executive',title:'主管只給你三分鐘',skill:'向上溝通與資源取捨',
  brief:'你要替下一季的 AI 平台爭取資源。自建要花 24 個工程週；外購雖然只要 12 個工程週，但每年會多出 180 萬授權費；折衷的試點方案則是先投 6 個工程週跑六週看看。CTO、財務跟產品主管只給你三分鐘聽簡報。（以下金額均為本練習的假設值。）',
  stakeholders:[
   {name:'吳岑 · CTO',interest:'今年能持續迭代的能力',words:'我要知道這個選擇六個月後會留下什麼。'},
   {name:'連敏 · 財務主管',interest:'現金與選擇權',words:'最糟的情況會付出多少？我們何時可以停止？'},
   {name:'何予 · 產品主管',interest:'下季交付的客戶結果',words:'你要我延後哪個承諾？請具體說。'}
  ],
  variants:[
   {label:'下一季投資',context:'可用 24 工程週，產品希望八週後讓第一位客戶使用。',twist:'財務臨時把人力預算減半，且禁止新增年度合約。',question:'請直接更新你的請求、停止的工作與仍能交付的結果。'},
   {label:'數據被質疑',context:'延遲測試改善 35%，但來自小型內部資料集。',twist:'CTO 指出高價值客戶的長輸入未包含在測試中，這類需求占營收 40%。',question:'你會維持、縮小還是撤回投資？下一個最便宜的驗證是什麼？'},
   {label:'研究與產品爭算力',context:'研究提出高潛力方向，產品則需要穩定推論容量。兩者合計超出現有資源。',twist:'研究結果只在單一 random seed 成功，但產品尖峰已經讓付費客戶卡在排隊了。',question:'如何在保留研究選擇權的同時，對已經發生的客戶體驗問題負責？'}
  ],
  prompt:'用一小段決策摘要講清楚要主管拍板什麼、你的建議、代價，以及支撐論點的證據。',
  revisionPrompt:'主管提出新限制後，寫出可以當場討論的新建議。',
  followupPrompt:'下次向主管回報時，出現哪個結果會讓你決定停損或擴大投入？',
  choices:[
   {id:'build',title:'投入自建並保留內部能力',reason:'選擇可掌握的長期路線，公開本季的機會成本。',event:'CTO 願意支持長期能力，產品主管則要求你明列被擠掉的客戶功能，以及八週內就能用的最小範圍。',signals:[['人力','24 工程週'],['主要壓力','本季交付取捨']]},
   {id:'buy',title:'採購以換取交付時間',reason:'把供應商退出機制、費用成長與資料邊界一併送審。',event:'產品同意加快交付，財務要求看到兩年的費用預估、用量翻倍情境與退出方案。',signals:[['人力','12 工程週'],['年度新增費用','180 萬']]},
   {id:'option',title:'先用六週試點買下關鍵資訊',reason:'事先訂出試點後加碼、停止或轉向的門檻。',event:'財務願意保留選擇權，CTO 追問：六週後到底會釐清什麼問題，免得只是把同一個決定往後拖？',signals:[['第一階段人力','6 工程週'],['下一個決定','六週後是否擴大']]}
  ],
  criteria:['開頭清楚提出決策請求、建議與機會成本','依聽眾關注的結果呈現證據與未知','面對新限制能調整方案，說明停止條件與下一個決策時間'],
  lesson:[
   '高階主管需要的是一個能討論的決定。第一段交代情境中最重要的變化、現在要決定什麼、你的建議，以及不選另一條路的代價。技術推導放在可追問的附錄，摘要保留會改變決策的數字。',
   '會前讓真正承擔代價的人看過提案。產品主管若得延後功能，他的反對會改變你的範圍；財務若有現金限制，你需要提出分段投入。把限制帶進會議，主管才有足夠資訊做選擇。',
   '被追問時先回答問題，再補理由。若證據不足，提出一個有時限、能區分方案的實驗。例如六週試點應涵蓋最有價值客群，且預先定義停止條件。投入本身會消耗選擇權，因此也要比較不做與延後。'
  ],
  example:'「我建議先核准 6 工程週的試點，延後內部報表兩週。目標是確認長輸入客戶的成本與延遲是否同時達標；現有測試還沒涵蓋這群客戶。第六週若未達門檻就停止自建，保留採購評估。今天需要你決定的是這 6 工程週的優先順序。」',
  debrief:'把第一段交給不熟悉架構的人。他能否在三十秒內說出你需要的決定與代價？請他指出哪個數字真的影響選擇。'
 },
 {
  id:'delegation',title:'你不在兩週，團隊能自己決定嗎？',skill:'授權、教練與接班',
  brief:'你要離開專案兩週，第一次帶跨團隊遷移的工程師若安提出和你不同的方案。時程吃緊，主管希望你把最難部分做完再走。你要讓專案交付，也讓下一位技術領導者成長。',
  stakeholders:[
   {name:'若安 · 新任技術負責人',interest:'真正負責一個決定',words:'我願意承擔，但每個選擇最後都被改成你的版本，我不知道我的權限到哪裡。'},
   {name:'方齊 · 工程主管',interest:'可預期的交付',words:'這次對公司很重要。你直接做應該比較快。'},
   {name:'沈宜 · 相依團隊負責人',interest:'穩定的聯絡與決策窗口',words:'我到底應該找你，還是找若安？'}
  ],
  variants:[
   {label:'第一次授權',context:'若安已完成單隊功能，還沒有主持過跨隊遷移。你仍有三天可陪同。',twist:'若安選擇先遷移較小客群，與你原本的順序不同，但風險分析完整。',question:'你會給什麼回饋？哪些屬於結果、哪些只是你的習慣？'},
   {label:'第一次延誤',context:'離開前一週，原定試點落後兩天。',twist:'主管要求你接手。若安指出落後來自另一隊未交付的介面，並提出替代測試。',question:'如何幫忙移除障礙，同時維持若安的責任與決策空間？'},
   {label:'授權邊界被碰到',context:'若安可以決定低風險客群，跨區切換需要額外審查。',twist:'客戶要求提早跨區上線。若安主動停下來請你決定，距交付只剩一天。',question:'你如何處理升級，並讓他理解下一次可自行判斷的依據？'}
  ],
  prompt:'寫給若安與相依團隊：他能決定什麼、你提供什麼支援，以及什麼情況需要升級。',
  revisionPrompt:'面對若安的新選擇，寫一段具體的教練回饋與更新後的授權安排。',
  followupPrompt:'你離開兩週後，如何觀察團隊的獨立決策能力？',
  choices:[
   {id:'bounds',title:'把結果與決策邊界交給若安',reason:'他選做法，你提供風險判準、資源與固定回饋時間。',event:'若安開始主持相依團隊會議，提出不同於你的順序。你要判斷是否真的碰到風險邊界。',signals:[['決策窗口','若安'],['你的投入','兩次教練討論']]},
   {id:'pair',title:'共同完成一次關鍵決策，再交棒',reason:'讓若安主持，由你示範該怎麼問問題與找證據。',event:'第一次審查順利，但相依團隊仍習慣直接問你。需要公開交棒，並讓下一場會議由若安獨立主持。',signals:[['第一場審查','共同主持'],['下一個檢驗','若安獨立帶領']]},
   {id:'rescue',title:'你先扛下本次最高風險切換',reason:'為緊急交付承擔技術拍板，同時安排後續真正的授權。',event:'近期交付風險下降，若安卻失去重要練習。主管開始預期每次困難都由你接手。',signals:[['近期結果','你負責切換'],['後續代價','需要重新建立接班機會']]}
  ],
  criteria:['授權包含真實決策權、結果標準、資源與升級邊界','回饋針對風險與結果，讓對方能保有合理不同的做法','把教練、公開交棒與獨立決策結果納入交接'],
  lesson:[
   '授權要交出一部分判斷權。如果只把工作切成小塊派出去，所有關鍵拍板仍得經過你點頭，團隊最後只會學會等你指示。說清楚目標、限制、對方可自行決定的範圍，以及何時需要找你。',
   '教練回饋從觀察開始：「這個方案沒有測跨日退款」比「你的判斷不夠成熟」有用。問對方打算怎麼驗證，再提供必要背景。對方選擇不同的方法時，用共同的結果與風險標準評估。',
   '公開把決策窗口交給下一位領導者。你可以替他取得資源、移除跨隊障礙、在失敗時共同承擔；也要留出能讓他獨立主持與修正的空間。幾週後看團隊有哪些決定已能自己做。'
  ],
  example:'「低風險客群的遷移順序由你決定，驗收是退款語意和回復演練都通過。跨區與不可逆 schema 變更找我和資料負責人審查。下週的跨隊會議由你主持；有人直接找我，我會把問題帶回你那裡。我們週三只一起檢查你最不確定的風險。」',
  debrief:'找出你原稿中所有「先給我看」的要求。每一項都能說出必要的風險理由嗎？把其餘決定交回負責人。'
 },
 {
  id:'incident',title:'服務出事，所有人同時問你',skill:'危機溝通與承擔責任',
  brief:'付費客戶出現重複扣款，客服、主管與工程師同時找上你。影響範圍還沒完全確認，你是最熟系統的人，也很可能會成為事故指揮官。距離下一次對外更新只剩十五分鐘。',
  stakeholders:[
   {name:'李芮 · 客服負責人',interest:'讓客戶知道下一步',words:'客戶一直問何時恢復，銷售已經說一小時內會好。'},
   {name:'鄭川 · 當班工程師',interest:'能專心止血',words:'我正在確認重送問題，訊息一直打斷我。'},
   {name:'溫可 · 事業主管',interest:'使用者損失與決策',words:'要暫停交易嗎？我們需要現在決定的資訊。'}
  ],
  variants:[
   {label:'原因尚未清楚',context:'目前確認 18 筆重複扣款，總量還在查。尚未找到可安全回退的版本。',twist:'十五分鐘後發現問題始於一週前；暫停今天的發布無法消除既有積壓。',question:'如何更新先前說法、選擇止血與修復順序，並給下一個更新時間？'},
   {label:'你的變更被懷疑',context:'事故發生在你推動的遷移後，主管要求說明誰批准。',twist:'新證據顯示你的測試漏掉了重試窗口，但另一個舊問題也放大了影響。',question:'怎麼承擔自己的判斷，同時讓團隊繼續提供壞消息與修復線索？'},
   {label:'客戶承諾不一致',context:'銷售對不同客戶給了不同恢復時間，工程團隊還沒有可信的估計。',twist:'止血成功，但對帳還需要數小時；一位大客戶希望立刻重新啟用全部交易。',question:'如何分別說清楚止血、恢復與補償進度，讓客戶能決定自己的操作？'}
  ],
  prompt:'寫出內部分工，以及可以直接交給客服的第一則客戶更新。',
  revisionPrompt:'拿到新證據之後，更新給客戶的說明，並向主管提出新的決策請求。',
  followupPrompt:'事故後要改哪個條件？誰負責，又該如何觀察使用者是否恢復？',
  choices:[
   {id:'roles',title:'拆開指揮、處理與溝通責任',reason:'你主持決策，工程師止血，客服負責定期更新。',event:'訊息變得集中，工程師能連續排查。你要維持共同事實，避免內部與客戶說法分歧。',signals:[['工作分工','指揮／處理／溝通'],['更新節奏','每 15 分鐘']]},
   {id:'technical',title:'你先處理止血，請同事接指揮',reason:'最熟悉系統的人處理關鍵技術工作，同時明確交接決策。',event:'技術排查加快，同事要求你用兩分鐘交代風險、已做的事與下一個決策點。',signals:[['你的責任','技術止血'],['必要交接','風險與決策窗口']]},
   {id:'pause',title:'先暫停受影響交易，再縮小範圍',reason:'暫時犧牲可用性，控制新增使用者損失。',event:'新扣款暫停，客戶無法完成付款。主管需要知道何時可以安全恢復部分流量。',signals:[['立即效果','停止新增扣款'],['主要代價','交易暫停造成損失']]}
  ],
  criteria:['內部指揮、技術處理與對外溝通有明確負責人','訊息清楚區分已知影響、正在處理的事、可採行動與下次更新','新證據到來時修正說法，承擔自身決策並改善導致事故的條件'],
  lesson:[
   '重大事故同時有技術工作和協調工作。先指名誰做決定、誰帶排查、誰回應詢問，再建立大家共用的事實與時間線。最懂系統的人可以去止血，指揮官則負責讓其他人知道正在發生什麼。',
   '客戶更新要涵蓋影響範圍、目前動作、客戶可採行動與下次更新時間。還抓不準恢復時間的時候，改承諾下一次同步進度的時間點。主管摘要則突出需要的決定：是否暫停交易、借用哪些人力、會造成什麼損失。',
   '先前說法被推翻時，直接更新原因和影響範圍。事故後回顧自己做過的判斷、當時可取得的資訊與缺少的條件，選擇能改變下一次結果的改善。讓提出壞消息的人獲得支持，團隊才會及早揭露問題。'
  ],
  example:'「目前確認部分付款出現重複扣款，我們已暫停受影響路徑並核對歷史交易。請先不要重試這批付款，客服會協助確認個別狀態。恢復時間仍在評估，我們會在 14:30 更新影響範圍與退款安排。內部由若安帶止血、李芮統一客戶更新，我負責暫停與恢復的決策。」',
  debrief:'把同一份訊息分別交給值班工程師、客服與主管。他們各自能立即做什麼？刪除與該對象無關的細節，補足真正需要的決定。'
 },
 {
  id:'adoption',title:'半年後，真的有人變得更好嗎？',skill:'組織採用與影響評估',
  brief:'事件平台上線半年，六隊中五隊已註冊。主管準備宣布成功。你發現三隊仍靠人工轉接，支援工單增加；一位新任 tech lead 卻已能自己處理遷移例外。你要決定下一季投資。',
  stakeholders:[
   {name:'邱廷 · 採用團隊',interest:'日常工作能省時間',words:'註冊很快，真正接上正式流程花了三週，文件沒涵蓋我們的例外。'},
   {name:'莊念 · 新任 tech lead',interest:'能獨立改變做法',words:'我寫了例外決策指南，兩個團隊開始自己討論處理方式。'},
   {name:'柯易 · 贊助主管',interest:'下一季資源要有理由',words:'我們投入不少了，你要繼續擴張、修正，還是停止？'}
  ],
  variants:[
   {label:'註冊數很好看',context:'採用五隊中，只有兩隊每週穩定完成真實任務。',twist:'一個穩定使用的團隊表示，改善主要來自自己重寫流程，平台只占小部分。',question:'怎麼公平描述平台貢獻、同事貢獻與下一季投資？'},
   {label:'中央要求全面導入',context:'主管希望把註冊率從五隊推到六隊，最後一隊有特殊客戶需求。',twist:'最後一隊提出更便宜的相容介面方案，且願意維護測試。',question:'什麼該統一、什麼留給各隊自主？這個例外又該怎麼評估？'},
   {label:'你已成為瓶頸',context:'所有例外仍排隊等你核准，每週占你十二小時。',twist:'新任 tech lead 寫的指南已經能擋掉八成案例，不過他第一次獨立拍板時出了點小狀況。',question:'要怎麼改進判準與回饋，而不把決策權全部收回？'}
  ],
  prompt:'向贊助主管提出下一季建議，說明真實結果、其他團隊的貢獻與要改的地方。',
  revisionPrompt:'收到新的採用結果後，修改投資與推廣安排，並說清楚誰接手。',
  followupPrompt:'選一個真實或專案演練情境：如何觀察別人能獨立完成工作，以及使用者得到的改善？',
  choices:[
   {id:'workflow',title:'集中修好一個完整工作流程',reason:'縮小推廣，先降低採用者的支援成本。',event:'短期註冊成長停下來，兩隊願意共同驗證接入與故障操作。你需要向主管解釋新的成功指標。',signals:[['下一季焦點','2 隊的完整任務'],['觀察結果','完成時間與支援工時']]},
   {id:'delegates',title:'支援各隊的技術領導者共同維護',reason:'把例外判準、教練與跨隊回饋變成共同工作。',event:'各個團隊開始提出改法，平台需要讓出部分決策權，也要建立相容性和升級邊界。',signals:[['決策窗口','各隊 tech lead'],['觀察結果','獨立處理的決策']]},
   {id:'stop',title:'停止低價值部分，保留有效能力',reason:'公開已花成本，依未來價值重新分配投入。',event:'團隊擔心半年努力被否定。你需要說明保留的成果、轉移的責任，以及停止後如何照顧現有使用者。',signals:[['下一季投入','依保留能力重新安排'],['必要交接','既有使用者與支援期限']]}
  ],
  criteria:['成效連到真實任務、使用者結果與維護成本，能討論替代解釋','採用者回饋會改變推廣、例外與投資選擇','明確分配後續決策與教練責任，讓他人能獨立判斷'],
  lesson:[
   '影響評估從工作是否改善開始。註冊率、文件數與會議次數只能描述活動量；完成任務的時間、支援負擔與獨立決策能力，才會決定下一季值不值得繼續投資。把結果放回具體使用情境來看。',
   '結果改善時，追問同時還發生了什麼：流量組成變了嗎？另一隊是否重寫流程？最困難的使用者是否退出？公平說明你的貢獻與其他人的貢獻，能讓下一個投資更準確。',
   '組織能力要能離開你持續運作。放手讓下一位技術領導者去主持架構審閱、維護例外判準並取得資源。一次失誤剛好用來修補決策邊界；持續確認別人是否已能講清判斷依據，並獨立處理新情境。'
  ],
  example:'「五隊註冊，但只有兩隊穩定完成正式任務；我們先不追求全面導入。下一季投入接入工具與故障操作，把三週接入時間降到各隊同意的門檻。流程改善由採用團隊主導，平台負責相容介面。例外審查交給兩位 tech lead，四週後看支援工時與獨立處理情形。」',
  debrief:'如果審閱者問你：「拿掉你的名字之後，這套做法還能怎麼繼續轉下去？」請直接用具體的負責人、決策機制跟使用者成果來回答。'
 }
];
const soloPractice={
 "listen": {
  "labels": [
   "聽見對方的成本",
   "交換條件與決策權",
   "讓結果改變承諾"
  ],
  "challenge": {
   "speaker": "林穎 · 產品主管",
   "words": "「我理解你希望這季開始採用。續約功能和接入如果撞期，誰能調整承諾？你希望我先答應哪一部分？」",
   "replyPrompt": "直接回覆林穎，說清楚你還需要了解什麼，以及誰有權決定這項取捨。",
   "question": {
    "id": "challenge",
    "criterion": 0,
    "prompt": "面對這段反對意見，你最需要先處理哪件事？",
    "options": [
     {
      "id": "0",
      "text": "把平台每季可省的 18 個工程週拆成各隊看得懂的數字",
      "feedback": "省下多少工時能幫你爭取長期投資，但林穎現在擔心的是月底的客戶承諾誰來扛。得先把眼前的取捨講清楚。"
     },
     {
      "id": "1",
      "text": "確認會延後哪個客戶承諾，讓有權調整時程的人一起決定投入",
      "feedback": "對，你直接接住了她正在保護的客戶結果，也把調整承諾的決定放回有權拍板的人手上。"
     },
     {
      "id": "2",
      "text": "先請她給個口頭同意，再讓工程師自己安排時間接入",
      "feedback": "只拿口頭同意，工程師還是得同時做兩份工。這等於把沒解決的取捨往下丟給執行的人。"
     }
    ],
    "answer": "1",
    "reasoning": "她並沒有否定平台的價值，卡住的地方在於：接入成本現在就要付，省下的工時以後才看得到。得把兩邊的承諾放進同一個決策裡談。"
   }
  },
  "reviews": [
   {
    "facts": [
     "平台能借出一位工程師一週。",
     "每隊完整接入原估需要兩週。",
     "下週需要提出第一批採用名單。"
    ],
    "proposals": [
     {
      "label": "甲",
      "text": "平台會接手完整接入的兩週工作，你們只要提供資料。我們先宣布這隊採用，月底一起看結果。"
     },
     {
      "label": "乙",
      "text": "先選一條不影響正式流量的流程；平台用一週完成轉接原型，產品提供一次故障操作回饋。完整接入另行決定，雙方都可以隨時停止試點。"
     }
    ],
    "rewritePrompt": "把甲最需要修改的一句，改成你目前真的兌現得了的承諾。",
    "questions": [
     {
      "id": "verdict",
      "criterion": 1,
      "prompt": "照目前的資料來看，哪個做法站得住腳？",
      "options": [
       {
        "id": "0",
        "text": "甲的提案可以照目前內容採用",
        "feedback": "甲答應平台扛下兩週完整接入，但你手邊只有一週的借調人力，還提早把試點算成正式採用，這兩筆帳都對不上。"
       },
       {
        "id": "1",
        "text": "乙的提案可以照目前內容採用",
        "feedback": "沒錯，乙把人力限制直接變成試點範圍，只承諾做得出來的一週原型，也把正式接入留到驗證之後。"
       },
       {
        "id": "2",
        "text": "兩份都需要先改一個關鍵承諾",
        "feedback": "甲確實超過人力上限，不過乙已經把範圍縮到一週內能交付，也給產品方退出權，照這樣就能動了。"
       }
      ],
      "answer": "1",
      "reasoning": "乙把目前的人力上限直接轉成範圍邊界，並保留完整接入的決定權。甲答應了還沒拿到的人力，也太早把試點當成採用成果。"
     },
     {
      "id": "evidence",
      "criterion": 1,
      "prompt": "哪一個已知的人力上限，讓甲的完整承諾目前站不住腳？",
      "options": [
       {
        "id": "0",
        "text": "平台能借出一位工程師一週。",
        "feedback": "就是這條。手邊只有一週人力，甲卻直接承諾扛下兩週的完整接入，剩下的工時等於沒著落。"
       },
       {
        "id": "1",
        "text": "每隊完整接入原估需要兩週。",
        "feedback": "兩週是原本估算的工作量；真正讓甲吃不下這份工作的，是平台實際能借出的人力只有一週。"
       },
       {
        "id": "2",
        "text": "下週需要提出第一批採用名單。",
        "feedback": "時程壓力說明為什麼大家急著填名單，但這不會直接讓甲多出工程人力；真正卡住承諾的是可借調的一週限制。"
       }
      ],
      "answer": "0",
      "reasoning": "最直接的限制是「平台能借出一位工程師一週」。乙把這個上限變成一週的原型範圍，甲卻開了兩週完整接入的支票，還提早把試點計成正式採用。"
     }
    ]
   },
   {
    "facts": [
     "所有團隊都已滿載，沒有可借出的工程師。",
     "產品團隊仍要完成續約功能。",
     "平台需要取得真實工作回饋。"
    ],
    "proposals": [
     {
      "label": "甲",
      "text": "請雙方先各排半天確認一個工作流程和退出條件，用既有資料做離線重播；新增的支援工時再一起從目前排程中取捨。"
     },
     {
      "label": "乙",
      "text": "產品照常做續約，平台包辦接入與維運，這樣就不會增加任何團隊的負擔；兩週後直接切正式流量。"
     }
    ],
    "rewritePrompt": "你會怎麼改寫乙的第一句，讓對方看得見真正的成本？",
    "questions": [
     {
      "id": "verdict",
      "criterion": 1,
      "prompt": "照目前的資料來看，哪個做法站得住腳？",
      "options": [
       {
        "id": "0",
        "text": "甲的提案可以照目前內容採用",
        "feedback": "沒錯，甲把兩邊要花的時間和退出條件都攤開來談，先用離線重播拿回饋，不硬塞正式流量。"
       },
       {
        "id": "1",
        "text": "乙的提案可以照目前內容採用",
        "feedback": "乙說「不會增加任何團隊的負擔」，可是平台團隊也滿載，不可能憑空包辦接入跟維運，還打算兩週後直接切正式流量。"
       },
       {
        "id": "2",
        "text": "兩份都需要先改一個關鍵承諾",
        "feedback": "乙確實藏了平台的人力成本，不過甲只請雙方各花半天對焦，並把支援工時放進排程取捨，已經是滿載下做得到的方案。"
       }
      ],
      "answer": "0",
      "reasoning": "甲把少量的時間投入和必須取捨的工時講清楚，先拿離線回饋再決定要不要接入。乙把平台要多扛的工作說成「沒有負擔」，但平台自己也早就滿載了。"
     },
     {
      "id": "evidence",
      "criterion": 1,
      "prompt": "哪項事實直接推翻了乙說「可以包辦全部接入、不增加負擔」的說法？",
      "options": [
       {
        "id": "0",
        "text": "所有團隊都已滿載，沒有可借出的工程師。",
        "feedback": "這條直接打臉乙的「零負擔」承諾。平台本身也在滿載名單裡，沒有多餘人力可以憑空吃下接入與維運。"
       },
       {
        "id": "1",
        "text": "產品團隊仍要完成續約功能。",
        "feedback": "這點說明了為什麼產品不能停下續約，但乙主打的是「平台全包」，真正讓這個全包承諾破功的是平台自己也沒有多餘人力。"
       },
       {
        "id": "2",
        "text": "平台需要取得真實工作回饋。",
        "feedback": "拿回饋是這次合作的目的，但不代表平台就有額外人力包辦維運；真正限制乙方案的是所有團隊都已滿載。"
       }
      ],
      "answer": "0",
      "reasoning": "關鍵事實在「所有團隊都已滿載，沒有可借出的工程師」。甲把少量投入與排程取捨說在前面；乙卻把平台的額外維運說成零負擔，忽略了平台同樣沒有餘裕。"
     }
    ]
   },
   {
    "facts": [
     "上次採用共用平台時，產品曾被迫停掉必要功能。",
     "這次仍需要產品團隊提供真實使用情境。",
     "平台希望本季開始擴大採用。"
    ],
    "proposals": [
     {
      "label": "甲",
      "text": "這次由我親自保證不再發生，先照標準流程接入。我們會在季度回顧時收集所有不滿。"
     },
     {
      "label": "乙",
      "text": "先列出上次被迫停掉的必要工作，用代表性流程驗證；先約定退出時的資料、相容期限與負責人，再共同決定擴大的條件。"
     }
    ],
    "rewritePrompt": "替甲補上一個產品團隊能自己行使、不必等你點頭的權利。",
    "questions": [
     {
      "id": "verdict",
      "criterion": 1,
      "prompt": "照目前的資料來看，哪個做法站得住腳？",
      "options": [
       {
        "id": "0",
        "text": "甲的提案可以照目前內容採用",
        "feedback": "甲只給了個人口頭保證，還叫對方照標準流程先接、等季末再檢討，上次踩過雷的團隊不可能因為一句保證就再冒一次險。"
       },
       {
        "id": "1",
        "text": "乙的提案可以照目前內容採用",
        "feedback": "對，乙先把上次出事的必要功能列出來驗證，也把退場的資料處理跟期限訂死，讓產品團隊真正握有退出權。"
       },
       {
        "id": "2",
        "text": "兩份都需要先改一個關鍵承諾",
        "feedback": "甲的個人保證確實撐不住信任，但乙已經把驗證項目和退場機制都訂清楚了，照這樣談就夠具體。"
       }
      ],
      "answer": "1",
      "reasoning": "乙把對方上次失去掌控的經驗，轉成可驗證的檢查點和退出權。甲只靠個人保證，產品團隊還是得先把同樣的風險扛在身上。"
     },
     {
      "id": "evidence",
      "criterion": 1,
      "prompt": "哪段過去的經驗，讓你不能只給個人保證、必須把退出權寫清楚？",
      "options": [
       {
        "id": "0",
        "text": "上次採用共用平台時，產品曾被迫停掉必要功能。",
        "feedback": "就是這件事。因為上次發生過「想退退不掉、只能砍功能」的實質傷害，空口保證沒用，對方需要看得到、做得到的退出機制。"
       },
       {
        "id": "1",
        "text": "這次仍需要產品團隊提供真實使用情境。",
        "feedback": "這說明為什麼合作還得繼續，但沒有解釋為什麼甲的口頭保證不夠；對方真正防備的是上次功能被迫下線的前車之鑑。"
       },
       {
        "id": "2",
        "text": "平台希望本季開始擴大採用。",
        "feedback": "這是平台自己的時程目標。就算平台想趕在本季推廣，也不能用口頭保證蓋過對方上次被迫砍功能的歷史風險。"
       }
      ],
      "answer": "0",
      "reasoning": "決定性的背景是「上次採用共用平台時，產品曾被迫停掉必要功能」。乙把這個痛點轉成明確的驗證與退出權；甲只給個人擔保，風險依然全由產品承擔。"
     }
    ]
   }
  ],
  "transfers": [
   {
    "context": "資安團隊希望所有服務加入掃描。付款團隊同意目標，但掃描會讓熱修復多等 25 分鐘；而且共用掃描服務只在上班時間有人維護。",
    "recallPrompt": "先憑記憶寫下一個在這個情境裡依然適用的判斷原則。",
    "reasonPrompt": "寫出你現在會對對方說的話，並點出一個會讓你改變決定的新事實。",
    "question": {
     "id": "transfer",
     "criterion": 2,
     "prompt": "你會先提出哪種安排？",
     "options": [
      {
       "id": "0",
       "text": "把掃描放進所有發布流程，下季再回頭看等待時間",
       "feedback": "多等 25 分鐘會直接拖慢線上救火。現在就全面卡死，等於讓付款團隊自己吞下還沒談妥的風險。"
      },
      {
       "id": "1",
       "text": "先把一般發布與熱修復的路徑分開，講定值班責任和退出條件，再找一個服務試行",
       "feedback": "很到位。你把資安目標接進付款團隊的日常節奏，也正面處理了凌晨出事誰來救的問題。"
      },
      {
       "id": "2",
       "text": "讓付款團隊完全自己挑工具，之後只要回報使用率就好",
       "feedback": "給選工具的彈性有幫助，但共同的資安目標和半夜誰支援都還沒著落，回報使用率也看不出真實風險。"
      }
     ],
     "answer": "1",
     "reasoning": "換到新場景也是一樣，要把採用者正在扛的成本放進承諾裡。驗收標準不能只看覆蓋率，還要涵蓋風險降低、緊急修復時間跟值班負擔。"
    },
    "example": "「我們先挑一個服務試跑兩週。一般發布照常掃描，緊急熱修復走有期限的例外路徑；掃描服務壞掉由資安負責修，付款這邊回報等待時間。兩週後一起看風險跟搶修速度，再決定要不要推給其他服務。」"
   },
   {
    "context": "研究團隊想用共用資料集服務，但每次更新都要等平台人工審批。平台沒有多餘人力，研究的重現實驗每週因此卡住兩天。",
    "recallPrompt": "先憑記憶寫下一個在這個情境裡依然適用的判斷原則。",
    "reasonPrompt": "寫出你現在會對對方說的話，並點出一個會讓你改變決定的新事實。",
    "question": {
     "id": "transfer",
     "criterion": 2,
     "prompt": "哪種試點最能打開目前的僵局？",
     "options": [
      {
       "id": "0",
       "text": "針對低風險資料訂出可以自行執行的條件，先拿一組實驗量等待時間與支援成本",
       "feedback": "這樣既把常態更新的自主權還給研究團隊，也能把有限的平台人力留給真正高風險的例外。"
      },
      {
       "id": "1",
       "text": "平台直接承諾所有申請兩小時內審完，先不調整人力",
       "feedback": "平台本來就沒有多餘人力，硬壓兩小時 SLA 只會製造一個壓力更大、照樣塞車的人工瓶頸。"
      },
      {
       "id": "2",
       "text": "先把平台的使用說明寫清楚，等研究團隊更熟悉再考慮改流程",
       "feedback": "文件寫得再好，兩天還是得等人工點頭。這裡卡住的是審批權限，不是團隊看不懂操作。"
      }
     ],
     "answer": "0",
     "reasoning": "人力不夠的時候，可以縮小試點範圍並調整決策權；同時記得追蹤例外處理的工時，確認問題不是從一隊轉嫁到另一隊。"
    },
    "example": "「已核准來源的資料更新，我們先開放讓研究團隊自己觸發，由你們保留版本與重現紀錄；平台只審新來源的例外。兩週後一起比對等待時間跟處理例外的工時。」"
   },
   {
    "context": "內部 AI 助手曾把未發布文件引用給不該看到的人。目前只有平台團隊有權清除索引與快取；文件團隊要求能隨時撤回授權，而且要知道撤回後由誰動手清。",
    "recallPrompt": "先憑記憶寫下一個在這個情境裡依然適用的判斷原則。",
    "reasonPrompt": "寫出你現在會對對方說的話，並點出一個會讓你改變決定的新事實。",
    "question": {
     "id": "transfer",
     "criterion": 2,
     "prompt": "這次最應該先兌現哪個承諾？",
     "options": [
      {
       "id": "0",
       "text": "先全面接入並加強外洩監控，文件撤回後由各文件 owner 自行清除平台快取",
       "feedback": "文件 owner 根本沒有權限清平台快取，把責任交給動不了手的人會讓交接直接破功。得先把撤回與清除的責任交給有權處理的人。"
      },
      {
       "id": "1",
       "text": "先多收集幾組回答準確的案例，幫大家恢復對助手的信心",
       "feedback": "對方現在怕的是權限收不回來，準確率再高也沒辦法解除外洩的風險。先把撤回流程做出來、演練過才算數。"
      },
      {
       "id": "2",
       "text": "先拿一組測試文件實地演練撤回、清快取與責任交接，通過後再由文件團隊決定是否擴大",
       "feedback": "對，這讓對方親眼確認「收不回來」的風險已經解決，而且把要不要擴大的決定權留在他們手上。"
      }
     ],
     "answer": "2",
     "reasoning": "曾經出過包的團隊，能承受的風險門檻會完全不同。重建信任靠的不是口頭保證，而是一個可以親自按下去、確認清得掉的退出流程。"
    },
    "example": "「我們先只接測試文件，請你們親自操作一次撤回授權。平台負責把索引跟快取清乾淨，文件負責人確認查不到殘留內容；演練沒問題，你們再決定要開放哪些文件進來。」"
   }
  ]
 },
 "alignment": {
  "labels": [
   "呈現雙方最強理由",
   "先訂決策程序",
   "依證據重開決定"
  ],
  "challenge": {
   "speaker": "江毓 · 訂單 Staff",
   "words": "「你說先往前走，我願意配合。但如果客服又看到兩種退款狀態，我的反對會被怎麼處理？」",
   "replyPrompt": "回覆江毓：保留他最有力的顧慮，並說清楚這個反對意見接下來怎麼影響決策。",
   "question": {
    "id": "challenge",
    "criterion": 0,
    "prompt": "哪一種做法，最能把江毓的反對意見真正放進共同決定裡？",
    "options": [
     {
      "id": "0",
      "text": "在會議紀錄記上一筆江毓反對，然後請他一起配合最後的決定",
      "feedback": "光記在紀錄裡只是留存意見，沒有辦法在出事前改變範圍。你還得把他的退款風險轉成具體的驗收門檻。"
     },
     {
      "id": "1",
      "text": "請兩位 Staff 回去各寫一份完整設計，再交給大家投票決定",
      "feedback": "兩邊已經爭了三週，再寫完整設計只會繼續燒時間；投票也回答不了客服到底能不能接受狀態分歧。"
     },
     {
      "id": "2",
      "text": "把客服能否解釋退款狀態列成硬門檻，請江毓出最難的反例並約定重開討論的條件",
      "feedback": "對，這樣他的反對就直接變成驗證項目和邊界條件，配合實作的一方還是握有影響結果的槓桿。"
     }
    ],
    "answer": "2",
    "reasoning": "主持技術分歧時，要把雙方真正想保護的東西放進共同判準。高霖想保發布速度，江毓想保退款狀態不打架，兩個都得進門檻。"
   }
  },
  "reviews": [
   {
    "facts": [
     "最多能用一週補證據，檔期不能延後。",
     "客服需要能對客戶解釋同一筆退款的狀態。",
     "目前跨隊發布常多等兩天。"
    ],
    "proposals": [
     {
      "label": "甲",
      "text": "本週一起驗證發布等待與退款反例，週五由指定負責人依共同門檻決定第一階段；只要客服沒辦法對大客戶解釋跨日退款，就保留那條流程的原邊界。"
     },
     {
      "label": "乙",
      "text": "本週各做一個吞吐量測試，以吞吐量較高的方案為準；最後由兩隊共同承擔所有風險。"
     }
    ],
    "rewritePrompt": "替乙改寫判準與拍板方式，讓兩隊知道週五要看什麼、誰來做決定。",
    "questions": [
     {
      "id": "verdict",
      "criterion": 1,
      "prompt": "照目前的資料來看，哪個做法站得住腳？",
      "options": [
       {
        "id": "0",
        "text": "甲的提案可以照目前內容採用",
        "feedback": "對，甲把一週時限、雙方的核心顧慮、週五拍板的人跟退回原邊界的條件一次講清楚，兩隊都知道怎麼往下跑。"
       },
       {
        "id": "1",
        "text": "乙的提案可以照目前內容採用",
        "feedback": "乙拿吞吐量當唯一標準，完全沒回答客服怎麼解釋退款狀態；而且「共同承擔」聽起來客氣，其實等於沒人負責拍板。"
       },
       {
        "id": "2",
        "text": "兩份都需要先改一個關鍵承諾",
        "feedback": "乙確實偏離了爭議核心，不過甲已經有明確的一週實驗期限、負責人跟邊界條件，照這個節奏就能啟動。"
       }
      ],
      "answer": "0",
      "reasoning": "甲同時照顧到發布等待與退款狀態兩個重點，也講清楚什麼時候由誰拍板。乙換成了跟爭議無關的吞吐量指標，「共同承擔」也沒有指定誰來負責。"
     },
     {
      "id": "evidence",
      "criterion": 1,
      "prompt": "乙把吞吐量當作唯一門檻，哪項事實最直接點出它漏掉了關鍵的使用者結果？",
      "options": [
       {
        "id": "0",
        "text": "最多能用一週補證據，檔期不能延後。",
        "feedback": "一週時限限制的是驗證能做多大，但它沒有指出吞吐量指標漏掉哪個業務後果；真正被漏掉的是客服對客戶的退款說明。"
       },
       {
        "id": "1",
        "text": "客服需要能對客戶解釋同一筆退款的狀態。",
        "feedback": "就是這條。就算拆分後的系統吞吐量再高，只要狀態互相矛盾讓客服講不清，客戶體驗一樣出問題。"
       },
       {
        "id": "2",
        "text": "目前跨隊發布常多等兩天。",
        "feedback": "兩天等待說明了付款團隊為什麼想拆服務，但這不是吞吐量漏掉的使用者風險；被忽略的是客服需要一致的退款狀態。"
       }
      ],
      "answer": "1",
      "reasoning": "最直接的依據是「客服需要能對客戶解釋同一筆退款的狀態」。甲同時守住雙方要保的結果並指明拍板人；乙只比吞吐量，完全漏掉狀態一致性的業務要求。"
     }
    ]
   },
   {
    "facts": [
     "原定架構決策者將休假三週。",
     "兩隊的決定會影響同一條退款流程。",
     "距離檔期剩六週。"
    ],
    "proposals": [
     {
      "label": "甲",
      "text": "先取得書面授權：由代理人拍板第一階段範圍，跨隊退款語意則要兩隊一起拿出驗證證據；週五定案，重大條件改變再重開。"
     },
     {
      "label": "乙",
      "text": "各隊照自己的看法先開工，等原決策者回來再來統一介面；這三週夠大家先把大部分程式寫好了。"
     }
    ],
    "rewritePrompt": "把乙的「先各自開工」，改成一個有授權邊界、就算方向調整也收得回來的做法。",
    "questions": [
     {
      "id": "verdict",
      "criterion": 1,
      "prompt": "照目前的資料來看，哪個做法站得住腳？",
      "options": [
       {
        "id": "0",
        "text": "甲的提案可以照目前內容採用",
        "feedback": "對，甲先拿書面授權把決策空缺補起來，讓兩隊對著同一條邊界動工，才不會白做工。"
       },
       {
        "id": "1",
        "text": "乙的提案可以照目前內容採用",
        "feedback": "兩隊改的是同一條退款流程，在介面還沒定案前各自寫三週程式，等於把意見分歧硬做成沉沒成本，到時候更難收。"
       },
       {
        "id": "2",
        "text": "兩份都需要先改一個關鍵承諾",
        "feedback": "乙先寫再統合確實風險太高，但甲已經明確補上授權、證據門檻和週五拍板時間，本身就是可執行的方案。"
       }
      ],
      "answer": "0",
      "reasoning": "甲先把決策權的空缺補起來，團隊才能在共同的邊界內動工。乙會把還沒談攏的分歧寫成三週的程式碼，決策者回來後改動成本反而更高。"
     },
     {
      "id": "evidence",
      "criterion": 1,
      "prompt": "現在的決策權缺口，主要是哪件事造成的？",
      "options": [
       {
        "id": "0",
        "text": "原定架構決策者將休假三週。",
        "feedback": "就是這件事。六週檔期裡有一半時間找不到原本的拍板人，不先指定代理人跟授權邊界，兩隊就只能僵著或各做各的。"
       },
       {
        "id": "1",
        "text": "兩隊的決定會影響同一條退款流程。",
        "feedback": "這說明為什麼兩隊不能各做各的、必須有人拍板；但真正造成目前「沒人能拍板」的，是原本的決策者要休假三週。"
       },
       {
        "id": "2",
        "text": "距離檔期剩六週。",
        "feedback": "剩六週代表拖不起，但真正讓決策懸空、需要另外拿授權的直接原因，是原決策者將休假三週。"
       }
      ],
      "answer": "0",
      "reasoning": "關鍵事實在「原定架構決策者將休假三週」。甲先補齊代理授權讓團隊有共同邊界；乙則放任兩隊先寫程式，三週後整合代價只會更大。"
     }
    ]
   },
   {
    "facts": [
     "兩隊可能在三個月後合併。",
     "目前仍有每次發布多等兩天的問題。",
     "還沒量出人工審核與服務邊界各占了多少等待時間。"
    ],
    "proposals": [
     {
      "label": "甲",
      "text": "團隊快合併了，現在不用動發布等待；合併之後流程自然會變快。"
     },
     {
      "label": "乙",
      "text": "拆成獨立服務一定能消掉這兩天等待，所以先批准完整拆分，之後再回頭量改善幅度。"
     }
    ],
    "rewritePrompt": "各挑出甲、乙一句超過現有證據的推論，再寫出這週就能做的確認方式。",
    "questions": [
     {
      "id": "verdict",
      "criterion": 1,
      "prompt": "照目前的資料來看，哪個做法站得住腳？",
      "options": [
       {
        "id": "0",
        "text": "甲的提案可以照目前內容採用",
        "feedback": "組織合併不會自動修好發布流程，而且合併是三個月後的事，這期間兩天等待依然在拖慢交付。"
       },
       {
        "id": "1",
        "text": "乙的提案可以照目前內容採用",
        "feedback": "還沒拆解兩天等待裡有多少卡在人工審核，就直接批准整個服務拆分，萬一瓶頸不在邊界，工程投入就白花了。"
       },
       {
        "id": "2",
        "text": "兩份都需要先改一個關鍵承諾",
        "feedback": "沒錯，兩邊都在猜原因就先下結論。這週先拉時間線量清楚人工審核跟邊界各占多少，才有資格決定要改流程還是拆服務。"
       }
      ],
      "answer": "2",
      "reasoning": "甲猜組織合併會自動變快，乙猜兩天等待全都是服務邊界害的。兩邊都在沒量出瓶頸分布前就急著拍板，應該先補上這週的等待時間拆解。"
     },
     {
      "id": "evidence",
      "criterion": 1,
      "prompt": "哪個未知的事實，讓甲和乙對「為什麼要等兩天」的說法都站不住腳？",
      "options": [
       {
        "id": "0",
        "text": "兩隊可能在三個月後合併。",
        "feedback": "組織可能合併是未來的組織變數，但不代表兩天等待會自動消失；真正讓甲乙都沒依據下結論的，是還沒量出等待到底卡在哪一段。"
       },
       {
        "id": "1",
        "text": "目前仍有每次發布多等兩天的問題。",
        "feedback": "這只告訴我們問題存在，沒辦法幫你判斷該不該拆服務；關鍵缺口是不知道人工審核跟服務邊界各占了幾小時。"
       },
       {
        "id": "2",
        "text": "還沒量出人工審核與服務邊界各占了多少等待時間。",
        "feedback": "對，就是這項未知。在還不知道這兩天是卡在人審還是邊界之前，不管說「等合併」還是「一定要拆服務」，都是在賭猜測。"
       }
      ],
      "answer": "2",
      "reasoning": "決定性的缺口是「還沒量出人工審核與服務邊界各占了多少等待時間」。甲賭組織合併、乙賭拆服務一定有效，兩者都少了先拆解瓶頸的時間線數據。"
     }
    ]
   }
  ],
  "transfers": [
   {
    "context": "兩隊爭論 API 是否要強制升到 v2。平台希望減少維護負擔，但最大客戶三週內無法改版；好在舊版每月只需半天支援。",
    "recallPrompt": "先憑記憶寫下一個在這個情境裡依然適用的判斷原則。",
    "reasonPrompt": "寫出你現在會對對方說的話，並點出一個會讓你改變決定的新事實。",
    "question": {
     "id": "transfer",
     "criterion": 2,
     "prompt": "哪一個決策規則最符合目前條件？",
     "options": [
      {
       "id": "0",
       "text": "因為維護成本低、大客戶短期又動不了，先保留有時限的相容層，並訂清楚退場與重談條件",
       "feedback": "這是最務實的做法。你把已知成本跟客戶限制都放進期限裡，同時也沒放棄平台最後要退場的目標。"
      },
      {
       "id": "1",
       "text": "讓已經用新版較多的團隊投票決定舊版退場時間",
       "feedback": "多數決會直接犧牲掉人數少、但影響極大的關鍵客戶，這不是技術分歧該用的解法。"
      },
      {
       "id": "2",
       "text": "規定兩隊百分之百同意之後，才准發布任何 v2 變更",
       "feedback": "要求全員一致往往會把跟爭議無關的 v2 功能一起卡死；這時候該切出可執行的邊界，而不是停擺。"
      }
     ],
     "answer": "0",
     "reasoning": "保留異議不是只記在會議紀錄裡，而是讓它實際調整期限、範圍與觀察門檻，同時指名誰對最後退場負責。"
    },
    "example": "「舊版相容層我們先留六週，由平台負責人拍板最後退場時間。只要大客戶提前改完版，或是每月支援工時明顯飆高，就提前重談；其他 v2 功能照常發布。」"
   },
   {
    "context": "模型團隊想導入量化來省推論成本，產品團隊則擔心長文件品質掉下來。整體平均測試看不出差異，但長文件樣本只占 2%，營收卻占了 35%。",
    "recallPrompt": "先憑記憶寫下一個在這個情境裡依然適用的判斷原則。",
    "reasonPrompt": "寫出你現在會對對方說的話，並點出一個會讓你改變決定的新事實。",
    "question": {
     "id": "transfer",
     "criterion": 2,
     "prompt": "你會要求補上哪項證據來決定開放範圍？",
     "options": [
      {
       "id": "0",
       "text": "先把整體測試樣本加倍，只要平均分數有改善就全面上線",
       "feedback": "長文件只占 2%，再怎麼加樣本，整體平均還是會被短文件淹沒。這種平均數會直接掩蓋 35% 營收的風險。"
      },
      {
       "id": "1",
       "text": "兩隊先講定長文件的品質與成本門檻，分開評估短、長文件後再決定哪些類型開量化",
       "feedback": "對，這才是把反對者的核心顧慮轉成會改變範圍的硬門檻，不拿整體平均糊弄過去。"
      },
      {
       "id": "2",
       "text": "先在所有付費客戶上開一週看看，沒有人抱怨就算過關",
       "feedback": "這等於拿最賺錢的長文件客戶當白老鼠，而且沒收到客訴不代表品質沒掉，拿不到能下判斷的數據。"
      }
     ],
     "answer": "1",
     "reasoning": "共同判準要測得出雙方在意的結果。既然長文件樣本少、營收占比又高，就不能只看整體平均，得直接對長文件這組做評估。"
    },
    "example": "「我們先把長文件單獨拉出來做成對評估，品質門檻由產品訂，省下的成本由模型團隊量。週五看數據決定哪些請求類型開量化，同時保留切回原模型的路線。」"
   },
   {
    "context": "兩隊原本已經決定導入訊息佇列，但新量測顯示 80% 的延遲其實卡在人工核准。兩位工程師各花了三週設計這套佇列。",
    "recallPrompt": "先憑記憶寫下一個在這個情境裡依然適用的判斷原則。",
    "reasonPrompt": "寫出你現在會對對方說的話，並點出一個會讓你改變決定的新事實。",
    "question": {
     "id": "transfer",
     "criterion": 2,
     "prompt": "面對這個新證據，你會怎麼重開決定？",
     "options": [
      {
       "id": "0",
       "text": "為了不浪費大家已經投入的三週，先把佇列做完，之後再來改善人工審批",
       "feedback": "已經花掉的六週是沉沒成本，不能成為繼續做錯方向的理由。要往下投資源，得對未來的改善幅度負責。"
      },
      {
       "id": "1",
       "text": "立刻宣布原本的佇列設計作廢，指派兩位作者直接改做審批自動化",
       "feedback": "直接否定原本的分析既傷士氣，也浪費了裡面可重用的架構整理；讓兩位作者一起參與轉向會走得更穩。"
      },
      {
       "id": "2",
       "text": "公開新的時間線拆解，保留可重用的設計文件，把本季主目標轉向審批等待，並請兩位作者一起定義下一個實驗",
       "feedback": "很好，這樣既講清楚是哪個假設變了、肯定他們之前的分析，也讓原本的專家繼續帶著大家往對的地方走。"
      }
     ],
     "answer": "2",
     "reasoning": "需要轉向或撤回方案時，要把理由直接連到新證據，並把「過去的貢獻」和「接下來的資源分配」分開處理，團隊才跟得上。"
    },
    "example": "「我們原本以為等待卡在傳輸，但新的時間線拆出來有八成卡在人工核准。這季先集中驗證審批加速；佇列設計會留下來當之後擴容的備案，想請你們兩位一起主持下一個實驗。」"
   }
  ]
 },
 "executive": {
  "labels": [
   "讓主管能做決定",
   "證據與機會成本",
   "停止與擴張條件"
  ],
  "challenge": {
   "speaker": "何予 · 產品主管",
   "words": "「如果我今天支持你，八週後能交什麼？哪個已經答應客戶的功能要延後？」",
   "replyPrompt": "用三句話回覆何予：要她拍板什麼、八週後能交什麼，以及哪一項工作會被擠掉。",
   "question": {
    "id": "challenge",
    "criterion": 0,
    "prompt": "哪一種補充最能讓主管當場做出決定？",
    "options": [
     {
      "id": "0",
      "text": "補上一張完整的模型、儲存與推論架構圖",
      "feedback": "架構圖是留著備查的附件；她現在問的是人力要從哪個承諾抽過來、八週交不交得出東西，先把這兩題答完。"
     },
     {
      "id": "1",
      "text": "列出這階段要投多少人力、八週能交付的範圍、會延後的具體工作，請主管排定優先順序",
      "feedback": "對，這樣主管看得到代價跟交換條件，被延後的團隊也清楚如果同意了要怎麼配合調整。"
     },
     {
      "id": "2",
      "text": "先請主管支持這個方向，人力跟延期名單等核准後再談",
      "feedback": "方向先喊了「支持」、代價卻藏到後面才攤牌，等大家發現承諾被擠掉時，整個決定就得重談。"
     }
    ],
    "answer": "1",
    "reasoning": "向上溝通的重點，是讓主管看得出每個選項的交換條件。技術細節只挑那些會影響範圍、成本跟時程的拿出來講就夠了。"
   }
  },
  "reviews": [
   {
    "facts": [
     "本季可用 24 個工程週。",
     "第一位客戶希望八週後可以使用。",
     "目前尚未驗證客戶的完整工作流程。"
    ],
    "proposals": [
     {
      "label": "甲",
      "text": "請核准 24 個工程週自建，六個月後會有完整能力；八週要交哪些功能，等專案啟動後再決定。"
     },
     {
      "label": "乙",
      "text": "先核准 6 個工程週驗證第一位客戶的完整流程，內部報表延後兩週；第六週看品質跟延遲表現，再決定要不要把剩下人力投進八週的小範圍交付。"
     }
    ],
    "rewritePrompt": "把甲改寫成一段主管在三十秒內聽得懂、而且能複述的決策請求。",
    "questions": [
     {
      "id": "verdict",
      "criterion": 1,
      "prompt": "照目前的資料來看，哪個做法站得住腳？",
      "options": [
       {
        "id": "0",
        "text": "甲的提案可以照目前內容採用",
        "feedback": "甲要一次拿走全部 24 個工程週，卻把八週後到底交不交得出給第一個客戶的東西留到以後再說，產品主管根本沒辦法評估機會成本。"
       },
       {
        "id": "1",
        "text": "乙的提案可以照目前內容採用",
        "feedback": "沒錯，乙把今天的投入上限、會被擠掉的內部報表、客戶的八週時限跟第六週的停損點全部串在一起，主管當場就能拍板。"
       },
       {
        "id": "2",
        "text": "兩份都需要先改一個關鍵承諾",
        "feedback": "甲確實把交期跟代價留白太多，不過乙已經明確給出 6 工程週的試點、機會成本和第六週的檢核點，可以直接拿去談。"
       }
      ],
      "answer": "1",
      "reasoning": "乙把今天要批的預算、要延後的工作、客戶的八週期待跟下一個決策點接在一起。甲把八週範圍留到核准後再看，主管根本無從判斷這筆投資划不划算。"
     },
     {
      "id": "evidence",
      "criterion": 1,
      "prompt": "甲說「等啟動後再決定範圍」，最直接撞上哪個交付限制？",
      "options": [
       {
        "id": "0",
        "text": "本季可用 24 個工程週。",
        "feedback": "這是你本季總共有的工程人力上限，但甲本來就打算全包這 24 週；真正打臉「啟動後再想範圍」的，是第一位客戶八週後就要看到東西。"
       },
       {
        "id": "1",
        "text": "第一位客戶希望八週後可以使用。",
        "feedback": "就是這條。客戶八週後就要用，八週前卻不先說清楚要交什麼、要擠掉誰，產品主管就沒辦法配合調整客戶承諾。"
       },
       {
        "id": "2",
        "text": "目前尚未驗證客戶的完整工作流程。",
        "feedback": "還沒驗證流程的確說明了為什麼不該直接梭哈 24 週，但針對甲把「八週交付內容」往後推這件事，最直接的壓力來自客戶八週後就要用。"
       }
      ],
      "answer": "1",
      "reasoning": "最直接的限制是「第一位客戶希望八週後可以使用」。乙先鎖定八週交期跟 6 工程週驗證；甲把範圍留到核准後再定，讓產品主管無法評估對客戶的影響。"
     }
    ]
   },
   {
    "facts": [
     "35% 延遲改善來自小型內部資料集。",
     "尚未測試高價值客戶的完整負載。",
     "自建方案會使用 24 個工程週。"
    ],
    "proposals": [
     {
      "label": "甲",
      "text": "先核准兩週針對小型客戶負載的評估，先量會改變投資決定的品質、尾端延遲與成本；達門檻再來談 24 個工程週的投入。"
     },
     {
      "label": "乙",
      "text": "內部測試已經改善 35%，預期客戶端也會拿到同樣收益；請先核准完整投入，之後再慢慢補齊負載測試。"
     }
    ],
    "rewritePrompt": "把乙裡面超出證據範圍的承諾拿掉，留下值得進一步驗證的主張。",
    "questions": [
     {
      "id": "verdict",
      "criterion": 1,
      "prompt": "照目前的資料來看，哪個做法站得住腳？",
      "options": [
       {
        "id": "0",
        "text": "甲的提案可以照目前內容採用",
        "feedback": "對，甲用兩週的小投入先去測真正會翻轉決策的長輸入負載，不拿內部小資料集的成績直接押上 24 個工程週。"
       },
       {
        "id": "1",
        "text": "乙的提案可以照目前內容採用",
        "feedback": "內部小資料集降了 35% 延遲，完全不代表高價值客戶的長輸入負載也會有一樣表現；現在就喊完整投入 24 工程週太冒險。"
       },
       {
        "id": "2",
        "text": "兩份都需要先改一個關鍵承諾",
        "feedback": "乙的確把小規模數據當成全面結論，但甲先投兩週補測關鍵負載、達標再議大預算，已經是很穩健的分段投資。"
       }
      ],
      "answer": "0",
      "reasoning": "甲只花兩週先補齊會翻轉投資決定的關鍵數據。乙把內部小資料集的結果直接當成客戶保證，在還沒測過高價值負載前就要求核准完整投入。"
     },
     {
      "id": "evidence",
      "criterion": 1,
      "prompt": "乙引用的 35% 延遲改善，其實是在哪種條件下量出來的？",
      "options": [
       {
        "id": "0",
        "text": "35% 延遲改善來自小型內部資料集。",
        "feedback": "沒錯，這就是 35% 的真實出處。它只代表內部小資料集的結果，直接拿來保證大客戶的正式負載會跳太快。"
       },
       {
        "id": "1",
        "text": "尚未測試高價值客戶的完整負載。",
        "feedback": "這說明了目前還缺什麼測試，但題目問的是「35% 是在什麼條件下量出的」——答案是小型內部資料集。"
       },
       {
        "id": "2",
        "text": "自建方案會使用 24 個工程週。",
        "feedback": "24 個工程週代表這筆投資的風險有多大，但它不是 35% 這個數字本身的測試條件。"
       }
      ],
      "answer": "0",
      "reasoning": "決定性的條件是「35% 延遲改善來自小型內部資料集」。甲用兩週驗證補齊真實負載的未知；乙則把內部小測試直接當成全面收益來請款。"
     }
    ]
   },
   {
    "facts": [
     "產品尖峰時段的 GPU 使用率接近 95%。",
     "研究實驗需要連續八小時，但能安排在離峰。",
     "本季無法新增 GPU。"
    ],
    "proposals": [
     {
      "label": "甲",
      "text": "把現有 GPU 平均分成兩半給研究和產品；每隊都拿到相同份額，這樣最公平。"
     },
     {
      "label": "乙",
      "text": "尖峰時段先保留給產品使用，再切出固定的離峰八小時窗口給研究跑實驗；兩週後一起看客戶排隊狀況與實驗產出，再決定怎麼調。"
     }
    ],
    "rewritePrompt": "把甲所謂的「公平」，改寫成對產品客戶跟研究產出都交代得過去的資源規則。",
    "questions": [
     {
      "id": "verdict",
      "criterion": 1,
      "prompt": "照目前的資料來看，哪個做法站得住腳？",
      "options": [
       {
        "id": "0",
        "text": "甲的提案可以照目前內容採用",
        "feedback": "產品尖峰已經吃到 95%，對半切等於直接砍掉線上將近一半的容量，付費客戶馬上就會卡在排隊上，表面公平其實兩邊都受傷。"
       },
       {
        "id": "1",
        "text": "乙的提案可以照目前內容採用",
        "feedback": "對，乙抓住了「產品吃尖峰、研究可跑離峰」的時間錯峰特性，兩邊的需求都保住了，還約好兩週後用數據調整。"
       },
       {
        "id": "2",
        "text": "兩份都需要先改一個關鍵承諾",
        "feedback": "甲的均分確實會搞垮尖峰服務，不過乙已經照負載特性錯峰分配，並留下兩週後的檢討節點，是可執行的規則。"
       }
      ],
      "answer": "1",
      "reasoning": "乙善用兩種工作負載的時間差，同時保住產品尖峰與研究的連續八小時需求。甲的對半均分只看份額表面公平，會直接把已經逼近滿載的線上服務打掛。"
     },
     {
      "id": "evidence",
      "criterion": 1,
      "prompt": "哪一個容量事實，讓甲的「平均分成兩半」會直接衝擊尖峰服務？",
      "options": [
       {
        "id": "0",
        "text": "產品尖峰時段的 GPU 使用率接近 95%。",
        "feedback": "就是這條。尖峰幾乎已經吃滿現有算力，這時候硬把 GPU 切一半走，產品服務在尖峰一定會立刻排隊或逾時。"
       },
       {
        "id": "1",
        "text": "研究實驗需要連續八小時，但能安排在離峰。",
        "feedback": "這條反而是乙能錯峰排程的好消息，說明研究不一定得在尖峰搶算力；真正讓均分會出事的，是產品尖峰已經跑到 95%。"
       },
       {
        "id": "2",
        "text": "本季無法新增 GPU。",
        "feedback": "不能加機器說明資源有天花板，但就算總量固定，如果產品尖峰只用 30% 也能均分；真正讓均分立刻爆炸的，是尖峰已經接近 95%。"
       }
      ],
      "answer": "0",
      "reasoning": "關鍵事實在「產品尖峰時段的 GPU 使用率接近 95%」。乙用錯峰調度保住線上體驗與研究窗口；甲硬切一半，會讓尖峰服務直接少掉近半容量。"
     }
    ]
   }
  ],
  "transfers": [
   {
    "context": "你要爭取兩週時間來壓低日誌費用。現在每月花 120 萬，其中六成來自保存九十天；客服平常只查最近三十天，但法務規定特定稽核資料必須留一年。",
    "recallPrompt": "先憑記憶寫下一個在這個情境裡依然適用的判斷原則。",
    "reasonPrompt": "寫出你現在會對對方說的話，並點出一個會讓你改變決定的新事實。",
    "question": {
     "id": "transfer",
     "criterion": 2,
     "prompt": "你會提出哪一個能讓主管當場拍板的請求？",
     "options": [
      {
       "id": "0",
       "text": "把所有日誌統一改成保存三十天，省下最多費用",
       "feedback": "一刀切會把法務規定留一年的稽核資料一起刪掉；這個省錢方案踩過了不能碰的合規紅線。"
      },
      {
       "id": "1",
       "text": "先核准兩週把稽核跟一般日誌拆開，算出能省多少錢以及查詢影響，達標再切換",
       "feedback": "很穩。你先把不能動的法務條件留住，讓主管能用明確的兩週投入，換到決定是否切換的真實數字。"
      },
      {
       "id": "2",
       "text": "等所有部門都完全同意保存規則後，再開始動任何工作",
       "feedback": "還沒先把資料分類跟成本帳算出來就等全員共識，只會讓整個案子無限拖延；先做兩週試算反而能帶大家看數字說話。"
      }
     ],
     "answer": "1",
     "reasoning": "向主管要資源時，要講清楚這筆投入能換回什麼關鍵資訊，而且停損與切換條件裡一定要把使用者跟法務的硬條件放進去。"
    },
    "example": "「請核准兩週先把日誌分類跟試算成本，原本的報表美化先延後。稽核資料照樣保留一年；只要一般日誌省下的費用達標、客服查詢也不受影響，我們再決定正式切換。」"
   },
   {
    "context": "你建議採購一批 GPU。唯一一次測試顯示訓練快了 40%，但測的是小模型；正式工作需要的記憶體是它的三倍。主管明天就要拍板年度預算。",
    "recallPrompt": "先憑記憶寫下一個在這個情境裡依然適用的判斷原則。",
    "reasonPrompt": "寫出你現在會對對方說的話，並點出一個會讓你改變決定的新事實。",
    "question": {
     "id": "transfer",
     "criterion": 2,
     "prompt": "在明天的預算會上，你現在最該提出哪個決定？",
     "options": [
      {
       "id": "0",
       "text": "拿 40% 加速直接算一年回本試算，請主管把整批預算核准下來",
       "feedback": "這個 40% 是在小模型上跑出來的，還沒經過正式模型三倍記憶體的考驗，拿來算一年回本還太早。"
      },
      {
       "id": "1",
       "text": "先全面撤回所有算力預算，等完整研究都跑完再來申請",
       "feedback": "直接放棄額度太可惜了。你其實可以用小額、有時限的租用測試把未知補齊，同時把年度採購額度先留著。"
      },
      {
       "id": "2",
       "text": "先申請短期租用機器跑一次正式規模的負載測試，保留採購額度並訂好最後拍板日期",
       "feedback": "漂亮。你把明天的決定拆成「留住額度」跟「補齊關鍵測試」兩步，不把小模型的數字拿來當正式承諾。"
      }
     ],
     "answer": "2",
     "reasoning": "當手邊缺的是會翻轉方案排名的關鍵證據，就把大採購拆成一個有費用上限、有時限的驗證，既不亂押注也不白白丟掉選擇權。"
    },
    "example": "「明天請先核准一週短期租機跑正式規模的測試，採購額度先幫我們留著。只要記憶體、單步成本或訓練時間沒過門檻，我們就放棄這批採購；下週五帶原始數據回來拍板。」"
   },
   {
    "context": "你原本爭取了六個工程週做新功能。但上週接連出事，已經有兩家付費客戶暫停使用；花兩週修復可以解決已確認的主要故障，不過還有其他原因沒查完。",
    "recallPrompt": "先憑記憶寫下一個在這個情境裡依然適用的判斷原則。",
    "reasonPrompt": "寫出你現在會對對方說的話，並點出一個會讓你改變決定的新事實。",
    "question": {
     "id": "transfer",
     "criterion": 2,
     "prompt": "哪一種調整方案最適合帶進資源會議討論？",
     "options": [
      {
       "id": "0",
       "text": "先挪兩週修掉已確認的主要故障，明列會被延後的新功能，兩週後再看客戶恢復狀況決定剩下的四週",
       "feedback": "對，你馬上用客戶停用的事實更新了優先順序，同時沒有把兩週修復誇大成「修完就沒事」，保留了後面的彈性。"
      },
      {
       "id": "1",
       "text": "照原計畫先把六週的新功能做完，免得團隊覺得方向一直變來變去",
       "feedback": "付費客戶已經停用了，機會成本跟上週完全不同。死守原計畫不改，得先交代這段期間客戶持續流失誰來扛。"
      },
      {
       "id": "2",
       "text": "把六個工程週全部改成修穩定度，在修完前都不用再回報",
       "feedback": "其他故障原因都還沒查清，直接把六週鎖死又不設檢查點，萬一兩週後發現卡在別的地方就來不及轉向了。"
      }
     ],
     "answer": "0",
     "reasoning": "線上已經出現客戶流失，資源請求就必須跟著改。把「已經確認能修的部分」、「還沒查清的風險」和「下一個決策節點」分開講清楚。"
    },
    "example": "「因為有兩家付費客戶暫停使用，我調整成先投兩週修掉已確認的故障，新功能的批次匯入先延後。兩週後看客戶恢復跟故障率，再決定剩下的四週怎麼投，不把這一次修復說成所有問題都能解決。」"
   }
  ]
 },
 "delegation": {
  "labels": [
   "交出真實決策權",
   "用結果與風險給回饋",
   "讓交棒持續運作"
  ],
  "challenge": {
   "speaker": "若安 · 新任技術負責人",
   "words": "「這次由誰負責哪些決定？相依團隊現在還是先問你。如果我提出和你不同的方法，哪些可以自己決定？」",
   "replyPrompt": "回覆若安，明確劃出一個他可以自己決定的範圍，以及一個需要找你升級討論的條件。",
   "question": {
    "id": "challenge",
    "criterion": 0,
    "prompt": "你現在最需要補上哪一個承諾？",
    "options": [
     {
      "id": "0",
      "text": "公開寫清楚低風險決定的驗收標準與升級邊界，並把相依團隊的詢問轉回給若安主持",
      "feedback": "對，若安拿得到真正的決策空間，相依團隊也知道該找誰對口，不會什麼事都繞回來找你。"
     },
     {
      "id": "1",
      "text": "答應他以後會更快看提案，盡量在一小時內批完回覆",
      "feedback": "你回得再快，決定權還是卡在你手上。若安依然不知道哪些事他可以自己拍板往前衝。"
     },
     {
      "id": "2",
      "text": "請若安這次先完全照你示範的做法跑一遍，等下次再談自己的做法",
      "feedback": "一開始帶跑可以，但現在不講清楚「在什麼條件下不同做法也可以過關」，他還是沒辦法真正接手。"
     }
    ],
    "answer": "0",
    "reasoning": "授權要有效，接棒的人得清楚結果標準、邊界跟可用資源，而且旁邊的相依團隊也要公開認可他就是對口窗口。"
   }
  },
  "reviews": [
   {
    "facts": [
     "共同驗收是退款語意與回復演練通過。",
     "低風險客群的遷移順序可由若安決定。",
     "跨區與不可逆 schema 變更需要額外審查。"
    ],
    "proposals": [
     {
      "label": "甲",
      "text": "低風險客群的順序由若安自己決定，只要驗收通過就可以往前推；跨區跟不可逆變更才升級找我們看。下週會議也由若安主持，需要哪隊配合再由我協助協調。"
     },
     {
      "label": "乙",
      "text": "對外名義上由若安主持，但為了確保品質，每次順序調整跟會議結論還是要先讓我批准過。"
     }
    ],
    "rewritePrompt": "幫乙刪掉一項多餘的審批，並補上真正需要升級找你把關的條件。",
    "questions": [
     {
      "id": "verdict",
      "criterion": 1,
      "prompt": "照目前的資料來看，哪個做法站得住腳？",
      "options": [
       {
        "id": "0",
        "text": "甲的提案可以照目前內容採用",
        "feedback": "沒錯，甲把已經授權的低風險決定真的放手給若安，只守住跨區跟不可逆變更這條真正的風險邊界。"
       },
       {
        "id": "1",
        "text": "乙的提案可以照目前內容採用",
        "feedback": "乙嘴上說讓若安主持，實際上卻把每個順序跟結論都收回來批准，這叫名義授權，團隊最後還是只會等你的答案。"
       },
       {
        "id": "2",
        "text": "兩份都需要先改一個關鍵承諾",
        "feedback": "乙確實把已經授權的權限又收了回去，不過甲在授權範圍、會議主持跟升級邊界都劃得很清楚，直接就能執行。"
       }
      ],
      "answer": "0",
      "reasoning": "甲把該放的權限放出去，只留住真正高風險的升級邊界。乙表面上交棒、實質上每步都要過你這一關，對外掛名跟實際權責對不起來。"
     },
     {
      "id": "evidence",
      "criterion": 1,
      "prompt": "哪一條已經講好的授權，跟乙「每次調整都要我批准」直接打架？",
      "options": [
       {
        "id": "0",
        "text": "共同驗收是退款語意與回復演練通過。",
        "feedback": "這條定義的是最後要過關的品質標準，跟要不要「每次微調順序都找你批准」沒有直接衝突；真正被打臉的是下面那條順序決定權。"
       },
       {
        "id": "1",
        "text": "低風險客群的遷移順序可由若安決定。",
        "feedback": "就是這條。既然低風險順序本來就歸若安決定，乙還要他每次調順序都送你批准，等於自己推翻自己給的權限。"
       },
       {
        "id": "2",
        "text": "跨區與不可逆 schema 變更需要額外審查。",
        "feedback": "這條本來就是該升級審查的高風險邊界，乙真正越界插手的，是已經交給若安決定的低風險順序。"
       }
      ],
      "answer": "1",
      "reasoning": "衝突點在「低風險客群的遷移順序可由若安決定」。甲照邊界放權、只看驗收與高風險升級；乙把低風險順序也拉回自己批，等於沒授權。"
     }
    ]
   },
   {
    "facts": [
     "試點落後兩天。",
     "尚未釐清關鍵路徑卡在哪個相依工作。",
     "若安目前是跨隊遷移負責人。"
    ],
    "proposals": [
     {
      "label": "甲",
      "text": "這次太重要了，我先接回全部決定，若安專心負責執行；等交付完再回頭檢討為什麼延遲。"
     },
     {
      "label": "乙",
      "text": "請若安先主持一次關鍵路徑盤點，指出卡在哪一隊；我用跨隊影響力去幫忙喬資源，但範圍跟順序的決定權還是留在他手上。"
     }
    ],
    "rewritePrompt": "用一段具體的教練回饋，取代甲直接接管的做法。",
    "questions": [
     {
      "id": "verdict",
      "criterion": 1,
      "prompt": "照目前的資料來看，哪個做法站得住腳？",
      "options": [
       {
        "id": "0",
        "text": "甲的提案可以照目前內容採用",
        "feedback": "連卡在哪裡都還沒查清楚，一看到落後兩天就直接把權限收回來，既解決不了外隊卡關，還會讓若安覺得出事主管就搶回方向盤。"
       },
       {
        "id": "1",
        "text": "乙的提案可以照目前內容採用",
        "feedback": "對，乙先讓負責人帶大家把卡點盤出來，再用資深工程師的協調力幫他清障礙，責任跟權限都沒有被拿走。"
       },
       {
        "id": "2",
        "text": "兩份都需要先改一個關鍵承諾",
        "feedback": "甲確實太早接管了，但乙把「找障礙」跟「出面喬資源」拆得很清楚，既能救時程也能保住交棒。"
       }
      ],
      "answer": "1",
      "reasoning": "乙的做法是先找出真正卡住的地方，再用你的影響力幫他把跨隊障礙移開。甲在原因還沒釐清前就直接收回決策權，原本卡住的事不一定會解決，接班機會卻先沒了。"
     },
     {
      "id": "evidence",
      "criterion": 1,
      "prompt": "目前還缺哪一項關鍵資訊，應該先請若安主持盤點釐清？",
      "options": [
       {
        "id": "0",
        "text": "試點落後兩天。",
        "feedback": "落後兩天是大家已經看到的表象，但光看天數不知道該找誰修；真正要先查出來的，是卡在哪個相依工作上。"
       },
       {
        "id": "1",
        "text": "尚未釐清關鍵路徑卡在哪個相依工作。",
        "feedback": "就是這項。還不知道是哪一隊的介面沒交還是測試卡住，主管直接接手也沒用；先讓若安把瓶頸點出來，你才幫得上忙。"
       },
       {
        "id": "2",
        "text": "若安目前是跨隊遷移負責人。",
        "feedback": "這是他現在的角色定位，不是待查的資訊缺口；現在最缺的是找出關鍵路徑到底卡在哪一項相依工作。"
       }
      ],
      "answer": "1",
      "reasoning": "關鍵缺口是「尚未釐清關鍵路徑卡在哪個相依工作」。乙先讓若安盤出瓶頸再由你協調資源；甲連原因都不知道就急著接手，反而失去真正的槓桿。"
     }
    ]
   },
   {
    "facts": [
     "若安可決定低風險客群。",
     "跨區切換需要資料負責人與你一起審查。",
     "時程吃緊，客戶希望提早取得功能。"
    ],
    "proposals": [
     {
      "label": "甲",
      "text": "只要客戶很急，若安就可以自己決定擴大到跨區；真出了問題由我一肩扛起。"
     },
     {
      "label": "乙",
      "text": "請若安準備跨區的回退計畫與資料風險說明，資料負責人跟我在約定時間內審完拍板；其他低風險工作照舊由他推進。"
     }
    ],
    "rewritePrompt": "把甲的「出了問題我扛」，改成一個當下就能跑起來的升級審查安排。",
    "questions": [
     {
      "id": "verdict",
      "criterion": 1,
      "prompt": "照目前的資料來看，哪個做法站得住腳？",
      "options": [
       {
        "id": "0",
        "text": "甲的提案可以照目前內容採用",
        "feedback": "一句「出事我扛」不能替代該做的資料風險審查，而且這反而會讓若安被迫在沒有足夠資訊下扛著風險硬推跨區。"
       },
       {
        "id": "1",
        "text": "乙的提案可以照目前內容採用",
        "feedback": "對，乙針對越界的跨區切換給出有時限的審查通道，同時不打斷其他低風險客群的節奏，這才是升級機制的正確用法。"
       },
       {
        "id": "2",
        "text": "兩份都需要先改一個關鍵承諾",
        "feedback": "甲跳過必要審查確實不妥，不過乙已經明訂誰看什麼資料、何時給結論，同時保住其餘授權，可以直接採用。"
       }
      ],
      "answer": "1",
      "reasoning": "乙把升級機制用在「明確越界的那一項決定」上，其他授權照常運作。甲用個人承諾扛責來跳過原本設定好的風險審查，反而讓邊界形同虛設。"
     },
     {
      "id": "evidence",
      "criterion": 1,
      "prompt": "哪一條既有的邊界規定，決定了跨區切換不能省掉審查？",
      "options": [
       {
        "id": "0",
        "text": "若安可決定低風險客群。",
        "feedback": "這條劃出的是他能自己決定的安全區，但跨區切換不在低風險範圍裡，需要看下面那條審查規則。"
       },
       {
        "id": "1",
        "text": "跨區切換需要資料負責人與你一起審查。",
        "feedback": "就是這條。跨區切換本來就超過低風險授權，乙的做法就是為這條紅線提供快速、有時限的審查窗口，而不是直接放行。"
       },
       {
        "id": "2",
        "text": "時程吃緊，客戶希望提早取得功能。",
        "feedback": "客戶趕時間說明了為什麼大家想快點過關，但趕時程不代表可以繞過跨區的資料風險審查；真正決定升級方式的是審查邊界。"
       }
      ],
      "answer": "1",
      "reasoning": "決定性的邊界是「跨區切換需要資料負責人與你一起審查」。乙照規則走快速審查、不影響其餘進度；甲則用一句「我負責」直接繞過審查。"
     }
    ]
   }
  ],
  "transfers": [
   {
    "context": "一位新任評測負責人挑了和你不同的報表工具。他已經能重跑所有指標與分群，也保留了原始數據；但另一隊卻直接跑來請你指定統一工具。",
    "recallPrompt": "先憑記憶寫下一個在這個情境裡依然適用的判斷原則。",
    "reasonPrompt": "寫出你現在會對對方說的話，並點出一個會讓你改變決定的新事實。",
    "question": {
     "id": "transfer",
     "criterion": 2,
     "prompt": "面對別隊跑來問你，你會怎麼處理？",
     "options": [
      {
       "id": "0",
       "text": "直接指定你最熟的那套工具，讓各隊看起來比較一致",
       "feedback": "他已經達成「可重跑指標與保留原始數據」的結果標準了；這時候硬指定工具，等於把交出去的做法決定權又搶回來。"
      },
      {
       "id": "1",
       "text": "把詢問轉回給評測負責人，請他對外說明結果標準跟相容介面，你在旁邊幫忙做跨隊協調",
       "feedback": "很好，你守住了他的決策窗口，也讓接班人有機會親自向其他團隊解釋自己的技術判斷。"
      },
      {
       "id": "2",
       "text": "完全不回也不插手，讓他自己去扛所有的跨隊阻力",
       "feedback": "交出決定權不代表撒手不管；幫他疏通跨隊資源跟關係，正是資深工程師還能提供的關鍵支援。"
      }
     ],
     "answer": "1",
     "reasoning": "讓一個人獨立做決定，得同時給他權限跟支援。只要結果驗收過了，做法怎麼選就讓本人出面說明，你幫忙排除跨隊阻力。"
    },
    "example": "「工具由評測負責人決定，重跑跟介面需求請直接找他確認。兩隊之間的交付時間我會幫忙協調；如果是共同驗收標準需要改，我們再一起開會。」"
   },
   {
    "context": "新任的值班負責人第一次自己排輪值表，漏掉了一個可以補救的交接欄位。團隊開始希望以後每次排班都由你先核准再發。",
    "recallPrompt": "先憑記憶寫下一個在這個情境裡依然適用的判斷原則。",
    "reasonPrompt": "寫出你現在會對對方說的話，並點出一個會讓你改變決定的新事實。",
    "question": {
     "id": "transfer",
     "criterion": 2,
     "prompt": "哪一種回應最能幫團隊把下一次做好？",
     "options": [
      {
       "id": "0",
       "text": "把這次漏掉的交接條件補進檢核表，請他說明下次怎麼檢查，其餘排班決定權照舊交給他",
       "feedback": "對，把一次可補救的小疏漏變成具體的檢查條件，既補上洞，又不收回對方的練習空間。"
      },
      {
       "id": "1",
       "text": "接下來兩個月所有排班都先送你審核，確認沒問題再交回去",
       "feedback": "一個可補救的小失誤就全面收回權限，接班人只會學會依賴你點頭，沒辦法真正練出判斷力。"
      },
      {
       "id": "2",
       "text": "公開力挺他很辛苦，這次交接漏掉的事就不要再提了",
       "feedback": "力挺歸力挺，沒把漏掉的檢查條件補起來，下一輪輪值還是會踩到同一個坑。"
      }
     ],
     "answer": "0",
     "reasoning": "給回饋要對準觀察到的缺口、怎麼補救，以及下次怎麼驗收。只要是補得回來的失誤，修正範圍越小越好，不要動輒收回全部授權。"
    },
    "example": "「這次排班少了週末的交接對口，我們把它加進排班檢查條件裡。下週請你帶大家再核對一次並說明做法；一般排班還是照舊由你決定。」"
   },
   {
    "context": "你已經授權另一位工程師調整服務容量，但規定「永久刪除客戶資料」必須額外審批。在只剩一天交付的壓力下，他主動停下來找你升級處理。",
    "recallPrompt": "先憑記憶寫下一個在這個情境裡依然適用的判斷原則。",
    "reasonPrompt": "寫出你現在會對對方說的話，並點出一個會讓你改變決定的新事實。",
    "question": {
     "id": "transfer",
     "criterion": 2,
     "prompt": "這時候你會怎麼回應他？",
     "options": [
      {
       "id": "0",
       "text": "告訴他既然都授權了就自己決定，不要什麼事都來依賴你",
       "feedback": "永久刪除客戶資料本來就在原本劃定的紅線外，逼他自己拍板只會讓升級邊界整個失效。"
      },
      {
       "id": "1",
       "text": "直接接管整個專案，確保接下來所有決定都經過你批准",
       "feedback": "他照規矩停下來問是正確的行為；你只需要處理「永久刪除」這一項越界決定，其他容量調整照常讓他跑就好。"
      },
      {
       "id": "2",
       "text": "接下永久刪除的審查，講清楚今天需要看哪些證據跟多久給結論，同時讓他繼續推進其他交付",
       "feedback": "完美示範。你肯定他守住邊界、趕快替他把高風險審查解決掉，其餘空間一點都沒收回。"
      }
     ],
     "answer": "2",
     "reasoning": "好的授權邊界，是讓對方知道什麼時候可以自己衝，也知道碰到哪條紅線必須停下來找對的人。"
    },
    "example": "「你有照邊界停下來問很正確。永久刪除這件事，資料負責人跟我今天內就會審完；麻煩先幫我們準備好保留年限跟回復測試紀錄。其他容量調整照原授權繼續推。」"
   }
  ]
 },
 "incident": {
  "labels": [
   "清楚分工與決策窗口",
   "給對方可採取的行動",
   "依新事實修正承諾"
  ],
  "challenge": {
   "speaker": "鄭川 · 當班工程師",
   "words": "「我正在止血，每五分鐘就有人要我報告。你如果也進來查，誰決定要不要暫停交易？誰回客戶？」",
   "replyPrompt": "用一段訊息切開指揮、技術處理與對外溝通的分工，並講清楚下一個決策時間。",
   "question": {
    "id": "challenge",
    "criterion": 0,
    "prompt": "這個當下最需要先補齊哪個安排？",
    "options": [
     {
      "id": "0",
      "text": "請所有人先別打擾工程師，等查出原因再統一更新",
      "feedback": "讓當班工程師專心排查是對的，但要不要暫停交易、十五分鐘後怎麼回客戶，還是得立刻有人扛下來。"
     },
     {
      "id": "1",
      "text": "由你一個人同時回所有人訊息，一邊繼續幫忙追技術細節",
      "feedback": "這樣你會同時卡死技術排查跟對外資訊兩個瓶頸，訊息一多，下一個決策點馬上就會被淹沒。"
     },
     {
      "id": "2",
      "text": "指定一人拍板交易暫停或恢復、一人專心帶排查、一人定期彙整共同事實對外更新",
      "feedback": "對，三條線可以同時跑，工程師不用一直被打斷，客服跟主管也知道去哪裡拿同一份最新進度。"
     }
    ],
    "answer": "2",
    "reasoning": "重大事故一來，最忌諱大家擠在同一條線上。最懂系統的人專心止血沒問題，前提是誰拍板、誰排查、誰對外更新要先切清楚。"
   }
  },
  "reviews": [
   {
    "facts": [
     "目前確認 18 筆重複扣款，總量仍在調查。",
     "還沒有找到可安全回退的版本。",
     "客服十五分鐘後要提供下一次更新。"
    ],
    "proposals": [
     {
      "label": "甲",
      "text": "本次僅影響 18 筆，我們會回退版本，一小時內恢復。客戶可以先重試付款。"
     },
     {
      "label": "乙",
      "text": "目前至少確認 18 筆重複扣款，團隊正在限制受影響路徑並核對交易。請先不要重試這批付款；客服會協助確認個別狀態，十五分鐘後更新影響範圍。"
     }
    ],
    "rewritePrompt": "找出甲裡面兩句講太滿、超出證據的承諾，改成客戶看了知道該怎麼做的更新。",
    "questions": [
     {
      "id": "verdict",
      "criterion": 1,
      "prompt": "照目前的資料來看，哪個做法站得住腳？",
      "options": [
       {
        "id": "0",
        "text": "甲的提案可以照目前內容採用",
        "feedback": "甲把「至少 18 筆」講成「僅影響 18 筆」、連可退的版本都還沒找到就喊回退一小時恢復，還叫客戶重試付款，這三件事都會把災情擴大。"
       },
       {
        "id": "1",
        "text": "乙的提案可以照目前內容採用",
        "feedback": "對，乙把已知下限、正在止血的動作、請客戶先別重試的操作指引，還有十五分鐘後再更新的時間點都講得很清楚。"
       },
       {
        "id": "2",
        "text": "兩份都需要先改一個關鍵承諾",
        "feedback": "甲確實多處超出現有事實，不過乙只講有依據的進度、沒亂開恢復支票，也給了客戶清楚的避險動作，直接就能發出去。"
       }
      ],
      "answer": "1",
      "reasoning": "乙把已經確認的下限、團隊正在做的事、客戶現在別重試的操作，以及下次更新時間分開講清楚。甲把還在查的總量講成上限，還保證了沒確認安全的回退跟恢復時間。"
     },
     {
      "id": "evidence",
      "criterion": 1,
      "prompt": "哪一項調查狀態，直接打臉甲說的「僅影響 18 筆」？",
      "options": [
       {
        "id": "0",
        "text": "目前確認 18 筆重複扣款，總量仍在調查。",
        "feedback": "就是這條。18 筆只是目前已經確認的下限，總影響筆數根本還沒查完，對外講「僅影響 18 筆」等於把下限說成上限。"
       },
       {
        "id": "1",
        "text": "還沒有找到可安全回退的版本。",
        "feedback": "這條推翻的是甲說「我們會回退版本、一小時內恢復」的承諾；至於直接推翻「僅影響 18 筆」的，是總量還在調查這個事實。"
       },
       {
        "id": "2",
        "text": "客服十五分鐘後要提供下一次更新。",
        "feedback": "這是對外同步進度的時限，跟影響範圍有幾筆沒有直接關係；真正戳破「僅 18 筆」的，是總量仍在調查。"
       }
      ],
      "answer": "0",
      "reasoning": "關鍵事實在「目前確認 18 筆重複扣款，總量仍在調查」。乙如實講「至少 18 筆」並要客戶先別重試；甲卻把未知總量寫死成上限，還拍胸脯保證沒驗證過的回退時間。"
     }
    ]
   },
   {
    "facts": [
     "事故發生在你推動的遷移之後。",
     "目前只確認時間先後，還沒有根因證據。",
     "主管需要現在決定止血與調查的分工。"
    ],
    "proposals": [
     {
      "label": "甲",
      "text": "這一定是我批准的遷移造成的，我負全責。先停掉其他所有調查，集中火力回退。"
     },
     {
      "label": "乙",
      "text": "舊系統以前就常出包，這次應該也是舊問題。我們等查出是哪一隊害的再來提處理方案。"
     }
    ],
    "rewritePrompt": "寫一段既願意承擔自己當初的批准決定、又保留多線排查空間的更新。",
    "questions": [
     {
      "id": "verdict",
      "criterion": 1,
      "prompt": "照目前的資料來看，哪個做法站得住腳？",
      "options": [
       {
        "id": "0",
        "text": "甲的提案可以照目前內容採用",
        "feedback": "勇於扛責很好，但在根因還沒證實前就停掉其他調查、硬往單一方向回退，萬一真正炸點在別的地方反而延誤止血。"
       },
       {
        "id": "1",
        "text": "乙的提案可以照目前內容採用",
        "feedback": "在沒有根因證據前把鍋甩給舊系統、還要等抓到戰犯才提方案，這會直接卡死眼前的止血分工。"
       },
       {
        "id": "2",
        "text": "兩份都需要先改一個關鍵承諾",
        "feedback": "沒錯，甲太早認定因果還關掉其他線索，乙太早甩鍋又拖延止血。現在該扛起批准與調查的責任，同時讓有依據的幾條排查線一起跑。"
       }
      ],
      "answer": "2",
      "reasoning": "甲在根因還沒證實前就先認下全責並關掉其他調查，乙則急著把責任推給尚未證實的舊系統。這時候該做的是：承擔自己批准遷移與帶頭排查的責任，同時讓幾條有線索的調查並行。"
     },
     {
      "id": "evidence",
      "criterion": 1,
      "prompt": "甲和乙對事故原因的斷言，都越過了哪一條資訊邊界？",
      "options": [
       {
        "id": "0",
        "text": "事故發生在你推動的遷移之後。",
        "feedback": "這只是發生的時間先後順序，正好提醒大家別把「先發生」直接等同於「就是它害的」；真正限制兩邊下定論的是還沒找到根因證據。"
       },
       {
        "id": "1",
        "text": "目前只確認時間先後，還沒有根因證據。",
        "feedback": "就是這條。時間在後面不代表因果已經確定，在還沒有根因證據前，不管是甲說「一定是我害的」還是乙說「一定是舊系統」，都超出了手上的事實。"
       },
       {
        "id": "2",
        "text": "主管需要現在決定止血與調查的分工。",
        "feedback": "這是現在要做的管理決定，說明為什麼不能像乙一樣拖著等找戰犯；但直接讓兩邊對原因的斷言站不住腳的，是「還沒有根因證據」。"
       }
      ],
      "answer": "1",
      "reasoning": "關鍵限制是「目前只確認時間先後，還沒有根因證據」。甲太早把相關當因果、停掉別的線；乙太早推責又不開工，兩份都要改。"
     }
    ]
   },
   {
    "facts": [
     "銷售已向不同客戶承諾不同的恢復時間。",
     "工程團隊沒有可信的恢復估計。",
     "客服可以每十五分鐘同步一次已確認的進度。"
    ],
    "proposals": [
     {
      "label": "甲",
      "text": "先對外統一說一小時內恢復，這樣口徑一致；到時候來不及再調整。"
     },
     {
      "label": "乙",
      "text": "馬上更正先前亂給的恢復時間，說清楚已知影響與客戶現在能做的應變，改為承諾十五分鐘後同步進度；等工程有依據的估計再公布恢復時間。"
     }
    ],
    "rewritePrompt": "把甲改成銷售跟客服現在就能共用的同一則對外訊息。",
    "questions": [
     {
      "id": "verdict",
      "criterion": 1,
      "prompt": "照目前的資料來看，哪個做法站得住腳？",
      "options": [
       {
        "id": "0",
        "text": "甲的提案可以照目前內容採用",
        "feedback": "工程團隊根本還估不出恢復時間，硬湊一個「一小時內」只會讓所有客戶照著假時間表安排作業，一小時後再跳票只會傷得更重。"
       },
       {
        "id": "1",
        "text": "乙的提案可以照目前內容採用",
        "feedback": "對，乙先收回已經失準的承諾，告訴客戶現在能怎麼保護自己，並用客服做得到的「每十五分鐘更新」建立可預期的節奏。"
       },
       {
        "id": "2",
        "text": "兩份都需要先改一個關鍵承諾",
        "feedback": "甲的「一小時」確實沒有工程依據，但乙已經更正錯的承諾、給了操作建議和十五分鐘更新節奏，照這樣就能對外發。"
       }
      ],
      "answer": "1",
      "reasoning": "乙先把已經失準的承諾收回來，並給客戶能立刻採用的應變與固定更新節奏。甲只是把幾種不同說法硬湊成同一個沒依據的數字，一小時後只會再次跳票。"
     },
     {
      "id": "evidence",
      "criterion": 1,
      "prompt": "哪項事實決定了我們現在「只能承諾下次更新時間」，而不能給恢復時間？",
      "options": [
       {
        "id": "0",
        "text": "銷售已向不同客戶承諾不同的恢復時間。",
        "feedback": "這說明為什麼要先出面更正說法，避免客戶各聽各的；但真正讓你不能隨便喊「一小時恢復」的，是工程團隊根本還沒估出來。"
       },
       {
        "id": "1",
        "text": "工程團隊沒有可信的恢復估計。",
        "feedback": "就是這條。既然工程端手邊沒有可信的恢復時間，硬講幾點會好就是在賭運氣，這時最負責任的做法就是改承諾「什麼時候給你下一次進度」。"
       },
       {
        "id": "2",
        "text": "客服可以每十五分鐘同步一次已確認的進度。",
        "feedback": "這條提供的是「我們能做到什麼替代承諾」，但逼著你不能給恢復時間的前提，是工程團隊目前沒有可信的恢復估計。"
       }
      ],
      "answer": "1",
      "reasoning": "決定性的事實在「工程團隊沒有可信的恢復估計」。乙因此改承諾十五分鐘同步進度並更正舊說法；甲硬喊一小時恢復，只會讓客戶再次措手不及。"
     }
    ]
   }
  ],
  "transfers": [
   {
    "context": "模型 API 回傳了部分錯誤引用。團隊已經關掉有問題的檢索索引，但還在追查昨天有哪些回答受影響；客戶問現在能不能把昨天的舊回答拿去寫報告。",
    "recallPrompt": "先憑記憶寫下一個在這個情境裡依然適用的判斷原則。",
    "reasonPrompt": "寫出你現在會對對方說的話，並點出一個會讓你改變決定的新事實。",
    "question": {
     "id": "transfer",
     "criterion": 2,
     "prompt": "回覆客戶時，你最需要先講清楚哪個區分？",
     "options": [
      {
       "id": "0",
       "text": "有問題的索引已經關掉了、服務恢復正常，所以昨天的回答可以照用",
       "feedback": "關掉索引只止住了新請求的血，昨天已經產出的回答還在核對，現在說「照用」會讓客戶把錯誤引用帶進報告。"
      },
      {
       "id": "1",
       "text": "分開說明新請求的狀態與昨天回答的核對進度，請客戶先人工查證引用，並約好下一次更新時間",
       "feedback": "對，這樣客戶清楚手上的舊報告該怎麼處置，團隊也沒有把「剛止血」誤報成「歷史資料都清完了」。"
      },
      {
       "id": "2",
       "text": "等昨天所有回答都逐筆核對完畢，再一次發正式更新",
       "feedback": "客戶現在就要交報告，等全部對完才發通知，等於讓錯誤引用繼續在客戶端擴散。"
      }
     ],
     "answer": "1",
     "reasoning": "把「線上止血」、「服務恢復」和「歷史資料清查」拆成對方看了就能採取行動的狀態，並給固定的更新時間，讓客戶安排自己的動作。"
    },
    "example": "「新請求已經停用該索引，不會再產生錯誤引用；但昨天的回答還在逐批核對，要拿去做報告前請先保留人工複查。我們十五分鐘後會更新受影響範圍跟可重跑的批次清單。」"
   },
   {
    "context": "跨區故障排除後，新任務已經恢復正常，但還有兩千個舊任務卡在重送佇列裡慢慢消化。主管想宣布全面恢復；客戶正在猶豫要不要自己重送。",
    "recallPrompt": "先憑記憶寫下一個在這個情境裡依然適用的判斷原則。",
    "reasonPrompt": "寫出你現在會對對方說的話，並點出一個會讓你改變決定的新事實。",
    "question": {
     "id": "transfer",
     "criterion": 2,
     "prompt": "這時候對外公告最適合怎麼寫？",
     "options": [
      {
       "id": "0",
       "text": "把新任務跟舊任務的狀態分開公告，提醒客戶怎麼避免重複重送，並給下一次對帳更新時間",
       "feedback": "很精準。你直接對準客戶當下「要不要重送」的決定，避免大家因為不知道進度而狂按重送，把佇列再塞爆一次。"
      },
      {
       "id": "1",
       "text": "先宣布全面恢復，讓舊任務在背景慢慢消化就好",
       "feedback": "舊任務明明還沒跑完，這時候喊全面恢復，客戶看到舊資料沒出現就會自己重送，反而製造更多重複扣款或重複任務。"
      },
      {
       "id": "2",
       "text": "直接貼出目前佇列的累積長度數字，讓技術客戶自己判斷",
       "feedback": "只丟一個佇列數字，沒告訴客戶該不該重送、找誰確認、幾點再看進度，對他們當下的操作一點幫助都沒有。"
      }
     ],
     "answer": "0",
     "reasoning": "恢復公告不是寫給系統看的，是寫給正在決定「現在能不能按下一步」的使用者看的。新請求可用跟歷史積壓還沒清完，必須分開標示。"
    },
    "example": "「新進任務已經恢復正常；不過還有兩千筆舊任務正在排隊重送核對。請先用原本的任務 ID 查詢狀態，先不要手動重送；我們三十分鐘後會更新消化比例與失敗清單。」"
   },
   {
    "context": "你批准的權限變更被發現漏掉一項測試，同時一個舊的 token 漏洞也放大了這次事故。團隊裡有人開始擔心講出失誤會被追究，乾脆不再提供線索。",
    "recallPrompt": "先憑記憶寫下一個在這個情境裡依然適用的判斷原則。",
    "reasonPrompt": "寫出你現在會對對方說的話，並點出一個會讓你改變決定的新事實。",
    "question": {
     "id": "transfer",
     "criterion": 2,
     "prompt": "這時候你會怎麼對團隊同步與表態？",
     "options": [
      {
       "id": "0",
       "text": "先把各自犯錯的人找出來、把責任切乾淨再繼續排查",
       "feedback": "急著追究誰犯錯只會拖慢排查，大家看到風向不對，更不敢把壞消息跟線索講出來。"
      },
      {
       "id": "1",
       "text": "既然本來就有舊 token 問題，先別提自己批准變更的那一段",
       "feedback": "你批准變更與漏測已經是確定事實，這時候拿舊問題當擋箭牌，團隊馬上就看穿了，信任會瞬間歸零。"
      },
      {
       "id": "2",
       "text": "直接扛下已知的批准與漏測責任，拆成兩條修復線並行，公開感謝提出線索的人並持續更新影響範圍",
       "feedback": "對，你把責任直接連到修復行動，也讓團隊知道講實話不會被清算，大家才敢繼續把關鍵線索丟出來。"
      }
     ],
     "answer": "2",
     "reasoning": "領導者承擔責任時，要交代自己當時做的決定、手上有的資訊跟該補的條件，讓現場氣氛維持在「快點把真話找出來一起修」。"
    },
    "example": "「這次變更由我批准，漏掉的測試窗口我來負責補進流程。目前權限跟舊 token 分兩條線同時修；麻煩大家繼續把發現的反例丟出來，我們會用這些線索即時更新影響範圍。」"
   }
  ]
 },
 "adoption": {
  "labels": [
   "追蹤真實工作成果",
   "讓回饋改變投資",
   "把判斷交給接手者"
  ],
  "challenge": {
   "speaker": "柯易 · 贊助主管",
   "words": "「五隊都註冊了，為什麼你還不願意宣布成功？下季這筆人力要帶來什麼改變？」",
   "replyPrompt": "用已知的數字回答主管，再提出一個下一季值得盯的工作成果指標。",
   "question": {
    "id": "challenge",
    "criterion": 0,
    "prompt": "哪一組數據最能支撐下一季的投資決定？",
    "options": [
     {
      "id": "0",
      "text": "註冊隊數、教學文件篇數、來開過會的人次",
      "feedback": "這些數字只看得到推廣活動辦得多熱鬧，看不出大家用起來省了多少時間，還是反而多了多少客服工單。"
     },
     {
      "id": "1",
      "text": "每週穩定完成任務的團隊數、接入與支援工時，以及能獨立處理例外的負責人數量",
      "feedback": "對，這組數字直接對到「工作有沒有真的變快」、「維運成本是多少」，以及「拿掉你之後團隊能不能自己轉」。"
     },
     {
      "id": "2",
      "text": "平台團隊這半年已經投入的人力跟做完的功能清單",
      "feedback": "過去花了多少工時是沉沒成本，不能拿來證明下一季該繼續投；主管要看的是接下來的實際使用成果跟維護負擔。"
     }
    ],
    "answer": "1",
    "reasoning": "評估平台成效，重點是回答「誰現在比較容易完成哪件工作」以及「旁邊要多花多少支援工時」，而不是看註冊帳面數字。"
   }
  },
  "reviews": [
   {
    "facts": [
     "六隊中五隊已註冊。",
     "只有兩隊每週穩定完成真實任務，另外三隊依靠人工轉接。",
     "支援工單比上季增加。"
    ],
    "proposals": [
     {
      "label": "甲",
      "text": "採用率已經達到六分之五，下一季把人力集中去推最後一隊註冊，同時多寫幾篇成功案例來宣傳。"
     },
     {
      "label": "乙",
      "text": "下一季先把兩條代表性的工作流程修順，持續追蹤接入時間、人工轉接跟支援工時；再由採用團隊一起決定什麼時候值得繼續擴張。"
     }
    ],
    "rewritePrompt": "把甲裡面偏向報喜的成功敘述，改寫成主管能拿來分配下一季人力的真實結果。",
    "questions": [
     {
      "id": "verdict",
      "criterion": 1,
      "prompt": "照目前的資料來看，哪個做法站得住腳？",
      "options": [
       {
        "id": "0",
        "text": "甲的提案可以照目前內容採用",
        "feedback": "五隊裡有三隊還得靠人工硬接、支援工單也還在漲，這時候把註冊數當成功並硬推最後一隊，只會把支援負擔越推越大。"
       },
       {
        "id": "1",
        "text": "乙的提案可以照目前內容採用",
        "feedback": "對，乙把人力拉回來修已經看得到的工作瓶頸，也把「何時繼續擴張」的判斷權連回採用者的真實工時。"
       },
       {
        "id": "2",
        "text": "兩份都需要先改一個關鍵承諾",
        "feedback": "甲確實把註冊數當成任務完成，不過乙已經明確聚焦兩條代表性流程與支援工時追蹤，是對症下藥的調整。"
       }
      ],
      "answer": "1",
      "reasoning": "乙把下一季人力對準已經觀察到的工作瓶頸。甲拿「註冊數」掩蓋了「任務沒走通、工單變多」的事實，硬推最後一隊只會放大維護成本。"
     },
     {
      "id": "evidence",
      "criterion": 1,
      "prompt": "哪一項實際使用結果，最直接顯示目前的導入還卡在半路上？",
      "options": [
       {
        "id": "0",
        "text": "六隊中五隊已註冊。",
        "feedback": "這只是帳面註冊率，甲就是拿這個數字來報喜；真正戳破「已經成功」的，是後面實際跑任務的人數跟人工轉接比例。"
       },
       {
        "id": "1",
        "text": "只有兩隊每週穩定完成真實任務，另外三隊依靠人工轉接。",
        "feedback": "就是這條。五隊註冊裡超過一半還沒真正跑通自動化流程，代表大家只是掛了名、工作還是靠人工硬扛。"
       },
       {
        "id": "2",
        "text": "支援工單比上季增加。",
        "feedback": "工單變多的確是一個警訊，代表平台帶來額外維護成本；但最直接說明「導入流程本身還卡住」的，是只有兩隊能穩定完成任務、三隊還在靠人工轉接。"
       }
      ],
      "answer": "1",
      "reasoning": "最直接的證據是「只有兩隊每週穩定完成真實任務，另外三隊依靠人工轉接」。乙先修好代表性流程與支援成本；甲卻把註冊數當成採用成功。"
     }
    ]
   },
   {
    "facts": [
     "最後一隊需要保留特殊客戶的本地稽核流程。",
     "現有統一流程尚未涵蓋這個需求。",
     "共同目標是相容的事件語意與可追查結果。"
    ],
    "proposals": [
     {
      "label": "甲",
      "text": "先讓最後一隊照標準流程上線，之後有空再補稽核例外，確保本季達成全面採用。"
     },
     {
      "label": "乙",
      "text": "一起列出必須一致的事件語意與查核證據，讓這隊提出滿足條件的相容介面；例外要有明確維護人、測試跟重議時間。"
     }
    ],
    "rewritePrompt": "幫甲補上一個能讓特殊客戶需求與共同目標同時成立的判準。",
    "questions": [
     {
      "id": "verdict",
      "criterion": 1,
      "prompt": "照目前的資料來看，哪個做法站得住腳？",
      "options": [
       {
        "id": "0",
        "text": "甲的提案可以照目前內容採用",
        "feedback": "叫人家先照標準流程上線、把已知的客戶稽核需求「之後再補」，等於為了湊齊 100% 註冊率而犧牲掉合規要求。"
       },
       {
        "id": "1",
        "text": "乙的提案可以照目前內容採用",
        "feedback": "對，乙把「不能妥協的共同語意與可追查性」跟「可由各隊自行實作的介面」分開，並替例外訂好維護責任跟重談期限。"
       },
       {
        "id": "2",
        "text": "兩份都需要先改一個關鍵承諾",
        "feedback": "甲強迫先上線確實有問題，不過乙已經明確要求滿足相容語意、測試與維護人，並設下重議時間，可以直接執行。"
       }
      ],
      "answer": "1",
      "reasoning": "乙把必須全公司一致守住的目標，和可以讓各隊自行處理的介面做法拆開來，也幫例外指定了維護成本與期限。甲則是為了衝全面採用，硬叫人家先放下已知的客戶需求。"
     },
     {
      "id": "evidence",
      "criterion": 1,
      "prompt": "就算開放這隊走例外介面，依然必須滿足哪一個共同目標？",
      "options": [
       {
        "id": "0",
        "text": "最後一隊需要保留特殊客戶的本地稽核流程。",
        "feedback": "這是最後一隊為什麼需要例外的業務理由，不是所有例外都必須對齊的跨隊共同標準。"
       },
       {
        "id": "1",
        "text": "現有統一流程尚未涵蓋這個需求。",
        "feedback": "這說明為什麼硬套標準流程會出事，但還沒有定義出「例外方案要做到什麼程度才算合格」。"
       },
       {
        "id": "2",
        "text": "共同目標是相容的事件語意與可追查結果。",
        "feedback": "就是這條。只要相容的事件語意跟可追查結果都守住了，介面細節就可以放手讓各隊照特殊需求去接。"
       }
      ],
      "answer": "2",
      "reasoning": "核心底線是「共同目標是相容的事件語意與可追查結果」。乙守住這條底線並開放各隊提出相容介面；甲卻要求先無視已知的稽核需求。"
     }
    ]
   },
   {
    "facts": [
     "所有例外都要等你核准。",
     "這項工作每週占你十二小時。",
     "已有新任 tech lead 願意維護判準與主持討論。"
    ],
    "proposals": [
     {
      "label": "甲",
      "text": "讓新任 tech lead 依明確判準主持低風險例外的審查，記下決定理由跟結果；超出邊界的再升級找你，四週後兩個人一起修訂判準。"
     },
     {
      "label": "乙",
      "text": "多開一張表單讓 tech lead 幫你把資料整理好，但為了維持最高品質，所有例外最後還是由你逐筆批准。"
     }
    ],
    "rewritePrompt": "把乙的「幫忙整理表單」，改成一個接班人能真正自己拍板的決定。",
    "questions": [
     {
      "id": "verdict",
      "criterion": 1,
      "prompt": "照目前的資料來看，哪個做法站得住腳？",
      "options": [
       {
        "id": "0",
        "text": "甲的提案可以照目前內容採用",
        "feedback": "對，甲把低風險例外真的交給 tech lead 拍板，既幫你把每週十二小時的瓶頸拆掉，又靠四週後的回顧把判準越磨越準。"
       },
       {
        "id": "1",
        "text": "乙的提案可以照目前內容採用",
        "feedback": "乙只讓 tech lead 幫忙整理表單、最後每一筆還是卡在你身上，表面省了整理時間，組織的決策瓶頸根本沒解開。"
       },
       {
        "id": "2",
        "text": "兩份都需要先改一個關鍵承諾",
        "feedback": "乙確實沒交出決定權，不過甲在授權邊界、紀錄要求跟四週後的判準修訂都設得很完整，照著跑就能開始交棒。"
       }
      ],
      "answer": "0",
      "reasoning": "甲直接拆掉卡在你身上的決策瓶頸，並靠紀錄跟定期修訂建立回饋循環。乙只是把 tech lead 當秘書用，所有決定依然得排隊等你點頭。"
     },
     {
      "id": "evidence",
      "criterion": 1,
      "prompt": "哪一個現行的工作安排，就是目前卡住組織速度的決策瓶頸？",
      "options": [
       {
        "id": "0",
        "text": "所有例外都要等你核准。",
        "feedback": "就是這條。只要所有例外不分風險高低都要等你簽字，不管前面誰幫你整理表單，瓶頸永遠卡在你這一個人身上。"
       },
       {
        "id": "1",
        "text": "這項工作每週占你十二小時。",
        "feedback": "每週花十二小時是這個瓶頸造成的直接代價，但真正構成結構瓶頸的規則是「所有例外都要等你核准」。"
       },
       {
        "id": "2",
        "text": "已有新任 tech lead 願意維護判準與主持討論。",
        "feedback": "這反而是你現在就能開始拆掉瓶頸的有利條件，代表已經有人可以接手；瓶頸本身是所有例外都得等你點頭。"
       }
      ],
      "answer": "0",
      "reasoning": "瓶頸的根源是「所有例外都要等你核准」。甲把低風險決定交給願意接手的 tech lead；乙只是多加一層整理，還是沒解開單點核准的結構。"
     }
    ]
   }
  ],
  "transfers": [
   {
    "context": "公司的 AI 助手已經有八成員工註冊。常用的人說寫文件變快了，不過他們大多也同時上了公司開的寫作課；客服團隊卻依然每週多花六小時在修正錯誤引用。",
    "recallPrompt": "先憑記憶寫下一個在這個情境裡依然適用的判斷原則。",
    "reasonPrompt": "寫出你現在會對對方說的話，並點出一個會讓你改變決定的新事實。",
    "question": {
     "id": "transfer",
     "criterion": 2,
     "prompt": "你會怎麼交代這份成效，並決定下一輪要投在哪？",
     "options": [
      {
       "id": "0",
       "text": "用八成註冊率當作主要成果，繼續衝高大家的使用頻率",
       "feedback": "註冊率跟使用次數既沒反映客服每週六小時的擦屁股成本，也把寫作課的貢獻全算到 AI 助手頭上，拿來報功會失真。"
      },
      {
       "id": "1",
       "text": "把所有省下來的時間都歸功給寫作課，直接關掉 AI 助手",
       "feedback": "現在的數據還分不出多少功勞來自寫作課、多少來自助手，就急著砍掉工具太武斷了；得先拆開具體工作流程來量。"
      },
      {
       "id": "2",
       "text": "照工作流程分開比較完成時間與修正工時，誠實點出寫作課的共同影響，再挑一條引用流程下去改善",
       "feedback": "這才是資深工程師該交的報告：站得住腳的成果留著，別人的貢獻說清楚，下一輪人力直接投在最痛的六小時修正負擔上。"
      }
     ],
     "answer": "2",
     "reasoning": "算成效跟歸因時，一定要對齊可比較的工作場景。把其他訓練或團隊的貢獻誠實留出來，下一輪投資才會投在對的地方。"
    },
    "example": "「八成註冊率不錯，但文件變快可能有一部分是寫作課帶來的；同時客服每週還要花六小時修正錯誤引用。下一輪我們先把引用查核的完整工時量出來，並和客服一起把這條流程修順。」"
   },
   {
    "context": "新的程式碼審查流程讓平均等待從三天降到一天，但所有複雜變更其實都改走另一條沒進報表的人工通道。兩位作者準備把「降到一天」寫進升遷成果。",
    "recallPrompt": "先憑記憶寫下一個在這個情境裡依然適用的判斷原則。",
    "reasonPrompt": "寫出你現在會對對方說的話，並點出一個會讓你改變決定的新事實。",
    "question": {
     "id": "transfer",
     "criterion": 2,
     "prompt": "這份升遷與成果說明應該怎麼修訂才站得住腳？",
     "options": [
      {
       "id": "0",
       "text": "把複雜變更也拉回來對照，分流程列出等待時間與人工維護成本，再寫清楚各人的貢獻",
       "feedback": "對，把被移出報表的困難案例補回來，既保留一般變更確實變快的成果，也讓整份成果經得起審視。"
      },
      {
       "id": "1",
       "text": "保留平均一天的漂亮數字，在最後附註一行「複雜變更另外處理」就好",
       "feedback": "把最花時間的複雜變更踢出分母再拿平均數報喜，看報告的人一樣會誤以為所有審查都變快三倍，這很容易在審查會被問倒。"
      },
      {
       "id": "2",
       "text": "既然報表沒涵蓋全部，乾脆把已經觀察到的加速成果全部刪掉不寫",
       "feedback": "一般變更確實變快了，不需要全盤否定；把主張縮小到一般變更、並補上複雜變更的人工成本就夠紮實了。"
      }
     ],
     "answer": "0",
     "reasoning": "當困難的案例被踢出樣本時，平均值就會失真。誠實的成果報告會按類型分開列數據，同時交代被轉嫁到人工通道的成本。"
    },
    "example": "「一般變更的審查等待確實從三天降到一天；但複雜變更目前改走人工通道處理。我們會補上這兩種流程的案件量與總工時，再決定要不要推廣，兩位作者跟採用團隊的貢獻也會分開寫清楚。」"
   },
   {
    "context": "你把一個開源工具交給兩位新維護者。他們已經能自己發版、解一般 issue，但遇到任何功能方向決定還是私訊問你；你想確認這場交接到底算不算完成。",
    "recallPrompt": "先憑記憶寫下一個在這個情境裡依然適用的判斷原則。",
    "reasonPrompt": "寫出你現在會對對方說的話，並點出一個會讓你改變決定的新事實。",
    "question": {
     "id": "transfer",
     "criterion": 2,
     "prompt": "這時候最有效率的下一步練習是什麼？",
     "options": [
      {
       "id": "0",
       "text": "再多寫一份更詳細的交接手冊，決策流程先不急著改",
       "feedback": "手冊只能補背景知識，沒辦法代替實戰拍板；他們卡住的是還沒自己做過方向取捨。"
      },
      {
       "id": "1",
       "text": "請兩位維護者照共同判準自己主持一次新需求取捨，你在會後給回饋，並把別人來問你的私訊轉回給他們",
       "feedback": "對，這樣就能直接看到他們能不能用判準解釋代價、做出選擇並對外扛起窗口。"
      },
      {
       "id": "2",
       "text": "從今天起完全不回他們私訊，逼他們自然長出自己的方向",
       "feedback": "沒給判準就突然失聯，只是把你腦中還沒交接清楚的脈絡一起帶走，這不叫放手，叫放生。"
      }
     ],
     "answer": "1",
     "reasoning": "交接有沒有真的完成，要看他們能不能在沒有你的情況下做一次真正的新選擇。讓他們主持一次取捨、再依結果微調判準，才算真正交棒。"
    },
    "example": "「下一個功能需求就由你們兩位主持取捨，對外講清楚使用者效果跟維護成本。我會後再給你們回饋；以後別人私訊問我方向，我都會請他們直接找你們這個窗口。」"
   }
  ]
 }
};
for(const scenario of scenarios)scenario.solo=soloPractice[scenario.id];
return {project,references,scenarios};
});


(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.LeadershipStudio=api;})(typeof globalThis==='undefined'?null:globalThis,function(root){
'use strict';
const copy=value=>JSON.parse(JSON.stringify(value));
const plain=value=>typeof value==='string'?value:'';
const stages=['proposal','challenge','critique','revision','transfer'];
const stageLabels=['提出決定','回應追問','評閱提案','修訂承諾','換題練習'];
function soloInitial(){return {version:1,stage:'proposal',challenge:{reply:'',answer:'',locked:null},critique:{note:'',verdict:'',evidence:'',locked:null},revision:null,transfer:{recall:'',answer:'',reason:'',locked:null}};}
function initial(id,round=0){return {version:1,checkpoint:id,round,phase:'proposal',choice:'',message:'',revision:'',followup:'',usedExample:false,first:null,attempts:[],solo:soloInitial()};}
function restore(raw,id){
 if(!raw||raw.version!==1||raw.checkpoint!==id)return initial(id);
 const s={...initial(id),...copy(raw)};
 s.round=Number.isInteger(s.round)&&s.round>=0?s.round:0;
 s.attempts=Array.isArray(s.attempts)?s.attempts:[];
 s.phase=['proposal','revision','done'].includes(s.phase)?s.phase:'proposal';
 for(const key of ['choice','message','revision','followup'])s[key]=plain(s[key]);
 if(s.phase!=='proposal'&&(!s.first||!s.first.message||!s.first.choice))s.phase='proposal';
 const saved=raw.solo?.version===1?raw.solo:null,base=soloInitial();
 s.solo={...base,...(saved?copy(saved):{})};
 for(const key of ['challenge','critique','transfer'])s.solo[key]={...base[key],...(saved?.[key]?copy(saved[key]):{})};
 if(s.phase==='proposal')s.solo.stage='proposal';
 else if(!saved)s.solo.stage=s.phase==='done'?'legacy':'challenge';
 else if(![...stages,'complete','legacy'].includes(s.solo.stage))s.solo.stage='challenge';
 return s;
}
function variant(scenario,state){return scenario.variants[state.round%scenario.variants.length];}
function lessonRound(scenario,state){const index=state.round%scenario.solo.reviews.length;return {challenge:scenario.solo.challenge,review:scenario.solo.reviews[index],transfer:scenario.solo.transfers[index]};}
function feedback(question,answer){
 const selected=question.options.find(o=>o.id===answer),expected=question.options.find(o=>o.id===question.answer);
 if(!selected)throw Error('請選擇一個判斷。');
 return {criterion:question.criterion,question:question.prompt,answer:selected.text,matched:answer===question.answer,feedback:selected.feedback,expected:expected.text,reasoning:question.reasoning};
}
function requireStage(state,stage){if(state.phase!=='revision'||state.solo?.stage!==stage)throw Error('請先完成目前這一步。');}
function requireText(value,message){if(!plain(value).trim())throw Error(message);return value.trim();}
function reveal(scenario,state){
 if(state.phase!=='proposal')return copy(state);
 if(!scenario.choices.some(c=>c.id===state.choice))throw Error('選擇你要採取的行動。');
 const message=requireText(state.message,'請先寫出你打算對對方說的話。');
 const next=copy(state);next.phase='revision';next.first={choice:state.choice,message,round:state.round};next.solo={...soloInitial(),stage:'challenge'};return next;
}
function outcome(scenario,state){
 const selected=scenario.choices.find(c=>c.id===(state.first?.choice||state.choice));
 if(!selected)return null;
 const change=variant(scenario,state);
 return {choice:selected.title,event:selected.event,signals:copy(selected.signals),twist:change.twist,question:change.question};
}
function submitChallenge(scenario,state,at=Date.now()){
 requireStage(state,'challenge');if(state.solo.challenge.locked)return copy(state);
 const row=state.solo.challenge,reply=requireText(row.reply,'請先寫下你對這個追問的回覆。');
 feedback(lessonRound(scenario,state).challenge.question,row.answer);
 const next=copy(state);next.solo.challenge.locked={reply,answer:row.answer,at};return next;
}
function startCritique(state){requireStage(state,'challenge');if(!state.solo.challenge.locked)throw Error('請先送出回覆，再評閱兩份提案。');const next=copy(state);next.solo.stage='critique';return next;}
function submitCritique(scenario,state,at=Date.now()){
 requireStage(state,'critique');if(state.solo.critique.locked)return copy(state);
 const row=state.solo.critique,note=requireText(row.note,'請先挑出提案中的一個承諾並改寫。');
 for(const question of lessonRound(scenario,state).review.questions)feedback(question,row[question.id]);
 const next=copy(state);next.solo.critique.locked={note,verdict:row.verdict,evidence:row.evidence,at};return next;
}
function startRevision(state){requireStage(state,'critique');if(!state.solo.critique.locked)throw Error('請先交出評閱，再處理新的限制。');const next=copy(state);next.solo.stage='revision';return next;}
function submitRevision(state,at=Date.now()){
 requireStage(state,'revision');
 const revision=requireText(state.revision,'請寫出拿到新資訊後，你會怎麼調整決定。'),followup=requireText(state.followup,'請補上接下來要觀察什麼結果，以及由誰負責看。');
 const next=copy(state);next.solo.revision={revision,followup,at};next.solo.stage='transfer';return next;
}
function submitTransfer(scenario,state,at=Date.now()){
 requireStage(state,'transfer');if(state.solo.transfer.locked)return copy(state);
 const row=state.solo.transfer,recall=requireText(row.recall,'請先憑記憶寫下這次想帶走的判斷原則。'),reason=requireText(row.reason,'請寫出在這個新情境裡，你會怎麼跟對方說。');
 feedback(lessonRound(scenario,state).transfer.question,row.answer);
 const next=copy(state);next.solo.transfer.locked={recall,answer:row.answer,reason,at};return next;
}
function responses(scenario,state){
 const solo=state.solo;if(!solo||solo.version!==1)return [];
 const round=lessonRound(scenario,state),rows=[];
 if(solo.challenge?.locked)rows.push(feedback(round.challenge.question,solo.challenge.locked.answer));
 if(solo.critique?.locked)for(const question of round.review.questions)rows.push(feedback(question,solo.critique.locked[question.id]));
 if(solo.transfer?.locked)rows.push(feedback(round.transfer.question,solo.transfer.locked.answer));
 return rows;
}
function finish(scenario,state,at=Date.now()){
 if(state.phase==='done')return copy(state);
 requireStage(state,'transfer');
 if(!state.first||!state.solo.challenge.locked||!state.solo.critique.locked||!state.solo.revision||!state.solo.transfer.locked)throw Error('請先完成追問、評閱、修訂和換題練習。');
 const next=copy(state);next.phase='done';next.solo.stage='complete';
 const attempt={round:state.round,first:copy(state.first),revision:state.solo.revision.revision,followup:state.solo.revision.followup,usedExample:!!state.usedExample,solo:copy(next.solo),at};
 next.attempts.push(attempt);return next;
}
function nextRound(state){if(state.phase!=='done')throw Error('請先完成這一輪，再換下一個條件。');return {...initial(state.checkpoint,state.round+1),attempts:copy(state.attempts)};}
function progress(raw,id){
 const state=restore(raw,id||raw?.checkpoint),scenario=root?.LeadershipData?.scenarios.find(s=>s.id===(id||raw?.checkpoint));
 const completed=state.attempts.filter(a=>a.solo?.stage==='complete'),solo=state.solo;
 const completedSteps=solo.stage==='legacy'?0:(state.first?1:0)+(solo.challenge?.locked?1:0)+(solo.critique?.locked?1:0)+(solo.revision?1:0)+(solo.transfer?.locked?1:0);
 const checks=scenario?responses(scenario,state):[];
 return {completedRounds:completed.length,completedSteps,totalSteps:5,stage:solo.stage,label:solo.stage==='complete'?'這輪已完成':solo.stage==='legacy'?'先前情境演練':stageLabels[stages.indexOf(solo.stage)],currentDone:state.phase==='done'&&solo.stage==='complete',lastCompletedAt:Math.max(0,...completed.map(a=>a.at||0)),
  criteria:scenario?scenario.solo.labels.map((label,i)=>({label,answered:checks.filter(r=>r.criterion===i).length,matched:checks.filter(r=>r.criterion===i&&r.matched).length})):[]};
}
function artifact(scenario,state){
 const change=variant(scenario,state),result=outcome(scenario,state),first=state.first;if(!first||!result)return '';
 const lines=['# '+scenario.title,'','## 情境',scenario.brief,change.context,'','## 當時各方的顧慮',...scenario.stakeholders.map(p=>'- '+p.name+'：'+p.words),'','## 首次決定',result.choice,first.message,'','## 後續事件',result.event,result.twist,'','## 修訂後的決定',state.solo?.revision?.revision||state.revision.trim(),'','## 後續觀察與交接',state.solo?.revision?.followup||state.followup.trim()];
 if(state.solo?.challenge?.locked){
  const round=lessonRound(scenario,state),challenge=state.solo.challenge.locked,critique=state.solo.critique.locked,transfer=state.solo.transfer.locked;
  lines.push('','## 利害關係人的追問',round.challenge.speaker+'：'+round.challenge.words,challenge.reply);
  if(critique)lines.push('','## 評閱與改寫',...round.review.proposals.map(p=>p.label+'：'+p.text),critique.note);
  if(transfer)lines.push('','## 換題練習',round.transfer.context,'憑記憶寫下的原則：'+transfer.recall,'我的回應：'+transfer.reason);
  lines.push('','## 首次判斷與案例推理',...responses(scenario,state).flatMap(r=>['','### '+scenario.solo.labels[r.criterion],r.question,'首次選擇：'+r.answer,'案例推理：'+r.reasoning]));
  lines.push('','練習條件：'+change.label+'；'+(state.usedExample?'練習時有展開參考說法':'文字回覆時沒有展開參考說法'));
 }else lines.push('','練習條件：'+change.label+'；'+(state.usedExample?'修訂時有參考範例':'自行完成修訂'));
 return lines.join('\n');
}
function exportPractice(project,id,raw){
 const data=root?.LeadershipData;if(project!==data?.project||!raw)return '';
 const scenario=data.scenarios.find(s=>s.id===id);if(!scenario)return '';
 const state=restore(raw,id);if(!state.attempts.length)return '';
 return '## 領導情境演練歷程\n\n'+state.attempts.map((a,i)=>'### 第 '+(i+1)+' 次\n\n'+artifact(scenario,{...a,phase:'done'})).join('\n\n');
}
function mount(host,options){
 const data=root?.LeadershipData;if(!data||options.project!==data.project)return false;
 const scenario=data.scenarios.find(s=>s.id===options.checkpoint);if(!scenario)return false;
 const doc=host.ownerDocument;let state=restore(options.getPractice?.(),scenario.id),status;
 const el=(tag,text,cls)=>{const n=doc.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
 const button=(text,action,primary=false)=>{const b=el('button',text,primary?'button primary':'small-button');b.type='button';b.addEventListener('click',action);return b;};
 const save=()=>options.savePractice?.(copy(state));
 function change(action,showResult=false){try{state=action();save();render(true,showResult);}catch(error){status.textContent=error.message;status.focus();}}
 function field(parent,label,key,rows,locked=false){
  const parts=key.split('.'),name=parts.pop(),owner=parts.reduce((value,part)=>value[part],state);
  const wrap=el('label',label,'lead-field'),input=el('textarea');input.rows=rows;input.value=plain(owner[name]);input.readOnly=locked;input.dataset.leadField=key;input.setAttribute('aria-label',label);
  input.addEventListener('input',()=>{if(locked)return;owner[name]=input.value;save();status.textContent='已儲存草稿';});wrap.append(input);parent.append(wrap);return input;
 }
 function choices(parent,question,value,onChange,locked=false){
  const set=el('fieldset',null,'lead-choices lead-question');set.dataset.leadQuestion=question.id;set.disabled=locked;set.append(el('legend',question.prompt));
  for(const option of question.options){const label=el('label',null,'lead-choice'),radio=el('input');radio.type='radio';radio.name='lead-'+scenario.id+'-'+question.id;radio.value=option.id;radio.checked=value===option.id;radio.addEventListener('change',()=>{onChange(option.id);save();status.textContent='已儲存判斷';});label.append(radio,el('span',option.text));set.append(label);}parent.append(set);
 }
 function showFeedback(parent,question,answer){
  const result=feedback(question,answer),box=el('section',null,'lead-feedback'),title=el('h5',scenario.solo.labels[result.criterion]);box.dataset.criterion=String(result.criterion);title.tabIndex=-1;
  box.append(title,el('p',result.matched?'這個判斷對得上案例裡的證據。':'這個承諾還缺幾個條件，再回頭對一下。','lead-feedback-result'),el('p',result.feedback),el('p',result.reasoning));
  if(!result.matched)box.append(el('p','照目前的條件來看，較有依據的判斷是：'+result.expected,'lead-feedback-answer'));
  parent.append(box);
 }
 function remembered(){const first=el('details',null,'lead-first');first.append(el('summary','回頭看我第一次的決定'),el('p',outcome(scenario,state).choice),el('p',state.first.message,'lead-preserve'));host.append(first);}
 function originalEvent(withTwist){const result=outcome(scenario,state),event=el('section',null,'lead-event');event.append(el('h5',withTwist?'條件改變了':'你的決定之後'),el('p',result.event));const signals=el('dl',null,'lead-signals');for(const [name,value]of result.signals){const row=el('div');row.append(el('dt',name),el('dd',value));signals.append(row);}event.append(signals);if(withTwist)event.append(el('p',result.twist,'lead-twist'),el('p',result.question));host.append(event);}
 function render(focus=false,showResult=false){
  host.replaceChildren();host.className='lead-studio';host.dataset.leadStage=state.solo.stage;
  const changeInfo=variant(scenario,state),round=lessonRound(scenario,state),heading=el('div',null,'lead-heading'),h=el('h4',scenario.title),summary=progress(state,scenario.id);
  h.tabIndex=-1;heading.append(el('span',scenario.skill,'lead-skill'),h,el('p',changeInfo.label+' · 第 '+(state.round+1)+' 次練習','lead-round'));host.append(heading);
  const steps=el('ol',null,'lead-steps');steps.setAttribute('aria-label','獨自練習進度');stageLabels.forEach((label,i)=>{const item=el('li',label);if(stages[i]===state.solo.stage)item.setAttribute('aria-current','step');if(i<summary.completedSteps)item.className='lead-step-done';steps.append(item);});host.append(steps);
  const meter=el('p',summary.completedSteps+' / 5 步完成'+(summary.completedRounds?' · 已完成 '+summary.completedRounds+' 輪':''),'lead-progress');meter.dataset.leadProgress='';host.append(meter);
  status=el('p','','lead-status');status.setAttribute('role','status');status.tabIndex=-1;
  if(state.phase==='proposal'){
   host.append(el('p',scenario.brief,'lead-brief'),el('p',changeInfo.context,'lead-constraint'));
   const people=el('div',null,'lead-people');for(const person of scenario.stakeholders){const detail=el('details');detail.append(el('summary',person.name),el('p',person.words),el('p',person.interest,'lead-interest'));people.append(detail);}host.append(people);
   const decisions=el('fieldset',null,'lead-choices');decisions.append(el('legend','你會從哪裡著手？'));
   for(const choice of scenario.choices){const label=el('label',null,'lead-choice'),radio=el('input');radio.type='radio';radio.name='lead-choice-'+scenario.id;radio.value=choice.id;radio.checked=state.choice===choice.id;radio.addEventListener('change',()=>{state.choice=choice.id;save();status.textContent='已儲存選擇';});const content=el('span');content.append(el('strong',choice.title),el('span',choice.reason));label.append(radio,content);decisions.append(label);}host.append(decisions);
   field(host,scenario.prompt,'message',5);host.append(button('提出決定，看看接下來',()=>change(()=>reveal(scenario,state)),true));
  }else if(state.solo.stage==='challenge'){
   remembered();originalEvent(false);
   const challenge=el('section',null,'lead-stakeholder');challenge.append(el('h5',round.challenge.speaker),el('p',round.challenge.words));host.append(challenge);
   const row=state.solo.challenge,locked=!!row.locked;
   field(host,round.challenge.replyPrompt,'solo.challenge.reply',4,locked);
   choices(host,round.challenge.question,locked?row.locked.answer:row.answer,value=>{row.answer=value;},locked);
   if(locked){showFeedback(host,round.challenge.question,row.locked.answer);host.append(button('接著評閱兩份提案',()=>change(()=>startCritique(state)),true));}
   else host.append(button('送出回覆',()=>change(()=>submitChallenge(scenario,state),true),true));
  }else if(state.solo.stage==='critique'){
   host.append(el('h5','兩份提案裡，哪些承諾真的站得住腳？','lead-section-title'));
   const facts=el('ul',null,'lead-facts');for(const fact of round.review.facts)facts.append(el('li',fact));host.append(facts);
   const proposals=el('div',null,'lead-proposals');for(const proposal of round.review.proposals){const box=el('section');box.append(el('h5','提案 '+proposal.label),el('p',proposal.text));proposals.append(box);}host.append(proposals);
   const row=state.solo.critique,locked=!!row.locked;
   field(host,round.review.rewritePrompt,'solo.critique.note',4,locked);
   for(const question of round.review.questions)choices(host,question,locked?row.locked[question.id]:row[question.id],value=>{row[question.id]=value;},locked);
   if(locked){for(const question of round.review.questions)showFeedback(host,question,row.locked[question.id]);host.append(button('處理新的限制',()=>change(()=>startRevision(state)),true));}
   else host.append(button('交出評閱',()=>change(()=>submitCritique(scenario,state),true),true));
  }else if(state.solo.stage==='revision'){
   remembered();originalEvent(true);field(host,scenario.revisionPrompt,'revision',5);field(host,scenario.followupPrompt,'followup',3);
   host.append(el('p','把會調整的範圍、資源或決策權寫進新承諾，再寫清楚接下來由誰看什麼結果。','lead-revision-guide'));
   host.append(button('保存修訂，換個場景',()=>change(()=>submitRevision(state)),true));
  }else if(state.solo.stage==='transfer'){
   host.append(el('h5','換個新場景，再試一次','lead-section-title'),el('p',round.transfer.context,'lead-constraint'));
   const row=state.solo.transfer,locked=!!row.locked;
   field(host,round.transfer.recallPrompt,'solo.transfer.recall',3,locked);
   choices(host,round.transfer.question,locked?row.locked.answer:row.answer,value=>{row.answer=value;},locked);
   field(host,round.transfer.reasonPrompt,'solo.transfer.reason',4,locked);
   if(locked){
    showFeedback(host,round.transfer.question,row.locked.answer);
    const example=el('details',null,'lead-coach');example.append(el('summary','參考一段具體說法'),el('p',round.transfer.example));example.addEventListener('toggle',()=>{if(example.open&&!state.usedExample){state.usedExample=true;save();}});host.append(example);
    host.append(button('完成這輪，帶回作品',()=>{if(state.phase==='done')return;try{const next=finish(scenario,state);options.applyArtifact(artifact(scenario,next));state=next;save();render(true);status.textContent='這輪獨自練習已完成，首次判斷、修訂和換題回覆都已經存進作品裡了。';}catch(error){status.textContent=error.message;status.focus();}},true));
   }else host.append(button('交出換題回覆',()=>change(()=>submitTransfer(scenario,state),true),true));
  }else{
   const done=el('div',null,'lead-done');done.append(el('h5',summary.currentDone?'這輪獨自練習已完成':'先前的演練已保留'));
   if(summary.currentDone){
    const criteria=el('ul',null,'lead-criteria-results');for(const row of summary.criteria){const item=el('li');item.append(el('strong',row.label),el('span','首次判斷有 '+row.matched+' / '+row.answered+' 項對得上案例證據'));criteria.append(item);}done.append(criteria);
    const retry=summary.criteria.filter(r=>r.matched<r.answered).map(r=>r.label);done.append(el('p',retry.length?'下一輪換一組條件，可以特別練：'+retry.join('、')+'。':'下一輪換個限制，看看同一套判斷原則要怎麼跟著調整。'));
   }else done.append(el('p','你原本的首次決定、修訂和練習紀錄都還在，可以直接從這裡開始五步獨自練習。'));
   const compare=el('details');compare.append(el('summary','比較首次決定與修訂'),el('h6','首次決定'),el('p',state.first.message,'lead-preserve'),el('h6','修訂後'),el('p',state.solo.revision?.revision||state.revision,'lead-preserve'),el('h6','後續觀察'),el('p',state.solo.revision?.followup||state.followup,'lead-preserve'));done.append(compare);
   const actions=el('div',null,'lead-actions');actions.append(button('換個條件再練',()=>change(()=>nextRound(state)),true),button('回到正式作品',()=>{const section=host.closest('[data-eng-checkpoint]');const input=section?.querySelector('textarea:not([data-lead-field])');input?.scrollIntoView({block:'center'});input?.focus();}));done.append(actions);host.append(done);
  }
  if(state.attempts.length&&(state.solo.stage!=='transfer'||state.solo.transfer.locked)){const history=el('details',null,'lead-history');history.append(el('summary','過去 '+state.attempts.length+' 次決定'));state.attempts.forEach((attempt,i)=>{const detail=el('details');detail.append(el('summary','第 '+(i+1)+' 次 · '+scenario.variants[attempt.round%scenario.variants.length].label),el('pre',artifact(scenario,{...attempt,phase:'done'})));history.append(detail);});host.append(history);}
  host.append(status);if(focus){const target=(showResult&&host.querySelector('.lead-feedback h5'))||h;target.focus({preventScroll:true});target.scrollIntoView({block:'start'});}
 }
 render();return true;
}
return {initial,restore,variant,reveal,outcome,submitChallenge,startCritique,submitCritique,startRevision,submitRevision,submitTransfer,finish,nextRound,artifact,exportPractice,progress,feedback,lessonRound,mount};
});


/* Offline engineering projects, interview practice and reviewable work. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root && root.document && root.EngineeringData) root.EngineeringPath = api.mountApp(root, root.EngineeringData);
})(typeof window === 'undefined' ? null : window, function () {
  'use strict';
  const DAY = 86400000;
  const copy = value => JSON.parse(JSON.stringify(value));
  const time = value => Number.isFinite(value) && value >= 0 ? value : 0;
  const text = value => typeof value === 'string' ? value : '';
  const stamp = (value,key,fallback=0) => Object.prototype.hasOwnProperty.call(value,key) ? time(value[key]) : fallback;
  const reviewLevels = ['尚未示範','需要提示','獨立完成並解釋','換條件後能修正'];
  function feedbackRecord(value) {
    const result={version:value.version===2?2:1,reviewer:text(value.reviewer),comment:text(value.comment),verdict:value.verdict,
      artifact:text(value.artifact),submittedAt:time(value.submittedAt),at:time(value.at)};
    if(result.version===2){
      result.evaluation=Array.isArray(value.evaluation)?value.evaluation.map(item=>({criterion:text(item?.criterion),level:Number.isInteger(item?.level)?item.level:-1,evidence:text(item?.evidence)})):[];
      result.defense={prompt:text(value.defense?.prompt),response:text(value.defense?.response),observation:text(value.defense?.observation)};
      if(value.application)result.application={setting:text(value.application.setting),observation:text(value.application.observation),nextStep:text(value.application.nextStep)};
    }
    return result;
  }
  function validateEvaluation(packet, definition) {
    const rows=packet.evaluation;
    if(!Array.isArray(rows)||rows.length!==definition.criteria.length||rows.some((row,i)=>row?.criterion!==definition.criteria[i]||!Number.isInteger(row.level)||row.level<0||row.level>3||!text(row.evidence).trim()))
      throw new Error('請逐項評量目前版本的驗收條件，並寫下具體觀察。');
    if(!text(packet.defense?.prompt).trim()||!text(packet.defense?.response).trim()||!text(packet.defense?.observation).trim())
      throw new Error('請補上改變的條件、學員的回答，以及評審觀察。');
    if(packet.application&&(!['simulation','project','workplace'].includes(packet.application.setting)||!text(packet.application.observation).trim()||!text(packet.application.nextStep).trim()))
      throw new Error('請填入採用情境、實際觀察結果與下一步安排。');
    if(packet.verdict==='ready'&&rows.some(row=>row.level<2))throw new Error('仍有項目需要提示；請選擇修改後再評審，並指出下一次要驗證的部分。');
  }
  function initial(course, modules) {
    return {version:1, course, selected:modules[0]?.id || '', tab:'learn', projects:{}};
  }
  function checkpoint(value, definition) {
    const d = value || {};
    const checks = definition.criteria.map((_, i) => d.checks?.[i] === true);
    const artifact = text(d.artifact);
    const complete = artifact.trim() && checks.every(Boolean) ? time(d.completedAt) : 0;
    return {artifact, checks, writer:text(d.writer), completedAt:complete, dueAt:complete ? time(d.dueAt) || complete + 7 * DAY : 0,
      reflection:text(d.reflection), revisits:Array.isArray(d.revisits) ? d.revisits.filter(x => x && time(x.at) && text(x.text)).map(x=>({at:x.at,text:x.text})) : [],
      artifactAt:stamp(d,'artifactAt',time(d.updatedAt) || complete),
      reflectionAt:stamp(d,'reflectionAt',text(d.reflection) ? time(d.updatedAt) : 0),
      scheduleAt:stamp(d,'scheduleAt',Math.max(complete, ...((d.revisits || []).map?.(x=>time(x?.at)) || []))),
      practice:d.practice&&typeof d.practice==='object'&&!Array.isArray(d.practice)?copy(d.practice):null,
      practiceAt:stamp(d,'practiceAt',d.practice?time(d.updatedAt):0),
      updatedAt:time(d.updatedAt), feedback:Array.isArray(d.feedback) ? d.feedback.filter(x=>x && text(x.reviewer) && text(x.comment) && ['revise','ready'].includes(x.verdict)).map(feedbackRecord) : [],
      alternatives:Array.isArray(d.alternatives) ? d.alternatives.filter(x=>x && text(x.artifact)).map(x=>({artifact:x.artifact,updatedAt:time(x.updatedAt)})) : []};
  }
  function exerciseRound(value) {
    const d = value || {};
    return {answer:text(d.answer), notes:text(d.notes), writer:text(d.writer), revealed:!!d.revealed, hinted:!!d.hinted, viewedHistory:!!d.viewedHistory,
      followups:Math.max(0, Number(d.followups)||0), elapsed:time(d.elapsed), runningSince:time(d.runningSince),
      reflection:text(d.reflection), reviewedAt:time(d.reviewedAt), dueAt:time(d.dueAt), updatedAt:time(d.updatedAt),
      roundStartedAt:time(d.roundStartedAt), answerAt:stamp(d,'answerAt',time(d.updatedAt)),
      reflectionAt:stamp(d,'reflectionAt',text(d.reflection) ? time(d.updatedAt) : 0),
      timingAt:stamp(d,'timingAt',time(d.updatedAt)),
      alternatives:Array.isArray(d.alternatives)?d.alternatives.filter(x=>x&&text(x.answer)).map(x=>({answer:x.answer,reflection:text(x.reflection),updatedAt:time(x.updatedAt)})):[]};
  }
  function exercise(value) {
    const d=value || {};
    return {...exerciseRound(d), history:Array.isArray(d.history) ? d.history.map(exerciseRound) : []};
  }
  function choose(a,b,field,content) {
    if(!a)return b;if(!b)return a;
    if(a[field]!==b[field])return a[field]>b[field]?a:b;
    return JSON.stringify(content(a))>=JSON.stringify(content(b))?a:b;
  }
  function mergeExerciseRound(a,b,preserveSequential=true) {
    const x=exerciseRound(a),y=exerciseRound(b);
    const latest=choose(x,y,'answerAt',r=>[r.answer,r.reviewedAt,r.updatedAt]);
    const older=latest===x?y:x, row=copy(latest);
    row.hinted=x.hinted||y.hinted;row.revealed=x.revealed||y.revealed;
    row.viewedHistory=x.viewedHistory||y.viewedHistory;
    row.followups=Math.max(x.followups,y.followups);
    const reflection=choose(x,y,'reflectionAt',r=>r.reflection);
    row.reflection=reflection.reflection;row.reflectionAt=reflection.reflectionAt;
    const timing=choose(x,y,'timingAt',r=>[r.runningSince,r.elapsed]);
    row.elapsed=timing.elapsed;row.runningSince=timing.runningSince;row.timingAt=timing.timingAt;
    row.updatedAt=Math.max(x.updatedAt,y.updatedAt);
    const preserve=preserveSequential||!row.writer||!older.writer||row.writer!==older.writer;
    row.alternatives=unique([...x.alternatives,...y.alternatives,
      ...(preserve&&older.answer&&(older.answer!==row.answer||older.reflection!==row.reflection)?[{answer:older.answer,reflection:older.reflection,updatedAt:older.updatedAt}]:[])]).filter(v=>v.answer!==row.answer||v.reflection!==row.reflection);
    return row;
  }
  function mergeExercises(a,b,preserveSequential=true) {
    if(!a)return exercise(b);if(!b)return exercise(a);
    const x=exercise(a),y=exercise(b), rounds=new Map();
    for(const round of [...x.history,...y.history,x,y]){
      const normalized=exerciseRound(round), previous=rounds.get(normalized.roundStartedAt);
      rounds.set(normalized.roundStartedAt,previous?mergeExerciseRound(previous,normalized,preserveSequential):normalized);
    }
    const active=Math.max(x.roundStartedAt,y.roundStartedAt), row=rounds.get(active);
    return {...row,history:[...rounds.values()].filter(r=>r.roundStartedAt!==active).sort((p,q)=>p.roundStartedAt-q.roundStartedAt)};
  }
  function hasRoundWork(row) {return !!(row.answer||row.reflection||row.reviewedAt||row.hinted||row.revealed||row.viewedHistory||row.elapsed||row.runningSince||row.followups);}
  function updateExercise(value, patch, now, visible={}) {
    let row=exercise(value);
    if(row.reviewedAt&&patch.answer!==undefined&&patch.answer!==row.answer){
      const archived=exerciseRound(row);
      if(archived.runningSince){archived.elapsed+=Math.max(0,now-archived.runningSince);archived.runningSince=0;}
      row={...row,roundStartedAt:Math.max(time(now),row.roundStartedAt+1),history:[...row.history,archived],viewedHistory:true};
    }
    const next={...row,...patch,updatedAt:now};
    const displaced=(patch.answer!==undefined&&patch.answer!==row.answer&&visible.answer!==undefined&&visible.answer!==row.answer)
      ||(patch.reflection!==undefined&&patch.reflection!==row.reflection&&visible.reflection!==undefined&&visible.reflection!==row.reflection);
    if(displaced&&row.answer)next.alternatives=unique([...row.alternatives,{answer:row.answer,reflection:row.reflection,updatedAt:row.updatedAt}]);
    if(patch.answer!==undefined&&patch.answer!==row.answer){next.answerAt=now;next.reviewedAt=0;next.dueAt=0;}
    if(patch.reflection!==undefined&&patch.reflection!==row.reflection)next.reflectionAt=now;
    if(patch.elapsed!==undefined||patch.runningSince!==undefined)next.timingAt=now;
    return next;
  }
  function finishRound(value, now) {
    const row=exercise(value);
    if(!row.answer.trim()||!row.reflection.trim())throw new Error('請先補上解法與修正想法，再完成這輪練習。');
    if(row.reviewedAt)return row;
    if(row.runningSince){row.elapsed+=Math.max(0,now-row.runningSince);row.runningSince=0;row.timingAt=now;}
    return {...row,reviewedAt:now,dueAt:now+7*DAY,updatedAt:now};
  }
  function startRound(value, now) {
    const row=exercise(value), history=row.history.slice();
    if(row.runningSince){row.elapsed+=Math.max(0,now-row.runningSince);row.runningSince=0;row.timingAt=now;}
    if(hasRoundWork(row))history.push(exerciseRound(row));
    const next=exercise({roundStartedAt:Math.max(time(now),row.roundStartedAt+1),answerAt:now,timingAt:now,updatedAt:now});
    next.history=history;
    return next;
  }
  function exerciseActivities(state, modules) {
    const events=[];
    for(const m of modules)for(const e of m.exercises){
      const row=state.projects[m.id]?.exercises[e.id];if(!row)continue;
      for(const round of [...(row.history||[]),row])if(round.reviewedAt)events.push({id:'project-exercise-'+m.id+'-'+e.id+'-'+(round.roundStartedAt||0),when:round.reviewedAt});
    }
    return unique(events);
  }
  function restore(value, course, modules) {
    const result = initial(course, modules);
    if (!value || value.course !== course || value.version !== 1) return result;
    if (modules.some(m=>m.id===value.selected)) result.selected=value.selected;
    if (['learn','build','practice'].includes(value.tab)) result.tab=value.tab;
    for (const m of modules) {
      const saved=value.projects?.[m.id] || {}, p={checkpoints:{},exercises:{}};
      for(const c of m.checkpoints) if(saved.checkpoints?.[c.id]) p.checkpoints[c.id]=checkpoint(saved.checkpoints[c.id],c);
      for(const e of m.exercises) if(saved.exercises?.[e.id]) p.exercises[e.id]=exercise(saved.exercises[e.id]);
      result.projects[m.id]=p;
    }
    return result;
  }
  function unique(values) {
    const seen=new Set();return values.filter(v=>{const key=JSON.stringify(v);if(seen.has(key))return false;seen.add(key);return true;}).sort((a,b)=>{const x=JSON.stringify(a),y=JSON.stringify(b);return x<y?-1:x>y?1:0;});
  }
  function merge(a, b, course, modules, options={}) {
    const left=restore(a,course,modules), right=restore(b,course,modules), result=copy(left);
    for(const m of modules) {
      result.projects[m.id] ||= {checkpoints:{},exercises:{}};
      for(const c of m.checkpoints) {
        const x=left.projects[m.id]?.checkpoints[c.id], y=right.projects[m.id]?.checkpoints[c.id];
        if(!x&&!y)continue;
        const latest=choose(x,y,'artifactAt',r=>[r.artifact,r.checks,r.completedAt]), older=latest===x?y:x, row=copy(latest);
        const sameVersion=r=>r&&r.artifact===row.artifact&&r.completedAt===row.completedAt&&JSON.stringify(r.checks)===JSON.stringify(row.checks);
        const reflection=choose(sameVersion(x)?x:null,sameVersion(y)?y:null,'reflectionAt',r=>r.reflection);
        row.reflection=reflection.reflection;row.reflectionAt=reflection.reflectionAt;
        const schedule=choose(sameVersion(x)?x:null,sameVersion(y)?y:null,'scheduleAt',r=>r.dueAt);
        row.dueAt=schedule.dueAt;row.scheduleAt=schedule.scheduleAt;
        const practice=choose(x,y,'practiceAt',r=>r.practice);
        row.practice=copy(practice.practice);row.practiceAt=practice.practiceAt;
        row.updatedAt=Math.max(x?.updatedAt||0,y?.updatedAt||0);
        row.feedback=unique([...(x?.feedback||[]),...(y?.feedback||[])]);
        row.revisits=unique([...(x?.revisits||[]),...(y?.revisits||[])]).sort((p,q)=>p.at-q.at);
        const preserve=options.preserveSequential!==false||!row.writer||!older?.writer||row.writer!==older.writer;
        row.alternatives=unique([...(x?.alternatives||[]),...(y?.alternatives||[]),
          ...(preserve&&older?.artifact && older.artifact!==row.artifact?[{artifact:older.artifact,updatedAt:older.updatedAt}]:[])]).filter(v=>v.artifact!==row.artifact);
        result.projects[m.id].checkpoints[c.id]=row;
      }
      for(const e of m.exercises) {
        const x=left.projects[m.id]?.exercises[e.id],y=right.projects[m.id]?.exercises[e.id];
        if(x||y)result.projects[m.id].exercises[e.id]=mergeExercises(x,y,options.preserveSequential!==false);
      }
    }
    return result;
  }
  function mergeInto(state, incoming, course, modules) {
    const combined=merge(state,incoming,course,modules,{preserveSequential:false});
    for(const m of modules){
      const live=state.projects[m.id] ||= {checkpoints:{},exercises:{}};
      for(const collection of ['checkpoints','exercises'])for(const [id,row]of Object.entries(combined.projects[m.id][collection])){
        if(live[collection][id])Object.assign(live[collection][id],row);
        else live[collection][id]=row;
      }
    }
    return state;
  }
  function updateCheckpoint(row, patch, now, visibleArtifact) {
    const next={...row,...patch,updatedAt:now};
    if(patch.artifact!==undefined&&patch.artifact!==row.artifact&&visibleArtifact!==undefined&&visibleArtifact!==row.artifact&&row.artifact)
      next.alternatives=unique([...(row.alternatives||[]),{artifact:row.artifact,updatedAt:row.updatedAt}]);
    if((patch.artifact!==undefined&&patch.artifact!==row.artifact)||(patch.checks&&JSON.stringify(patch.checks)!==JSON.stringify(row.checks))) {
      next.artifactAt=now;next.completedAt=0;next.dueAt=0;next.scheduleAt=0;
      next.reflection='';next.reflectionAt=0;
    }
    return next;
  }
  function complete(row, now) {
    if(!row.artifact.trim())throw new Error('寫下作品內容、執行結果與你的判斷，再按下完成自查。');
    if(!row.checks.length||!row.checks.every(Boolean))throw new Error('請逐項確認驗收條件；還沒做到的項目可以先回去修改。');
    if(row.completedAt)return row;
    return {...row,artifactAt:now,completedAt:now,dueAt:now+7*DAY,scheduleAt:now,updatedAt:now};
  }
  function matchingFeedback(row) {return (row.feedback||[]).filter(f=>f.artifact===row.artifact && f.submittedAt===row.completedAt && row.completedAt);}
  function latestFeedback(row) {return matchingFeedback(row).sort((a,b)=>b.at-a.at||String(a.reviewer).localeCompare(String(b.reviewer)))[0]||null;}
  function receiveFeedback(state, packet, course, modules, now) {
    const m=modules.find(x=>x.id===packet?.project), c=m?.checkpoints.find(x=>x.id===packet?.checkpoint);
    if(packet?.format!=='engineering-feedback'||![1,2].includes(packet.version)||packet.course!==course||!c)throw new Error('請選擇這份教材匯出的工程評審回饋檔。');
    if(!text(packet.reviewer).trim()||!text(packet.comment).trim()||!['ready','revise'].includes(packet.verdict)||!text(packet.artifact).trim()||!time(packet.submittedAt))throw new Error('回饋必須包含評審姓名、具體意見、結論與對應的作品版本。');
    if(packet.version===2){validateEvaluation(packet,c);if(reviewChallenges(m,c).some(item=>item.application)&&!packet.application)throw new Error('這項作品還需要補上採用或交接後的觀察與下一步。');}
    const row=checkpoint(state.projects[m.id]?.checkpoints[c.id],c);
    const feedback=feedbackRecord({...packet,reviewer:packet.reviewer.trim(),comment:packet.comment.trim(),at:time(packet.at)||now});
    row.feedback=unique([...row.feedback,feedback]);row.updatedAt=now;
    state.projects[m.id] ||= {checkpoints:{},exercises:{}};
    state.projects[m.id].checkpoints[c.id]=row;
    return {current:feedback.artifact===row.artifact&&feedback.submittedAt===row.completedAt,project:m.id,checkpoint:c.id};
  }
  function nextAction(state, modules, now) {
    const rows=modules.flatMap(m=>m.checkpoints.map(c=>({module:m,checkpoint:c,row:state.projects[m.id]?.checkpoints[c.id]})));
    return rows.filter(x=>x.row&&latestFeedback(x.row)?.verdict==='revise').map(x=>({...x,kind:'revise'}))[0]
      || rows.filter(x=>x.row?.completedAt&&x.row.dueAt<=now).sort((a,b)=>a.row.dueAt-b.row.dueAt).map(x=>({...x,kind:'review'}))[0]
      || modules.flatMap(m=>m.exercises.map(e=>({module:m,exercise:e,row:state.projects[m.id]?.exercises[e.id]}))).filter(x=>x.row?.reviewedAt&&x.row.dueAt<=now).sort((a,b)=>a.row.dueAt-b.row.dueAt).map(x=>({...x,kind:'practice'}))[0]
      || rows.filter(x=>x.module.id===state.selected&&!x.row?.completedAt).map(x=>({...x,kind:'build'}))[0]
      || rows.filter(x=>!x.row?.completedAt).map(x=>({...x,kind:'build'}))[0]
      || rows.sort((a,b)=>(a.row?.dueAt||Infinity)-(b.row?.dueAt||Infinity)).map(x=>({...x,kind:'scheduled'}))[0];
  }
  function timerSeconds(session, now) {return Math.max(0,Math.floor((session.elapsed+(session.runningSince?Math.max(0,now-session.runningSince):0))/1000));}
  function reviewChallenges(module, definition) {
    const options=definition.reviewChallenges||module.reviewChallenges||[];
    return options.filter(item=>item&&text(item.prompt).trim()).map(item=>({prompt:item.prompt,questions:(item.questions||[]).filter(q=>typeof q==='string'),application:text(item.application)}));
  }
  function esc(value){return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
  function reviewPage(course,m,c,row) {
    const packet={format:'engineering-feedback',version:2,course,project:m.id,checkpoint:c.id,artifact:row.artifact,submittedAt:row.completedAt};
    const challenges=reviewChallenges(m,c),application=challenges.find(item=>item.application)?.application||'';
    const serial=value=>JSON.stringify(value).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
    const evaluation=c.criteria.map((criterion,i)=>`<fieldset class="criterion"><legend>${esc(criterion)}</legend><label>完成程度<select id="level-${i}" required><option value="">請選擇</option>${reviewLevels.map((label,level)=>`<option value="${level}">${level} · ${label}</option>`).join('')}</select></label><label>你實際看到的證據<textarea id="evidence-${i}" required rows="3" placeholder="指出操作、輸出或決策裡的具體位置；如果還需要修改，請寫清楚怎樣才算達標。"></textarea></label></fieldset>`).join('');
    const script=`const base=${serial(packet)},criteria=${serial(c.criteria)},challenges=${serial(challenges)},needsApplication=${Boolean(application)};
const text=value=>typeof value==='string'?value:'';
${validateEvaluation.toString()}
const get=id=>document.getElementById(id),form=get('review'),status=get('status');
get('challenge-choice').onchange=()=>{const challenge=challenges[Number(get('challenge-choice').value)];get('defense-prompt').value=challenge?.prompt||'';const list=get('questions');list.replaceChildren();for(const question of challenge?.questions||[]){const item=document.createElement('li');item.textContent=question;list.append(item);}};
get('challenge-choice').dispatchEvent(new Event('change'));
form.onsubmit=event=>{event.preventDefault();const evaluation=criteria.map((criterion,i)=>({criterion,level:Number(get('level-'+i).value),evidence:get('evidence-'+i).value.trim()}));const result={...base,reviewer:get('name').value.trim(),comment:get('comment').value.trim(),verdict:get('verdict').value,evaluation,defense:{prompt:get('defense-prompt').value.trim(),response:get('defense-response').value.trim(),observation:get('defense-observation').value.trim()},at:Date.now()};
if(needsApplication)result.application={setting:get('application-setting').value,observation:get('application-observation').value.trim(),nextStep:get('application-next').value.trim()};
try{if(!result.reviewer||!result.comment)throw new Error('請填入評審姓名與下一步回饋。');if(criteria.some((_,i)=>get('level-'+i).value===''))throw new Error('請先完成每一項評量。');validateEvaluation(result,{criteria});const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(result,null,2)],{type:'application/json'}));a.download=base.project+'-'+base.checkpoint+'-feedback.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);status.textContent='已下載回饋 JSON，請交還給作品作者匯入。';}catch(error){status.textContent=error.message;status.focus();}};`;
    return `<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(m.title)} · 作品評審</title><style>body{max-width:820px;margin:32px auto;padding:0 20px;font:17px/1.7 system-ui;color:#20342e;background:#fbfaf7}*{box-sizing:border-box}h1,h2,legend{line-height:1.4;overflow-wrap:anywhere}h1{font-size:1.8rem}h2{font-size:1.3rem;margin-top:34px}pre{white-space:pre-wrap;overflow-wrap:anywhere;padding:20px;background:#eef3ed}label{display:flex;flex-direction:column;gap:8px;margin:18px 0}input,textarea,select,button{width:100%;font:inherit;padding:12px;min-width:0;min-height:44px;border:1px solid #95aaa2;border-radius:5px;background:#fff;color:inherit}textarea{resize:vertical}button{background:#17655c;color:white;border:0;cursor:pointer}fieldset{min-width:0;border:1px solid #bdccc6;border-radius:8px;padding:14px 18px;margin:22px 0}legend{font-weight:650;padding:0 8px}input:focus-visible,textarea:focus-visible,select:focus-visible,button:focus-visible{outline:3px solid #17655c;outline-offset:2px}#status{color:#17655c;white-space:pre-wrap}small{color:#536b61}ul{padding-left:22px}@media(max-width:420px){body{padding:0 14px;margin:20px auto;font-size:16px}fieldset{padding:10px 12px}h1{font-size:1.5rem}}@media print{button{display:none}}</style></head><body><main><h1>${esc(m.title)}</h1><h2>${esc(c.title)}</h2><p>${esc(c.deliverable)}</p><pre>${esc(row.artifact)}</pre><form id="review"><label>評審姓名<input id="name" required autocomplete="name"></label><h2>逐項看作品</h2><p>2 分：獨立完成並解釋。3 分：遇到條件改變時，能修正方案並驗證結果。</p>${evaluation}<h2>換一個條件，再問一次</h2><label>答辯情境<select id="challenge-choice">${challenges.map((item,i)=>`<option value="${i}">情境 ${i+1}：${esc(item.prompt)}</option>`).join('')}<option value="-1">由評審出題</option></select></label><label>臨時改變的條件<textarea id="defense-prompt" required rows="3" placeholder="出一個作品原本沒處理到的限制，例如不同負載、反對意見或資源砍半。"></textarea></label><ul id="questions"></ul><label>學員如何回答或操作<textarea id="defense-response" required rows="4" placeholder="記下關鍵推理、修改方向與實際執行結果。"></textarea></label><label>評審的觀察<textarea id="defense-observation" required rows="3" placeholder="對方調整了哪個假設？能不能舉出反例並驗證？下次還需要補什麼？"></textarea></label>${application?`<h2>採用與交接的結果</h2><p>${esc(application)}</p><label>練習情境<select id="application-setting"><option value="simulation">角色扮演</option><option value="project">共同專案</option><option value="workplace">工作現場</option></select></label><label>他人接手後發生了什麼<textarea id="application-observation" required rows="4" placeholder="寫出誰做了哪個決定、遇到什麼阻力，以及最後的實際結果。"></textarea></label><label>下一次要驗證什麼<textarea id="application-next" required rows="3" placeholder="寫出負責人、觀察期限，以及繼續推行或調整方案的條件。"></textarea></label>`:''}<h2>交回下一步</h2><label>具體回饋<textarea id="comment" required rows="4" placeholder="先肯定最值得保留的做法，再指出最需要修訂的地方與下次的驗收方式。"></textarea></label><label>結論<select id="verdict"><option value="revise">修改後再評審</option><option value="ready">可以進入下一階段</option></select></label><button type="submit">下載回饋 JSON</button><p id="status" role="status" tabindex="-1"></p></form></main><script>${script}<'+'/script></body></html>`.replace("<'+'/script>",'<'+'/script>');
  }
  function feedbackMarkdown(feedback) {
    const lines=[];
    for(const item of feedback.evaluation||[])lines.push('- '+item.criterion+'：'+reviewLevels[item.level], '  '+item.evidence);
    if(feedback.defense)lines.push('','答辯條件：'+feedback.defense.prompt,'','回答與操作：'+feedback.defense.response,'','評審觀察：'+feedback.defense.observation);
    if(feedback.application)lines.push('','採用情境：'+({simulation:'角色扮演',project:'共同專案',workplace:'工作現場'}[feedback.application.setting]||feedback.application.setting),'',feedback.application.observation,'','下一步：'+feedback.application.nextStep);
    return lines;
  }
  function mountApp(win, data) {
    const modules=data.modules, course=data.course, storageKey=course+'-engineering-path-v1', doc=win.document;
    const editorId=win.crypto.randomUUID();
    let state=restore(null,course,modules), host=null, interval=null;
    const $=id=>doc.getElementById(id);
    const el=(tag,value,cls)=>{const n=doc.createElement(tag);if(value!=null)n.textContent=value;if(cls)n.className=cls;return n;};
    const btn=(label,run,cls='button secondary')=>{const n=el('button',label,cls);n.type='button';n.onclick=run;return n;};
    const link=(label,href)=>{const n=el('a',label);n.href=href;return n;};
    const status=(message)=>{if($('eng-status'))$('eng-status').textContent=message;};
    let storageError='',lastStored=null;
    try{lastStored=win.localStorage.getItem(storageKey);state=restore(JSON.parse(lastStored||'null'),course,modules);}catch(_){storageError='這次先在頁面上暫存你的作品，完成後再到「我的進展」匯出保存。';}
    function save(preserveNavigation=false){
      try{
        const raw=win.localStorage.getItem(storageKey);let disk=null;
        try{disk=JSON.parse(raw||'null');}catch(_){}
        if(raw!==lastStored)mergeInto(state,disk,course,modules);
        const stored=restore(state,course,modules);
        if(preserveNavigation&&disk?.course===course){const view=restore(disk,course,modules);stored.selected=view.selected;stored.tab=view.tab;}
        const encoded=JSON.stringify(stored);
        if(raw!==encoded)win.localStorage.setItem(storageKey,encoded);
        lastStored=encoded;storageError='';win.dispatchEvent(new CustomEvent('course:saved'));return true;
      }catch(_){storageError='瀏覽器無法寫入儲存空間，請到「我的進展」匯出，以免這次的作品遺失。';status(storageError);return false;}
    }
    function project(m){return state.projects[m.id] ||= {checkpoints:{},exercises:{}};}
    function getCheckpoint(m,c){const p=project(m);return p.checkpoints[c.id] ||= checkpoint(null,c);}
    function getExercise(m,e){const p=project(m);return p.exercises[e.id] ||= exercise();}
    function saveCheckpoint(m,c,patch,visibleArtifact){const p=project(m);p.checkpoints[c.id]=updateCheckpoint(getCheckpoint(m,c),{...patch,writer:editorId},Date.now(),visibleArtifact);save();}
    function download(name,contents,type){const a=link('',URL.createObjectURL(new Blob([contents],{type})));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);}
    function open(id,tab,step,exerciseId){
      if(modules.some(m=>m.id===id))state.selected=id;
      if(['learn','build','practice'].includes(tab))state.tab=tab;
      const url=new URL(win.location.href);url.searchParams.set('project',state.selected);url.searchParams.set('projectTab',state.tab);
      if(step)url.searchParams.set('projectStep',step);else url.searchParams.delete('projectStep');
      if(exerciseId){url.searchParams.set('projectExercise',exerciseId);url.searchParams.delete('projectRole');url.searchParams.delete('projectLevel');}
      url.hash='engineering-path';const previous=win.location.href;
      if(url.href!==previous)win.history.pushState(null,'',url);save();
      win.dispatchEvent(new win.HashChangeEvent('hashchange',{oldURL:previous,newURL:url.href}));
      if(!(state.tab==='build'&&step)){
        $('engineering-path')?.scrollIntoView({block:'start'});
        $('engineering-path')?.focus({preventScroll:true});
      }
    }
    function syncURL(){const params=new URL(win.location.href).searchParams;if(modules.some(m=>m.id===params.get('project')))state.selected=params.get('project');if(['learn','build','practice'].includes(params.get('projectTab')))state.tab=params.get('projectTab');}
    function focusCheckpoint(target){
      if(target?.id!=='engineering-path'||state.tab!=='build'||!host)return false;
      const step=new URL(win.location.href).searchParams.get('projectStep');
      if(!step)return false;
      const section=[...host.querySelectorAll('[data-eng-checkpoint]')].find(node=>node.dataset.engCheckpoint===step);
      if(!section)return false;
      const margin=parseFloat(win.getComputedStyle(section).scrollMarginTop)||0;
      win.scrollTo({top:section.getBoundingClientRect().top+win.scrollY-margin,behavior:'auto'});
      section.querySelector('summary')?.focus({preventScroll:true});return true;
    }
    function mount(target){host=target;syncURL();render();}
    function render(){
      if(!host)return;if(interval){clearInterval(interval);interval=null;}host.replaceChildren();
      const m=modules.find(x=>x.id===state.selected)||modules[0];if(!m)return;
      const head=el('div',null,'eng-heading');head.append(el('h2','工程實戰'));
      const output=el('p',storageError,'eng-status');output.id='eng-status';output.setAttribute('role','status');output.setAttribute('aria-live','polite');
      const picker=el('nav',null,'eng-projects');picker.setAttribute('aria-label','工程專題');
      for(const item of modules){const b=btn(item.title,()=>open(item.id,'learn'),'eng-project');b.dataset.engProject=item.id;b.setAttribute('aria-pressed',String(item.id===m.id));const complete=item.checkpoints.filter(c=>project(item).checkpoints[c.id]?.completedAt).length;b.append(el('span',item.id==='capstone-principal-leadership'?item.checkpoints.filter(c=>soloRounds(project(item).checkpoints[c.id]).length).length+' / '+item.checkpoints.length+' 題完成獨練':complete+' / '+item.checkpoints.length+' 項自檢完成'));picker.append(b);}
      const intro=el('div',null,'eng-intro');intro.append(el('span',m.level,'eng-level'),el('h3',m.title),el('p',m.subtitle));
      const actions=el('div',null,'training-actions');const archive=$('eng-download-'+m.id);
      if(archive){const a=link('下載專案 ZIP',archive.href);a.download=archive.download;a.className='button primary';a.dataset.engDownload=m.id;actions.append(a);}
      actions.append(link('閱讀與列印','#eng-reading-'+m.id));intro.append(actions);
      const nav=el('div',null,'eng-tabs');nav.setAttribute('role','group');nav.setAttribute('aria-label','專題步驟');
      for(const [tab,label]of [['learn','教學'],['build','作品與評審'],['practice',m.interview?'模擬面試':'推理練習']]){const b=btn(label,()=>open(m.id,tab));b.dataset.engTab=tab;b.setAttribute('aria-pressed',String(state.tab===tab));nav.append(b);}
      host.append(head,picker,intro,nav,output);
      const selected=picker.querySelector('[aria-pressed="true"]');if(selected)picker.scrollLeft=selected.offsetLeft-picker.offsetLeft;
      if(state.tab==='build')renderBuild(m);else if(state.tab==='practice')renderPractice(m);else renderLearn(m);
      const other=course==='dsa'?'../system-design-notes/index.html#engineering-path':'../data-structures-algorithms-notes/index.html#engineering-path';
      const footer=el('p',null,'eng-cross');footer.append(link(course==='dsa'?'接著挑戰 Raft、服務維運與模型訓練':'補齊並行處理、效能調校與程式碼維護',other));host.append(footer);
    }
    function renderLearn(m){
      const prereq=el('details',null,'eng-prerequisites');prereq.append(el('summary','先備知識與學習成果'));
      const list=el('ul');for(const s of m.prerequisites)list.append(el('li',s));prereq.append(list);
      const outcomes=el('ul');for(const s of m.outcomes)outcomes.append(el('li',s));prereq.append(outcomes);host.append(prereq);
      const source=$('eng-lesson-'+m.id);if(source){const lesson=source.cloneNode(true);lesson.removeAttribute('id');lesson.classList.add('eng-lesson');const references=new Map([...lesson.querySelectorAll('[id]')].map(node=>[node.id,'eng-live-'+node.id]));
      for(const node of lesson.querySelectorAll('[id]'))node.id=references.get(node.id);
      for(const node of lesson.querySelectorAll('*'))for(const attr of [...node.attributes]){
        if(attr.name==='id')continue;
        let value=attr.value;
        if(['aria-labelledby','aria-describedby','for'].includes(attr.name))value=value.split(/\s+/).map(id=>references.get(id)||id).join(' ');
        if(['href','xlink:href'].includes(attr.name)&&value.startsWith('#')&&references.has(value.slice(1)))value='#'+references.get(value.slice(1));
        value=value.replace(/url\(#([^)]+)\)/g,(_,id)=>'url(#'+(references.get(id)||id)+')');
        if(value!==attr.value)node.setAttribute(attr.name,value);
      }host.append(lesson);}
      const actions=el('div',null,'training-actions');actions.append(btn('開始第一項實作',()=>open(m.id,'build'), 'button primary'),btn(m.interview?'開始模擬面試':'用新情境練一次',()=>open(m.id,'practice')));host.append(actions);
    }
    const soloRounds=row=>(row?.practice?.attempts||[]).filter(a=>a.solo?.version===1&&a.solo.stage==='complete');
    const checkpointLabel=row=>latestFeedback(row)?.verdict==='revise'?'待修訂':latestFeedback(row)?.verdict==='ready'?'評審通過':row.completedAt?'自檢完成':soloRounds(row).length?'獨練完成':(row.artifact.trim()||row.checks.some(Boolean))?'進行中':'尚未開始';
    function renderBuild(m){
      const progress=el('p',m.id==='capstone-principal-leadership'?m.checkpoints.filter(c=>soloRounds(getCheckpoint(m,c)).length).length+' / '+m.checkpoints.length+' 題完成獨練':m.checkpoints.filter(c=>getCheckpoint(m,c).completedAt).length+' / '+m.checkpoints.length+' 項自檢完成','eng-progress');host.append(progress);
      const next=nextAction(state,[m],Date.now()), wanted=new URL(win.location.href).searchParams.get('projectStep')||next?.checkpoint?.id||m.checkpoints[0]?.id;
      for(const [i,c] of m.checkpoints.entries()){
        let row=getCheckpoint(m,c);const section=el('details',null,'eng-checkpoint');section.open=c.id===wanted;section.dataset.engCheckpoint=c.id;
        const summary=el('summary');summary.append(el('strong',String(i+1).padStart(2,'0')+'　'+c.title),el('span',checkpointLabel(row)));section.append(summary);
        const body=el('div',null,'eng-checkpoint-body');body.append(el('p',c.deliverable));let refreshFeedback=()=>{};
        const studioHost=el('div');body.append(studioHost);
        const label=el('label','作品與執行結果');const input=el('textarea');input.rows=8;input.value=row.artifact;input.placeholder='貼上程式或作品連結、實際執行輸出，以及你做這個決定的理由。';input.dataset.engArtifact=c.id;label.append(input);body.append(label);
        const saved=el('p','草稿會隨著輸入自動儲存。','eng-save');saved.setAttribute('role','status');
        let visibleArtifact=row.artifact;input.oninput=()=>{saveCheckpoint(m,c,{artifact:input.value},visibleArtifact);visibleArtifact=input.value;summary.lastChild.textContent=checkpointLabel(getCheckpoint(m,c));refreshFeedback();saved.textContent=storageError||'草稿已儲存';};
        win.LeadershipStudio?.mount(studioHost,{project:m.id,checkpoint:c.id,definition:c,artifact:row.artifact,
          getPractice:()=>copy(getCheckpoint(m,c).practice),
          savePractice:value=>{saveCheckpoint(m,c,{practice:copy(value),practiceAt:Math.max(Date.now(),getCheckpoint(m,c).practiceAt+1)});summary.lastChild.textContent=checkpointLabel(getCheckpoint(m,c));},
          applyArtifact:value=>{input.value=value;input.oninput();input.focus();}});
        const checks=el('fieldset',null,'eng-checks');checks.append(el('legend','驗收條件'));
        c.criteria.forEach((criterion,index)=>{const l=el('label'),check=el('input');check.type='checkbox';check.checked=row.checks[index];check.dataset.engCheck=String(index);check.onchange=()=>{const current=getCheckpoint(m,c),values=current.checks.slice();values[index]=check.checked;saveCheckpoint(m,c,{checks:values});summary.lastChild.textContent=checkpointLabel(getCheckpoint(m,c));refreshFeedback();saved.textContent=storageError||'草稿已儲存';};l.append(check,el('span',criterion));checks.append(l);});body.append(checks,saved);
        const actions=el('div',null,'training-actions');actions.append(btn('完成自查',()=>{try{project(m).checkpoints[c.id]=complete(getCheckpoint(m,c),Date.now());save();render();status('已完成自檢，七天後再來回顧這份作品。');}catch(e){saved.textContent=e.message;}} ,'button primary'));
        actions.append(btn('下載評審頁',()=>{const current=getCheckpoint(m,c);if(!current.completedAt){saved.textContent='完成自查後，就可以把這個版本交給評審。';return;}download(m.id+'-'+c.id+'-review.html',reviewPage(course,m,c,current),'text/html;charset=utf-8');saved.textContent='已下載評審頁，評審可以離線填寫並下載回饋檔。';}));body.append(actions);
        const importLabel=el('label','匯入評審回饋','eng-import');const file=el('input');file.type='file';file.accept='.json,application/json';file.dataset.engFeedback=c.id;importLabel.append(file);body.append(importLabel);
        file.onchange=async()=>{try{const selected=file.files[0];if(!selected)return;const packet=JSON.parse(await selected.text());if(packet.project!==m.id||packet.checkpoint!==c.id)throw new Error('這份回饋屬於另一項作品，請切換到對應項目再匯入。');const result=receiveFeedback(state,packet,course,modules,Date.now());save();open(m.id,'build',c.id);host.querySelector('[data-eng-checkpoint="'+c.id+'"] .eng-feedback')?.scrollIntoView({block:'nearest'});status(result.current?'回饋已寫入目前這個版本。':'回饋已保留在歷史紀錄中，對應的是較早的作品版本。');}catch(e){saved.textContent=e.message;}};
        const feedback=el('div',null,'eng-feedback'),latest=latestFeedback(row),headings=[];
        for(const f of row.feedback.slice().sort((a,b)=>b.at-a.at)){
          const entry=el('section'),current=f.artifact===row.artifact&&f.submittedAt===row.completedAt;
          const heading=el('h4');headings.push({heading,review:f});entry.append(heading,el('p',f.comment));
          if(f.evaluation?.length){const list=el('ul',null,'eng-evaluation');for(const item of f.evaluation){const li=el('li');li.append(el('strong',item.criterion),el('span',reviewLevels[item.level],'eng-review-level'),el('p',item.evidence));list.append(li);}entry.append(list);}
          if(f.defense){const defense=el('details',null,'eng-defense');defense.open=current&&f===latest&&f.verdict==='revise';defense.append(el('summary','條件改變與答辯'),el('h5','評審出題'),el('p',f.defense.prompt),el('h5','回答與操作'),el('p',f.defense.response),el('h5','評審觀察'),el('p',f.defense.observation));entry.append(defense);}
          if(f.application){const application=el('div',null,'eng-application');application.append(el('h5','採用與交接 · '+({simulation:'角色扮演',project:'共同專案',workplace:'工作現場'}[f.application.setting]||f.application.setting)),el('p',f.application.observation),el('p','下一步：'+f.application.nextStep));entry.append(application);}
          if(current&&f===latest&&f.verdict==='revise')entry.append(btn('修改這份作品',()=>{input.focus();input.setSelectionRange(input.value.length,input.value.length);input.scrollIntoView({block:'center'});}));
          feedback.append(entry);
        }
        refreshFeedback=()=>{const current=getCheckpoint(m,c),latest=latestFeedback(current);for(const {heading,review:f}of headings){const same=f.artifact===current.artifact&&f.submittedAt===current.completedAt,isLatest=same&&f.at===latest?.at&&f.reviewer===latest?.reviewer&&f.comment===latest?.comment;heading.textContent=f.reviewer+' · '+(f.verdict==='ready'?'可以進入下一階段':'建議修改')+(same?(isLatest?'':' · 已有後續評審'):' · 較早版本');}};refreshFeedback();
        if(row.feedback.length)body.append(feedback);
        if(row.completedAt){const review=el('div',null,'eng-revisit');review.append(el('h4',row.dueAt<=Date.now()?'這份作品到期要回顧了':'隔週回顧 · '+new Date(row.dueAt).toLocaleDateString('zh-TW')));const l=el('label','如果現在換一個限制條件，你會怎麼修改？'),area=el('textarea');area.rows=4;area.value=row.reflection;area.oninput=()=>{const r=getCheckpoint(m,c);r.reflection=area.value;r.reflectionAt=Date.now();r.updatedAt=r.reflectionAt;save();};l.append(area);review.append(l,btn('完成這次回顧',()=>{const r=getCheckpoint(m,c),now=Date.now();if(now<r.dueAt){saved.textContent='回顧排在 '+new Date(r.dueAt).toLocaleDateString('zh-TW')+'，現在可以先記下初步想法。';return;}if(!r.reflection.trim()){saved.textContent='請寫下條件改變後的推理，再完成這次回顧。';return;}r.revisits.push({at:now,text:r.reflection});r.reflection='';r.reflectionAt=now;r.dueAt=now+14*DAY;r.scheduleAt=now;r.updatedAt=now;save();render();status('回顧已完成，下一次排在兩週後。');}));body.append(review);}
        if(row.alternatives.length){const alt=el('details');alt.append(el('summary','其他裝置的草稿'));for(const draft of row.alternatives){const pre=el('pre',draft.artifact);alt.append(pre,btn('使用這份草稿',()=>{const old=getCheckpoint(m,c);const others=old.alternatives.filter(x=>x.artifact!==draft.artifact);if(old.artifact)others.push({artifact:old.artifact,updatedAt:old.updatedAt});saveCheckpoint(m,c,{artifact:draft.artifact,alternatives:unique(others)});render();}));}body.append(alt);}
        section.append(body);host.append(section);
      }
    }
    function renderPractice(m){
      let visibleExercises=m.exercises;
      if(m.interview){
        const params=new URL(win.location.href).searchParams;
        const roleLabels={all:'所有職務',swe:'軟體工程','ml-infra':'ML Infra',research:'研究工程'};
        const levelLabels={all:'全部',senior:'Senior',staff:'Staff',principal:'Principal'};
        const role=Object.hasOwn(roleLabels,params.get('projectRole'))?params.get('projectRole'):'all';
        const level=Object.hasOwn(levelLabels,params.get('projectLevel'))?params.get('projectLevel'):'all';
        const matching=(r,l)=>m.exercises.filter(e=>(r==='all'||!e.role||e.role==='general'||e.role===r)&&(l==='all'||!e.level||e.level==='all'||e.level===l));
        const choices=matching(role,level);
        const selected=choices.find(e=>e.id===params.get('projectExercise'))||choices.find(e=>project(m).exercises[e.id]?.runningSince)||choices[0];
        const writeURL=(r,l,id)=>{
          const url=new URL(win.location.href);
          for(const [key,value]of [['projectRole',r],['projectLevel',l],['projectExercise',id]]){
            if(value&&value!=='all')url.searchParams.set(key,value);else url.searchParams.delete(key);
          }
          if(url.href!==win.location.href)win.history.replaceState(null,'',url);
        };
        writeURL(role,level,selected?.id);
        const choose=(r,l,id,focus)=>{
          const pool=matching(r,l),next=pool.find(e=>e.id===id)||pool[0];
          if(selected&&selected.id!==next?.id){
            const current=getExercise(m,selected),now=Date.now();
            if(current.runningSince){
              project(m).exercises[selected.id]=updateExercise(current,{elapsed:current.elapsed+Math.max(0,now-current.runningSince),runningSince:0},now);
              save();
            }
          }
          writeURL(r,l,next?.id);render();
          host.querySelector('[data-eng-interview="'+focus+'"]')?.focus({preventScroll:true});
        };
        const picker=el('div',null,'eng-interview-picker');
        const selectField=(labelText,key,options,value,change)=>{
          const label=el('label',labelText),select=el('select');select.dataset.engInterview=key;
          for(const [id,title]of options){const option=el('option',title);option.value=id;select.append(option);}
          select.value=value;select.onchange=()=>change(select.value);label.append(select);picker.append(label);return select;
        };
        selectField('職務','role',Object.entries(roleLabels),role,value=>choose(value,level,selected?.id,'role'));
        selectField('難度','level',Object.entries(levelLabels),level,value=>choose(role,value,selected?.id,'level'));
        const question=selectField('題目','question',choices.map(e=>[e.id,e.title]),selected?.id||'',value=>choose(role,level,value,'question'));
        question.disabled=!choices.length;host.append(picker);
        host.append(el('p',choices.length+' / '+m.exercises.length+' 題'+(selected?' · '+selected.minutes+' 分鐘':''),'eng-interview-count'));
        if(!selected){
          host.append(el('p','這個組合目前沒有題目。'),btn('顯示所有題目',()=>choose('all','all',null,'question')));
          return;
        }
        visibleExercises=[selected];
      }
      for(const e of visibleExercises){
        let row=getExercise(m,e),timerToggle=null,tick=()=>{};
        const persist=(patch,visible)=>{const changes=patch.answer!==undefined||patch.reflection!==undefined?{...patch,writer:editorId}:patch;row=updateExercise(row,changes,Date.now(),visible);project(m).exercises[e.id]=row;save();};
        const section=el('section',null,'eng-exercise');section.dataset.engExercise=e.id;
        section.append(el('h4',e.title),el('p',e.prompt));
        const label=el('label',m.interview?'你的解法與口述稿':'先寫下你的推理'),area=el('textarea');
        area.rows=6;area.value=row.answer;area.dataset.engAnswer=e.id;
        let visibleAnswer=row.answer;area.oninput=()=>{persist({answer:area.value},{answer:visibleAnswer});visibleAnswer=area.value;};label.append(area);section.append(label);
        if(m.interview){
          const timer=el('div',null,'eng-timer'),clock=el('output'),budget=(e.minutes||20)*60;
          clock.dataset.engClock=e.id;clock.setAttribute('aria-label','面試練習時間');
          tick=()=>{const used=timerSeconds(row,Date.now()),remaining=Math.max(0,budget-used);clock.textContent=(used>=budget?'時間到 · 已練習 ':'剩餘 ')+Math.floor((used>=budget?used:remaining)/60)+':'+String((used>=budget?used:remaining)%60).padStart(2,'0');};
          timerToggle=btn(row.runningSince?'暫停':row.elapsed?'繼續計時':'開始計時',()=>{
            const now=Date.now();persist(row.runningSince?{elapsed:row.elapsed+Math.max(0,now-row.runningSince),runningSince:0}:{runningSince:now});
            timerToggle.textContent=row.runningSince?'暫停':'繼續計時';tick();
          });
          timer.append(clock,timerToggle,btn('重新計時',()=>{persist({elapsed:0,runningSince:0});timerToggle.textContent='開始計時';tick();}));
          section.append(timer);tick();
        }
        const actions=el('div',null,'training-actions'),hint=el('p',e.hint,'eng-hint');hint.hidden=!row.hinted;
        actions.append(btn('提示',()=>{persist({hinted:true});hint.hidden=false;}));
        const answer=el('div',null,'eng-answer');answer.hidden=!row.revealed;answer.append(el('h5','對照推導'),el('p',e.answer));
        for(const [index,explanation]of (e.followupAnswers||[]).entries()){
          const detail=el('details',null,'eng-followup-answer');
          detail.append(el('summary','追問 '+(index+1)+'：'+(e.followups[index]||'')),el('p',explanation));answer.append(detail);
        }
        actions.append(btn('對照推導',()=>{if(!row.answer.trim()){status('先寫下你的解法，再展開對照推導。');area.focus();return;}persist({revealed:true});answer.hidden=false;}));
        if(e.followups?.length){
          const questions=el('ol',null,'eng-followups');const show=()=>{questions.replaceChildren(...e.followups.slice(0,row.followups).map(q=>el('li',q)));};show();
          actions.append(btn('面試官追問',()=>{if(!row.answer.trim()){status('先說明目前的解法，再開啟面試官追問。');area.focus();return;}persist({followups:Math.min(e.followups.length,row.followups+1)});show();}));section.append(questions);
        }
        section.append(actions,hint,answer);
        const reflection=el('label',m.interview?'追問後的修正與下一次要練的地方':'和推導相比，你會改哪一步？'),notes=el('textarea');
        notes.rows=3;notes.value=row.reflection;let visibleReflection=row.reflection;notes.oninput=()=>{persist({reflection:notes.value},{reflection:visibleReflection});visibleReflection=notes.value;};reflection.append(notes);section.append(reflection);
        const message=el('p','', 'eng-save');message.setAttribute('role','status');
        const roundActions=el('div',null,'training-actions');
        roundActions.append(btn('完成這次練習',()=>{
          try{
            if(row.reviewedAt){message.textContent='這輪已經完成了。如果想重新練習回想，請按「開始新一輪」。';return;}
            row=finishRound(row,Date.now());project(m).exercises[e.id]=row;save();
            if(timerToggle)timerToggle.textContent='繼續計時';tick();
            message.textContent=(row.revealed||row.hinted||row.viewedHistory?'參考提示與推導後的反思已儲存':'解法與反思已儲存')+'，七天後再回來練一次。';
          }catch(error){message.textContent=error.message;}
        }),btn('開始新一輪',()=>{
          project(m).exercises[e.id]=startRound(row,Date.now());save();render();
          status('已開始新一輪，之前的解法與練習紀錄都保留在歷史區。');
          host.querySelector('[data-eng-answer="'+e.id+'"]')?.focus();
        }));section.append(roundActions,message);
        if(row.reviewedAt)message.textContent='上次完成 '+new Date(row.reviewedAt).toLocaleDateString('zh-TW')+' · '+(row.dueAt<=Date.now()?'今天可以開始新一輪':'下次 '+new Date(row.dueAt).toLocaleDateString('zh-TW'));
        if(row.alternatives.length){
          const alternatives=el('details');alternatives.append(el('summary','其他裝置的解法'));
          for(const draft of row.alternatives){alternatives.append(el('pre',draft.answer),btn('使用這份解法',()=>{
            const previous={answer:row.answer,reflection:row.reflection,updatedAt:row.updatedAt};
            persist({answer:draft.answer,reflection:draft.reflection,alternatives:unique([...row.alternatives.filter(v=>v.answer!==draft.answer||v.reflection!==draft.reflection),...(previous.answer?[previous]:[])])});render();
          }));}section.append(alternatives);
        }
        const history=row.history.filter(hasRoundWork);
        if(history.length){
          const past=el('details',null,'eng-round-history');past.append(el('summary','先前的練習（'+history.length+'）'));
          for(const round of history.slice().reverse()){
            const item=el('section');item.append(el('h5',round.reviewedAt?'完成於 '+new Date(round.reviewedAt).toLocaleDateString('zh-TW'):'先前草稿'),el('pre',round.answer),el('p',round.reflection),el('p',round.hinted||round.revealed||round.viewedHistory?'本輪曾參考提示、推導或先前解法':'本輪未開啟提示、推導與先前解法'));
            past.append(item);
          }
          past.addEventListener('toggle',()=>{if(past.isConnected&&past.open&&!row.viewedHistory)persist({viewedHistory:true});});section.append(past);
        }
        host.append(section);
      }
      if(m.interview)interval=setInterval(()=>{for(const e of visibleExercises){const clock=host?.querySelector('[data-eng-clock="'+e.id+'"]');if(!clock)continue;const s=getExercise(m,e),used=timerSeconds(s,Date.now()),budget=(e.minutes||20)*60,n=used>=budget?used:budget-used;clock.textContent=(used>=budget?'時間到 · 已練習 ':'剩餘 ')+Math.floor(n/60)+':'+String(n%60).padStart(2,'0');}},1000);
    }
    function exportMarkdown(){const lines=['## 工程實戰作品',''];for(const m of modules){lines.push('### '+m.title,'');for(const c of m.checkpoints){const r=getCheckpoint(m,c);if(!r.artifact&&!r.feedback.length&&!r.practice)continue;lines.push('#### '+c.title,'',r.completedAt?'自檢完成：'+new Date(r.completedAt).toLocaleDateString('zh-TW'):'草稿','',r.artifact,'','驗收：',...c.criteria.map((s,i)=>'- ['+(r.checks[i]?'x':' ')+'] '+s),'');for(const f of r.feedback)lines.push('評審：'+f.reviewer+'；'+(f.verdict==='ready'?'進入下一階段':'建議修改')+(matchingFeedback(r).includes(f)?'':'（較早版本）'),'',f.comment,'',...feedbackMarkdown(f),'');const practice=win.LeadershipStudio?.exportPractice(m.id,c.id,r.practice);if(practice)lines.push(practice,'');for(const review of r.revisits)lines.push('隔週回顧：'+new Date(review.at).toLocaleDateString('zh-TW'),'',review.text,'');for(const alternative of r.alternatives)lines.push('另一份草稿：','',alternative.artifact,'');}for(const e of m.exercises){const r=getExercise(m,e);for(const [i,round]of [...r.history,r].entries()){if(!hasRoundWork(round))continue;lines.push('#### '+e.title+' · 第 '+(i+1)+' 輪','',e.prompt,'',round.reviewedAt?'完成：'+new Date(round.reviewedAt).toLocaleDateString('zh-TW'):'草稿','',round.answer,'',round.hinted||round.revealed||round.viewedHistory?'本輪曾參考提示、推導或先前解法':'本輪未開啟提示、推導與先前解法','',round.reflection,'');for(const alternative of round.alternatives)lines.push('另一份解法：','',alternative.answer,'',alternative.reflection,'');}}}return lines.join('\n');}
    function activities(){const events=[];for(const m of modules){for(const c of m.checkpoints){const r=project(m).checkpoints[c.id];for(const attempt of soloRounds(r))events.push({id:'leadership-solo-'+c.id+'-'+attempt.round,when:attempt.at});if(r?.completedAt)events.push({id:'project-'+m.id+'-'+c.id,when:r.completedAt});for(const v of r?.revisits||[])events.push({id:'project-review-'+m.id+'-'+c.id,when:v.at});}}events.push(...exerciseActivities(state,modules));return events;}
    function summary(){const rows=modules.flatMap(m=>m.checkpoints.map(c=>getCheckpoint(m,c)));return {soloTotal:modules.find(m=>m.id==='capstone-principal-leadership')?.checkpoints.length||0,soloCompleted:rows.filter(r=>soloRounds(r).length).length,soloRounds:rows.reduce((n,r)=>n+soloRounds(r).length,0),total:rows.length,completed:rows.filter(r=>r.completedAt).length,reviewed:rows.filter(r=>matchingFeedback(r).length).length,revisions:rows.filter(r=>latestFeedback(r)?.verdict==='revise').length,due:rows.filter(r=>r.completedAt&&r.dueAt<=Date.now()).length};}
    function recommendation(container){const next=nextAction(state,modules,Date.now());if(!next)return;const reviewing=['review','practice'].includes(next.kind),s=el('section');s.append(el('h3',next.kind==='revise'?'依評審意見修訂':reviewing?'回顧工程作品':'把知識做成作品'),el('p',next.module.title+' · '+(next.checkpoint?.title||next.exercise.title)));const b=link(next.kind==='revise'?'修訂這份作品':reviewing?'開始回顧':'繼續工程實戰','#engineering-path');b.onclick=e=>{e.preventDefault();open(next.module.id,next.kind==='practice'?'practice':'build',next.checkpoint?.id,next.exercise?.id);};s.append(b);container.append(s);}
    function readingRoute(){const hash=win.location.hash.slice(1);doc.body.classList.toggle('engineering-reading-active',hash==='engineering-reading'||hash.startsWith('eng-reading-'));}
    win.addEventListener('hashchange',()=>{readingRoute();if(win.location.hash!=='#engineering-path'&&interval){clearInterval(interval);interval=null;}});readingRoute();
    win.addEventListener('popstate',()=>{if(win.location.hash==='#engineering-path'){syncURL();win.dispatchEvent(new win.HashChangeEvent('hashchange',{newURL:win.location.href}));}});
    win.addEventListener('storage',event=>{
      if(event.key!==storageKey||!event.newValue)return;
      try{
        mergeInto(state,JSON.parse(event.newValue),course,modules);save(true);
        const editing=host?.contains(doc.activeElement)&&['TEXTAREA','INPUT'].includes(doc.activeElement?.tagName);
        if(host&&win.location.hash==='#engineering-path'&&!editing)render();
        else if(editing)status(storageError||'另一個分頁的進度已經合併進來，現在可以繼續編輯。');
      }catch(_){}
    });
    return {storageKey,mount,open,focusCheckpoint,snapshot:()=>copy(state),merge:(a,b)=>merge(a,b,course,modules),exportMarkdown,activities,summary,recommendation,
      searchEntries:()=>modules.map(m=>({id:'engineering-path',chapter:'工程實戰',title:m.title,text:$('eng-lesson-'+m.id)?.textContent||m.subtitle,keywords:m.outcomes.join(' '),nodes:[],href:(()=>{const u=new URL(win.location.href);u.searchParams.set('project',m.id);u.searchParams.set('projectTab','learn');u.hash='engineering-path';return u.href;})(),activate:()=>open(m.id,'learn')}))};
  }
  return {DAY,initial,restore,merge,mergeInto,checkpoint,exercise,updateCheckpoint,complete,receiveFeedback,matchingFeedback,latestFeedback,reviewLevels,reviewPage,validateEvaluation,feedbackMarkdown,nextAction,timerSeconds,startRound,updateExercise,finishRound,exerciseActivities,mountApp};
});

/* Role-specific work, with evidence learners can submit and reviewers can reproduce. */
(function(root,factory){const data=factory();if(typeof module==='object'&&module.exports)module.exports=data;if(root)root.GrowthData=data;})(typeof globalThis==='undefined'?null:globalThis,function(){
'use strict';
const task=(course,project,label,step)=>({course,project,label,step:step||''});
const roles=[{id:'swe',title:'軟體工程'},{id:'ml',title:'ML 系統'},{id:'research',title:'研究工程'}];
const levels=['Junior','Mid-level','Senior','Staff','Principal'];
// Complete checkpoint inventories keep cross-course progress honest before a passport is imported.
const projectSteps={"dsa":{"career":[{"id":"brief","title":"第 1 週：問題與基準"},{"id":"implementation","title":"第 2 週：實作與 code review"},{"id":"failure","title":"第 3 週：故障與恢復"},{"id":"experiment","title":"第 4 週：效能與消融"},{"id":"adoption","title":"第 5 週：採用與評審"},{"id":"handover","title":"第 6 週：交接與技術深談"}],"codebase-engineering":[{"id":"map","title":"追出最小重現"},{"id":"repair","title":"修復介面契約"},{"id":"performance","title":"效能重構"},{"id":"source-review","title":"原始碼閱讀與審查"}],"runtime-engineering":[{"id":"counter","title":"修復共享計數"},{"id":"pipeline","title":"完成有界工作流程"},{"id":"lifecycle","title":"取消與期限"},{"id":"profile","title":"效能決策審查"}],"capstone-autograd-engine":[{"id":"graph","title":"寫出共享 DAG 的反向走訪"},{"id":"gradients","title":"讓所有形狀通過梯度對照"},{"id":"training","title":"用自己的引擎訓練模型"},{"id":"extension-review","title":"加入新運算並接受反例"}],"capstone-mixed-systems":[{"id":"implement","title":"完成四個獨立解法"},{"id":"counterexamples","title":"用反例解釋選擇"},{"id":"transfer","title":"七天後重新解題"},{"id":"review","title":"接受需求變更審查"}]},"sd":{"career":[{"id":"brief","title":"第 1 週：問題與基準"},{"id":"implementation","title":"第 2 週：實作與 code review"},{"id":"failure","title":"第 3 週：故障與恢復"},{"id":"experiment","title":"第 4 週：效能與消融"},{"id":"adoption","title":"第 5 週：採用與評審"},{"id":"handover","title":"第 6 週：交接與技術深談"}],"ml-systems":[{"id":"gradients","title":"修好梯度與遮罩"},{"id":"ablation","title":"跑完五組 seed 的消融實驗"},{"id":"transformer","title":"訓練因果 Transformer"},{"id":"profiling","title":"找出實際效能熱點"},{"id":"distributed","title":"對齊分散式與中央更新"},{"id":"review","title":"完成一次同儕實驗審查"}],"production-service":[{"id":"slo-contract","title":"寫出 SLI 與告警"},{"id":"slo-diagnose","title":"追出慢請求"},{"id":"slo-deploy","title":"演練部署與觀測匯出"},{"id":"slo-review","title":"主持一次事故與發布審查"}],"raft-kv":[{"id":"raft-rules","title":"寫出協定判準"},{"id":"raft-failure","title":"重現網路分割與恢復"},{"id":"raft-regression","title":"抓出破壞安全性的改動"},{"id":"raft-review","title":"提出下一個設計變更"}],"capstone-inference-engine":[{"id":"cache","title":"完成分頁 KV 記憶體"},{"id":"scheduler","title":"完成動態請求生命週期"},{"id":"latency","title":"用同一負載驗證效能假說"}],"capstone-parallel-training":[{"id":"tensor","title":"對齊切分模型的前向與反向傳播"},{"id":"pipeline","title":"完成不等長 microbatch 管線"},{"id":"experts","title":"完成 expert dispatch 與 combine"},{"id":"topology","title":"選擇並量測訓練拓撲"},{"id":"recovery","title":"故障後恢復同一條訓練軌跡"}],"capstone-principal-strategy":[{"id":"strategy","title":"提出兩年技術方向"},{"id":"investment","title":"重算受限投資組合"},{"id":"migration","title":"用故障演練證明切換與回退"},{"id":"governance","title":"完成平台契約與退出設計"},{"id":"incident","title":"用事故證據重排下一季"},{"id":"adoption","title":"帶領跨團隊採用與接班"}],"capstone-reliable-worker":[{"id":"transactions","title":"完成四個交易介面"},{"id":"faults","title":"通過真實中止與競爭"},{"id":"slo","title":"用測量選擇 worker 數量"},{"id":"rollout","title":"完成跨團隊遷移審查"}],"capstone-research-reproduction":[{"id":"hypothesis","title":"從原文提出可反駁假說"},{"id":"protocol","title":"固定資料與比較條件"},{"id":"paired-study","title":"執行完整配對實驗"},{"id":"ablation","title":"用消融挑戰自己的方法"},{"id":"research-review","title":"交付可重跑的研究論證"}],"capstone-research-stack":[{"id":"primitives","title":"完成九個核心介面"},{"id":"training","title":"訓練並恢復同一實驗"},{"id":"distribution","title":"對齊多程序梯度"},{"id":"gpu","title":"量測 GPU 路徑的收益"},{"id":"research-review","title":"讓同儕重跑並挑戰假說"}],"capstone-principal-leadership":[{"id":"listen","title":"理解團隊真正的阻力"},{"id":"alignment","title":"帶領有分歧的團隊決策"},{"id":"executive","title":"向主管提出可採取行動的建議"},{"id":"delegation","title":"讓別人獨立做出好決策"},{"id":"incident","title":"事故中的溝通與信任"},{"id":"adoption","title":"驗證採用成效與交接"}],"capstone-post-training":[{"id":"preference-data","title":"來源群組切分與偏好契約"},{"id":"dpo-objective","title":"穩定 DPO loss 與梯度"},{"id":"paired-evaluation","title":"配對群組 bootstrap 與切片"},{"id":"reward-hacking","title":"代理分數反例"},{"id":"release-review","title":"成本、延遲、品質與發布決策"}]}};
const common=[
 {title:'把規格寫成正確程式',scope:'處理邊界條件並推導時間與空間成本，讓另一位工程師能直接重跑你的解法。',criteria:['先列出輸入契約，再舉出一個會推翻直覺解法的反例。','交付自己寫的程式、獨立測試，以及修正前後的執行輸出。','隔週換一組輸入閉卷重做，並用不變量說明為什麼正確。'],read:{dsa:[1,2,3,5,6,9,11],sd:[1,2,4,7]}},
 {title:'獨立交付一個功能',scope:'在現有程式碼中定位問題，從實作、測試一路做到文件交接。',criteria:['用最小重現案例說明 bug，讓回歸測試先穩定失敗、修好後再通過。','涵蓋錯誤路徑、資源生命週期，以及使用者實際看到的行為。','讓另一位工程師只看 README 就能操作驗證，再根據具體回饋修訂。'],read:{dsa:[12,21,23,24],sd:[4,6,7,9,16]}},
 {title:'對完整服務與實驗負責',scope:'考量負載、故障、效能與上線門檻，用實際量測數據支持你的架構選擇。',criteria:['在相同工作負載下比較兩個方案，附上原始輸出與可重跑的指令。','注入故障並演練恢復，核對資料不變量、佇列積壓與使用者受到的影響。','交付設計文件、維運操作手冊，以及能對應到具體位置的評審回饋。'],read:{dsa:[13,18,19,21,25],sd:[5,7,9,11,13,16,19,22]}},
 {title:'讓多個團隊共同採用',scope:'協調上下游相依服務、規劃分段遷移，並確認其他團隊真的能順利接手。',criteria:['在 RFC 中比較至少兩個可行方案，寫清楚介面設計、維運成本與遷移順序。','在試點階段演練回退與相容性，並整理採用團隊實際遇到的問題。','根據回饋修訂設計，明確寫出責任分工與逐步放量的條件。'],read:{dsa:[18,19,23,25],sd:[10,13,16,18,19,20,23]}},
 {title:'提出可驗證的技術方向',scope:'先看懂各方團隊的目標與限制，協調技術分歧並培養接班的決策者，讓方案能長期推行下去。',criteria:['能準確轉述反對者的顧慮，並在最終決策中保留對方真正重視的條件。','用一頁提案講清楚預期成果、取捨、資源需求與停止條件，接受追問並據此修訂。','把決策與後續交付交給另一位工程師主持，實際驗證採用狀況、營運指標與團隊接班能力。'],read:{dsa:[17,23,25],sd:[14,18,19,20,21,22,24]}}
];
const work={
 swe:[
  [task('dsa','runtime-engineering','邊界、容器與資源成本'),task('dsa','capstone-mixed-systems','第一次陌生混合題')],
  [task('dsa','codebase-engineering','在既有程式碼中修復競爭條件'),task('sd','production-service','HTTP 功能與資料契約')],
  [task('dsa','capstone-mixed-systems','混合題：建模、反例與複雜度'),task('sd','capstone-reliable-worker','服務崩潰、重送與恢復')],
  [task('sd','raft-kv','分散式協定與故障'),task('sd','capstone-principal-leadership','理解採用者的限制','listen'),task('sd','career','試點採用與評審','adoption')],
  [task('sd','capstone-principal-leadership','凝聚技術方向與團隊承諾','alignment'),task('sd','capstone-principal-strategy','兩年技術方向與投資選擇','strategy'),task('sd','capstone-principal-leadership','培養下一位決策者','delegation'),task('sd','capstone-principal-strategy','跨團隊遷移與採用','adoption')]
 ],
 ml:[
  [task('dsa','runtime-engineering','記憶體、數值與執行成本'),task('sd','ml-systems','Autograd 與因果遮罩')],
  [task('dsa','capstone-autograd-engine','寫出自己的 Tensor 與梯度引擎','gradients'),task('sd','capstone-research-stack','Tokenizer、Attention 與 Optimizer')],
  [task('sd','capstone-research-stack','CPU／GPU 正確性與分散式訓練'),task('sd','capstone-reliable-worker','訓練工作恢復與資料持久化')],
  [task('sd','capstone-inference-engine','分頁 KV 與連續批次','scheduler'),task('sd','capstone-parallel-training','張量、流水線與專家平行','tensor'),task('sd','capstone-post-training','偏好學習與上線評估'),task('sd','capstone-principal-leadership','協調平台與產品的取捨','alignment')],
  [task('sd','capstone-principal-leadership','向主管提出算力投資建議','executive'),task('sd','capstone-principal-strategy','算力投資與停止條件','investment'),task('sd','capstone-principal-leadership','讓平台團隊獨立承擔決策','delegation'),task('sd','capstone-parallel-training','跨主機拓撲與故障恢復','recovery')]
 ],
 research:[
  [task('dsa','runtime-engineering','數值計算與程式驗證'),task('sd','ml-systems','從梯度推到模型')],
  [task('dsa','capstone-autograd-engine','從計算圖推導反向傳播','graph'),task('sd','capstone-research-stack','完成訓練各環節')],
  [task('sd','capstone-research-reproduction','把論文主張寫成可反駁假說','hypothesis'),task('sd','capstone-research-stack','完整訓練與續跑','training')],
  [task('sd','capstone-research-reproduction','配對多 seed 與消融實驗','paired-study'),task('sd','capstone-parallel-training','分散式模型與梯度對照','tensor'),task('sd','capstone-post-training','偏好目標、評測與反例'),task('sd','capstone-principal-leadership','協調研究與產品團隊','alignment')],
  [task('sd','capstone-principal-leadership','讓研究建議形成可執行決策','executive'),task('sd','capstone-research-reproduction','提出延伸研究並交付評審','research-review'),task('sd','capstone-principal-leadership','培養獨立研究與評審能力','delegation'),task('sd','capstone-principal-strategy','研究投資與下一季決策','investment')]
 ]
};
const roleNotes={
 swe:['著重解題正確性與程式可讀性','聚焦在維護現有服務與守住資料契約','負責高負載、系統可靠性與完整功能交付','主導跨服務相依、平滑遷移與團隊採用','制定組織技術方向並帶動工程團隊成長'],
 ml:['打好線性代數、梯度推導與資源估算基礎','貫通資料管線、模型訓練與線上推論','深入效能剖析、核心運算實作與分散式訓練','打造跨團隊模型平台與算力容量配置','權衡算力效率、產品品質與長期平台投資'],
 research:['紮實掌握機率、數值穩定性與可重現實驗','實作完整模型、優化器與評測資料集','透過消融、對照、誤差分析與效能調校驗證假說','把前沿研究方法打造成可重複使用的工程工具','決定研究投資方向、消化負面結果並對齊長期技術路線']
};
const sources=[
 {title:'Google：設計與程式評審',url:'https://google.github.io/eng-practices/review/reviewer/looking-for.html'},
 {title:'Google SRE：建立 SLO',url:'https://sre.google/workbook/implementing-slos/'},
 {title:'OpenAI：Research Engineer 的工作',url:'https://openai.com/careers/research-engineer-san-francisco/'},
 {title:'GitLab：Principal Engineer 的職責',url:'https://handbook.gitlab.com/job-description-library/engineering/development/management/principal-engineer/'},
 {title:'Stanford CS336：從零實作語言模型',url:'https://cs336.stanford.edu/'}
];
const followups={
 'dsa-lower-bound':['dsa-extension-lower-empty','dsa-extension-lower-equal'],
 'dsa-bfs-discovery':['dsa-extension-bfs-cost-change','dsa-extension-bfs-disconnected'],
 'dsa-knapsack-direction':['dsa-extension-zeroone-item'],
 'dsa-softmax-stable':['dsa-extension-softmax-uniform','dsa-extension-softmax-denominator'],
 'dsa-slice-cost':['dsa-extension-probe-double'],
 'dsa-test-boundary':['dsa-extension-property-counter'],
 'dsa-prefix-query-order':['dsa-prefix-count'],
 'dsa-prefix-count':['dsa-prefix-query-order'],
 'dsa-check-c13-union-find':['dsa-extension-union-redundant','dsa-extension-union-bridge'],
 'sd-04-ack':['sd-09-idempotency','sd-09-offset'],
 'sd-03-state':['sd-11-fence'],
 'sd-05-race':['sd-15-revoke'],
 'sd-06-backlog':['sd-06-drain','sd-12-scale'],
 'sd-06-drain':['sd-06-backlog','sd-12-scale'],
 'sd-17-pit':['sd-17-features','sd-23-freshness'],
 'sd-17-features':['sd-17-pit','sd-23-freshness'],
 'sd-18-memory':['sd-review-number-18','sd-review-number-22'],
 'sd-20-access':['sd-16-auth','sd-review-choice-60'],
 'sd-22-release':['sd-16-precision','sd-review-choice-49']
};
const advanced=[
 {id:'leadership',title:'Principal：協作與影響力',description:'在同一個跨團隊案例中，練習傾聽、協商、向上溝通、授權、事故應對與推動採用。',units:[
  task('sd','capstone-principal-leadership','理解團隊真正的阻力','listen'),
  task('sd','capstone-principal-leadership','帶領有分歧的團隊決策','alignment'),
  task('sd','capstone-principal-leadership','向主管提出可採取行動的建議','executive'),
  task('sd','capstone-principal-leadership','讓別人獨立做出好決策','delegation'),
  task('sd','capstone-principal-leadership','事故中的溝通與信任','incident'),
  task('sd','capstone-principal-leadership','驗證採用成效與交接','adoption')
 ]},
 {id:'principal',title:'Principal Engineer',description:'沿著八季平台演進案例，交付技術策略、投資組合、遷移計畫與跨團隊採用。',units:[
  task('sd','capstone-principal-strategy','兩年技術方向','strategy'),
  task('sd','capstone-principal-strategy','受限預算下的投資組合','investment'),
  task('sd','capstone-principal-strategy','資料遷移、切換與回退','migration'),
  task('sd','capstone-principal-strategy','平台契約與治理','governance'),
  task('sd','capstone-principal-strategy','事故後的技術決策','incident'),
  task('sd','capstone-principal-strategy','跨團隊採用與接班','adoption')
 ]},
 {id:'frontier',title:'Frontier AI Research Engineer',description:'從自製梯度引擎出發，一路做到推論排程、平行訓練，再完成可獨立重跑的研究實驗。',units:[
  task('dsa','capstone-autograd-engine','計算圖與反向拓撲','graph'),
  task('dsa','capstone-autograd-engine','Broadcast、矩陣與梯度對照','gradients'),
  task('dsa','capstone-autograd-engine','用自己的引擎訓練模型','training'),
  task('dsa','capstone-autograd-engine','擴充運算子與程式評審','extension-review'),
  task('sd','capstone-research-stack','Tokenizer、Attention 與 Optimizer','primitives'),
  task('sd','capstone-research-stack','訓練、資料切分與續跑','training'),
  task('sd','capstone-research-stack','多程序梯度與中央結果對照','distribution'),
  task('sd','capstone-research-stack','GPU kernel 正確性與效能','gpu'),
  task('sd','capstone-research-stack','獨立重跑與研究主張審查','research-review'),
  task('sd','capstone-inference-engine','分頁 KV cache','cache'),
  task('sd','capstone-inference-engine','連續批次排程與請求生命週期','scheduler'),
  task('sd','capstone-inference-engine','Prefill、decode 與延遲取捨','latency'),
  task('sd','capstone-parallel-training','張量平行的數值與梯度','tensor'),
  task('sd','capstone-parallel-training','流水線與 microbatch','pipeline'),
  task('sd','capstone-parallel-training','專家路由與跨 rank 交換','experts'),
  task('sd','capstone-parallel-training','跨主機拓撲與通訊成本','topology'),
  task('sd','capstone-parallel-training','故障恢復與等價續跑','recovery'),
  task('sd','capstone-research-reproduction','閱讀論文並提出假說','hypothesis'),
  task('sd','capstone-research-reproduction','固定實驗規則與資料邊界','protocol'),
  task('sd','capstone-research-reproduction','配對多 seed 與不確定性','paired-study'),
  task('sd','capstone-research-reproduction','消融、反例與延伸方法','ablation'),
  task('sd','capstone-research-reproduction','研究報告與獨立重跑','research-review'),
  task('sd','capstone-post-training','來源群組切分與偏好契約','preference-data'),
  task('sd','capstone-post-training','穩定 DPO loss 與梯度','dpo-objective'),
  task('sd','capstone-post-training','配對群組 bootstrap 與切片','paired-evaluation'),
  task('sd','capstone-post-training','代理分數反例','reward-hacking'),
  task('sd','capstone-post-training','成本、延遲、品質與發布決策','release-review')
 ]}
];
function advancedFor(role,level){return advanced.filter(t=>t.id==='principal'||t.id==='leadership'?level>=3:role!=='swe'&&level>=1);}
function stages(role){return common.map((s,i)=>({...s,id:String(i),level:levels[i],focus:roleNotes[role][i],tasks:work[role][i]}));}
return {roles,levels,projectSteps,stages,sources,followups,advanced,advancedFor};
});

/* Evidence derives from actual attempts, current artifacts and imported runs. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.TrainingEvidence = api;
})(typeof globalThis === 'undefined' ? null : globalThis, function () {
  'use strict';
  const DAY = 86400000;
  function retention(training, now = Date.now()) {
    const questions = new Map();
    for (const event of training?.history || []) {
      if (!event.id || !Number.isFinite(event.when) || event.when > now) continue;
      if (!questions.has(event.id)) questions.set(event.id, []);
      questions.get(event.id).push(event);
    }
    function window(days) {
      const result = {days, eligible: 0, tested: 0, passed: 0, due: []};
      for (const [id, events] of questions) {
        const ordered = events.slice().sort((a, b) => a.when - b.when);
        const first = ordered.find(e => e.correct && !e.assisted);
        if (!first || now - first.when < days * DAY) continue;
        result.eligible++;
        let previous = first, measured = null;
        for (const event of ordered.filter(e => e.when > first.when)) {
          if (event.when - previous.when >= days * DAY) measured = event;
          previous = event;
        }
        if (measured) {
          result.tested++;
          if (measured.correct && !measured.assisted) result.passed++;
        }
        if (now - previous.when >= days * DAY) result.due.push(id);
      }
      return result;
    }
    const skills = new Map();
    for (const [id, events] of questions) {
      const last = events.slice().sort((a, b) => a.when - b.when).at(-1);
      if (!last?.correct || last.assisted || !last.skill) continue;
      if (!skills.has(last.skill)) skills.set(last.skill, new Set());
      skills.get(last.skill).add(id);
    }
    return {week: window(7), month: window(28), transferredSkills: [...skills.values()].filter(ids => ids.size >= 2).length};
  }
  const reportStages = {
    'mixed-systems': ['evaluation'],
    'autograd-engine': ['gradients', 'training'],
    'research-stack': ['primitives', 'training', 'distributed', 'kernel'],
    'inference-engine': ['serving'],
    'parallel-training': ['distributed', 'training-recovery'],
    'reliable-worker': ['evaluation'],
    'principal-strategy': ['decision-models'],
    'research-reproduction': ['protocol-implementation', 'paired-study', 'heldout-test'],
    'post-training': ['implementation', 'paired-study']
  };
  // Required names follow each project's report-producing evaluator.
  const requiredChecks = {
    "mixed-systems": {
      "evaluation": [
        "budget_route",
        "reservation_profit",
        "admit_events",
        "dynamic_connections"
      ]
    },
    "autograd-engine": {
      "gradients": [
        "shared-DAG and accumulation",
        "broadcast finite differences",
        "vector/matrix/batch matmul VJP",
        "reshape and reduction finite differences",
        "large-logit stable loss",
        "power/division/ReLU finite differences",
        "PyTorch end-to-end gradient parity",
        "deep graph, constants and VJP contract"
      ],
      "training": [
        "runner-owned nonlinear task and independent loss oracle",
        "held-out loss decreased",
        "held-out accuracy >= 0.80"
      ]
    },
    "research-stack": {
      "primitives": [
        "source groups and leakage",
        "BPE and UTF-8",
        "LayerNorm values and gradients",
        "causal attention and gradients",
        "masked token mean",
        "AdamW multi-step parity",
        "uneven DDP weighting",
        "cached decoder parity"
      ],
      "training": [
        "held-out validation improves"
      ],
      "distributed": [
        "DDP gradients equal global token mean"
      ],
      "kernel": [
        "strided row 1, scale 0.0",
        "strided row 1, scale 1.0",
        "strided row 1, scale 100.0",
        "strided row 31, scale 0.0",
        "strided row 31, scale 1.0",
        "strided row 31, scale 100.0",
        "strided row 129, scale 0.0",
        "strided row 129, scale 1.0",
        "strided row 129, scale 100.0",
        "strided row 1003, scale 0.0",
        "strided row 1003, scale 1.0",
        "strided row 1003, scale 100.0"
      ]
    },
    "inference-engine": {
      "serving": [
        "logical pages and tenant isolation",
        "ragged cache attention equals full causal model",
        "continuous arrivals and output parity",
        "EOS cancellation admission and block recovery",
        "allocation failure preserves live request"
      ]
    },
    "parallel-training": {
      "distributed": [
        "tensor-parallel forward and backward",
        "pipeline uneven microbatch gradients",
        "expert forward backward and optimizer",
        "uneven-token data-parallel gradients",
        "topology communication memory and bubbles"
      ],
      "training-recovery": [
        "all ranks have identical updated parameters",
        "parameters match independent full-batch optimizer",
        "momentum matches independent full-batch optimizer"
      ]
    },
    "reliable-worker": {
      "evaluation": [
        "tenant-scoped idempotency",
        "expired lease fencing",
        "backoff and dead-letter",
        "real worker crash and restart",
        "three competing processes",
        "HTTP roundtrip and conflict"
      ]
    },
    "principal-strategy": {
      "decision-models": [
        "discounted quarterly value",
        "budget/capacity/dependency portfolio",
        "unordered CDC and tombstones",
        "all cutover gate combinations",
        "rollback versus roll-forward",
        "paired-window error-budget action",
        "process crash and durable CDC cursor"
      ]
    },
    "research-reproduction": {
      "protocol-implementation": [
        "source-group split and leakage rejection",
        "normalization placement forward and backward",
        "paired uncertainty and mismatched-pair control",
        "causal model excludes future tokens"
      ],
      "paired-study": [
        "group-disjoint train/validation/test",
        "matched seed batches and recorded training budgets",
        "all four placement/warmup cells executed",
        "test data not evaluated during selection",
        "finite measurements and failed pairs retained",
        "selected configuration completed every paired seed"
      ],
      "heldout-test": [
        "frozen validation selection retained",
        "reserved test evaluated for selected configuration"
      ]
    },
    "post-training": {
      "implementation": [
        "stable logits against decimal oracle",
        "response-only summed log probability",
        "DPO objective and finite-difference derivatives",
        "source-group split and leakage rejection",
        "paired group bootstrap and duplicate-source control",
        "quality/slice/latency/cost release decisions",
        "actual parameter update and frozen reference",
        "reward-hacking counterexample"
      ],
      "paired-study": [
        "stable logits against decimal oracle",
        "response-only summed log probability",
        "DPO objective and finite-difference derivatives",
        "source-group split and leakage rejection",
        "paired group bootstrap and duplicate-source control",
        "quality/slice/latency/cost release decisions",
        "actual parameter update and frozen reference",
        "reward-hacking counterexample"
      ]
    }
  };
  const stageLabels = {evaluation:'實作驗收',gradients:'梯度',training:'訓練與續跑',primitives:'核心實作',distributed:'多程序訓練',kernel:'GPU 實測',serving:'推論生命週期','training-recovery':'訓練復原','decision-models':'投資決策模型','protocol-implementation':'研究協定','paired-study':'配對實驗','heldout-test':'保留集驗收',implementation:'實作驗收'};
  const stepStages = {
    'autograd-engine': {graph:['gradients'],gradients:['gradients'],training:['training']},
    'research-stack': {primitives:['primitives'],training:['training'],distribution:['distributed'],gpu:['kernel']},
    'research-reproduction': {hypothesis:[],protocol:['protocol-implementation'],'paired-study':['paired-study'],ablation:['paired-study']},
    'principal-strategy': {strategy:[],investment:['decision-models'],migration:['decision-models'],governance:[],incident:[],adoption:[]},
    'parallel-training': {tensor:['distributed'],pipeline:['distributed'],experts:['distributed'],topology:['distributed'],recovery:['training-recovery']}
  };
  function reportStatus(project, reports, required = reportStages[project] || [], now = Date.now()) {
    return required.map(stage => {
      const candidates = (reports || []).filter(r => r.project === project && (r.stage || 'evaluation') === stage && !['starter','reference','eager'].includes(r.implementation));
      // Exported report order is retained for old files without generatedAt.
      const valid = candidates.filter(r => !(Date.parse(r.generatedAt) > now));
      const latest = valid.map((r, index) => ({r, index})).sort((a,b) => (Date.parse(a.r.generatedAt)||0)-(Date.parse(b.r.generatedAt)||0) || a.index-b.index).at(-1)?.r;
      let passed = !!latest?.passed && !!latest.checks?.length && latest.checks.every(c => c.passed);
      let named = requiredChecks[project]?.[stage] || [];
      // Earlier GPU exports used four large-logit strided cases before scale labels were added.
      if (project === 'research-stack' && stage === 'kernel' && latest && !latest.metrics?.device_type && latest.checks.every(c => /^strided row (1|31|129|1003)$/.test(c.name))) named = [1,31,129,1003].map(n => 'strided row '+n);
      const missing = named.filter(name => !latest?.checks?.some(c => c.name === name && c.passed));
      passed = passed && missing.length === 0;
      if (stage === 'kernel' && latest) {
        const m = latest.metrics || {};
        passed = passed && (m.device_type === 'cuda' || (typeof m.device === 'string' && !/cpu/i.test(m.device) && ['kernel_learner','kernel_cuda_learner'].includes(m.backend))) && Number(m.custom_ms) > 0 && Number(m.native_ms) > 0;
      }
      return {stage, label:stageLabels[stage] || stage, passed, missing, attempted:!!latest, future:!latest && candidates.some(r => Date.parse(r.generatedAt) > now), report:latest};
    });
  }
  function stageEvidence(goal, data, lookup, classify, reports, now = Date.now()) {
    const stage = data.stages(goal.role)[goal.level], units = [], seen = new Set();
    for (const task of stage.tasks) {
      const steps = task.step ? [{id:task.step,title:task.label}] : data.projectSteps[task.course]?.[task.project] || [];
      for (const step of steps) {
        const key = task.course+'/'+task.project+'/'+step.id;
        if (seen.has(key)) continue;
        seen.add(key);
        const unit = {...task,step:step.id,label:step.title}, row = lookup(unit), status = classify(row);
        const revisited = !!row?.completedAt && (row.revisits || []).some(r => r.at >= row.completedAt + 7*DAY && r.at <= now && r.text?.trim());
        units.push({...unit,status,revisited});
      }
    }
    const projects = [...new Map(stage.tasks.filter(t => t.project.startsWith('capstone-')).map(t => [t.course+'/'+t.project,t])).values()];
    const tests = projects.flatMap(task => {
      const project = task.project.slice(9), related = stage.tasks.filter(t => t.course === task.course && t.project === task.project);
      const required = [...new Set(related.flatMap(t => t.step && stepStages[project]?.[t.step] !== undefined ? stepStages[project][t.step] : reportStages[project] || []))];
      return reportStatus(project, reports[task.course], required, now).map(result => ({...result,course:task.course,project:task.project}));
    });
    const reviewed = units.filter(u => u.status.kind === 'reviewed').length;
    const submitted = units.filter(u => ['submitted','reviewed','revise'].includes(u.status.kind)).length;
    return {units,tests,total:units.length,submitted,reviewed,revisited:units.filter(u => u.revisited).length,testsPassed:tests.filter(t => t.passed).length,ready:units.length > 0 && reviewed === units.length && tests.every(t => t.passed)};
  }
  function brief(goal, data, evidence) {
    const stage = data.stages(goal.role)[goal.level];
    const lines = ['# '+data.levels[goal.level]+' 階段任務', '', stage.title, '', stage.scope, '', '## 交付', ''];
    for (const unit of evidence.units) lines.push('- '+unit.label+'（'+unit.course+'/'+unit.project+'/'+unit.step+'）：'+unit.status.label);
    lines.push('', '## 評審問題', '');
    for (const criterion of stage.criteria) lines.push('- '+criterion);
    if (evidence.tests.length) {
      lines.push('', '## 實作測試', '', '用自己的實作執行專案的 --report 命令，將 JSON 匯入「我的進展」。', '');
      for (const test of evidence.tests) {
        lines.push('- '+test.project+' / '+test.label+'：'+(test.passed?'通過':test.future?'檢查報告日期':test.attempted?'需修正':'待執行'));
        const missing = (test.missing || []).filter(name => !(test.report?.checks || []).some(check => check.name === name));
        if (test.attempted && missing.length) lines.push('', '  缺少 '+missing.length+' 項測試：', '', ...missing.map(name => '  - '+name), '');
      }
    }
    lines.push('', '## 隔週重做', '', '七天後換一組輸入或需求，閉卷解釋失敗條件與取捨，再更新作品的「隔週回顧」。', '');
    return lines.join('\n');
  }
  return {DAY,retention,reportStages,requiredChecks,reportStatus,stageEvidence,brief};
});

/* Adaptive next steps and a portable, two-course evidence portfolio. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(root&&root.document)root.GrowthPath=api.mountApp(root,root.GrowthData);})(typeof window==='undefined'?null:window,function(){
'use strict';
const DAY=86400000,copy=x=>JSON.parse(JSON.stringify(x));
const unique=items=>items.filter((item,i)=>items.findIndex(x=>JSON.stringify(x)===JSON.stringify(item))===i);
function initial(course){return {version:1,course,role:'swe',level:0,goalAt:0,reports:[]};}
function restore(value,course){const d=value||{};return {version:1,course,role:['swe','ml','research'].includes(d.role)?d.role:'swe',level:Number.isInteger(d.level)&&d.level>=0&&d.level<5?d.level:0,goalAt:Number(d.goalAt)||0,reports:Array.isArray(d.reports)?d.reports.filter(r=>r&&r.format==='course-capstone-result'&&r.course===course):[]};}
function merge(a,b,course){const x=restore(a,course),y=restore(b,course);return {...(y.goalAt>x.goalAt?y:x),reports:unique([...x.reports,...y.reports])};}
function followup(state,questions,mapping,now=Date.now()){
 const byId=new Map(questions.map(q=>[q.id,q]));
 const latest=new Map();for(const h of state.history||[])if(byId.has(h.id)&&(!h.correct||h.assisted))latest.set(h.id,h);
 const failures=[...latest.values()].sort((a,b)=>(b.confidence==='sure')-(a.confidence==='sure')||b.when-a.when);
 for(const event of failures){
  const origin=byId.get(event.id);
  const specific=(mapping[origin.id]||[]).map(id=>byId.get(id)).filter(Boolean);
  const related=questions.filter(q=>q.id!==origin.id&&q.skill===origin.skill);
  const options=[...new Map([...specific,...related].map(q=>[q.id,q])).values()];
  if(!options.length)continue;
  const after=(state.history||[]).filter(h=>h.when>event.when&&options.some(q=>q.id===h.id));
  const success=after.filter(h=>h.correct&&!h.assisted).sort((a,b)=>a.when-b.when);
  if(success.length&&now-success.at(-1).when<7*DAY)continue;
  const used=new Set(after.map(h=>h.id));
  const question=options.find(q=>!used.has(q.id));
  if(!question)continue;
  const source=origin.type==='choice'?origin.choices?.[Number(event.answer)]?.feedback:origin.explanation;
  return {origin,question,delayed:success.length>0,assisted:!!event.assisted,feedback:source||origin.explanation||origin.hint};
 }
 return null;
}
function trends(training,now=Date.now()){
 const history=training?.history||[];
 const range=(from,to)=>{const events=history.filter(h=>h.when>=from&&h.when<to);return {attempts:events.length,independent:events.filter(h=>h.correct&&!h.assisted).length,skills:new Set(events.filter(h=>h.correct&&!h.assisted).map(h=>h.skill)).size};};
 const current=range(now-7*DAY,now+1),previous=range(now-14*DAY,now-7*DAY);
 const cards=Object.values(training?.cards||{}), work=Object.values(training?.work||{});
 return {current,previous,retained:cards.filter(c=>c.stage>=3&&c.lastScore===1).length,practiced:cards.filter(c=>c.attempts).length,independentWork:work.filter(w=>w.passed&&!w.assisted).length};
}
function checkpointStatus(row){
 if(!row?.artifact?.trim())return {label:'尚未開始',kind:'new'};
 const current=(row.feedback||[]).filter(f=>f.artifact===row.artifact&&f.submittedAt===row.completedAt).sort((a,b)=>b.at-a.at)[0];
 if(current)return {label:current.verdict==='ready'?'這份作品通過評審':'請依回饋修訂',kind:current.verdict==='ready'?'reviewed':'revise',reviewer:current.reviewer};
 return {label:row.completedAt?'作品待評審':'作品草稿',kind:row.completedAt?'submitted':'draft'};
}
function soloCompletedAt(row){return Math.max(0,...(row?.practice?.attempts||[]).filter(a=>a.solo?.version===1&&a.solo.stage==='complete'&&Number.isFinite(a.at)).map(a=>a.at));}
function principalNext(goal,data,lookup){
 if(goal.level!==4)return null;
 const units=data.advancedFor(goal.role,goal.level).flatMap(track=>track.units);
 return units.find(unit=>{const row=lookup(unit),kind=checkpointStatus(row).kind;return kind==='revise'||(!soloCompletedAt(row)&&['new','draft'].includes(kind));})||null;
}
function projectStatus(checkpoints,expected){
 const ids=expected||[],rows=ids.map(id=>checkpointStatus(checkpoints?.[id]));
 const reviewed=rows.filter(r=>r.kind==='reviewed').length,submitted=rows.filter(r=>r.kind==='submitted').length;
 if(!ids.length)return {label:'尚未開始',kind:'new',reviewed:0,total:0};
 const kind=reviewed===ids.length?'reviewed':rows.some(r=>r.kind==='revise')?'revise':rows.some(r=>r.kind==='draft')?'draft':submitted?'submitted':reviewed?'partial':'new';
 return {label:reviewed+' / '+ids.length+' 份作品通過評審'+(submitted?' · '+submitted+' 份待評審':''),kind,reviewed,total:ids.length};
}
function courseProjects(snapshots,course){
 const projects={};
 for(const b of snapshots||[])for(const [id,p]of Object.entries(b.storage?.[course+'-engineering-path-v1']?.projects||{})){
  const target=projects[id] ||= {checkpoints:{}};
  for(const [step,row]of Object.entries(p.checkpoints||{})){
   const old=target.checkpoints[step],latest=!old||(row.updatedAt||0)>=(old.updatedAt||0)?row:old;
   const combined={...copy(latest),feedback:unique([...(old?.feedback||[]),...(row.feedback||[])]),revisits:unique([...(old?.revisits||[]),...(row.revisits||[])])};
   const practice=!old||(row.practiceAt||0)>=(old.practiceAt||0)?row:old;
   if(practice.practice!==undefined){combined.practice=copy(practice.practice);combined.practiceAt=practice.practiceAt||0;}
   target.checkpoints[step]=combined;
  }
 }
 return projects;
}
function goalUnits(goal,data,stepsFor=(course,project)=>data.projectSteps?.[course]?.[project]||[]){
 const expand=t=>t.step?[t]:stepsFor(t.course,t.project).map(step=>({...t,step:step.id,label:t.label+' · '+step.title}));
 const stage=data.stages(goal.role)[goal.level],tracks=data.advancedFor(goal.role,goal.level);
 const selected=stage.tasks.flatMap(expand),leadership=tracks.find(t=>t.id==='leadership')?.units||[];
 let ordered=selected;
 if(goal.level===4){
  const technical=selected.filter(t=>t.project!=='capstone-principal-leadership');ordered=[];
  for(let i=0;i<Math.max(leadership.length,technical.length);i++){if(leadership[i])ordered.push(leadership[i]);if(technical[i])ordered.push(technical[i]);}
 }
 ordered=[...ordered,...tracks.flatMap(track=>track.units)];
 const seen=new Set();
 return ordered.filter(t=>{const id=t.course+'/'+t.project+'/'+t.step;if(seen.has(id))return false;seen.add(id);return true;});
}
function activePractice(row){
 const p=row?.practice;
 return !!p&&['proposal','revision'].includes(p.phase)&&(row.practiceAt||0)>=(row.completedAt||0)&&
  ((p.choice!==undefined&&p.choice!==null&&String(p.choice).trim()!=='')||!!p.message?.trim()||!!p.revision?.trim());
}
function goalNext(goal,data,lookup,now=Date.now(),stepsFor){
 const rows=goalUnits(goal,data,stepsFor).map((unit,index)=>({unit,index,row:lookup(unit),status:checkpointStatus(lookup(unit))}));
 const rank=x=>activePractice(x.row)?-1:x.status.kind==='revise'?0:soloCompletedAt(x.row)?(now-soloCompletedAt(x.row)>=7*DAY?1:4):x.row?.completedAt&&x.row?.dueAt&&x.row.dueAt<=now?1:x.status.kind==='draft'?2:x.status.kind==='new'?3:4;
 const chosen=rows.filter(x=>rank(x)<4).sort((a,b)=>rank(a)-rank(b)||(rank(a)===-1?(b.row.practiceAt||0)-(a.row.practiceAt||0):rank(a)===1?(a.row?.dueAt||soloCompletedAt(a.row)+7*DAY)-(b.row?.dueAt||soloCompletedAt(b.row)+7*DAY):rank(a)===2?(b.row.updatedAt||0)-(a.row.updatedAt||0):a.index-b.index))[0];
 if(!chosen)return null;
 const kind=rank(chosen)===-1?'practice':rank(chosen)===1?'review':chosen.status.kind;
 const reason={practice:'接著完成上次的對話與修訂。',revise:'挑一則評審意見，把設計與驗證一起補齊。',review:'隔了一週，試著換個條件重述你的取捨，再回顧這份作品。',draft:'接著完成上次的草稿，補上還沒驗證的假設。',new:'從這份交付開始，把想法做成能拿出來討論的作品。'}[kind];
 return {...chosen.unit,kind,reason};
}
function trackProgress(track,lookup){
 const rows=track.units.map(unit=>({unit,status:checkpointStatus(lookup(unit)),solo:!!soloCompletedAt(lookup(unit))}));
 return {solo:rows.filter(row=>row.solo).length,total:rows.length,reviewed:rows.filter(row=>row.status.kind==='reviewed').length,submitted:rows.filter(row=>row.status.kind==='submitted').length,rows};
}
function readPassport(packet){
 if(packet?.format!=='course-learning-passport'||packet.version!==1||!packet.courses||typeof packet.courses!=='object')throw new Error('請選擇「兩課學習護照」匯出的 JSON 檔案。');
 const courses={};
 for(const course of ['dsa','sd']){const bundles=packet.courses[course]||[];if(!Array.isArray(bundles))throw new Error('課程進度的格式有誤。');courses[course]=bundles.map(bundle=>{
  if(bundle?.format!=='course-learning-progress'||bundle.course!==course||bundle.version!==1||!bundle.training||bundle.training.course!==course)throw new Error('課程進度與課程名稱不一致。');return copy(bundle);
 });}
 if(!courses.dsa.length&&!courses.sd.length)throw new Error('這份護照裡還沒有課程進度。');
 return {format:'course-learning-passport',version:1,courses,goal:packet.goal||{}};
}
function releaseSummary(report){
 const action=report.decision?.action,labels={deploy:'符合發布條件',hold:'繼續觀察',reject:'停止發布'};
 if(!labels[action])return '';
 const simple={'critical-failure':'關鍵失敗案例還沒解決','uncertain-quality':'整體改善區間包含零','small-gain':'改善幅度低於目標',latency:'延遲超過門檻',cost:'成本超過門檻'};
 const prefix={'missing-slice':'缺少必要切片','slice-regression':'切片品質退步','uncertain-slice':'切片改善仍不確定'};
 const reasons=(report.decision.reasons||[]).map(reason=>{const [kind,...rest]=reason.split(':');return simple[reason]||(prefix[kind]?prefix[kind]+'：'+rest.join(':'):reason);});
 return '發布決策：'+labels[action]+(reasons.length?'。'+reasons.join('；'):'');
}
function parseReport(value,course){
 const projects=course==='dsa'?['mixed-systems','autograd-engine']:['research-stack','reliable-worker','principal-strategy','principal-leadership','inference-engine','parallel-training','research-reproduction','post-training'];
 if(value?.format!=='course-capstone-result'||value.version!==1||value.course!==course||!projects.includes(value.project)||typeof value.implementation!=='string'||!value.implementation.trim()||typeof value.passed!=='boolean'||!Array.isArray(value.checks)||!value.checks.length||value.checks.some(c=>typeof c.name!=='string'||typeof c.passed!=='boolean'))throw new Error('請匯入本課程專案用 --report 產生的測試結果檔案。');
 if(value.passed!==value.checks.every(c=>c.passed))throw new Error('總結果與個別測試結果不一致。');
 if(value.project==='post-training'&&Object.prototype.hasOwnProperty.call(value,'release_ready')&&(typeof value.release_ready!=='boolean'||!['deploy','hold','reject'].includes(value.decision?.action)||!Array.isArray(value.decision.reasons)||value.decision.reasons.some(r=>typeof r!=='string')||value.release_ready!==(value.decision.action==='deploy')))throw new Error('發布結論與發布條件不一致。');
 return copy(value);
}
function mountApp(win,data){
 const doc=win.document,course=win.CoursePractice.course,key=course+'-growth-path-v1',passportKey=course+'-learning-passport-v1';
 let state=initial(course),foreign={dsa:[],sd:[]};
 try{state=restore(JSON.parse(win.localStorage.getItem(key)),course);const v=JSON.parse(win.localStorage.getItem(passportKey));if(v)foreign=readPassport(v).courses;}catch(_){}
 const initialUrl=new win.URL(win.location.href),incomingRole=initialUrl.searchParams.get('goalRole'),incomingLevel=initialUrl.searchParams.get('goalLevel'),incomingAt=Number(initialUrl.searchParams.get('goalAt'));
 if(data.roles.some(r=>r.id===incomingRole)&&/^[0-4]$/.test(incomingLevel||'')&&incomingAt>state.goalAt){
  state={...state,role:incomingRole,level:Number(incomingLevel),goalAt:incomingAt};
  try{win.localStorage.setItem(key,JSON.stringify(state));}catch(_){}
 }
 function carryGoal(url){
  if(state.goalAt){url.searchParams.set('goalRole',state.role);url.searchParams.set('goalLevel',String(state.level));url.searchParams.set('goalAt',String(state.goalAt));}
  return url;
 }
 doc.addEventListener('click',e=>{
  const a=e.target.closest?.('a[href]');if(!a||!state.goalAt)return;
  const url=new win.URL(a.href,win.location.href);
  const sibling=course==='dsa'?'/system-design-notes/index.html':'/data-structures-algorithms-notes/index.html';
  if(url.origin===win.location.origin&&url.pathname.endsWith(sibling))a.href=carryGoal(url).href;
 });
 const el=(tag,text,cls)=>{const n=doc.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
 const link=(text,href)=>{const a=el('a',text);a.href=href;return a;};
 const btn=(text,fn)=>{const b=el('button',text,'small-button');b.type='button';b.onclick=fn;return b;};
 const label=(text,input)=>{const l=el('label',text);if(input.type==='checkbox'){l.className='growth-toggle';l.prepend(input);}else l.append(input);return l;};
 function save(){try{state=merge(JSON.parse(win.localStorage.getItem(key)),state,course);win.localStorage.setItem(key,JSON.stringify(state));win.dispatchEvent(new win.CustomEvent('course:saved'));return true;}catch(_){const s=doc.getElementById('growth-status');if(s)s.textContent='這次變更先暫存在本頁，記得匯出學習護照保存。';return false;}}
 function choose(role,level){state.role=role;state.level=level;state.goalAt=Math.max(Date.now(),state.goalAt+1);save();}
 function bundles(){const result=copy(foreign);result[course]=[win.CourseTraining.buildBundle()];return result;}
 function latest(courseId){return [...(bundles()[courseId]||[])].sort((a,b)=>Date.parse(b.exportedAt)-Date.parse(a.exportedAt))[0];}
 function projectState(courseId,project){return courseProjects(bundles()[courseId],courseId)[project]||{checkpoints:{}};}
 function stepsFor(courseId,project){
  if(courseId===course){const local=win.EngineeringData?.modules.find(m=>m.id===project);if(local)return local.checkpoints;}
  for(const b of [...(bundles()[courseId]||[])].sort((a,b)=>Date.parse(b.exportedAt)-Date.parse(a.exportedAt)))if(Array.isArray(b.inventory?.[project]))return b.inventory[project];
  return data.projectSteps?.[courseId]?.[project]||[];
 }
 function stageEvidence(){
  const all=bundles(),reports={};
  for(const c of ['dsa','sd'])reports[c]=unique((all[c]||[]).flatMap(b=>b.storage?.[c+'-growth-path-v1']?.reports||[]));
  return win.TrainingEvidence.stageEvidence(state,data,t=>projectState(t.course,t.project).checkpoints[t.step],checkpointStatus,reports);
 }
 function stageBrief(){return win.TrainingEvidence.brief(state,data,stageEvidence());}
 function taskStatus(t){const p=projectState(t.course,t.project);return t.step?checkpointStatus(p.checkpoints[t.step]):projectStatus(p.checkpoints,stepsFor(t.course,t.project).map(c=>c.id));}
 function projectLink(t){const base=t.course===course?'':t.course==='dsa'?'../data-structures-algorithms-notes/index.html':'../system-design-notes/index.html';const params=new URLSearchParams({project:t.project,projectTab:'learn'});if(t.step){params.set('projectTab','build');params.set('projectStep',t.step);}if(t.course!==course&&state.goalAt){params.set('goalRole',state.role);params.set('goalLevel',String(state.level));params.set('goalAt',String(state.goalAt));}const a=link(t.label,base+'?'+params+'#engineering-path');if(t.course===course)a.onclick=e=>{e.preventDefault();win.EngineeringPath.open(t.project,t.step?'build':'learn',t.step);};return a;}
 function openPassport(){const focus=()=>{const target=doc.getElementById('growth-passport');if(target){target.tabIndex=-1;target.scrollIntoView({block:'start'});target.focus({preventScroll:true});}};if(win.location.hash==='#learning-progress'){win.CourseTraining.route(doc.getElementById('learning-progress'),null);win.requestAnimationFrame(focus);}else{win.addEventListener('hashchange',()=>win.requestAnimationFrame(focus),{once:true});win.location.hash='learning-progress';}}
 function mountPath(host,opts){
  const box=el('section',null,'growth-path');box.id='growth-role-path';
  const heading=el('div',null,'growth-heading');heading.append(el('h3','你的工程成長路徑'),el('p','選一個工程目標，從下面的實作作品開始。','training-small'));box.append(heading);
  const selectors=el('div',null,'growth-selectors'),role=el('select'),level=el('select');role.id='growth-role';level.id='growth-level';
  for(const r of data.roles){const o=el('option',r.title);o.value=r.id;role.append(o);}role.value=state.role;
  data.levels.forEach((text,i)=>{const o=el('option',text);o.value=String(i);level.append(o);});level.value=String(state.level);
  const update=()=>{const focused=doc.activeElement?.id;choose(role.value,Number(level.value));const next=make();box.replaceWith(next);if(focused==='growth-role'||focused==='growth-level')doc.getElementById(focused)?.focus({preventScroll:true});};
  role.onchange=update;level.onchange=update;selectors.append(label('工程方向',role),label('練習階段',level));box.append(selectors);
  const stage=data.stages(state.role)[state.level];box.append(el('h4',stage.title),el('p',stage.focus+'。'+stage.scope));
  const list=el('ol',null,'growth-tasks');for(const t of stage.tasks){const li=el('li'),status=taskStatus(t);li.append(projectLink(t),el('span',(t.course==='dsa'?'演算法':'系統設計')+' · '+status.label,'training-small'));list.append(li);}box.append(list);
  const evidence=stageEvidence(),criteria=el('details'),summary=el('summary','階段驗收 · '+evidence.reviewed+' / '+evidence.total+' 份作品'),ul=el('ul');
  criteria.dataset.stageEvidence='true';
  const verdict=el('p',evidence.ready?'本階段成果已齊備':'已交付 '+evidence.submitted+' 份，'+evidence.reviewed+' 份通過評審。');verdict.dataset.stageReady=String(evidence.ready);criteria.append(summary,verdict);
  stage.criteria.forEach(s=>ul.append(el('li',s)));criteria.append(ul);
  if(evidence.tests.length){const checks=el('ul',null,'growth-evidence-tests');for(const test of evidence.tests){const li=el('li');li.dataset.evidenceStage=test.stage;li.dataset.evidencePassed=String(test.passed);const info=el('div',null,'growth-evidence-info');info.append(el('span',test.project.replace('capstone-','')+' · '+test.label));const missing=(test.missing||[]).filter(name=>!(test.report?.checks||[]).some(check=>check.name===name));if(test.attempted&&missing.length){const detail=el('details',null,'growth-evidence-missing'),names=el('ul');detail.append(el('summary','缺少 '+missing.length+' 項測試'));for(const name of missing)names.append(el('li',name));detail.append(names);info.append(detail);}li.append(info,el('strong',test.passed?'通過':test.future?'檢查報告日期':test.attempted?'需修正':'待執行'));checks.append(li);}criteria.append(checks,el('p','自己的實作測試：'+evidence.testsPassed+' / '+evidence.tests.length+'。從「我的進展」匯入專案結果。','training-small'));}
  criteria.append(el('p','隔週回顧：'+evidence.revisited+' / '+evidence.total+' 份作品。','training-small'));box.append(criteria);
  const reading=el('details');reading.append(el('summary','需要補的原理'));const refs=el('div',null,'growth-links');for(const n of stage.read[course]){const chapter=opts.meta.find(ch=>Number(ch.number)===n);if(chapter)refs.append(link(chapter.short,'#'+chapter.topics[0].id));}reading.append(refs);const sources=el('div',null,'growth-links');for(const s of data.sources)sources.append(link(s.title,s.url));reading.append(sources);box.append(reading);
  const actions=el('div',null,'training-actions');const interview=btn('練習技術深談',()=>win.EngineeringPath.open('career','practice'));interview.dataset.growthInterview='true';const passportLink=link('兩課學習護照','#learning-progress');passportLink.onclick=e=>{e.preventDefault();openPassport();};actions.append(interview,passportLink,btn('下載階段任務',()=>download('engineering-stage.md',stageBrief(),'text/markdown')));if(state.level>=3){const a=link('演練跨團隊決策',(course==='sd'?'':'../system-design-notes/index.html')+'#principal-lab');actions.append(a);}box.append(actions);
  const guideTemplate=doc.getElementById('career-specializations-template');
  if(guideTemplate){
   const guide=el('details',null,'growth-specializations'),body=el('div',null,'eng-lesson growth-guide');guide.id='growth-specializations';
   body.append(guideTemplate.content.cloneNode(true));body.querySelector('nav')?.classList.add('growth-links');
   body.addEventListener('click',event=>{
    const anchor=event.target.closest('a[href^="#"]');if(!anchor||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||event.button>0)return;
    const target=body.querySelector(anchor.getAttribute('href'));if(!target)return;
    event.preventDefault();target.tabIndex=-1;target.scrollIntoView({block:'start'});target.focus({preventScroll:true});
   });
   guide.append(el('summary','選擇深入領域'),body);box.append(guide);
  }
  for(const track of data.advancedFor(state.role,state.level)){
   const section=el('details',null,'growth-curriculum');section.dataset.growthTrack=track.id;section.open=track.id==='frontier'?state.role==='research'&&state.level>=2:track.id==='leadership'?state.level>=3:state.level===4;
   const progress=trackProgress(track,unit=>projectState(unit.course,unit.project).checkpoints[unit.step]);
   const summary=el('summary');summary.append(el('strong',track.title),el('span',(track.id==='leadership'?progress.solo+' / '+progress.total+' 題完成獨練 · ':'')+progress.reviewed+' / '+progress.total+' 份作品通過評審','training-small'));section.append(summary);
   const meter=el('progress');meter.max=progress.total;meter.value=progress.reviewed;meter.setAttribute('aria-label',track.title+' 作品評審進度');section.append(meter,el('p',track.description));
   const units=el('ol',null,'growth-curriculum-units');for(const {unit,status,solo}of progress.rows){const row=el('li');row.dataset.curriculumProject=unit.project;row.dataset.curriculumStep=unit.step;row.append(projectLink(unit),el('span',solo&&status.kind==='new'?'獨練完成':status.label,'training-small'));units.append(row);}section.append(units);box.append(section);
  }
  function make(){const temp=el('div');mountPath(temp,opts);return temp.firstElementChild;}
  host.prepend(box);
 }
 function practicePool(training){
  const pool=win.CoursePractice.questions.filter(q=>win.TrainingCore.matchesTrack(q,course,training.settings.track));
  if(!state.goalAt)return pool;
  const chapters=data.stages(state.role)[state.level].read[course],now=Date.now();
  return pool.filter(q=>chapters.includes(Number(q.chapter.slice(-2)))||training.cards[q.id]?.due<=now);
 }
 function goalWork(training){
  const assessment=win.TransferAssessment?.snapshot?.(),active=assessment?.sessions?.[assessment.active];
  if(active&&active.cursor<active.tasks.length)return {course,kind:'practice',assessment:'mixed',label:'混合驗收 · 第 '+(active.cursor+1)+' / '+active.tasks.length+' 題',reason:'接著完成上次的獨立作答，草稿已保留。'};
  const due=win.TransferAssessment?.metrics?.().due||0;
  if(due)return {course,kind:'review',assessment:'mixed',label:'陌生題新變式',reason:due+' 項能力到了重測時間，這次會換一組條件。'};
  if(!state.goalAt)return null;
  const pool=win.CoursePractice.questions.filter(q=>win.TrainingCore.matchesTrack(q,course,training.settings.track));
  if(win.TrainingCore.summary(pool,training,Date.now()).due)return null;
  return goalNext(state,data,unit=>projectState(unit.course,unit.project).checkpoints[unit.step],Date.now(),stepsFor);
 }
 function openGoalWork(unit){
  if(unit.assessment){win.TransferLab.openAssessment(unit.assessment,{startDue:unit.kind==='review'});return;}
  if(unit.course===course)win.EngineeringPath.open(unit.project,'build',unit.step);
  else win.location.href=projectLink(unit).href;
 }
 function daily(opts){
  const pool=opts.data.questions.filter(q=>win.TrainingCore.matchesTrack(q,course,opts.state.settings.track));
  const plan=followup(opts.state,pool,data.followups);
  const ongoing=opts.state.session&&opts.state.session.cursor<opts.state.session.ids.length&&opts.state.session.ids.every(id=>pool.some(q=>q.id===id));
  const candidate=goalWork(opts.state);
  const goal=candidate?.assessment?candidate:!ongoing&&!plan?candidate:null;
  if(goal){
   doc.getElementById('training-plan-title').textContent=data.levels[state.level]+' · '+goal.label;
   doc.getElementById('training-plan-copy').textContent=goal.reason+(opts.state.settings.minutes===5?' 今天先推進一個判斷就好，草稿都會留著。':'');
   doc.getElementById('training-start').textContent=({practice:'繼續',revise:'修訂',review:'回顧',draft:'繼續',new:'開始'}[goal.kind]||'開始')+' '+data.levels[state.level]+' 訓練';
   return goal;
  }
  if(!plan&&!ongoing&&!win.TrainingCore.select(practicePool(opts.state),opts.state,{mode:'daily',track:opts.state.settings.track},Date.now()).length){
   const work=win.TrainingCore.recommendWork(win.LearningPath.catalogue(),opts.state,pool);
   if(work){doc.getElementById('training-plan-title').textContent=work.title;doc.getElementById('training-plan-copy').textContent=work.reason;doc.getElementById('training-start').textContent='開始今天的實作';}
  }
  if(!plan||ongoing)return plan;
  const title=doc.getElementById('training-plan-title'),desc=doc.getElementById('training-plan-copy');
  if(title)title.textContent=plan.delayed?'一週過去了，換個條件再試一次':'把剛才卡住的地方解開';
  if(desc)desc.textContent=plan.origin.skill+'：'+plan.feedback;
  const b=doc.getElementById('training-start');if(b)b.textContent='練一題新情境';
  return plan;
 }
 function next(training){const pool=win.CoursePractice.questions.filter(q=>win.TrainingCore.matchesTrack(q,course,training.settings.track));return followup(training,pool,data.followups);}
 function download(name,content,type){const a=link('',win.URL.createObjectURL(new win.Blob([content],{type})));a.download=name;a.click();setTimeout(()=>win.URL.revokeObjectURL(a.href),1500);}
 function passport(){return {format:'course-learning-passport',version:1,exportedAt:new Date().toISOString(),goal:{role:state.role,level:state.level,minutes:win.CourseTraining.snapshot().settings.minutes},courses:bundles()};}
 function mountProgress(host){
  doc.getElementById('growth-passport')?.remove();const box=el('section',null,'growth-passport');box.id='growth-passport';box.append(el('h3','兩課學習護照'));
  const grid=el('div',null,'growth-course-grid');
  for(const courseId of ['dsa','sd']){const b=latest(courseId),card=el('section'),title=courseId==='dsa'?'資料結構與演算法':'系統設計';card.append(el('h4',title));if(b){const s=trends(b.training);card.append(el('p',s.practiced+' 題練習 · '+s.retained+' 題間隔複習通過'));const comparison=el('p',null,'training-small');comparison.textContent='本週獨立答對 '+s.current.independent+' / '+s.current.attempts+' 次；上週 '+s.previous.independent+' / '+s.previous.attempts+' 次。';card.append(comparison);
    const retention=win.TrainingEvidence.retention(b.training),memory=el('div',null,'growth-retention');memory.dataset.retention=courseId;
    for(const [name,check] of [['間隔 7 天',retention.week],['間隔 28 天',retention.month]])memory.append(el('p',name+'獨立重做 '+check.passed+' / '+check.tested+' 題'+(check.due.length?' · '+check.due.length+' 題待驗收':check.eligible?'':' · 尚未到期'),'training-small'));
    memory.append(el('p',retention.transferredSkills+' 項技能已在不同題目獨立解出。','training-small'));
    const due=[...new Set([...retention.month.due,...retention.week.due])];
    if(courseId===course&&due.length)memory.append(btn('閉卷重做到期題',()=>win.CourseTraining.startQuestions(due,'lesson')));
    card.append(memory);if(courseId!==course)card.append(el('p','匯入於 '+new Date(b.exportedAt).toLocaleString('zh-TW'),'training-small'));}else card.append(el('p','匯出另一套教材的護照，就能帶回來一起合併。','training-small'));if(courseId!==course)card.append(link('開啟這套教材的進展',(courseId==='dsa'?'../data-structures-algorithms-notes/index.html':'../system-design-notes/index.html')+'#learning-progress'));grid.append(card);}box.append(grid);
  const actions=el('div',null,'training-actions'),output=el('p');output.id='growth-status';output.setAttribute('role','status');
  actions.append(btn('匯出兩課護照',()=>{download('engineering-learning-passport.json',JSON.stringify(passport(),null,2),'application/json');output.textContent='已匯出兩課的進度、筆記、草稿、作品與共同目標。';}));
  const file=el('input');file.type='file';file.accept='.json,application/json';file.id='growth-passport-file';const upload=label('匯入護照',file);upload.className='growth-upload';actions.append(upload);
  actions.append(btn('下載作品總覽',()=>download('engineering-evidence.md',exportMarkdown(),'text/markdown')));box.append(actions,output);
  const preview=el('div');preview.hidden=true;box.append(preview);
  file.onchange=async()=>{const f=file.files[0];file.value='';if(!f)return;try{
   const p=readPassport(JSON.parse(await f.text()));preview.replaceChildren();preview.hidden=false;
   const names=['dsa','sd'].filter(c=>p.courses[c].length).map(c=>c==='dsa'?'演算法':'系統設計');output.textContent='護照包含：'+names.join('、')+'。';
   const hasGoal=data.roles.some(r=>r.id===p.goal.role)&&Number.isInteger(p.goal.level)&&p.goal.level>=0&&p.goal.level<5,hasMinutes=[5,15,30].includes(p.goal.minutes);
   const goal=el('input');goal.type='checkbox';goal.checked=hasGoal||hasMinutes;goal.disabled=!goal.checked;
   if(hasGoal)preview.append(el('p','護照目標：'+data.roles.find(r=>r.id===p.goal.role).title+' · '+data.levels[p.goal.level]+(hasMinutes?'，每天 '+p.goal.minutes+' 分鐘':'')+'。'));
   preview.append(label('套用護照的工程方向與每日時間',goal));
   const actionRow=el('div',null,'training-actions');actionRow.append(btn('合併學習護照',()=>{
    try{
     const mergedForeign=copy(foreign);for(const c of ['dsa','sd'])if(c!==course)mergedForeign[c]=unique([...(foreign[c]||[]),...p.courses[c]]);
     let local=win.CourseTraining.buildBundle();for(const b of p.courses[course])local=win.CourseTraining.mergeBundle(local,b);
     let localGrowth=merge(state,local.storage[key],course);
     if(goal.checked){if(hasGoal){localGrowth.role=p.goal.role;localGrowth.level=p.goal.level;localGrowth.goalAt=Date.now();}if(hasMinutes)local.training.settings.minutes=p.goal.minutes;}
     local.storage[key]=localGrowth;
     const cache={format:'course-learning-passport',version:1,courses:mergedForeign};win.localStorage.setItem(passportKey,JSON.stringify(cache));foreign=mergedForeign;
     win.CourseTraining.applyBundle(local);
    }catch(error){output.textContent='合併未完成：'+error.message;}
   }),btn('取消',()=>{preview.hidden=true;output.textContent='已取消匯入。';}));actionRow.firstElementChild.className='button primary';preview.append(actionRow);
  }catch(error){preview.hidden=true;output.textContent=error.message;}};
  const reportSection=el('details');reportSection.append(el('summary','匯入實作測試結果'));
  const input=el('input');input.type='file';input.accept='.json,application/json';input.id='growth-report-file';reportSection.append(el('p','在專案驗收命令加上 --report result.json，再選取產生的結果檔。','training-small'),label('測試結果 JSON',input));
  const reports=el('div');reports.id='growth-reports';
  function renderReports(){reports.replaceChildren();for(const r of [...state.reports].reverse()){const detail=el('details'),mode={learner:'自己的實作',starter:'起始程式',reference:'參考實作'}[r.implementation]||'自己的實作（'+r.implementation+'）',release=releaseSummary(r);detail.append(el('summary',r.project+(r.stage?' / '+r.stage:'')+' · '+mode+' · '+(r.passed?'測試通過':'仍有失敗')+(release?' · '+release.split('。')[0]:'')));if(release)detail.append(el('p',release));detail.append(el('p','匯入的測試結果 · '+r.checks.filter(c=>c.passed).length+' / '+r.checks.length+' 項 · seed '+r.seed,'training-small'));const list=el('ul');for(const c of r.checks)list.append(el('li',(c.passed?'通過：':'失敗：')+c.name+(c.detail?' — '+(typeof c.detail==='string'?c.detail:JSON.stringify(c.detail)):'')));detail.append(list);if(r.metrics)detail.append(el('pre',JSON.stringify(r.metrics,null,2)));reports.append(detail);}}
  input.onchange=async()=>{const f=input.files[0];input.value='';if(!f)return;try{const report=parseReport(JSON.parse(await f.text()),course);state.reports=unique([...state.reports,report]);save();renderReports();output.textContent='已匯入 '+report.project+' 的測試結果。';}catch(error){output.textContent=error.message;}};renderReports();reportSection.append(reports);box.append(reportSection);
  host.append(box);
 }
 function exportMarkdown(){
  const lines=['# 工程學習與作品','',data.roles.find(r=>r.id===state.role).title+' · '+data.levels[state.level]+' 練習路徑','',stageBrief(),''],all=bundles();
  for(const c of ['dsa','sd']){
   const b=latest(c);if(!b)continue;
   const stats=trends(b.training);lines.push('## '+(c==='dsa'?'資料結構與演算法':'系統設計'),'',stats.practiced+' 題練習；'+stats.retained+' 題間隔複習通過。','');
   for(const [id,p]of Object.entries(courseProjects(all[c],c)))for(const [step,row]of Object.entries(p.checkpoints)){
    if(!row.artifact)continue;
    lines.push('### '+id+' / '+step,'',checkpointStatus(row).label,'',row.artifact,'');
    for(const f of row.feedback||[]){
     const current=f.artifact===row.artifact&&f.submittedAt===row.completedAt;
     lines.push('評審 '+f.reviewer+(current?'':'（先前版本）')+'：'+f.comment,'');
    }
    for(const revisit of row.revisits||[])lines.push('隔週回顧：'+new Date(revisit.at).toLocaleDateString('zh-TW'),'',revisit.text,'');
   }
   const reports=unique(all[c].flatMap(bundle=>bundle.storage?.[c+'-growth-path-v1']?.reports||[]));
   for(const r of reports){lines.push('測試結果：'+r.project+(r.stage?' / '+r.stage:'')+' / '+r.implementation+' / '+(r.passed?'通過':'失敗')+' / '+r.checks.filter(check=>check.passed).length+'/'+r.checks.length+' 項 / seed '+r.seed,'');const release=releaseSummary(r);if(release)lines.push(release,'');}
  }
  return lines.join('\n');
 }
 win.addEventListener('storage',e=>{if(e.key===key&&e.newValue){try{state=merge(state,JSON.parse(e.newValue),course);}catch(_){}}});
 return {storageKey:key,snapshot:()=>copy(state),merge:(a,b)=>merge(a,b,course),mountPath,mountProgress,daily,next,stageEvidence,stageBrief,goalWork,openGoalWork,practicePool,passport,exportMarkdown,activities:()=>[],searchEntries:()=>[{id:'learning-path',chapter:'工程成長',title:'工程方向與能力證據',text:'Junior Mid Senior Staff Principal SWE ML research 跨課程 學習護照 成果 評審',keywords:'職涯 研究工程 成長',nodes:[],href:'#learning-path',activate:()=>{win.location.hash='learning-path';}}]};
}
return {DAY,initial,restore,merge,followup,trends,checkpointStatus,projectStatus,courseProjects,goalUnits,activePractice,soloCompletedAt,goalNext,principalNext,trackProgress,readPassport,releaseSummary,parseReport,mountApp};
});

/* Navigation adapters for advanced learning content. */
(function(root){
'use strict';
const text=html=>String(html||'').replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim();
function destination(pane,parameters){const url=new URL(root.location.href);url.hash=pane;for(const key of ['principalModule','principalCase','principalStage','transfer'])url.searchParams.delete(key);for(const [key,value] of Object.entries(parameters))url.searchParams.set(key,value);return url.href;}
function go(pane,activate){activate();if(root.location.hash==='#'+pane)root.CourseTraining?.route(root.document.getElementById(pane),null);else root.location.hash=pane;}
function searchEntries(){
const result=[];
for(const module of root.PrincipalData?.modules||[])result.push({id:'principal-lab',chapter:'Principal Engineer',title:module.title,text:text(module.lessonHtml)+' '+(module.exercise?.prompt||''),keywords:'RFC Principal Staff 架構 技術決策 '+(module.phase||''),nodes:[],href:destination('principal-lab',{principalModule:module.id}),activate:()=>go('principal-lab',()=>root.PrincipalLab.open({moduleId:module.id,tab:'learn'}))});
for(const scenario of root.PrincipalData?.cases||[])result.push({id:'principal-lab',chapter:'工程決策演練',title:scenario.title,text:text(scenario.brief)+' '+scenario.stages.map(s=>text(s.brief||s.context||s.prompt||s.title)).join(' '),keywords:'需求變動 決策 成本 事故 Principal',nodes:[],href:destination('principal-lab',{principalCase:scenario.id}),activate:()=>go('principal-lab',()=>root.PrincipalLab.open({caseId:scenario.id,tab:'cases'}))});
const families=root.TransferLab?.families||[];
for(const family of Array.isArray(families)?families:Object.values(families))result.push({id:'transfer-lab',chapter:'陌生題挑戰',title:family.title||family.name||family.id,text:[family.skill,family.description,family.chapter,family.kind].filter(Boolean).join(' '),keywords:'反例 變式 推理 測試 '+(family.id||''),nodes:[],href:destination('transfer-lab',{transfer:family.id}),activate:()=>go('transfer-lab',()=>root.TransferLab.open(family.id))});
result.push(...(root.EngineeringPath?.searchEntries?.()||[]),...(root.GrowthPath?.searchEntries?.()||[]));
return result;
}
root.CourseExtensions={searchEntries};
})(window);

/* Practice, review, notebook and engineering portfolio UI. */
(function () {
  'use strict';
  const core = window.TrainingCore, data = window.CoursePractice, hub = document.getElementById('learning-hub');
  if (!core || !data || !hub) return;
  const $ = id => document.getElementById(id);
  const questions = data.questions, byQuestion = new Map(questions.map(q => [q.id, q]));
  const meta = JSON.parse($('course-meta').textContent);
  const storageKey = data.course + '-training-v1';
  const workshopStorageKey = data.course === 'dsa' ? 'dsa-code-arena-v1' : 'sd-design-studio-v1';
  const readerStorageKey = data.course === 'sd' ? 'system-design-textbook-v1' : 'dsa-course-state-v1';
  let state = core.initial(data.course), workshopMounted = false, activePane = 'learning-today';
  let restoreCandidate = null, activeLesson = null;
  const extensionModules = () => [window.RecallPractice, window.TransferLab || window.PrincipalLab, window.EngineeringPath, window.GrowthPath].filter(Boolean);
  const extraStorageKeys = () => extensionModules().map(m => m.storageKey).filter(Boolean);
  function el(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined && text !== null) node.textContent = text;
    if (className) node.className = className;
    return node;
  }
  function button(text, action, className) {
    const node = el('button', text, className || 'button secondary');
    node.type = 'button'; node.addEventListener('click', action); return node;
  }
  function link(text, id) { const node = el('a', text); node.href = '#' + id; return node; }
  function storageMessage(text) {
    $('training-storage-status').hidden = !text; $('training-storage-status').textContent = text || '';
  }
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved) state = core.restore(JSON.parse(saved), data.course, questions);
  } catch (error) { storageMessage('這次先幫你把進度留在目前頁面，記得等一下到「我的進展」匯出備份。' + (error instanceof SyntaxError ? '（原本存下來的進度檔格式有誤，所以沒有自動載入。）' : '')); }
  function save() {
    try { localStorage.setItem(storageKey, JSON.stringify(state)); window.dispatchEvent(new CustomEvent('course:saved')); storageMessage(''); return true; }
    catch (_) { storageMessage('瀏覽器目前存不進這次的進度，請到「我的進展」匯出檔案，才不會遺失作答跟筆記。'); return false; }
  }
  function formatDue(time) {
    const diff = time - Date.now();
    if (diff <= 0) return '現在';
    if (diff < 3600000) return Math.ceil(diff / 60000) + ' 分鐘後';
    const days = Math.ceil(diff / core.DAY);
    return days === 1 ? '明天' : days + ' 天後';
  }
  function metric(label, value) {
    const item = el('div', null, 'training-metric'); item.append(el('strong', value), el('span', label)); return item;
  }
  function setHash(id) {
    if (location.hash === '#' + id) route($(id), null);
    else location.hash = id;
  }

  function catalogue() { return window.LearningPath?.catalogue?.() || []; }
  function openWork(id) {
    if(id.startsWith('principal-') && window.PrincipalData && window.PrincipalLab){
      for(const scenario of window.PrincipalData.cases) for(const stage of scenario.stages) {
        if(id === 'principal-'+scenario.id+'-'+stage.id) {
          window.PrincipalLab.open({caseId:scenario.id,stageId:stage.id,tab:'cases'});
          setHash('principal-lab'); return true;
        }
      }
      return false;
    }
    const architecture = id.startsWith('architecture-'), changing = location.hash !== '#engineering-workshop';
    const accepted = data.course === 'dsa' ? window.CodeArena?.open(id) :
      window.DesignStudio?.open(id.replace(/^(design|architecture)-/, ''));
    if (accepted === false) return false;
    const jump = () => requestAnimationFrame(() => document.querySelector('[data-ds-jump="architecture"]')?.click());
    if (architecture && changing) window.addEventListener('hashchange', jump, {once:true});
    setHash('engineering-workshop');
    if (architecture && !changing) jump();
    if (!architecture) $('engineering-workshop').scrollIntoView({block:'start'});
    return true;
  }
  function renderWorkRecommendation() {
    const next = core.recommendWork(catalogue(), state, questions);
    if (!next) return;
    $('training-next-title').textContent = next.title;
    $('training-next-copy').textContent = next.reason;
    const action = document.querySelector('.training-workshop-link');
    action.textContent = (state.work[next.id] ? '繼續實作' : '開始實作') + ' · ' + (next.minutes || 20) + ' 分鐘';
    action.dataset.workId = next.id;
    action.onclick = event => {event.preventDefault(); openWork(next.id);};
  }
  function renderEvidence() {
    const tasks = catalogue(), evidence = core.workEvidence(state, tasks);
    const finalMetric = tasks.some(task => task.transferOf)
      ? metric('延伸題獨立通過', evidence.transferred)
      : metric('提示後獨立完成', evidence.assistedToIndependent);
    $('training-evidence-metrics').replaceChildren(metric('曾獨立通過', evidence.independent),
      metric('一週後再次通過', evidence.revisited), finalMetric);
    const body = $('training-evidence-list');
    const rows = evidence.rows.filter(row => row.independent).sort((a,b)=>b.lastIndependent-a.lastIndependent);
    if (!rows.length) {
      body.replaceChildren(el('p', '完成第一個實作後，這裡就會顯示你獨立通過和隔週重練的成果。','training-small'));
      return;
    }
    body.replaceChildren(...rows.map(row => {
      const item=el('div',null,'training-evidence-row'), info=el('div');
      info.append(el('strong',row.title));
      const milestones=['首次獨立通過 '+new Date(row.firstIndependent).toLocaleDateString('zh-TW')];
      if(row.firstAssisted<row.firstIndependent)milestones.push('從提示走到獨立完成');
      if(row.revisited)milestones.push('一週後再次通過');
      if(row.transferred)milestones.push('完成延伸題');
      info.append(el('p',milestones.join(' · '),'training-small'));
      if(!row.latest.passed || row.latest.assisted)info.append(el('span',row.latest.passed?'最新一次使用了提示':'最新解法仍有案例要修正','training-small'));
      const action=button('再挑戰',()=>openWork(row.id),'small-button');action.dataset.workId=row.id;
      item.append(info,action);return item;
    }));
  }
  function unfinished(s) { return !!s && s.cursor < s.ids.length; }
  function sessionFits(s) { return !!s && s.ids.every(id=>core.matchesTrack(byQuestion.get(id),data.course,state.settings.track)); }
  function pauseCurrent() {
    const s = state.session;
    if (unfinished(s) && (s.cursor > 0 || Object.keys(s.answers).length || s.draft?.response || s.draft?.hint || s.draft?.confidence === 'sure')) state.pausedSessions.push(s);
  }
  function resumePaused(index) {
    const saved = state.pausedSessions.splice(index, 1)[0];
    if (!saved) return;
    pauseCurrent(); state.session = saved; save(); renderDashboard();
    setHash('practice-session'); renderPractice();
    $('practice-session').scrollIntoView({block: 'start'}); $('practice-session').focus({preventScroll: true});
  }
  function start(mode, chapter, resume, lesson) {
    if (!(resume && unfinished(state.session) && sessionFits(state.session))) {
      const ids = core.select(questions, state, {mode: mode, chapter: chapter, lesson: lesson, track: chapter ? 'all' : state.settings.track}, Date.now());
      pauseCurrent();
      state.session = {ids: ids, cursor: 0, mode: mode || 'daily', started: Date.now(), answers: {}};
      save(); renderDashboard();
    }
    setHash('practice-session'); renderPractice();
    $('practice-session').scrollIntoView({block: 'start'}); $('practice-session').focus({preventScroll: true});
  }
  function startQuestions(ids, mode = 'lesson') {
    const valid = [...new Set(ids)].filter(id => byQuestion.has(id));
    if (!valid.length) return;
    pauseCurrent(); state.session = {ids: valid, cursor: 0, mode, started: Date.now(), answers: {}};
    save(); renderDashboard(); setHash('practice-session'); renderPractice();
  }
  function startDaily() {
    const goal = window.GrowthPath?.goalWork(state);
    if (goal?.assessment) { window.GrowthPath.openGoalWork(goal); return; }
    if (unfinished(state.session) && sessionFits(state.session)) { start('daily', null, true); return; }
    const followup = window.GrowthPath?.next(state);
    if (followup) { startQuestions([followup.question.id], 'transfer-repair'); return; }
    if (goal) { window.GrowthPath.openGoalWork(goal); return; }
    const pending = core.select(window.GrowthPath?.practicePool(state) || questions, state, {mode:'daily', track:state.settings.track}, Date.now());
    if (!pending.length) {
      const next = core.recommendWork(catalogue(), state, questions);
      if (next) { openWork(next.id); return; }
    }
    startQuestions(pending, 'daily');
  }
  function advancedActivity() {
    const events=[];
    const recall=window.RecallPractice?.snapshot?.();
    for(const [id,lesson] of Object.entries(recall?.lessons||{}))for(const review of lesson.reviews||[])events.push({id:'recall-'+id,when:review.when});
    for(const attempt of window.TransferLab?.snapshot?.().attempts||[])events.push({id:'transfer-'+attempt.family,when:attempt.at});
    for(const event of state.workHistory||[])if(event.id.startsWith('principal-'))events.push({id:event.id,when:event.when});
    events.push(...(window.EngineeringPath?.activities?.() || []));
    return events;
  }
  function renderGrowth() {
    const container = $('training-growth'); if (!container) return;
    const recall = window.RecallPractice?.summary() || {due:0, written:0};
    const first = el('section'), second = el('section');
    first.append(el('h3','把原理說清楚'),el('p',recall.due ? recall.due+' 個閉卷練習到期' : '試著用自己的話走一遍推理、改變條件或找反例，檢查這次到底學會了多少。'));
    const recallLink=link(recall.due?'回顧到期單元':'開始閉卷回想','recall-practice');
    recallLink.onclick=event=>{event.preventDefault();window.RecallPractice?.open();}; first.append(recallLink);
    const dsa=data.course==='dsa';
    const revisit=window.PrincipalLab?.progress?.().due||[];
    second.append(el('h3',dsa?'陌生題與工程實作':'Principal Engineer'),el('p',dsa?'自己構造反例、抓出程式毛病，完成能真正跑起來的工程專題。':'在成本、線上事故與需求變動的夾擊下，寫出一份經得起審閱的技術決策。'),link(dsa?'挑戰陌生題':'進入進階課程',dsa?'transfer-lab':'principal-lab'));
    if(revisit.length){const resume=link('回顧 '+revisit[0].title,'principal-lab');resume.onclick=event=>{event.preventDefault();window.PrincipalLab.open({caseId:revisit[0].id,tab:'cases'});setHash('principal-lab');};second.replaceChildren(el('h3','Principal Engineer'),el('p',revisit.length+' 個決策案例到期回顧'),resume);}
    container.replaceChildren(first,second);
    window.EngineeringPath?.recommendation(container);
  }
  function renderDashboard() {
    const now = Date.now(), pool = questions.filter(q => core.matchesTrack(q,data.course,state.settings.track)), summary = core.summary(pool, state, now);
    const ids = new Set(pool.map(q=>q.id));
    const workIds = new Set(catalogue().filter(item=>core.matchesTrack(item,data.course,state.settings.track)).map(item=>item.id));
    const learned = core.workEvidence(state,catalogue(),now).rows.filter(row=>row.independent && (workIds.has(row.id)||workIds.has(row.id.replace(/^architecture-/,'design-')))).length;
    window.LearningPath?.recommend($('training-recommendation'), {data, meta, state, start, startQuestions, openWork});
    renderGrowth();
    $('training-day').textContent = new Date().toLocaleDateString('zh-TW', {month: 'long', day: 'numeric', weekday: 'short'});
    $('training-metrics').replaceChildren(metric('到期複習', summary.due), metric('練過的題目', summary.practiced + ' / ' + pool.length), metric('曾獨立通過實作', learned));
    const ongoing = unfinished(state.session) && sessionFits(state.session);
    $('training-plan-title').textContent = ongoing ? '繼續完成這一組' : summary.due ? '把上次學過的觀念再解一次' : '先從一小組題目開始';
    $('training-plan-copy').textContent = ongoing ? '你已經完成 ' + state.session.cursor + ' / ' + state.session.ids.length + ' 題，之前的答案與草稿都還留著。' : summary.repair ? '先回頭補上之前卡住的觀念，再穿插新的應用題；每一題都有推導和對應單元。' : '作答完先看推導，再回互動實驗驗證；到複習時間的題目會優先跳出來。';
    $('training-start').textContent = ongoing ? '繼續這一組' : '開始今天的訓練';
    $('training-minutes').value = String(state.settings.minutes); $('training-track').value = state.settings.track;
    const future = pool.map(q=>state.cards[q.id]).filter(c => c && c.due > now).sort((a, b) => a.due - b.due);
    $('training-next-review').textContent = summary.due ? summary.due + ' 題已到複習時間。' : future.length ? '下一次複習：' + formatDue(future[0].due) + '。' : '做完第一組題目，系統就會幫你排好下次複習時間。';
    const paused = $('training-paused');
    if (paused) {
      const otherTrack=unfinished(state.session)&&!sessionFits(state.session);
      paused.hidden = !state.pausedSessions.length && !otherTrack;
      const modes = {daily:'每日訓練', diagnostic:'能力診斷', wrong:'錯題複習', due:'到期複習'};
      $('training-paused-list').replaceChildren(...state.pausedSessions.map((s, index) => {
        const row = el('div', null, 'training-weak-row');
        const q = byQuestion.get(s.ids[s.cursor]);
        const title = modes[s.mode] || meta.find(c => c.id === q?.chapter)?.short || '章節練習';
        const info = el('div'); info.append(el('strong', title), el('div', (s.cursor + 1) + ' / ' + s.ids.length + ' · ' + (q?.skill || ''), 'training-small'));
        row.append(info, button('繼續', () => resumePaused(index), 'small-button')); return row;
      }));
      if(otherTrack){
        const row=el('div',null,'training-weak-row'),info=el('div'),q=byQuestion.get(state.session.ids[state.session.cursor]);
        info.append(el('strong','上一組練習'),el('span',q?.skill||'','training-small'));
        row.append(info,button('繼續上一組',()=>{setHash('practice-session');renderPractice();},'small-button'));
        $('training-paused-list').prepend(row);
      }
    }
    const week = [], advancedEvents=advancedActivity();
    for (let i = 6; i >= 0; i--) {
      const date = new Date(now); date.setDate(date.getDate() - i);
      const key = core.dayKey(date.getTime());
      const count = new Set(state.history.filter(h => ids.has(h.id) && core.dayKey(h.when) === key).map(h=>h.id)).size;
      const work = new Set((state.workHistory || []).filter(w => (workIds.has(w.id)||workIds.has(w.id.replace(/^architecture-/,'design-'))) && core.dayKey(w.when) === key).map(w=>w.id)).size;
      const reflection=new Set(advancedEvents.filter(e=>core.dayKey(e.when)===key).map(e=>e.id)).size;
      const cell = el('div', null, 'training-day-cell');
      cell.setAttribute('aria-label', date.toLocaleDateString('zh-TW') + '，' + count + ' 道題目，' + work + ' 個工程練習，' + reflection + ' 個回想與進階挑戰');
      const bar = el('div', null, 'training-day-bar'); bar.style.setProperty('--activity', String(Math.min(100, (count + work + reflection) * 12.5)) + '%');
      cell.append(el('span', ['日', '一', '二', '三', '四', '五', '六'][date.getDay()]), bar, el('strong', count + work + reflection)); week.push(cell);
    }
    $('training-week').replaceChildren(...week);
    renderWorkRecommendation();
    const weak = pool.filter(q => state.cards[q.id]?.lastScore === 0).sort((a, b) => (state.cards[b.id].confidence === 'sure') - (state.cards[a.id].confidence === 'sure') || state.cards[a.id].due - state.cards[b.id].due).slice(0, 3);
    $('training-weak').replaceChildren(...(weak.length ? weak.map(q => {
      const row = el('div', null, 'training-weak-row');
      row.append(link(q.skill, q.lesson), button('再練', () => start('wrong', q.chapter), 'small-button'));
      return row;
    }) : [el('p', summary.practiced ? '目前沒有卡住待修正的題目，去挑個工程挑戰，把學到的方法串成完整設計吧。' : '先做一次能力診斷，就能找出最值得優先補強的地方。', 'training-small')]));
    window.GrowthPath?.daily({data,meta,state,start,startQuestions,openWork});
  }
  function answerFeedback(q, answer) {
    const panel = el('section', null, 'practice-feedback ' + (answer.correct ? 'is-correct' : 'is-repair'));
    panel.setAttribute('role', 'status'); panel.setAttribute('aria-live', 'polite');
    panel.append(el('h3', answer.correct ? (answer.assisted ? '看過提示後答對了' : '答對了') : '這裡需要再想一步'));
    if (q.type === 'choice' && q.choices[Number(answer.response)]) {
      panel.append(el('p', q.choices[Number(answer.response)].feedback));
    }
    if (!answer.correct) {
      const expected = q.type === 'choice' ? q.choices[q.answer].text : String(q.answer);
      panel.append(el('p', '答案：' + expected, 'practice-answer'));
    }
    panel.append(el('p', q.explanation));
    const footer = el('div', null, 'training-actions');
    footer.append(link('回到這個單元', q.lesson));
    const c = state.cards[q.id];
    footer.append(el('span', '下次複習：' + formatDue(c?.due || Date.now()), 'training-small'));
    const variants = questions.filter(item => item.id !== q.id && item.lesson === q.lesson);
    if (variants.length) footer.append(button('換一道同觀念', () => startQuestions(variants.map(item => item.id), 'transfer'), 'small-button'));
    panel.append(footer); return panel;
  }
  function renderPractice() {
    const body = $('practice-content'), s = state.session;
    body.replaceChildren();
    if (!s) {
      body.append(el('p', '挑一個起點開始吧，每次作答的推導、錯題跟下次複習時間都會幫你留著。'));
      const actions = el('div', null, 'training-actions');
      actions.append(button('開始今天的訓練', () => start('daily'), 'button primary'), button('到期複習', () => start('due')), button('重練錯題', () => start('wrong')), button('能力診斷', () => start('diagnostic')));
      body.append(actions);
      const list = el('div', null, 'practice-chapter-list');
      for (const chapter of meta) list.append(button(chapter.number + ' ' + chapter.short, () => start('chapter', chapter.id), 'practice-chapter-button'));
      body.append(el('h3', '按章練習'), list); return;
    }
    if (s.cursor >= s.ids.length || !s.ids.length) {
      const answers = Object.values(s.answers), independent = answers.filter(a => !a.assisted);
      body.append(el('h3', s.ids.length ? '這一組完成了' : '目前沒有符合的題目'));
      body.append(el('p', s.ids.length ? '這組共作答 ' + answers.length + ' 題，其中有 ' + independent.filter(a => a.correct).length + ' 題是靠自己獨立答對的。' : '目前這類都練完了，可以改練新題，或到工作室挑一個完整的工程挑戰。'));
      if (answers.some(a => a.assisted)) body.append(el('p', '看過提示才答對的題目，已經排進短期複習清單。', 'training-small'));
      const actions = el('div', null, 'training-actions');
      actions.append(button('看看我的進展', () => setHash('learning-progress'), 'button primary'), button('選其他練習', () => {state.session = null; save(); renderPractice();}), link('做工程挑戰', 'engineering-workshop'));
      const nextWork = core.recommendWork(catalogue(),state,questions,{chapters:[...new Set(s.ids.map(id=>byQuestion.get(id)?.chapter))]});
      if(nextWork){
        const task=el('section',null,'practice-apply');task.append(el('h3',data.course==='dsa'?'把方法寫成程式':'用這個觀念做設計'),el('p',nextWork.title));
        const action=button('開始實作',()=>openWork(nextWork.id),'button primary');action.dataset.workId=nextWork.id;task.append(action);body.append(task);
      }
      body.append(actions);
      for (const id of s.ids.filter(id => s.answers[id] && !s.answers[id].correct)) {
        const q = byQuestion.get(id), row = el('div', null, 'practice-recap');
        row.append(el('strong', q.skill), el('p', q.explanation), link('複習原理', q.lesson)); body.append(row);
      }
      return;
    }
    const q = byQuestion.get(s.ids[s.cursor]), answered = s.answers[q.id], draft = s.draft || {};
    const position = el('div', null, 'practice-position');
    position.append(el('span', (s.cursor + 1) + ' / ' + s.ids.length), el('span', q.skill), el('span', ['基礎', '應用', '整合'][(q.difficulty || 1) - 1]));
    const progress = el('progress'); progress.max = s.ids.length; progress.value = s.cursor; progress.setAttribute('aria-label', '本組練習進度');
    const form = el('form', null, 'practice-form'); form.noValidate = true;
    const prompt = el('h3', q.prompt); prompt.id = 'practice-prompt'; form.setAttribute('aria-labelledby', prompt.id);
    form.append(prompt);
    const inputs = el('fieldset', null, 'practice-inputs'); inputs.append(el('legend', '你的答案', 'sr-only'));
    if (q.type === 'choice') {
      s.orders = s.orders || {};
      if (!s.orders[q.id]) {s.orders[q.id] = core.choiceOrder(q.choices.length); save();}
      s.orders[q.id].forEach(index => {
        const choice = q.choices[index];
        const label = el('label', null, 'practice-choice'), input = el('input');
        input.type = 'radio'; input.name = 'answer'; input.value = String(index);
        input.checked = String(answered ? answered.response : draft.response) === String(index);
        input.disabled = !!answered;
        label.append(input, el('span', choice.text)); inputs.append(label);
      });
    } else {
      const label = el('label', '計算結果', 'practice-number-label'), input = el('input');
      input.type = 'text'; input.inputMode = 'decimal'; input.name = 'answer'; input.id = 'practice-number-answer';
      input.autocomplete = 'off'; input.value = String(answered ? answered.response : draft.response ?? '');
      input.disabled = !!answered; label.htmlFor = input.id;
      inputs.append(label, input);
      if (q.tolerance) inputs.append(el('p', '可接受誤差：±' + q.tolerance, 'training-small'));
    }
    form.append(inputs);
    const confidence = el('label', '把握程度', 'practice-confidence'), confidenceInput = el('select');
    confidenceInput.id = 'practice-confidence'; confidence.htmlFor = confidenceInput.id;
    for (const [value, text] of [['unsure', '還在推理'], ['sure', '有把握']]) { const option = el('option', text); option.value = value; confidenceInput.append(option); }
    confidenceInput.value = answered?.confidence || draft.confidence || 'unsure'; confidenceInput.disabled = !!answered;
    confidence.append(confidenceInput); form.append(confidence);
    const hint = el('details', null, 'practice-hint'); hint.append(el('summary', '需要提示'), el('p', q.hint || '先想一下這個方法保證什麼不變量，再把題目的數字代進去試算。'));
    hint.open = !!draft.hint || !!answered?.assisted;
    let assisted = hint.open;
    const error = el('p', '', 'practice-error'); error.setAttribute('role', 'alert'); error.hidden = true;
    const controls = el('div', null, 'training-actions');
    const submit = el('button', '送出答案', 'button primary'); submit.type = 'submit'; submit.disabled = !!answered;
    controls.append(submit);
    if (!answered) controls.append(button('稍後再練', () => {s.cursor++; delete s.draft; save(); renderPractice();}, 'text-button'));
    form.append(hint, error, controls);
    function currentResponse() {
      return q.type === 'choice' ? form.querySelector('input[name="answer"]:checked')?.value ?? '' : form.querySelector('input[name="answer"]').value;
    }
    function saveDraft() {
      if (s.answers[q.id]) return;
      s.draft = {response: currentResponse(), confidence: confidenceInput.value, hint: assisted}; save();
    }
    form.addEventListener('input', saveDraft); form.addEventListener('change', saveDraft);
    hint.querySelector('summary').addEventListener('click', () => { if (!hint.open) {assisted = true; saveDraft();} });
    hint.addEventListener('toggle', () => { if (hint.open) {assisted = true; saveDraft();} });
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (s.answers[q.id]) return;
      const result = core.grade(q, currentResponse());
      if (!result.valid) {error.textContent = result.message; error.hidden = false; return;}
      result.assisted = assisted; result.confidence = confidenceInput.value;
      state = core.record(state, q, result, Date.now());
      s.answers[q.id] = {correct: result.correct, assisted: assisted, response: result.answer, confidence: result.confidence};
      delete s.draft; state.session = s; save(); renderDashboard(); renderPractice();
      body.querySelector('.practice-feedback')?.scrollIntoView({block: 'nearest'});
    });
    body.append(position, progress, form);
    if (answered) {
      body.append(answerFeedback(q, answered));
      const next = button(s.cursor + 1 === s.ids.length ? '完成這一組' : '下一題', () => {s.cursor++; delete s.draft; save(); renderPractice(); $('practice-session').scrollIntoView({block: 'start'});}, 'button primary practice-next');
      body.append(next); next.focus({preventScroll: true});
    }
  }
  function renderProgress() {
    const summary = core.summary(questions, state, Date.now());
    $('learning-progress-summary').replaceChildren(metric('已練題目', summary.practiced + ' / ' + questions.length), metric('間隔複習通過', summary.retained), metric('獨立作答正確率', summary.accuracy === null ? '—' : summary.accuracy + '%'));
    const evidence = core.workEvidence(state,catalogue());
    const names = {new: '未練習', repair: '再練一次', due: '到期複習', learning: '學習中', retained: '間隔複習通過'};
    $('training-chapter-progress').replaceChildren(...meta.map(chapter => {
      const qs = questions.filter(q => q.chapter === chapter.id), practiced = qs.filter(q => state.cards[q.id]), correct = qs.filter(q => state.cards[q.id]?.lastScore === 1), retained = qs.filter(q => core.retained(state.cards[q.id]));
      const row = el('div', null, 'training-chapter-row'), info = el('div');
      info.append(link(chapter.number + ' ' + chapter.short, chapter.id));
      const statuses = [...new Set(qs.map(q => names[core.status(state.cards[q.id], Date.now())]))];
      const projects=evidence.rows.filter(item=>item.independent && (item.chapters||[]).includes(chapter.id)).length;
      info.append(el('span',statuses.join(' · ')+(projects?' · '+projects+' 個實作獨立通過':''),'training-small'));
      const progress = el('progress'); progress.max = qs.length || 1; progress.value = correct.length; progress.setAttribute('aria-label', chapter.short + '，最近獨立答對 ' + correct.length + ' / ' + qs.length);
      row.append(info, progress, el('span', practiced.length + ' / ' + qs.length, 'training-small'), button(practiced.length ? '再練' : '開始', () => start('chapter', chapter.id), 'small-button')); return row;
    }));
    renderEvidence();
    window.GrowthPath?.mountProgress($('learning-progress'));
    const recall=window.RecallPractice?.summary();
    let advanced=$('learning-recall-progress');
    if(!advanced){advanced=el('p',null,'training-small');advanced.id='learning-recall-progress';$('learning-progress-summary').after(advanced);}
    if(recall)advanced.textContent='閉卷練習：'+recall.written+' 節有推理草稿 · '+recall.reviewed+' 節完成自評 · '+recall.due+' 節到期回顧。';
    const principal=window.PrincipalLab?.progress?.(), transfer=window.TransferLab?.snapshot?.();
    if(principal)advanced.textContent+=' Principal：'+principal.objectivePassed+' / '+principal.totalStages+' 階段計算通過 · '+principal.selfReviewed+' 階段理由自評完成。';
    if(transfer){const independent=new Set(transfer.attempts.filter(a=>a.passed&&!a.assisted).map(a=>a.family));advanced.textContent+=' 陌生題：'+independent.size+' / '+window.TransferLab.families.length+' 類型曾獨立通過。';}
    const engineering=window.EngineeringPath?.summary?.();
    let projectProgress=$('learning-engineering-progress');
    if(!projectProgress){projectProgress=el('p',null,'training-small');projectProgress.id='learning-engineering-progress';advanced.after(projectProgress);}
    if(engineering){projectProgress.replaceChildren(document.createTextNode('工程作品：'+engineering.completed+' / '+engineering.total+' 項自我檢查完成 · '+engineering.reviewed+' 項有本版回饋 · '+engineering.due+' 項到期回顧。 '),link('繼續工程實戰','engineering-path'));}
    let soloProgress=$('learning-leadership-progress');
    if(engineering?.soloTotal){
      if(!soloProgress){soloProgress=el('p',null,'training-small');soloProgress.id='learning-leadership-progress';projectProgress.after(soloProgress);}
      soloProgress.textContent='領導力獨練：'+engineering.soloCompleted+' / '+engineering.soloTotal+' 題完成 · '+engineering.soloRounds+' 輪練習。';
    }
    const work = Object.values(state.work).sort((a, b) => b.last - a.last);
    $('training-work-progress').replaceChildren(...(work.length ? work.map(item => {
      const row = el('div', null, 'training-work-row');
      const target = link('開啟工作室', 'engineering-workshop');
      target.dataset.workId = item.id;
      target.addEventListener('click', event => {event.preventDefault();openWork(item.id);});
      const principalWork=item.id.startsWith('principal-');
      if(principalWork)target.textContent='開啟決策演練';
      row.append(el('strong', item.skill || item.id), el('span', principalWork ? '曾提交討論 · 計算通過／理由自評' : (item.passed ? '通過' : '繼續調整') + (item.assisted ? ' · 參考解答後' : '') + ' · ' + Math.round(item.score * 100) + '%'), target);
      return row;
    }) : [el('p', '從第一個工程挑戰開始吧，之後通過的案例與最近一次評分都會顯示在這裡。')]));
  }
  function download(filename, text, type) {
    const blob = new Blob([text], {type: type || 'text/plain;charset=utf-8'}), url = URL.createObjectURL(blob);
    const anchor = el('a'); anchor.href = url; anchor.download = filename; document.body.append(anchor); anchor.click(); anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function buildBundle() {
    const bundle = {format: 'course-learning-progress', version: 1, course: data.course, exportedAt: new Date().toISOString(), training: state, storage: {}, inventory: Object.fromEntries((window.EngineeringData?.modules || []).map(m => [m.id, m.checkpoints.map(c => ({id:c.id,title:c.title}))]))};
    const liveWorkshop = (window.CodeArena || window.DesignStudio)?.snapshot?.();
    const liveReader = window.CourseReaderState?.snapshot?.();
    for (const [key, live] of [[workshopStorageKey, liveWorkshop], [readerStorageKey, liveReader], ...extensionModules().map(m=>[m.storageKey,m.snapshot?.()])]) {
      if (live) bundle.storage[key] = live;
      else {try { const value = localStorage.getItem(key); if (value) bundle.storage[key] = JSON.parse(value); } catch (_) {}}
    }
    return bundle;
  }
  function exportProgress() {
    const bundle = buildBundle();
    download(data.course + '-learning-progress.json', JSON.stringify(bundle, null, 2), 'application/json');
    $('training-import-status').textContent = '已匯出練習、複習時間、工程作品、評審回饋與草稿。';
  }
  function mergeBundle(local, remote) {
    const result = {...local, training: window.ProgressTransfer.training(local.training, remote.training, core, questions), storage: {}};
    result.storage[readerStorageKey] = window.ProgressTransfer.reader(local.storage[readerStorageKey], remote.storage?.[readerStorageKey]);
    result.storage[workshopStorageKey] = window.ProgressTransfer.workshop(local.storage[workshopStorageKey], remote.storage?.[workshopStorageKey]);
    for (const module of extensionModules()) {
      const key=module.storageKey;
      result.storage[key]=module.merge(local.storage?.[key],remote.storage?.[key]);
    }
    return result;
  }
  function applyBundle(bundle) {
    const next = core.restore(bundle.training, data.course, questions), keys = [storageKey, workshopStorageKey, readerStorageKey, ...extraStorageKeys()], before = {}, changed = [];
    try {
      for (const key of keys) before[key] = localStorage.getItem(key);
      for (const key of keys) {
        const value = key === storageKey ? next : bundle.storage?.[key];
        if (value == null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(value));
        changed.push(key);
      }
    } catch (error) {
      for (const key of changed.reverse()) {try {if (before[key] == null) localStorage.removeItem(key); else localStorage.setItem(key, before[key]);} catch (_) {}}
      throw new Error('瀏覽器存不進這份進度。同步檔還沒動到，等空間清出來或換個環境再匯入就好。');
    }
    state = next; window.dispatchEvent(new CustomEvent('course:import')); location.reload();
  }
  function portfolio() {
    const summary = core.summary(questions, state, Date.now());
    const lines = ['# ' + (data.course === 'dsa' ? '演算法' : '系統設計') + '學習成果', '', '匯出日期：' + new Date().toLocaleDateString('zh-TW'), '', '已練 ' + summary.practiced + ' / ' + questions.length + ' 題；間隔複習通過 ' + summary.retained + ' 題。', '', '## 工程挑戰', ''];
    const evidence=core.workEvidence(state,catalogue());
    const milestone = catalogue().some(task => task.transferOf)
      ? '延伸題獨立通過 '+evidence.transferred : '提示後獨立完成 '+evidence.assistedToIndependent;
    lines.push('曾獨立通過 '+evidence.independent+' 個實作；一週後再次通過 '+evidence.revisited+' 個；'+milestone+' 個。','');
    for(const row of evidence.rows.filter(item=>item.independent)){
      lines.push('- '+row.title+'：首次獨立通過 '+new Date(row.firstIndependent).toLocaleDateString('zh-TW')+
        (row.revisited?'；一週後再次通過':'')+(row.transferred?'；完成延伸題':'')+
        (!row.latest.passed?'；最新解法仍需修正':''), '');
    }
    const savedWorkshop=(window.CodeArena||window.DesignStudio)?.snapshot?.();
    if(data.course==='dsa'&&savedWorkshop){
      for(const task of catalogue()){
        const js=savedWorkshop.drafts?.[task.id],py=savedWorkshop.pythonDrafts?.[task.id];
        if(!state.work[task.id])continue;
        lines.push('### '+task.title,'','對應單元：'+task.lesson,'');
        if(js)lines.push('~~~~javascript',js,'~~~~','');
        if(py)lines.push('~~~~python',py,'~~~~','');
      }
    }
    if(data.course==='sd'&&window.DesignStudio?.portfolio){
      for(const item of window.DesignStudio.portfolio(savedWorkshop)){
        lines.push('### '+item.title,'');
        const labels={requirements:'需求與目標',estimate:'容量估算',decisions:'方案與取捨',failure:'故障處理',validation:'驗證方式'};
        for(const [key,value] of Object.entries(item.reasoning||{}))if(value?.trim())lines.push('#### '+(labels[key]||key),'',value,'');
        if(item.notes?.trim())lines.push('#### 設計筆記','',item.notes,'');
        for(const field of window.DesignStudio.reasoningFields||[]){const review=item.reasoningReviews?.[field.key];if(review)lines.push('- '+field.label+'：自評 '+review.level+' / 3；'+(review.evidence||''),'');}
        lines.push('#### 參數與測試結果','','~~~~json',JSON.stringify({values:item.values,results:item.results},null,2),'~~~~','');
      }
    }
    for (const work of Object.values(state.work)) lines.push('### ' + (work.skill || work.id), '', '最近評分：' + Math.round(work.score * 100) + '%；' + (work.passed ? '通過' : '待修正') + (work.assisted ? '；參考解答後作答' : '') + '。練習 ' + work.attempts + ' 次。', '');
    if (!Object.keys(state.work).length) lines.push('尚未提交工程挑戰。', '');
    lines.push('## 學習筆記', '');
    for (const [id, text] of Object.entries(state.notes)) {
      if (!text.trim()) continue;
      lines.push('### ' + ($(id)?.textContent || id), '', text, '');
    }
    lines.push('## 待複習', '');
    for (const q of questions.filter(q => state.cards[q.id]?.lastScore === 0)) lines.push('- ' + q.skill + '：' + q.prompt);
    for (const module of extensionModules()) if (module.exportMarkdown) lines.push('',module.exportMarkdown(),'');
    download(data.course + '-learning-portfolio.md', lines.join('\n'), 'text/markdown;charset=utf-8');
  }
  function route(target, chapter) {
    const inHub = target === hub || hub.contains(target);
    hub.hidden = !!chapter || !inHub;
    if (!hub.hidden) {
      const pane = target.closest('.training-pane');
      activePane = pane?.id || 'learning-today';
      for (const p of hub.querySelectorAll(':scope > .training-pane')) p.hidden = p.id !== activePane;
      for (const a of hub.querySelectorAll('.training-nav a')) {
        const navigation = activePane === 'learning-today' ? 'learning-hub' : ['learning-path', 'learning-progress'].includes(activePane) ? activePane : 'practice-library';
        const current = a.hash === '#' + navigation;
        if (current) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
      }
      const navigation=hub.querySelector('.training-nav'), selected=navigation?.querySelector('[aria-current="page"]');
      if(navigation&&selected&&navigation.scrollWidth>navigation.clientWidth){
        const box=navigation.getBoundingClientRect(), item=selected.getBoundingClientRect();
        if(item.left<box.left||item.right>box.right)navigation.scrollLeft+=(item.left+item.right-box.left-box.right)/2;
      }
      if (activePane === 'learning-today') renderDashboard();
      if (activePane === 'practice-session') renderPractice();
      if (activePane === 'learning-progress') renderProgress();
      if (activePane === 'recall-practice') window.RecallPractice?.mount($('recall-content'));
      if (activePane === 'transfer-lab') window.TransferLab?.mount($('transfer-lab-content'));
      if (activePane === 'principal-lab') window.PrincipalLab?.mount($('principal-lab-content'));
      if (activePane === 'engineering-path') window.EngineeringPath?.mount($('engineering-path-content'));
      if (activePane === 'learning-path') { window.LearningPath?.mount($('learning-path-content'), {data, meta, state, start, startQuestions, openWork}); window.GrowthPath?.mountPath($('learning-path-content'), {data,meta,state,start,startQuestions,openWork}); }
      if (activePane === 'engineering-workshop' && !workshopMounted) {
        (window.CodeArena || window.DesignStudio)?.mount($('workshop-content')); workshopMounted = true;
      }
    }
    const tools = $('reader-practice');
    if (tools) {
      tools.hidden = !chapter;
      if (chapter) {
        activeLesson = target.closest('.lesson-unit')?.dataset.lesson || (target.closest('article')?.querySelector('.lesson-unit')?.dataset.lesson);
        $('reader-recall-button').onclick = () => window.RecallPractice?.open(activeLesson);
        $('reader-practice-button').onclick = () => start('lesson', chapter.id, false, activeLesson);
        $('reader-return-practice').hidden = !state.session || state.session.cursor >= state.session.ids.length;
        $('reader-return-practice').onclick = () => setHash('practice-session');
        $('reader-note').value = state.notes[activeLesson] || '';
        $('reader-note-status').textContent = '';
      }
    }
  }
  $('hero-training-start')?.addEventListener('click', event => {event.preventDefault(); startDaily();});
  $('training-start').addEventListener('click', startDaily);
  $('training-diagnostic').addEventListener('click', () => start('diagnostic'));
  $('training-minutes').addEventListener('change', event => {state.settings.minutes = Number(event.target.value); save(); renderDashboard();});
  $('training-track').addEventListener('change', event => {
    state.settings.track = event.target.value;
    save();renderDashboard();
  });
  $('practice-pause').addEventListener('click', () => {save(); setHash('learning-hub');});
  $('training-export').addEventListener('click', exportProgress);
  $('training-portfolio').addEventListener('click', portfolio);
  $('training-import-file').addEventListener('change', async event => {
    const file = event.target.files[0]; event.target.value = ''; if (!file) return;
    const output = $('training-import-status'), preview = $('training-import-preview');
    preview.hidden = true; preview.replaceChildren(); restoreCandidate = null;
    try {
      const bundle = JSON.parse(await file.text());
      if (bundle.format !== 'course-learning-progress' || bundle.version !== 1 || bundle.course !== data.course) throw new Error('請選擇本課程匯出的進度檔。');
      const candidate = core.restore(bundle.training, data.course, questions);
      restoreCandidate = {state: candidate, storage: bundle.storage || {}};
      const count = core.summary(questions, candidate, Date.now());
      const projects = Object.values(bundle.storage?.[data.course + '-engineering-path-v1']?.projects || {});
      const checkpoints = projects.flatMap(project => Object.values(project.checkpoints || {}));
      const artifacts = checkpoints.filter(row => typeof row.artifact === 'string' && row.artifact.trim()).length;
      const feedback = checkpoints.reduce((total, row) => total + (Array.isArray(row.feedback) ? row.feedback.length : 0), 0);
      const reasoning = projects.flatMap(project => Object.values(project.exercises || {})).flatMap(row => [row, ...(Array.isArray(row.history) ? row.history : [])]).filter(row => typeof row.answer === 'string' && row.answer.trim()).length;
      const engineering = artifacts || feedback || reasoning ? '；工程實戰含 ' + artifacts + ' 份作品、' + feedback + ' 份評審回饋、' + reasoning + ' 份推理紀錄' : '';
      output.textContent = '檔案包含 ' + count.practiced + ' 題練習與 ' + Object.keys(candidate.notes).length + ' 則筆記' + engineering + '。';
      const keepBoth = button('合併兩份進度', () => {
        const local = buildBundle(), remote = restoreCandidate;
        if (!remote) return;
        const merged = mergeBundle(local, {training: remote.state, storage: remote.storage});
        restoreCandidate = {state: merged.training, storage: merged.storage};
        output.textContent = '已合併作答、閱讀、筆記與未完成練習。';
        preview.querySelector('[data-import-replace]').click();
      }, 'button primary');
      const replace = button('匯入這份進度', () => {
        if (!restoreCandidate) return;
        const candidate = restoreCandidate, keys = [storageKey, workshopStorageKey, readerStorageKey, ...extraStorageKeys()], original = {}, changed = [];
        let keyInProgress = storageKey;
        try {
          for (const key of keys) original[key] = localStorage.getItem(key);
          const writes = {[storageKey]: JSON.stringify(candidate.state)};
          for (const key of [workshopStorageKey, readerStorageKey, ...extraStorageKeys()]) writes[key] = Object.prototype.hasOwnProperty.call(candidate.storage, key) ? JSON.stringify(candidate.storage[key]) : null;
          for (const key of keys) {
            keyInProgress = key;
            if (writes[key] === null) localStorage.removeItem(key); else localStorage.setItem(key, writes[key]);
            changed.push(key);
          }
        } catch (error) {
          let restored = true;
          for (const key of changed.reverse()) {
            try { if (original[key] === null) localStorage.removeItem(key); else localStorage.setItem(key, original[key]); } catch (_) { restored = false; }
          }
          const label = keyInProgress === workshopStorageKey ? '工作室草稿' : keyInProgress === readerStorageKey ? '閱讀進度' : '訓練進度';
          output.textContent = '匯入未完成：瀏覽器未能保存' + label + '。' + (restored ? '原有進度已保留，可重新嘗試。' : '目前頁面仍保留原有練習；請先匯出進度，再重試。');
          return;
        }
        state = candidate.state; preview.hidden = true; restoreCandidate = null;
        window.dispatchEvent(new CustomEvent('course:import'));
        location.reload();
      }, 'button secondary');
      replace.dataset.importReplace = 'true';
      preview.append(el('p', '「合併兩份進度」會把兩台裝置的作答和筆記都留下來；選「匯入這份進度」則會整份覆蓋掉目前的資料。'), keepBoth, replace, button('取消', () => {restoreCandidate = null; preview.hidden = true; output.textContent = '已取消匯入。';}));
      preview.hidden = false;
    } catch (error) { output.textContent = '匯入失敗：' + error.message; }
  });
  if ($('reader-note')) $('reader-note').addEventListener('input', event => {
    if (!activeLesson) return;
    state.notes[activeLesson] = event.target.value.slice(0, 64000); const saved = save();
    $('reader-note-status').textContent = saved ? '已保存' : '暫存於本頁';
  });
  document.addEventListener('course:route', event => {
    if (!event.detail?.chapter || !event.detail?.unit || !$('reader-note')) return;
    activeLesson = event.detail.unit; $('reader-note').value = state.notes[activeLesson] || ''; $('reader-note-status').textContent = '';
  });
  window.addEventListener('storage', event => {
    if (event.key !== storageKey || !event.newValue) return;
    try {
      const latest = localStorage.getItem(storageKey);
      if (!latest) return;
      const updated = core.restore(JSON.parse(latest), data.course, questions);
      const changed = JSON.stringify(state.session) !== JSON.stringify(updated.session);
      if (!changed) updated.session = state.session;
      state = updated; renderDashboard();
      if (!hub.hidden && activePane === 'practice-session' && changed) renderPractice();
      if (!hub.hidden && activePane === 'learning-progress') renderProgress();
      if (activeLesson && !$('reader-practice')?.hidden && document.activeElement !== $('reader-note')) $('reader-note').value = state.notes[activeLesson] || '';
    } catch (_) { /* Keep the current usable state if another tab's saved data is invalid. */ }
  });
  window.addEventListener('course:attempt', event => {state = core.recordWork(state, event.detail, Date.now()); save(); renderDashboard();});
  window.CourseTraining = {route, start, startQuestions, openWork, snapshot: () => JSON.parse(JSON.stringify(state)), exportProgress, buildBundle, mergeBundle, applyBundle};
  window.CourseSync?.mount?.();
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!hub.hidden&&activePane==='learning-today')renderDashboard();});
  renderDashboard();
})();

AdvancedVisuals.mount(document);