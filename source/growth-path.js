/* Adaptive next steps and a portable, two-course evidence portfolio. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(root&&root.document)root.GrowthPath=api.mountApp(root,root.GrowthData);})(typeof window==='undefined'?null:window,function(){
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
function checkpointStatus(row){
 if(!row?.artifact?.trim())return {label:'尚未開始',kind:'new'};
 const current=(row.feedback||[]).filter(f=>f.artifact===row.artifact&&f.submittedAt===row.completedAt).sort((a,b)=>b.at-a.at)[0];
 if(current)return {label:current.verdict==='ready'?'這份作品通過評審':'依回饋修訂',kind:current.verdict==='ready'?'reviewed':'revise',reviewer:current.reviewer};
 return {label:row.completedAt?'作品待評審':'作品草稿',kind:row.completedAt?'submitted':'draft'};
}
function principalNext(goal,data,lookup){
 if(goal.level!==4)return null;
 const units=data.advancedFor(goal.role,goal.level).flatMap(track=>track.units);
 return units.find(unit=>['new','draft','revise'].includes(checkpointStatus(lookup(unit)).kind))||null;
}
function trackProgress(track,lookup){
 const rows=track.units.map(unit=>({unit,status:checkpointStatus(lookup(unit))}));
 return {total:rows.length,reviewed:rows.filter(row=>row.status.kind==='reviewed').length,submitted:rows.filter(row=>row.status.kind==='submitted').length,rows};
}
function readPassport(packet){
 if(packet?.format!=='course-learning-passport'||packet.version!==1||!packet.courses||typeof packet.courses!=='object')throw new Error('請選擇「兩課學習護照」匯出的 JSON。');
 const courses={};
 for(const course of ['dsa','sd']){const bundles=packet.courses[course]||[];if(!Array.isArray(bundles))throw new Error('課程進度格式有誤。');courses[course]=bundles.map(bundle=>{
  if(bundle?.format!=='course-learning-progress'||bundle.course!==course||bundle.version!==1||!bundle.training||bundle.training.course!==course)throw new Error('課程進度與課程名稱不一致。');return copy(bundle);
 });}
 if(!courses.dsa.length&&!courses.sd.length)throw new Error('護照裡沒有課程進度。');
 return {format:'course-learning-passport',version:1,courses,goal:packet.goal||{}};
}
function parseReport(value,course){
 const projects=course==='dsa'?['mixed-systems','autograd-engine']:['research-stack','reliable-worker','principal-strategy','inference-engine','parallel-training','research-reproduction'];
 if(value?.format!=='course-capstone-result'||value.version!==1||value.course!==course||!projects.includes(value.project)||typeof value.implementation!=='string'||!value.implementation.trim()||typeof value.passed!=='boolean'||!Array.isArray(value.checks)||!value.checks.length||value.checks.some(c=>typeof c.name!=='string'||typeof c.passed!=='boolean'))throw new Error('請匯入本課程專案用 --report 產生的測試結果。');
 if(value.passed!==value.checks.every(c=>c.passed))throw new Error('總結果與個別測試結果不一致。');
 return copy(value);
}
function mountApp(win,data){
 const doc=win.document,course=win.CoursePractice.course,key=course+'-growth-path-v1',passportKey=course+'-learning-passport-v1';
 let state=initial(course),foreign={dsa:[],sd:[]};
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
  if(url.origin===win.location.origin&&url.pathname.endsWith(sibling))a.href=carryGoal(url).href;
 });
 const el=(tag,text,cls)=>{const n=doc.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
 const link=(text,href)=>{const a=el('a',text);a.href=href;return a;};
 const btn=(text,fn)=>{const b=el('button',text,'small-button');b.type='button';b.onclick=fn;return b;};
 const label=(text,input)=>{const l=el('label',text);if(input.type==='checkbox'){l.className='growth-toggle';l.prepend(input);}else l.append(input);return l;};
 function save(){try{state=merge(JSON.parse(win.localStorage.getItem(key)),state,course);win.localStorage.setItem(key,JSON.stringify(state));win.dispatchEvent(new win.CustomEvent('course:saved'));return true;}catch(_){const s=doc.getElementById('growth-status');if(s)s.textContent='這次變更暫存於頁面，請匯出學習護照。';return false;}}
 function choose(role,level){state.role=role;state.level=level;state.goalAt=Math.max(Date.now(),state.goalAt+1);save();}
 function bundles(){const result=copy(foreign);result[course]=[win.CourseTraining.buildBundle()];return result;}
 function latest(courseId){return [...(bundles()[courseId]||[])].sort((a,b)=>Date.parse(b.exportedAt)-Date.parse(a.exportedAt))[0];}
 function projectState(courseId,project){const snapshots=bundles()[courseId]||[],result={checkpoints:{}};for(const b of snapshots){const p=b.storage?.[courseId+'-engineering-path-v1']?.projects?.[project];for(const [id,c]of Object.entries(p?.checkpoints||{})){if(!result.checkpoints[id]||(c.updatedAt||0)>=(result.checkpoints[id].updatedAt||0))result.checkpoints[id]=c;}}return result;}
 function taskStatus(t){const p=projectState(t.course,t.project),rows=t.step?[p.checkpoints[t.step]]:Object.values(p.checkpoints);if(!rows.length)return checkpointStatus(null);const statuses=rows.map(checkpointStatus);if(statuses.every(s=>s.kind==='reviewed'))return {label:statuses.length+' 份作品通過評審',kind:'reviewed'};return statuses.find(s=>s.kind==='revise')||statuses.find(s=>s.kind==='submitted')||statuses.find(s=>s.kind==='draft')||checkpointStatus(null);}
 function projectLink(t){const base=t.course===course?'':t.course==='dsa'?'../data-structures-algorithms-notes/index.html':'../system-design-notes/index.html';const params=new URLSearchParams({project:t.project,projectTab:'learn'});if(t.step){params.set('projectTab','build');params.set('projectStep',t.step);}if(t.course!==course&&state.goalAt){params.set('goalRole',state.role);params.set('goalLevel',String(state.level));params.set('goalAt',String(state.goalAt));}const a=link(t.label,base+'?'+params+'#engineering-path');if(t.course===course)a.onclick=e=>{e.preventDefault();win.EngineeringPath.open(t.project,t.step?'build':'learn',t.step);};return a;}
 function openPassport(){const focus=()=>{const target=doc.getElementById('growth-passport');if(target){target.tabIndex=-1;target.scrollIntoView({block:'start'});target.focus({preventScroll:true});}};if(win.location.hash==='#learning-progress'){win.CourseTraining.route(doc.getElementById('learning-progress'),null);win.requestAnimationFrame(focus);}else{win.addEventListener('hashchange',()=>win.requestAnimationFrame(focus),{once:true});win.location.hash='learning-progress';}}
 function mountPath(host,opts){
  const box=el('section',null,'growth-path');box.id='growth-role-path';
  const heading=el('div',null,'growth-heading');heading.append(el('h3','你的工程成長路徑'),el('p','選一個目標，從下面的作品開始。','training-small'));box.append(heading);
  const selectors=el('div',null,'growth-selectors'),role=el('select'),level=el('select');role.id='growth-role';level.id='growth-level';
  for(const r of data.roles){const o=el('option',r.title);o.value=r.id;role.append(o);}role.value=state.role;
  data.levels.forEach((text,i)=>{const o=el('option',text);o.value=String(i);level.append(o);});level.value=String(state.level);
  const update=()=>{const focused=doc.activeElement?.id;choose(role.value,Number(level.value));const next=make();box.replaceWith(next);if(focused==='growth-role'||focused==='growth-level')doc.getElementById(focused)?.focus({preventScroll:true});};
  role.onchange=update;level.onchange=update;selectors.append(label('工程方向',role),label('練習階段',level));box.append(selectors);
  const stage=data.stages(state.role)[state.level];box.append(el('h4',stage.title),el('p',stage.focus+'。'+stage.scope));
  const list=el('ol',null,'growth-tasks');for(const t of stage.tasks){const li=el('li'),status=taskStatus(t);li.append(projectLink(t),el('span',(t.course==='dsa'?'演算法':'系統設計')+' · '+status.label,'training-small'));list.append(li);}box.append(list);
  const criteria=el('details'),summary=el('summary','交付與評審標準'),ul=el('ul');stage.criteria.forEach(s=>ul.append(el('li',s)));criteria.append(summary,ul);box.append(criteria);
  const reading=el('details');reading.append(el('summary','需要補的原理'));const refs=el('div',null,'growth-links');for(const n of stage.read[course]){const chapter=opts.meta.find(ch=>Number(ch.number)===n);if(chapter)refs.append(link(chapter.short,'#'+chapter.topics[0].id));}reading.append(refs);const sources=el('div',null,'growth-links');for(const s of data.sources)sources.append(link(s.title,s.url));reading.append(sources);box.append(reading);
  const actions=el('div',null,'training-actions');const interview=btn('練習技術深談',()=>win.EngineeringPath.open('career','practice'));interview.dataset.growthInterview='true';const passportLink=link('兩課學習護照','#learning-progress');passportLink.onclick=e=>{e.preventDefault();openPassport();};actions.append(interview,passportLink);if(state.level>=3){const a=link('演練跨團隊決策',(course==='sd'?'':'../system-design-notes/index.html')+'#principal-lab');actions.append(a);}box.append(actions);
  for(const track of data.advancedFor(state.role,state.level)){
   const section=el('details',null,'growth-curriculum');section.dataset.growthTrack=track.id;section.open=track.id==='frontier'?state.role==='research'&&state.level>=2:state.level===4;
   const progress=trackProgress(track,unit=>projectState(unit.course,unit.project).checkpoints[unit.step]);
   const summary=el('summary');summary.append(el('strong',track.title),el('span',progress.reviewed+' / '+progress.total+' 份作品通過評審','training-small'));section.append(summary);
   const meter=el('progress');meter.max=progress.total;meter.value=progress.reviewed;meter.setAttribute('aria-label',track.title+' 作品評審進度');section.append(meter,el('p',track.description));
   const units=el('ol',null,'growth-curriculum-units');for(const {unit,status}of progress.rows){const row=el('li');row.dataset.curriculumProject=unit.project;row.dataset.curriculumStep=unit.step;row.append(projectLink(unit),el('span',status.label,'training-small'));units.append(row);}section.append(units);box.append(section);
  }
  function make(){const temp=el('div');mountPath(temp,opts);return temp.firstElementChild;}
  host.prepend(box);
 }
 function goalWork(training){
  if(state.level!==4)return null;
  const pool=win.CoursePractice.questions.filter(q=>win.TrainingCore.matchesTrack(q,course,training.settings.track));
  if(win.TrainingCore.summary(pool,training,Date.now()).due)return null;
  return principalNext(state,data,unit=>projectState(unit.course,unit.project).checkpoints[unit.step]);
 }
 function openGoalWork(unit){
  if(unit.course===course)win.EngineeringPath.open(unit.project,'build',unit.step);
  else win.location.href=projectLink(unit).href;
 }
 function daily(opts){
  const pool=opts.data.questions.filter(q=>win.TrainingCore.matchesTrack(q,course,opts.state.settings.track));
  const plan=followup(opts.state,pool,data.followups);
  const ongoing=opts.state.session&&opts.state.session.cursor<opts.state.session.ids.length&&opts.state.session.ids.every(id=>pool.some(q=>q.id===id));
  const goal=!ongoing&&!plan?goalWork(opts.state):null;
  if(goal){
   doc.getElementById('training-plan-title').textContent='Principal · '+goal.label;
   doc.getElementById('training-plan-copy').textContent='推進這份工程作品，保留實作結果與評審回饋。';
   doc.getElementById('training-start').textContent='開始 Principal 訓練';
   return goal;
  }
  if(!plan&&!ongoing&&!win.TrainingCore.select(pool,opts.state,{mode:'daily',track:opts.state.settings.track},Date.now()).length){
   const work=win.TrainingCore.recommendWork(win.LearningPath.catalogue(),opts.state,pool);
   if(work){doc.getElementById('training-plan-title').textContent=work.title;doc.getElementById('training-plan-copy').textContent=work.reason;doc.getElementById('training-start').textContent='開始今天的實作';}
  }
  if(!plan||ongoing)return plan;
  const title=doc.getElementById('training-plan-title'),desc=doc.getElementById('training-plan-copy');
  if(title)title.textContent=plan.delayed?'一週後，換個條件再試':'把剛才卡住的地方解開';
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
  for(const courseId of ['dsa','sd']){const b=latest(courseId),card=el('section'),title=courseId==='dsa'?'資料結構與演算法':'系統設計';card.append(el('h4',title));if(b){const s=trends(b.training);card.append(el('p',s.practiced+' 題練習 · '+s.retained+' 題間隔複習通過'));const comparison=el('p',null,'training-small');comparison.textContent='本週獨立答對 '+s.current.independent+' / '+s.current.attempts+' 次；前週 '+s.previous.independent+' / '+s.previous.attempts+' 次。';card.append(comparison);if(courseId!==course)card.append(el('p','匯入於 '+new Date(b.exportedAt).toLocaleString('zh-TW'),'training-small'));}else card.append(el('p','到這套教材匯出護照，再帶回來合併。','training-small'));grid.append(card);}box.append(grid);
  const actions=el('div',null,'training-actions'),output=el('p');output.id='growth-status';output.setAttribute('role','status');
  actions.append(btn('匯出兩課護照',()=>{download('engineering-learning-passport.json',JSON.stringify(passport(),null,2),'application/json');output.textContent='已匯出兩課進度、筆記、草稿、作品與共同目標。';}));
  const file=el('input');file.type='file';file.accept='.json,application/json';file.id='growth-passport-file';const upload=label('匯入護照',file);upload.className='growth-upload';actions.append(upload);
  actions.append(btn('下載作品總覽',()=>download('engineering-evidence.md',exportMarkdown(),'text/markdown')));box.append(actions,output);
  const preview=el('div');preview.hidden=true;box.append(preview);
  file.onchange=async()=>{const f=file.files[0];file.value='';if(!f)return;try{
   const p=readPassport(JSON.parse(await f.text()));preview.replaceChildren();preview.hidden=false;
   const names=['dsa','sd'].filter(c=>p.courses[c].length).map(c=>c==='dsa'?'演算法':'系統設計');output.textContent='護照包含：'+names.join('、')+'。';
   const goal=el('input');goal.type='checkbox';goal.checked=true;preview.append(label('套用護照的工程方向與每日時間',goal));
   const actionRow=el('div',null,'training-actions');actionRow.append(btn('合併學習護照',()=>{
    try{
     const mergedForeign=copy(foreign);for(const c of ['dsa','sd'])if(c!==course)mergedForeign[c]=unique([...(foreign[c]||[]),...p.courses[c]]);
     let local=win.CourseTraining.buildBundle();for(const b of p.courses[course])local=win.CourseTraining.mergeBundle(local,b);
     let localGrowth=merge(state,local.storage[key],course);
     if(goal.checked){if(data.roles.some(r=>r.id===p.goal.role))localGrowth.role=p.goal.role;if(Number.isInteger(p.goal.level)&&p.goal.level>=0&&p.goal.level<5)localGrowth.level=p.goal.level;localGrowth.goalAt=Date.now();if([5,15,30].includes(p.goal.minutes))local.training.settings.minutes=p.goal.minutes;}
     local.storage[key]=localGrowth;
     const cache={format:'course-learning-passport',version:1,courses:mergedForeign};win.localStorage.setItem(passportKey,JSON.stringify(cache));foreign=mergedForeign;
     win.CourseTraining.applyBundle(local);
    }catch(error){output.textContent='合併未完成：'+error.message;}
   }),btn('取消',()=>{preview.hidden=true;output.textContent='已取消匯入。';}));actionRow.firstElementChild.className='button primary';preview.append(actionRow);
  }catch(error){preview.hidden=true;output.textContent=error.message;}};
  const reportSection=el('details');reportSection.append(el('summary','匯入實作測試結果'));
  const input=el('input');input.type='file';input.accept='.json,application/json';input.id='growth-report-file';reportSection.append(el('p','在專案驗收命令加入 --report result.json，再選取產生的檔案。','training-small'),label('測試結果 JSON',input));
  const reports=el('div');reports.id='growth-reports';
  function renderReports(){reports.replaceChildren();for(const r of [...state.reports].reverse()){const detail=el('details'),mode={learner:'自己的實作',starter:'起始程式',reference:'參考實作'}[r.implementation]||'自己的實作（'+r.implementation+'）';detail.append(el('summary',r.project+(r.stage?' / '+r.stage:'')+' · '+mode+' · '+(r.passed?'測試通過':'仍有失敗')));detail.append(el('p','匯入的測試結果 · '+r.checks.filter(c=>c.passed).length+' / '+r.checks.length+' 項 · seed '+r.seed,'training-small'));const list=el('ul');for(const c of r.checks)list.append(el('li',(c.passed?'通過：':'失敗：')+c.name+(c.detail?' — '+(typeof c.detail==='string'?c.detail:JSON.stringify(c.detail)):'')));detail.append(list);if(r.metrics)detail.append(el('pre',JSON.stringify(r.metrics,null,2)));reports.append(detail);}}
  input.onchange=async()=>{const f=input.files[0];input.value='';if(!f)return;try{const report=parseReport(JSON.parse(await f.text()),course);state.reports=unique([...state.reports,report]);save();renderReports();output.textContent='已匯入 '+report.project+' 的測試結果。';}catch(error){output.textContent=error.message;}};renderReports();reportSection.append(reports);box.append(reportSection);
  host.append(box);
 }
 function exportMarkdown(){const lines=['# 工程學習與作品','',data.roles.find(r=>r.id===state.role).title+' · '+data.levels[state.level]+' 練習路徑',''];for(const c of ['dsa','sd']){const b=latest(c);if(!b)continue;const s=trends(b.training);lines.push('## '+(c==='dsa'?'資料結構與演算法':'系統設計'),'',s.practiced+' 題練習；'+s.retained+' 題間隔複習通過。','');for(const [id,p]of Object.entries(b.storage?.[c+'-engineering-path-v1']?.projects||{})){for(const [step,row]of Object.entries(p.checkpoints||{})){if(!row.artifact)continue;lines.push('### '+id+' / '+step,'',checkpointStatus(row).label,'',row.artifact,'');for(const f of row.feedback||[])lines.push('評審 '+f.reviewer+'：'+f.comment,'');}}for(const r of b.storage?.[c+'-growth-path-v1']?.reports||[])lines.push('測試結果：'+r.project+(r.stage?' / '+r.stage:'')+' / '+r.implementation+' / '+(r.passed?'通過':'失敗')+' / '+r.checks.filter(c=>c.passed).length+'/'+r.checks.length+' 項 / seed '+r.seed,'');}return lines.join('\n');}
 win.addEventListener('storage',e=>{if(e.key===key&&e.newValue){try{state=merge(state,JSON.parse(e.newValue),course);}catch(_){}}});
 return {storageKey:key,snapshot:()=>copy(state),merge:(a,b)=>merge(a,b,course),mountPath,mountProgress,daily,next,goalWork,openGoalWork,passport,exportMarkdown,activities:()=>[],searchEntries:()=>[{id:'learning-path',chapter:'工程成長',title:'工程方向與能力證據',text:'Junior Mid Senior Staff Principal SWE ML research 跨課程 學習護照 成果 評審',keywords:'職涯 研究工程 成長',nodes:[],href:'#learning-path',activate:()=>{win.location.hash='learning-path';}}]};
}
return {DAY,initial,restore,merge,followup,trends,checkpointStatus,principalNext,trackProgress,readPassport,parseReport,mountApp};
});
