# 實驗前的研究主張

## 問題與來源

Xiong 等人的理論分析指出，調整 LayerNorm 在 residual 路徑上的位置，會直接改變模型初始化時的梯度表現。本研究在 16-token 的合成因果序列任務上，檢驗「不加 warmup 時，Pre-LN 是否真的能改善早期 optimization」。

來源：https://proceedings.mlr.press/v119/xiong20b.html

## 預先指定

模型固定為寬度 16、深度 4、序列長度 12，使用 AdamW（weight decay 0.01、learning rate 0.008），比較 `pre/post × constant/warmup` 四格配置。同一個 seed 共用相同的初始參數與資料順序，warmup 佔總步數的四分之一。主指標定為相同 token 預算下的最終 validation cross entropy。

主要對比為 `post-constant − pre-constant`，正值代表 Pre-LN 在目前條件下表現較佳；輔助觀察則是分別看兩個 normalization 位置各自加上 warmup 後的收益，以及兩者的差中之差。

## 假說的反例

如果跑完後多個配對 seeds 的差值為負，或者把 depth 拉深後優勢方向依然搖擺不定，我就會撤回「在此條件下 Pre-LN 較優」的主張，轉而拆解資料難度、訓練預算與模型尺度帶來的影響。實驗期間所有失敗的 runs 都要保留，遇到非有限值就直接計入方法失敗率，絕對不能從平均值裡偷偷刪掉。

## 探索與確認

本輪只使用 `protocol.json` 裡事先寫死的 seeds。如果後續要探索新的 learning rate、depth 或 `residual_scale`，一定另外開一個新的輸出目錄，並在報告中清楚區隔探索階段結果與用新 seeds 跑出的確認結果。保留測試集一律等到靠 validation 拍板配置之後才打開計算。
