/* One maintained project, with recorded evidence rather than elapsed-time badges. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.CourseCareerTraining = api;
})(typeof globalThis === 'undefined' ? null : globalThis, function () {
  'use strict';
  const VERSION = 1;
  const DAY = 86400000;
  const requiredFields = ['artifact', 'command', 'result', 'decision', 'english', 'changedResult'];
  const fields = [...requiredFields, 'evidence'];
  const labels = {artifact:'作品與版本',command:'重跑指令',result:'原始結果與比較',decision:'決策、採用與交接',english:'English defense',changedResult:'改題後的實際結果',evidence:'程式與原始輸出'};
  const link = (course, project, step, label) => ({course, project, step, label});
  const roles = [
    {id:'swe',title:'軟體／平台',project:'維護多租戶工作服務，將每次負載與故障結果送進 Release Ledger。',focus:'契約、資料生命週期、可靠性、跨團隊採用',links:[
      link('dsa','codebase-engineering','repair','修復既有程式'),link('sd','capstone-reliable-worker','transactions','持久化工作服務'),link('sd','production-service','slo-diagnose','SLO 與負載'),link('sd','capstone-principal-strategy','migration','資料遷移'),link('sd','capstone-reliable-worker','faults','事故重播'),link('sd','capstone-principal-leadership','adoption','採用與交接')],
      followup:'A tenant sends the same request after a timeout. Show the transaction boundary that prevents a duplicate effect.'},
    {id:'ml',title:'ML 系統',project:'維護同一模型的推論服務，將品質、GPU 成本與尾延遲寫入 Release Ledger。',focus:'數值正確性、profiling、排程、分散式恢復',links:[
      link('dsa','capstone-autograd-engine','gradients','梯度與數值'),link('sd','capstone-research-stack','training','可重現訓練'),link('sd','capstone-inference-engine','latency','推論尾延遲'),link('sd','capstone-inference-engine','scheduler','新模型與排程'),link('sd','capstone-parallel-training','recovery','部分 rank 恢復'),link('sd','capstone-post-training','release-review','品質與發布')],
      followup:'The short-request P99 doubles while tokens per second improves. Which workload do you protect, and what measured trade-off do you accept?'},
    {id:'research',title:'研究工程',project:'持續重現並擴充同一假說，把每個 seed、資料切片與負面結果接到 Release Ledger。',focus:'可反駁假說、實驗設計、配對結果、研究判斷',links:[
      link('sd','capstone-research-reproduction','hypothesis','可反駁假說'),link('sd','capstone-research-stack','primitives','重現 baseline'),link('sd','capstone-research-reproduction','paired-study','配對實驗'),link('sd','capstone-research-reproduction','protocol','資料版本與洩漏'),link('sd','capstone-research-reproduction','ablation','失敗切片與消融'),link('sd','capstone-research-reproduction','research-review','獨立重現')],
      followup:'A new seed reverses the headline result. Which raw observations distinguish noise, leakage, and a failed mechanism?'},
    {id:'native',title:'原生／即時系統',project:'維護有界感測資料管線，以 C++ deadline／優先權繼承及 IR pass 實驗產生原始證據，再沿版本追蹤成本與相容性。',focus:'C++／Rust 所有權、並行取消、deadline、硬體量測',links:[
      link('dsa','runtime-engineering','pipeline','有界資料管線'),link('dsa','runtime-engineering','lifecycle','生命週期與取消'),link('dsa','runtime-engineering','profile','記憶體與延遲'),link('sd','capstone-principal-strategy','migration','混合版本相容'),link('sd','production-service','slo-diagnose','過載與期限失敗'),link('sd','capstone-principal-leadership','delegation','維護者交接')],
      followup:'The average latency is unchanged but one deadline is missed. Show the worst-case path, queue bound, and measurement on the target hardware.'}
  ];
  const levels = [
    {id:'junior',title:'Junior',ask:'以最小輸入重現錯誤，畫出每步狀態，提交自己的修復與測試。',criterion:'能逐步解釋輸入、狀態與不變量；改一個邊界後仍可獨立修復。',change:'只留下 1 個租戶、1 筆資料；把合法值改到邊界。',english:'Trace one input through your code. Where is the invariant first violated?'},
    {id:'mid',title:'Mid-level',ask:'獨立交付可部署的變更，重播取消、重試及程序重啟，讓其他人能重跑。',criterion:'錯誤與資源生命週期完整，交接者以 README 可重現修復。',change:'在寫入中途停止程序，再以相同請求重試。',english:'How does your change behave after a crash, and how can another engineer reproduce it?'},
    {id:'senior',title:'Senior',ask:'以兩個可行方案、同一負載與失敗切片做決策，列出反對發布的結果。',criterion:'比較條件一致，故障與回退有實測數據，能說明成本／品質／尾延遲的取捨。',change:'總成本下降 20%，但最小租戶 P95 超標；重新決定發布範圍。',english:'Show the evidence that would reverse your preferred design, including the affected user group.'},
    {id:'staff',title:'Staff',ask:'讓兩個使用團隊參與契約與試點；處理相容遷移、owner、採用成本及退出條件。',criterion:'兩方需求確實改變方案，能以按租戶切換及回退結果支持跨團隊決策。',change:'一個團隊維持舊版三個月，另一個要求新欄位立即上線。',english:'Which constraint did another team change, and how did you make the migration independently operable?'},
    {id:'principal',title:'Principal',ask:'沿用累積事故與採用資料，重算投資方向與停止項目，讓接班人獨立處理下一次變更。',criterion:'技術方向連到資源取捨、實際採用與接班結果；能指出原假設被推翻後取消的投資。',change:'預算減半、原 owner 退出、新租戶需求衝突；先選一件停止的工作。',english:'What continues to improve after you leave, and which investment will you stop when its assumptions fail?'}
  ];
  const milestones = [
    {id:'contract',title:'接手與契約',version:'v0 → v1',lab:1,
      task:'用既有主線的 baseline 建立同一個 repository。先記錄一個失敗輸入，再把結果寫入 Release Ledger；重送事件不得重複計數。',
      steps:['在 learner.py 實作 normalize_event 與 append。列出合法／非法事件；先執行失敗的 learner 檢查。','修好最小反例，再加入不同 payload 卻使用相同 event_id 的案例。','保留 baseline 指令與輸出；建立第一版 README，寫下下一版會保留的契約。'],
      criteria:['提交同一作品的 baseline、最小反例及修復前後輸出。','重送與衝突事件有明確行為，oracle 的失敗項能對回自己的程式。'],
      challenge:'相同 event_id 的第二次請求改了 cost_micros；資料筆數與錯誤應如何變化？',
      english:'Why is an event identifier part of the contract? Show a conflicting duplicate and its observed result.'},
    {id:'durability',title:'重啟與交易',version:'v1 → v2',lab:2,
      task:'沿用第一版資料庫，讓一批結果全成或全敗。加入程序重啟，再把主線的重試／恢復原始紀錄接進來。',
      steps:['實作 append_batch；第三筆無效時前兩筆也應回退。','關閉後重新開啟同一 SQLite 檔，核對成功提交的事件與資料順序。','把一個失敗批次及一個成功重試保留為可重播 fixture；記錄你的 transaction boundary。'],
      criteria:['同一資料庫重啟後保留已提交資料，失敗批次沒有部分寫入。','提出一個真實中止／重試時間線，指出影響資料的精確邊界。'],
      challenge:'批次第 3 筆衝突；修正後整批重送。先預測，再核對 event_id 集合。',
      english:'At which point is a batch committed? Reconstruct the state after failure and retry.'},
    {id:'measurement',title:'成本與尾延遲',version:'v2 → v3',lab:3,
      task:'每個租戶各自算品質、P95 與每次成功的成本。用主線原始結果找出被全域平均掩蓋的退步。',
      steps:['實作 summarize：使用最近秩 percentile，失敗請求仍計入成本與成功率分母。','把至少兩種負載／資料切片寫入同一資料庫；保留各版本輸入而不覆寫 baseline。','固定環境與負載比較兩個方案，提交一個使整體平均看起來更好、但小租戶更差的例子。'],
      criteria:['各租戶樣本數、成功率、P95、總成本與單次成功成本可由原始資料重算。','比較維持相同工作負載與品質門檻，至少一個不利切片影響發布決定。'],
      challenge:'一百個快速成功掩蓋兩個高成本失敗；保留兩組租戶並重算。',
      english:'Why can an improved average hide a regression? Use your per-tenant measurements.'},
    {id:'migration',title:'混合版本遷移',version:'v3 → v4',lab:4,
      task:'讓舊事件的 latency_ms 與新事件的 duration_us 同時存在。沿用歷史資料，維持查詢語意與重送行為。',
      steps:['擴充 normalize_event 接受 schema=2 的 duration_us；舊版輸入仍可讀寫。','在同一資料庫重播舊、新 consumer 事件；把等價的兩種表示當同一筆事件。','在主線專題演練一個按租戶切換與回退，寫出 watermark、owner、以及新資料如何留存。'],
      criteria:['兩版事件的單位轉換、去重與持久資料相容有可重播結果。','記錄切換／停止門檻及資料回退的實際操作，對新獨有寫入有處理方法。'],
      challenge:'同一 event_id 先用 1.5 ms、再用 1500 us 送達；改成 1501 us 又會如何？',
      english:'What must remain compatible during the rollout? Why is reverting only the binary insufficient?'},
    {id:'incident',title:'事故與發布決策',version:'v4 → v5',lab:5,
      task:'在同一資料上設發布 gate：每個租戶要同時過品質、P95、成本與樣本門檻。事故後用資料決定擴大、停止或回退。',
      steps:['實作 release_gate，逐租戶比較 baseline 與 candidate，列出所有拒絕原因。','注入缺失租戶、零成功、樣本不足、尾延遲與成本退步，先預測 gate 結果再重跑。','用主線一次故障的時間線重算影響，交付回退操作與下一版被取消／增加的工作。'],
      criteria:['發布門檻在缺失資料、低品質、成本與尾延遲反例下作出正確決定。','事件時間線、受影響租戶、恢復時間與具體後續投資可以互相追溯。'],
      challenge:'大租戶全面改善，小租戶缺少 candidate 結果；是否允許全量發布？',
      english:'Which evidence blocks rollout? Distinguish missing evidence from a measured regression.'},
    {id:'handover',title:'採用與獨立交接',version:'v5 → v6',lab:6,
      task:'讓另一位操作者只用交接檔重建這六版的資料與決策，追蹤兩次試用造成的修訂；用採用成本決定下一季投資。',
      steps:['實作 export_events，交接者在空資料庫重建後重跑 summarize 與 release_gate。','讓 AI 先扮演新接手者檢查缺失，再安排可取得的使用者／同儕實跑；分別標記模擬與實際採用。','保留首次啟動時間、支援問題與第二次修訂；提交接班人下一次變更的決策及一件停止投入的工作。'],
      criteria:['交接輸出可在空資料庫重建相同結果，交接者能按指令處理新事件。','採用紀錄標出操作者／日期／卡點／修訂，模擬與實際試用清楚可辨。'],
      challenge:'作者離線，第三個租戶要求新的品質門檻；新 owner 必須完成一次安全發布。',
      english:'Which decisions can the next owner make without you? Show what changed after the second adoption attempt.'}
  ];
  const labChecks = [
    ['contract-valid','contract-reject','duplicate-idempotent','duplicate-conflict'],
    ['batch-atomic','restart-durable','replay-after-failure'],
    ['tenant-isolation','tail-percentile','failed-cost','empty-summary'],
    ['mixed-schema','equivalent-replay','old-data-after-upgrade'],
    ['gate-ready','gate-missing','gate-tail','gate-quality','gate-cost','gate-samples'],
    ['handover-roundtrip','handover-version','handover-independent']
  ];
  const englishChanges={contract:'Replay the same event ID with cost changed from 100 to 101.',durability:'Fail the third event in a batch, then fix it and retry the entire batch.',measurement:'One hundred fast successes hide two expensive failures in a smaller tenant.',migration:'Replay one event as 1.5 milliseconds, then 1500 microseconds, then 1501 microseconds.',incident:'The large tenant improves, but candidate observations for the small tenant are missing.',handover:'The original author is offline and a third tenant requires a new quality threshold.'};
  const sources = [
    ['Google：以工程品質評審作品','https://google.github.io/eng-practices/review/reviewer/looking-for.html'],
    ['Google SRE：從 SLO 做決策','https://sre.google/workbook/implementing-slos/'],
    ['OpenAI：研究、評估與研究程式碼','https://openai.com/careers/research-engineerresearch-scientist-post-training-san-francisco/'],
    ['NVIDIA：先量測、再最佳化','https://docs.nvidia.com/cuda/cuda-c-best-practices-guide/'],
    ['Apple：即時韌體、記憶體與功耗','https://jobs.apple.com/en-us/details/200665701'],
    ['Tesla：Compiler 與 Runtime','https://www.tesla.com/careers/search/job/software-engineer-core-si-compiler-runtime-270301']
  ];
  const copy = value => JSON.parse(JSON.stringify(value));
  const text = value => typeof value === 'string' ? value : '';
  const time = value => Number.isFinite(value) && value >= 0 ? value : 0;
  const validRole = id => roles.find(r => r.id === id) || roles[0];
  const validLevel = id => levels.find(l => l.id === id) || levels[0];
  const milestone = id => milestones.find(m => m.id === id);
  function rowId(role,id) {return `${validRole(role).id}:${id}`;}
  function emptyRow() {return {revision:1,updatedAt:0,submittedAt:0,level:'junior',work:Object.fromEntries(fields.map(k=>[k,''])),self:[],interview:[],history:[],report:null,interviewDraft:''};}
  function initial(course) {return {version:VERSION,course:course==='sd'?'sd':'dsa',role:'swe',level:'junior',months:6,selected:'contract',updatedAt:0,preferenceSet:false,rows:{}};}
  function restore(raw,course) {
    const n=initial(course || raw?.course);if(!raw || typeof raw !== 'object')return n;
    n.role=validRole(raw.role).id;n.level=validLevel(raw.level).id;n.months=raw.months===12?12:6;n.selected=milestone(raw.selected)?raw.selected:'contract';n.updatedAt=time(raw.updatedAt);n.preferenceSet=typeof raw.preferenceSet==='boolean'?raw.preferenceSet:!!n.updatedAt||n.role!=='swe'||n.level!=='junior'||n.months!==6;
    for(const role of roles)for(const m of milestones){const id=rowId(role.id,m.id),r=raw.rows?.[id];if(!r||typeof r!=='object')continue;
      const out=emptyRow();out.revision=Number.isInteger(r.revision)&&r.revision>0?r.revision:1;out.updatedAt=time(r.updatedAt);out.submittedAt=time(r.submittedAt);out.level=validLevel(r.level).id;
      for(const f of fields)out.work[f]=text(r.work?.[f]);out.self=[0,1,2].map(i=>text(r.self?.[i]));
      out.interviewDraft=text(r.interviewDraft);
      out.interview=Array.isArray(r.interview)?r.interview.filter(v=>v&&typeof v.question==='string'&&typeof v.answer==='string').map(v=>({question:v.question,answer:v.answer,at:time(v.at)})):[];
      out.history=Array.isArray(r.history)?r.history.filter(v=>v&&v.work&&Number.isInteger(v.revision)).map(copy):[];
      if(r.report&&r.report.revision===out.revision) {try{out.report={revision:out.revision,data:validateReport(r.report.data,m.id)};}catch(_){}}
      n.rows[id]=out;
    }return n;
  }
  function archive(row){return {revision:row.revision,submittedAt:row.submittedAt,updatedAt:row.updatedAt,level:row.level,work:copy(row.work),self:copy(row.self),interview:copy(row.interview),report:row.report?copy(row.report):null,interviewDraft:text(row.interviewDraft)};}
  function merge(a,b) {
    const left=restore(a),right=restore(b,left.course),n=right.updatedAt>left.updatedAt?copy(right):copy(left);n.rows={};
    for(const id of new Set([...Object.keys(left.rows),...Object.keys(right.rows)])){
      const l=left.rows[id],r=right.rows[id];if(!l||!r){n.rows[id]=copy(l||r);continue;}
      const same=JSON.stringify(l.work)===JSON.stringify(r.work)&&JSON.stringify(l.self)===JSON.stringify(r.self)&&JSON.stringify(l.interview)===JSON.stringify(r.interview);
      const latest=r.updatedAt>l.updatedAt?r:l,other=latest===l?r:l,nr=copy(latest);
      const all=[...l.history,...r.history,...(!same?[archive(other)]:[])],unique=new Map();
      for(const h of all)unique.set(JSON.stringify(h),h);nr.history=[...unique.values()];
      if(same&&r.submittedAt>nr.submittedAt){nr.submittedAt=r.submittedAt;nr.revision=Math.max(l.revision,r.revision);}n.rows[id]=nr;
    }return n;
  }
  function applyEntryContext(state,context,now){const n=restore(state);if(n.preferenceSet||Object.keys(n.rows).length||!['swe','ml','research','principal'].includes(context?.track))return n;n.role=context.track==='principal'?'swe':context.track;if(context.track==='principal')n.level='principal';n.preferenceSet=true;n.updatedAt=time(now)||Date.now();return n;}
  function updateWork(state,id,patch,now) {
    const n=restore(state),m=milestone(id);if(!m)throw Error('請選擇有效里程碑。');const key=rowId(n.role,id),r=n.rows[key]||emptyRow();
    const next=copy(r.work);for(const f of fields)if(Object.hasOwn(patch,f))next[f]=text(patch[f]);
    if(JSON.stringify(next)===JSON.stringify(r.work))return n;
    if(r.submittedAt){r.history.push(archive(r));r.revision++;r.submittedAt=0;r.self=[];r.report=null;}
    r.work=next;r.level=n.level;r.updatedAt=time(now)||Date.now();n.rows[key]=r;n.updatedAt=r.updatedAt;return n;
  }
  function setSelf(state,id,index,evidence,now){const n=restore(state);if(!milestone(id)||![0,1,2].includes(index))throw Error('自評項目無效。');const key=rowId(n.role,id),r=n.rows[key]||emptyRow();r.self[index]=text(evidence);r.updatedAt=time(now)||Date.now();n.rows[key]=r;n.updatedAt=r.updatedAt;return n;}
  function criteriaFor(state,id){const n=restore(state),m=milestone(id);if(!m)throw Error('里程碑無效。');const r=n.rows[rowId(n.role,id)];return [...m.criteria,validLevel(r?.submittedAt?r.level:n.level).criterion];}
  function submit(state,id,now){const n=restore(state),r=n.rows[rowId(n.role,id)];if(!r||requiredFields.some(f=>!r.work[f].trim()))throw Error('請補齊作品、指令、結果、決策、英文答辯與改題結果。');if(r.submittedAt&&r.level!==n.level){r.history.push(archive(r));r.revision++;r.submittedAt=0;r.report=null;r.self=[];}r.level=n.level;if(!r.submittedAt)r.submittedAt=time(now)||Date.now();r.updatedAt=time(now)||Date.now();n.updatedAt=r.updatedAt;return n;}
  function checkpointState(row){if(!row)return '尚未開始';if(!row.submittedAt)return '草稿';if(row.report&&!row.report.data.passed)return '程式待修訂';if(row.self.filter(x=>x.trim()).length===3)return '已提交 · 自評完成';return '已提交 · 待自評';}
  function reviewPacket(state,id){const n=restore(state),r=n.rows[rowId(n.role,id)],m=milestone(id);if(!r?.submittedAt)throw Error('請先提交本版作品。');return {format:'professional-review-request',version:1,purpose:'career-training',type:'career-milestone',stage:`career-${n.role}-${id}`,revision:r.revision,submittedAt:r.submittedAt,title:`${validRole(n.role).title} · ${m.title} · ${validLevel(r.level).title}`,role:n.role,level:r.level,work:copy(r.work),criteria:criteriaFor(n,id),criterionIds:['c1','c2','c3'],challenge:`${m.challenge}\n${validLevel(r.level).change}`,english:m.english,interview:copy(r.interview),execution:r.report?copy(r.report.data):null};}
  function assessmentFor(packet,assessment){
    if(!assessment||assessment.status!=='reviewed'||!['ready','revise'].includes(assessment.verdict)||!text(assessment.summary).trim()||!text(assessment.challenge).trim()||!Array.isArray(assessment.criteria)||assessment.criteria.length!==3)return null;
    const ids=new Set();for(let i=0;i<3;i++){const c=assessment.criteria[i],id=c?.id;if(!packet.criterionIds.includes(id)||ids.has(id)||![0,1,2,3].includes(c.score)||!text(c.evidence).trim()||!text(c.feedback).trim())return null;ids.add(id);}
    const defense=assessment.defense;
    if(!defense||!['pending','passed','revise'].includes(defense.status)||!text(defense.feedback).trim()||(defense.status!=='pending'&&!text(defense.evidence).trim()))return null;
    if(assessment.verdict==='ready'&&(assessment.criteria.some(c=>c.score<2)||defense.status!=='passed'||packet.execution?.passed===false))return null;
    return copy(assessment);
  }
  function feedbackFor(state,id,dialogue){let p;try{p=reviewPacket(state,id);}catch(_){return null;}let found=null;
    for(const session of dialogue?.sessions||[]){const q=session.review;if(!q||q.stage!==p.stage||q.revision!==p.revision||q.submittedAt!==p.submittedAt||!reviewTools().sameReviewWork(q.work,p.work))continue;
      for(const reply of session.turns||[]){if(reply.role!=='assistant'||reply.source!=='ai')continue;const assessment=assessmentFor(p,reply.assessment);if(assessment&&(!found||time(reply.at)>=time(found.reply.at)))found={session,reply,assessment};}
    }return found;
  }
  function validateReport(data,id){const m=milestone(id);if(!m||!data||data.format!=='career-lab-report'||data.version!==1||data.target!=='learner'||data.milestone<m.lab||!Array.isArray(data.checks))throw Error('請選擇本階段的 learner 執行報告。');
    const expected=labChecks.slice(0,m.lab).flat(),ids=new Set(data.checks.map(c=>c.id));
    if(ids.size!==data.checks.length||expected.some(id=>!ids.has(id))||data.checks.some(c=>typeof c.passed!=='boolean'||typeof c.detail!=='string')||typeof data.passed!=='boolean'||data.passed!==data.checks.every(c=>c.passed))throw Error('執行報告的檢查項目不完整或結果不一致。');
    return copy(data);
  }
  function importReport(state,id,data,now){const n=restore(state),r=n.rows[rowId(n.role,id)];if(!r?.submittedAt)throw Error('先提交作品，再附上這一版的 learner 報告。');r.report={revision:r.revision,data:validateReport(data,id)};r.updatedAt=time(now)||Date.now();n.updatedAt=r.updatedAt;return n;}
  function interviewQuestion(state,id){const n=restore(state),r=n.rows[rowId(n.role,id)]||emptyRow(),m=milestone(id);if(!m)throw Error('里程碑無效。');const turns=r.interview,last=turns.at(-1),round=turns.length;if(!round)return `${m.english}\n${validLevel(n.level).english}`;
    const answer=last.answer.trim(),quote=answer.replace(/\s+/g,' ').slice(0,140);
    if(!/\d/.test(answer)&&round<3)return `You said: “${quote}”. Give one measured value, its workload and unit, and the raw output that supports it.`;
    if(/\b(always|never|guaranteed|impossible|perfect)\b/i.test(answer)&&round<4)return `You said: “${quote}”. Construct the smallest counterexample to that absolute claim. What did the program actually do?`;
    const questions=[validRole(n.role).followup,`Change the constraint: ${englishChanges[id]} Predict the result before rerunning, then explain the difference.`,validLevel(n.level).english,'Choose between two feasible alternatives under half the budget. Which measured outcome would reverse your choice?','State your revised conclusion in three sentences: the claim, its evidence, and the next experiment.'];
    return questions[(round-1)%questions.length];
  }
  function answerInterview(state,id,answer,now){if(!text(answer).trim())throw Error('先寫下你的回答，再接受追問。');const n=restore(state),key=rowId(n.role,id),old=n.rows[key]||emptyRow(),question=interviewQuestion(n,id),at=time(now)||Date.now();const next=updateWork(n,id,{english:[old.work.english,'Interviewer: '+question+'\nAnswer: '+answer.trim()].filter(Boolean).join('\n\n')},at),r=next.rows[key];r.interviewDraft='';r.interview.push({question,answer:answer.trim(),at});r.updatedAt=at;next.updatedAt=at;return next;}
  function period(m,months){const i=milestones.indexOf(m);return months===12?`第 ${i*2+1}–${i*2+2} 月`:`第 ${i+1} 月`;}
  function progress(state,dialogue){const n=restore(state),rows=milestones.map(m=>n.rows[rowId(n.role,m.id)]);const submitted=rows.filter(r=>r?.submittedAt).length,self=rows.filter(r=>r?.submittedAt&&r.self.filter(x=>x.trim()).length===3).length,reviewed=milestones.filter(m=>feedbackFor(n,m.id,dialogue)).length;return {submitted,self,reviewed,total:6,label:`作品 ${submitted}/6 · 自評 ${self}/6 · AI 評審 ${reviewed}/6`};}
  function nextAction(state,course,now,dialogue){const n=restore(state),at=time(now)||Date.now();let m=milestones.find(m=>n.rows[rowId(n.role,m.id)]?.report?.data.passed===false||feedbackFor(n,m.id,dialogue)?.assessment.verdict==='revise'),reason='依反例與回饋修訂本版';if(!m){m=milestones.find(m=>!n.rows[rowId(n.role,m.id)]?.submittedAt);reason='接續同一作品的下一個里程碑';}if(!m){m=milestones.find(m=>n.rows[rowId(n.role,m.id)]?.self.filter(x=>x.trim()).length!==3);reason='用作品中的實際證據完成自評';}if(!m){m=milestones.find(m=>at-n.rows[rowId(n.role,m.id)].submittedAt>=7*DAY)||milestones[5];reason='用新條件重跑原作品，留下新版本與差異';}return {id:m.id,label:m.title,reason,course:course||n.course,stage:`career-${n.role}-${m.id}`,href:'#career-training'};}
  function activities(state){const n=restore(state),out=[];for(const [key,r]of Object.entries(n.rows)){const [role,id]=key.split(':');for(const v of [...r.history,r])if(v.submittedAt)out.push({id:`career-${key}-${v.revision}-${v.submittedAt}`,at:v.submittedAt,kind:'career-submission',title:`${validRole(role).title} · ${milestone(id).title}`,revision:v.revision,stage:`career-${role}-${id}`,href:'#career-training'});}return out.sort((a,b)=>b.at-a.at);}
  function reportMarkdown(report){return report?'程式檢查：learner · '+(report.data.passed?'通過':'需修訂')+'\n\n~~~~json\n'+JSON.stringify(report.data,null,2)+'\n~~~~\n\n':'';}
  function reviewTools(){return typeof module==='object'&&module.exports?require('./study-dialogue.js'):globalThis.CourseStudyDialogue;}
  function reviewVersions(state){const n=restore(state),out=[];for(const [key,r] of Object.entries(n.rows)){const [role,id]=key.split(':');for(const v of [...r.history,r])if(v.submittedAt)out.push({stage:`career-${role}-${id}`,revision:v.revision,submittedAt:v.submittedAt,work:v.work});}return out;}
  function matchingReviews(state,dialogue){const n=restore(state);return reviewTools().reviewSessions(dialogue,reviewVersions(n),n.course);}
  function exportProgress(state,dialogue){const n=restore(state);return {format:'career-progress',version:VERSION,state:n,dialogue:matchingReviews(n,dialogue)};}
  function exportMarkdown(state,dialogue){const n=restore(state),saved=matchingReviews(n,dialogue),tools=reviewTools();let out=`# 長期作品\n\n${n.months} 個月節奏；目前職級目標 ${validLevel(n.level).title}\n\n`;
    const included=[validRole(n.role),...roles.filter(role=>role.id!==n.role&&Object.keys(n.rows).some(key=>key.startsWith(role.id+':')))];
    for(const role of included){out+=`# ${role.title}\n\n`;
      for(const m of milestones){const r=n.rows[rowId(role.id,m.id)]||emptyRow();out+=`## ${period(m,n.months)} · ${m.title} · 版本 ${r.revision}\n\n${checkpointState(r)}\n\n`;
        for(const [index,v] of [r,...r.history].entries()){if(index)out+=`### 保留版本 ${v.revision}\n\n`;out+=`職級：${validLevel(v.level).title}\n\n`;
          for(const f of fields)out+=`### ${labels[f]}\n\n${v.work?.[f]||'尚未記錄'}\n\n`;
          out+='### 自評證據\n\n';[...m.criteria,validLevel(v.level).criterion].forEach((criterion,i)=>out+=`- ${criterion}\n  ${v.self?.[i]||'尚未自評'}\n`);out+='\n'+reportMarkdown(v.report);
          for(const t of v.interview||[])out+=`**Interviewer:** ${t.question}\n\n**Answer:** ${t.answer}\n\n`;
          if(v.interviewDraft?.trim())out+=`英文面試草稿：${v.interviewDraft}\n\n`;
          const reviews=tools.reviewSessions(saved,[{stage:`career-${role.id}-${m.id}`,revision:v.revision,submittedAt:v.submittedAt,work:v.work}],n.course);
          out+=tools.reviewMarkdown(reviews.sessions);
        }
      }
    }return out;
  }
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function projectHref(l,course){const here=typeof location!=='undefined'&&/offline\.html$/.test(location.pathname)?'offline.html':'index.html';return `${l.course===course?here:`../${l.course==='sd'?'system-design-notes':'data-structures-algorithms-notes'}/${here}`}?project=${encodeURIComponent(l.project)}&projectTab=learn&projectStep=${encodeURIComponent(l.step)}#engineering-path`;}
  function downloadHref(){try{const value=JSON.parse(document.getElementById('career-training-download-data')?.textContent||'null')?.href;if(typeof value==='string'&&/^(data:application\/zip;base64,|downloads\/career-training\.zip$)/.test(value))return value;}catch(_){}return 'downloads/career-training.zip';}
  function nativeDownloadHref(){try{const value=JSON.parse(document.getElementById('native-systems-download-data')?.textContent||'null')?.href;if(typeof value==='string'&&/^(data:application\/zip;base64,|downloads\/native-systems\.zip$)/.test(value))return value;}catch(_){}return 'downloads/native-systems.zip';}
  function mount(container,options){options=options||{};if(typeof container==='string')container=document.querySelector(container);if(!container)throw Error('缺少長期作品容器。');const course=options.course==='sd'?'sd':'dsa',storageKey=`${course}-career-training-v1`;let state=initial(course),notice='',dead=false;try{state=restore(JSON.parse(localStorage.getItem(storageKey)||'null'),course);}catch(_){}
    const dialogue=()=>typeof options.dialogue==='function'?options.dialogue():window.StudyDialogue?.snapshot?.();
    function snapshot(){return copy(state);}
    function say(value){notice=value;const el=container.querySelector('[data-career-status]');if(el)el.textContent=value;}
    function persist(){try{localStorage.setItem(storageKey,JSON.stringify(state));options.onChange?.(snapshot());return true;}catch(_){say('本次輸入留在畫面中；請匯出作品進度後再離開。');return false;}}
    function download(name,content,type){const u=URL.createObjectURL(new Blob([content],{type:type||'text/plain;charset=utf-8'})),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
    function redrawStatus(){const id=state.selected,r=state.rows[rowId(state.role,id)];container.querySelector('[data-career-meta]').textContent=`${period(milestone(id),state.months)} · 版本 ${r?.revision||1} · ${checkpointState(r)}`;container.querySelector('[data-career-progress]').textContent=progress(state,dialogue()).label;for(const el of container.querySelectorAll('[data-career-ai],[data-career-report]'))el.disabled=!r?.submittedAt;}
    function render(){if(dead)return;const m=milestone(state.selected),role=validRole(state.role),r=state.rows[rowId(state.role,m.id)]||emptyRow(),level=validLevel(r.submittedAt?r.level:state.level),l=role.links[milestones.indexOf(m)],f=feedbackFor(state,m.id,dialogue());
      container.innerHTML=`<div class="career-panel"><div class="career-toolbar"><div class="career-role-controls">${options.onBack?'<button type="button" class="small-button" data-career-back aria-label="返回專業實戰" title="返回專業實戰"><span aria-hidden="true">←</span><span class="career-back-text">專業實戰</span></button>':''}<label>職務<select data-career-role>${roles.map(v=>`<option value="${v.id}"${v.id===state.role?' selected':''}>${v.title}</option>`).join('')}</select></label></div><label>目標<select data-career-level>${levels.map(v=>`<option value="${v.id}"${v.id===state.level?' selected':''}>${v.title}</option>`).join('')}</select></label><div class="career-end-controls"><label>節奏<select data-career-months><option value="6"${state.months===6?' selected':''}>6 個月</option><option value="12"${state.months===12?' selected':''}>12 個月</option></select></label><details class="career-tools"><summary>作品工具</summary><div><a href="${esc(downloadHref())}" download>下載長期專案</a><button type="button" data-career-export>匯出進度</button><button type="button" data-career-portfolio>匯出作品集</button><label>匯入進度<input type="file" data-career-import accept=".json,application/json"></label></div></details></div></div><p class="career-project">${esc(role.project)}</p><div class="career-steps"><label>里程碑<select data-career-milestone>${milestones.map(x=>`<option value="${x.id}"${x.id===m.id?' selected':''}>${period(x,state.months)} · ${x.title} · ${checkpointState(state.rows[rowId(state.role,x.id)])}</option>`).join('')}</select></label><span data-career-progress>${progress(state,dialogue()).label}</span></div><article><header><h3 tabindex="-1">${esc(m.title)}</h3><span data-career-meta>${period(m,state.months)} · 版本 ${r.revision} · ${checkpointState(r)}</span></header><p>${esc(m.task)}</p><div class="career-links"><a href="${esc(projectHref(l,course))}">${esc(l.label)} →</a>${state.role==='native'?'<a href="#professional-practice" data-career-native>開啟 C++／Rust／Go 橋接</a><a href="'+esc(nativeDownloadHref())+'" download>即時排程與編譯器實作</a>':''}<a href="${esc(downloadHref())}" download>Release Ledger 專案</a></div><ol class="career-instructions">${m.steps.map(s=>`<li>${esc(s)}</li>`).join('')}</ol><pre class="career-command"><code>python run.py --target learner --milestone ${m.lab} --output report.json</code></pre><p class="career-level"><strong>${level.title}</strong> · ${esc(level.ask)}</p><details class="career-rubric"><summary>驗收與需求變更</summary><ul>${criteriaFor(state,m.id).map(c=>`<li>${esc(c)}</li>`).join('')}</ul><p>${esc(m.challenge)} ${esc(level.change)}</p></details><form data-career-form><div class="career-pair"><label>作品與版本<input name="artifact" required value="${esc(r.work.artifact)}" placeholder="同一個 repository／資料夾與本版位置"></label><label>重跑指令<input name="command" required value="${esc(r.work.command)}" placeholder="含目錄、參數、原始輸入"></label></div><div class="career-pair"><label>原始結果與比較<textarea name="result" required placeholder="失敗輸入、原始輸出位置、基準與本版差異">${esc(r.work.result)}</textarea></label><label>決策、採用與交接<textarea name="decision" required placeholder="比較方案、捨棄理由、owner 或接手者的觀察">${esc(r.work.decision)}</textarea></label></div><label>改題後的實際結果<textarea name="changedResult" required placeholder="${esc(m.challenge)}">${esc(r.work.changedResult)}</textarea></label><label>English defense<textarea name="english" lang="en" required placeholder="${esc(m.english)}">${esc(r.work.english)}</textarea></label><details class="career-evidence"><summary>程式與原始輸出</summary><label>選擇文字檔<input type="file" multiple data-career-evidence accept=".py,.js,.ts,.json,.txt,.md,.log,.csv,.sql,.go,.rs,.cpp,.h,.hpp,.cu,.cuh,.yaml,.yml"></label><label>本版附加內容<textarea name="evidence" placeholder="送出 AI 評審時附上相關程式與執行輸出。">${esc(r.work.evidence)}</textarea></label></details><div class="career-actions"><button type="submit">提交這一版</button><button type="button" data-career-ai${r.submittedAt?'':' disabled'}>請 AI 導師評審</button><label class="career-file">附執行報告<input type="file" data-career-report${r.submittedAt?'':' disabled'} accept=".json,application/json"></label></div></form><details class="career-self"><summary>離線自評</summary>${criteriaFor(state,m.id).map((c,i)=>`<label>${esc(c)}<textarea data-career-self="${i}" placeholder="寫出證據位置與你觀察到的行為">${esc(r.self[i]||'')}</textarea></label>`).join('')}</details><details class="career-interview"><summary>英文模擬面試 · ${r.interview.length} 次回答</summary><div class="career-transcript">${r.interview.map(t=>`<p lang="en"><strong>Interviewer</strong> ${esc(t.question)}</p><p lang="en"><strong>You</strong> ${esc(t.answer)}</p>`).join('')}</div><p lang="en" data-career-question>${esc(interviewQuestion(state,m.id))}</p><label>你的回答<textarea data-career-answer lang="en">${esc(r.interviewDraft)}</textarea></label><button type="button" data-career-followup>送出回答並追問</button></details>${r.report?`<p class="career-feedback">learner 程式檢查：${r.report.data.passed?'通過':'需修訂'} · ${r.report.data.checks.filter(c=>c.passed).length}/${r.report.data.checks.length}</p>`:''}${f?`<aside class="career-feedback"><strong>AI 評審：${f.assessment.verdict==='ready'?'通過本版規準':'依回饋修訂'}</strong><p>${esc(f.assessment.summary)}</p></aside>`:''}<p role="status" aria-live="polite" data-career-status>${esc(notice)}</p></article><details class="career-sources"><summary>職務能力依據</summary><ul>${sources.map(([title,url])=>`<li><a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(title)}</a></li>`).join('')}</ul><p>選實際職務的技術方向，以可重跑的作品、英文答辯與採用結果對照需求。每個月沿用同一作品；可按已有證據直接進入後續里程碑。</p></details></div>`;
      container.querySelector('[data-career-back]')?.addEventListener('click',()=>options.onBack?.());
      container.querySelector('[data-career-form]').oninput=e=>{if(!fields.includes(e.target.name))return;const wasSubmitted=state.rows[rowId(state.role,m.id)]?.submittedAt;state=updateWork(state,m.id,{[e.target.name]:e.target.value},Date.now());const ok=persist();redrawStatus();container.querySelectorAll('.career-feedback').forEach(el=>el.remove());if(wasSubmitted)container.querySelectorAll('[data-career-self]').forEach(el=>{el.value='';});if(ok)say('草稿已保存');};
      container.querySelector('[data-career-form]').onsubmit=e=>{e.preventDefault();try{state=submit(state,m.id,Date.now());if(persist())notice='本版已提交；可做離線自評或請 AI 導師逐項評審。';render();}catch(err){say(err.message);}};
      for(const [attr,key] of [['role','role'],['level','level'],['months','months'],['milestone','selected']])container.querySelector(`[data-career-${attr}]`).onchange=e=>{state[key]=key==='months'?Number(e.target.value):e.target.value;state.preferenceSet=true;state.updatedAt=Date.now();persist();notice='';render();};
      container.querySelectorAll('[data-career-self]').forEach(el=>el.oninput=()=>{state=setSelf(state,m.id,Number(el.dataset.careerSelf),el.value,Date.now());if(persist())say('自評證據已保存');redrawStatus();});
      container.querySelector('[data-career-answer]').oninput=e=>{const key=rowId(state.role,m.id),row=state.rows[key]||emptyRow();row.interviewDraft=e.target.value;row.updatedAt=Date.now();state.rows[key]=row;state.updatedAt=row.updatedAt;if(persist())say('答辯草稿已保存');};
      container.querySelector('[data-career-evidence]').onchange=async e=>{const files=[...e.target.files];if(!files.length)return;try{if(files.reduce((n,f)=>n+f.size,0)>120000)throw Error('相關文字檔總大小上限 120 KB。');const parts=await Promise.all(files.map(async f=>{const value=await f.text();if(value.includes('\0'))throw Error('請選擇程式或文字輸出檔。');return '### '+f.name+'\n'+value;}));const evidence=parts.join('\n\n');if(evidence.length>45000)throw Error('請保留相關程式與輸出，上限 45,000 字元。');state=updateWork(state,m.id,{evidence},Date.now());if(persist())notice='已附上文字檔；提交本版後可評審。';render();container.querySelector('.career-evidence').open=true;}catch(err){say(err.message);e.target.value='';}};
      container.querySelector('[data-career-followup]').onclick=()=>{try{state=answerInterview(state,m.id,container.querySelector('[data-career-answer]').value,Date.now());persist();render();container.querySelector('.career-interview').open=true;container.querySelector('[data-career-answer]').focus({preventScroll:true});}catch(err){say(err.message);}};
      container.querySelector('[data-career-ai]').onclick=()=>{try{const packet=reviewPacket(state,m.id),handler=options.onReview||window.StudyDialogue?.openReview;if(!handler)throw Error('請從完整教材開啟 AI 導師。');handler(packet);location.hash='study-dialogue';}catch(err){say(err.message);}};
      container.querySelector('[data-career-export]').onclick=()=>download('career-progress.json',JSON.stringify(exportProgress(state,dialogue()),null,2),'application/json');
      container.querySelector('[data-career-portfolio]').onclick=()=>download('career-portfolio.md',exportMarkdown(state,dialogue()));
      container.querySelector('[data-career-import]').onchange=async e=>{const file=e.target.files?.[0];if(!file)return;try{const value=JSON.parse(await file.text());if(value.format!=='career-progress'||value.version!==VERSION)throw Error('請選擇長期作品進度 JSON。');importState(value);notice='作品與 AI 評審進度已合併；舊版本保留在作品集。';render();}catch(err){say(err.message);}};
      container.querySelector('[data-career-report]').onchange=async e=>{const file=e.target.files?.[0];if(!file)return;try{state=importReport(state,m.id,JSON.parse(await file.text()),Date.now());if(persist())notice='已附上本版執行報告。';render();}catch(err){say(err.message);}};
      container.querySelector('[data-career-native]')?.addEventListener('click',()=>options.onOpenNative?.('swe-queue'));
    }
    function open(id,context){state=applyEntryContext(state,context,Date.now());id=id||state.selected;const match=/^career-(swe|ml|research|native)-(.+)$/.exec(id);if(match){if(!milestone(match[2]))return false;state.role=match[1];state.preferenceSet=true;id=match[2];}if(!milestone(id))return false;state.selected=id;state.updatedAt=Date.now();persist();render();let parent=container.parentElement;while(parent){if(parent.tagName==='DETAILS')parent.open=true;parent=parent.parentElement;}container.querySelector('h3')?.focus({preventScroll:true});return true;}
    function importState(raw){const next=merge(state,raw?.state||raw),reviews=raw?.dialogue?matchingReviews(next,raw.dialogue):null,importer=options.onImportDialogue||window.StudyDialogue?.importState;if(reviews?.sessions.length&&!importer)throw Error('請從完整教材匯入含 AI 評審的作品進度。');state=next;persist();if(reviews?.sessions.length)importer(reviews);render();return snapshot();}
    function onStorage(e){if(e.key!==storageKey||!e.newValue)return;try{state=merge(state,JSON.parse(e.newValue));render();}catch(_){}}
    window.addEventListener('storage',onStorage);render();return {storageKey,snapshot,merge,restore,importState,open,refresh:render,progress:()=>progress(state,dialogue()),nextAction:now=>nextAction(state,course,now,dialogue()),activities:()=>activities(state),exportProgress:()=>exportProgress(state,dialogue()),exportMarkdown:()=>exportMarkdown(state,dialogue()),destroy:()=>{dead=true;window.removeEventListener('storage',onStorage);}};
  }
  return {VERSION,roles,levels,milestones,milestoneCatalog:milestones,labChecks,sources,initial,restore,normalize:restore,merge,rowId,applyEntryContext,updateWork,setSelf,submit,criteriaFor,checkpointState,reviewPacket,assessmentFor,feedbackFor,validateReport,importReport,interviewQuestion,answerInterview,progress,nextAction,activities,reviewVersions,matchingReviews,exportProgress,exportMarkdown,mount};
});


