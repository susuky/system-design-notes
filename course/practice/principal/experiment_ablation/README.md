# RAG 評估與消融

這個專題使用一個實際可執行的詞彙檢索器，帶你處理多租戶文件、政策版本切換、刪除標記與無答案查詢。所有資料都是本課程原創的合成工單與文件，全程可離線執行。

執行環境需要 Python 3.10 以上版本。請在解壓後的 `experiment_ablation` 資料夾內執行以下指令：

```powershell
python test_project.py
python evaluate.py --implementation starter --split dev
python evaluate.py --implementation reference --split test
python ablation.py
python test_project.py --reference
```

## 修正 `starter.py`

每次查詢都會傳入 `text`、`tenant` 與 `day`，需要回傳 `{id, version}` 或 `None`。你在排序文件之前，必須先套用租戶權限過濾，再依 `day` 挑選目前有效的最新版本，同時保留刪除語義；如果找不到可用證據，就回傳 `None`。接著補上英文別名與繁中詞彙的最小映射，並用固定資料集比較前後差異。

開發與調參階段只看 `dev` 資料集，等到要定案時才看 `test`；來自同一位使用者的查詢都會落在同一個切分裡。`test_project.py` 會檢查資料切分、權限隔離、版本生效時間、刪除語義與拒答邏輯。`reference.py` 內建 `raw`、`permissions`、`temporal`、`full` 四組消融設定，`ablation.py` 則會分別回報整體分數，以及 `policy`、`tenant`、`language`、`no-answer` 和 `ordinary` 五個切片的表現。

## 完成後交付

- 一份可完整重跑的實驗設定與執行指令。
- 四組消融實驗的數據表，並說明每項改動各自修好了哪一種具體失敗。
- 至少兩筆讓 `starter.py` 出錯的查詢，附上修正後的輸出與因果解釋。
- 一筆你自己設計的反例（例如同名文件跨租戶、先刪除後恢復，或政策延後生效）。
- 明確的發布門檻：包含 `tenant` 與 `no-answer` 必須全數通過，以及各切片的成功率、延遲與執行成本上限。

## 研究延伸

如果要把檢索器換成 BM25、向量檢索或 reranker，請沿用同一套資料切分與驗收判準，另外量測候選召回率與答案支持度，並在固定運算預算下做比較。最後在 `report.md` 裡說明效能收益從哪裡來、哪些切片出現退化、結論成立的限制條件，以及下一個成本最低的驗證實驗。

官方參考資料：[OpenAI evaluation best practices](https://developers.openai.com/api/docs/guides/evaluation-best-practices)、[PyTorch reproducibility](https://github.com/pytorch/pytorch/blob/main/docs/source/notes/randomness.md)。
