/* Adaptive next steps and a portable, two-course evidence portfolio. */
(function(root,factory){const api=factory(typeof module==='object'&&module.exports?require('./engineering-path.js'):root.EngineeringReview);if(typeof module==='object'&&module.exports)module.exports=api;if(root&&root.document)root.GrowthPath=api.mountApp(root,root.GrowthData);})(typeof window==='undefined'?null:window,function(review){
'use strict';
const DAY=86400000,copy=x=>JSON.parse(JSON.stringify(x));
const unique=items=>items.filter((item,i)=>items.findIndex(x=>JSON.stringify(x)===JSON.stringify(item))===i);
function initial(course){return {version:1,course,role:'swe',level:0,goalAt:0,reports:[]};}
function restore(value,course){const d=value||{};return {version:1,course,role:['swe','ml','research'].includes(d.role)?d.role:'swe',level:Number.isInteger(d.level)&&d.level>=0&&d.level<5?d.level:0,goalAt:Number(d.goalAt)||0,reports:Array.isArray(d.reports)?d.reports.filter(r=>r&&r.format==='course-capstone-result'&&r.course===course):[]};}
function merge(a,b,course){const x=restore(a,course),y=restore(b,course);return {...(y.goalAt>x.goalAt?y:x),reports:unique([...x.reports,...y.reports])};}
function followup(state,questions,mapping,now=Date.now()){
 const byId=new Map(questions.map(q=>[q.id,q]));
 const latest=new Map();for(const h of state.history||[])if(byId.has(h.id)&&(!h.correct||h.assisted))latest.set(h.id,h);
 const failures=[...latest.values()].sort((a,b)=>(b.confidence==='sure')-(a.confidence==='sure')||b.when-a.when);
 for(const event of failures){
  const origin=byId.get(event.id);
  const specific=(mapping[origin.id]||[]).map(id=>byId.get(id)).filter(Boolean);
  const related=questions.filter(q=>q.id!==origin.id&&q.skill===origin.skill);
  const options=[...new Map([...specific,...related].map(q=>[q.id,q])).values()];
  if(!options.length)continue;
  const after=(state.history||[]).filter(h=>h.when>event.when&&options.some(q=>q.id===h.id));
  const success=after.filter(h=>h.correct&&!h.assisted).sort((a,b)=>a.when-b.when);
  if(success.length&&now-success.at(-1).when<7*DAY)continue;
  const used=new Set(after.map(h=>h.id));
  const question=options.find(q=>!used.has(q.id));
  if(!question)continue;
  const source=origin.type==='choice'?origin.choices?.[Number(event.answer)]?.feedback:origin.explanation;
  return {origin,question,delayed:success.length>0,assisted:!!event.assisted,feedback:source||origin.explanation||origin.hint};
 }
 return null;
}
function trends(training,now=Date.now()){
 const history=training?.history||[];
 const range=(from,to)=>{const events=history.filter(h=>h.when>=from&&h.when<to);return {attempts:events.length,independent:events.filter(h=>h.correct&&!h.assisted).length,skills:new Set(events.filter(h=>h.correct&&!h.assisted).map(h=>h.skill)).size};};
 const current=range(now-7*DAY,now+1),previous=range(now-14*DAY,now-7*DAY);
 const cards=Object.values(training?.cards||{}), work=Object.values(training?.work||{});
 return {current,previous,retained:cards.filter(c=>c.stage>=3&&c.lastScore===1).length,practiced:cards.filter(c=>c.attempts).length,independentWork:work.filter(w=>w.passed&&!w.assisted).length};
}
function checkpointStatus(row,definition){
 if(!row?.artifact?.trim())return {label:'尚未開始',kind:'new'};
 const evidence=review.reviewEvidence(row,definition),current=evidence.current;
 if(current?.verdict==='revise')return {label:'請依回饋修訂',kind:'revise',reviewer:current.reviewer};
 if(current?.verdict==='ready')return {label:evidence.ready?'這份作品通過評審':'歷史回饋已保留 · 待補逐項評審',kind:evidence.ready?'reviewed':'submitted',reviewer:current.reviewer,needsRubric:!evidence.ready};
 return {label:row.completedAt?'作品待評審':'作品草稿',kind:row.completedAt?'submitted':'draft'};
}
function soloCompletedAt(row){return Math.max(0,...(row?.practice?.attempts||[]).filter(a=>a.solo?.version===1&&a.solo.stage==='complete'&&Number.isFinite(a.at)).map(a=>a.at));}
function principalNext(goal,data,lookup){
 if(goal.level!==4)return null;
 const units=data.advancedFor(goal.role,goal.level).flatMap(track=>track.units);
 return units.find(unit=>{const row=lookup(unit),kind=checkpointStatus(row).kind;return kind==='revise'||(!soloCompletedAt(row)&&['new','draft'].includes(kind));})||null;
}
function projectStatus(checkpoints,expected){
 const ids=expected||[],rows=ids.map(id=>checkpointStatus(checkpoints?.[id]));
 const reviewed=rows.filter(r=>r.kind==='reviewed').length,submitted=rows.filter(r=>r.kind==='submitted').length;
 if(!ids.length)return {label:'尚未開始',kind:'new',reviewed:0,total:0};
 const kind=reviewed===ids.length?'reviewed':rows.some(r=>r.kind==='revise')?'revise':rows.some(r=>r.kind==='draft')?'draft':submitted?'submitted':reviewed?'partial':'new';
 return {label:reviewed+' / '+ids.length+' 份作品通過評審'+(submitted?' · '+submitted+' 份待評審':''),kind,reviewed,total:ids.length};
}
function courseProjects(snapshots,course){
 const projects={};
 for(const b of snapshots||[])for(const [id,p]of Object.entries(b.storage?.[course+'-engineering-path-v1']?.projects||{})){
  const target=projects[id] ||= {checkpoints:{}};
  for(const [step,row]of Object.entries(p.checkpoints||{})){
   const old=target.checkpoints[step],latest=!old||(row.updatedAt||0)>=(old.updatedAt||0)?row:old;
   const combined={...copy(latest),feedback:unique([...(old?.feedback||[]),...(row.feedback||[])]),revisits:unique([...(old?.revisits||[]),...(row.revisits||[])])};
   const practice=!old||(row.practiceAt||0)>=(old.practiceAt||0)?row:old;
   if(practice.practice!==undefined){combined.practice=copy(practice.practice);combined.practiceAt=practice.practiceAt||0;}
   target.checkpoints[step]=combined;
  }
 }
 return projects;
}
function goalUnits(goal,data,stepsFor=(course,project)=>data.projectSteps?.[course]?.[project]||[]){
 const expand=t=>t.step?[t]:stepsFor(t.course,t.project).map(step=>({...t,step:step.id,label:t.label+' · '+step.title}));
 const stage=data.stages(goal.role)[goal.level],tracks=data.advancedFor(goal.role,goal.level);
 const selected=stage.tasks.flatMap(expand),leadership=tracks.find(t=>t.id==='leadership')?.units||[];
 let ordered=selected;
 if(goal.level===4){
  const technical=selected.filter(t=>t.project!=='capstone-principal-leadership');ordered=[];
  for(let i=0;i<Math.max(leadership.length,technical.length);i++){if(leadership[i])ordered.push(leadership[i]);if(technical[i])ordered.push(technical[i]);}
 }
 ordered=[...ordered,...tracks.flatMap(track=>track.units)];
 const seen=new Set();
 return ordered.filter(t=>{const id=t.course+'/'+t.project+'/'+t.step;if(seen.has(id))return false;seen.add(id);return true;});
}
function activePractice(row){
 const p=row?.practice;
 return !!p&&['proposal','revision'].includes(p.phase)&&(row.practiceAt||0)>=(row.completedAt||0)&&
  ((p.choice!==undefined&&p.choice!==null&&String(p.choice).trim()!=='')||!!p.message?.trim()||!!p.revision?.trim());
}
function goalNext(goal,data,lookup,now=Date.now(),stepsFor){
 const rows=goalUnits(goal,data,stepsFor).map((unit,index)=>({unit,index,row:lookup(unit),status:checkpointStatus(lookup(unit))}));
 const rank=x=>activePractice(x.row)?-1:x.status.kind==='revise'?0:soloCompletedAt(x.row)?(now-soloCompletedAt(x.row)>=7*DAY?1:4):x.row?.completedAt&&x.row?.dueAt&&x.row.dueAt<=now?1:x.status.kind==='draft'?2:x.status.kind==='new'?3:4;
 const chosen=rows.filter(x=>rank(x)<4).sort((a,b)=>rank(a)-rank(b)||(rank(a)===-1?(b.row.practiceAt||0)-(a.row.practiceAt||0):rank(a)===1?(a.row?.dueAt||soloCompletedAt(a.row)+7*DAY)-(b.row?.dueAt||soloCompletedAt(b.row)+7*DAY):rank(a)===2?(b.row.updatedAt||0)-(a.row.updatedAt||0):a.index-b.index))[0];
 if(!chosen)return null;
 const kind=rank(chosen)===-1?'practice':rank(chosen)===1?'review':chosen.status.kind;
 const reason={practice:'接著完成上次的對話與修訂。',revise:'挑一則評審意見，把設計與驗證一起補齊。',review:'隔了一週，試著換個條件重述你的取捨，再回顧這份作品。',draft:'接著完成上次的草稿，補上還沒驗證的假設。',new:'從這份交付開始，把想法做成能拿出來討論的作品。'}[kind];
 return {...chosen.unit,kind,reason};
}
function trackProgress(track,lookup){
 const rows=track.units.map(unit=>({unit,status:checkpointStatus(lookup(unit)),solo:!!soloCompletedAt(lookup(unit))}));
 return {solo:rows.filter(row=>row.solo).length,total:rows.length,reviewed:rows.filter(row=>row.status.kind==='reviewed').length,submitted:rows.filter(row=>row.status.kind==='submitted').length,rows};
}
function readPassport(packet){
 if(packet?.format!=='course-learning-passport'||packet.version!==1||!packet.courses||typeof packet.courses!=='object')throw new Error('請選擇「兩課學習護照」匯出的 JSON 檔案。');
 const courses={};
 for(const course of ['dsa','sd']){const bundles=packet.courses[course]||[];if(!Array.isArray(bundles))throw new Error('課程進度的格式有誤。');courses[course]=bundles.map(bundle=>{
  if(bundle?.format!=='course-learning-progress'||bundle.course!==course||bundle.version!==1||!bundle.training||bundle.training.course!==course)throw new Error('課程進度與課程名稱不一致。');return copy(bundle);
 });}
 if(!courses.dsa.length&&!courses.sd.length)throw new Error('這份護照裡還沒有課程進度。');
 return {format:'course-learning-passport',version:1,courses,goal:packet.goal||{}};
}
function releaseSummary(report){
 const action=report.decision?.action,labels={deploy:'符合發布條件',hold:'繼續觀察',reject:'停止發布'};
 if(!labels[action])return '';
 const simple={'critical-failure':'關鍵失敗案例還沒解決','uncertain-quality':'整體改善區間包含零','small-gain':'改善幅度低於目標',latency:'延遲超過門檻',cost:'成本超過門檻'};
 const prefix={'missing-slice':'缺少必要切片','slice-regression':'切片品質退步','uncertain-slice':'切片改善仍不確定'};
 const reasons=(report.decision.reasons||[]).map(reason=>{const [kind,...rest]=reason.split(':');return simple[reason]||(prefix[kind]?prefix[kind]+'：'+rest.join(':'):reason);});
 return '發布決策：'+labels[action]+(reasons.length?'。'+reasons.join('；'):'');
}
function parseReport(value,course){
 const projects=course==='dsa'?['mixed-systems','autograd-engine']:['research-stack','reliable-worker','principal-strategy','principal-leadership','inference-engine','parallel-training','research-reproduction','post-training'];
 if(value?.format!=='course-capstone-result'||value.version!==1||value.course!==course||!projects.includes(value.project)||typeof value.implementation!=='string'||!value.implementation.trim()||typeof value.passed!=='boolean'||!Array.isArray(value.checks)||!value.checks.length||value.checks.some(c=>typeof c.name!=='string'||typeof c.passed!=='boolean'))throw new Error('請匯入本課程專案用 --report 產生的測試結果檔案。');
 if(value.passed!==value.checks.every(c=>c.passed))throw new Error('總結果與個別測試結果不一致。');
 if(value.project==='post-training'&&Object.prototype.hasOwnProperty.call(value,'release_ready')&&(typeof value.release_ready!=='boolean'||!['deploy','hold','reject'].includes(value.decision?.action)||!Array.isArray(value.decision.reasons)||value.decision.reasons.some(r=>typeof r!=='string')||value.release_ready!==(value.decision.action==='deploy')))throw new Error('發布結論與發布條件不一致。');
 return copy(value);
}
function mountApp(win,data){
 const doc=win.document,course=win.CoursePractice.course,key=course+'-growth-path-v1',passportKey=course+'-learning-passport-v1';
 let state=initial(course),foreign={dsa:[],sd:[]},progressNotice='',reportsOpen=false;
 try{state=restore(JSON.parse(win.localStorage.getItem(key)),course);const v=JSON.parse(win.localStorage.getItem(passportKey));if(v)foreign=readPassport(v).courses;}catch(_){}
 const initialUrl=new win.URL(win.location.href),incomingRole=initialUrl.searchParams.get('goalRole'),incomingLevel=initialUrl.searchParams.get('goalLevel'),incomingAt=Number(initialUrl.searchParams.get('goalAt'));
 if(data.roles.some(r=>r.id===incomingRole)&&/^[0-4]$/.test(incomingLevel||'')&&incomingAt>state.goalAt){
  state={...state,role:incomingRole,level:Number(incomingLevel),goalAt:incomingAt};
  try{win.localStorage.setItem(key,JSON.stringify(state));}catch(_){}
 }
 function carryGoal(url){
  if(state.goalAt){url.searchParams.set('goalRole',state.role);url.searchParams.set('goalLevel',String(state.level));url.searchParams.set('goalAt',String(state.goalAt));}
  return url;
 }
 doc.addEventListener('click',e=>{
  const a=e.target.closest?.('a[href]');if(!a||!state.goalAt)return;
  const url=new win.URL(a.href,win.location.href);
  const sibling=course==='dsa'?'/system-design-notes/index.html':'/data-structures-algorithms-notes/index.html';
  if(url.origin===win.location.origin&&url.pathname.replace('/course/index.html', '/index.html').endsWith(sibling))a.href=carryGoal(url).href;
 });
 const el=(tag,text,cls)=>{const n=doc.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
 const link=(text,href)=>{const a=el('a',text);a.href=href;return a;};
 const btn=(text,fn)=>{const b=el('button',text,'small-button');b.type='button';b.onclick=fn;return b;};
 const label=(text,input)=>{const l=el('label',text);if(input.type==='checkbox'){l.className='growth-toggle';l.prepend(input);}else l.append(input);return l;};
 function showProgressNotice(message){progressNotice=message;const output=doc.getElementById('growth-status');if(output)output.textContent=message;}
 function save(){try{state=merge(JSON.parse(win.localStorage.getItem(key)),state,course);win.localStorage.setItem(key,JSON.stringify(state));win.dispatchEvent(new win.CustomEvent('course:saved'));return true;}catch(_){showProgressNotice('這次變更先暫存在本頁，記得匯出學習護照保存。');return false;}}
 function choose(role,level){state.role=role;state.level=level;state.goalAt=Math.max(Date.now(),state.goalAt+1);save();}
 function bundles(){const result=copy(foreign);result[course]=[win.CourseTraining.buildBundle()];return result;}
 function latest(courseId){return [...(bundles()[courseId]||[])].sort((a,b)=>Date.parse(b.exportedAt)-Date.parse(a.exportedAt))[0];}
 function projectState(courseId,project){return courseProjects(bundles()[courseId],courseId)[project]||{checkpoints:{}};}
 function stepsFor(courseId,project){
  if(courseId===course){const local=win.EngineeringData?.modules.find(m=>m.id===project);if(local)return local.checkpoints;}
  for(const b of [...(bundles()[courseId]||[])].sort((a,b)=>Date.parse(b.exportedAt)-Date.parse(a.exportedAt)))if(Array.isArray(b.inventory?.[project]))return b.inventory[project];
  return data.projectSteps?.[courseId]?.[project]||[];
 }
 function reviewDefinition(unit){
  if(unit.course===course){const m=win.EngineeringData?.modules.find(m=>m.id===unit.project),c=m?.checkpoints.find(c=>c.id===unit.step);if(c)return {...c,reviewChallenges:c.reviewChallenges||m.reviewChallenges||[]};}
  return stepsFor(unit.course,unit.project).find(step=>step.id===unit.step);
 }
 function stageEvidence(){
  const all=bundles(),reports={};
  for(const c of ['dsa','sd'])reports[c]=unique((all[c]||[]).flatMap(b=>b.storage?.[c+'-growth-path-v1']?.reports||[]));
  return win.TrainingEvidence.stageEvidence(state,data,t=>projectState(t.course,t.project).checkpoints[t.step],(row,unit)=>checkpointStatus(row,reviewDefinition(unit)),reports);
 }
 function stageBrief(){return win.TrainingEvidence.brief(state,data,stageEvidence());}
 function taskStatus(t){const p=projectState(t.course,t.project);return t.step?checkpointStatus(p.checkpoints[t.step],reviewDefinition(t)):projectStatus(p.checkpoints,stepsFor(t.course,t.project).map(c=>c.id));}
 function projectLink(t){const base=t.course===course?'':t.course==='dsa'?'../data-structures-algorithms-notes/index.html':'../system-design-notes/index.html';const params=new URLSearchParams({project:t.project,projectTab:'learn'});if(t.step){params.set('projectTab','build');params.set('projectStep',t.step);}if(t.course!==course&&state.goalAt){params.set('goalRole',state.role);params.set('goalLevel',String(state.level));params.set('goalAt',String(state.goalAt));}const a=link(t.label,base+'?'+params+'#engineering-path');if(t.course===course)a.onclick=e=>{e.preventDefault();win.EngineeringPath.open(t.project,t.step?'build':'learn',t.step);};return a;}
 function prerequisiteLink(t){
  const base=t.course===course?'':t.course==='dsa'?'../data-structures-algorithms-notes/index.html':'../system-design-notes/index.html';
  const href=t.topic?base+'#'+t.topic:base+'?'+new URLSearchParams({project:t.project,projectTab:'learn',projectLesson:t.lesson})+'#engineering-path';
  const a=link(t.label,href);a.dataset.growthPrerequisite=t.topic||t.lesson;a.dataset.galleryKey=t.cover;
  if(t.project&&t.course===course)a.onclick=e=>{if(e.button||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;e.preventDefault();win.EngineeringPath.open(t.project,'learn',null,null,t.lesson);};
  return a;
 }
 function openPassport(){const focus=()=>{const target=doc.getElementById('growth-passport');if(target){target.tabIndex=-1;target.scrollIntoView({block:'start'});target.focus({preventScroll:true});}};if(win.location.hash==='#learning-progress'){win.CourseTraining.route(doc.getElementById('learning-progress'),null);win.requestAnimationFrame(focus);}else{win.addEventListener('hashchange',()=>win.requestAnimationFrame(focus),{once:true});win.location.hash='learning-progress';}}
 function mountPath(host,opts){
  const box=el('section',null,'growth-path');box.id='growth-role-path';
  const heading=el('div',null,'growth-heading');heading.append(el('h3','你的工程成長路徑'),el('p','選一個工程目標，從下面的實作作品開始。','training-small'));box.append(heading);
  const selectors=el('div',null,'growth-selectors'),role=el('select'),level=el('select');role.id='growth-role';level.id='growth-level';
  for(const r of data.roles){const o=el('option',r.title);o.value=r.id;role.append(o);}role.value=state.role;
  data.levels.forEach((text,i)=>{const o=el('option',text);o.value=String(i);level.append(o);});level.value=String(state.level);
  const update=()=>{const focused=doc.activeElement?.id;choose(role.value,Number(level.value));const next=make();box.replaceWith(next);if(focused==='growth-role'||focused==='growth-level')doc.getElementById(focused)?.focus({preventScroll:true});};
  role.onchange=update;level.onchange=update;selectors.append(label('工程方向',role),label('練習階段',level));box.append(selectors);
  const stage=data.stages(state.role)[state.level];box.append(el('h4',stage.title),el('p',stage.focus+'。'+stage.scope));
  const list=el('ol',null,'growth-tasks');for(const t of stage.tasks){const li=el('li'),status=taskStatus(t);li.append(projectLink(t),el('span',(t.course==='dsa'?'演算法':'系統設計')+' · '+status.label,'training-small'));list.append(li);}box.append(list);
  const evidence=stageEvidence(),criteria=el('details'),summary=el('summary','階段驗收 · '+evidence.reviewed+' / '+evidence.total+' 份作品'),ul=el('ul');
  criteria.dataset.stageEvidence='true';
  const verdict=el('p',evidence.ready?'作品與評審已完成':'已交付 '+evidence.submitted+' 份，'+evidence.reviewed+' 份通過評審。');verdict.dataset.stageReady=String(evidence.ready);criteria.append(summary,verdict);
  stage.criteria.forEach(s=>ul.append(el('li',s)));criteria.append(ul);
  if(evidence.tests.length){const checks=el('ul',null,'growth-evidence-tests');for(const test of evidence.tests){const li=el('li');li.dataset.evidenceStage=test.stage;li.dataset.evidencePassed=String(test.passed);const info=el('div',null,'growth-evidence-info');info.append(el('span',test.project.replace('capstone-','')+' · '+test.label));const missing=(test.missing||[]).filter(name=>!(test.report?.checks||[]).some(check=>check.name===name));if(test.attempted&&missing.length){const detail=el('details',null,'growth-evidence-missing'),names=el('ul');detail.append(el('summary','缺少 '+missing.length+' 項測試'));for(const name of missing)names.append(el('li',name));detail.append(names);info.append(detail);}li.append(info,el('strong',test.passed?'通過':test.future?'檢查報告日期':test.attempted?'需修正':'待執行'));checks.append(li);}criteria.append(checks,el('p','自己的實作測試：'+evidence.testsPassed+' / '+evidence.tests.length+'。從「我的進展」匯入專案結果。','training-small'));}
  criteria.append(el('p',(evidence.retainedReady?'隔週複驗已完成：':'隔週複驗待完成：')+evidence.revisited+' / '+evidence.total+' 份作品。','training-small'));box.append(criteria);
  const reading=el('details');reading.append(el('summary','需要補的原理'));const refs=el('div',null,'growth-links');
  if(stage.readings){for(const item of stage.readings)refs.append(prerequisiteLink(item));}
  else for(const n of stage.read[course]){const chapter=opts.meta.find(ch=>Number(ch.number)===n);if(chapter)refs.append(link(chapter.short,'#'+chapter.topics[0].id));}
  reading.append(refs);const sources=el('div',null,'growth-links');for(const s of data.sources)sources.append(link(s.title,s.url));reading.append(sources);box.append(reading);
  const actions=el('div',null,'training-actions');const interview=btn('練習技術深談',()=>win.EngineeringPath.open('career','practice'));interview.dataset.growthInterview='true';const passportLink=link('兩課學習護照','#learning-progress');passportLink.onclick=e=>{e.preventDefault();openPassport();};actions.append(interview,passportLink,btn('下載階段任務',()=>download('engineering-stage.md',stageBrief(),'text/markdown')));if(state.level>=3){const a=link('演練跨團隊決策',(course==='sd'?'':'../system-design-notes/index.html')+'#principal-lab');actions.append(a);}box.append(actions);
  const guideTemplate=doc.getElementById('career-specializations-template');
  if(guideTemplate){
   const guide=el('details',null,'growth-specializations'),body=el('div',null,'eng-lesson growth-guide');guide.id='growth-specializations';
   body.append(guideTemplate.content.cloneNode(true));body.querySelector('nav')?.classList.add('growth-links');
   body.addEventListener('click',event=>{
    const anchor=event.target.closest('a[href^="#"]');if(!anchor||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||event.button>0)return;
    const target=body.querySelector(anchor.getAttribute('href'));if(!target)return;
    event.preventDefault();target.tabIndex=-1;target.scrollIntoView({block:'start'});target.focus({preventScroll:true});
   });
   guide.append(el('summary','選擇深入領域'),body);box.append(guide);
  }
  for(const track of data.advancedFor(state.role,state.level)){
   const section=el('details',null,'growth-curriculum');section.dataset.growthTrack=track.id;section.open=track.id==='frontier'?state.role==='research'&&state.level>=2:track.id==='leadership'?state.level>=3:state.level===4;
   const progress=trackProgress(track,unit=>projectState(unit.course,unit.project).checkpoints[unit.step]);
   const summary=el('summary');summary.append(el('strong',track.title),el('span',(track.id==='leadership'?progress.solo+' / '+progress.total+' 題完成獨練 · ':'')+progress.reviewed+' / '+progress.total+' 份作品通過評審','training-small'));section.append(summary);
   const meter=el('progress');meter.max=progress.total;meter.value=progress.reviewed;meter.setAttribute('aria-label',track.title+' 作品評審進度');section.append(meter,el('p',track.description));
   const units=el('ol',null,'growth-curriculum-units');for(const {unit,status,solo}of progress.rows){const row=el('li');row.dataset.curriculumProject=unit.project;row.dataset.curriculumStep=unit.step;row.append(projectLink(unit),el('span',solo&&status.kind==='new'?'獨練完成':status.label,'training-small'));units.append(row);}section.append(units);box.append(section);
  }
  function make(){const temp=el('div');mountPath(temp,opts);return temp.firstElementChild;}
  host.prepend(box);
 }
 function practicePool(training){
  const pool=win.CoursePractice.questions.filter(q=>win.TrainingCore.matchesTrack(q,course,training.settings.track));
  if(!state.goalAt)return pool;
  const chapters=data.stages(state.role)[state.level].read[course],now=Date.now();
  return pool.filter(q=>chapters.includes(Number(q.chapter.slice(-2)))||training.cards[q.id]?.due<=now);
 }
 function goalWork(training){
  const assessment=win.TransferAssessment?.snapshot?.(),active=assessment?.sessions?.[assessment.active];
  if(active&&active.cursor<active.tasks.length)return {course,kind:'practice',assessment:'mixed',label:'混合驗收 · 第 '+(active.cursor+1)+' / '+active.tasks.length+' 題',reason:'接著完成上次的獨立作答，草稿已保留。'};
  const due=win.TransferAssessment?.metrics?.().due||0;
  if(due)return {course,kind:'review',assessment:'mixed',label:'陌生題新變式',reason:due+' 項能力到了重測時間，這次會換一組條件。'};
  if(!state.goalAt)return null;
  const pool=win.CoursePractice.questions.filter(q=>win.TrainingCore.matchesTrack(q,course,training.settings.track));
  if(win.TrainingCore.summary(pool,training,Date.now()).due)return null;
  return goalNext(state,data,unit=>projectState(unit.course,unit.project).checkpoints[unit.step],Date.now(),stepsFor);
 }
 function openGoalWork(unit){
  if(unit.assessment){win.TransferLab.openAssessment(unit.assessment,{startDue:unit.kind==='review'});return;}
  if(unit.course===course)win.EngineeringPath.open(unit.project,'build',unit.step);
  else win.location.href=projectLink(unit).href;
 }
 function daily(opts){
  const pool=opts.data.questions.filter(q=>win.TrainingCore.matchesTrack(q,course,opts.state.settings.track));
  const plan=followup(opts.state,pool,data.followups);
  const ongoing=opts.state.session&&opts.state.session.cursor<opts.state.session.ids.length&&opts.state.session.ids.every(id=>pool.some(q=>q.id===id));
  const candidate=goalWork(opts.state);
  const goal=candidate?.assessment?candidate:!ongoing&&!plan?candidate:null;
  if(goal){
   doc.getElementById('training-plan-title').textContent=data.levels[state.level]+' · '+goal.label;
   doc.getElementById('training-plan-copy').textContent=goal.reason+(opts.state.settings.minutes===5?' 今天先推進一個判斷就好，草稿都會留著。':'');
   doc.getElementById('training-start').textContent=({practice:'繼續',revise:'修訂',review:'回顧',draft:'繼續',new:'開始'}[goal.kind]||'開始')+' '+data.levels[state.level]+' 訓練';
   return goal;
  }
  if(!plan&&!ongoing&&!win.TrainingCore.select(practicePool(opts.state),opts.state,{mode:'daily',track:opts.state.settings.track},Date.now()).length){
   const work=win.TrainingCore.recommendWork(win.LearningPath.catalogue(),opts.state,pool);
   if(work){doc.getElementById('training-plan-title').textContent=work.title;doc.getElementById('training-plan-copy').textContent=work.reason;doc.getElementById('training-start').textContent='開始今天的實作';}
  }
  if(!plan||ongoing)return plan;
  const title=doc.getElementById('training-plan-title'),desc=doc.getElementById('training-plan-copy');
  if(title)title.textContent=plan.delayed?'一週過去了，換個條件再試一次':'把剛才卡住的地方解開';
  if(desc)desc.textContent=plan.origin.skill+'：'+plan.feedback;
  const b=doc.getElementById('training-start');if(b)b.textContent='練一題新情境';
  return plan;
 }
 function next(training){const pool=win.CoursePractice.questions.filter(q=>win.TrainingCore.matchesTrack(q,course,training.settings.track));return followup(training,pool,data.followups);}
 function download(name,content,type){const a=link('',win.URL.createObjectURL(new win.Blob([content],{type})));a.download=name;a.click();setTimeout(()=>win.URL.revokeObjectURL(a.href),1500);}
 function passport(){return {format:'course-learning-passport',version:1,exportedAt:new Date().toISOString(),goal:{role:state.role,level:state.level,minutes:win.CourseTraining.snapshot().settings.minutes},courses:bundles()};}
 function mountProgress(host){
  doc.getElementById('growth-passport')?.remove();const box=el('section',null,'growth-passport');box.id='growth-passport';box.append(el('h3','兩課學習護照'));
  const grid=el('div',null,'growth-course-grid');
  for(const courseId of ['dsa','sd']){const b=latest(courseId),card=el('section'),title=courseId==='dsa'?'資料結構與演算法':'系統設計';card.append(el('h4',title));if(b){const s=trends(b.training);card.append(el('p','閱讀題庫 '+s.practiced+' 題練習 · '+s.retained+' 題間隔複習通過'));const comparison=el('p',null,'training-small');comparison.textContent='本週閱讀題庫獨立答對 '+s.current.independent+' / '+s.current.attempts+' 次；上週 '+s.previous.independent+' / '+s.previous.attempts+' 次。';card.append(comparison);
    const retention=win.TrainingEvidence.retention(b.training),memory=el('div',null,'growth-retention');memory.dataset.retention=courseId;
    for(const [name,check] of [['間隔 7 天',retention.week],['間隔 28 天',retention.month]])memory.append(el('p',name+'獨立重做 '+check.passed+' / '+check.tested+' 題'+(check.due.length?' · '+check.due.length+' 題待驗收':check.eligible?'':' · 尚未到期'),'training-small'));
    memory.append(el('p',retention.transferredSkills+' 項技能已在不同題目獨立解出。','training-small'));
    const due=[...new Set([...retention.month.due,...retention.week.due])];
    if(courseId===course&&due.length)memory.append(btn('閉卷重做到期題',()=>win.CourseTraining.startQuestions(due,'lesson')));
    card.append(memory);if(courseId!==course)card.append(el('p','匯入於 '+new Date(b.exportedAt).toLocaleString('zh-TW'),'training-small'));}else card.append(el('p','匯出另一套教材的護照，就能帶回來一起合併。','training-small'));if(courseId!==course)card.append(link('開啟這套教材的進展',(courseId==='dsa'?'../data-structures-algorithms-notes/index.html':'../system-design-notes/index.html')+'#learning-progress'));grid.append(card);}box.append(grid);
  const actions=el('div',null,'training-actions'),output=el('p');output.id='growth-status';output.textContent=progressNotice;output.setAttribute('role','status');
  actions.append(btn('匯出兩課護照',()=>{download('engineering-learning-passport.json',JSON.stringify(passport(),null,2),'application/json');output.textContent='已匯出兩課的進度、筆記、草稿、作品與共同目標。';}));
  const file=el('input');file.type='file';file.accept='.json,application/json';file.id='growth-passport-file';const upload=label('匯入護照',file);upload.className='growth-upload';actions.append(upload);
  actions.append(btn('下載作品總覽',()=>download('engineering-evidence.md',exportMarkdown(),'text/markdown')));box.append(actions,output);
  const preview=el('div');preview.hidden=true;box.append(preview);
  file.onchange=async()=>{const f=file.files[0];file.value='';if(!f)return;try{
   const p=readPassport(JSON.parse(await f.text()));preview.replaceChildren();preview.hidden=false;
   const names=['dsa','sd'].filter(c=>p.courses[c].length).map(c=>c==='dsa'?'演算法':'系統設計');output.textContent='護照包含：'+names.join('、')+'。';
   const hasGoal=data.roles.some(r=>r.id===p.goal.role)&&Number.isInteger(p.goal.level)&&p.goal.level>=0&&p.goal.level<5,hasMinutes=[5,15,30].includes(p.goal.minutes);
   const goal=el('input');goal.type='checkbox';goal.checked=hasGoal||hasMinutes;goal.disabled=!goal.checked;
   if(hasGoal)preview.append(el('p','護照目標：'+data.roles.find(r=>r.id===p.goal.role).title+' · '+data.levels[p.goal.level]+(hasMinutes?'，每天 '+p.goal.minutes+' 分鐘':'')+'。'));
   preview.append(label('套用護照的工程方向與每日時間',goal));
   const actionRow=el('div',null,'training-actions');actionRow.append(btn('合併學習護照',()=>{
    try{
     const mergedForeign=copy(foreign);for(const c of ['dsa','sd'])if(c!==course)mergedForeign[c]=unique([...(foreign[c]||[]),...p.courses[c]]);
     let local=win.CourseTraining.buildBundle();for(const b of p.courses[course])local=win.CourseTraining.mergeBundle(local,b);
     let localGrowth=merge(state,local.storage[key],course);
     if(goal.checked){if(hasGoal){localGrowth.role=p.goal.role;localGrowth.level=p.goal.level;localGrowth.goalAt=Date.now();}if(hasMinutes)local.training.settings.minutes=p.goal.minutes;}
     local.storage[key]=localGrowth;
     const cache={format:'course-learning-passport',version:1,courses:mergedForeign};win.localStorage.setItem(passportKey,JSON.stringify(cache));foreign=mergedForeign;
     win.CourseTraining.applyBundle(local);
    }catch(error){output.textContent='合併未完成：'+error.message;}
   }),btn('取消',()=>{preview.hidden=true;output.textContent='已取消匯入。';}));actionRow.firstElementChild.className='button primary';preview.append(actionRow);
  }catch(error){preview.hidden=true;output.textContent=error.message;}};
  const reportSection=el('details');reportSection.open=reportsOpen;reportSection.ontoggle=()=>{if(reportSection.isConnected)reportsOpen=reportSection.open;};reportSection.append(el('summary','匯入實作測試結果'));
  const input=el('input');input.type='file';input.accept='.json,application/json';input.id='growth-report-file';reportSection.append(el('p','在專案驗收命令加上 --report result.json，再選取產生的結果檔。','training-small'),label('測試結果 JSON',input));
  const reports=el('div');reports.id='growth-reports';
  function renderReports(){reports.replaceChildren();for(const r of [...state.reports].reverse()){const detail=el('details'),mode={learner:'自己的實作',starter:'起始程式',reference:'參考實作'}[r.implementation]||'自己的實作（'+r.implementation+'）',release=releaseSummary(r);detail.append(el('summary',r.project+(r.stage?' / '+r.stage:'')+' · '+mode+' · '+(r.passed?'測試通過':'仍有失敗')+(release?' · '+release.split('。')[0]:'')));if(release)detail.append(el('p',release));detail.append(el('p','匯入的測試結果 · '+r.checks.filter(c=>c.passed).length+' / '+r.checks.length+' 項 · seed '+r.seed,'training-small'));const list=el('ul');for(const c of r.checks)list.append(el('li',(c.passed?'通過：':'失敗：')+c.name+(c.detail?' — '+(typeof c.detail==='string'?c.detail:JSON.stringify(c.detail)):'')));detail.append(list);if(r.metrics)detail.append(el('pre',JSON.stringify(r.metrics,null,2)));reports.append(detail);}}
  input.onchange=async()=>{const f=input.files[0];input.value='';if(!f)return;try{const report=parseReport(JSON.parse(await f.text()),course);state.reports=unique([...state.reports,report]);reportsOpen=true;progressNotice='已匯入 '+report.project+' 的測試結果。';const persisted=save();renderReports();showProgressNotice(persisted?progressNotice:'已讀入 '+report.project+' 的測試結果；本頁暫存中，請匯出護照保存。');}catch(error){showProgressNotice(error.message);}};renderReports();reportSection.append(reports);box.append(reportSection);
  host.append(box);
 }
 function exportMarkdown(){
  const lines=['# 工程學習與作品','',data.roles.find(r=>r.id===state.role).title+' · '+data.levels[state.level]+' 練習路徑','',stageBrief(),''],all=bundles();
  for(const c of ['dsa','sd']){
   const b=latest(c);if(!b)continue;
   const stats=trends(b.training);lines.push('## '+(c==='dsa'?'資料結構與演算法':'系統設計'),'',stats.practiced+' 題練習；'+stats.retained+' 題間隔複習通過。','');
   for(const [id,p]of Object.entries(courseProjects(all[c],c)))for(const [step,row]of Object.entries(p.checkpoints)){
    if(!row.artifact)continue;
    lines.push('### '+id+' / '+step,'',checkpointStatus(row).label,'',row.artifact,'');for(const [key,label]of [['procedure','重現方式'],['observation','實際觀察'],['decision','取捨與反例']])if(row.evidence?.[key])lines.push(label+'：',row.evidence[key],'');
    for(const f of row.feedback||[]){
     const current=f.artifact===row.artifact&&f.submittedAt===row.completedAt;
     lines.push('評審 '+f.reviewer+(current?'':'（先前版本）')+'：'+f.comment,'');
    }
    for(const revisit of row.revisits||[])lines.push('隔週回顧：'+new Date(revisit.at).toLocaleDateString('zh-TW'),'',revisit.text,'');
   }
   const reports=unique(all[c].flatMap(bundle=>bundle.storage?.[c+'-growth-path-v1']?.reports||[]));
   for(const r of reports){lines.push('測試結果：'+r.project+(r.stage?' / '+r.stage:'')+' / '+r.implementation+' / '+(r.passed?'通過':'失敗')+' / '+r.checks.filter(check=>check.passed).length+'/'+r.checks.length+' 項 / seed '+r.seed,'');const release=releaseSummary(r);if(release)lines.push(release,'');}
  }
  return lines.join('\n');
 }
 win.addEventListener('storage',e=>{if(e.key===key&&e.newValue){try{state=merge(state,JSON.parse(e.newValue),course);}catch(_){}}});
 return {storageKey:key,snapshot:()=>copy(state),merge:(a,b)=>merge(a,b,course),mountPath,mountProgress,daily,next,stageEvidence,stageBrief,goalWork,openGoalWork,practicePool,passport,exportMarkdown,activities:()=>[],searchEntries:()=>[{id:'learning-path',chapter:'工程成長',title:'工程方向與能力證據',text:'Junior Mid Senior Staff Principal SWE ML research 跨課程 學習護照 成果 評審',keywords:'職涯 研究工程 成長',nodes:[],href:'#learning-path',activate:()=>{win.location.hash='learning-path';}}]};
}
return {DAY,initial,restore,merge,followup,trends,checkpointStatus,projectStatus,courseProjects,goalUnits,activePractice,soloCompletedAt,goalNext,principalNext,trackProgress,readPassport,releaseSummary,parseReport,mountApp};
});
