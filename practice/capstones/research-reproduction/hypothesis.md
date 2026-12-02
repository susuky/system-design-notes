# 實驗前的研究主張

## 問題與來源

Xiong 等人的 normalization 位置分析指出，改變 residual 路徑中的 LayerNorm 位置會改變初始化梯度的行為。本研究在 16-token 合成因果序列上，測試 Pre-LN 是否在不使用 warmup 時改善早期 optimization。

來源：https://proceedings.mlr.press/v119/xiong20b.html

## 預先指定

模型寬度 16、深度 4、序列長度 12、AdamW、weight decay 0.01、learning rate 0.008。比較 pre/post × constant/warmup 四格。每個 seed 使用相同初始參數與資料順序；warmup 佔總 steps 的四分之一。主指標是相同 token 預算下的最終 validation cross entropy。

主要比較為 post-constant − pre-constant。正值支持 Pre-LN 在本條件下較好。輔助比較觀察兩個 normalization 位置各自的 warmup 收益，以及其差中之差。

## 假說的反例

若多個配對 seeds 的差為負，或增加 depth 後方向仍不穩定，我會撤回「本條件下 Pre-LN 更好」的主張，轉而分析資料難度、訓練預算與模型尺度的作用。所有失敗 runs 都保留。非有限值計入方法失敗比例，不能從平均中悄悄移除。

## 探索與確認

本研究使用 protocol 中預先列出的 seeds。探索新 learning rate、depth 或 residual_scale 時開新輸出目錄，並在報告區分探索結果與新 seeds 的確認結果。保留 test 在 validation 選定配置後才評估。
