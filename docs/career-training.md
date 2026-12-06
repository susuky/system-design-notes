# 長期作品：課程整合與驗收

這個模組把既有專業主線延長為持續維護同一作品的 6／12 個月計畫，新增原生／即時方向，並以五個職級的交付範圍調整同一里程碑的要求。選月份不會增加進度；只有實際提交、自評證據、learner 執行報告與有效 AI 評審會更新各自的狀態。

## 使用入口

由專業實戰工具列的「長期作品」切換進入，host 是 `#career-training`。使用者選職務、職級目標及月份，再直接做目前里程碑。既有主線連結保留專題與 step，離線檔會連回 offline.html。完整教材用「專業實戰」按鈕返回原工作區。Release Ledger 的 ZIP 放在 `downloads/career-training.zip`；offline.html 的 `#career-training-download-data` 可提供 `{ "href": "data:application/zip;base64,..." }`，與線上下載採相同內容。

`source/career-training.js` 與 CSS 為共享檔；由 system-design-notes 同步到 DSA。此模組本身不修改原有 professional-tracks / growth-path 的狀態。

```js
const career = CourseCareerTraining.mount('#career-training', {
  course: 'sd',
  onReview: packet => StudyDialogue.openReview(packet),
  onChange: () => refreshDailyPlan()
});
```

掛載後提供 `snapshot()`、`importState(raw)`、`open(milestoneId)`、`refresh()`、`progress()`、`nextAction(now)`、`activities()`、`exportMarkdown()`、`destroy()`。`open` 會展開包含 host 的 details。共用進度備份可納入 `snapshot` 與 `importState`。localStorage key 為 `${course}-career-training-v1`。

## 狀態與版本

作品依 `${role}:${milestone}` 保存，四條方向互不覆寫。已提交的作品被修改時，先保留舊版本、增加 revision，再清掉當版提交、自評和執行報告；重新送出後才可附上對應報告與取得評審。匯入同時存在的不同內容時，新時間版本成為目前作品，另一版本完整保留在 history 與匯出作品集。相同內容不會重複產生歷史。

報告格式 `career-lab-report`，只接受 learner，必須包含該里程碑及之前所有指定檢查，總結果要與每項一致。reference 報告只能作為對照範例。程式測試通過不會產生職級勳章。

`reviewPacket` 以 `professional-review-request` 格式交給既有 AI 導師，附上 `purpose: career-training`、`type: career-milestone`、`stage: career-{role}-{milestone}`、revision、submittedAt、完整 work、criteria、criterionIds c1/c2/c3、職級、需求變更、英文逐字稿與執行報告。

`feedbackFor` 只採用相符 stage、revision、submittedAt、work 的 AI assistant turn。assessment 需 status reviewed，三個唯一 cN、0–3 score、非空 evidence/feedback、challenge、summary 與 defense。ready 需每項至少 2 且 defense passed。缺證據或待答辯的內容保留在導師對話，自評與進度可繼續使用。狀態沒有 API key 依賴。

## 課程與職務依據

教材依實際工作產物選方向：軟體與平台看契約、可靠性、遷移與採用；ML 系統看數值、profiling、排程和恢復；研究看可反駁假說、評估、消融與獨立重現；原生／即時系統看 C/C++、所有權、deadline、硬體資源與工程交接。工作能力來源於下列官方材料，檢視日期為 2026-12-06。

- [Google 工程評審](https://google.github.io/eng-practices/review/reviewer/looking-for.html)：設計、功能、複雜度、測試與文件。
- [Google SRE：Implementing SLOs](https://sre.google/workbook/implementing-slos/)：從使用者指標、目標與錯誤預算支援決策。
- [OpenAI Post-Training 職務](https://openai.com/careers/research-engineerresearch-scientist-post-training-san-francisco/)：假說、實驗、評估、研究程式碼與跨團隊交付。
- [NVIDIA CUDA Best Practices](https://docs.nvidia.com/cuda/cuda-c-best-practices-guide/)：量測、數值正確性、最佳化與部署循環。
- [Apple Real-Time Embedded Engineer](https://jobs.apple.com/en-us/details/200665701)：即時狀態機、資源限制、C/C++、記憶體、功耗與硬體整合。
- [Tesla Compiler & Runtime](https://www.tesla.com/careers/search/job/software-engineer-core-si-compiler-runtime-270301)：維護 compiler/runtime，對應原生系統與推論交界。

AWS、Meta、Google 等平台團隊可使用軟體／平台的作品範圍；應聘時把實際職缺的核心產物接到選定方向。公司名稱不影響進度或評審。

## 維護者檢查

```sh
node --test tests/career-training.test.cjs
python practice/career-training/test_lab.py
python practice/career-training/run.py --target reference --milestone 6
python practice/career-training/run.py --target learner --milestone 6
```

前兩項驗證版本、保留資料、評審邊界及 oracle 的拒絕能力。完整 reference 預期 23/23；未實作 learner 預期失敗，並顯示要補的函式。測試不會更改學員已有資料庫。
