# 從反向傳播到分散式訓練

這組實驗讓你親手驗證五個核心問題：梯度怎麼沿著共用節點累加、Transformer 怎麼防止偷看未來、消融改動是否真的改善保留資料、GPU 訓練為什麼有時反而比 CPU 慢，以及多行程訓練的更新結果是否與單機完全一致。

建議拆成六次完成，每次約 45 至 60 分鐘。前半段只用 Python 標準函式庫，後半段則使用 PyTorch。消融與因果注意力實驗採用程式生成的合成資料，文字訓練則附帶 24 段原創工程語料，全程不用另外下載外部資料集。

## 開始

請在解壓後的專案目錄依序執行：

~~~powershell
python test_core.py
python test_learner.py
python autograd.py
python experiment.py --quick
python check_exercises.py --solution starter
~~~

前面四道指令都應該順利通過；最後一道會抓出 `starter.py` 裡刻意留下的六個行為錯誤，修好三個指定函式後再重跑即可。如果想對照完整解答，可以執行：

~~~powershell
python check_exercises.py --solution reference
~~~

執行環境需要 Python 3.9 以上版本。PyTorch 部分則需要 torch 2.0 以上，請依 [PyTorch 安裝頁](https://pytorch.org/get-started/locally/) 挑選符合你 Python、作業系統與 CUDA 版本的 wheel。環境就緒後直接執行：

~~~powershell
python test_torch.py
python tiny_transformer.py --device cpu --steps 180 --ablate
python profile_model.py --device cpu --batch 32
python ddp_lab.py --world 2
~~~

若有 GPU 可用，接著跑這組 CUDA 實驗：

~~~powershell
python tiny_transformer.py --device cuda --steps 180 --ablate --output runs/cuda
python profile_model.py --device cuda --batch 32 --output runs/profile-cuda-32
python profile_model.py --device cuda --batch 256 --output runs/profile-cuda-256
python profile_model.py --device cuda --backend sdpa --batch 256 --output runs/profile-sdpa
~~~

`runs/` 目錄用來收集 JSON 報告、模型權重與 profiler trace，並未納入教材原始碼；你也可以透過 `--output` 指定到其他資料夾。

## 1. 用數字追一次反向傳播

令 `x=3`、`t=x×x`、`L=t×t+t`。前向計算得到 `t=9`、`L=90`，反向推導如下：

| 路徑 | 局部導數 | 傳回的梯度 |
|---|---:|---:|
| L=t×t+t | 2t+1=19 | dL/dt=19 |
| t=x×x 的左邊 x | x=3 | 19×3=57 |
| t=x×x 的右邊 x | x=3 | 19×3=57 |
| 兩條路匯到 x | 相加 | dL/dx=114 |

如果把累加寫成直接賦值（`=`），第二條路傳回來的梯度就會把第一條蓋掉。`autograd.py` 的每個 primitive 都會記住前向的運算元，反向時再把 upstream gradient 乘上局部導數。由於 `backward` 嚴格依照反向拓樸順序執行，共用的中間節點一定會等所有下游貢獻都到齊之後，才往父節點傳遞。

本課的 `Value.backward` 每次都會重新計算整張圖的梯度；PyTorch 的葉節點梯度則預設採取累加模式，所以訓練迴圈每一步開始前都要先呼叫 `optimizer.zero_grad(set_to_none=True)`。可以對照 [Autograd mechanics](https://docs.pytorch.org/docs/stable/notes/autograd.html)，體會這兩種 API 設計的取捨。

### 動手修

打開 `starter.multiply_gradients(left, right, upstream)`，補上兩個輸入各自的梯度計算，並自己加一個 `left=right` 的測試案例，說明「數值剛好相等的兩個節點」與「同一個節點被重複使用兩次」在計算圖上走法有什麼不同。

數值梯度檢查採用中心差分：

gᵢ ≈ [L(θ+εeᵢ)−L(θ−εeᵢ)]/(2ε)

在 gradcheck 裡把 `ε` 從 `10⁻²` 調降到 `10⁻⁸`，你會看到截斷誤差先縮小，之後浮點數消去誤差卻開始往上攀升。至於 ReLU 在 `0` 點沒有唯一導數，測試會刻意選離 `0` 足夠遠的輸入值——這正是設計數值測試時挑選測例的關鍵考量。

`binary_cross_entropy` 採用 `softplus(z)−yz`，其中 `softplus(z)=max(z,0)+log(1+exp(−|z|))`，就算輸入高達 ±1000 也能算出有限的數值。你可以試著把它改回 `log(1+exp(z))`，親眼重現一次數值溢位。

## 2. 用消融拆出改善的來源

`experiment.py` 會生成 320 筆二維資料，標籤規則是 `x₁x₂>0`。資料固定切分成 192 筆訓練、64 筆驗證與 64 筆測試，調整 seed 只會改變初始參數與 mini-batch 的抽樣順序。

兩個模型的訓練流程完全相同：

- `linear` 只使用 `x₁` 與 `x₂`。
- `interaction` 則額外使用 `x₁x₂`。

`linear` 只能畫出一條直線邊界，面對 XOR 分布在兩個對角象限的正類樣本時根本包不住，必須靠非線性表示能力才能解開。用同一個 seed 成對比較兩組模型的 loss，會比單純挑出最好的一次 run 更容易判斷改善到底來自表示能力還是運氣好的初始化。完整指令會跑過五個 seeds，報出驗證 loss 的平均與樣本標準差；等根據驗證集選定表示方式後，才打開保留測試集看最後分數。

在我們的測試環境跑 quick run，兩組的驗證平均 loss 約為 `0.419` 與 `0.696`，保留測試正確率約 `95.3%`。這些數字是教材合成任務的實測結果；當你重跑完整五個 seed 時，請以自己輸出的 JSON 數據為準。

### 可反駁的研究練習

動手前先寫下可驗證的假設：「加入 interaction 特徵後，五個 seed 的驗證 loss 平均至少下降 0.15。」固定資料、steps 與學習率後跑完實驗。接著在資料裡加入 10% 的標籤雜訊，重新產生一份帶有版本名稱的資料設定並再比較一次。用所有 seeds 的成對結果回答這項改善是否依然成立，同時列出靠近決策邊界的失敗樣本。

如果需要調整 learning rate，請一律透過驗證集挑選設定。一旦你已經看過保留測試集的結果、而且它影響了下一輪設計決策，就必須另外留出一批全新的測試資料。隨機種子與決定性運算的控制細節，可參考 [PyTorch Reproducibility](https://docs.pytorch.org/docs/stable/notes/randomness.html)。

## 3. 寫出因果注意力

TinyTransformer 採用兩層 pre-norm block，每層配置 4 個 attention heads、寬度 `width=32`、殘差連接與 GELU feed-forward。資料流經各層的張量形狀如下：

| 位置 | shape |
|---|---|
| token IDs | B×T |
| token embedding + position embedding | B×T×32 |
| 每個 head 的 Q、K、V | B×4×T×8 |
| QKᵀ / √8 | B×4×T×T |
| 每列 softmax 後乘 V | B×4×T×8 |
| 合併 heads 並投影 | B×T×32 |
| vocabulary logits | B×T×17 |

核心公式為 `Attention(Q,K,V)=softmax(QKᵀ/√dₖ+M)V`，其中遮罩 `M` 在未來位置為負無限大、其餘位置為 `0`。[原始 Transformer 論文](https://arxiv.org/abs/1706.03762) 第 3 節說明了背後的架構設計。

順序上必須先做遮蔽、再做 softmax。如果反過來先做 softmax 再把未來權重歸零，剩下的權重總和就不再是 1。此外，`starter.causal_attention` 同時存在未來資訊洩漏與大 logits 溢位兩個問題；修正時要先減去每一列最大值做平移，再只針對可見的 prefix 做正規化。

### 這個任務在學什麼

每筆樣本都是一對不同 token 的交替序列，例如 `3,11,3,11…`，模型要根據前綴預測下一個 token。由於第一個位置只看過 `3`，根本不可能猜出配對的是 `11`，所以訓練與評估都從位置 1 才開始計分。同一對 token 的正反兩種排列會被放進同一個切分裡，確保驗證與測試集裡的配對在訓練階段從未出現過。

加上 `--ablate` 會直接拿掉整條 attention 分支，只保留 token、位置嵌入、feed-forward 與完全相同的訓練預算，並跑完三個相同 seeds 讓你比較有無跨位置資訊的差距。你也可以自己補上「只看前一個位置」和「拿掉 position embedding」兩個變體，分析到底哪一種資訊才真正支撐了這個任務。

`test_torch.py` 會檢查四件事：改動未來 token 時 prefix logits 不能改變、第 `i` 個輸出的梯度不能流到 `i` 之後的輸入、手寫 attention 與 PyTorch SDPA 數值一致、以及模型存檔再載入與 CPU／CUDA 上的梯度表現。

## 3B. 換成真正的文字訓練與中斷續跑

`train_text.py` 採用 byte-level 詞彙表（共 256 種 bytes），會讀取 UTF-8 文字檔並以空白行切分文件。在切分 train、validation 與 test 之前，程式會先去除內容完全相同的文件，並確保整篇文件一起分組。訓練時只從 train 文件抽取視窗，驗證則使用固定且目標不重疊的視窗。你可以先用內附的 24 段原創工程語料把流程跑通，再用 `--corpus` 指向自己的文字檔。

~~~powershell
python train_text.py --steps 60 --output runs/text
python train_text.py --steps 120 --resume runs/text/checkpoint.pt --output runs/text-resumed
python train_text.py --steps 120 --resume runs/text-resumed/checkpoint.pt --evaluate-test --output runs/text-final
python test_text.py
~~~

請注意 `--steps` 代表包含先前進度在內的「總步數」，所以從 `60` 續訓到 `120` 實際上只會再多跑 60 步。checkpoint 內部保存了原始資料切分、模型權重、AdamW 狀態、已完成步數與 batch sampling generator；續訓時會沿用原本保存在 checkpoint 裡的語料，想更換語料請搭配 `--corpus` 開啟新訓練。`test_text.py` 會核對「一口氣訓練 30 步」與「訓練 15 步存檔再續訓到 30 步」的結果，兩邊的每個參數與驗證數字都必須分毫不差。

訓練完可以執行 `python generate_text.py --checkpoint runs/text-resumed/checkpoint.pt --prompt "A model" --temperature 0.8 --seed 7`。試著比較 `temperature=0` 的貪婪解碼，以及 `0.5` 和 `1.2` 在重複度、罕見字元與句子變化上的差別；只要固定 `seed`，就能重現完全相同的取樣結果。

在這個文字任務裡，每個位置都要預測下一個 byte，所以從位置 0 就計算 loss。把 log loss 除以 `ln(2)` 就能換算成 bits per byte——日後如果要比較不同 tokenizer 的模型，也一定要先統一這類評估單位。平常調參數只看 validation，`--evaluate-test` 留到最後要對保留文件做最終評測時才開啟。

換成自己的資料集前，記得先確認文件之間是否真的獨立。如果遇到同一篇文章的不同修訂版、同一段對話或同一份程式碼的複本，就應該依照來源群組切分；直接把整份語料接起來隨機切視窗，很容易讓幾乎重複的片段同時跨進訓練與測試集。延伸練習可以試著修改 `load_splits` 的分組規則，再做一個刻意洩漏的對照組，實測資料洩漏到底灌水了多少分數。

## 4. 讓 profiler 決定調校順序

`profile_model.py` 會先 warm up 五步，再單獨量測 12 個完整訓練 step（包含 forward、backward 與 optimizer），並且在 CUDA 計時前後做同步；另一段則另外開啟 profiler，專門記錄各個 operator 的耗時、記憶體與 Chrome trace。把兩段分開，才不會讓 profiler 本身的追蹤開銷混進 step 時間裡。

拿到結果後，先到 `operators.txt` 找出 self time 最高的幾個操作，再去 trace 裡觀察 CPU 準備、kernel 啟動與 GPU 實際運算之間是不是有大片空檔。小模型在 `batch=32` 時，GPU 常常卡在頻繁啟動短小 kernel 的固定成本；當你把 batch 拉大後，就可以直接看到 tokens/s 拉升了多少、peak memory 又增加多少。

把後端從 `manual` 換成 `sdpa` 時，務必保持權重、輸入形狀與 batch 一致，先讓 `test_torch.py` 通過數值一致性檢查，再來比較速度。PyTorch 會依硬體與輸入規格自動挑選底層的 SDPA 實作，實際走哪一條路徑打開 profiler 就看得到。官方範例可參考 [Profiler](https://docs.pytorch.org/tutorials/recipes/recipes/profiler_recipe.html) 與 [SDPA](https://docs.pytorch.org/tutorials/intermediate/scaled_dot_product_attention_tutorial.html)。

### GPU 記憶體估算

如果一個 10 億參數的模型全程用 FP32 訓練，光權重就要 4 GB、梯度 4 GB、Adam 的一階與二階狀態合計 8 GB，基本盤就是 16 GB，這還沒算上 activation、運算暫存與框架配置開銷。拉大 batch 主要會讓 activation 暴增，而 optimizer state sharding 省下的則是跟參數綁在一起的常駐記憶體。先搞清楚究竟是哪一項撞到容量牆，再來決定要用 activation checkpointing、混合精度還是 FSDP。

要注意 Profiler 回報的 `peak_allocated_bytes` 只計算 PyTorch allocator 的峰值配置量；如果要評估整張 GPU 的總記憶體壓力，還得把其他行程與快取空間一起算進來。建議實際跑一次 `batch 32→256` 的對照實驗，拆解哪些項目呈線性成長、哪些屬於固定成本。

## 5. 分散式梯度何時等於單機梯度

`ddp_lab.py` 會啟動兩個真實的 Python 行程，各自讀入一半的訓練資料。兩邊從完全相同的初始參數出發，每一步對各自的 local mean loss 求梯度，再透過 DDP 同步；同一時間，還有一個中央模型直接針對全部資料的 mean loss 做更新。跑完 12 步後，每個 rank 的參數不僅要彼此一致，跟中央模型的最大誤差也必須小於測試容許值。

當每個 rank 都有剛好 `m` 筆資料時：

g = (1/N) Σᵣ [(1/m) Σᵢ ∇ℓᵣᵢ] = (1/Nm) Σᵣᵢ ∇ℓᵣᵢ

但如果 rank 0 拿到 3 筆、rank 1 拿到 5 筆，直接平均兩個 local mean 就會讓小批次裡的單筆資料權重偏高。執行 `python ddp_lab.py --world 2 --uneven` 會使用 3 與 5 筆的不等分切分，並把 local loss 乘上 `N·mᵣ/Σmᵣ` 來修正；試著拿掉這個權重，你就能重現與中央模型對不上的計算錯誤。另外務必注意，每個 rank 都必須按完全相同的順序參與 collective——只要只在 rank 0 呼叫 `all_reduce`，其他 rank 就會卡死在配對等待中。設計細節與 API 用法可參考 [DDP tutorial](https://docs.pytorch.org/tutorials/intermediate/ddp_tutorial.html)。

### 算出擴充的轉折點

`collectives.py` 會列出 ring reduce-scatter 與 all-gather 每一步的傳送對象，並套用理想鏈路模型來估算成本：

每個 rank 的傳送量 = 2(N−1)S/N  
通訊時間 ≈ 2(N−1)α + 2(N−1)S/(Nβ)

其中 `S` 代表全部梯度的 bytes 數，`α` 是每輪延遲，`β` 則是頻寬（bytes/s）。代入 400 MiB、4 ranks、100 Gbit/s 與 `α=5 μs`，會得到每個 rank 傳送 600 MiB、通訊約 50.36 ms。如果單 rank 原本要算 320 ms，四等分後變成 80 ms；在完全沒有通訊與計算重疊的情況下，每步大約 130.36 ms，加速約 2.45 倍、擴充效率約 61%。試著自己算算看 16 ranks 的情況，你就會明白為什麼通訊最終會反過來支配整個 step time。

DDP 腳本裡也實測了 Gloo 後端的 1 MiB `all_reduce`，實際選用的演算法會隨 backend 而異。實務上會透過量測找出合適的 bucket size，再把梯度通訊藏進反向傳播的計算空檔裡重疊執行；跨節點擴展時，則要把 PCIe、NVLink、網卡與共享網路拓樸一起放進討論。想看完整的 backend 與 collective 語義，可查閱 [torch.distributed](https://docs.pytorch.org/docs/stable/distributed.html)。

## 6. 交付一份能被同事推翻的實驗報告

請完成 `report.md`，交代你的核心假設、資料切分、模型差異、所有 seeds 跑分、主要指標、失敗切片分析、profiling 結果、通訊成本估算以及設計取捨。挑出一個帶來最大收益的改動，同時清楚寫下「出現什麼測試結果時，你會直接撤回這個結論」。

接著請一位審閱者從頭重跑你的兩道指令、修改其中一項條件，並試著找出一個反例；你再根據回饋同步修正程式與報告。這一輪的驗收標準很明確：程式能穩定重跑、所有數字都能對應回實際輸出、解釋撐得住因果／梯度／資料切分測試，而且審閱者能講得出這套設計在什麼條件下才值得採用。

接下來的一個月，你可以把合成資料換成真實來源且具使用權的任務資料集，繼續維持版本化的資料切分，並陸續補齊資料載入、checkpoint 存檔、故障後恢復、服務端推論與線上監控指標。記住每週只交付一個「條件受控、可以互相比較」的實驗，千萬不要一口氣同時改資料、改模型、改 loss 又改部署設定。
