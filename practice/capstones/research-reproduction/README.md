# 把一篇研究論文變成可反駁的實驗

這個專案研究一個明確機制：Transformer 的 LayerNorm 放在 residual branch 之前或之後，如何改變梯度與早期訓練？你會完成 Pre-LN／Post-LN × 有／無 warmup 的四格實驗，使用配對 seeds、相同初始參數、相同 batch 順序和 token 預算，再以保留的 test 做最後評估。

研究來源是 Xiong 等人在 ICML 2020 的 [On Layer Normalization in the Transformer Architecture](https://proceedings.mlr.press/v119/xiong20b.html)。論文以初始化時的梯度分析解釋 normalization 位置與 warmup 的關係，並在語言建模與翻譯等設定驗證。此工作站採原創 16-token 因果序列資料，用來重現並檢驗這個機制；比較表與輸出標明自己的任務、預算及 loss。

## 一個完整研究交付會長什麼樣子

你要交付可執行方法、訓練前凍結的 protocol、全部 seeds 的曲線、消融結果、保留測試結果，以及能讓同儕挑戰的研究報告。報告的結論由實際結果決定：採用、撤回、縮小適用條件，都需要指出支持它的數字和反例。

```powershell
Copy-Item starter.py learner.py
python evaluate.py --module learner --seed 17 --report implementation.json
python study.py --module learner --seeds 11 23 37 53 71 --steps 60 --output runs/study-a
python finalize.py --study runs/study-a --report runs/study-a/heldout.json
python test_project.py
```

環境使用 Python、NumPy、PyTorch；預設 CPU 單執行緒，無需下載語料或模型。study.py 把四種配置真的放進 Transformer 訓練，產生 results.json、report.md、curves.svg 與每次 run 的參數。三個 learner 介面分別控制群組切分、normalization 位置與配對區間估計。

## 1．讀論文時抓住可實作的主張

用五個問題讀原文：作者要解釋哪個現象？哪個變數被改動？理論推導依賴哪些假設？實驗用什麼指標與對照？結果在哪些條件下成立？把答案寫進 hypothesis.md，附原文 section 或 figure。

對本題，Post-LN 一個子層可寫成 LN(x+F(x))；Pre-LN 則是 x+F(LN(x))。兩者都保留 residual connection，差異在 normalization 經過哪條梯度路徑。Pre-LN 的 residual branch 對 x 有直接的 identity 路徑；Post-LN 每次相加後仍經過 LN 的 Jacobian。

先自己推導：Pre-LN 的局部 Jacobian 為 I+J_F J_LN；Post-LN 為 J_LN(I+J_F)。矩陣乘法順序不同，深層連乘的尺度也會不同。原論文的理論分析與這個局部推導互相對照，幫你定位要量的是梯度、loss 還是最終任務品質。

## 2．把假說寫成會失敗的句子

這份預設 protocol 要驗證的問題是：「在固定 learning rate 與訓練 token 預算的前提下，Pre-LN 是否能改善早期 optimization？」主指標看的是每個 seed 最終 validation cross entropy 的平均值，輔助指標則記錄初始梯度 L2、逐步 loss 與 elapsed time。

跑實驗之前，必須先寫下預期方向跟撤回條件。比方說，你預期不加 warmup 時 Pre-LN 的 loss 會比 Post-LN 低；萬一跑出來的差異在不同 seed 間正負翻轉，或是配對信賴區間跨過零，就要把結論收斂為「在這組預算下還沒看到穩定優勢」，回頭檢查是不是網路深度或 learning rate 還沒拉到能激發這個機制的區間。如果數據顯示反而是 Post-LN 表現較好，也得老實把這個反例與對應配置寫進結論。

千萬別先跑十組 learning rate，挑出表現最好看的一組回來充當原始假說。探索階段找出來的理想設定，請留給下一個獨立的新 protocol，讓它有自己的輸出目錄、全新 seeds 與驗證規則。

## 3．公平比較需要哪些固定條件

針對同一個 seed，四種配置必須從完全相同的初始參數出發。建立模型時的參數初始化順序完全一致，唯一的差別只落在 forward 裡 normalization 的位置。取樣端則靠獨立的 sampler generator 確保每一步的 batch 索引一致，才不會因為某個方法多抽了一次亂數，就把後面所有資料順序都打亂。

資料集共有 60 個來源群組，每組包含三個版本，切分時整組一起分進 train／validation／test（比例大約為 60%／20%／20%），確切的 row indices 會記進 `results.json`。每個切分都不能是空的，也不能出現重複 row、漏掉 row，或是把同一個 source 拆進兩邊。測試套件會刻意把一個版本搬到另一邊，驗證你的程式抓得出這種資料洩漏。

每個 run 的訓練 token 預算為 `steps × batch_size × sequence_length`。預設 60 × 12 × 12 = 8,640 tokens，跑完五個 seeds 與四種配置合計 172,800 tokens。執行耗時會另外統計；在「相同 token 數」與「相同牆鐘時間」兩種基準下，你各要回答一個實際的計算成本問題。

四個配置共用 AdamW、相同的 weight decay、寬度 16、深度 4、causal mask 以及最後一層的 LayerNorm。模型每一層都會直接呼叫 `learner.norm_block`，只要改動它就會直接影響訓練結果。

## 4．四格消融怎麼讀

| 配置 | Normalization | Learning rate |
|---|---|---|
| pre-constant | residual branch 之前 | 一開始就用目標值 |
| pre-warmup | residual branch 之前 | 前四分之一 steps 線性升高 |
| post-constant | residual addition 之後 | 一開始就用目標值 |
| post-warmup | residual addition 之後 | 前四分之一 steps 線性升高 |

讀這張 2×2 表格時，第一步先看同一欄裡只改動單一因素的兩格。如果 Post-LN 開啟 warmup 後的收益跟 Pre-LN 的不一樣，代表兩者之間存在交互作用，可以用差中之差來量化：`(post-constant − post-warmup) − (pre-constant − pre-warmup)`，把每個 seed 的差中之差都算出來，再估計配對區間。

如果只拿 `pre-constant` 跟 `post-warmup` 來比，等於同時動了兩個因素，根本分不清到底是哪個機制造成差異。完整的四格設計才能讓你把 normalization 主效應、warmup 主效應以及兩者的交互作用拆解清楚。

觀察初始梯度時，也別只盯著總 L2 看——總數很大時往往只是被少數幾層拉高。進階練習可以印出每一層的 gradient norm，畫出隨深度與位置的變化曲線，再去對照原論文的理論分析。

## 5．配對 seeds 與不確定性

定義第 s 個 seed 的差為 `d_s = loss_baseline,s − loss_candidate,s`，正值代表 candidate 比較好。配對比較能保留共同初始化與相同資料順序帶來的相關性，計算時把每個 seed 的差值先算出來，之後再對這些差的索引做重抽。

舉例來說，若 `baseline=[10, 20, 30, 40, 50]`、`candidate=[9, 19, 29, 39, 49]`，每個配對差都恰好等於 1，配對 bootstrap 算出來的區間也是 `[1, 1]`。一旦把 candidate 倒過來排再配對，平均值雖然還是 1，信賴區間卻會瞬間變得很寬——這個反例專門用來抓出弄丟配對關係的錯誤實作。

`paired_interval` 會執行 4,000 次重抽，每次算出重抽後的平均差，最後取第 2.5% 與第 97.5% 分位數，並在報告中寫明 seed 數與 percentile 演算法。注意增加 bootstrap 次數只會讓同一個經驗分布的估計變平滑；想要摸清 seed 之間的變異，得靠多跑幾組獨立的訓練 runs。正式延伸實驗至少要跑滿 20 個 seeds，再檢查區間和結論穩不穩定。

再看一個非退化的手算對照：20 個差值裡有 16 個 +1、4 個 −1，平均差為 0.6。如果直接對原始差值取分位數會得到 `[−1, 1]`；但若以 `seed=7` 對「重抽後的平均差」做 4,000 次 bootstrap，95% 區間其實是 `[0.2, 0.9]`。`checks.py` 會獨立重跑逐次抽樣與線性插值，核對 mean、上下界與正差比例，專抓「把估計對象算成原始樣本分布」的實作錯誤。

理論背景可參考 Agarwal 等人的 [Deep RL at the Edge of the Statistical Precipice](https://agarwl.github.io/rliable/)，裡面深入討論了少樣本 runs 該怎麼評估不確定性。本專案以單一任務的配對差為估計對象；如果以後擴展到跨多個資料任務，就需要把任務與 seeds 的兩層重抽結構一起設計進去。

## 6．如何使用保留測試集

`study.py` 一啟動就會寫好 `protocol.json`。訓練過程只看得到 train，挑選設定只能看 validation，因此 `results.json` 裡每個 run 都不會有 `test_loss`。`selection_rule` 會先要求候選配置跑完所有預定的 seeds，再挑出平均 validation loss 最低的那一組（同分則以 id 字典序為準）。

`finalize.py` 會讀回 `protocol.json` 與已完成的訓練結果，確認設定沒被偷改、挑出的配置也符合原本規則，接著才載入獲選配置在各個 seed 留下的 checkpoint，對保留的 test 集跑最終評測，而且絕對不會回頭拿 test 分數去改 `selected`。要是有人中途偷改 protocol 裡的 learning rate 或手動換掉 selected，測試就會直接抓出前後矛盾。

如果接下來的問題需要重新調參，請另外開一個 `study-b` 目錄，重新寫明假說與驗證規則，讓 reviewer 一眼就能看出哪些選擇是在打開 test 之前就拍板定案的。

## 7．從失敗曲線找到下一個實驗

如果 loss 一開跑就變成非有限值（NaN／Inf），請立刻檢查尺度縮放、softmax 遮罩與 learning rate——遇到這種狀況先把數值檢查乾淨，別急著討論方法本身誰優誰劣。如果只有少數幾個 seed 發散，要把這些失敗的 run 完整留著、如實回報失敗率，並觀察初始梯度跟發散之間有沒有關聯。要是四格跑出來的結果全都差不多，可以試著拉深網路、調高 learning rate 或拉長訓練預算，而且每次只改一個條件。

`study.py` 遇到失敗的 run 時不會直接中斷整場實驗，它會把該 run 的配置、seed、`failed_step`、錯誤訊息、已消耗 tokens 與發散前的曲線全數寫進紀錄，然後繼續跑完其他配置，`report.md` 也會列出各配置的失敗率。只要某個配置少了任何一個成功 seed，就不能參加平均 loss 評選；有缺漏的配對也會明列出缺少的 seeds，並先比較失敗率。必須等四格全部跑完並留下紀錄，且獲選配置所有 seeds 都成功後，才能打開 heldout test——對照組就算發散也會留在報告裡，我們還是能照常評估成功候選組的 heldout 表現，等下一輪要調 learning rate 時再開新 protocol。

想親手重現數值發散的話，只要把 `--learning-rate` 設成 `1e12`，就會看到 `results.json` 依然保留四種配置乘上全部 seeds 的完整紀錄。下載包裡附的 `example-failures.json` 保存了 seeds 11、23、37 實際發散的紀錄；這個回歸案例專門用來抓出「一碰到發散就整個程式跳出、最後報告只剩成功者」的實驗腳本瑕疵。

萬一跑完發現反而是 Post-LN 在這份短序列任務上表現比較好，就回頭檢視模型深度、最後一層 normalization、資料難度與訓練預算怎麼限制了適用範圍。研究報告要把這個反例講透；把意外的反例轉成下一個可檢驗假說，遠比偷偷刪掉不合預期的 seed 更有研究價值。

如果看到 validation 穩穩下降、test 卻往上爬，第一步先核對來源群組與 token transition 的分布有沒有落差。如果看到 loss 降下來了但執行速度退步，就改用等牆鐘時間當橫軸重畫一次學習曲線。下結論時務必把模型品質、數值穩定度與計算成本放進同一個採用門檻裡衡量。

## 8．提出自己的方法

延伸設計的起點是 residual scale α：把 `x + F(x)` 改成 `x + αF(x)`，CLI 參數 `--residual-scale` 已經接進每一層的 `learner.norm_block`。動手前先預測調小 α 對初始梯度與收斂速度的影響方向，接著拿 `scale=0.5` 開一份新 study，和 `scale=1` 的配對結果放在一起對比。

想做更深入的改動，可以嘗試隨深度動態縮放 α、替換 normalization 的統計量、調整 warmup 曲線形狀，或是加上自適應 gradient clipping。每次設計實驗至少要保留「原方法」、「單獨加上新元件」與「拿掉關鍵元件」三個對照組；如果一次疊了兩個技巧，就補一個 2×2 消融來拆清各自的貢獻。

加上新方法前先把參數量與 FLOPs 的變化算出來，盡量保持計算預算可比，或者直接畫出品質／成本取捨曲線。同時自己先寫出預期會失效的情境——像是序列更短、網路更淺或資料 transition 改變——並請 reviewer 從裡面挑一個你還沒跑過的條件現場加測。

## 9．研究報告的完成標準

`exemplar.md` 展示了一份帶真實實驗數據的示範報告。你交出來的版本至少要清楚回答這六件事：改動了哪個機制？固定了哪些條件？所有 seeds 的結果長怎樣？消融實驗改變了哪個判斷？哪個負面結果限縮了原本的結論？以及為什麼下一個實驗值得花這筆計算預算？

最後請交付 `hypothesis.md`、`learner.py`、`protocol.json`、`results.json`、`curves.svg`、`heldout.json` 與完整研究報告。Reviewer 會挑一組新 seed、換個 depth 或改掉 token 規則重跑一遍，再要求你照新結果修訂結論。整個架構讓方法實作、實驗執行與研究判斷各自對應到明確可核對的產物。

原始 Transformer 的架構與注意力設計出自 [Attention Is All You Need](https://research.google/pubs/attention-is-all-you-need/)。重讀論文時，不妨對照本專案裡的 causal self-attention、位置表示、feed-forward 與 residual 路徑，逐一標出你的實驗改動究竟落在哪一條計算路徑上。
