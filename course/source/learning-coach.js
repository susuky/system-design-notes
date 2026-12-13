/* A daily plan built from attempts and submitted work, shared by both courses. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.CourseLearningCoach=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const DAY=86400000;
const day=t=>{const d=new Date(t);return [d.getFullYear(),d.getMonth()+1,d.getDate()].join('-');};
const today=(rows,now)=>rows.filter(e=>day(e.when||e.at||0)===day(now));

const stamp=e=>Number(e?.when||e?.at||0);
const independent=e=>(e.passed===true||e.correct===true)&&!e.assisted;
function latestBy(rows,key){const latest=new Map();for(const row of rows)if(!latest.has(key(row))||stamp(row)>stamp(latest.get(key(row))))latest.set(key(row),row);return [...latest.values()];}
function continuity(context,now=Date.now()){
 const training=context.training||{},candidates=[];
 for(const row of context.assessmentRows||[]){
  if(row.status==='repair'&&row.latest)candidates.push({kind:'assessment',family:row.id||row.family,at:stamp(row.latest),title:row.skill||row.title,reason:row.latest.assisted?'上次需要提示；換一題，檢查能否獨立解釋。':'上次仍有推理步驟未通過；先用一個新情境修正。'});
 }
 for(const row of latestBy(training.history||[],x=>x.id))if(!independent(row))candidates.push({kind:'resume',questionId:row.id,at:stamp(row),title:row.skill||'閱讀練習',reason:row.assisted?'上次使用了提示；先不看解答，再說明一次。':'上次的答案仍有錯誤；先補上漏掉的條件。'});
 for(const row of latestBy(training.workHistory||[],x=>x.id))if(!independent(row))candidates.push({kind:'work',workId:row.id,at:stamp(row),title:context.workTitles?.[row.id]||'工程實作',reason:row.assisted?'上次參考了提示；用自己的版本重跑測試。':'上次仍有案例未通過；從失敗輸入接著修。'});
 const active=(context.dialogue?.sessions||[]).find(x=>x.id===context.dialogue?.active);
 if(active&&!active.completedAt&&(active.draft?.trim()||active.turns?.some(t=>t.role==='user'))){
  const prompt=[...(active.turns||[])].reverse().find(t=>t.role==='assistant')?.content;
  candidates.push({kind:'reflection',at:active.updatedAt||active.startedAt,title:'未完成的技術推理',reason:prompt?String(prompt).replace(/\s+/g,' ').slice(0,110):'上次的草稿已保留，接著說明你的推理與下一個驗證。'});
 }
 const row=candidates.filter(x=>x.at>0&&x.at<=now).sort((a,b)=>b.at-a.at)[0];
 if(!row)return null;
 return {...row,label:day(row.at)===day(now)?'剛才':day(row.at)===day(now-DAY)?'昨天':'上次'};
}
function weeklyChanges(context,now=Date.now()){
 const start=now-7*DAY,recent=e=>stamp(e)>start&&stamp(e)<=now,changes=[];
 const attempts=[...(context.assessment?.attempts||[])].filter(e=>stamp(e)<=now).sort((a,b)=>stamp(a)-stamp(b)),seen=new Set(),fresh=[];
 for(const e of attempts){const key=e.family+':'+(context.assessmentCases?.[e.family+':'+e.seed]??e.seed);if(seen.has(key))continue;seen.add(key);fresh.push(e);}
 const names=Object.fromEntries((context.assessmentRows||[]).map(r=>[r.id||r.family,r.skill||r.title||r.family]));
 const variants=fresh.filter(e=>recent(e)&&independent(e));
 for(const family of new Set(variants.map(e=>e.family))){
  const rows=fresh.filter(e=>e.family===family),first=rows.find(independent);
  if(first&&recent(first))changes.push({kind:'skill',at:stamp(first),title:(names[family]||family)+' · '+(rows.some(e=>stamp(e)<stamp(first)&&!independent(e))?'從需要補強到首次獨立通過':'首次獨立通過新題'),href:'#skill-assessment'});
 }
 for(const row of context.assessmentRows||[])if(row.retained&&row.lastAt>start&&!(context.retainedBefore||[]).includes(row.id||row.family))changes.push({kind:'retained',at:row.lastAt,title:(row.skill||row.title)+' · 間隔複驗通過',href:'#skill-assessment'});
 const work=context.training?.workHistory||[];
 const firstWork=[];
 for(const id of new Set(work.map(e=>e.id))){
  const rows=work.filter(e=>e.id===id&&independent(e)&&stamp(e)<=now).sort((a,b)=>stamp(a)-stamp(b));
  if(rows[0]&&recent(rows[0]))firstWork.push({kind:'work',at:stamp(rows[0]),workId:id,title:(context.workTitles?.[id]||id)+' · 首次獨立通過'});
 }
 changes.push(...firstWork);
 const submissions=latestBy((context.professional||[]).filter(e=>['professional-submission','career-submission'].includes(e.kind)&&recent(e)),e=>e.id);
 for(const row of submissions)changes.push({kind:row.kind,at:stamp(row),title:row.title+' · 送出版本 '+row.revision,href:row.href||'#professional-practice',stage:row.stage});
 const milestones=latestBy((context.professional||[]).filter(e=>recent(e)&&!['professional-submission','career-submission'].includes(e.kind)&&e.title),e=>e.id);
 for(const row of milestones){const label=row.label||(row.kind==='professional-revalidation'?(row.assisted?'參考提示複驗':'自主複驗'):'');changes.push({kind:row.kind,at:stamp(row),title:row.title+(label?' · '+label:''),href:row.href||'#professional-practice',stage:row.stage});}
 return {variants:variants.length,firstWorks:firstWork.length,submissions:submissions.length,revalidations:milestones.filter(e=>e.kind==='professional-revalidation').length,changes:changes.sort((a,b)=>b.at-a.at)};
}

function derive(context,now=Date.now()){
  const training=context.training||{},assessment=context.assessment||{},minutes=Number(training.settings?.minutes)||15;
  const practice=today([...(training.history||[]),...(assessment.attempts||[])],now);
  const work=today([...(training.workHistory||[]),...(context.engineering||[]),...(context.professional||[])],now);
  const recall=today(context.reflections||[],now);
  const ongoing=training.session&&training.session.cursor<training.session.ids.length;
  const assessmentOngoing=!!context.assessmentInProgress;
  const legacyReview=!ongoing&&!assessmentOngoing&&(context.legacyDue>0||context.followup);
  const attempts=assessment.attempts||[];
  const goal=context.goal;
  const due=context.due||0;
  const continued=continuity(context,now);
  const repair=context.repair||0;
  const review={id:'review',kind:ongoing||legacyReview?'resume':'assessment',title:ongoing?'接續未完成的練習':assessmentOngoing?'接續上次的能力診斷':legacyReview?(context.followup?.question?.skill||'複習到期的閱讀題'):!attempts.length?'建立能力起點':due?'複驗到期的觀念':repair?'補強最近的弱項':'換情境，獨立解一次',minutes:minutes===5?5:minutes===15?5:8,done:!ongoing&&!assessmentOngoing&&!legacyReview&&practice.length>0,reason:ongoing||assessmentOngoing?'答案、提示與草稿已保留，從上次停下的位置繼續。':legacyReview?'先處理上次未解開的觀念，再進入今天的工程作品。':!attempts.length?'用新題觀察推理步驟，先留下基準。':due?'距離上次練習已有間隔，換一組數字與條件再驗證。':repair?'從最近答錯或看過提示的題型開始。':'保留原理、改變條件，檢查能否轉用。'};
  if(continued?.kind==='assessment'&&!ongoing&&!assessmentOngoing&&!legacyReview){review.family=continued.family;review.title='補強：'+continued.title;review.reason=continued.reason;}
  const application={id:'build',kind:goal?'goal':'work',title:goal?.title||goal?.label||'推進一項工程作品',minutes:minutes===15?10:17,done:work.length>0&&!['practice','draft','revise','review'].includes(goal?.kind),reason:goal?.reason||'留下程式、測試結果或一份可重現的決策證據。'};
  const reflection={id:'explain',kind:'reflection',title:'用自己的話說明取捨',minutes:5,done:recall.length>0,reason:'用條件、反例與測量結果說明今天的解法。'};
  let steps=minutes===5?[review]:minutes===15?[review,application]:[review,application,reflection];
  // An explicitly selected career goal keeps its promised primary destination.
  if(goal&&!application.done&&(goal.assessment||(!ongoing&&!assessmentOngoing&&!legacyReview))){steps=minutes===5?[{...application,minutes:5}]:[application,review,...(minutes===30?[reflection]:[])];}
  const next=steps.find(s=>!s.done)||null;
  return {minutes,steps,next,complete:!next,completed:steps.filter(s=>s.done).length,practice:practice.length,work:work.length,continuity:continued};
}
function answerStats(history){const attempts=history.length,independent=history.filter(e=>(e.correct===true||e.passed===true)&&!e.assisted).length;return {attempts,independent,rate:attempts?Math.round(independent/attempts*100):null};}
function weekly(history,now=Date.now()){
  const rows=[];
  for(let n=3;n>=0;n--){const end=now-n*7*DAY,start=end-7*DAY;const sample=history.filter(e=>(e.when||e.at)>start&&(e.when||e.at)<=end);rows.push({label:n?`${n+1} 週前`:'最近 7 天',...answerStats(sample)});}
  return rows;
}
function mount(options){
  const doc=document,course=options.course;
  const node=(tag,text,cls)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
  const read=key=>{try{return JSON.parse(localStorage.getItem(key)||'null');}catch(_){return null;}};
  let current=null;
  function context(){
    const training=options.training(),assessment=window.SkillAssessment?.snapshot?.()||{};
    const chosen=window.GrowthPath?.goalWork?.(training),profile=window.GrowthPath?.snapshot?.();
    const goal=chosen?{...chosen,title:chosen.assessment?chosen.label:(["Junior","Mid-level","Senior","Staff","Principal"][profile?.level||0]+' · '+(chosen.label||chosen.title))}:null;
    const summary=window.SkillAssessment?.summary?.()||{};
    const reflections=[];
    for(const row of Object.values(window.RecallPractice?.snapshot?.().lessons||{}))for(const r of row.reviews||[])reflections.push(r);
    for(const session of window.StudyDialogue?.snapshot?.().sessions||[])if(session.completedAt)reflections.push({when:session.completedAt});
    const professional=[...(window.ProfessionalPractice?.activities?.()||[]),...(window.CareerTraining?.activities?.()||[])];
    const previousAt=Date.now()-7*DAY,previous=window.CourseSkillAssessment?.summary?.({...assessment,course,attempts:(assessment.attempts||[]).filter(e=>stamp(e)<=previousAt)},previousAt);
    const workTitles=Object.fromEntries((window.LearningPath?.catalogue?.()||[]).map(row=>[row.id,row.title]));
    const assessmentCases=Object.fromEntries((assessment.attempts||[]).map(e=>[e.family+':'+e.seed,window.CourseSkillAssessment?.generate?.(course,e.family,e.seed).context??e.seed]));
    const assessmentRows=summary.rows||[],retainedBefore=(previous?.rows||[]).filter(r=>r.retained).map(r=>r.id||r.family),dialogue=window.StudyDialogue?.snapshot?.();
    return {training,assessment,assessmentRows,assessmentCases,retainedBefore,workTitles,dialogue,goal,assessmentInProgress:summary.inProgress,legacyDue:window.TrainingCore.summary(window.CoursePractice.questions.filter(q=>window.TrainingCore.matchesTrack(q,course,training.settings.track)),training,Date.now()).due,followup:window.GrowthPath?.next?.(training),due:summary.due||0,repair:summary.repair||summary.weak||0,engineering:window.EngineeringPath?.activities?.()||[],professional,reflections};
  }
  function act(step){
    if(!step){location.hash='learning-progress';return;}
    if(step.kind==='assessment'){options.openAssessment({minutes:step.minutes<=5?5:15,...(step.family?{family:step.family}:{})});return;}
    if(step.kind==='resume'&&step.questionId&&window.CourseTraining?.startQuestions){window.CourseTraining.startQuestions([step.questionId]);return;}
    if(step.kind==='goal'||step.kind==='resume'){options.legacyStart();return;}
    if(step.kind==='reflection'){window.StudyDialogue?.open?.();location.hash='study-dialogue';return;}
    if(step.workId){options.openWork(step.workId);return;}
    const next=window.TrainingCore.recommendWork(window.LearningPath?.catalogue?.()||[],options.training(),window.CoursePractice.questions);
    if(next)options.openWork(next.id);else location.hash='professional-practice';
  }
  function render(){
    current=derive(context());
    const title=doc.getElementById('training-plan-title'),copy=doc.getElementById('training-plan-copy'),start=doc.getElementById('training-start'),goalAction=start.textContent,legacyTitle=title.textContent,legacyCopy=copy.textContent;
    title.textContent=current.complete?'今天已留下新的學習證據':current.next.kind==='resume'?legacyTitle:current.next.title;
    copy.textContent=current.complete?`已完成 ${current.completed} 個環節。下次回來會接著未完成的作品與到期複驗。`:current.next.kind==='resume'?legacyCopy:current.next.reason;
    if(current.continuity){const item=current.continuity,link=node('button',item.label+'卡在「'+item.title+'」','daily-continuity');link.type='button';link.addEventListener('click',()=>act({...item,minutes:5}));copy.append(doc.createTextNode(' '),link);}
    const diagnostic=doc.getElementById('training-diagnostic');if(diagnostic){diagnostic.hidden=current.next?.kind==='assessment';diagnostic.textContent=(context().assessment.attempts||[]).length?'能力複驗':'先做能力診斷';}
    start.textContent=current.complete?'查看今天的進展':current.next.kind==='assessment'?'開始能力診斷':['resume','goal'].includes(current.next.kind)?goalAction:current.next.kind==='reflection'?'開始口頭推理':'開始今天的實作';
    let sequence=doc.getElementById('daily-sequence');
    if(!sequence){sequence=node('ol',undefined,'daily-sequence');sequence.id='daily-sequence';sequence.setAttribute('aria-label','今天的學習安排');copy.after(sequence);}
    sequence.replaceChildren(...current.steps.map((step,index)=>{const li=node('li');const b=node('button',`${step.done?'✓':String(index+1).padStart(2,'0')}  ${step.title}`);b.type='button';b.className=step.done?'daily-step is-done':'daily-step';b.dataset.dailyKind=step.kind;b.dataset.dailyFamily=step.family||'';b.dataset.dailyWork=step.workId||'';b.dataset.dailyQuestion=step.questionId||'';b.append(node('span',`本次 ${step.minutes} 分鐘`));b.addEventListener('click',()=>act(step));li.append(b);return li;}));
    const home=doc.querySelector('.hero-actions .home-daily');if(home)home.textContent=current.complete?'查看今天的進展':'今天的練習 · '+current.minutes+' 分鐘';
    return current;
  }
  function progress(container){
    let section=doc.getElementById('learning-retention');
    if(!section){section=node('section',undefined,'learning-retention');section.id='learning-retention';container.querySelector('#training-evidence-title')?.before(section);}
    const data=context(),history=[...(data.training.history||[]),...(data.assessment.attempts||[])],table=node('table');
    const caption=node('caption','最近四週作答（閱讀題庫＋能力診斷）');table.append(caption);const head=node('thead'),header=node('tr');for(const text of ['期間','作答次數','獨立答對']){const th=node('th',text);th.scope='col';header.append(th);}head.append(header);const body=node('tbody');
    for(const row of weekly(history)){const tr=node('tr');tr.append(node('td',row.label),node('td',String(row.attempts)),node('td',row.rate===null?'尚無作答':`${row.independent} 次 · ${row.rate}%`));body.append(tr);}table.append(head,body);
    const changes=weeklyChanges(data),totals=[changes.variants?`${changes.variants} 個新變體獨立通過`:'',changes.firstWorks?`${changes.firstWorks} 項實作首次獨立通過`:'',changes.submissions?`送出 ${changes.submissions} 個作品版本`:'',changes.revalidations?`${changes.revalidations} 次作品複驗`:''].filter(Boolean);
    const intro=totals.length?'最近 7 天：'+totals.join('；')+'。':changes.changes.length?'最近 7 天已留下以下證據。':'完成一次新題診斷或送出作品後，這裡會顯示本週的具體變化。';
    section.replaceChildren(node('h3','這週有什麼改變'),node('p',intro));
    const evidence=node('ul',undefined,'weekly-changes');
    for(const change of changes.changes.slice(0,5)){const li=node('li'),a=node(change.workId?'button':'a',change.title);if(change.workId){a.type='button';a.className='daily-continuity';a.onclick=()=>options.openWork(change.workId);}else{a.href=change.href;if(change.stage)a.onclick=e=>{e.preventDefault();if(change.kind==='career-submission')window.CareerTraining?.open?.(change.stage);else window.ProfessionalPractice?.open?.(change.stage);location.hash=change.href;};}evidence.append(li);li.append(a);}
    if(evidence.children.length)section.append(evidence);
    const record=node('details'),toggle=node('summary','查看四週作答紀錄');record.append(toggle,table);section.append(record);
    const list=node('div',undefined,'learning-evidence-links');
    for(const [code,label] of [['dsa','演算法'],['sd','系統設計']]){
      const saved=code===course?data.assessment:read(code+'-skill-assessment-v1');
      const attempts=saved?.attempts||[],families=new Set(attempts.map(a=>a.family)).size;
      const a=node('a',saved?`${label} · ${families} 個題型已有診斷`:`${label}能力診斷`);a.href=code===course?'#skill-assessment':`../${code==='dsa'?'data-structures-algorithms-notes':'system-design-notes'}/index.html#skill-assessment`;list.append(a);
    }
    section.append(list);const a=node('a','整理可供面試與技術評審的作品');a.href='#professional-practice';section.append(a);
  }
  return {render,progress,start:()=>act(derive(context()).next),snapshot:()=>current};
}
return {derive,weekly,answerStats,continuity,weeklyChanges,mount};
});
