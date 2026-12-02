# 從今日練習到工程作品

「學習路徑」可以選軟體工程、ML 系統或研究工程，再選 Junior、Mid-level、Senior、Staff、Principal 的練習階段。每一階段都連到實際工程專題，附先備章節、交付條件和評審標準。

## 每天怎麼用

1. 在「今天」選 5、15 或 30 分鐘。未完成的練習會接著做；錯題會安排不同條件的題目，讓你重新推導。
2. 有提示的答對會保留提示歷史。另一題獨立答對後，當天停止重複補強；一週後有尚未練過的變式時，再安排一次。
3. 當天的題目都完成後，主要按鈕會帶你進實作評測。
4. 要做長一點的任務，到「學習路徑」選工程方向和階段，打開其中一份專案。下載 ZIP、修改 learner 程式、執行評測，再把作品與輸出放到「作品與評審」。
5. 「我的進展」顯示本週／前週獨立答對的次數、間隔複習，以及兩課的作品。看趨勢時，同時看分子與分母；練得少的一週仍能保留先前已通過的間隔複習。

## 兩套教材一起學

在「我的進展 → 兩課學習護照」匯出 JSON，到另一套教材匯入並按「合併學習護照」。護照會帶著課程的作答、筆記、程式草稿、工程作品、評審回饋和測試結果。

匯入時可以套用共同的工程方向、階段和每日時間。目前課程的資料使用原本的合併規則；另一課的完整資料會留在護照，回到那套教材時再合併。重複匯入同一份資料不會多算相同作答。

換電腦也使用相同流程。匯出前把近期作品保存好，再將最新護照帶到另一台電腦。原本的單課「匯出進度」也會帶著新增的成長路徑與測試結果。

## 讓評審看見你的能力

一份有用的作品包含：

- 問題和輸入契約：使用者遇到什麼事，哪些行為必須成立。
- 重現方式：可跑的程式、命令、環境和具體輸出。
- 設計取捨：至少一個可行替代方案，什麼量測支持你的選擇。
- 故障與恢復：注入哪個故障，恢復後如何核對資料和服務行為。
- 修訂：評審指出的程式位置或設計假設，以及你改了什麼。

完成專題自查後，可下載離線評審頁，交給另一位工程師。對方可以填寫回饋並下載 JSON，作者再匯入。介面會顯示作品草稿、待評審、依回饋修訂或這份作品通過評審；修改作品後，舊回饋保留在原版本。

Senior 的交付聚焦完整服務或實驗。Staff 加入跨服務介面、分段遷移和試點採用。Principal 進一步提出跨團隊技術方向、投資比較、成長路線和停止條件。模擬面試中的條件變更用來追問這些選擇，自己的實測和修訂會讓回答更具體。

## 匯入專案測試

各 capstone 的 README 提供驗收命令。加入 `--report result.json` 後，到「我的進展 → 匯入實作測試結果」選取產生的 JSON。

結果會保留專案、驗證階段、seed、個別檢查、量測，以及程式來源。起始程式、自己的實作和參考實作會分別顯示。ML 專案將基本運算、訓練、分散式和核心計算的結果分開顯示，方便評審重跑同一個範圍。

## 對照的工程要求

- [Google 程式評審指南](https://google.github.io/eng-practices/review/reviewer/looking-for.html)：設計、功能、複雜度、測試、命名與文件。
- [Google SRE：實作 SLO](https://sre.google/workbook/implementing-slos/)：用使用者可見行為定義服務目標。
- [OpenAI Research Engineer](https://openai.com/careers/research-engineer-san-francisco/)：程式實作、分散式系統與深度學習效能。
- [Amazon Principal Engineer](https://www.amazon.jobs/en/jobs/10587257/principal-engineer-amazon-software-builder-experience-asbx)：技術策略、跨團隊設計、指導與可量測的交付。

## 開發驗證

```text
python build.py
node tests/test_growth_path.js
node tests/test_growth_browser.js
node tests/test_interview_browser.js
python tests/test_capstone_projects.py
```

瀏覽器測試沿用 repo 的 Playwright 環境。可用 `COURSE_TEST_ARTIFACT_DIR` 指定截圖與下載目錄；測試使用獨立瀏覽器環境。
