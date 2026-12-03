# 把一篇研究論文變成可反駁的實驗

這個專案要追查一個很具體的機制問題：把 Transformer 裡的 LayerNorm 擺在 residual branch 之前或之後，究竟會怎麼改變梯度與早期訓練表現？你會親手完成「Pre-LN／Post-LN × 有／無 warmup」的四格對照實驗，用配對好的 seeds、同一組初始參數、完全相同的 batch 順序與 token 預算來跑，最後再用一直鎖著的保留測試集（test set）做最終評估。

實驗靈感來自 Xiong 等人在 ICML 2020 發表的 [On Layer Normalization in the Transformer Architecture](https://proceedings.mlr.press/v119/xiong20b.html)。原論文從模型初始化的梯度分析下手，解釋 normalization 擺放位置跟 warmup 之間的關係，並在語言建模與機器翻譯等任務上驗證。我們這個工作站採用原創的 16-token 因果序列資料，用來重現並檢驗這個機制；比較表與輸出報告都會明確標出我們自己的任務設定、預算與 loss 表現。

## 一個完整研究交付會長什麼樣子

一份合格的研究交付，包含可執行的實作方法、訓練前就凍結的實驗規則（protocol）、所有 seeds 的訓練曲線、消融結果、保留測試結果，以及一份經得起同儕挑戰的研究報告。報告結論完全由實測數據說話：無論最後決定採用、撤回假說，還是縮小適用條件，都必須把支持判斷的數字跟反例一併攤開。

```powershell
Copy-Item starter.py learner.py
python evaluate.py --module learner --seed 17 --report implementation.json
python study.py --module learner --seeds 11 23 37 53 71 --steps 60 --output runs/study-a
python finalize.py --study runs/study-a --report runs/study-a/heldout.json
python test_project.py
```

這套環境只靠 Python、NumPy 與 PyTorch，預設以 CPU 單執行緒跑完，不用另外下載外部語料或預訓練模型。`study.py` 會真的把四種配置放進 Transformer 訓練，跑出 `results.json`、`report.md`、`curves.svg` 以及每次 run 的參數紀錄；而你要寫的三個 learner 介面，分別負責控制來源群組切分、normalization 位置與配對信賴區間估計。

## 1．讀論文時抓住可實作的主張

帶著五個問題讀論文：作者想解釋什麼現象？他們改動了哪個變數？理論推導背靠哪些假設？實驗用了什麼指標跟對照組？結論只在哪些條件下成立？讀完後把答案寫進 `hypothesis.md`，並附上對應的原文 section 或 figure 編號。

回到我們這題：Post-LN 的單一子層寫作 `LN(x+F(x))`，Pre-LN 則是 `x+F(LN(x))`。兩者都保留了 residual connection，差異在於反向傳播時梯度會走哪一條路徑：Pre-LN 的 residual branch 對 `x` 留了一條直接的 identity 捷徑，而 Post-LN 每次相加完都還得經過 LayerNorm 的 Jacobian。

動手把局部 Jacobian 推一遍：Pre-LN 是 `I+J_F J_LN`，Post-LN 則是 `J_LN(I+J_F)`。矩陣相乘順序一換，深層網路連乘起來的梯度尺度就會跟著走樣。把原論文的理論推導跟這個局部結果對著看，你就能清楚定位這組實驗該量測的究竟是梯度、loss，還是最終任務品質。

## 2．把假說寫成會失敗的句子

這份預設 protocol 要問的是：「在固定 learning rate 與訓練 tokens 的前提下，Pre-LN 能不能改善早期的最佳化表現？」主指標看的是每個 seed 最終 validation cross entropy 的平均數，輔助指標則涵蓋初始梯度 L2、每一步的 loss 以及牆鐘消耗時間（elapsed time）。

開跑之前，先把預期方向跟撤回條件寫下來。例如，預期「無 warmup 的 Pre-LN 會比無 warmup 的 Post-LN 擁有更低的 loss」；萬一跑出來發現不同 seed 的正負方向不一致、或者配對區間跨過零，就得把主張收斂成「在這個訓練預算下尚未看到穩定優勢」，接著檢查是不是模型深度或 learning rate 還不足以激發出這個機制。如果結果反而是 Post-LN 贏了，別藏起來，直接把這個反例和當時的配置寫進結論。

千萬不要先跑了十組 learning rate，事後再挑表現最好看的那一組回填成原始假說。探索過程中找到的新設定，應該拿去開下一份新的 protocol，給它獨立的輸出目錄、新的 seeds 與驗證規則。

## 3．公平比較需要哪些固定條件

對同一個 seed 來說，四種配置都會拿完全相同的初始參數起步。模型建立參數的順序固定不變，唯一的差異只發生在 forward 時呼叫 normalization 的位置。程式裡用了獨立的 sampler generator 來鎖住每一步的 batch 索引，避免某個方法因為多抽了一次亂數，就把後面所有訓練資料的順序整個打亂。

資料集共有 60 個來源群組，每組底下包含三個版本；切分時會以「整組」為單位分進 train、validation 與 test。比例大概是訓練集 60%、驗證集 20%、測試集 20%，確切的 row indices 會直接記在 `results.json` 裡。每個切分集合都不得為空，也不能出現重複的 row、漏掉的 row，更不能把同一個 source 的不同版本拆散到兩邊。單元測試會故意把其中一個版本塞到另一邊，確認你的切分程式會當場攔下這種資料洩漏。

每次 run 的訓練 token 預算固定為 `steps×batch_size×sequence_length`。預設跑 60 步、batch size 12、序列長度 12，也就是每次 8,640 tokens；五個 seeds 乘上四種配置，總計消耗 172,800 tokens。程式會另外記錄實際計時；「相同 token 數」與「相同牆鐘時間」各自對應到一個不同的實際成本問題。

四個配置共用 AdamW、相同的 weight decay、模型寬度 16、深度 4、causal mask 與輸出層前的最後一個 LayerNorm。每一層模型都會呼叫 `learner.norm_block`，只要動到這裡就會直接改變訓練軌跡。

## 4．四格消融怎麼讀

| 配置 | Normalization | Learning rate |
|---|---|---|
| pre-constant | residual branch 之前 | 一開始就用目標值 |
| pre-warmup | residual branch 之前 | 前四分之一 steps 線性升高 |
| post-constant | residual addition 之後 | 一開始就用目標值 |
| post-warmup | residual addition 之後 | 前四分之一 steps 線性升高 |

解讀四格表時，從同一欄裡只改單一變因的兩格開始比。要是 Post-LN 搭 warmup 賺到的收益，跟 Pre-LN 搭 warmup 的收益不一樣，這就是兩者存在交互作用的線索。用差中之差寫出來就是 `(post-constant−post-warmup)−(pre-constant−pre-warmup)`；算出每個 seed 的差中之差後，就可以套進配對信賴區間來檢定。

要是你直接拿 pre-constant 跟 post-warmup 來比，等於一次同時改動兩個條件，根本分不清到底是哪個機制造成差異。四格設計的好處，就是能幫你把 normalization 的主效應、warmup 的主效應，還有兩者之間的交互作用拆得一清二楚。

看初始梯度時，別只看總 L2 就停了，也要檢查各層的分布狀況，因為整體 L2 很大往往只是被少數幾層拉高。做進階延伸時，可以加上每層的 gradient norm 紀錄，畫出梯度尺度與網路深度、擺放位置的關係圖，拿去對照原論文的理論分析。

## 5．配對 seeds 與不確定性

我們把第 `s` 個 seed 的配對差定義為 `d_s=loss_baseline,s−loss_candidate,s`，所以正值代表 candidate 的表現較好。做配對比較可以鎖住共同初始化與資料順序帶來的相關性：計算步驟是取得每個 seed 對應的差值，接著對這些差值的索引做重抽樣（resampling）。

舉個極端例子：如果 `baseline=[10,20,30,40,50]`、`candidate=[9,19,29,39,49]`，每一對的差都剛好等於 1，配對 bootstrap 跑出來的區間也會穩穩收在 `[1,1]`。但如果你把 candidate 的順序整個倒過來配對，平均值雖然一樣是 1，區間卻會突然拉得很寬；這個反例一跑下去，馬上就能抓出程式碼裡把配對順序弄丟的錯誤。

`paired_interval` 會執行 4,000 次重抽，算出每次重抽樣本的平均差，最後取 2.5% 與 97.5% 分位數當作區間上下界。交報告時要明確列出 seed 總數和 percentile 計算方式。要提醒的是，把 bootstrap 重抽次數調高，只會讓「同一份經驗分布」的估計曲線變平滑；想真正看清不同 seed 之間的變異有多大，還是得老老實實增加獨立訓練的 runs。如果是做正式延伸研究，建議至少跑滿 20 個 seeds，確認區間和結論穩不穩定。

再看一個非退化的手算對照例：20 個差值裡面有 16 個 +1、4 個 −1，整體平均差是 0.6。如果有人錯把重抽對象弄成原始差值直接取分位數，會算出 `[−1,1]`；正確做法是用 `seed=7` 對「重抽樣本的平均差」跑 4,000 次 bootstrap，得到的 95% 信賴區間會是 `[0.2,0.9]`。`checks.py` 會用獨立的逐次抽樣加上線性插值，重新核算平均值、上下界與正差比例，一眼就能揪出估計對象選錯的實作。

可搭配參考 Agarwal 等人寫的 [Deep RL at the Edge of the Statistical Precipice](https://agarwl.github.io/rliable/)，裡面深入討論了跑次數不多時該怎麼謹慎評估不確定性。本專案目前只把單一任務的配對差當成估計對象；如果以後要跨多個資料任務做比較，就得把「任務」跟「seeds」的階層重抽一起設計進去。

## 6．如何使用保留測試集

`study.py` 一啟動就會寫下 `protocol.json`。整個訓練過程只會讀到 train 集合，挑選最佳配置也只看 validation 成績；在 `results.json` 裡，所有的 run 都看不到 `test_loss`。`selection_rule` 的運作邏輯很硬性：候選配置必須跑完所有預定的 seeds，才有資格比誰的平均 validation loss 最低；如果剛好同分，就照 id 的字典順序決定誰出線。

`finalize.py` 則會讀回 `protocol.json` 與已完成的訓練結果，驗證中間沒人偷改配置、篩選過程也完全符合原規則，確認無誤後才載入中選配置在每個 seed 存下的 checkpoint，拿去對保留測試集做唯一一次評估。它絕對不會看完 test 分數才回頭偷換 `selected`；誰要是跑去手動修改 `protocol.json` 的 learning rate 或偷換中選名單，測試程式當場就會抓到前後不一致。

如果看過結果後想針對新問題調參，請另外開一個 `study-b` 目錄，重新寫明假說跟驗證規則，讓審閱者（reviewer）一眼就能看出哪些決策是在開啟 test 集合之前就已經拍板的。

## 7．從失敗曲線找到下一個實驗

要是 loss 一開跑就變成非有限值（NaN 或 Inf），別急著討論方法優劣，先去檢查張量尺度、softmax 遮罩有沒有寫錯，以及 learning rate 是不是開太大。如果只有少數幾個 seeds 發散，也別把這些 runs 刪掉，照實保留下來並報告失敗比例，順便觀察初始梯度跟發散之間有沒有關聯。要是四格跑出來的分數全都差不多，試著調深模型 depth、拉高 learning rate 或延長訓練預算，而且記得每次只改一個變因。

`study.py` 遇到某個 run 失敗時，會把它的配置、seed、`failed_step`、錯誤訊息、已消耗 tokens 與發散前的曲線完整存起來，然後繼續把剩下的配置跑完；`report.md` 也會同步列出各組的失敗率。只要某個配置漏掉任何一個成功 seed，就會失去參與平均 loss 排名的資格；缺漏的配對組合一樣會把缺少的 seeds 列出來，讓大家先比對失敗率。只要四格都確實跑過並留下紀錄，而且被選中的那個候選配置順利跑完所有 seeds，系統就能接著開啟 heldout test；就算對照組中途發散也無妨，它的失敗紀錄會如實留在報告裡，成功候選組照樣可以量測保留集表現。至於想調整 learning rate 再戰，請一律另開新的 protocol。

你可以親手重現一次數值爆炸：把 `--learning-rate` 調成 `1e12` 跑一遍，打開 `results.json` 會發現「四配置 × 全部 seeds」的欄位一個都沒少。下載包裡也附了一份 `example-failures.json`，保留了 seeds 11、23、37 的真實失敗紀錄。這道回歸測試專抓一種常見的實驗程式 bug：第一個配置一發散就整個中斷，害最後報告裡只看得到倖存的成功者。

萬一在這份短序列資料上，反而是 Post-LN 跑贏了，不妨往這四個方向追查適用邊界：模型深度、最後一層的 normalization、資料本身的難度，以及總訓練預算。寫進研究報告時，把這個反例的條件寫得越精確越好；把意外的反例轉成下一個可檢驗的假說，遠比偷偷刪掉不符合期待的 seed 有價值多了。

如果看到 validation loss 穩定下降、test loss 卻一路往上飆，回頭檢查一下來源群組跟 token transition 的分布是不是有落差；如果 loss 確實降得比較低、訓練速度卻拖慢了，就把圖換成以「等牆鐘時間」為橫軸重畫一次學習曲線。下結論的時候，請把模型品質、訓練穩定性跟計算成本擺在同一個採用準則裡考量。

## 8．提出自己的方法

想自己動手改良架構，可以從調整 residual scale α 開始，把原本的 `x+F(x)` 換成 `x+αF(x)`。CLI 參數 `--residual-scale` 已經預先接進每一層的 `learner.norm_block` 了。開跑前，請依序做好兩件事：預測調降 α 會把初始梯度跟收斂速度往哪個方向推，然後用 `scale=0.5` 另開一個新 study，和 `scale=1` 跑出配對結果對照。

想做更深度的改動，可以試著讓 α 跟著深度縮放、替換 normalization 的統計量、調整 warmup 曲線形狀，或是加上自適應 clipping。每次做消融實驗，至少要留著「原方法」、「單獨加上新元件」與「拿掉關鍵元件」這三個對照組；要是你一次疊了兩個新技巧，就得補做一個 2×2 的消融矩陣把各自的貢獻拆開來。

把新方法放進訓練之前，先算清楚參數量跟 FLOPs 變動了多少，盡量讓總計算預算保持可比，不然就畫出一條完整的品質與成本取捨曲線。同時預先寫下你預期新方法會在什麼條件下失效（好比序列更短、網路更淺、或換成不同的資料 transition），並讓審閱者從中挑一個你還沒測過的條件當場驗證。

## 9．研究報告的完成標準

`exemplar.md` 展示了一份帶具體數據的標準報告。你交出來的版本，得能清楚回答這幾個問題：改了哪個機制？固定了哪些條件？所有 seeds 各自跑得怎樣？消融實驗推翻或修正了哪個判斷？哪個負面結果逼你縮小了結論範圍？下一個實驗為什麼值得再砸計算預算？

最終要交齊的產物共有七份：`hypothesis.md`、`learner.py`、`protocol.json`、`results.json`、`curves.svg`、`heldout.json` 與完整研究報告。審閱者會自己挑新的 seed、換一個網路深度或改寫 token 規則重跑一遍，要求你照新數據修訂結論。這樣一來，方法實作、實驗執行與研究判斷三個層面，各自都有白紙黑字的證據可供查核。

原始 Transformer 的架構與注意力機制出自 [Attention Is All You Need](https://research.google/pubs/attention-is-all-you-need/)。讀這篇經典論文時，對照著本專案裡的 causal self-attention、位置表示、feed-forward 與 residual 路徑，逐項說明我們的實驗改動究竟落在架構的哪個位置。


# 完成範例：LayerNorm 位置在短預算下的收益

## 結論與採用條件

在本次跑完的 20 個 runs 中，`pre-constant` 的平均 validation loss 最低，因此依照事前寫好的規則，選它進入保留測試。不過從五個配對 seeds 來看，它的平均優勢為 0.012620，percentile bootstrap 區間卻是 `[−0.016703, 0.041944]`（橫跨了零）。因此，目前的數據僅能支持它作為這份小型任務的候選配置，還不足以宣稱跨 seed 一致的品質優勢；下一步需要擴大獨立 seeds 數量並調整模型深度來驗證。

這份報告的所有數字都取自附帶的 `example-results.json`。實驗環境為 Windows 下的 PyTorch 2.0（CPU 單執行緒），過程中沒有下載任何外部語料。執行原始指令如下：

```powershell
python study.py --module reference --seeds 11 23 37 53 71 --steps 60 --output runs/study-a
python finalize.py --study runs/study-a --report runs/study-a/heldout.json
```

## 要重現的機制

本次重現的原論文是 Xiong et al., ICML 2020，核心在探討 LayerNorm 擺在 residual 路徑中的位置，如何影響模型初始化梯度與 warmup 表現。這裡的實作直接拿 `x+F(LN(x))` 跟 `LN(x+F(x))` 來比對，其餘超參數與架構完全一致。

原論文測的是語言建模、機器翻譯等大型任務；本實驗則設計了一個 16-token 的合成因果序列任務，以 next-token cross entropy 作為評估指標。模型設定為寬度 16、深度 4、序列長度 12，採用 AdamW 最佳化器，搭配 `learning rate=0.008` 與 `weight decay=0.01`；若開啟 warmup，則會在前 15 steps 線性拉升學習率。每個 run 固定訓練 60 steps，總計消耗 8,640 tokens。

## 比較條件

每個 seed 在四種配置下都從同一組初始參數出發，並用獨立的 sampler generator 鎖定每一步的 batch 順序。60 個 source groups 各自有三個版本，整組切分後剛好是 108 筆 train、36 筆 validation 與 36 筆 test。這輪流程會先行比較 validation 成績，確定獲選配置後才開啟 test 評估。

| Seed | pre-constant | pre-warmup | post-constant | post-warmup |
|---:|---:|---:|---:|---:|
| 11 | 0.722998 | 0.721555 | 0.783403 | 0.757448 |
| 23 | 0.792770 | 0.793704 | 0.757252 | 0.773990 |
| 37 | 0.787392 | 0.829091 | 0.826778 | 0.874902 |
| 53 | 0.749792 | 0.733329 | 0.738482 | 0.743097 |
| 71 | 0.727708 | 0.757885 | 0.737847 | 0.755999 |
| 平均 | **0.756132** | 0.767113 | 0.768752 | 0.781087 |

## 配對差與反例

主要對照鎖定在 `post-constant−pre-constant`。攤開個別結果，Seeds 11、37、71 這三組偏向 Pre-LN，但 23 與 53 卻是 Post-LN 表現更好。五組的平均差只有 0.012620，且 95% percentile bootstrap 區間跨過零。試想一下，如果報告裡只挑 seed 11 來展示，就會把單次實驗約 0.0604 的偶發優勢，誤寫成方法本身的穩定收益。

若改看有開啟 warmup 的條件，`post-warmup−pre-warmup` 的平均差為 0.013975，信賴區間為 `[−0.006686, 0.034636]`。有趣的是，兩種 normalization 位置在加上 warmup 後，平均 loss 反而都變高了：Post-LN 大約多出 0.012335，Pre-LN 則多出 0.010981。算下來 warmup 收益的差中之差僅約 −0.001354，代表在這份短預算資料下，兩者之間並沒有明顯的交互作用。

上述區間都是拿五個真正配對的 seeds，經過 4,000 次重抽計算出來的。下一輪實驗我會再增加獨立訓練的 seeds 數，確認目前僅由五次 run 撐起來的經驗分布到底穩不穩定。

## 梯度機制與品質結果如何對照

把五個 seeds 的初始梯度總 L2 拉出來看，Pre-LN 每一組都小於 Post-LN：例如 seed 11 是 0.794784 對上 0.899381，seed 71 則是 0.813672 對上 0.955833。這組現象確實跟「normalization 位置會改變梯度傳遞路徑」的理論機制相符。

至於為什麼最後的模型品質差異比較飄忽，有幾個實際原因：目前模型只有四層、資料的 transition 規則偏簡單，而且總訓練預算壓在短短 60 steps。一旦開啟 warmup，相當於把四分之一的更新步數都花在偏低的 learning rate 上，這反而把「收斂速度」與「數值穩定性」之間的取捨帶進了短預算的排名裡。後續我會分頭跑兩個實驗：一個加上各層梯度監控並把 depth 拉到 8 層；另一個則獨立將訓練拉長到 240 steps，看看 warmup 到了後期能不能把前期落後的差距追回來。

## 保留測試

照事前訂好的規則，依 validation 表現選出 `pre-constant` 後，它在五個 seeds 上的 test loss 分別為 0.768344、0.764869、0.822971、0.786769、0.769325，平均是 **0.782455**。這份 test 結果已經存進 `example-heldout.json`，且 `selected` 欄位保持為 `pre-constant` 未做更動。

## 原創延伸的實際結果

這裡我提出一個原創延伸：`residual_scale=0.5`。把每層 residual branch 對特徵表示（representation）的擾動幅度縮小一半後，預期初始梯度尺度會跟著往下降，但代價是短預算下的收斂速度可能會變慢。延用同一批五個 seeds、完全相同的 batch 順序與 60 steps 預算，我又多跑了 20 個 runs，並把主要比較固定為 `scale=1` 與 `scale=0.5` 在 `pre-constant` 上的配對差。

| 配置 | scale=1 平均 loss | scale=0.5 平均 loss | scale=1−0.5 |
|---|---:|---:|---:|
| pre-constant | 0.756132 | 0.753730 | 0.002402 |
| pre-warmup | 0.767113 | 0.768900 | −0.001787 |
| post-constant | 0.768752 | 0.758023 | 0.010729 |
| post-warmup | 0.781087 | 0.781482 | −0.000395 |

`pre-constant` 的配對信賴區間落在 `[−0.018910, 0.021891]`，說明這點微幅的平均優勢目前還站不穩。不過從梯度來看，`scale=0.5` 確實把 Pre-LN 的平均初始梯度 L2 壓低到 0.722991，Post-LN 也降到 0.790343。縮放係數確實在梯度尺度上產生了預期作用，至於值不值得正式採用，還得丟進更深的模型與新資料裡檢驗品質跟成本的表現。

這波延伸一樣只用 validation 集合做探索，完整數據都收在 `example-extension.json`。接下來要跑的確認實驗，會換上全新的資料 seed、split seed 與一組新訓練 seeds：

```powershell
python study.py --module learner --seeds 101 103 107 109 113 --steps 240 --depth 8 --residual-scale 0.5 --data-seed 2027 --split-seed 103 --output runs/confirm-a
```

我會在同一份新資料上用 `scale=1` 再重跑一次，維持嚴格的配對條件。如果跑出來的品質反而變差，我會如實保留這份負面結果，再試著讓 scale 隨著網路深度動態縮放；如果品質明顯改善，就拿掉 warmup 或改動 depth，確認這筆收益是不是依賴了其他條件。到時候審閱者（reviewer）可以直接指定沒測過的 seed 和 transition 機率重跑，要我依新結果修訂這套做法的適用條件。

## 同儕審查問題

1. 在這組四層模型的結果裡，哪些結論已經足以用來檢驗機制，哪些部分還非得靠加深 depth 的實驗來驗證不可？
2. 相同的 seeds 是否真的鎖死了初始參數與所有 batch 順序？專案裡是哪一個測試在把關這件事？
3. 如果改成以相同的 `elapsed time` 作為比較基準，這四格配置應該重新輸出並對照哪些數據？
4. seed 23 跑出來的負面結果，如何迫使你修正原本的研究主張？
5. 既然這輪已經看過一次 test 集合的成績，下一個確認實驗該怎麼重新準備全新的評估資料？

原始來源：https://proceedings.mlr.press/v119/xiong20b.html
