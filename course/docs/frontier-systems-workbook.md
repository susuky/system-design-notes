# Frontier AI 系統實作路線

這條實作路線從既有 `research-stack` 裡的 causal attention、KV cache 與梯度驗證出發，一路接到兩個完整的工程專題。每個階段你都要交付可執行的程式與能重跑驗證的結果，看懂數學推導後，馬上動手修改一個真實介面。

| 任務 | 實作入口 | 驗收重點 |
|---|---|---|
| 分頁 KV 與所有權 | inference-engine／cache | 跨頁、釋放、重用、隔離、容量失敗 |
| 動態推論排程 | inference-engine／scheduler | ragged attention、EOS、取消、抵達與輸出 parity |
| 推論效能研究 | inference-engine／latency | warmup、多次量測、TTFT、TPOT、吞吐量、完成率 |
| Tensor parallel | parallel-training／tensor | 真實 collective、output、dX、局部 dW |
| Pipeline parallel | parallel-training／pipeline | activation／gradient send-recv、[2,3,2] microbatches |
| Expert parallel | parallel-training／experts | 跨 rank activation／gradient 往返、dX／dW／optimizer、全域容量與 overflow |
| 拓樸選擇 | parallel-training／topology | DP/TP/PP、ring bytes、bubble、hostname/rank |
| 故障續訓 | parallel-training／recovery | learner 真實程序退出、續跑與獨立 full-batch optimizer 對齊 |

## 每個作品要回答什麼

做推論引擎專題時，從固定的 KV 記憶體預算出發，講清楚目前已經占用的空間加上未來預留的承諾（reservation），會怎麼影響新請求的准入控制（admission）。比較兩個排程方案時，必須使用完全相同的模型權重與請求序列，逐 token 對齊輸出結果，同時拆開呈現長請求跟短請求的延遲分布。最後用真實的工作負載比例來挑選策略，而且千萬別藏拙，刻意把不利於這套策略的極端案例也寫進報告裡。

做分散式訓練專題前，先把各層 tensor 的 shape 和 rank 所有權（ownership）畫清楚。面對每一個 collective 通訊操作，都得說明白：前向與反向傳播時，它到底是在同步同一份資料，還是在加總各個 rank 的不同貢獻。算 Tensor Parallel 成本時，要分開列出 row forward 與 input backward 的 tensor 大小；做 Expert Parallel 則要追蹤 `dY` 怎麼跨 rank 送到對應的 expert、再把 `dX` 回傳給原本的 owner，並比對各個 expert 的 `dW` 與 optimizer 更新結果。最後交出的報告裡，必須包含原始數值誤差、有效 token 分母、參數與 optimizer 狀態的故障恢復結果，以及每個 rank 實際落腳的 hostname。

這兩個專題的教材頁面裡都附有完整推導、手算步驟和反例。程式碼預設跑在 CPU 上，用一般開發筆電就能跑完；不過 `parallel-training` 的 `torchrun` 入口，也能讓你把相同的兩個 ranks 實際拆到兩台主機上執行。實際跨機測試時，請照著教學頁裡的 rendezvous、網卡設定與故障恢復步驟重跑一遍，並重新量測跨機通訊時間。

## 可以獨立延伸的研究題

1. 當長 prompt 佔比改變時，chunked prefill 會怎麼影響短請求的 TTFT？固定請求集與輸出內容，實際量測出吞吐量與延遲的取捨曲線。
2. Prefix 共用加上 copy-on-write 機制後，隨著分支長度跟請求取消比例改變，到底能省下多少 KV 空間？用交錯寫入（interleaved append）的測試來驗證所有權有沒有出錯。
3. TP 的小訊息通訊是不是真的由 latency 主導？把全域工作量固定下來，試著增加 ranks 數量或縮小矩陣維度，找出效能開始反轉的轉折點。
4. 遇到不等長 microbatch 時，錯算 loss weighting 會讓梯度方向偏到哪裡去？拿正確的完整 batch 目標當基準來對照。
5. 拉高 expert capacity 雖然能壓低 overflow，但同時會增加 padding 與通訊開銷，這兩者該怎麼取捨？試著在不同程度的路由傾斜（routing skew）下做比較。
6. 改動 TP／PP 拓樸後，既有的 checkpoint shards 要怎麼重新切分與分配？試著設計一套明確的全域參數區間 mapping，並驗證重組後的權重是否一致。

## 一手來源

- [PagedAttention](https://arxiv.org/abs/2309.06180)：分頁記憶體與推論生命週期。
- [vLLM](https://github.com/vllm-project/vllm)：scheduler、block manager 與 attention backend 的實際分工。
- [Megatron-LM](https://arxiv.org/abs/1909.08053)：Transformer 層內切分與通訊。
- [GPipe](https://arxiv.org/abs/1811.06965)：microbatch pipeline 排程。
- [Switch Transformers](https://jmlr.org/papers/v23/21-0998.html)：expert routing、capacity 與 overflow。
- [PyTorch distributed](https://docs.pytorch.org/docs/stable/distributed.html)、[torchrun](https://docs.pytorch.org/docs/stable/elastic/run.html)：程序群組、collective 與多節點啟動。

## 回歸命令

先在教材 repo 根目錄執行 `python build.py`，接著跑 `python tests/test_frontier_systems.py`。測試腳本會直接從建置出來的 HTML 裡抽出專案 ZIP 檔，解壓到暫存目錄後，自動跑過多組 seeds、learner 報告、推論 benchmark 以及程序故障恢復驗證。

### 驗收自己的 learner

進到 `parallel-training` 專案目錄，把 `starter.py` 複製成 `learner.py` 並完成裡面八個介面，然後執行 `python test_recovery.py --module learner`。訓練跟故障恢復都會呼叫同一個 learner；如果所有 ranks 一起算錯了 token weighting，獨立的完整 batch oracle 會直接把你擋下來。
