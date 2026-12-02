# 從反向傳播到分散式訓練

這組實驗讓你親手回答五個問題：梯度怎麼沿著共用節點相加、Transformer 怎麼避免偷看未來、改動是否真的改善保留資料、GPU 為什麼可能比 CPU 慢、多程序訓練是否得到與單程序相同的更新。

建議分六次完成，每次 45–60 分鐘。第一次使用 Python 標準函式庫；後半段使用 PyTorch。消融與注意力實驗使用程式生成的合成資料；文字訓練附帶 24 段原創工程語料。執行時不用下載資料集。

## 開始

在解壓後的專案目錄執行：

~~~powershell
python test_core.py
python test_learner.py
python autograd.py
python experiment.py --quick
python check_exercises.py --solution starter
~~~

前四個指令應成功。最後一個指令會指出 starter.py 的六個行為錯誤；修好三個函式後重跑。比較自己的答案時用：

~~~powershell
python check_exercises.py --solution reference
~~~

需要 Python 3.9 以上。PyTorch 部分使用 torch 2.0 以上；依 [PyTorch 安裝頁](https://pytorch.org/get-started/locally/) 選擇符合 Python、作業系統與 CUDA 的 wheel。已有可用環境時直接執行：

~~~powershell
python test_torch.py
python tiny_transformer.py --device cpu --steps 180 --ablate
python profile_model.py --device cpu --batch 32
python ddp_lab.py --world 2
~~~

GPU 實驗：

~~~powershell
python tiny_transformer.py --device cuda --steps 180 --ablate --output runs/cuda
python profile_model.py --device cuda --batch 32 --output runs/profile-cuda-32
python profile_model.py --device cuda --batch 256 --output runs/profile-cuda-256
python profile_model.py --device cuda --backend sdpa --batch 256 --output runs/profile-sdpa
~~~

runs/ 收集 JSON 報告、模型權重與 profiler trace，不納入教材原始碼。指令的 --output 可以指到其他資料夾。

## 1. 用數字追一次反向傳播

令 x=3，t=x×x，L=t×t+t。前向得到 t=9、L=90；反向：

| 路徑 | 局部導數 | 傳回的梯度 |
|---|---:|---:|
| L=t×t+t | 2t+1=19 | dL/dt=19 |
| t=x×x 的左邊 x | x=3 | 19×3=57 |
| t=x×x 的右邊 x | x=3 | 19×3=57 |
| 兩條路匯到 x | 相加 | dL/dx=114 |

把累加寫成指定值，第二條路會蓋掉第一條。autograd.py 的每個 primitive 都儲存前向的運算元，再把 upstream gradient 乘上局部導數。backward 以反向拓樸順序執行，因此共用中間節點收到所有下游貢獻後才傳給父節點。

本課 Value.backward 每次重新計算整張圖的梯度。PyTorch 的葉節點梯度預設累加，訓練迴圈會在每次 step 前呼叫 optimizer.zero_grad(set_to_none=True)。對照 [Autograd mechanics](https://docs.pytorch.org/docs/stable/notes/autograd.html) 觀察兩種 API 的選擇。

### 動手修

在 starter.multiply_gradients(left,right,upstream) 寫出兩個輸入的梯度。加入一個 left=right 的案例，說明「同一數值的兩個節點」與「同一節點被使用兩次」如何走圖。

數值梯度用中心差分：

gᵢ ≈ [L(θ+εeᵢ)−L(θ−εeᵢ)]/(2ε)

在 gradcheck 把 ε 從 10⁻² 改到 10⁻⁸，觀察截斷誤差下降後浮點消去誤差如何上升。ReLU 的 0 點沒有唯一導數，測試改選離 0 足夠遠的值；這正是挑測例的理由。

binary_cross_entropy 使用 softplus(z)−yz，其中 softplus(z)=max(z,0)+log(1+exp(−|z|))。輸入 ±1000 時也能得到有限結果。把它改成 log(1+exp(z))，你會直接重現 overflow。

## 2. 用消融拆出改善的來源

experiment.py 生成 320 筆二維資料，標籤是 x₁x₂>0。固定 192/64/64 的訓練、驗證、測試資料；seed 只改變初始參數與 mini-batch 順序。

兩個模型有相同訓練流程：

- linear 使用 x₁、x₂。
- interaction 額外使用 x₁x₂。

linear 的邊界是直線；XOR 的兩個正類象限需要非線性表示。用同一 seed 成對比較 loss，比只挑最好的 run 更容易看出變動來自表示能力還是初始化。完整命令跑五個 seeds，報驗證 loss 的平均與樣本標準差。依驗證 loss 選表示方式後，才開保留測試集。

本環境 quick run 的兩組驗證平均 loss 約為 0.419 與 0.696，保留測試正確率約 95.3%。這組數字是教材合成任務的實際執行結果。重跑完整五種 seed 時，以你的 JSON 為準。

### 可反駁的研究練習

預先寫：「加入 interaction 後，五個 seed 的驗證 loss 平均至少下降 0.15。」固定資料、steps 與學習率後執行。接著加入 10% 標籤雜訊，重新產生一份有版本名稱的資料設定，重做比較。用所有 seeds 的結果回答效果是否維持，並列出靠近決策邊界的失敗樣本。

如果打算調整 learning rate，使用驗證集選設定。保留測試結果已影響下一次決策時，就另留一批新測試資料。隨機種子與決定性操作的控制方式見 [PyTorch Reproducibility](https://docs.pytorch.org/docs/stable/notes/randomness.html)。

## 3. 寫出因果注意力

TinyTransformer 使用兩層 pre-norm block，每層有 4 個 attention heads、width=32、殘差連接與 GELU feed-forward。張量依序是：

| 位置 | shape |
|---|---|
| token IDs | B×T |
| token embedding + position embedding | B×T×32 |
| 每個 head 的 Q、K、V | B×4×T×8 |
| QKᵀ / √8 | B×4×T×T |
| 每列 softmax 後乘 V | B×4×T×8 |
| 合併 heads 並投影 | B×T×32 |
| vocabulary logits | B×T×17 |

公式 Attention(Q,K,V)=softmax(QKᵀ/√dₖ+M)V；M 在未來的位置為負無限大，其餘為 0。[原始 Transformer 論文](https://arxiv.org/abs/1706.03762) 的第 3 節提供架構背景。

先遮蔽，再 softmax。若先 softmax 再把未來權重歸零，剩餘權重不再總和為 1。starter.causal_attention 同時有未來洩漏與大 logits 溢位；用每列最大值做平移，再只對可見的 prefix 正規化。

### 這個任務在學什麼

每個例子是一對不同 token 的交替序列，例如 3,11,3,11…。模型讀取前綴，預測下一個 token。第一個位置只看過 3，沒有線索得知配對是 11，因此訓練與評估從位置 1 開始。pair 與反向 pair 放在同一切分，驗證／測試的配對沒有在訓練中出現。

--ablate 刪除整個 attention 分支，保留 token、位置、feed-forward 與訓練預算。它會跑三個相同 seeds，讓你比較有無跨位置資訊的差異。再自己加入「只看前一個位置」與「拿掉 position embedding」兩組變體，解釋哪一種資訊足以完成任務。

test_torch.py 驗證改掉未來 token 不改變 prefix logits，而且第 i 個輸出的梯度不會流到 i 之後的輸入。它也比較手寫 attention 與 PyTorch SDPA 的結果、模型儲存再載入的預測，以及 CPU/CUDA 的梯度。

## 3B. 換成真正的文字訓練與中斷續跑

train_text.py 使用 byte-level vocabulary（256 種 bytes），讀取 UTF-8 檔案，以空白行當文件邊界。每篇文件整組切到 train／validation／test；完全相同的文件在切分前去重。訓練視窗只從 train 文件取樣，驗證用固定、目標不重疊的視窗。先用附帶的 24 段原創工程語料跑通流程，再以 --corpus 指向自己的文字。

~~~powershell
python train_text.py --steps 60 --output runs/text
python train_text.py --steps 120 --resume runs/text/checkpoint.pt --output runs/text-resumed
python train_text.py --steps 120 --resume runs/text-resumed/checkpoint.pt --evaluate-test --output runs/text-final
python test_text.py
~~~

--steps 表示包含過去步數的「總步數」；60→120 會再訓練 60 步。checkpoint 保存原始資料切分、模型、AdamW 狀態、已完成步數與 batch sampling generator。續訓使用 checkpoint 的原文件；改語料時用 --corpus 啟動新訓練。test_text.py 比較「一次訓練 30 步」和「15 步存檔，再續到 30 步」，要求每個參數與驗證結果完全一致。

訓練後執行 `python generate_text.py --checkpoint runs/text-resumed/checkpoint.pt --prompt "A model" --temperature 0.8 --seed 7`。用 temperature=0 比較貪婪選擇，再用 0.5／1.2 比較重複、罕見字元與句子變化；固定 seed 可以重現同一次抽樣。

文字任務的每個位置都預測下一個 byte，從位置 0 就計算 loss。log loss 除以 ln(2) 得到 bits per byte；比不同 tokenizer 時必須先選共同的評估單位。--evaluate-test 明確開啟保留文件的最終評估，平常調整設定看 validation。

用自己的資料時，先檢查文件是否真的獨立。例如同一篇文章的不同版本、同一個對話或同一份程式碼的複本，應按來源群組切分；把全部文本串接後隨機切視窗，容易讓幾乎相同的片段出現在訓練與測試。延伸作業改寫 load_splits 的分組規則，再做一個故意洩漏的對照實驗，量偏差有多大。

## 4. 讓 profiler 決定優化順序

profile_model.py 先 warm up 五步，量 12 個完整訓練 step；CUDA 在計時前後同步，包含 forward、backward、optimizer。另一段 profiler 追蹤列出 operator 時間與記憶體並輸出 Chrome trace。這樣量 step 的樣本不會混入 profiler 本身的追蹤成本。

從 operators.txt 找 self time 最大的操作，從 trace 看 CPU 準備、kernel 啟動與 GPU 工作之間的空檔。小模型有許多短 kernel，batch=32 時 GPU 可能被啟動成本限制；增加 batch 後，觀察 tokens/s 是否上升、peak memory 增加多少。

把 manual 改成 sdpa，保持權重、輸入 shape 與 batch 相同；test_torch.py 先檢查數值一致，再比較時間。PyTorch 會依硬體與輸入選 SDPA 實作，實際路徑看 profiler。官方範例：[Profiler](https://docs.pytorch.org/tutorials/recipes/recipes/profiler_recipe.html)、[SDPA](https://docs.pytorch.org/tutorials/intermediate/scaled_dot_product_attention_tutorial.html)。

### GPU 記憶體估算

假設 10 億參數全部用 FP32，權重 4 GB、梯度 4 GB、Adam 一階與二階狀態 8 GB，合計約 16 GB，還要容納 activation、暫存與 framework allocation。batch 增加主要拉高 activation；optimizer state sharding 主要降低參數相關的常駐記憶體。先判斷是哪一項頂到上限，再選 activation checkpointing、混合精度或 FSDP。

Profiler 報 peak_allocated_bytes 是 PyTorch allocator 的峰值配置量；比較 GPU 全機記憶體使用時，另外看其他程序與快取。做一次 batch 32→256 的實驗，解釋線性成長的項目與固定成本。

## 5. 分散式梯度何時等於單機梯度

ddp_lab.py 啟動兩個真實 Python 程序，各讀一半資料。兩邊有相同初始參數，每步對各自的 local mean loss 求導，再由 DDP 同步梯度。另有中央模型直接對全部資料的 mean loss 更新。12 步後，每個 rank 的參數應彼此相同，與中央模型的最大差小於測試容許值。

每個 rank 有 m 筆資料時：

g = (1/N) Σᵣ [(1/m) Σᵢ ∇ℓᵣᵢ] = (1/Nm) Σᵣᵢ ∇ℓᵣᵢ

若 rank 0 有 3 筆、rank 1 有 5 筆，直接平均兩個 local mean 會讓小批次的每筆資料權重更大。執行 python ddp_lab.py --world 2 --uneven，使用 3／5 筆切分並把 local loss 乘 N·mᵣ/Σmᵣ。移除這個權重便能重現與中央更新不同的錯誤。留意每個 rank 必須按相同順序參與 collective；只在 rank 0 呼叫 all_reduce 會讓其他 rank 無法配對。設計與 API 見 [DDP tutorial](https://docs.pytorch.org/tutorials/intermediate/ddp_tutorial.html)。

### 算出擴充的轉折點

collectives.py 列出 ring reduce-scatter 和 all-gather 的每次傳送，並提供理想鏈路模型：

每個 rank 的傳送量 = 2(N−1)S/N  
通訊時間 ≈ 2(N−1)α + 2(N−1)S/(Nβ)

S 是全部梯度 bytes，α 是每輪延遲，β 是 bytes/s。400 MiB、4 ranks、100 Gbit/s、α=5 μs，得到每 rank 600 MiB、約 50.36 ms。單 rank 原本算 320 ms，平均分到四份後算 80 ms；完全沒有重疊時每步約 130.36 ms，速度約 2.45 倍、效率約 61%。再算 16 ranks，找出通訊為何逐漸支配 step time。

DDP 腳本另外實測 Gloo 的 1 MiB all_reduce；其實際演算法由 backend 決定。用量測找適合的 bucket size，再把通訊與反向傳播重疊。跨節點時把 PCIe、NVLink、網卡與共享網路拓樸加入討論。[torch.distributed](https://docs.pytorch.org/docs/stable/distributed.html) 整理 backend 與 collective 語義。

## 6. 交付一份能被同事推翻的實驗報告

完成 report.md：寫下假設、資料切分、模型差異、所有 seeds、主要 metric、失敗切片、profiling 結果、通訊成本與取捨。選一個收益最大的改動，也提出一個會讓你撤回結論的測試。

請 reviewer 從頭重跑兩個命令，修改一個條件，再留下反例。依照回饋修正實作與報告。這一輪的完成條件是：程式可以重跑、數字能追到輸出、解釋符合因果／梯度／資料切分測試，而且 reviewer 能指出你的設計在什麼條件下值得採用。

下一個月可把合成資料換成一份有實際來源與使用權的任務資料，保留版本化切分；加入資料載入、儲存 checkpoint、失敗後恢復、服務端推論和線上指標。每週交付一個可比較的實驗，而不是同時改資料、模型、loss 和部署設定。
