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

這份預設 protocol 問：「在固定 learning rate 與訓練 tokens 下，Pre-LN 是否改善早期 optimization？」主指標是每個 seed 最終 validation cross entropy 的平均，輔助指標包含初始梯度 L2、逐步 loss、elapsed time。

在開始前寫出預期方向與撤回條件。例如預期 Pre-LN 無 warmup 比 Post-LN 無 warmup 的 loss 低；如果差異跨 seed 改變方向、配對區間跨零，先縮小為「這個預算下尚未看到穩定優勢」，並檢查 depth 或 learning rate 是否足以激發機制。若結果顯示 Post-LN 較好，就把這個反例與配置寫進結論。

不要先跑十組 learning rate 再把最好的一組當成原始假說。探索得到的設定可以成為下一次新 protocol；它有自己的輸出目錄、seeds 與驗證規則。

## 3．公平比較需要哪些固定條件

對每個 seed，四個配置使用同一組初始參數。模型建立的參數順序相同，改動發生在 forward 的 normalization 位置。獨立的 sampler generator 保持每一步 batch 索引相同，避免因某種方法多呼叫一次亂數，就把後續資料順序全部換掉。

資料共有 60 個來源群組，每組三個版本；整組分到 train／validation／test。訓練約 60%、validation 約 20%、test 約 20%，具體 row indices 寫入 results.json。每個切分都要非空，不能重複 row、漏 row，或把同一 source 拆到兩邊。測試會刻意把一個版本移到另一邊，確認程式拒絕這個資料洩漏。

每個 run 的訓練 token 預算為 steps×batch_size×sequence_length。預設 60×12×12=8,640 tokens，五個 seeds、四個配置合計 172,800 tokens。計時另外報告；同 tokens 與同時間各回答一個實際成本問題。

共同使用 AdamW、相同 weight decay、寬度 16、深度 4、causal mask 與最後的 LayerNorm。模型的每一層都呼叫 learner.norm_block，修改它會改變訓練結果。

## 4．四格消融怎麼讀

| 配置 | Normalization | Learning rate |
|---|---|---|
| pre-constant | residual branch 之前 | 一開始就用目標值 |
| pre-warmup | residual branch 之前 | 前四分之一 steps 線性升高 |
| post-constant | residual addition 之後 | 一開始就用目標值 |
| post-warmup | residual addition 之後 | 前四分之一 steps 線性升高 |

先比較同一欄位只改一個因素的兩格。Post-LN 的 warmup 收益，和 Pre-LN 的 warmup 收益若不同，就是交互作用的線索。用差中之差表達：(post-constant−post-warmup)−(pre-constant−pre-warmup)。把每個 seed 的差中之差算出來，再做配對區間。

如果只比較 pre-constant 與 post-warmup，會同時改兩個因素，難以判斷哪個機制帶來差異。四格設計讓你能指出 normalization 主效應、warmup 主效應，以及兩者的交互作用。

檢查初始梯度時，也看各層的分布。總 L2 很大可能由少數層主導；進階任務加入每層 gradient norm，畫出 depth 與位置的關係，再對照原論文的分析位置。

## 5．配對 seeds 與不確定性

令第 s 個 seed 的差為 d_s=loss_baseline,s−loss_candidate,s；正值表示 candidate 較好。配對比較保留共同初始化與資料順序帶來的相關性。先算每個 seed 的差，再重抽這些差的索引。

例如 baseline=[10,20,30,40,50]，candidate=[9,19,29,39,49]，每個配對差都等於 1。配對 bootstrap 的區間也是 [1,1]。若把 candidate 倒序再配，平均仍是 1，區間卻會很寬，這個反例會直接抓到配對順序遺失。

paired_interval 做 4,000 次重抽，使用每次的平均差，再取 2.5% 與 97.5% 分位數。報告明列 seed 數與 percentile 方法。增加 bootstrap 次數會讓同一經驗分布的估計較平滑；要改善對 seed 變異的理解，增加真正獨立的訓練 runs。正式延伸練習至少跑 20 個 seeds，再檢查區間與結論是否穩定。

再驗一個非退化例子：20 個差中有 16 個 +1、4 個 −1，平均差是 0.6。直接對原始差取分位數會得到 [−1,1]；以 seed=7 對「重抽後的平均差」做 4,000 次 bootstrap，95% 區間是 [0.2,0.9]。checks.py 以獨立逐次抽樣與線性插值重算 mean、上下界及正差比例，能抓到估計對象選錯的實作。

參考 Agarwal 等人的 [Deep RL at the Edge of the Statistical Precipice](https://agarwl.github.io/rliable/) 對少量 runs 評估不確定性的討論。本專案以單一任務配對差為估計對象；跨多個資料任務時，需把任務與 seeds 的重抽層級一起設計。

## 6．如何使用保留測試集

study.py 啟動時就寫 protocol.json。訓練只讀 train，選擇設定只讀 validation；results.json 的每個 run 都沒有 test_loss。selection_rule 先要求候選配置完成全部預定 seeds，再選最低平均 validation loss，同分以 id 字典序決定。

finalize.py 讀回 protocol 與已完成的結果，確認配置未被更改、選擇符合原規則，再載入被選中配置的每個 seed checkpoint，對保留 test 評估。它不會把 test 成績再拿去改 selected。若改 protocol 的 learning rate 或手動換 selected，測試會抓到前後不一致。

下一個研究問題若需要重新調參，建立 study-b，重新指定假說與驗證規則。讓 reviewer 看得出哪些選擇發生在 test 開啟之前。

## 7．從失敗曲線找到下一個實驗

loss 一開始就非有限值：檢查尺度、softmax 遮罩和 learning rate；先驗數值，再討論方法優劣。只有某些 seeds 發散：保留這些 runs，報失敗比例，觀察初始化梯度與失敗是否相關。四格都差不多：增加 depth、提高 learning rate 或延長預算，並一次只改一個條件。

study.py 會為每個失敗 run 留下配置、seed、failed_step、錯誤、已消耗 tokens 和截至失敗前的曲線，然後繼續其他配置。report.md 同時列出各配置失敗率。只要某配置少了一個成功 seed，就不參與平均 loss 的選擇；有缺失的配對也會列出缺少的 seeds，先比較失敗率。四格都執行並留下結果後，選中的配置須完成全部 seeds，才能開 heldout test；對照組發散會留在報告中，仍可量測成功候選的 heldout 表現。下一次調整 learning rate 時開新 protocol。

可以親手重現數值失敗：把 --learning-rate 設成 1e12，觀察 results.json 仍有四配置×全部 seeds 的結果。下載包附 example-failures.json，保留 seeds 11、23、37 的實際失敗記錄。這個回歸案例會抓到「第一個發散就中斷，結果只剩成功者」的實驗程式錯誤。

若 Post-LN 在這份短序列上反而較好，檢查模型深度、最後的 normalization、資料難度與訓練預算如何改變適用範圍。研究報告應精確寫出這個反例；把反例改成下一個可檢驗假說，比刪除不符合期待的 seed 更有價值。

當 validation 明顯下降而 test 上升，先比較來源群組與 token transition 的分布。當 loss 下降卻速度退步，按等牆鐘時間重新畫學習曲線。做結論時把品質、穩定性與成本放進同一個採用條件。

## 8．提出自己的方法

起點是 residual scale α：把 x+F(x) 改成 x+αF(x)。CLI 的 --residual-scale 已接進每一層的 learner.norm_block。先預測 α 對初始梯度與收斂速度的方向，再用 scale=0.5 建立新 study，與 scale=1 的配對結果比較。

更深入的改動可以是隨深度縮放 α、替換 normalization 統計、改變 warmup 形狀或加入自適應 clipping。每次至少保留原方法、單獨新增元件、移除關鍵元件三個對照。若同時加了兩個技巧，補一個 2×2 消融來拆解貢獻。

新增方法前算參數量與 FLOPs 的變化；保持預算可比較，或提供品質／成本曲線。提出預期會失敗的條件，例如更短序列、更淺網路、不同資料 transition，請 reviewer 從其中挑一個沒跑過的條件。

## 9．研究報告的完成標準

exemplar.md 展示一份有具體結果的報告。你的版本要能回答：改了哪個機制？固定了什麼？所有 seeds 如何？消融改變了哪個判斷？哪個負面結果縮小了結論？下一個實驗為何值得花計算預算？

交付 hypothesis.md、learner.py、protocol.json、results.json、curves.svg、heldout.json 與報告。Reviewer 在新 seed、另一個 depth 或不同 token 規則上重跑，再要求你根據新結果修訂結論。方法實作、實驗執行與研究判斷各自有可查看的產物。

原始 Transformer 的架構與注意力來自 [Attention Is All You Need](https://research.google/pubs/attention-is-all-you-need/)。閱讀它時對照本專案的 causal self-attention、位置表示、feed-forward 和 residual 路徑，逐項說明實驗改動發生在哪裡。


# 完成範例：LayerNorm 位置在短預算下的收益

## 結論與採用條件

本次 20 個 runs 中，pre-constant 的平均 validation loss 最低，因此依事先寫好的規則選它做保留測試。五個配對 seeds 的平均優勢是 0.012620，percentile bootstrap 區間為 [−0.016703, 0.041944]。下一步會擴大獨立 seeds 並改變 depth；目前的數據支持它作為這份小型任務的候選配置，尚未形成跨 seed 一致的品質優勢。

本報告的數字來自附帶 example-results.json。這次實驗在 Windows、PyTorch 2.0、CPU 單執行緒完成，沒有下載外部語料。原始命令如下。

```powershell
python study.py --module reference --seeds 11 23 37 53 71 --steps 60 --output runs/study-a
python finalize.py --study runs/study-a --report runs/study-a/heldout.json
```

## 要重現的機制

原論文是 Xiong et al., ICML 2020，研究 LayerNorm 在 residual 路徑中的位置如何影響初始化梯度與 warmup。這裡的實作直接比較 x+F(LN(x)) 與 LN(x+F(x))，其餘參數結構相同。

原文涵蓋語言建模、翻譯等任務；本實驗的任務是 16-token 合成因果序列，度量 next-token cross entropy。模型寬度 16、深度 4、序列長度 12、AdamW、learning rate=0.008、weight decay=0.01。warmup 使用前 15 steps 線性升高；每個 run 訓練 60 steps、8,640 tokens。

## 比較條件

每個 seed 在四個配置中使用相同初始參數。獨立 sampler generator 保持每步 batch 一致。60 個 source groups 各有三個版本，按整組分為 108／36／36 筆 train／validation／test。這次先比較 validation，再固定配置開啟 test。

| Seed | pre-constant | pre-warmup | post-constant | post-warmup |
|---:|---:|---:|---:|---:|
| 11 | 0.722998 | 0.721555 | 0.783403 | 0.757448 |
| 23 | 0.792770 | 0.793704 | 0.757252 | 0.773990 |
| 37 | 0.787392 | 0.829091 | 0.826778 | 0.874902 |
| 53 | 0.749792 | 0.733329 | 0.738482 | 0.743097 |
| 71 | 0.727708 | 0.757885 | 0.737847 | 0.755999 |
| 平均 | **0.756132** | 0.767113 | 0.768752 | 0.781087 |

## 配對差與反例

主要比較是 post-constant−pre-constant。Seeds 11、37、71 支持 Pre-LN，23 與 53 則支持 Post-LN。五組平均差為 0.012620，95% percentile bootstrap 區間跨過零。只展示 seed 11 會把一個約 0.0604 的單次優勢錯寫成整體收益。

在 warmup 條件下，post-warmup−pre-warmup 的平均差為 0.013975，區間 [−0.006686, 0.034636]。兩個 normalization 位置都出現 warmup 的平均 loss 較高：Post-LN 約多 0.012335，Pre-LN 約多 0.010981。warmup 收益的差中之差約 −0.001354，這份短預算資料沒有顯示明顯交互作用。

這些區間使用五個真正配對 seeds，重抽 4,000 次。下一輪會增加獨立訓練 seeds，檢查目前由五次 run 形成的經驗分布是否穩定。

## 梯度機制與品質結果如何對照

Pre-LN 的初始梯度總 L2 在五個 seeds 都小於 Post-LN。例如 seed 11 為 0.794784 對 0.899381，seed 71 為 0.813672 對 0.955833。這與 normalization 位置改變梯度路徑的機制相符。

最終品質的差異較不穩定。模型只有四層、資料 transition 簡單，而且總預算只有 60 steps。warmup 把四分之一更新安排在較低 learning rate，可能把速度與穩定性的取捨帶進固定短預算的排名。下一個實驗會量各層梯度，並把 depth 改成 8；另一個獨立實驗延長至 240 steps，觀察 warmup 後期是否追回差距。

## 保留測試

依 validation 選擇 pre-constant 後，五個 seeds 的 test loss 為 0.768344、0.764869、0.822971、0.786769、0.769325，平均 **0.782455**。test 結果保存在 example-heldout.json；selected 保持 pre-constant。

## 原創延伸的實際結果

我提出 residual_scale=0.5：縮小每層 residual branch 對表示的擾動，預期初始梯度尺度會下降，但可能延緩短預算收斂。採相同五個 seeds、相同 batch 順序與 60 steps，再執行 20 個 runs。主要比較固定為 scale=1 與 scale=0.5 的 pre-constant 配對差。

| 配置 | scale=1 平均 loss | scale=0.5 平均 loss | scale=1−0.5 |
|---|---:|---:|---:|
| pre-constant | 0.756132 | 0.753730 | 0.002402 |
| pre-warmup | 0.767113 | 0.768900 | −0.001787 |
| post-constant | 0.768752 | 0.758023 | 0.010729 |
| post-warmup | 0.781087 | 0.781482 | −0.000395 |

pre-constant 的配對區間是 [−0.018910, 0.021891]；這個小幅平均收益尚不穩定。scale=0.5 的 Pre-LN 平均初始梯度 L2 降為 0.722991，Post-LN 為 0.790343。縮放確實改變了梯度尺度，是否值得採用還要看更深模型與新資料下的品質／成本。

本延伸以 validation 作探索，完整數字在 example-extension.json。下一個確認實驗使用新資料 seed、split seed 與新訓練 seeds：

```powershell
python study.py --module learner --seeds 101 103 107 109 113 --steps 240 --depth 8 --residual-scale 0.5 --data-seed 2027 --split-seed 103 --output runs/confirm-a
```

我會在相同新資料上再跑 scale=1，保持配對條件。若品質變差，保留結果並測試 scale 隨 depth 變化；若品質改善，移除 warmup 或改 depth，確認收益是否依賴另一個因素。Reviewer 可以指定尚未測過的 seed 及 transition 機率，重跑後要求我修訂採用條件。

## 同儕審查問題

1. 使用四層模型的結果，哪一部分是在檢驗機制，哪一部分仍需要 depth 擴展實驗？
2. 相同 seeds 是否也真的固定了初始參數和所有 batch 順序？哪個測試驗證這件事？
3. 若改成相同 elapsed time，四格配置的比較應重新輸出哪些數據？
4. seed 23 的負面結果如何改變研究主張？
5. 先看過這次 test 後，下一個確認實驗該怎麼準備新的評估資料？

原始來源：https://proceedings.mlr.press/v119/xiong20b.html
