# 完成範例：LayerNorm 位置在短預算下的收益

## 結論與採用條件

在這次執行的 20 個 runs 中，`pre-constant` 拿到最低的平均 validation loss，因此依照事先凍結的規則選它送進保留測試。五個配對 seeds 算下來的平均優勢是 0.012620，percentile bootstrap 區間為 `[−0.016703, 0.041944]`。下一步實驗會擴大獨立 seeds 並拉深 depth；就目前數據來看，它適合作為這份小型任務的候選配置，但跨 seed 的品質優勢還不夠穩定。

本報告所有數據皆來自附帶的 `example-results.json`。這輪實驗在 Windows、PyTorch 2.0、CPU 單執行緒環境跑完，沒有額外下載外部語料。完整重現指令如下：

```powershell
python study.py --module reference --seeds 11 23 37 53 71 --steps 60 --output runs/study-a
python finalize.py --study runs/study-a --report runs/study-a/heldout.json
```

## 要重現的機制

這項實驗參考 Xiong 等人在 ICML 2020 發表的論文，研究 LayerNorm 放在 residual 路徑的不同位置時，會怎麼改變初始化梯度以及對 warmup 的依賴。這裡的實作直接拿 `x + F(LN(x))` 對比 `LN(x + F(x))`，其餘參數與架構完全一致。

原論文涵蓋了語言建模與機器翻譯等大型任務；我們這裡的基準任務是 16-token 合成因果序列，量測的是 next-token cross entropy。模型設定為寬度 16、深度 4、序列長度 12，優化器採用 AdamW（`learning rate=0.008`、`weight decay=0.01`）。warmup 組會用前 15 steps 線性拉升學習率，每個 run 固定訓練 60 steps、合計 8,640 tokens。

## 比較條件

同一個 seed 下，四種配置全部從同一組初始參數起跑，靠獨立的 sampler generator 確保每一步抓到的 batch 完全一致。60 個 source groups 各包含三個版本，按整組切分成 108／36／36 筆 train／validation／test。這輪嚴格遵守先比對 validation、拍板選定配置後才打開 test 的順序。

| Seed | pre-constant | pre-warmup | post-constant | post-warmup |
|---:|---:|---:|---:|---:|
| 11 | 0.722998 | 0.721555 | 0.783403 | 0.757448 |
| 23 | 0.792770 | 0.793704 | 0.757252 | 0.773990 |
| 37 | 0.787392 | 0.829091 | 0.826778 | 0.874902 |
| 53 | 0.749792 | 0.733329 | 0.738482 | 0.743097 |
| 71 | 0.727708 | 0.757885 | 0.737847 | 0.755999 |
| 平均 | **0.756132** | 0.767113 | 0.768752 | 0.781087 |

## 配對差與反例

主要比較是 post-constant−pre-constant。Seeds 11、37、71 支持 Pre-LN，23 與 53 則支持 Post-LN。五組平均差為 0.012620，95% percentile bootstrap 區間跨過零。只展示 seed 11 會把一個約 0.0604 的單次優勢錯寫成整體收益。

在 warmup 條件下，post-warmup−pre-warmup 的平均差為 0.013975，區間 [−0.006686, 0.034636]。兩個 normalization 位置都出現 warmup 的平均 loss 較高：Post-LN 約多 0.012335，Pre-LN 約多 0.010981。warmup 收益的差中之差約 −0.001354，這份短預算資料沒有顯示明顯交互作用。

這些區間使用五個真正配對 seeds，重抽 4,000 次。下一輪會增加獨立訓練 seeds，檢查目前由五次 run 形成的經驗分布是否穩定。

## 梯度機制與品質結果如何對照

Pre-LN 的初始梯度總 L2 在五個 seeds 都小於 Post-LN。例如 seed 11 為 0.794784 對 0.899381，seed 71 為 0.813672 對 0.955833。這與 normalization 位置改變梯度路徑的機制相符。

最終品質的差異較不穩定。模型只有四層、資料 transition 簡單，而且總預算只有 60 steps。warmup 把四分之一更新安排在較低 learning rate，可能把速度與穩定性的取捨帶進固定短預算的排名。下一個實驗會量各層梯度，並把 depth 改成 8；另一個獨立實驗延長至 240 steps，觀察 warmup 後期是否追回差距。

## 保留測試

依 validation 選擇 pre-constant 後，五個 seeds 的 test loss 為 0.768344、0.764869、0.822971、0.786769、0.769325，平均 **0.782455**。test 結果保存在 example-heldout.json；selected 保持 pre-constant。

## 原創延伸的實際結果

我提出 residual_scale=0.5：縮小每層 residual branch 對表示的擾動，預期初始梯度尺度會下降，但可能延緩短預算收斂。採相同五個 seeds、相同 batch 順序與 60 steps，再執行 20 個 runs。主要比較固定為 scale=1 與 scale=0.5 的 pre-constant 配對差。

| 配置 | scale=1 平均 loss | scale=0.5 平均 loss | scale=1−0.5 |
|---|---:|---:|---:|
| pre-constant | 0.756132 | 0.753730 | 0.002402 |
| pre-warmup | 0.767113 | 0.768900 | −0.001787 |
| post-constant | 0.768752 | 0.758023 | 0.010729 |
| post-warmup | 0.781087 | 0.781482 | −0.000395 |

pre-constant 的配對區間是 [−0.018910, 0.021891]；這個小幅平均收益尚不穩定。scale=0.5 的 Pre-LN 平均初始梯度 L2 降為 0.722991，Post-LN 為 0.790343。縮放確實改變了梯度尺度，是否值得採用還要看更深模型與新資料下的品質／成本。

本延伸以 validation 作探索，完整數字在 example-extension.json。下一個確認實驗使用新資料 seed、split seed 與新訓練 seeds：

```powershell
python study.py --module learner --seeds 101 103 107 109 113 --steps 240 --depth 8 --residual-scale 0.5 --data-seed 2027 --split-seed 103 --output runs/confirm-a
```

我會在相同新資料上再跑 scale=1，保持配對條件。若品質變差，保留結果並測試 scale 隨 depth 變化；若品質改善，移除 warmup 或改 depth，確認收益是否依賴另一個因素。Reviewer 可以指定尚未測過的 seed 及 transition 機率，重跑後要求我修訂採用條件。

## 同儕審查問題

1. 使用四層模型的結果，哪一部分是在檢驗機制，哪一部分仍需要 depth 擴展實驗？
2. 相同 seeds 是否也真的固定了初始參數和所有 batch 順序？哪個測試驗證這件事？
3. 若改成相同 elapsed time，四格配置的比較應重新輸出哪些數據？
4. seed 23 的負面結果如何改變研究主張？
5. 先看過這次 test 後，下一個確認實驗該怎麼準備新的評估資料？

原始來源：https://proceedings.mlr.press/v119/xiong20b.html
