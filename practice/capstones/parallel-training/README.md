# TP、PP、EP 與故障續訓

用兩個真實程序將同一個模型拆開，逐項比對完整模型的 output、gradient、optimizer state。實作與命令支援 Python 3.10+、PyTorch 2.0+，預設 CPU Gloo。

## 完成八個 learner 介面

```powershell
Copy-Item starter.py learner.py
python evaluate.py --module learner --seed 71 --report parallel-result.json
```

`reference.py` 包含 column/row parallel autograd primitives、pipeline loss、有效 token 權重、expert 路由、前反向與拓樸估算。`distributed.py` 負責建立真實程序、傳 activation/gradient/expert tokens，並使用獨立完整模型判定結果。

```powershell
python test_project.py
python test_recovery.py --module learner
```

## 驗收的四種拆分

| 模式 | 實際執行 | 比較內容 |
|---|---|---|
| TP | column shard + row shard、前反向 all-reduce | output、dX、局部 dW1、局部 dW2 |
| PP | 兩階段 send/recv，microbatch sizes [2,3,2] | output 與兩層完整 batch 梯度 |
| EP | 跨 rank 傳 activation、結果與反向 gradient | output、dX、各 expert dW、momentum 與更新後參數 |
| DP | 2／5 個有效 tokens，梯度平均 | 全域七個 tokens 的完整梯度 |

## 真實程序故障與恢復

```powershell
python train.py --module learner --steps 8 --checkpoint run.pt --report full.json
python train.py --module learner --steps 8 --checkpoint interrupted.pt --crash-rank 1 --crash-step 3
python train.py --module learner --steps 8 --resume interrupted.pt --report resumed.json
```

第二個命令預期非零退出。`test_recovery.py` 會執行這個故障案例，再恢復到第八步，逐值核對最後參數與 SGD momentum；每次訓練也獨立跑完整 batch 的 optimizer，拒絕所有 ranks 一起算錯的權重。`--module learner` 會驗你實際寫的介面。資料以 seed+step 決定；恢復檔由 rank 0 載入，再廣播給所有 ranks。

## 兩台主機

兩台準備相同檔案與環境，把 HOST_A 換成可互相連線的第一台主機位址。

Host A：

```text
python -m torch.distributed.run --nnodes=2 --nproc_per_node=1 --node_rank=0 --master_addr=HOST_A --master_port=29517 distributed.py --module learner --report two-host.json
```

Host B：

```text
python -m torch.distributed.run --nnodes=2 --nproc_per_node=1 --node_rank=1 --master_addr=HOST_A --master_port=29517 distributed.py --module learner --report two-host.json
```

完整的推導、網卡選擇、checkpoint ownership、bubble 與通信模型在 `lesson.html`。報告保留實際 hostname 與 PID，方便比較本機兩程序和跨主機執行。

## 研究交付

改變 microbatch 數、矩陣形狀或有效 token 比例，提出通信／計算重疊的假說。呈現 shape、群組拓樸、有效 tokens、延遲與數值誤差，討論何時增加 rank 會使執行更慢。接著挑一個你能改善的 bottleneck，附修改與重跑命令。

閱讀：[Megatron-LM](https://arxiv.org/abs/1909.08053)、[GPipe](https://arxiv.org/abs/1811.06965)、[Switch Transformers](https://jmlr.org/papers/v23/21-0998.html)、[PyTorch distributed](https://docs.pytorch.org/docs/stable/distributed.html)、[torchrun](https://docs.pytorch.org/docs/stable/elastic/run.html)。
