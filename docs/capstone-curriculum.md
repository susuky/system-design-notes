# 深度工程專案

工程實作選單裡新增了兩個完整專案，它們的 metadata 與單元內容（lesson）都會沿用既有的審查、checkpoint、下載與搜尋流程。

## Research stack

`practice/capstones/research-stack` 裡設計了九個需要你動手實作的介面，範圍涵蓋資料來源群組切分、BPE 訓練與編解碼（encode／decode）、LayerNorm、causal attention、masked loss、AdamW，以及 DDP loss scaling。訓練模型會直接呼叫你寫的函式，同時專案本身也備妥了完整訓練流程、JSONL 原始資料、KV cache、checkpoint 續跑、真實多程序 DDP，以及 CUDA C 與 Triton kernel 的執行路徑。

核心驗收標準如下：
- 跑過三個 seeds，完成八組數值、梯度、資料與 cache 檢查。
- 比對連續訓練 12 步的參數，必須與「先跑 5 步再從 checkpoint 續訓到第 12 步」的結果完全一致。
- 在真實的 2-rank Gloo 環境下餵入不等量的有效 tokens，將算出的梯度與單機中央 Transformer 對照驗證。
- 透過 NVRTC 即時編譯 CUDA C kernel，在不規則 stride、各種欄數、不同輸入幅度以及非預設 stream 的條件下，與 `torch.softmax` 比對結果。
- 故意寫錯的 starter kernel，必須會被數值檢查擋下。

CLI 產出的 report 會依 `primitives`、`training`、`distributed`、`kernel` 四個階段分開紀錄，頁面上也會只呈現實際測到的範圍；至於不同硬體環境下的效能數字，則以各自產出的 JSON 報告為準。

## Reliable worker

`practice/capstones/reliable-worker` 用 SQLite 把工作佇列與外部 effect 持久化，你需要補齊裡面的四個交易介面。測試程式會實際拉起 worker 子程序、中途強制終止再重啟，並用三個程序同時搶這 40 份工作；另外還會打 HTTP 請求來驗證新請求、重複送出、衝突處理與多租戶隔離。

`drill.py` 會以所有已提交的工作為分母，量測實際的完成延遲（latency）、成功比例（good ratio）、error budget 消耗、重試次數（attempts）、effect 執行次數與佇列滯留時間（pending age）。專案內附的 Dockerfile 與 compose 檔能在單機建立容器測試環境；搭配 `rollout.md` 和 `incident.md`，能幫你把底層程式碼、SLO 指標跟跨團隊遷移決策串在一起。

## 重跑

```powershell
python tests/test_capstone_projects.py
python practice/capstones/research-stack/test_cuda.py
python practice/capstones/research-stack/distributed.py --module reference --world 2 --report runs/ddp.json
```

第一個指令需要用到已安裝 PyTorch 的 Python 環境。這兩個專案都可以直接解壓縮到空目錄裡獨立執行。實作時，先將 `starter.py` 複製成 `learner.py`，寫完後加上 `--module learner` 參數就能產出你自己的測試報告。
