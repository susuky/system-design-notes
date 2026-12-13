/* Longitudinal professional practice. AI feedback and independent rehearsal retain separate evidence; executable reports retain their provenance. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.CourseProfessionalTracks=api;})(typeof globalThis==='undefined'?null:globalThis,function(){
'use strict';
const DAY=86400000, VERSION=1;
const sourceLinks=[
 ['Google 工程評審','https://google.github.io/eng-practices/review/reviewer/looking-for.html'],
 ['Google SRE：SLO','https://sre.google/workbook/implementing-slos/'],
 ['OpenAI：Training Performance Engineer','https://openai.com/careers/training-performance-engineer-san-francisco/'],
 ['AWS：Principal Engineer','https://www.amazon.jobs/en/jobs/10587257/principal-engineer-amazon-software-builder-experience-asbx'],
 ['NVIDIA：CUDA 效能','https://docs.nvidia.com/cuda/cuda-c-best-practices-guide/']
];
function stage(id,title,week,goal,course,project,step,criteria,change,english,lab){return {id,title,week,goal,course,project,step,criteria,change,english,lab:lab||''};}
const tracks=[
 {id:'swe',title:'軟體與後端工程',outcome:'維護同一個任務服務，交付可重跑的修復、負載實驗與採用紀錄。',stages:[
  stage('swe-contract','建立可重現的契約','第 1 週','先接手一個有 bug 的服務，保留失敗輸入，再用最小修復恢復契約。','dsa','codebase-engineering','map',['列出一個會穩定失敗的輸入與修復前輸出','另一人能以同一指令重現修復前後差異'],'評審刪掉一個輸入前提，再選一個邊界值。','Explain the violated invariant and the smallest change that restores it.'),
  stage('swe-queue','有界佇列與資料生命週期','第 2 週','實作 C++ ring buffer；服務過載時能明確拒絕，取消後釋放容量。','dsa','runtime-engineering','pipeline',['通過空、滿、繞回與長序列 oracle','記錄容量、記憶體上界與每操作成本'],'容量改成 1，再把 producer 速率增加四倍。','What happens when the queue is full, and why is the memory bound preserved?','cpp-ring'),
  stage('swe-lease','租約與過期持有者','第 3 週','用 Rust 表達 lease 狀態、到期邊界與 fencing，讓過期 worker 無法確認工作。','sd','capstone-reliable-worker','transactions',['拒絕過期 token；重複 ack 不改變狀態','以注入的時間測試到期瞬間，說明 token 的有效範圍'],'舊 worker 暫停，lease 到期由新 worker 接手，舊 worker 再回來提交。','Walk through the interleaving that would cause a stale acknowledgement.','rust-lease'),
  stage('swe-worker','取消、重試與並行','第 4 週','用 Go 實作有限 worker；保持輸入次序、傳遞錯誤並等待取消完成。','sd','capstone-reliable-worker','faults',['Go race detector 與取消測試有完整輸出','以 barrier 證明可並行且未超過 worker 上限'],'worker 回傳錯誤時，其他 worker 正在等待下游。','How do all goroutines terminate when one worker fails?','go-workers'),
  stage('swe-incident','用故障調整 SLO','第 5 週','沿用前一版程式，注入延遲與中止，找出使用者受到的影響。','sd','production-service','slo-diagnose',['提交固定負載、原始時間線與 P50/P95/P99','列出恢復時間、遺失或重複資料數與停止發布條件'],'下游延遲增加十倍，產品要求重要租戶維持服務。','Which mitigation protects users first, and what evidence would make you roll it back?'),
  stage('swe-migration','相容遷移與回退','第 6–7 週','替同一服務升級事件格式；舊 consumer、重播與資料回退要一起演練。','sd','capstone-principal-strategy','migration',['保留兩版 consumer 的相容測試與故障重播','寫明切換 owner、watermark、回退所需資料操作'],'新格式已寫入，舊版服務不認得新增狀態。','Why is rolling back the binary insufficient after the new schema has been written?'),
  stage('swe-adoption','讓別人接手與公開貢獻','第 8 週','讓同儕獨立啟動服務，再把一個最小修復送到實際開源專案。','dsa','career','handover',['提供 issue/PR URL、重現步驟與維護者回饋','記錄接手者卡點、實際修訂與英文答辯逐字稿'],'接手者只有 README，作者 30 分鐘內不協助。','Defend the trade-off you changed after review and show the evidence that changed your mind.')
 ]},
 {id:'ml',title:'ML 系統與 Frontier AI',outcome:'把同一個模型的正確性、GPU 效能、排程與故障恢復連起來。',stages:[
  stage('ml-baseline','對齊數值與梯度','第 1–2 週','先凍結模型與輸入，對齊 forward、gradient 和一次 optimizer 更新。','dsa','capstone-autograd-engine','gradients',['保留 shapes、seed、容許誤差與逐張量差異','用共享節點、broadcast 與極端值挑戰實作'],'把 batch 變成 1，加入共享參數與不等長資料。','Which numerical differences are expected, and which indicate a correctness bug?'),
  stage('ml-kernel','CUDA：測量一個瓶頸','第 3 週','實作 CUDA reduction，記錄誤差、kernel time 與有效頻寬，再比較改動前後。','sd','capstone-research-stack','gpu',['通過非二次方長度、負值與混合量級 oracle','列出 GPU、CUDA、warm-up、重複量測與中位數'],'改變長度與分布；評審要求先維持相同誤差門檻。','Is this kernel bandwidth-bound or compute-bound? Show the measurement.','cuda-reduction'),
  stage('ml-scheduling','推論請求生命週期','第 4–5 週','沿用同一模型，加入取消、長短請求與多租戶排程。','sd','capstone-inference-engine','scheduler',['保留同品質下 TTFT/TPOT/P99 與拒絕率','重播 KV cache 共享、取消與記憶體不足'],'長請求比例增加八倍；短請求 P99 需求減半。','What throughput are you willing to trade for tail latency, and for which users?'),
  stage('ml-recovery','分散式恢復','第 6 週','中斷同一個訓練工作，恢復 optimizer、資料位置與隨機狀態。','sd','capstone-parallel-training','recovery',['比較不中斷與恢復後的 loss/更新軌跡','附上 checkpoint 中途故障與部分 rank 重啟紀錄'],'只有一半 rank 完成 checkpoint，其他 rank 被中止。','What exactly makes a checkpoint complete enough to resume?'),
  stage('ml-cost','品質、成本與發布','第 7 週','凍結保留集與 token 預算，比較兩個方案，留下品質退步切片。','sd','capstone-post-training','release-review',['列出同品質門檻的單位成本與尾延遲','展示至少一個反對發布的失敗切片及處理決策'],'代理分數提高，但可執行任務通過率下降。','Which release gate would you refuse to relax, and why?'),
  stage('ml-adoption','上游貢獻與交接','第 8 週','替實際 runtime、kernel 或資料工具提交一個可重現改善，接受外部審查。','sd','capstone-principal-leadership','adoption',['提供最小重現與 issue/PR URL、評審原文','另一人以新形狀重跑，記錄你的適用範圍修訂'],'維護者指出不同 GPU/shape 退步。','What workload should not use your optimization?')
 ]},
 {id:'research',title:'研究工程',outcome:'從可反駁假說到獨立重現，保留沒有改善的結果。',stages:[
  stage('research-question','縮小成可反駁假說','第 1 週','選定既有論文中的一項機制，寫出兩個會導向不同預測的解釋。','sd','capstone-research-reproduction','hypothesis',['引用原文具體節次與你的變因','列出一個會推翻主張的結果'],'算力只剩原定一半，先砍掉資訊價值最低的實驗。','What observation would falsify your proposed mechanism?'),
  stage('research-baseline','重建可執行 baseline','第 2 週','讓原始方法先在自己的環境重現，再凍結資料與程式版本。','sd','capstone-research-stack','primitives',['保留環境、seed、輸入資料與完整執行指令','列出原論文與重現條件的差異'],'評審提供新 seed 與一個未見輸入長度。','Which claim is supported under your actual experimental conditions?'),
  stage('research-protocol','事先固定比較規則','第 3 週','在看結果前定義配對樣本、主要指標與停止規則。','sd','capstone-research-reproduction','protocol',['寫出凍結時間、主要指標與分析單位','保持來源群組分離，記錄排除條件'],'同一來源的近似資料落到訓練與保留集。','Why is this the correct unit of analysis, and how would leakage change your conclusion?'),
  stage('research-ablation','消融與不確定性','第 4–5 週','執行配對實驗，保留各 seed 原始結果、區間與負面結果。','sd','capstone-research-reproduction','paired-study',['可由原始結果重建統計表與圖','比較一個競爭解釋，指出樣本不足的決策影響'],'平均值改善，但最差任務切片穩定退步。','Does the result support your mechanism or merely a correlated change?'),
  stage('research-replication','讓同儕獨立重現','第 6–7 週','同儕選新的條件重跑，你根據結果修訂主張與適用範圍。','sd','capstone-research-reproduction','research-review',['附獨立執行者、指令、原始結果與評論','列出原主張、反例與修訂後主張'],'外部重現結果方向相反，先定位差異來源。','What is your updated belief after this failed replication?'),
  stage('research-contribution','公開方法與研究答辯','第 8 週','公開可重跑的最小研究成果或上游修復，練習英文技術深談。','sd','capstone-principal-leadership','executive',['提供公開 issue/PR/report URL 與回應紀錄','交付五分鐘英文答辯與下一個最有資訊價值的實驗'],'評審只批准一個追加實驗。','Choose the next experiment under a fixed compute budget and justify its information value.')
 ]},
 {id:'principal',title:'Staff → Principal',outcome:'沿用岸線平台的八季案例，追蹤技術判斷如何改變團隊決策與採用。',stages:[
  stage('principal-direction','定義方向與不做清單','Q1','為岸線平台提出可被團隊執行的技術方向與停止條件。','sd','capstone-principal-strategy','strategy',['對齊業務結果、資料不變量與兩年方向','指出下一季誰停止哪件工作，何時會改向'],'董事會轉向企業客戶，資料保留要求改變。','Which investment remains valuable after the strategy changes?'),
  stage('principal-investment','受限資源投資決策','Q2','在現金、逐季容量與相依限制下重算投資組合。','sd','capstone-principal-strategy','investment',['提交可重跑的選擇與機會成本','找出採用率、時程或成本使排序翻轉的臨界點'],'預算降到 120；每季可用工程容量剩 3。','What is the best feasible alternative you are giving up?'),
  stage('principal-pilot','先讓兩個團隊採用','Q3','用同一契約處理客服與結算需求，記錄阻力與採用成本。','sd','capstone-principal-leadership','alignment',['留下兩個團隊的反例與方案修訂','記錄首次接入時間、支援工時與明確 owner'],'客服只剩兩人，平台卻缺他們需要的歷史 API。','How did stakeholder feedback change the actual design?'),
  stage('principal-migration','帶領資料遷移','Q4–Q5','按租戶切換，同時驗證 fencing、回填、CDC 與回退。','sd','capstone-principal-strategy','migration',['重跑 commit 前後中止與 tombstone 反例','保留 cohort 門檻、停止條件與決策紀錄'],'新系統已有獨有寫入，反向同步仍落後。','Who can authorize the cutover, and what data makes it reversible?'),
  stage('principal-incident','事故改變下一季','Q6','把事故證據轉為投資與治理修訂，清楚分配責任與資源。','sd','capstone-principal-strategy','incident',['提交事件時間線、客戶影響與未決假說','下一季計畫有具體被取消、增加或交棒的工作'],'最大客戶要求特例；例外會破壞共同服務 SLO。','Which organizational incentive contributed to the incident?'),
  stage('principal-succession','採用、接班與長期影響','Q7–Q8','讓新的 owner 在你退出後操作、決策並支援下一個團隊。','sd','capstone-principal-leadership','delegation',['記錄接班人獨立完成的決策與演練','用前後採用時間、支援成本與反例修訂證明改變'],'原 owner 離開，第三團隊提出從未出現的需求。','What continues to improve after you stop being the decision bottleneck?')
 ]}
];
const statusLabels={planned:'尚未開始',attempted:'進行中',submitted:'已送出待評審',validated:'程式檢查通過',failed:'程式檢查需修正',reviewed:'評審已通過',revise:'依回饋修訂'};
const requiredFields=['artifact','command','result','decision','english'];
const fields=[...requiredFields,'evidence'];
const fieldLabels={artifact:'作品位置',command:'重跑指令',result:'觀測結果',decision:'決策與修訂',english:'English defense',evidence:'程式與原始輸出'};
let editSequence=0;
function newWriter(){return `session-${Date.now()}-${Math.random().toString(36).slice(2)}`;}
const nativeBridges={
  "cpp-ring": {
    "language": "C++",
    "title": "從 Python list 到 C++ 值、參照與 optional",
    "prerequisite": "能用 Python 寫函式、操作 list，並追蹤函式是否改到呼叫端資料，就可以從這裡開始。",
    "setup": "下載並解壓原生實作，在有 warmup.py 與 run.py 的資料夾開終端機。需要 Python 3.10+ 與 C++17 編譯器。Windows 先開 Visual Studio 的 x64 Native Tools Command Prompt，再切到這個資料夾；Linux/macOS 可使用 g++ 或 clang++。",
    "concepts": [
      [
        "b = a 通常仍指向同一個 list",
        "std::vector<int> b = a",
        "vector 會複製元素；b.push_back() 不會改到 a。"
      ],
      [
        "函式可原地修改傳入的 list",
        "std::vector<int>& values",
        "& 是參照，函式改到呼叫端容器；去掉 & 會收到一份複本。"
      ],
      [
        "可能回傳 None",
        "std::optional<int> / std::nullopt",
        "先測有沒有值，再以 *value 取出；空佇列有明確表示。"
      ],
      [
        "list 的生命週期由物件參照管理",
        "區域 vector 在作用域結束時析構",
        "容器負責自己的配置；不要回傳已離開作用域的區域變數參照。"
      ]
    ],
    "walkthrough": "std::vector<int> jobs{7, 9};\nauto copied = jobs;\ncopied.push_back(11);\nauto taken = take_front(jobs); // 參數是 vector<int>&",
    "prediction": "taken、jobs.size()、copied.size() 各是多少？若 take_front 的參數去掉 &，哪個結果會改變？",
    "answer": "目前依序是 7、1、3。去掉 & 後，take_front 只刪除複本的第一個元素，jobs.size() 會留在 2。",
    "warmupFile": "cpp-ring/warmup.cpp",
    "warmupCommand": "python warmup.py --lab cpp-ring",
    "expected": "taken=7 remaining=1 copied=3 missing=1\nPASS vector-copy\nPASS reference-mutation\nPASS optional-empty",
    "exercise": [
      "先寫下預測，再開 cpp-ring/warmup.cpp，找出 take_front 的參數與 erase 那一行。執行暖身，對照三項輸出。",
      "把 std::vector<int>& values 改成 std::vector<int> values，再跑同一指令。預期 remaining=2，FAIL reference-mutation，退出碼 1。",
      "補回 &，確認三項 PASS。接著指出 erase(begin()) 為何要搬移後續元素，這會成為正式 ring buffer 要改掉的成本。"
    ],
    "ready": "你能在執行前判斷複本與參照的差異、正確處理空 optional，並指出 erase 的線性成本時，開始正式實作。",
    "starter": "cpp-ring/learner.hpp",
    "formalCommand": "python run.py --lab cpp-ring --implementation learner --output reports/cpp.json",
    "formalExpected": "起始版會在 capacity-one、wraparound、randomized、bounded-growth 失敗；先修「滿了仍接受寫入」，再改為固定容量的 head/size 索引。",
    "extension": "Python 有界工作流程",
    "source": [
      "C++ 值與參照",
      "https://learn.microsoft.com/cpp/cpp/references-cpp"
    ]
  },
  "rust-lease": {
    "language": "Rust",
    "title": "從 Python 物件參照到 Rust ownership、借用與 Result",
    "prerequisite": "先能追蹤一個函式的輸入、回傳值與狀態修改。這個暖身只使用 Vec、借用、Option 和 Result。",
    "setup": "在有 warmup.py 與 run.py 的資料夾執行。需要 Python 3.10+、rustc（edition 2021）及對應平台 linker。Windows 的 MSVC target 使用 Visual Studio C++ Build Tools；開 x64 Native Tools Command Prompt 後執行。",
    "concepts": [
      [
        "函式拿到物件參照，呼叫後仍可使用變數",
        "consume(values: Vec<i32>)",
        "Vec 的 ownership 移入函式；呼叫端之後再用原變數會編譯失敗。"
      ],
      [
        "只讀取 list",
        "inspect(values: &[i32])",
        "& 借用資料，不接走 ownership；函式結束後呼叫端繼續使用。"
      ],
      [
        "直接改變可變物件",
        "&mut usize / let mut",
        "mut 宣告可修改；&mut 借用修改權，*value 操作被借用的數值。"
      ],
      [
        "None 或拋出例外",
        "Option<T> / Result<T, E>",
        "Option 表示可能沒有持有者；Result 區分合法結果與輸入錯誤。正式 acquire 回傳 Result<Option<u64>, ...>。"
      ]
    ],
    "walkthrough": "let jobs = vec![7, 9];\nlet borrowed = inspect(&jobs); // 借用\nlet moved = consume(jobs);    // 移交 ownership\n// println!(\"{}\", jobs.len()); // 這行會發生什麼事？",
    "prediction": "inspect 之後還能使用 jobs 嗎？consume 之後呢？deadline(i64::MAX, 1) 應回傳數字還是錯誤？",
    "answer": "inspect 借用，所以之後能繼續用 jobs；consume 接走 Vec，之後再用會得到 E0382。checked_add 遇到溢位回傳 None，暖身把它轉成 Err。",
    "warmupFile": "rust-lease/warmup.rs",
    "warmupCommand": "python warmup.py --lab rust-lease",
    "expected": "borrowed=2 moved=2 completed=1 no_owner=true\nPASS borrow\nPASS move\nPASS mutable-borrow\nPASS option-result",
    "exercise": [
      "先預測，再開 rust-lease/warmup.rs。沿著 inspect、consume、increment、deadline 走讀一次，執行暖身對照輸出。",
      "在 consume(jobs) 後加入 println!(\"{}\", jobs.len());。重跑應在編譯階段得到 E0382，而不是執行到一半才出錯。",
      "若函式只需要讀長度，把 consume 的參數改為 &[i32]、呼叫改為 consume(&jobs)。保留新增的 println!，重跑應能編譯且四項 PASS。"
    ],
    "ready": "你能選擇移交或借用，說明 None 與 Err 的差異，並從測試追出一次狀態變更時，開始 lease 實作。",
    "starter": "rust-lease/learner.rs",
    "formalCommand": "python run.py --lab rust-lease --implementation learner --output reports/rust.json",
    "formalExpected": "先讓 exclusive 拒絕尚未到期的第二個持有者；再依 expiry、fencing、idempotent-ack、invalid-time 的失敗順序補狀態與邊界。",
    "extension": "Python 持久化 worker 交易",
    "source": [
      "Rust ownership 與借用",
      "https://doc.rust-lang.org/book/ch04-02-references-and-borrowing.html"
    ]
  },
  "go-workers": {
    "language": "Go",
    "title": "從 Python list 與工作取消到 Go slice、goroutine、channel",
    "prerequisite": "先能讀懂 Python 函式回傳值、list 別名與一個等待中的工作。暖身先做一次取消，再擴展成有限 worker。",
    "setup": "在有 warmup.py 與 run.py 的資料夾執行。暖身需要 Python 3.10+ 與 Go 1.20+。正式 lab 使用 go test -race；Windows 另需啟用 cgo 及相容的 MinGW-w64 GCC（含 mingw-w64 runtime v8+）。Visual Studio 的 cl 不能充當 Go 的 GCC。",
    "concepts": [
      [
        "alias = jobs 共用 list",
        "alias := jobs（[]int slice）",
        "slice 保存底層陣列的位置、長度與容量；這裡修改 alias[0] 會改到 jobs[0]。"
      ],
      [
        "copied = jobs.copy()",
        "append([]int(nil), jobs...)",
        "建立另一份元素；暖身用修改一邊來檢查是否真正分離。"
      ],
      [
        "啟動背景工作並等待結果",
        "go func() / chan / <-done",
        "go 啟動 goroutine；channel 傳遞事件，接收端可等待它被關閉。"
      ],
      [
        "取消訊號與 finally 清理",
        "ctx.Done() / cancel() / defer",
        "cancel 關閉取消訊號；工作自己觀察訊號並結束，defer 在函式退出時執行。"
      ]
    ],
    "walkthrough": "jobs := []int{7, 9}\nalias := jobs\ncopied := append([]int(nil), jobs...)\nalias[0] = 8\n// 背景 goroutine 等待 <-ctx.Done()\ncancel()\n<-done // 等待它真正結束",
    "prediction": "jobs[0] 和 copied[0] 各是多少？若少了 cancel()，等待 ctx.Done() 的 goroutine 何時結束？",
    "answer": "jobs[0] 是 8，copied[0] 是 7。沒有取消或其他結束條件時，goroutine 會繼續等；暖身一秒後會報 FAIL cancellation。",
    "warmupFile": "go-workers/warmup.go",
    "warmupCommand": "python warmup.py --lab go-workers",
    "expected": "original=8 copy=7 finished=true\nPASS slice-alias\nPASS slice-copy\nPASS cancellation",
    "exercise": [
      "先預測，再開 go-workers/warmup.go，沿著 slice 別名、啟動 goroutine、cancel、關閉 done 的順序走讀，執行暖身。",
      "移除帶有 First exercise 註解的 cancel() 那一行，保留 defer cancel()。重跑預期 finished=false、FAIL cancellation，退出碼 1。",
      "補回 cancel()，確認三項 PASS。解釋為什麼 Run 必須等待 worker 結束後才回傳，而不是送出取消訊號就立刻返回。"
    ],
    "ready": "你能分辨 slice 別名與複本，畫出取消訊號到 goroutine 結束的順序，並辨認函式回傳的 error 時，開始 worker pool。",
    "starter": "go-workers/learner.go",
    "formalCommand": "python run.py --lab go-workers --implementation learner --output reports/go.json",
    "formalExpected": "先讓有限 worker 真正並行且不超過 limit，再修錯誤與取消傳遞。正式驗收會跑 -race；工具鏈未就緒時先完成 C 編譯器設定，報告不會標示通過。",
    "extension": "Python 故障與重試 worker",
    "source": [
      "Go race detector 先備",
      "https://go.dev/doc/articles/race_detector"
    ]
  },
  "cuda-reduction": {
    "language": "CUDA",
    "title": "從 Python 陣列迴圈到 CUDA thread 索引與記憶體搬移",
    "prerequisite": "先完成 C++ 的值與參照暖身，並能手算一維陣列索引。這裡先讓每個元素加一，再進入 reduction。",
    "setup": "在有 warmup.py 與 run.py 的資料夾執行。需要 Python 3.10+、NVIDIA GPU、驅動、CUDA nvcc 與相容 C++ host compiler。Windows 從 Visual Studio 的 x64 Native Tools Command Prompt 開始，確認 nvcc 在 PATH。",
    "concepts": [
      [
        "for i in range(n)",
        "blockIdx.x * blockDim.x + threadIdx.x",
        "每個 GPU thread 算自己的索引；啟動多少 thread 決定覆蓋範圍。"
      ],
      [
        "一般函式呼叫",
        "kernel<<<blocks, threads>>>(...)",
        "指定 grid 與 block，再由 GPU 執行 __global__ 函式。"
      ],
      [
        "在 CPU 直接讀寫陣列",
        "cudaMalloc / cudaMemcpy / cudaFree",
        "暖身分開配置 host 與 device 資料；明確搬入、搬回，再釋放 device 配置。"
      ],
      [
        "迴圈自然停在 n",
        "if (i < n) + 同步",
        "多餘 thread 先檢查界限；cudaDeviceSynchronize 後才檢查這次 kernel 的完成結果。"
      ]
    ],
    "walkthrough": "__global__ void increment(float* values, int n) {\n  int i = blockIdx.x * blockDim.x + threadIdx.x;\n  if (i < n) values[i] += 1.0f;\n}\nincrement<<<1, 32>>>(device, n);",
    "prediction": "n=5 時會更新幾個值？把輸入改成 n=37、仍啟動一個 32-thread block，最後五個元素會怎樣？",
    "answer": "n=5 時全部更新，其餘 thread 被 i<n 擋下。n=37 時只更新前 32 個；最後五個沒有對應 thread，檢查會顯示 updated=32/37。",
    "warmupFile": "cuda-reduction/warmup.cu",
    "warmupCommand": "python warmup.py --lab cuda-reduction",
    "expected": "updated=5/5 first=1 last=5\nPASS launch-coverage",
    "exercise": [
      "先預測，再開 cuda-reduction/warmup.cu，依序找到 host 初始化、H2D 複製、kernel、同步、D2H 複製。執行預設暖身。",
      "執行 python warmup.py --lab cuda-reduction --size 37。預期 updated=32/37、FAIL launch-coverage，退出碼 1。",
      "把 increment<<<1, 32>>> 改成 increment<<<(n + 31) / 32, 32>>>。重跑預設與 --size 37，兩者都應 PASS，後者為 updated=37/37 first=1 last=37。"
    ],
    "ready": "你能推算 thread 覆蓋、說出 i<n 的用途，並追蹤 host/device 資料何時一致時，開始正式 reduction；正式 harness 的一個 block 必須以迴圈處理多個元素。",
    "starter": "cuda-reduction/learner.cuh",
    "formalCommand": "python run.py --lab cuda-reduction --implementation learner --output reports/cuda.json",
    "formalExpected": "起始版只讀第一個元素。先通過 odd-length、negative、mixed-scale 與 repeatability，再用相同輸入測量效能。",
    "extension": "Python 訓練系統與 GPU 路徑",
    "source": [
      "CUDA Programming Guide",
      "https://docs.nvidia.com/cuda/cuda-programming-guide/"
    ]
  }
};
const labChecks={'cpp-ring':['empty','capacity-one','wraparound','randomized','bounded-growth'],'rust-lease':['exclusive','expiry','fencing','idempotent-ack','invalid-time'],'go-workers':['bounded-concurrency','exactly-once-input','cancellation','worker-error','race-detector'],'cuda-reduction':['empty','odd-length','negative','mixed-scale','repeatability']};
const clone=x=>JSON.parse(JSON.stringify(x));
const safe=x=>String(x==null?'':x);
const escape=x=>safe(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function findStage(id){for(const t of tracks){const s=t.stages.find(x=>x.id===id);if(s)return s;}return null;}
function initial(){return {version:VERSION,track:'swe',selected:'swe-contract',updatedAt:0,rows:{}};}
function emptyRow(){return {revision:1,updatedAt:0,submittedAt:0,work:{artifact:'',command:'',result:'',decision:'',english:'',evidence:''},report:null,review:null,practice:null,practiceDraft:null,history:[],fieldMeta:Object.fromEntries(fields.map(f=>[f,{at:0,clock:{}}])),conflicts:{}};}
// A clock records editing sessions only; it contains no device or file identity.
function cleanClock(raw){return Object.fromEntries(Object.entries(raw||{}).filter(([key,n])=>key&&Number.isFinite(n)&&n>0).map(([key,n])=>[key,Math.floor(n)]).sort(([a],[b])=>a.localeCompare(b)));}
function joinClocks(...clocks){const out=Object.create(null);for(const c of clocks)for(const [key,n]of Object.entries(c||{}))out[key]=Math.max(out[key]||0,n);return cleanClock(out);}
function dominates(a,b){const keys=new Set([...Object.keys(a),...Object.keys(b)]);return [...keys].every(k=>(a[k]||0)>=(b[k]||0))&&[...keys].some(k=>(a[k]||0)>(b[k]||0));}
function sameWork(a,b){return fields.every(f=>safe(a&&a[f])===safe(b&&b[f]));}
function normalize(raw){
 const state=initial();if(!raw||typeof raw!=='object')return state;
 state.track=tracks.some(t=>t.id===raw.track)?raw.track:'swe';state.selected=findStage(raw.selected)?raw.selected:tracks.find(t=>t.id===state.track).stages[0].id;state.updatedAt=Number(raw.updatedAt)||0;
 for(const [id,r] of Object.entries(raw.rows||{})){
  if(!findStage(id)||!r||typeof r!=='object')continue;const row=emptyRow();row.revision=Math.max(1,Math.floor(Number(r.revision)||1));row.updatedAt=Math.max(0,Number(r.updatedAt)||0);row.submittedAt=Math.max(0,Number(r.submittedAt)||0);
  for(const f of fields){
   row.work[f]=safe(r.work&&r.work[f]).slice(0,50000);
   const meta=r.fieldMeta&&r.fieldMeta[f];row.fieldMeta[f]=meta?{at:Number(meta.at)||0,clock:cleanClock(meta.clock)}:{at:row.updatedAt,clock:row.updatedAt?{[`legacy-${row.updatedAt}`]:1}:{}};
   const choices=r.conflicts&&r.conflicts[f];if(Array.isArray(choices)&&choices.length)row.conflicts[f]=choices.filter(v=>v&&typeof v.value==='string').map(v=>({value:v.value.slice(0,50000),at:Number(v.at)||0,clock:cleanClock(v.clock)}));
  }
  row.practiceDraft=r.practiceDraft&&r.practiceDraft.revision===row.revision?clone(r.practiceDraft):null;
  row.practice=r.practice&&r.practice.revision===row.revision&&Array.isArray(r.practice.attempts)?clone(r.practice):null;
  row.history=Array.isArray(r.history)?r.history.filter(v=>v&&typeof v==='object'):[];
  if(r.report&&r.report.revision===row.revision){try{row.report={...validateReport(r.report.data,findStage(id)),revision:row.revision,at:Number(r.report.at)||0};}catch(_){}}
  if(r.review&&r.review.revision===row.revision){try{row.review=validateReview(r.review,id,row);}catch(_){}}
  state.rows[id]=row;
 }return state;
}
function fieldVersions(row,field){return [{value:row.work[field],...row.fieldMeta[field]},...(row.conflicts[field]||[])];}
function mergeField(x,y,field){
 const byValue=new Map();
 for(const v of [...fieldVersions(x,field),...fieldVersions(y,field)]){const old=byValue.get(v.value);byValue.set(v.value,old?{value:v.value,at:Math.max(old.at,v.at),clock:joinClocks(old.clock,v.clock)}:clone(v));}
 const all=[...byValue.values()],live=all.filter(v=>!all.some(other=>other!==v&&dominates(other.clock,v.clock)));
 live.sort((a,b)=>b.at-a.at||(a.value<b.value?-1:a.value>b.value?1:0));
 return {current:live[0],alternatives:live.slice(1)};
}
function historyUnion(...lists){const unique=new Map();for(const item of lists.flat())if(item&&typeof item==='object')unique.set(JSON.stringify(item),clone(item));return [...unique.values()].sort((a,b)=>(a.submittedAt||0)-(b.submittedAt||0)||(a.revision||0)-(b.revision||0));}
function archived(row){return {revision:row.revision,work:clone(row.work),submittedAt:row.submittedAt,report:row.report,review:row.review,practice:row.practice,practiceDraft:row.practiceDraft};}
function mergeRow(x,y){
 const work={},fieldMeta={},conflicts={};for(const f of fields){const v=mergeField(x,y,f);work[f]=v.current.value;fieldMeta[f]={at:v.current.at,clock:v.current.clock};if(v.alternatives.length)conflicts[f]=v.alternatives;}
 const revision=Math.max(x.revision,y.revision),hasConflicts=Object.keys(conflicts).length>0;
 const candidates=[x,y].filter(r=>r.revision===revision&&sameWork(r.work,work)&&!hasConflicts).sort((a,b)=>b.updatedAt-a.updatedAt);
 const row=clone(candidates[0]||emptyRow());row.work=work;row.fieldMeta=fieldMeta;row.conflicts=conflicts;row.updatedAt=Math.max(x.updatedAt,y.updatedAt);
 const changedSubmissions=[x,y].filter(r=>(r.submittedAt||r.report||r.review)&&(!sameWork(r.work,work)||hasConflicts||r.revision!==row.revision));
 row.history=historyUnion(x.history,y.history,changedSubmissions.map(archived));
 if(candidates.length){const attempts=historyUnion(...candidates.map(c=>c.practice?.attempts||[])).sort((a,b)=>a.at-b.at);row.practice=attempts.length?{revision,attempts}:null;}
 if(!candidates.length){row.revision=revision+(changedSubmissions.some(r=>r.revision===revision)?1:0);row.submittedAt=0;row.report=null;row.review=null;row.practice=null;row.practiceDraft=null;}
 return row;
}
function merge(a,b){a=normalize(a);b=normalize(b);const n=clone(a.updatedAt>=b.updatedAt?a:b);for(const id of new Set([...Object.keys(a.rows),...Object.keys(b.rows)])){const x=a.rows[id],y=b.rows[id];n.rows[id]=!x?clone(y):!y?clone(x):mergeRow(x,y);}return normalize(n);}
function status(row){if(!row||!fields.some(k=>row.work&&row.work[k].trim()))return 'planned';if(conflictCount(row))return 'attempted';if(row.report&&row.report.revision===row.revision&&!row.report.data.passed)return 'failed';if(row.review&&row.review.revision===row.revision)return row.review.verdict==='ready'?'reviewed':'revise';if(row.report&&row.report.revision===row.revision&&row.report.data.passed&&row.submittedAt)return 'validated';return row.submittedAt?'submitted':'attempted';}
function updateWork(state,id,patch,now,writer){
 if(!findStage(id))throw Error('未知的實作階段');const n=normalize(state),old=n.rows[id]||emptyRow(),r=clone(old),at=Number(now)||Date.now(),actor=writer||`edit-${at}-${++editSequence}`;
 const changed=fields.filter(f=>Object.prototype.hasOwnProperty.call(patch,f)&&safe(patch[f])!==r.work[f]);if(!changed.length)return n;
 if(old.submittedAt||old.report||old.review){r.history=[...r.history,archived(r)];r.revision++;r.submittedAt=0;r.report=null;r.review=null;r.practice=null;r.practiceDraft=null;}
 for(const f of changed){const clock=joinClocks(r.fieldMeta[f]&&r.fieldMeta[f].clock);clock[actor]=(clock[actor]||0)+1;r.fieldMeta[f]={at,clock:cleanClock(clock)};r.work[f]=safe(patch[f]).slice(0,50000);}
 r.updatedAt=at;n.rows[id]=r;n.updatedAt=at;return n;
}
function resolveField(state,id,field,index,now,writer){
 const n=normalize(state),r=n.rows[id];if(!r||!fields.includes(field)||!(r.conflicts[field]||[]).length)throw Error('沒有需要選擇的欄位版本。');
 const choices=fieldVersions(r,field),chosen=choices[index];if(!chosen)throw Error('請選擇一個保留版本。');
 const at=Number(now)||Date.now(),actor=writer||`resolve-${at}-${++editSequence}`,clock=joinClocks(...choices.map(v=>v.clock));clock[actor]=(clock[actor]||0)+1;
 r.work[field]=chosen.value;r.fieldMeta[field]={at,clock:cleanClock(clock)};delete r.conflicts[field];r.updatedAt=at;n.updatedAt=at;return n;
}
function conflictCount(row){return row?Object.values(row.conflicts||{}).filter(a=>a.length).length:0;}
function conflictHTML(row){
 if(!conflictCount(row))return '';
 return `<aside class="professional-conflicts" data-prof-conflicts><strong>有 ${conflictCount(row)} 個欄位保留了不同版本</strong><p>不同欄位已合併；同一欄的內容請選擇後再送出。</p>${fields.filter(f=>(row.conflicts[f]||[]).length).map(f=>`<details><summary>${fieldLabels[f]}</summary>${fieldVersions(row,f).map((v,i)=>`<div class="professional-conflict-choice"><span>${i===0?'目前內容':`另一個版本 ${i}`}</span><pre>${escape(v.value||'（空白）')}</pre><button type="button" data-prof-resolve="${f}" data-prof-choice="${i}">${i===0?'保留目前內容':'改用這段內容'}</button></div>`).join('')}</details>`).join('')}</aside>`;
}
function missingWork(row){const w=row&&row.work||{};return requiredFields.filter(f=>!safe(w[f]).trim());}
function submit(state,id,now){const n=normalize(state),r=n.rows[id];if(!r||missingWork(r).length)throw Error('請補齊作品位置、重跑指令、觀測結果、決策與英文答辯，再送出評審。');if(conflictCount(r))throw Error('請先選擇保留同一欄位的哪個版本，再送出作品。');if(!r.submittedAt)r.submittedAt=Number(now)||Date.now();r.updatedAt=Number(now)||Date.now();n.updatedAt=r.updatedAt;return n;}
function validateReport(data,s){if(!data||data.format!=='professional-lab-result'||data.version!==1)throw Error('請匯入 professional-lab-result v1 執行報告。');if(!s.lab||data.lab!==s.lab)throw Error('這份執行報告不屬於目前階段。');if(data.implementation!=='learner')throw Error('參考解答只供對照。請以 learner 實作執行後匯入。');const expected=labChecks[data.lab];if(!Array.isArray(data.checks)||!expected.every(name=>data.checks.some(c=>c&&c.name===name&&typeof c.passed==='boolean')))throw Error('執行報告缺少必要檢查。');const passed=expected.every(name=>data.checks.find(c=>c.name===name).passed);if(data.passed!==passed)throw Error('報告總結果與逐項檢查不一致。');if(!safe(data.command).trim()||!safe(data.environment).trim())throw Error('報告需附執行指令與環境。');return {data:clone(data)};}
function importReport(state,id,data,now){const n=normalize(state),r=n.rows[id]||emptyRow();const report=validateReport(data,findStage(id)||{});if(!r.submittedAt)throw Error('請先送出本版作品，再附上對應執行報告。');r.report={...report,revision:r.revision,at:Number(now)||Date.now()};r.updatedAt=Number(now)||Date.now();n.rows[id]=r;n.updatedAt=r.updatedAt;return n;}
function requestReview(state,id){const n=normalize(state),r=n.rows[id];if(!r||!r.submittedAt)throw Error('請先送出目前版本作品。');const s=findStage(id);return {format:'professional-review-request',version:VERSION,stage:id,revision:r.revision,submittedAt:r.submittedAt,title:s.title,work:clone(r.work),criteria:s.criteria,criterionIds:s.criteria.map((_,i)=>'c'+(i+1)),challenge:s.change,english:s.english};}
function validateReview(data,id,row){if(!row.submittedAt||!data||data.format!=='professional-review'||data.version!==VERSION||data.stage!==id||data.revision!==row.revision||data.submittedAt!==row.submittedAt)throw Error('回饋需要對應目前已送出的作品版本。');if(!sameWork(data.work,row.work))throw Error('作品內容已變更，請為新版本重新取得評審回饋。');if(!safe(data.reviewer).trim()||!safe(data.comment).trim()||!safe(data.challenge).trim()||!safe(data.observed).trim())throw Error('回饋需包含評審、觀察、臨時變更條件與評論。');if(!['ready','revise'].includes(data.verdict))throw Error('評審結論無效。');const s=findStage(id);if(!Array.isArray(data.rubric)||data.rubric.length!==s.criteria.length||data.rubric.some((r,i)=>!r||r.criterion!==s.criteria[i]||![0,1,2,3].includes(r.level)||!safe(r.evidence).trim()))throw Error('請讓評審逐項填寫程度與作品中的證據位置。');if(data.verdict==='ready'&&(data.rubric.some(r=>r.level<2)||row.report&&!row.report.data.passed))throw Error('仍有需提示或執行失敗的項目，請使用修訂結論。');return clone(data);}
function importReview(state,data,now){const n=normalize(state),id=data&&data.stage,r=n.rows[id];if(!r||!r.submittedAt)throw Error('目前沒有相符的已送出作品。');r.review=validateReview(data,id,r);r.updatedAt=Number(now)||Date.now();n.updatedAt=r.updatedAt;return n;}
function validAssessment(a,s){return !!a&&a.status==='reviewed'&&['ready','revise'].includes(a.verdict)&&safe(a.summary).trim()&&safe(a.challenge).trim()&&Array.isArray(a.criteria)&&a.criteria.length===s.criteria.length&&a.criteria.every((r,i)=>r&&r.id==='c'+(i+1)&&Number.isInteger(r.score)&&r.score>=0&&r.score<=3&&safe(r.evidence).trim()&&safe(r.feedback).trim())&&(a.verdict!=='ready'||a.criteria.every(r=>r.score>=2));}
function feedbackFor(state,id,dialogue){const row=state.rows[id],stage=findStage(id);if(!row||!row.submittedAt)return null;let result=null;for(const session of dialogue&&dialogue.sessions||[]){const p=session.review;if(!p||p.stage!==id||p.revision!==row.revision||p.submittedAt!==row.submittedAt||!sameWork(p.work,row.work))continue;const reply=(session.turns||[]).filter(t=>t.role==='assistant'&&t.source==='ai'&&validAssessment(t.assessment,stage)).at(-1);if(reply&&(!result||(reply.at||0)>(result.reply.at||0)))result={session,reply,assessment:reply.assessment};}return result;}
function latestPractice(row){return row&&row.practice&&row.practice.revision===row.revision?[...row.practice.attempts].sort((a,b)=>b.at-a.at)[0]||null:null;}
function recordPractice(state,id,answer,now){const n=normalize(state),r=n.rows[id],s=findStage(id);if(!r?.submittedAt)throw Error('請先送出本版作品。');if(r.report&&!r.report.data.passed)throw Error('先修正執行報告中的失敗案例，再重跑。');if(s.lab&&!(r.report&&r.report.data.passed))throw Error('這個階段請先附上 learner 的通過報告，再記錄複驗。');if(!Array.isArray(answer.criteria)||answer.criteria.length!==s.criteria.length||answer.criteria.some((x,i)=>x.id!=='c'+(i+1)||!safe(x.evidence).trim()))throw Error('請逐項寫下規準對應的具體證據。');for(const field of ['challenge','result','english'])if(!safe(answer[field]).trim())throw Error('請完成改題決策、重跑結果與英文答辯。');const at=Number(now)||Date.now(),entry={at,revision:r.revision,criteria:clone(answer.criteria),challenge:safe(answer.challenge),result:safe(answer.result),english:safe(answer.english),assisted:answer.assisted===true};r.practiceDraft=null;r.practice={revision:r.revision,attempts:[...(r.practice?.attempts||[]),entry]};r.updatedAt=at;n.updatedAt=at;return n;}
function resolved(row,feedback){if(!row?.submittedAt||conflictCount(row)||row.report&&!row.report.data.passed||row.review?.verdict==='revise')return false;if(row.review?.verdict==='ready')return true;if(feedback?.assessment.verdict==='revise')return false;if(feedback?.assessment.verdict==='ready'&&feedback.assessment.defense?.status==='passed'&&safe(feedback.assessment.defense.evidence).trim())return true;const p=latestPractice(row);return !!p&&!p.assisted;}
function progress(state,dialogue){const n=normalize(state),t=tracks.find(t=>t.id===n.track),counts={planned:0,attempted:0,submitted:0,validated:0,failed:0,reviewed:0,revise:0};for(const s of t.stages)counts[status(n.rows[s.id])]++;const delivered=t.stages.filter(s=>n.rows[s.id]?.submittedAt).length,aiFeedback=t.stages.filter(s=>feedbackFor(n,s.id,dialogue)).length,independent=t.stages.filter(s=>{const p=latestPractice(n.rows[s.id]);return p&&!p.assisted;}).length,completed=t.stages.filter(s=>resolved(n.rows[s.id],feedbackFor(n,s.id,dialogue))).length,labTotal=t.stages.filter(s=>s.lab).length,executed=t.stages.filter(s=>s.lab&&n.rows[s.id]?.report&&n.rows[s.id].report.revision===n.rows[s.id].revision&&n.rows[s.id].report.data.passed).length;return {...counts,delivered,aiFeedback,independent,completed,executed,labTotal,total:t.stages.length,track:t.id,title:t.title,label:`送出 ${delivered}/${t.stages.length} · AI 規準 ${aiFeedback} · 自主複驗 ${independent}${labTotal?` · 執行檢查 ${executed}/${labTotal}`:''}`};}
function nextAction(state,course,now,dialogue){const n=normalize(state),t=tracks.find(t=>t.id===n.track),at=Number(now)||Date.now(),fb=id=>feedbackFor(n,id,dialogue);let s=t.stages.find(s=>['revise','failed'].includes(status(n.rows[s.id]))||fb(s.id)?.assessment.verdict==='revise');let reason='依回饋或執行報告的反例修訂作品';if(!s){s=t.stages.find(s=>status(n.rows[s.id])==='attempted');reason='接續尚未送出的作品';}if(!s){s=t.stages.find(s=>n.rows[s.id]?.submittedAt&&!resolved(n.rows[s.id],fb(s.id)));reason=s&&fb(s.id)?'回答 AI 改題追問，補上新的測量與英文答辯':'完成免費自主複驗；也可請 AI 逐項評審';}if(!s){s=t.stages.find(s=>{const r=n.rows[s.id];return r?.submittedAt&&at-Math.max(r.submittedAt,latestPractice(r)?.at||0,fb(s.id)?.reply.at||0)>=7*DAY;});reason='隔週複驗：換一個條件，重跑並記錄新結果';}if(!s){s=t.stages.find(s=>status(n.rows[s.id])==='planned');reason='完成下一個可交付成果';}if(!s){s=[...t.stages].sort((a,b)=>(latestPractice(n.rows[a.id])?.at||n.rows[a.id]?.submittedAt||0)-(latestPractice(n.rows[b.id])?.at||n.rows[b.id]?.submittedAt||0))[0];reason='選一個新需求，更新作品與測量證據';}return {id:s.id,label:s.title,reason,href:'#professional-practice',course:course||s.course};}
function rehearsalHTML(s,r){const saved=latestPractice(r),last=r.practiceDraft||saved;return `<details class="professional-rehearsal"${r.submittedAt&&!last?' open':''}><summary>免費自主複驗${saved?' · '+(saved.assisted?'提示後練習':'已記錄'):''}</summary><p>${escape(s.change)}</p><form data-prof-rehearsal>${s.criteria.map((c,i)=>`<label>${escape(c)}<textarea name="c${i+1}" required placeholder="指出檔案、反例或原始數據">${escape(last?.criteria?.[i]?.evidence||'')}</textarea></label>`).join('')}<label>改題後的決策<textarea name="challenge" required placeholder="條件改變後，你修改了什麼？理由與代價是什麼？">${escape(last?.challenge||'')}</textarea></label><label>新的重跑結果<textarea name="result" required placeholder="寫下輸入、預期、實際輸出與重跑指令">${escape(last?.result||'')}</textarea></label><label>English defense<textarea name="english" lang="en" required placeholder="Defend your revision with evidence and a rejected alternative.">${escape(last?.english||'')}</textarea></label><label class="professional-check"><input type="checkbox" name="assisted"${last?.assisted?' checked':''}>這次使用了提示或參考解答</label><button type="submit"${r.submittedAt?'':' disabled'}>保存複驗，繼續下一階段</button><p class="training-small">自主複驗保留你的實際證據；AI 規準與程式檢查分別記錄。隔週會再要求新條件。</p></form></details>`;}
function aiFeedbackHTML(f){if(!f)return '';const a=f.assessment;return `<aside class="professional-feedback"><strong>AI 規準 · ${a.verdict==='ready'?'作品規準已達標':'依回饋修訂'}</strong><p>${escape(a.summary)}</p><ul>${a.criteria.map(c=>`<li><strong>${c.id} · ${c.score}/3</strong> ${escape(c.feedback)}<details><summary>依據</summary>${escape(c.evidence)}</details></li>`).join('')}</ul><p>${a.defense?.status==='passed'?'改題答辯已回饋':'下一步：'+escape(a.challenge)}</p></aside>`;}
function href(s,course){return `${s.course===course?'index.html':`../${s.course==='dsa'?'data-structures-algorithms-notes':'system-design-notes'}/index.html`}?project=${encodeURIComponent(s.project)}&projectTab=learn&projectStep=${encodeURIComponent(s.step)}#engineering-path`;}
function nativeStageLinks(s,course){
 const b=nativeBridges[s.lab];
 if(!b)return `<div class="professional-links"><a href="${escape(href(s,course))}">開啟對應專題 →</a></div>`;
 return `<div class="professional-links"><button type="button" data-prof-bridge-open>從 ${escape(b.language)} 橋接開始 →</button><a href="${escape(downloadHref())}" download>下載原生實作</a><a href="${escape(href(s,course))}" data-prof-extension>延伸閱讀：${escape(b.extension)}</a></div>`;
}
function nativeBridgeHTML(s,opened){
 const b=nativeBridges[s.lab];if(!b)return '';
 return `<details class="professional-bridge" data-prof-bridge${opened?' open':''}><summary>${escape(b.title)}</summary><p>${escape(b.prerequisite)}</p><p>${escape(b.setup)}</p><h4>先對照這幾個寫法</h4><table><thead><tr><th>Python 起點</th><th>${escape(b.language)} 寫法與行為</th></tr></thead><tbody>${b.concepts.map(row=>`<tr><td>${escape(row[0])}</td><td><code>${escape(row[1])}</code><p>${escape(row[2])}</p></td></tr>`).join('')}</tbody></table><h4>走讀，再預測</h4><pre><code>${escape(b.walkthrough)}</code></pre><p>${escape(b.prediction)}</p><details class="professional-bridge-answer"><summary>查看預測對照</summary><p>${escape(b.answer)}</p></details><p>開啟 <code data-prof-warmup-file>${escape(b.warmupFile)}</code>，在解壓目錄執行：</p><pre><code data-prof-warmup-command>${escape(b.warmupCommand)}</code></pre><details class="professional-bridge-answer"><summary>查看預期輸出</summary><pre>${escape(b.expected)}</pre></details><h4>做一個改動，再檢查</h4><ol>${b.exercise.map(step=>`<li>${escape(step)}</li>`).join('')}</ol><h4>何時開始正式 lab</h4><p>${escape(b.ready)}</p><p>編輯 <code data-prof-native-starter>${escape(b.starter)}</code>：</p><pre><code data-prof-native-command>${escape(b.formalCommand)}</code></pre><p>${escape(b.formalExpected)}</p><p class="professional-bridge-note">暖身輸出保留在終端機；正式能力紀錄使用 learner 報告與評審結果。<a href="${escape(b.source[1])}" target="_blank" rel="noopener noreferrer">${escape(b.source[0])}</a></p></details>`;
}

function reviewTools(){return typeof module==='object'&&module.exports?require('./study-dialogue.js'):globalThis.CourseStudyDialogue;}
function reviewVersions(state){const n=normalize(state),out=[];for(const [id,r] of Object.entries(n.rows))for(const v of [...r.history,r])if(v.submittedAt)out.push({stage:id,revision:v.revision,submittedAt:v.submittedAt,work:v.work});return out;}
function matchingReviews(state,dialogue,course){return reviewTools().reviewSessions(dialogue,reviewVersions(state),course||dialogue?.course||'dsa');}
function exportProgress(state,dialogue,course){const n=normalize(state);return {format:'professional-progress',version:VERSION,state:n,dialogue:matchingReviews(n,dialogue,course)};}
function exportMarkdown(state,dialogue){const n=normalize(state),tools=reviewTools(),saved=matchingReviews(n,dialogue),selected=tracks.find(t=>t.id===n.track);let out='# 專業實戰：作品演進\n\n';
 const included=[selected,...tracks.filter(t=>t.id!==n.track&&t.stages.some(s=>n.rows[s.id]))];
 for(const track of included){out+=`# ${track.title}\n\n${track.outcome}\n\n`;
  for(const s of track.stages){const r=n.rows[s.id]||emptyRow();out+=`## ${s.week} · ${s.title}\n\n狀態：${statusLabels[status(r)]}；版本 ${r.revision}\n\n`;
   for(const [index,v] of [r,...r.history].entries()){if(index)out+=`### 保留版本 ${v.revision}\n\n`;
    for(const key of fields)out+=`### ${fieldLabels[key]}\n\n${v.work?.[key]||'尚未記錄'}\n\n`;
    if(v.report)out+=`程式檢查：${v.report.data.passed?'通過':'未通過'}（${v.report.data.environment}）\n\n~~~~json\n${JSON.stringify(v.report.data,null,2)}\n~~~~\n\n`;
    for(const f of fields)for(const choice of v.conflicts?.[f]||[])out+=`### 尚待選擇的${fieldLabels[f]}版本\n\n${choice.value}\n\n`;
    for(const a of v.practice?.attempts||[])out+=`自主複驗：${new Date(a.at).toISOString()}（${a.assisted?'提示後':'獨立'}）\n\n${a.criteria.map(c=>c.id+': '+c.evidence).join('\n')}\n\n改題：${a.challenge}\n\n重跑：${a.result}\n\nEnglish: ${a.english}\n\n`;
    if(v.practiceDraft)out+=`自主複驗草稿\n\n~~~~json\n${JSON.stringify(v.practiceDraft,null,2)}\n~~~~\n\n`;
    if(v.review)out+=`評審：${v.review.reviewer}\n\n${v.review.comment}\n\n變更條件：${v.review.challenge}\n\n觀察：${v.review.observed}\n\n`;
    out+=tools.reviewMarkdown(tools.reviewSessions(saved,[{stage:s.id,revision:v.revision,submittedAt:v.submittedAt,work:v.work}],saved.course).sessions);
   }
  }
 }return out;
}
function reviewHTML(packet){const payload=JSON.stringify(packet).replace(/</g,'\\u003c');return `<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>作品評審 · ${escape(packet.title)}</title><style>body{font:16px/1.6 system-ui;max-width:860px;margin:2rem auto;padding:0 1rem}label{display:block;margin:1rem 0}textarea,input,select,button{font:inherit;max-width:100%;box-sizing:border-box}textarea,input{width:100%;padding:.5rem}textarea{min-height:6rem}pre{white-space:pre-wrap;overflow-wrap:anywhere}button{padding:.7rem}#status{color:#943321}</style><h1>${escape(packet.title)}</h1><p>逐項檢查作品、改變一個條件，記錄作者實際反應。</p><div id="work"></div><form id="review"><label>評審姓名<input name="reviewer" required></label><div id="criteria"></div><label>臨時改變的條件<textarea name="challenge" required>${escape(packet.challenge)}</textarea></label><label>作者實際反應與新結果<textarea name="observed" required></textarea></label><label>具體回饋<textarea name="comment" required></textarea></label><label>結論<select name="verdict"><option value="revise">需要修訂</option><option value="ready">通過：能獨立處理新條件</option></select></label><button>下載回饋 JSON</button><p id="status" role="status"></p></form><script>const p=${payload};const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));document.getElementById('work').innerHTML='<h2>版本 '+p.revision+'</h2>'+Object.entries(p.work).map(([k,v])=>'<h3>'+esc(k)+'</h3><pre>'+esc(v)+'</pre>').join('');document.getElementById('criteria').innerHTML=p.criteria.map((c,i)=>'<label>'+esc(c)+'<select name="level'+i+'"><option value="0">0 · 未展現</option><option value="1">1 · 需提示</option><option value="2">2 · 可獨立完成</option><option value="3">3 · 可解釋取捨並遷移</option></select><textarea name="evidence'+i+'" required placeholder="作品檔案、行為或數據位置"></textarea></label>').join('');document.getElementById('review').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target),rubric=p.criteria.map((criterion,i)=>({criterion,level:Number(f.get('level'+i)),evidence:String(f.get('evidence'+i)).trim()}));if(f.get('verdict')==='ready'&&rubric.some(x=>x.level<2)){document.getElementById('status').textContent='仍有需要提示的項目，請選擇需要修訂。';return;}const out={format:'professional-review',version:1,stage:p.stage,revision:p.revision,submittedAt:p.submittedAt,work:p.work,rubric,reviewer:f.get('reviewer'),challenge:f.get('challenge'),observed:f.get('observed'),comment:f.get('comment'),verdict:f.get('verdict')};const u=URL.createObjectURL(new Blob([JSON.stringify(out,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download='professional-review-'+p.stage+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);};<\/script></html>`;}
function downloadHref(){try{const node=document.getElementById('professional-download-data'),value=node&&JSON.parse(node.textContent).href;if(typeof value==='string'&&(/^(data:application\/zip;base64,|downloads\/professional-practice\.zip$)/).test(value))return value;}catch(_){}return 'downloads/professional-practice.zip';}
function activities(state){const n=normalize(state),out=[];for(const [id,r]of Object.entries(n.rows)){for(const v of [...r.history,r]){if(v.submittedAt)out.push({id:`professional-${id}-${v.revision}`,at:v.submittedAt,kind:'professional-submission',title:findStage(id).title,revision:v.revision,stage:id,href:'#professional-practice'});for(const a of v.practice?.attempts||[])out.push({id:`professional-${id}-${v.revision}-retest-${a.at}`,at:a.at,kind:'professional-revalidation',title:findStage(id).title,revision:v.revision,stage:id,assisted:a.assisted,href:'#professional-practice'});}}return out.sort((a,b)=>b.at-a.at);}
function mount(container,options){options=options||{};if(typeof container==='string')container=document.querySelector(container);if(!container)throw Error('缺少專業實戰容器');const course=options.course==='sd'?'sd':'dsa',storageKey=`${course}-professional-practice-v1`,selectionKey=`${storageKey}-selection`;let state=initial(),notice='',destroyed=false;try{state=normalize(JSON.parse(localStorage.getItem(storageKey)||'null'));}catch(_){}let selected=state.selected;try{const saved=sessionStorage.getItem(selectionKey);if(findStage(saved))selected=saved;}catch(_){}const writer=newWriter();const openedBridges=new Set();
 function dialogue(){return typeof options.dialogue==='function'?options.dialogue():window.StudyDialogue?.snapshot?.()||null;}
 function stageLabel(id){const row=state.rows[id],f=feedbackFor(state,id,dialogue());if(['failed','revise'].includes(status(row)))return statusLabels[status(row)];if(f)return f.assessment.verdict==='revise'?'AI 建議修訂':f.assessment.defense?.status==='passed'?'AI 改題答辯已回饋':'待回答改題';if(latestPractice(row))return latestPractice(row).assisted?'提示後複驗':'自主複驗已記錄';return statusLabels[status(row)];}
 function keepSelection(){state.selected=selected;state.track=tracks.find(t=>t.stages.some(s=>s.id===selected)).id;}
 function persist(){keepSelection();state.updatedAt=Date.now();try{localStorage.setItem(storageKey,JSON.stringify(state));}catch(_){notice='瀏覽器未能保存。這次輸入仍保留在畫面中，請從「作品工具」匯出進度後再離開。';return false;}if(options.onChange)options.onChange(snapshot());return true;}
 function snapshot(){return clone(state);}
 function download(name,text,type){const a=document.createElement('a'),u=URL.createObjectURL(new Blob([text],{type:type||'text/plain;charset=utf-8'}));a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
 function say(text){notice=text;const node=container.querySelector('[data-prof-status]');if(node)node.textContent=notice;}

 function openBooking(){
  let packet;try{packet=requestReview(state,selected);}catch(e){say(e.message);return;}
  document.getElementById('professional-booking-dialog')?.remove();
  const dialog=document.createElement('dialog');dialog.id='professional-booking-dialog';dialog.className='study-setup-dialog';dialog.setAttribute('aria-label','預約真人作品評審');
  dialog.innerHTML=`<button type="button" data-booking-close class="small-button">關閉</button><h2>預約真人作品評審</h2><p><strong>${escape(packet.title)} · 版本 ${packet.revision}</strong></p><p>這兩個第三方付費服務可安排作品評審。先依本階段的技術領域選評審，再確認費用、時區、時間及回饋格式。</p><h3>選擇服務</h3><ul><li><a href="https://mentorcruise.com/sessions/work-review/" target="_blank" rel="noopener noreferrer">MentorCruise · Work Review</a>：先與適合的工程 mentor 確認能依本版規準回傳 JSON，再按 Book Session；付款後依服務商頁面選取時段並取得確認。</li><li><a href="https://www.codementor.io/search/mentors?q=code+review" target="_blank" rel="noopener noreferrer">Codementor · 尋找程式評審</a>：先提出需求，與 mentor 討論範圍、固定費用及回饋方式，再建立 code review；需要即時答辯時，在 mentor 頁面選 Schedule session 查看可用時段並提出請求。</li></ul><h3>交付本版作品</h3><ol><li>下載送審說明與評審頁，附上實際程式、執行輸出與需要的存取權限，交給你選的評審。</li><li>請評審先確認承接逐項規準、臨時改變條件與英文答辯；取得服務商的預約確認，記下時間、時區與會議入口。</li><li>會後請評審在評審頁留下實際觀察，下載回饋 JSON；回到「作品工具 → 匯入檔案」匯回本版。</li></ol><div class="training-actions"><button type="button" data-booking-brief>下載送審說明</button><button type="button" data-booking-review>下載本版評審頁</button></div><details><summary>服務商操作說明</summary><p><a href="https://support.codementor.io/en/articles/4221761" target="_blank" rel="noopener noreferrer">Codementor code review 流程</a> · <a href="https://support.codementor.io/en/articles/4220289" target="_blank" rel="noopener noreferrer">Codementor 選擇時段</a></p></details>`;
  document.body.append(dialog);dialog.querySelector('[data-booking-close]').onclick=()=>dialog.close();
  dialog.querySelector('[data-booking-review]').onclick=()=>download(`review-${packet.stage}-v${packet.revision}.html`,reviewHTML(packet),'text/html');
  dialog.querySelector('[data-booking-brief]').onclick=()=>{const brief=['Engineering work review request',`Stage: ${packet.title} (${packet.stage})`,`Revision: ${packet.revision}; submitted: ${new Date(packet.submittedAt).toISOString()}`,'','Please confirm scope, price, date, time zone and meeting link through your platform.','Please confirm that you can review the following rubric, change one constraint during the discussion, observe my response, and return the attached review form as JSON.','','Rubric:',...packet.criteria.map((c,i)=>`${i+1}. ${c}`),'','Changed constraint:',packet.challenge,'','English defense:',packet.english,'','Submitted work:',...Object.entries(packet.work).map(([key,value])=>`${key}:\n${value}`),'','I will attach the relevant code and raw execution output and provide repository access before the review.','Please complete the attached HTML review page with evidence per criterion, the changed condition, observed response and ready/revise verdict; send its downloaded JSON back to me.'].join('\n');download(`review-request-${packet.stage}-v${packet.revision}.txt`,brief);};
  dialog.showModal();
 }
 function render(){if(destroyed)return;keepSelection();try{sessionStorage.setItem(selectionKey,selected);}catch(_){}const t=tracks.find(x=>x.id===state.track);const s=findStage(selected),r=state.rows[s.id]||emptyRow(),p=progress(state,dialogue());container.innerHTML=`<div class="professional-panel"><div class="professional-toolbar"><label>主線 <select data-prof-track aria-label="專業實戰主線">${tracks.map(x=>`<option value="${x.id}"${x.id===t.id?' selected':''}>${x.title}</option>`).join('')}</select></label><button type="button" class="small-button" data-prof-career>長期作品</button><span class="professional-progress">${p.label}</span><details class="professional-tools"><summary>作品工具</summary><div><button type="button" data-prof-booking${r.submittedAt?'':' disabled'}>找真人評審</button><button type="button" data-prof-export>匯出進度</button><button type="button" data-prof-markdown>匯出作品集</button><label class="professional-file">匯入檔案<input type="file" accept=".json,application/json" data-prof-import></label><a href="${escape(downloadHref())}" download>下載跨語言實作</a><a href="docs/professional-practice.md">實作指南</a></div></details></div><p class="professional-outcome">${escape(t.outcome)}</p><div class="professional-layout"><nav aria-label="實戰階段"><ol>${t.stages.map(x=>`<li><button type="button" data-prof-stage="${x.id}"${x.id===s.id?' aria-current="step"':''}><span>${escape(x.week)}</span>${escape(x.title)}<small>${stageLabel(x.id)}</small></button></li>`).join('')}</ol><label class="professional-mobile-stage">階段<select data-prof-stage-select>${t.stages.map(x=>`<option value="${x.id}"${x.id===s.id?' selected':''}>${x.week} · ${x.title} · ${stageLabel(x.id)}</option>`).join('')}</select></label></nav><article class="professional-work"><header><p data-prof-meta>${escape(s.week)} · 版本 ${r.revision} · ${statusLabels[status(r)]}</p><h3 tabindex="-1">${escape(s.title)}</h3></header><p>${escape(s.goal)}</p>${nativeStageLinks(s,course)}${nativeBridgeHTML(s,openedBridges.has(s.lab))}<ul class="professional-criteria">${s.criteria.map(c=>`<li>${escape(c)}</li>`).join('')}</ul><details class="professional-challenge"><summary>需求變更與英文答辯</summary><p>${escape(s.change)}</p><p lang="en">${escape(s.english)}</p></details>${conflictHTML(r)}<form data-prof-form><label>作品位置<input name="artifact" value="${escape(r.work.artifact)}" placeholder="Repository / PR URL 或本機專案路徑" required></label><label>重跑指令<input name="command" value="${escape(r.work.command)}" placeholder="含工作目錄、參數與輸入資料" required></label><div class="professional-field-pair"><label>觀測結果<textarea name="result" placeholder="輸入、失敗反例、原始輸出位置與測量數字" required>${escape(r.work.result)}</textarea></label><label>決策與修訂<textarea name="decision" placeholder="比較過的選項、捨棄理由、哪些證據改變了決定" required>${escape(r.work.decision)}</textarea></label></div><label>English defense<textarea name="english" lang="en" placeholder="Answer the defense prompt. Link a recording or include your transcript." required>${escape(r.work.english)}</textarea></label><details class="professional-attachments"><summary>程式與原始輸出</summary><label class="professional-file">選擇文字檔<input type="file" multiple data-prof-evidence accept=".py,.js,.ts,.tsx,.jsx,.json,.txt,.md,.log,.csv,.sql,.go,.rs,.cpp,.h,.hpp,.cu,.cuh,.yaml,.yml,.toml"></label><label>本版附加內容<textarea name="evidence" placeholder="貼上程式、測試輸出或使用上方選檔；送出 AI 評審時會附上這些內容。">${escape(r.work.evidence)}</textarea></label></details><div class="professional-actions"><button type="submit">送出作品</button><button type="button" data-prof-ai-review${r.submittedAt?'':' disabled'}>${feedbackFor(state,s.id,dialogue())?'接續 AI 回饋':'請 AI 導師評審'}</button><details><summary>同儕評審</summary><button type="button" data-prof-review${r.submittedAt?'':' disabled'}>下載評審頁</button></details>${s.lab?`<label class="professional-file">附上執行報告<input type="file" data-prof-report accept=".json,application/json"></label>`:''}</div></form>${r.report?`<p class="professional-report">${r.report.data.passed?'程式檢查通過':'程式檢查尚未通過'} · ${escape(r.report.data.environment)} · learner</p>`:''}${r.review?`<aside class="professional-feedback"><strong>${escape(r.review.reviewer)}：${statusLabels[status(r)]}</strong><p>${escape(r.review.comment)}</p><p>${escape(r.review.observed)}</p></aside>`:''}${aiFeedbackHTML(feedbackFor(state,s.id,dialogue()))}${rehearsalHTML(s,r)}<p class="professional-status" data-prof-status role="status" aria-live="polite">${escape(notice)}</p></article></div><details class="professional-sources"><summary>職務能力與評審依據</summary><p>Google、AWS、Apple、Meta 的軟體職務以對應工程主線準備；OpenAI、NVIDIA、Tesla 與其他 AI 團隊依研究、ML 系統或即時系統職務補深度。選職務後以實際職缺的技術與作品要求調整專題。</p><ul>${sourceLinks.map(([label,url])=>`<li><a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a></li>`).join('')}</ul></details></div>`;
 const form=container.querySelector('[data-prof-form]');form.addEventListener('input',e=>{if(!fields.includes(e.target.name))return;state=updateWork(state,selected,{[e.target.name]:e.target.value},Date.now(),writer);const saved=persist();say(saved?'草稿已保存':notice);const changedRow=state.rows[selected];container.querySelector('.professional-progress').textContent=progress(state,dialogue()).label;container.querySelector('[data-prof-meta]').textContent=`${s.week} · 版本 ${changedRow.revision} · ${statusLabels[status(changedRow)]}`;container.querySelectorAll('.professional-feedback,.professional-report').forEach(n=>n.remove());const currentStep=container.querySelector('[aria-current] small');if(currentStep)currentStep.textContent=statusLabels[status(changedRow)];container.querySelectorAll('[data-prof-review],[data-prof-ai-review],[data-prof-booking]').forEach(button=>button.disabled=true);});form.addEventListener('submit',e=>{e.preventDefault();try{state=submit(state,selected,Date.now());if(persist())notice='作品已送出。完成下方自主複驗，或請 AI 導師逐項評審。';render();}catch(err){say(err.message);}});
 container.querySelector('[data-prof-evidence]').addEventListener('change',async e=>{const files=[...e.target.files];if(!files.length)return;try{if(files.reduce((n,f)=>n+f.size,0)>120000)throw Error('請選本階段相關文字檔，總大小上限 120 KB。');const parts=await Promise.all(files.map(async f=>{const content=await f.text();if(content.includes('\0'))throw Error('請選擇程式或文字輸出檔。');return '### '+f.name+'\n'+content;}));const evidence=parts.join('\n\n');if(evidence.length>45000)throw Error('選取內容超過 45,000 字元，請留下相關程式與輸出。');state=updateWork(state,selected,{evidence},Date.now(),writer);persist();notice='已附上 '+files.length+' 個文字檔；重新送出本版後可評審。';render();container.querySelector('.professional-attachments').open=true;}catch(err){say(err.message);e.target.value='';}});
 const rehearsal=container.querySelector('[data-prof-rehearsal]');rehearsal.addEventListener('input',()=>{const f=new FormData(rehearsal),row=state.rows[selected]||emptyRow();row.practiceDraft={revision:row.revision,at:Date.now(),criteria:s.criteria.map((_,i)=>({id:'c'+(i+1),evidence:f.get('c'+(i+1))})),challenge:f.get('challenge'),result:f.get('result'),english:f.get('english'),assisted:f.has('assisted')};row.updatedAt=Date.now();state.rows[selected]=row;persist();say('複驗草稿已保存');});
 container.querySelector('[data-prof-rehearsal]').addEventListener('submit',e=>{e.preventDefault();try{const f=new FormData(e.target),answer={criteria:s.criteria.map((_,i)=>({id:'c'+(i+1),evidence:f.get('c'+(i+1))})),challenge:f.get('challenge'),result:f.get('result'),english:f.get('english'),assisted:f.has('assisted')};state=recordPractice(state,selected,answer,Date.now());if(persist())notice=answer.assisted?'已保存提示後練習；下次換一個條件獨立重做。':'自主複驗已保存。';if(!answer.assisted){const next=nextAction(state,course,Date.now(),dialogue());if(next.id!==selected){open(next.id);say('上一階段複驗已保存；接續 '+next.label);return;}}render();}catch(err){say(err.message);}});
 const bridge=container.querySelector('[data-prof-bridge]'),bridgeButton=container.querySelector('[data-prof-bridge-open]');if(bridge){bridge.addEventListener('toggle',()=>{if(bridge.open)openedBridges.add(s.lab);else openedBridges.delete(s.lab);});bridgeButton.addEventListener('click',()=>{bridge.open=true;openedBridges.add(s.lab);bridge.querySelector('summary').focus();bridge.scrollIntoView({block:'start'});});}
 container.querySelectorAll('[data-prof-resolve]').forEach(button=>button.addEventListener('click',()=>{state=resolveField(state,selected,button.dataset.profResolve,Number(button.dataset.profChoice),Date.now(),writer);if(persist())notice='已保留選擇的內容。';render();}));
 container.querySelector('[data-prof-track]').addEventListener('change',e=>{state.track=e.target.value;selected=tracks.find(x=>x.id===state.track).stages[0].id;state.selected=selected;if(persist())notice='';render();});container.querySelectorAll('[data-prof-stage]').forEach(b=>b.addEventListener('click',()=>open(b.dataset.profStage)));container.querySelector('[data-prof-stage-select]').addEventListener('change',e=>open(e.target.value));container.querySelector('[data-prof-export]').addEventListener('click',()=>download('professional-progress.json',JSON.stringify(exportProgress(state,dialogue(),course),null,2),'application/json'));container.querySelector('[data-prof-markdown]').addEventListener('click',()=>download('professional-portfolio.md',exportMarkdown(state,dialogue())));container.querySelector('[data-prof-review]').addEventListener('click',()=>{try{download(`review-${selected}.html`,reviewHTML(requestReview(state,selected)),'text/html');say('評審頁已下載；將評審回傳的 JSON 從作品工具匯入。');}catch(e){say(e.message);}});
 container.querySelector('[data-prof-booking]').addEventListener('click',openBooking);
 container.querySelector('[data-prof-career]').addEventListener('click',()=>window.CareerTraining?.open?.(undefined,{track:state.track}));
 container.querySelector('[data-prof-ai-review]').addEventListener('click',()=>{try{const packet=requestReview(state,selected),row=state.rows[selected];if(row.report&&row.report.revision===row.revision)packet.execution=clone(row.report.data);if(!window.StudyDialogue?.openReview)throw Error('請從完整教材開啟技術推理。');window.StudyDialogue.openReview(packet);location.hash='study-dialogue';}catch(e){say(e.message);}});
 async function readInput(input,kind){const f=input.files&&input.files[0];if(!f)return;try{const data=JSON.parse(await f.text());if(kind==='report')state=importReport(state,selected,data,Date.now());else if(data.format==='professional-review')state=importReview(state,data,Date.now());else if(data.format==='professional-progress'&&data.version===VERSION){importState(data);notice='作品與 AI 評審進度已合併。';render();return;}else throw Error('請選擇作品進度、評審回饋或相符的執行報告。');if(persist())notice='檔案已匯入。';render();}catch(e){say(e.message);input.value='';}}
 container.querySelector('[data-prof-import]').addEventListener('change',e=>readInput(e.target,'progress'));const reportInput=container.querySelector('[data-prof-report]');if(reportInput)reportInput.addEventListener('change',e=>readInput(e.target,'report'));
 }
 function open(id){const s=findStage(id);if(!s)return false;selected=id;state.selected=id;state.track=tracks.find(t=>t.stages.some(x=>x.id===id)).id;if(persist())notice='';render();const h=container.querySelector('h3');if(h)h.focus({preventScroll:true});return true;}
 function importState(raw){const next=merge(state,raw&&raw.state||raw),reviews=raw?.dialogue?matchingReviews(next,raw.dialogue,course):null,importer=options.onImportDialogue||window.StudyDialogue?.importState;if(reviews?.sessions.length&&!importer)throw Error('請從完整教材匯入含 AI 評審的作品進度。');state=next;selected=state.selected;persist();if(reviews?.sessions.length)importer(reviews);render();return snapshot();}
 function onStorage(e){if(e.key!==storageKey||!e.newValue)return;try{const previous=JSON.stringify(state.rows),incoming=normalize(JSON.parse(e.newValue));state=merge(state,incoming);keepSelection();if(JSON.stringify(state.rows)!==JSON.stringify(incoming.rows))persist();if(previous!==JSON.stringify(state.rows))render();}catch(_){}}
 window.addEventListener('storage',onStorage);render();return {storageKey,snapshot,merge,importState,open,progress:()=>progress(state,dialogue()),nextAction:now=>nextAction(state,course,now,dialogue()),exportProgress:()=>exportProgress(state,dialogue(),course),exportMarkdown:()=>exportMarkdown(state,dialogue()),activities:()=>activities(state),refresh:()=>{try{state=merge(state,JSON.parse(localStorage.getItem(storageKey)||'null'));}catch(_){}render();},destroy:()=>{destroyed=true;window.removeEventListener('storage',onStorage);}};
}
return {VERSION,tracks,sourceLinks,nativeBridges,labChecks,statusLabels,initial,normalize,merge,status,updateWork,resolveField,submit,importReport,importReview,requestReview,validateReport,validAssessment,recordPractice,latestPractice,feedbackFor,progress,nextAction,reviewVersions,matchingReviews,exportProgress,exportMarkdown,reviewHTML,activities,mount};
});


