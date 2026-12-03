# TP、PP、EP 與故障續訓

這個專題會用兩個真實程序把同一個模型拆開來跑，逐項比對切分前後的 output、gradient 與 optimizer state。程式與指令支援 Python 3.10+ 與 PyTorch 2.0+，預設使用 CPU Gloo backend。

## 完成八個 learner 介面

```powershell
Copy-Item starter.py learner.py
python evaluate.py --module learner --seed 71 --report parallel-result.json
```

`reference.py` 裡實作了 column／row parallel 的 autograd primitives、pipeline loss、有效 token 權重、expert 路由、前反向計算與拓樸估算。`distributed.py` 則負責拉起真實程序、傳遞 activation／gradient／expert tokens，並用獨立執行的完整模型來判定結果是否正確。

```powershell
python test_project.py
python test_recovery.py --module learner
```

## 驗收的四種拆分

| 模式 | 實際執行 | 比較內容 |
|---|---|---|
| TP | column shard + row shard、前反向 all-reduce | output、dX、局部 dW1、局部 dW2 |
| PP | 兩階段 send/recv，microbatch sizes [2, 3, 2] | output 與兩層的完整 batch 梯度 |
| EP | 跨 rank 傳送 activation、結果與反向 gradient | output、dX、各 expert dW、momentum 與更新後參數 |
| DP | 2／5 個有效 tokens，梯度平均 | 全域 7 個 tokens 的完整梯度 |

## 真實程序故障與恢復

```powershell
python train.py --module learner --steps 8 --checkpoint run.pt --report full.json
python train.py --module learner --steps 8 --checkpoint interrupted.pt --crash-rank 1 --crash-step 3
python train.py --module learner --steps 8 --resume interrupted.pt --report resumed.json
```

第二道指令預期會以非零狀態碼結束。接著 `test_recovery.py` 會重跑這個故障案例並從斷點恢復到第 8 步，逐值核對最終參數與 SGD momentum。每次訓練也會獨立跑一次完整 batch 的 optimizer 當基準，就算所有 ranks 算出的錯誤權重彼此一致，還是會被擋下來。加上 `--module learner` 就會直接驗證你實作的介面；各步資料由 seed+step 決定，而 checkpoint 會由 rank 0 載入後廣播給所有 ranks。

## 兩台主機

兩台主機都要準備好相同的檔案與環境，並把 HOST_A 換成彼此連得到的第 1 台主機位址。

Host A：

```text
python -m torch.distributed.run --nnodes=2 --nproc_per_node=1 --node_rank=0 --master_addr=HOST_A --master_port=29517 distributed.py --module learner --report two-host.json
```

Host B：

```text
python -m torch.distributed.run --nnodes=2 --nproc_per_node=1 --node_rank=1 --master_addr=HOST_A --master_port=29517 distributed.py --module learner --report two-host.json
```

完整的推導過程、網卡選擇、checkpoint ownership、bubble 與通訊模型都寫在 `lesson.html` 裡。報告會保留實際的 hostname 與 PID，方便你比較本機雙程序與跨主機執行的結果。

## 研究交付

試著調整 microbatch 數、矩陣形狀或有效 token 比例，提出一個關於通訊／計算重疊的假說。報告中要呈現 shape、群組拓樸、有效 tokens、延遲與數值誤差，並討論何時增加 rank 反而會讓整體變慢。最後挑出一個你能動手改善的 bottleneck，附上修改內容與重跑指令。

閱讀：[Megatron-LM](https://arxiv.org/abs/1909.08053)、[GPipe](https://arxiv.org/abs/1811.06965)、[Switch Transformers](https://jmlr.org/papers/v23/21-0998.html)、[PyTorch distributed](https://docs.pytorch.org/docs/stable/distributed.html)、[torchrun](https://docs.pytorch.org/docs/stable/elastic/run.html)。
