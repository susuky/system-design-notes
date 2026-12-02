# 深度工程專案

工程實作選單新增兩個完整專案，metadata 與 lesson 使用既有審查、checkpoint、下載和搜尋流程。

## Research stack

practice/capstones/research-stack 含九個學員介面：來源群組切分、BPE 訓練／encode／decode、LayerNorm、causal attention、masked loss、AdamW、DDP loss scaling。模型會直接呼叫學員函式，並提供完整訓練、JSONL 原始資料、KV cache、checkpoint 續跑、真實多程序 DDP、CUDA C 與 Triton kernel 路徑。

核心驗收：
- 三個 seeds 下，八組數值、梯度、資料與 cache 檢查。
- 12 步連續訓練與 5→12 續訓參數相等。
- 真實 2-rank Gloo 使用不等量有效 tokens，對照中央 Transformer 梯度。
- CUDA C 在 NVRTC 即時編譯，以不規則 stride／欄數／輸入幅度及非預設 stream 比對 torch.softmax。
- 自製錯誤 starter kernel 必須被數值檢查拒絕。

CLI report 的 stage 分為 primitives、training、distributed、kernel；頁面顯示實際測量範圍。不同環境效能由自己的 JSON 報告決定。

## Reliable worker

practice/capstones/reliable-worker 以 SQLite 持久化工作與 effect，要求學員補齊四個交易介面。測試真的啟動 worker 子程序、中止並重啟、用三個程序競爭 40 份工作，以及透過 HTTP 驗證新請求、重送、衝突與租戶隔離。

drill.py 以全部提交工作為分母，量完成 latency、good ratio、error budget burn、attempts、effects 和 pending age。Dockerfile／compose 提供同主機容器環境；rollout.md 與 incident.md 讓學員把程式、SLO 和跨團隊遷移決策接起來。

## 重跑

```powershell
python tests/test_capstone_projects.py
python practice/capstones/research-stack/test_cuda.py
python practice/capstones/research-stack/distributed.py --module reference --world 2 --report runs/ddp.json
```

第一個指令使用有 PyTorch 的 Python。每個專案都能解壓到空目錄獨立執行。學員先複製 starter.py 成 learner.py，再用 --module learner 產生自己的 report。
