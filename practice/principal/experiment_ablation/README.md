# RAG 評估與消融

這個專題用實際可執行的詞彙檢索器，處理多租戶文件、政策版本、刪除與無答案查詢。資料是本課原創的合成工單與文件，全部可離線執行。

需要 Python 3.10 以上。在解壓後的 experiment_ablation 資料夾執行：

```powershell
python test_project.py
python evaluate.py --implementation starter --split dev
python evaluate.py --implementation reference --split test
python ablation.py
python test_project.py --reference
```

## 修正 starter.py

每次查詢提供text、tenant、day。回傳{id,version}或None。你要在排序前套用租戶權限，依day選有效的最新版本，保留刪除語義，並在沒有可用證據時回傳None。補上英文別名與繁中詞彙的最小映射，再用固定資料比較。

開發時使用dev，決策時才看test；同一user的查詢在同一切分。test_project.py檢查切分、權限、版本、刪除與拒答。reference.py提供raw、permissions、temporal、full四個消融設定，ablation.py報整體和policy／tenant／language／no-answer／ordinary切片。

## 完成後交付

- 一份能重跑的設定與命令。
- 四組消融表，以及每個改動修好的具體失敗。
- 至少兩個讓starter出錯的查詢、修正後結果與因果解釋。
- 一個你自行加入的反例，例如同名文件跨租戶、先刪後恢復、政策延後生效。
- 發布門檻：tenant與no-answer全數通過，各切片的成功要求、延遲與成本上限。

## 研究延伸

將檢索器換成BM25、向量檢索或reranker時，保留相同切分與判準。另量候選召回與答案支持度，固定計算預算比較。用report.md交代收益來源、退化、限制條件與下一個最便宜的實驗。

官方閱讀：[OpenAI evaluation best practices](https://developers.openai.com/api/docs/guides/evaluation-best-practices)、[PyTorch reproducibility](https://github.com/pytorch/pytorch/blob/main/docs/source/notes/randomness.md)。
