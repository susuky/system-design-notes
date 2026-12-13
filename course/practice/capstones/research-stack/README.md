# 從 tokenizer 寫到可訓練的 Transformer

這個專題要交出一個能訓練、能斷點續跑、能比較資料切分、能驗算梯度，而且還能量測推論成本的研究原型。`starter.py` 裡的九個函式會直接接進 `model.py` 與 `train.py`，只要你補好它們，loss、模型參數跟 KV cache 的輸出都會實際跟著改變。

建議分成八次實作、每次約一小時。開始前先讀完前面的「從反向傳播到分散式訓練」講義，再進這個專案。執行環境需要 Python 3.9 以上與 PyTorch 2.0 以上，安裝版本可依 [PyTorch 官方頁面](https://pytorch.org/get-started/locally/) 挑選。

```powershell
Copy-Item starter.py learner.py
python evaluate.py --module learner --seed 17 --report result.json
python train.py --module learner --steps 30 --output runs/first
python test_project.py
```

`evaluate.py` 會逐項列出還沒通過的介面，建議順著「資料切分與 tokenizer → 模型層與 optimizer」的順序慢慢補齊。`test_project.py` 則會一起驗證參考實作是否過關、未動工的 starter 是否正常報錯，以及完整訓練加斷點續訓的流程。想看參考解的跑法就把參數換成 `--module reference`，你自己的程式則留在 `learner.py`。

## 1．先建立資料邊界

輸入的 `documents` 是一串 `{group, text}`，其中 `group` 代表來自同一個來源的不同版本、同一段對話或同一座程式碼庫。`group_split` 必須把同一組文件放進同一個切分；要是兩份文字內容一模一樣卻掛了不同來源名稱，得先把這幾個來源串成同一群組再切分——這裡正是 union-find 演算法與資料工程交會的實戰點。

照著群組切好 train／validation／test 之後，只能拿 train 來訓練 BPE；接著靠 validation 決定超參數設定，直到最後下 `--evaluate-test` 才打開 test 計算分數。動手時要檢查兩種常見的資料洩漏反例：同一篇文章改了一個字後掉進兩邊，以及內容完全相同卻換了 group 名稱。前者靠來源分組擋掉，後者則靠內容相等關係把來源連起來。

專案附帶的 `corpus.py` 會生成 30 個服務來源、每個來源 3 個版本，總共 90 篇原創的維運短文。想接進自己的語料時，用 JSONL 一行放一份文件即可：

```json
{"group":"incident-014","text":"The worker committed the result before the lease expired."}
{"group":"incident-015","text":"A retry must return the original result."}
```

```powershell
python train.py --module learner --corpus documents.jsonl --steps 300 --output runs/my-corpus
```

自備語料至少要準備三組獨立來源，本課預設依約 60%／20%／20% 的比例做群組切分。短於兩個 encoded tokens 的文件因為沒有 next-token target 可算會略過，但每個 split 都必須保留足夠評估的有效文件。真正在做專題研究時，還得一起檢查語言、時間區間、來源與任務難度的分布，不能只看文件筆數過關就算數。

## 2．寫出 byte-level BPE

`train_bpe` 從基礎的 256 種 byte 出發，掃遍語料找出出現次數最多的相鄰 pair 並合併成新 token；次數平手時，挑 pair 數值字典序較小者。計數必須以單份文件為界，絕對不能把文件 A 的最後一個 byte 跟文件 B 的第一個 byte 硬湊在一起合併。

`encode` 會照著學到的 merge 順序替新文字編碼；`decode` 則是先把全部 token 還原回原始 bytes、全部接好之後才一次做 UTF-8 解碼。繁體中文、emoji 與重音符號都會出現在測試裡——要是你一個個 token 單獨解成字串，只要碰到橫跨多個 token 的多位元字元就一定會炸掉。

換不同的 BPE 會同時改變序列長度跟詞表大小。比較兩組 tokenizer 時，務必把原始 bytes、encoded token 數、訓練吞吐量與記憶體占用一起列出來；如果只看「每 token loss」，會把計數單位不同的偏差混進比較裡。延伸實驗可以用同一批原始文件算出「總負 log likelihood / 原始 byte 數」再除以 `ln(2)`，換算出公平的 bits per byte。演算法背景可對照 [Sennrich 等人的 subword 論文](https://aclanthology.org/P16-1162/)。

## 3．讓每一條梯度都能檢查

`layer_norm` 對最後一維求平均值與母體變異數（population variance），再乘上可學習的 weight 並加上 bias。令 `z = x − mean(x)`、`r = 1 / sqrt(mean(z²) + epsilon)`；若 loss 傳回來的上游梯度為 `g`，先乘上 weight 得到 `h`，則輸入梯度為：

`dx = r × [h − mean(h) − z × r² × mean(hz)]`

進階練習可以試著自己手寫 backward，再拿 finite difference 與 `torch.autograd.gradcheck` 核對。`checks.py` 會同步對照 PyTorch 內建 `LayerNorm` 的前向輸出以及 x／weight／bias 的梯度，建議自己也補測常數輸入、極小 variance 與非單位 weight 等邊界狀況。

`causal_attention` 接收形狀為 `B×H×T×D` 的 Q、K、V，先把內積分數除以 `sqrt(D)`、遮掉未來位置，最後才做 softmax。測試一邊會改動未來位置的 V 來確認 prefix 輸出沒變，另一邊也會驗證 prefix loss 對未來 V 的梯度是不是零——這兩種反例能精準抓出「先 softmax 才補遮罩」的實作錯誤。

`model.py` 實作了一座兩層的 pre-norm decoder：embedding 加上 position 之後，依序穿過 attention、殘差連接、feed-forward 與殘差連接，最後正規化再投影到詞表空間。每一層都會直接呼叫你自己寫的 normalization 與 attention，模型背後沒有偷偷切回框架內建版本。數值上可以拿 [PyTorch SDPA](https://docs.pytorch.org/tutorials/intermediate/scaled_dot_product_attention_tutorial.html) 當獨立對照基準。

## 4．KV cache 的位置不能從零重算

完整前向運算裡的第 i 個 query 只能看見 `key ≤ i`。換成逐 token 生成時，每次送進來的 query 長度是 1，但 cache 裡的 key 已經累積到 `i + 1` 個了，所以可見範圍必須加上 cache offset。如果每次都傻傻重建一個 `1 × (i + 1)` 的左上角 causal mask，模型每一步就都只看得到第 0 個 key。

`cached_decoding` 會拿同一批 token 跑全序列前向得到的 logits，去跟逐 token 搭配 cache 生成的 logits 比對，要求兩邊數值完全對齊。兩層的 cache 分別存著各自的 K 與 V，position embedding 也得從對應的 offset 往下算；只要動手改掉前面的 prefix，舊的 cache 就立刻失效、不能再沿用。

進階實作可以把一直重複呼叫 `cat` 的寫法改成預先配置好整塊空間，觀察 peak memory 與每生成一個 token 的 latency 差異，接著再測不同 prefix 長度與 batch size 的表現——比對效能時記得固定同一組模型權重與輸入序列。

## 5．自己更新 AdamW

`adamw_step` 必須保存每個參數的一階動量、二階動量與累計步數，做完初始偏差修正後再更新權重。注意 weight decay 要直接作用在參數本身，動量 `m` 與 `v` 只能吸收單純的 loss gradient；要是把 decay 先混進 gradient 裡一起進動量計算，跑出來的就不是 AdamW 演算法了。

測試會連續餵八組不同梯度，逐步跟 PyTorch 的 `AdamW` 比對數值。只測第一步的話很容易漏掉 bias correction 跟 state 沒有正確存留的 bug；另外建議多測幾組零梯度下的衰減行為，而 `grad=None` 的參數則應該原封不動。完整更新公式可查閱 [AdamW 官方文件](https://docs.pytorch.org/docs/stable/generated/torch.optim.AdamW.html)。

`masked_loss` 以實際有效的 target tokens 總數做平均。假設兩段序列有效長度各是 3 與 7，分母就要是 10，而不是 `batch_size × padding_length`。遇到整批都是無效 token 的全空 mask 時，回傳可微分的 0，這樣沒有有效 target 的資料分片才能跟大家一起跑完 collective 通訊。

## 6．完整訓練、續跑與反駁實驗

```powershell
python train.py --module learner --seed 17 --steps 60 --output runs/60
python train.py --module learner --seed 17 --steps 120 --resume runs/60/checkpoint.pt --output runs/120
python train.py --module learner --seed 17 --steps 150 --resume runs/120/checkpoint.pt --evaluate-test --output runs/final
```

這裡的 `--steps` 指的是累計總步數。checkpoint 會一併存下模型參數、手寫 optimizer 狀態、取樣器位置、原本的資料切分與 BPE merges；`test_project.py` 會直接核對「一次連續跑 12 步」跟「跑 5 步後斷開再續跑至 12 步」的所有參數是不是分毫不差。訓練時的滑動視窗不會跨越不同文件，較短的序列則用 mask 補齊成同一個 batch。

開跑前先寫下一條可驗證的假說，例如「做滿 64 次 merge 後，在相同原始 byte 預算下能讓 validation 的 bits per byte 下降」。固定好原始資料、模型參數量預算與訓練步數，拿 seeds 17、31、73 各跑一次；如果改動 tokenizer 順帶改變了詞表大小，也得同步調整詞表參數量，或是在比較裡交代這個差異。

`report.md` 裡要記下假說、計算預算、每個 seed 的實際結果、失敗切片與撤回條件。寫出來的東西要能讓 reviewer 隨手抽換一種語料分布或拿掉一個特徵，重新跑完一次驗證你的判斷。

## 7．不等長 token 的分散式更新

```powershell
python distributed.py --module learner --world 2 --device cpu --report runs/ddp-cpu.json
```

這行指令會真的拉起兩個獨立程序。因為每個程序分到的有效 token 數不一定相同，而 DDP 預設會把各 rank 的梯度直接取平均，所以 `local mean loss` 必須先乘上 `world_size × local_tokens / total_tokens`。舉例來說，兩個 ranks 如果分別有 25 與 34 個有效 tokens，兩邊的乘數權重就該是 `50/59` 與 `68/59`。跑完後所有參數的梯度都會拿去跟單一模型一次吞下整個 batch 的梯度逐項比對。

在 Linux 多 GPU 主機上，可以讓每個 rank 各綁一張顯示卡來跑：

```bash
torchrun --standalone --nproc_per_node=2 distributed.py --module learner --device cuda --report runs/ddp-gpu.json
```

如果想跨兩台主機執行，只要兩邊帶上相同的 `--master_addr`、`--master_port` 與 `--nnodes=2`，再分別指定 `--node_rank=0` 與 `1`，並把 `--nproc_per_node` 設成每台主機的 GPU 張數即可，腳本會自己讀取 `torchrun` 注入的 `RANK`、`WORLD_SIZE` 與 `LOCAL_RANK`。測試這份八筆微型 batch 時，`world_size` 以 2 或 4 為主；打算擴大實驗規模時，記得把 global batch 一起調大。

實驗時要同步記錄 `slowest backward`、有效 token 數、各 rank 的實際工作量與通訊耗時。先在固定 global token budget 下比較 1→2→4 ranks 的擴展性，再改固定每個 rank 的工作量去比整體吞吐量——對齊梯度只是基本正確性，跑得有多快、算力花得值不值得才是接下來的系統決策。細節可參考 [DistributedDataParallel 語義](https://docs.pytorch.org/docs/stable/generated/torch.nn.parallel.DistributedDataParallel.html)。

## 8．寫一個 GPU kernel，再判斷它值不值得用

```powershell
python train.py --module learner --steps 30 --device cuda --output runs/cuda
python gpu_benchmark.py --module eager --report runs/eager.json
```

eager 版本只用 `max`、`exp`、`sum` 與除法組出 softmax，拿來跟 `torch.softmax` 比較在不規則形狀、strided tensor 與超大 logits 輸入下的表現。同步計時會先暖機，再比較三組 shape 的中位數耗時、IQR 與加速比（speedup）。

在 Windows 環境上，可以直接透過 PyTorch CUDA 或 CUDA Toolkit 內附的 NVRTC 現場編譯本專案的 CUDA C 原始碼：

```powershell
Copy-Item softmax_starter.cu softmax_learner.cu
python gpu_benchmark.py --module kernel_cuda_learner --report runs/cuda-learner.json
python gpu_benchmark.py --module kernel_cuda --report runs/cuda-reference.json
python test_cuda.py
```

`softmax_reference.cu` 會用 256 個 threads 處理每一列，支援 1 到 4096 欄的 float32 與非連續 stride。每個 thread 手上最多留 16 個數值，先透過 shared memory 歸約出整列最大值，再歸約一次 exp 總和，最後除完寫回正規化結果；兩輪歸約中間的同步障壁非常重要，得確保所有 thread 都讀到同一個最大值才能往下算。

`kernel_cuda.py` 會呼叫現成的 NVRTC 把程式編譯成 PTX，並在目前 PyTorch 的 CUDA stream 上啟動 kernel。`test_cuda.py` 還會專挑非預設 stream、轉置矩陣、完全均勻的輸入與滿載 4096 欄來測試邊界。如果想接進訓練流程，下一步就是補完 softmax backward：`dx = y × [dy − sum(dy×y)]`，再跟 autograd 算出來的梯度逐一比對。相關 API 可查閱 [NVIDIA NVRTC](https://docs.nvidia.com/cuda/nvrtc/index.html) 與 [CUDA Driver Launch](https://docs.nvidia.com/cuda/cuda-driver-api/group__CUDA__EXEC.html)。

Linux CUDA 環境還能進一步試 Triton 實作（安裝步驟見 [Triton 官方安裝說明](https://triton-lang.org/main/getting-started/installation.html)）。把 `kernel_starter.py` 複製為 `kernel_learner.py` 後，實作出「每列配一個 program」、FP32 精度的 reduction、尾端遮罩與 stride 處理。`gpu_benchmark.py` 本身支援 `--module kernel_learner`，同時也提供 `kernel_reference.py` 當作可重跑的對照組。

```bash
python gpu_benchmark.py --module kernel_learner --report runs/learner-kernel.json
python gpu_benchmark.py --module kernel_reference --report runs/reference-kernel.json
```

先確保 `columns = 1, 31, 129, 1003` 的數值驗算全部過關，再去跑 `2048 × 1003` 的速度比較。一旦列長超過晶片上高速暫存的工作集容量，就得考慮切塊處理，或是乾脆改回框架內建實作。要採用哪條路徑，結論一定要連著 shape、dtype、硬體型號與實際 latency 一起交代。背景觀念可看 [Triton fused softmax](https://triton-lang.org/main/getting-started/tutorials/02-fused-softmax.html)。

### 8.1．用 trace 找到下一個值得改的地方

先在 CPU 跑通量測流程，接著把同一組輸入搬到 GPU：

```powershell
python gpu_benchmark.py --device cpu --module eager --shapes 17x31 17x1003 2048x1003 --trace runs/cpu-trace.json --report runs/cpu-profile.json
python gpu_benchmark.py --device cuda --module eager --trace runs/eager-trace.json --report runs/eager.json
python gpu_benchmark.py --device cuda --module kernel_cuda --layout strided --trace runs/cuda-trace.json --report runs/cuda-profile.json
python test_gpu_benchmark.py
```

數值檢查先覆蓋 1、31、129、1003 欄的均勻、小幅與極端 logits，再驗證這次指定的每一組 benchmark shape。strided 案例保留欄 stride=2，讓 kernel 真正讀取隔一格的資料。錯誤實作會停在數值回饋，修好後才比較速度。

報告的 `metrics.cases` 列出每個 shape 的中位數、四分位距（IQR）、測量次數與每個測量區塊的呼叫數。PyTorch `Timer.blocked_autorange` 會暖機，固定執行緒數，同步完成整個區塊後再除以呼叫次數；時間包含 Python 提交成本。測量少於四次時，IQR 為 `null`；把 `--min-run-time` 提高到 1 秒再看變異。切換 `--layout strided`、`--shapes` 或 `--threads`，檢查採用條件。

CUDA 報告另有 `cuda_events`：在目前 stream 前後各記一個 event，同步完成後取 20 次中位數與 IQR。這段時間包含運算及兩個 event 之間的等待空檔；要拆出每個 kernel 的執行與主機提交延遲，再看 GPU 時間線。

將 trace JSON 載入 `chrome://tracing`，搜尋 `candidate/17x31/contiguous` 和 `native/17x31/contiguous`。每組各跑三次；strided 輸入的標籤尾端也會改。旁邊的同名 TXT 提供依 shape 分組的運算子表。先看報告的 `profile.activities` 與 `cuda_kernel_events`：前者列出實際捕獲的類型，後者是 GPU kernel 事件數；`requested_activities` 保留此次要求的設定。

| 從 trace 看什麼 | 要回答的問題 | 下一個實驗 |
| --- | --- | --- |
| CPU 的 candidate／native 區段與子運算 | eager 是否依序呼叫 max、sub、exp、sum、div？ | 同一輸入比較 fused kernel 的呼叫與中間 tensor |
| GPU 時間線上的 kernel 與空檔 | GPU 在計算、等待 launch，還是等待同步？ | 小矩陣和大矩陣各跑一輪 |
| `aten::contiguous`、`clone`、`copy_` | strided 輸入在哪條路徑多出拷貝？ | 同樣 shape 比較 contiguous／strided |
| 中位數、IQR 與測量次數 | 改善是否大於測量變異？主要流量是否受益？ | 換 seed 重跑，依實際 shape 分布選路徑 |

若 `cuda_kernel_events=0`，先用 CPU 區段找出呼叫與拷貝，再用 Nsight Systems 收集 GPU 時間線。Windows 在系統管理員 PowerShell 執行下列命令；`python` 使用已安裝 CUDA 版 PyTorch 的環境：

```powershell
$nsys = (Get-ChildItem "C:\Program Files\NVIDIA Corporation\Nsight Systems*\target-windows-x64\nsys.exe" | Select-Object -Last 1).FullName
& $nsys profile --trace=cuda,nvtx --sample=none --output=runs/softmax-nsys python gpu_benchmark.py --device cuda --module kernel_cuda --layout strided --report runs/nsys-run.json
```

Linux 可直接以 `nsys profile` 開頭使用相同參數。用 Nsight Systems 開啟 `runs/softmax-nsys.nsys-rep`，在 NVTX 列搜尋 candidate／native 與 shape，展開 CUDA API 和 GPU stream，將一次 launch 對到它發出的 kernel。這些 NVTX 區段涵蓋該組 benchmark 的暖機、校準與量測。效能決策引用前面獨立執行的 benchmark；profiler run 用來追蹤時間花在哪裡。

**先預測：** 大矩陣的 fused softmax 較快，小矩陣卻較慢。你會先改 reduction，還是先看 launch／Python 開銷？把理由寫進 `report.md`，再用兩組 shape 找證據。GPU 時間線若主要是運算之間的空檔，下一輪比較減少呼叫；若單個 kernel 長時間占住 GPU，再研究記憶體訪問與 reduction。記錄觀察到的欄位、數字與下一個單變因實驗。

CPU 練習輸出 `stage=profiling`；CUDA 實測輸出 `stage=kernel`。參考實作保留 `implementation=reference`；自己的 kernel 以 `kernel_cuda_learner` 或 `kernel_learner` 執行，產生學員實作報告。

量測方法可對照 [PyTorch Benchmark](https://docs.pytorch.org/tutorials/recipes/recipes/benchmark.html) 與 [CUDA events](https://docs.pytorch.org/docs/stable/generated/torch.cuda.Event.html)；trace 的標籤與運算子見 [PyTorch Profiler](https://docs.pytorch.org/tutorials/recipes/recipes/profiler_recipe.html)，GPU 時間線與 CLI 見 [Nsight Systems](https://docs.nvidia.com/nsight-systems/UserGuide/index.html)。[Stanford CS336 的 Systems 作業](https://cs336.stanford.edu/)將 profiling、kernel 實作與分散式訓練放在同一條研究實作路徑。

## 交付

結案請提交 `learner.py`、實際使用的資料切分規則、primitive／training／distributed／kernel 四個階段的 JSON 報告，以及完整寫好的 `report.md`（每份 JSON 的 `stage` 欄位都要清楚標出這次測到的範圍）。最後要請 reviewer 拿沒看過的新資料、換掉 padding 比例或改一組 batch shape 重跑一次，並丟出一個逼得你必須改架構的新條件來收尾。
