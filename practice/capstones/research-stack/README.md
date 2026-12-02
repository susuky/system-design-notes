# 從 tokenizer 寫到可訓練的 Transformer

你要交付一個能訓練、續跑、比較資料切分、驗證梯度並測量推論成本的研究原型。starter.py 的九個函式直接接進 model.py 和 train.py；修好的程式會真的改變 loss、模型參數與 KV cache 輸出。

建議分八次，每次約一小時。先讀原有「從反向傳播到分散式訓練」，再完成本專案。環境使用 Python 3.9 以上與 PyTorch 2.0 以上，安裝版本依 [PyTorch 官方頁面](https://pytorch.org/get-started/locally/) 選擇。

```powershell
Copy-Item starter.py learner.py
python evaluate.py --module learner --seed 17 --report result.json
python train.py --module learner --steps 30 --output runs/first
python test_project.py
```

evaluate.py 逐項列出失敗介面；可以先完成資料與 tokenizer，再往模型與 optimizer 前進。test_project.py 檢查參考實作、starter 的失敗，以及完整訓練與續跑流程。要對照參考解，使用 --module reference；你的作品保留在 learner.py。

## 1．先建立資料邊界

documents 是一串 {group,text}。group 表示同一來源的不同版本、同一段對話或同一份程式庫。group_split 必須把整組放到同一切分；完全相同的文件若跨了來源，先把這些來源連成同一群組。這是 union-find 與資料科學真正會交會的地方。

按照群組切 train／validation／test，再只用 train 訓練 BPE。驗證集決定設定；保留測試集在 --evaluate-test 時才計算。檢查兩種反例：同一文章修改一個字後落在兩邊、完全相同內容換了 group 名稱。前者依來源分組，後者用內容相等關係連結來源。

附帶 corpus.py 產生 30 個服務來源、每個 3 個版本，共 90 篇原創維運短文。接自己的資料時，以 JSONL 一行一份文件：

```json
{"group":"incident-014","text":"The worker committed the result before the lease expired."}
{"group":"incident-015","text":"A retry must return the original result."}
```

```powershell
python train.py --module learner --corpus documents.jsonl --steps 300 --output runs/my-corpus
```

至少準備三組獨立來源；本課預設約 60%／20%／20% 群組切分。短於兩個 encoded tokens 的文件不產生 next-token target；每個 split 都需要保有可評估文件。實際專題應再檢查語言、時間、來源和任務難度的分布，而不是只看文件數量。

## 2．寫出 byte-level BPE

train_bpe 從 256 種 byte 出發，找全語料最常見的相鄰 pair，合併成新 token；同次數時按 pair 的數值字典序選。每份文件各自計數，不能把文件 A 最後一個 byte 與文件 B 第一個 byte 合併。

encode 依學到的 merge 順序處理新文字；decode 把所有 token 還原 bytes，合併後才解碼 UTF-8。繁中、emoji 和重音字母都是測試輸入。若逐 token 解成字串，一個 token 可能只是多位元字元的一部分，因此會出錯。

BPE 改變序列長度和 vocabulary 大小。比較兩組 tokenizer 時，同時報原始 bytes、encoded token 數、訓練吞吐和記憶體；只比「每 token loss」會混入單位不同的影響。延伸實驗用相同原始文件計算總負 log likelihood / 原始 byte 數，再除以 ln(2)，得到 bits per byte。原理來源：[Sennrich 等人的 subword 論文](https://aclanthology.org/P16-1162/)。

## 3．讓每一條梯度都能檢查

layer_norm 對最後一維求平均與 population variance，再乘可學的 weight、加 bias。令 z=x−mean(x)，r=1/sqrt(mean(z²)+epsilon)。對 loss 傳回的梯度 g，先乘 weight 得 h，則：

dx = r × [h − mean(h) − z × r² × mean(hz)]

你可以手寫 backward 做進階練習，再用 finite difference 和 torch.autograd.gradcheck 檢驗。checks.py 同時對照 PyTorch LayerNorm 的前向值、x／weight／bias 梯度；常數輸入、很小 variance、非單位 weight 都值得加入。

causal_attention 接收 B×H×T×D 的 Q、K、V，先把分數除以 sqrt(D)，再遮住未來位置，最後 softmax。測試既改寫未來 V 來比較 prefix，也確認 prefix loss 對未來 V 的梯度為 0。這兩種反例會直接抓到「先 softmax 才遮罩」的錯誤。

model.py 是兩層 pre-norm decoder。embedding 加 position 後依序經過 attention、殘差、feed-forward、殘差；最後正規化並投影到 vocabulary。你寫的 normalization 和 attention 在每層被呼叫，模型沒有偷偷換回 framework 版本。[PyTorch SDPA](https://docs.pytorch.org/tutorials/intermediate/scaled_dot_product_attention_tutorial.html) 作為獨立數值對照。

## 4．KV cache 的位置不能從零重算

完整前向的第 i 個 query 只看 key≤i。逐 token 生成時，query 長度為 1，key 已累積到 i+1；因此可見範圍要加上 cache offset。若每次都重建 1×(i+1) 的左上角 causal mask，只會看第一個 key。

cached_decoding 測試同一批 token 的全序列 logits，與逐 token 使用 cache 的 logits，要求相同數值。兩層 cache 分別保存各層的 K、V；position embedding 也從 offset 開始。改掉 prefix 之後，舊 cache 就不再對應新輸入。

進階實作把 cache 的反覆 cat 改成預先配置，觀察 peak memory 與生成每 token latency；再測不同 prefix 長度和 batch size。報告必須保持同一組模型權重和輸入。

## 5．自己更新 AdamW

adamw_step 要保存每個參數的一階、二階動量與步數，修正初始偏差，再更新參數。weight decay 直接作用在參數，梯度的 m、v 只吸收 loss gradient。若把 decay 混進 gradient，再讓它進動量，演算法會改變。

測試用八次不同梯度與 PyTorch AdamW 逐步比較。只測第一步會漏掉 bias correction 和 state 不持久的問題。零梯度時也值得比較 decay；grad=None 的參數則保持不動。完整公式見 [AdamW 官方文件](https://docs.pytorch.org/docs/stable/generated/torch.optim.AdamW.html)。

masked_loss 以有效 target tokens 平均。兩段序列長度為 3 與 7 時，分母是 10，不是 batch_size×padding_length。全空 mask 回傳可微的 0，讓沒有有效 target 的資料分片也能參加相同 collective。

## 6．完整訓練、續跑與反駁實驗

```powershell
python train.py --module learner --seed 17 --steps 60 --output runs/60
python train.py --module learner --seed 17 --steps 120 --resume runs/60/checkpoint.pt --output runs/120
python train.py --module learner --seed 17 --steps 150 --resume runs/120/checkpoint.pt --evaluate-test --output runs/final
```

--steps 是累計步數。checkpoint 包含模型、手寫 optimizer、取樣器狀態、原資料切分與 merges。test_project.py 比較 12 步一次訓練和 5→12 步續訓的每個參數。文件視窗不跨文件；短序列以 mask 補齊 batch。

寫下假設再開始，例如「64 次 merge 在相同原始 byte 預算下，會讓 validation bits per byte 下降」。固定原始資料、模型參數預算與訓練預算，用 seeds 17、31、73 各做一次。若改 tokenizer，也要調整詞表參數量或把差異列入比較。

report.md 提供假設、計算預算、各 seed 結果、失敗切片和撤回條件。reviewer 要能改一個語料分布或拿掉一項特徵，再重跑你的判斷。

## 7．不等長 token 的分散式更新

```powershell
python distributed.py --module learner --world 2 --device cpu --report runs/ddp-cpu.json
```

這個命令啟動兩個真實程序。每份資料的有效 token 數不同，DDP 會平均各 rank 的梯度，因此 local mean loss 必須乘 world_size×local_tokens/total_tokens。兩個 ranks 若分別有 25 與 34 個有效 tokens，權重應為 50/59 與 68/59。所有參數的梯度會與同一模型一次讀取全 batch 的梯度比較。

用 Linux 多 GPU 主機時，每個 rank 綁定一張卡：

```bash
torchrun --standalone --nproc_per_node=2 distributed.py --module learner --device cuda --report runs/ddp-gpu.json
```

跨兩台主機時，在兩邊使用相同 --master_addr、--master_port 和 --nnodes=2，分別設定 --node_rank=0 與 1，--nproc_per_node 等於每台卡數。腳本讀取 torchrun 的 RANK、WORLD_SIZE 與 LOCAL_RANK。測這份八筆微型 batch 時 world size 以 2 或 4 為主；擴大實驗時把 global batch 一起調整。

量 slowest backward、有效 tokens、各 rank 工作量與通訊時間。固定 global token budget 比較 1→2→4 ranks，再固定每 rank 工作量比較吞吐。對齊梯度是正確性，速度與成本是下一個決策。[DistributedDataParallel 語義](https://docs.pytorch.org/docs/stable/generated/torch.nn.parallel.DistributedDataParallel.html)。

## 8．寫一個 GPU kernel，再判斷它值不值得用

```powershell
python train.py --module learner --steps 30 --device cuda --output runs/cuda
python gpu_benchmark.py --module eager --report runs/eager.json
```

eager 版本用 max、exp、sum 和除法組成 softmax；與 torch.softmax 比較不規則、strided 和大 logits 輸入。GPU event 計時包含 warm up，報中位數和 speedup。

Windows 上可直接使用隨 PyTorch CUDA 或 CUDA Toolkit 安裝的 NVRTC，編譯本專案的 CUDA C：

```powershell
Copy-Item softmax_starter.cu softmax_learner.cu
python gpu_benchmark.py --module kernel_cuda_learner --report runs/cuda-learner.json
python gpu_benchmark.py --module kernel_cuda --report runs/cuda-reference.json
python test_cuda.py
```

softmax_reference.cu 每列由 256 個 threads 處理，支援 1～4096 欄 float32、非連續 stride。每個 thread 保存最多 16 個值，透過 shared memory 先歸約最大值、再歸約 exp 總和，最後寫回正規化結果。兩輪歸約之間的同步要讓所有 thread 都讀到同一個最大值。

kernel_cuda.py 透過既有 NVRTC 編譯 PTX，並在目前 PyTorch CUDA stream 啟動 kernel。test_cuda.py 也用非預設 stream、轉置矩陣、均勻輸入與 4096 欄測試。要接進訓練，下一步實作 softmax backward：dx = y × [dy − sum(dy×y)]，再與 autograd 比較梯度。參考 [NVIDIA NVRTC](https://docs.nvidia.com/cuda/nvrtc/index.html) 與 [CUDA Driver Launch](https://docs.nvidia.com/cuda/cuda-driver-api/group__CUDA__EXEC.html)。

Triton 實作在 Linux CUDA 環境使用，依 [Triton 官方安裝說明](https://triton-lang.org/main/getting-started/installation.html) 安裝。把 kernel_starter.py 複製為 kernel_learner.py，完成每列一個 program、FP32 reduction、尾端遮罩與 stride。gpu_benchmark.py 支援 --module kernel_learner；kernel_reference.py 提供可重跑的對照。

```bash
python gpu_benchmark.py --module kernel_learner --report runs/learner-kernel.json
python gpu_benchmark.py --module kernel_reference --report runs/reference-kernel.json
```

先通過 columns=1、31、129、1003 的數值測試，再比較 2048×1003 的速度。row 長到放不進合適的片上工作集時，選分塊或直接用框架實作。選擇必須跟 shape、dtype、硬體和 latency 一起呈現。設計背景：[Triton fused softmax](https://triton-lang.org/main/getting-started/tutorials/02-fused-softmax.html)。

## 交付

提交 learner.py、實際使用的資料規則、primitive／training／distributed／kernel 四種階段報告，以及 report.md。每份 JSON 的 stage 清楚標出這次測到的範圍。讓 reviewer 拿未見過的資料、不同 padding 比例和另一個 batch shape，重跑後提出一個需要改變架構的條件。
