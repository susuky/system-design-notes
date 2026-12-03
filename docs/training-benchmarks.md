# 工程師訓練場：來源與驗收基準

查閱日期：2026-12-03

這份基準用來決定每次練習應產生什麼成果，以及下一輪 review 要實際操作什麼。功能連結來自產品官方頁面；能力要求取自工程團隊的公開職涯框架、研究工程職缺與大學實作課程。表中的教材驗收方式是本專案的設計決策。

## 成熟學習產品提供的訓練方式

| 官方來源 | 可核對的功能 | 本教材的驗收問題 |
| --- | --- | --- |
| [LeetCode Premium](https://leetcode.com/subscribe/) | 計時模擬面試、互動 debugger、跨裝置保存程式與版面 | 陌生題能否獨立完成？程式與當前題目能否接續？ |
| [Brilliant Assessments](https://brilliant.org/assessments/) | skill checks、個人化練習、跨單元交錯題、前置技能診斷與解題推理回顧 | 錯題會導回哪個前置概念？隔週換情境還能否解出？ |
| [Educative Code Review](https://www.educative.io/code-review) | 閱讀 pull request、逐行提出問題、提示紀錄與遺漏回饋 | 能否指出位置、觸發條件、影響與可行修法？ |
| [Educative Bug Bash](https://www.educative.io/bug-bash) | 陌生小型專案、失敗測試、手動修補與隱藏測試 | 起始問題能否重現？修補能否通過未見案例？ |
| [Educative AI-Assisted Coding](https://www.educative.io/ai-assisted-coding) | 程式理解、除錯、擴充與效能改善的連續階段 | 用過協助後，能否解釋、測試並修改交付的程式？ |
| [Educative Cloud Labs](https://www.educative.io/cloudlabs) | AWS 實作專案與 challenges | 下載專題能否啟動、重現故障並完成驗收？ |

Brilliant 的長期 mock tests 頁面標示從 2026 年 11 月開始推出。Educative 的公司面試流程頁依 candidate reports 更新；本教材採用它的分階段練習形式。評估本教材時，以實際操作與產出的成果為準。

## 各階段的交付範圍

| 練習階段 | 要交付的成果 | 主要參考 |
| --- | --- | --- |
| Junior | 完成明確需求、處理邊界輸入、補測試、說明程式 | [Monzo v4.1](https://monzo.com/documents/engineering-progression-framework-v4-1.pdf)，Engineer I／II |
| Mid | 端到端交付中小方案、拆分工作、提供有效 code review | [GitLab Intermediate](https://handbook.gitlab.com/handbook/engineering/careers/matrix/intermediate/) |
| Senior | 釐清模糊需求、解決複雜問題、處理事故、留下可接手的設計與操作指引 | [GitLab Senior](https://handbook.gitlab.com/handbook/engineering/careers/matrix/senior/) |
| Staff | 主導領域方案、解釋技術與產品取捨、分期交付並改善團隊品質 | [GitLab Staff](https://handbook.gitlab.com/handbook/engineering/careers/matrix/staff/) |
| Principal | 處理跨團隊問題、提出約半年方向、協調依賴與資源、根據實際影響修訂策略 | [GitLab Principal](https://handbook.gitlab.com/job-description-library/engineering/development/management/principal-engineer/) |
| AI Systems／Research | 實作模型組件、重現結果、分析梯度與效能、用對照實驗支持決策 | [Stanford CS336](https://cs336.stanford.edu/)、[OpenAI Research Engineer](https://openai.com/careers/research-engineer-san-francisco/) |

Monzo 的框架以實際影響、問題範圍、品質與設計能力評估成長。課程的「本階段成果」對應這些練習要求，作品評審再依實際決策、反例與修訂判斷深度。

[Amazon 的軟體工程面試準備](https://atoz.amazon/en-us/jobs/hiring-process/interview-prep/software-development-topics)列出 coding、system design、資料結構、演算法、資料庫、分散式系統、作業系統與 ML／AI，並要求運用知識解決問題。混合題應讓學員自己判斷方法，讓提示使用、獨立完成與延後重測都能回溯。

## AI systems 的可執行對照

Stanford CS336 的 Systems 作業要求 profiling、benchmark、Triton FlashAttention2 與分散式訓練；研究堆疊專題已有 tokenizer、Transformer、optimizer、續跑、DDP 與 CUDA／Triton softmax。這次將既有 GPU benchmark 接上多 shape 比較、真實 stride 測試與可開啟的 trace。

- [PyTorch Benchmark](https://docs.pytorch.org/tutorials/recipes/recipes/benchmark.html)：暖機、裝置同步、重複量測與形狀比較。
- [PyTorch Profiler](https://docs.pytorch.org/tutorials/recipes/recipes/profiler_recipe.html)：用 record_function 標記區段、檢查運算子、記憶體與 CUDA 時間線，匯出 Chrome trace。
- [PyTorch CUDA events](https://docs.pytorch.org/docs/stable/generated/torch.cuda.Event.html)：同步後計算 stream 上兩個 event 的間隔。
- [NVIDIA Nsight Systems](https://docs.nvidia.com/nsight-systems/UserGuide/index.html)：透過 NVTX 對照 CUDA API 與 GPU kernel；Windows CLI 從系統管理員終端執行。
- [Triton fused softmax](https://triton-lang.org/main/getting-started/tutorials/02-fused-softmax.html)：reduction、片上工作集與融合 kernel。
- [研究堆疊專題](../practice/capstones/research-stack/README.md)：執行指令、數值檢查、不同 shape 的採用條件與 trace 解讀。

驗收時看原始 JSON 中的裝置、dtype、shape、stride、測量次數、中位數與 IQR，再核對 trace 實際捕獲的事件類型與 CUDA kernel 數，解釋差異。CPU profiling 練習與 CUDA kernel 實測各自有 stage；參考解與學員實作也各自標示。自製 kernel 在某個 shape 較慢時，應指出原因並縮小採用範圍，將負面結果留在工程決策中。

## 分散式一致性的原始來源

- [Gilbert 與 Lynch：CAP 原始論文（MIT CSAIL PDF）](https://groups.csail.mit.edu/tds/papers/Gilbert/Brewer6.pdf)，[DOI](https://doi.org/10.1145/564585.564601)。
- [Abadi：PACELC 原文（作者 UMD PDF）](https://www.cs.umd.edu/~abadi/papers/abadi-pacelc.pdf)，[DOI](https://doi.org/10.1109/MC.2012.33)。

第九章把分割期間的可用性／線性一致性，以及正常操作時的延遲／一致性放進同一個庫存情境。review 時改動分割位置、讀寫需求與區域往返延遲，檢查學員是否能重新說明承諾。
