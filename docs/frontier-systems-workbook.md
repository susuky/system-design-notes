# Frontier AI 系統實作路線

從既有 research-stack 的 causal attention、KV cache 與梯度驗證，接到兩個完整工程任務。每段都交付程式與可重跑結果，閱讀推導後立即改一個真實介面。

| 任務 | 實作入口 | 驗收重點 |
|---|---|---|
| 分頁 KV 與所有權 | inference-engine／cache | 跨頁、釋放、重用、隔離、容量失敗 |
| 動態推論排程 | inference-engine／scheduler | ragged attention、EOS、取消、抵達與輸出 parity |
| 推論效能研究 | inference-engine／latency | warmup、多次量測、TTFT、TPOT、吞吐、完成率 |
| Tensor parallel | parallel-training／tensor | 真實 collective、output、dX、局部 dW |
| Pipeline parallel | parallel-training／pipeline | activation／gradient send-recv、[2,3,2] microbatches |
| Expert parallel | parallel-training／experts | 跨 rank activation／gradient 往返、dX／dW／optimizer、全域容量與 overflow |
| 拓樸選擇 | parallel-training／topology | DP/TP/PP、ring bytes、bubble、hostname/rank |
| 故障續訓 | parallel-training／recovery | learner 真實程序退出、續跑與獨立 full-batch optimizer 對齊 |

## 每個作品要回答什麼

推論作品從固定 KV 預算開始，說明目前占用與未來承諾如何影響 admission。使用同一份模型權重與請求比較兩個方案，逐 token 對齊，並呈現長請求與短請求的延遲分布。用實際工作負載比例決定策略，讓不利於該策略的案例也出現在報告中。

分散式作品先畫出 shape 和 rank ownership。對每一個 collective，說清楚前向與反向是在傳相同資料還是加總不同貢獻。TP 成本要分別計算 row forward 和 input backward 的 tensor 大小；EP 讓 dY 跨 rank 到 expert，再將 dX 回傳 owner，並比較各 expert 的 dW 和 optimizer 更新。報告要含原始數值誤差、有效 token 分母、參數／optimizer 的恢復結果，以及所有 ranks 實際所在的 hostname。

兩個教材頁面各有完整計算、反例與推導。程式預設 CPU，可在一般開發電腦跑完；parallel-training 的 torchrun 入口能把相同的兩個 ranks 放到兩台主機。跨主機時，使用教學頁中的 rendezvous、網卡與恢復步驟，重新測量通訊時間。

## 可以獨立延伸的研究題

1. 在長 prompt 占比改變時，chunked prefill 會如何影響短請求 TTFT？固定請求集與輸出，測量吞吐／延遲曲線。
2. Prefix 共用加入 copy-on-write 後，在分支長度和取消比例變化時能省下多少 KV？用 interleaved append 測試所有權。
3. TP 的小訊息是否由 latency 主導？固定全域工作量，增加 ranks 或縮小矩陣，找出轉折點。
4. 不等長 microbatch 的錯誤 loss weighting 會如何改變梯度方向？對照正確完整 batch 目標。
5. Expert capacity 提高後，overflow 降低與 padding／通訊增加之間有何取捨？比較不同路由傾斜程度。
6. 更改 TP/PP 拓樸後如何重新分配 checkpoint shards？為全域參數區間設計明確 mapping 並驗證重組。

## 一手來源

- [PagedAttention](https://arxiv.org/abs/2309.06180)：分頁記憶體與推論生命週期。
- [vLLM](https://github.com/vllm-project/vllm)：scheduler、block manager 與 attention backend 的實際分工。
- [Megatron-LM](https://arxiv.org/abs/1909.08053)：Transformer 層內切分與通訊。
- [GPipe](https://arxiv.org/abs/1811.06965)：microbatch pipeline 排程。
- [Switch Transformers](https://jmlr.org/papers/v23/21-0998.html)：expert routing、capacity 與 overflow。
- [PyTorch distributed](https://docs.pytorch.org/docs/stable/distributed.html)、[torchrun](https://docs.pytorch.org/docs/stable/elastic/run.html)：程序群組、collective 與多節點啟動。

## 回歸命令

先在教材 repo 執行 `python build.py`，再執行 `python tests/test_frontier_systems.py`。測試會從建置後的 HTML 取出真正的專案 ZIP，解壓到暫存目錄，執行多個 seeds、learner 報告、推論 benchmark 及程序故障恢復。

### 驗收自己的 learner

在 parallel-training 專案複製 starter 成 learner 並完成八個介面後，執行 `python test_recovery.py --module learner`。訓練與恢復都會使用同一個 learner；獨立完整 batch oracle 會拒絕所有 ranks 一起算錯的 token weighting。
