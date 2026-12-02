/* Offline engineering projects, interview practice and reviewable work. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root && root.document && root.EngineeringData) root.EngineeringPath = api.mountApp(root, root.EngineeringData);
})(typeof window === 'undefined' ? null : window, function () {
  'use strict';
  const DAY = 86400000;
  const copy = value => JSON.parse(JSON.stringify(value));
  const time = value => Number.isFinite(value) && value >= 0 ? value : 0;
  const text = value => typeof value === 'string' ? value : '';
  const stamp = (value,key,fallback=0) => Object.prototype.hasOwnProperty.call(value,key) ? time(value[key]) : fallback;
  function initial(course, modules) {
    return {version:1, course, selected:modules[0]?.id || '', tab:'learn', projects:{}};
  }
  function checkpoint(value, definition) {
    const d = value || {};
    const checks = definition.criteria.map((_, i) => d.checks?.[i] === true);
    const artifact = text(d.artifact);
    const complete = artifact.trim() && checks.every(Boolean) ? time(d.completedAt) : 0;
    return {artifact, checks, writer:text(d.writer), completedAt:complete, dueAt:complete ? time(d.dueAt) || complete + 7 * DAY : 0,
      reflection:text(d.reflection), revisits:Array.isArray(d.revisits) ? d.revisits.filter(x => x && time(x.at) && text(x.text)).map(x=>({at:x.at,text:x.text})) : [],
      artifactAt:stamp(d,'artifactAt',time(d.updatedAt) || complete),
      reflectionAt:stamp(d,'reflectionAt',text(d.reflection) ? time(d.updatedAt) : 0),
      scheduleAt:stamp(d,'scheduleAt',Math.max(complete, ...((d.revisits || []).map?.(x=>time(x?.at)) || []))),
      updatedAt:time(d.updatedAt), feedback:Array.isArray(d.feedback) ? d.feedback.filter(x=>x && text(x.reviewer) && text(x.comment) && ['revise','ready'].includes(x.verdict)).map(x=>({reviewer:x.reviewer,comment:x.comment,verdict:x.verdict,artifact:text(x.artifact),submittedAt:time(x.submittedAt),at:time(x.at)})) : [],
      alternatives:Array.isArray(d.alternatives) ? d.alternatives.filter(x=>x && text(x.artifact)).map(x=>({artifact:x.artifact,updatedAt:time(x.updatedAt)})) : []};
  }
  function exerciseRound(value) {
    const d = value || {};
    return {answer:text(d.answer), notes:text(d.notes), writer:text(d.writer), revealed:!!d.revealed, hinted:!!d.hinted, viewedHistory:!!d.viewedHistory,
      followups:Math.max(0, Number(d.followups)||0), elapsed:time(d.elapsed), runningSince:time(d.runningSince),
      reflection:text(d.reflection), reviewedAt:time(d.reviewedAt), dueAt:time(d.dueAt), updatedAt:time(d.updatedAt),
      roundStartedAt:time(d.roundStartedAt), answerAt:stamp(d,'answerAt',time(d.updatedAt)),
      reflectionAt:stamp(d,'reflectionAt',text(d.reflection) ? time(d.updatedAt) : 0),
      timingAt:stamp(d,'timingAt',time(d.updatedAt)),
      alternatives:Array.isArray(d.alternatives)?d.alternatives.filter(x=>x&&text(x.answer)).map(x=>({answer:x.answer,reflection:text(x.reflection),updatedAt:time(x.updatedAt)})):[]};
  }
  function exercise(value) {
    const d=value || {};
    return {...exerciseRound(d), history:Array.isArray(d.history) ? d.history.map(exerciseRound) : []};
  }
  function choose(a,b,field,content) {
    if(!a)return b;if(!b)return a;
    if(a[field]!==b[field])return a[field]>b[field]?a:b;
    return JSON.stringify(content(a))>=JSON.stringify(content(b))?a:b;
  }
  function mergeExerciseRound(a,b,preserveSequential=true) {
    const x=exerciseRound(a),y=exerciseRound(b);
    const latest=choose(x,y,'answerAt',r=>[r.answer,r.reviewedAt,r.updatedAt]);
    const older=latest===x?y:x, row=copy(latest);
    row.hinted=x.hinted||y.hinted;row.revealed=x.revealed||y.revealed;
    row.viewedHistory=x.viewedHistory||y.viewedHistory;
    row.followups=Math.max(x.followups,y.followups);
    const reflection=choose(x,y,'reflectionAt',r=>r.reflection);
    row.reflection=reflection.reflection;row.reflectionAt=reflection.reflectionAt;
    const timing=choose(x,y,'timingAt',r=>[r.runningSince,r.elapsed]);
    row.elapsed=timing.elapsed;row.runningSince=timing.runningSince;row.timingAt=timing.timingAt;
    row.updatedAt=Math.max(x.updatedAt,y.updatedAt);
    const preserve=preserveSequential||!row.writer||!older.writer||row.writer!==older.writer;
    row.alternatives=unique([...x.alternatives,...y.alternatives,
      ...(preserve&&older.answer&&(older.answer!==row.answer||older.reflection!==row.reflection)?[{answer:older.answer,reflection:older.reflection,updatedAt:older.updatedAt}]:[])]).filter(v=>v.answer!==row.answer||v.reflection!==row.reflection);
    return row;
  }
  function mergeExercises(a,b,preserveSequential=true) {
    if(!a)return exercise(b);if(!b)return exercise(a);
    const x=exercise(a),y=exercise(b), rounds=new Map();
    for(const round of [...x.history,...y.history,x,y]){
      const normalized=exerciseRound(round), previous=rounds.get(normalized.roundStartedAt);
      rounds.set(normalized.roundStartedAt,previous?mergeExerciseRound(previous,normalized,preserveSequential):normalized);
    }
    const active=Math.max(x.roundStartedAt,y.roundStartedAt), row=rounds.get(active);
    return {...row,history:[...rounds.values()].filter(r=>r.roundStartedAt!==active).sort((p,q)=>p.roundStartedAt-q.roundStartedAt)};
  }
  function hasRoundWork(row) {return !!(row.answer||row.reflection||row.reviewedAt||row.hinted||row.revealed||row.viewedHistory||row.elapsed||row.runningSince||row.followups);}
  function updateExercise(value, patch, now, visible={}) {
    let row=exercise(value);
    if(row.reviewedAt&&patch.answer!==undefined&&patch.answer!==row.answer){
      const archived=exerciseRound(row);
      if(archived.runningSince){archived.elapsed+=Math.max(0,now-archived.runningSince);archived.runningSince=0;}
      row={...row,roundStartedAt:Math.max(time(now),row.roundStartedAt+1),history:[...row.history,archived],viewedHistory:true};
    }
    const next={...row,...patch,updatedAt:now};
    const displaced=(patch.answer!==undefined&&patch.answer!==row.answer&&visible.answer!==undefined&&visible.answer!==row.answer)
      ||(patch.reflection!==undefined&&patch.reflection!==row.reflection&&visible.reflection!==undefined&&visible.reflection!==row.reflection);
    if(displaced&&row.answer)next.alternatives=unique([...row.alternatives,{answer:row.answer,reflection:row.reflection,updatedAt:row.updatedAt}]);
    if(patch.answer!==undefined&&patch.answer!==row.answer){next.answerAt=now;next.reviewedAt=0;next.dueAt=0;}
    if(patch.reflection!==undefined&&patch.reflection!==row.reflection)next.reflectionAt=now;
    if(patch.elapsed!==undefined||patch.runningSince!==undefined)next.timingAt=now;
    return next;
  }
  function finishRound(value, now) {
    const row=exercise(value);
    if(!row.answer.trim()||!row.reflection.trim())throw new Error('補上解法與修正想法，再完成練習。');
    if(row.reviewedAt)return row;
    if(row.runningSince){row.elapsed+=Math.max(0,now-row.runningSince);row.runningSince=0;row.timingAt=now;}
    return {...row,reviewedAt:now,dueAt:now+7*DAY,updatedAt:now};
  }
  function startRound(value, now) {
    const row=exercise(value), history=row.history.slice();
    if(row.runningSince){row.elapsed+=Math.max(0,now-row.runningSince);row.runningSince=0;row.timingAt=now;}
    if(hasRoundWork(row))history.push(exerciseRound(row));
    const next=exercise({roundStartedAt:Math.max(time(now),row.roundStartedAt+1),answerAt:now,timingAt:now,updatedAt:now});
    next.history=history;
    return next;
  }
  function exerciseActivities(state, modules) {
    const events=[];
    for(const m of modules)for(const e of m.exercises){
      const row=state.projects[m.id]?.exercises[e.id];if(!row)continue;
      for(const round of [...(row.history||[]),row])if(round.reviewedAt)events.push({id:'project-exercise-'+m.id+'-'+e.id+'-'+(round.roundStartedAt||0),when:round.reviewedAt});
    }
    return unique(events);
  }
  function restore(value, course, modules) {
    const result = initial(course, modules);
    if (!value || value.course !== course || value.version !== 1) return result;
    if (modules.some(m=>m.id===value.selected)) result.selected=value.selected;
    if (['learn','build','practice'].includes(value.tab)) result.tab=value.tab;
    for (const m of modules) {
      const saved=value.projects?.[m.id] || {}, p={checkpoints:{},exercises:{}};
      for(const c of m.checkpoints) if(saved.checkpoints?.[c.id]) p.checkpoints[c.id]=checkpoint(saved.checkpoints[c.id],c);
      for(const e of m.exercises) if(saved.exercises?.[e.id]) p.exercises[e.id]=exercise(saved.exercises[e.id]);
      result.projects[m.id]=p;
    }
    return result;
  }
  function unique(values) {
    const seen=new Set();return values.filter(v=>{const key=JSON.stringify(v);if(seen.has(key))return false;seen.add(key);return true;}).sort((a,b)=>{const x=JSON.stringify(a),y=JSON.stringify(b);return x<y?-1:x>y?1:0;});
  }
  function merge(a, b, course, modules, options={}) {
    const left=restore(a,course,modules), right=restore(b,course,modules), result=copy(left);
    for(const m of modules) {
      result.projects[m.id] ||= {checkpoints:{},exercises:{}};
      for(const c of m.checkpoints) {
        const x=left.projects[m.id]?.checkpoints[c.id], y=right.projects[m.id]?.checkpoints[c.id];
        if(!x&&!y)continue;
        const latest=choose(x,y,'artifactAt',r=>[r.artifact,r.checks,r.completedAt]), older=latest===x?y:x, row=copy(latest);
        const sameVersion=r=>r&&r.artifact===row.artifact&&r.completedAt===row.completedAt&&JSON.stringify(r.checks)===JSON.stringify(row.checks);
        const reflection=choose(sameVersion(x)?x:null,sameVersion(y)?y:null,'reflectionAt',r=>r.reflection);
        row.reflection=reflection.reflection;row.reflectionAt=reflection.reflectionAt;
        const schedule=choose(sameVersion(x)?x:null,sameVersion(y)?y:null,'scheduleAt',r=>r.dueAt);
        row.dueAt=schedule.dueAt;row.scheduleAt=schedule.scheduleAt;
        row.updatedAt=Math.max(x?.updatedAt||0,y?.updatedAt||0);
        row.feedback=unique([...(x?.feedback||[]),...(y?.feedback||[])]);
        row.revisits=unique([...(x?.revisits||[]),...(y?.revisits||[])]).sort((p,q)=>p.at-q.at);
        const preserve=options.preserveSequential!==false||!row.writer||!older?.writer||row.writer!==older.writer;
        row.alternatives=unique([...(x?.alternatives||[]),...(y?.alternatives||[]),
          ...(preserve&&older?.artifact && older.artifact!==row.artifact?[{artifact:older.artifact,updatedAt:older.updatedAt}]:[])]).filter(v=>v.artifact!==row.artifact);
        result.projects[m.id].checkpoints[c.id]=row;
      }
      for(const e of m.exercises) {
        const x=left.projects[m.id]?.exercises[e.id],y=right.projects[m.id]?.exercises[e.id];
        if(x||y)result.projects[m.id].exercises[e.id]=mergeExercises(x,y,options.preserveSequential!==false);
      }
    }
    return result;
  }
  function mergeInto(state, incoming, course, modules) {
    const combined=merge(state,incoming,course,modules,{preserveSequential:false});
    for(const m of modules){
      const live=state.projects[m.id] ||= {checkpoints:{},exercises:{}};
      for(const collection of ['checkpoints','exercises'])for(const [id,row]of Object.entries(combined.projects[m.id][collection])){
        if(live[collection][id])Object.assign(live[collection][id],row);
        else live[collection][id]=row;
      }
    }
    return state;
  }
  function updateCheckpoint(row, patch, now, visibleArtifact) {
    const next={...row,...patch,updatedAt:now};
    if(patch.artifact!==undefined&&patch.artifact!==row.artifact&&visibleArtifact!==undefined&&visibleArtifact!==row.artifact&&row.artifact)
      next.alternatives=unique([...(row.alternatives||[]),{artifact:row.artifact,updatedAt:row.updatedAt}]);
    if((patch.artifact!==undefined&&patch.artifact!==row.artifact)||(patch.checks&&JSON.stringify(patch.checks)!==JSON.stringify(row.checks))) {
      next.artifactAt=now;next.completedAt=0;next.dueAt=0;next.scheduleAt=0;
      next.reflection='';next.reflectionAt=0;
    }
    return next;
  }
  function complete(row, now) {
    if(!row.artifact.trim())throw new Error('寫下作品、執行結果與你的判斷，再完成自查。');
    if(!row.checks.length||!row.checks.every(Boolean))throw new Error('逐項確認驗收條件，還沒做到的項目可以繼續修改。');
    if(row.completedAt)return row;
    return {...row,artifactAt:now,completedAt:now,dueAt:now+7*DAY,scheduleAt:now,updatedAt:now};
  }
  function matchingFeedback(row) {return row.feedback.filter(f=>f.artifact===row.artifact && f.submittedAt===row.completedAt && row.completedAt);}
  function receiveFeedback(state, packet, course, modules, now) {
    const m=modules.find(x=>x.id===packet?.project), c=m?.checkpoints.find(x=>x.id===packet?.checkpoint);
    if(packet?.format!=='engineering-feedback'||packet.version!==1||packet.course!==course||!c)throw new Error('請選擇這份教材的工程評審回饋檔。');
    if(!text(packet.reviewer).trim()||!text(packet.comment).trim()||!['ready','revise'].includes(packet.verdict)||!text(packet.artifact).trim()||!time(packet.submittedAt))throw new Error('回饋需要評審姓名、具體意見、結論與對應作品。');
    const row=checkpoint(state.projects[m.id]?.checkpoints[c.id],c);
    const feedback={reviewer:packet.reviewer.trim(),comment:packet.comment.trim(),verdict:packet.verdict,artifact:packet.artifact,submittedAt:packet.submittedAt,at:time(packet.at)||now};
    row.feedback=unique([...row.feedback,feedback]);row.updatedAt=now;
    state.projects[m.id] ||= {checkpoints:{},exercises:{}};
    state.projects[m.id].checkpoints[c.id]=row;
    return {current:feedback.artifact===row.artifact&&feedback.submittedAt===row.completedAt,project:m.id,checkpoint:c.id};
  }
  function nextAction(state, modules, now) {
    const rows=modules.flatMap(m=>m.checkpoints.map(c=>({module:m,checkpoint:c,row:state.projects[m.id]?.checkpoints[c.id]})));
    return rows.filter(x=>x.row?.completedAt&&x.row.dueAt<=now).sort((a,b)=>a.row.dueAt-b.row.dueAt).map(x=>({...x,kind:'review'}))[0]
      || modules.flatMap(m=>m.exercises.map(e=>({module:m,exercise:e,row:state.projects[m.id]?.exercises[e.id]}))).filter(x=>x.row?.reviewedAt&&x.row.dueAt<=now).sort((a,b)=>a.row.dueAt-b.row.dueAt).map(x=>({...x,kind:'practice'}))[0]
      || rows.filter(x=>x.module.id===state.selected&&!x.row?.completedAt).map(x=>({...x,kind:'build'}))[0]
      || rows.filter(x=>!x.row?.completedAt).map(x=>({...x,kind:'build'}))[0]
      || rows.sort((a,b)=>(a.row?.dueAt||Infinity)-(b.row?.dueAt||Infinity)).map(x=>({...x,kind:'scheduled'}))[0];
  }
  function timerSeconds(session, now) {return Math.max(0,Math.floor((session.elapsed+(session.runningSince?Math.max(0,now-session.runningSince):0))/1000));}
  function mountApp(win, data) {
    const modules=data.modules, course=data.course, storageKey=course+'-engineering-path-v1', doc=win.document;
    const editorId=win.crypto.randomUUID();
    let state=restore(null,course,modules), host=null, interval=null;
    const $=id=>doc.getElementById(id);
    const el=(tag,value,cls)=>{const n=doc.createElement(tag);if(value!=null)n.textContent=value;if(cls)n.className=cls;return n;};
    const btn=(label,run,cls='button secondary')=>{const n=el('button',label,cls);n.type='button';n.onclick=run;return n;};
    const link=(label,href)=>{const n=el('a',label);n.href=href;return n;};
    const status=(message)=>{if($('eng-status'))$('eng-status').textContent=message;};
    let storageError='',lastStored=null;
    try{lastStored=win.localStorage.getItem(storageKey);state=restore(JSON.parse(lastStored||'null'),course,modules);}catch(_){storageError='這次先在頁面保留作品，完成後可到「我的進展」匯出。';}
    function save(preserveNavigation=false){
      try{
        const raw=win.localStorage.getItem(storageKey);let disk=null;
        try{disk=JSON.parse(raw||'null');}catch(_){}
        if(raw!==lastStored)mergeInto(state,disk,course,modules);
        const stored=restore(state,course,modules);
        if(preserveNavigation&&disk?.course===course){const view=restore(disk,course,modules);stored.selected=view.selected;stored.tab=view.tab;}
        const encoded=JSON.stringify(stored);
        if(raw!==encoded)win.localStorage.setItem(storageKey,encoded);
        lastStored=encoded;storageError='';win.dispatchEvent(new CustomEvent('course:saved'));return true;
      }catch(_){storageError='瀏覽器未能儲存。請到「我的進展」匯出，保留這次作品。';status(storageError);return false;}
    }
    function project(m){return state.projects[m.id] ||= {checkpoints:{},exercises:{}};}
    function getCheckpoint(m,c){const p=project(m);return p.checkpoints[c.id] ||= checkpoint(null,c);}
    function getExercise(m,e){const p=project(m);return p.exercises[e.id] ||= exercise();}
    function saveCheckpoint(m,c,patch,visibleArtifact){const p=project(m);p.checkpoints[c.id]=updateCheckpoint(getCheckpoint(m,c),{...patch,writer:editorId},Date.now(),visibleArtifact);save();}
    function download(name,contents,type){const a=link('',URL.createObjectURL(new Blob([contents],{type})));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);}
    function open(id,tab,step,exerciseId){
      if(modules.some(m=>m.id===id))state.selected=id;
      if(['learn','build','practice'].includes(tab))state.tab=tab;
      const url=new URL(win.location.href);url.searchParams.set('project',state.selected);url.searchParams.set('projectTab',state.tab);
      if(step)url.searchParams.set('projectStep',step);else url.searchParams.delete('projectStep');
      if(exerciseId){url.searchParams.set('projectExercise',exerciseId);url.searchParams.delete('projectRole');url.searchParams.delete('projectLevel');}
      url.hash='engineering-path';const previous=win.location.href;
      if(url.href!==previous)win.history.pushState(null,'',url);save();
      win.dispatchEvent(new win.HashChangeEvent('hashchange',{oldURL:previous,newURL:url.href}));
      $('engineering-path')?.scrollIntoView({block:'start'});
      $('engineering-path')?.focus({preventScroll:true});
    }
    function syncURL(){const params=new URL(win.location.href).searchParams;if(modules.some(m=>m.id===params.get('project')))state.selected=params.get('project');if(['learn','build','practice'].includes(params.get('projectTab')))state.tab=params.get('projectTab');}
    function mount(target){host=target;syncURL();render();}
    function render(){
      if(!host)return;if(interval){clearInterval(interval);interval=null;}host.replaceChildren();
      const m=modules.find(x=>x.id===state.selected)||modules[0];if(!m)return;
      const head=el('div',null,'eng-heading');head.append(el('h2','工程實戰'));
      const output=el('p',storageError,'eng-status');output.id='eng-status';output.setAttribute('role','status');output.setAttribute('aria-live','polite');
      const picker=el('nav',null,'eng-projects');picker.setAttribute('aria-label','工程專題');
      for(const item of modules){const b=btn(item.title,()=>open(item.id,'learn'),'eng-project');b.dataset.engProject=item.id;b.setAttribute('aria-pressed',String(item.id===m.id));const complete=item.checkpoints.filter(c=>project(item).checkpoints[c.id]?.completedAt).length;b.append(el('span',complete+' / '+item.checkpoints.length+' 自查完成'));picker.append(b);}
      const intro=el('div',null,'eng-intro');intro.append(el('span',m.level,'eng-level'),el('h3',m.title),el('p',m.subtitle));
      const actions=el('div',null,'training-actions');const archive=$('eng-download-'+m.id);
      if(archive){const a=link('下載專案 ZIP',archive.href);a.download=archive.download;a.className='button primary';a.dataset.engDownload=m.id;actions.append(a);}
      actions.append(link('閱讀與列印','#eng-reading-'+m.id));intro.append(actions);
      const nav=el('div',null,'eng-tabs');nav.setAttribute('role','group');nav.setAttribute('aria-label','專題步驟');
      for(const [tab,label]of [['learn','教學'],['build','作品與評審'],['practice',m.interview?'模擬面試':'推理練習']]){const b=btn(label,()=>open(m.id,tab));b.dataset.engTab=tab;b.setAttribute('aria-pressed',String(state.tab===tab));nav.append(b);}
      host.append(head,picker,intro,nav,output);
      const selected=picker.querySelector('[aria-pressed="true"]');if(selected)picker.scrollLeft=selected.offsetLeft-picker.offsetLeft;
      if(state.tab==='build')renderBuild(m);else if(state.tab==='practice')renderPractice(m);else renderLearn(m);
      const other=course==='dsa'?'../system-design-notes/index.html#engineering-path':'../data-structures-algorithms-notes/index.html#engineering-path';
      const footer=el('p',null,'eng-cross');footer.append(link(course==='dsa'?'接著做 Raft、服務營運與模型訓練':'補齊並行、效能與程式碼維護',other));host.append(footer);
    }
    function renderLearn(m){
      const prereq=el('details',null,'eng-prerequisites');prereq.append(el('summary','先備知識與學習成果'));
      const list=el('ul');for(const s of m.prerequisites)list.append(el('li',s));prereq.append(list);
      const outcomes=el('ul');for(const s of m.outcomes)outcomes.append(el('li',s));prereq.append(outcomes);host.append(prereq);
      const source=$('eng-lesson-'+m.id);if(source){const lesson=source.cloneNode(true);lesson.removeAttribute('id');lesson.classList.add('eng-lesson');for(const node of lesson.querySelectorAll('[id]'))node.id='eng-live-'+node.id;for(const a of lesson.querySelectorAll('a[href^="#"]'))a.href='#eng-live-'+a.getAttribute('href').slice(1);host.append(lesson);}
      const actions=el('div',null,'training-actions');actions.append(btn('開始第一項實作',()=>open(m.id,'build'), 'button primary'),btn(m.interview?'開始模擬面試':'用新情境練一次',()=>open(m.id,'practice')));host.append(actions);
    }
    const checkpointLabel=row=>row.completedAt?'自查完成':(row.artifact.trim()||row.checks.some(Boolean))?'進行中':'尚未開始';
    function renderBuild(m){
      const progress=el('p',m.checkpoints.filter(c=>getCheckpoint(m,c).completedAt).length+' / '+m.checkpoints.length+' 項自查完成','eng-progress');host.append(progress);
      const next=nextAction(state,[m],Date.now()), wanted=new URL(win.location.href).searchParams.get('projectStep')||next?.checkpoint?.id||m.checkpoints[0]?.id;
      for(const [i,c] of m.checkpoints.entries()){
        let row=getCheckpoint(m,c);const section=el('details',null,'eng-checkpoint');section.open=c.id===wanted;section.dataset.engCheckpoint=c.id;
        const summary=el('summary');summary.append(el('strong',String(i+1).padStart(2,'0')+'　'+c.title),el('span',checkpointLabel(row)));section.append(summary);
        const body=el('div',null,'eng-checkpoint-body');body.append(el('p',c.deliverable));
        const label=el('label','作品與執行結果');const input=el('textarea');input.rows=8;input.value=row.artifact;input.placeholder='貼上程式或作品位置、實際輸出，以及你做這個決定的理由。';input.dataset.engArtifact=c.id;label.append(input);body.append(label);
        const saved=el('p','草稿會隨輸入儲存。','eng-save');saved.setAttribute('role','status');
        let visibleArtifact=row.artifact;input.oninput=()=>{saveCheckpoint(m,c,{artifact:input.value},visibleArtifact);visibleArtifact=input.value;summary.lastChild.textContent=checkpointLabel(getCheckpoint(m,c));saved.textContent=storageError||'草稿已儲存';};
        const checks=el('fieldset',null,'eng-checks');checks.append(el('legend','驗收條件'));
        c.criteria.forEach((criterion,index)=>{const l=el('label'),check=el('input');check.type='checkbox';check.checked=row.checks[index];check.dataset.engCheck=String(index);check.onchange=()=>{const current=getCheckpoint(m,c),values=current.checks.slice();values[index]=check.checked;saveCheckpoint(m,c,{checks:values});summary.lastChild.textContent=checkpointLabel(getCheckpoint(m,c));saved.textContent=storageError||'草稿已儲存';};l.append(check,el('span',criterion));checks.append(l);});body.append(checks,saved);
        const actions=el('div',null,'training-actions');actions.append(btn('完成自查',()=>{try{project(m).checkpoints[c.id]=complete(getCheckpoint(m,c),Date.now());save();render();status('自查完成，七天後回顧這份作品。');}catch(e){saved.textContent=e.message;}} ,'button primary'));
        actions.append(btn('下載評審頁',()=>{const current=getCheckpoint(m,c);if(!current.completedAt){saved.textContent='完成自查後，就能把這個版本交給評審。';return;}download(m.id+'-'+c.id+'-review.html',reviewPage(m,c,current),'text/html;charset=utf-8');saved.textContent='已下載評審頁；評審可離線填寫並下載回饋。';}));body.append(actions);
        const importLabel=el('label','匯入評審回饋','eng-import');const file=el('input');file.type='file';file.accept='.json,application/json';file.dataset.engFeedback=c.id;importLabel.append(file);body.append(importLabel);
        file.onchange=async()=>{try{const selected=file.files[0];if(!selected)return;const packet=JSON.parse(await selected.text());if(packet.project!==m.id||packet.checkpoint!==c.id)throw new Error('這份回饋屬於另一項作品，請到對應項目匯入。');const result=receiveFeedback(state,packet,course,modules,Date.now());save();open(m.id,'build',c.id);host.querySelector('[data-eng-checkpoint="'+c.id+'"] .eng-feedback')?.scrollIntoView({block:'nearest'});status(result.current?'回饋已加入這個版本。':'回饋已保留在歷史，對應的是較早的作品版本。');}catch(e){saved.textContent=e.message;}};
        const feedback=el('div',null,'eng-feedback');for(const f of row.feedback){const entry=el('section'),current=f.artifact===row.artifact&&f.submittedAt===row.completedAt;entry.append(el('h4',f.reviewer+' · '+(f.verdict==='ready'?'可以進入下一階段':'建議修改')+(current?'':' · 較早版本')),el('p',f.comment));feedback.append(entry);}if(row.feedback.length)body.append(feedback);
        if(row.completedAt){const review=el('div',null,'eng-revisit');review.append(el('h4',row.dueAt<=Date.now()?'這份作品到期回顧了':'隔週回顧 · '+new Date(row.dueAt).toLocaleDateString('zh-TW')));const l=el('label','換一個限制：現在會怎麼改？'),area=el('textarea');area.rows=4;area.value=row.reflection;area.oninput=()=>{const r=getCheckpoint(m,c);r.reflection=area.value;r.reflectionAt=Date.now();r.updatedAt=r.reflectionAt;save();};l.append(area);review.append(l,btn('完成這次回顧',()=>{const r=getCheckpoint(m,c),now=Date.now();if(now<r.dueAt){saved.textContent='回顧安排在 '+new Date(r.dueAt).toLocaleDateString('zh-TW')+'，現在可以先補充想法。';return;}if(!r.reflection.trim()){saved.textContent='寫下條件改變後的推理，再完成回顧。';return;}r.revisits.push({at:now,text:r.reflection});r.reflection='';r.reflectionAt=now;r.dueAt=now+14*DAY;r.scheduleAt=now;r.updatedAt=now;save();render();status('回顧已完成，下次安排在兩週後。');}));body.append(review);}
        if(row.alternatives.length){const alt=el('details');alt.append(el('summary','其他裝置的草稿'));for(const draft of row.alternatives){const pre=el('pre',draft.artifact);alt.append(pre,btn('使用這份草稿',()=>{const old=getCheckpoint(m,c);const others=old.alternatives.filter(x=>x.artifact!==draft.artifact);if(old.artifact)others.push({artifact:old.artifact,updatedAt:old.updatedAt});saveCheckpoint(m,c,{artifact:draft.artifact,alternatives:unique(others)});render();}));}body.append(alt);}
        section.append(body);host.append(section);
      }
    }
    function renderPractice(m){
      let visibleExercises=m.exercises;
      if(m.interview){
        const params=new URL(win.location.href).searchParams;
        const roleLabels={all:'所有職務',swe:'軟體工程','ml-infra':'ML Infra',research:'研究工程'};
        const levelLabels={all:'全部',senior:'Senior',staff:'Staff',principal:'Principal'};
        const role=Object.hasOwn(roleLabels,params.get('projectRole'))?params.get('projectRole'):'all';
        const level=Object.hasOwn(levelLabels,params.get('projectLevel'))?params.get('projectLevel'):'all';
        const matching=(r,l)=>m.exercises.filter(e=>(r==='all'||!e.role||e.role==='general'||e.role===r)&&(l==='all'||!e.level||e.level==='all'||e.level===l));
        const choices=matching(role,level);
        const selected=choices.find(e=>e.id===params.get('projectExercise'))||choices.find(e=>project(m).exercises[e.id]?.runningSince)||choices[0];
        const writeURL=(r,l,id)=>{
          const url=new URL(win.location.href);
          for(const [key,value]of [['projectRole',r],['projectLevel',l],['projectExercise',id]]){
            if(value&&value!=='all')url.searchParams.set(key,value);else url.searchParams.delete(key);
          }
          if(url.href!==win.location.href)win.history.replaceState(null,'',url);
        };
        writeURL(role,level,selected?.id);
        const choose=(r,l,id,focus)=>{
          const pool=matching(r,l),next=pool.find(e=>e.id===id)||pool[0];
          if(selected&&selected.id!==next?.id){
            const current=getExercise(m,selected),now=Date.now();
            if(current.runningSince){
              project(m).exercises[selected.id]=updateExercise(current,{elapsed:current.elapsed+Math.max(0,now-current.runningSince),runningSince:0},now);
              save();
            }
          }
          writeURL(r,l,next?.id);render();
          host.querySelector('[data-eng-interview="'+focus+'"]')?.focus({preventScroll:true});
        };
        const picker=el('div',null,'eng-interview-picker');
        const selectField=(labelText,key,options,value,change)=>{
          const label=el('label',labelText),select=el('select');select.dataset.engInterview=key;
          for(const [id,title]of options){const option=el('option',title);option.value=id;select.append(option);}
          select.value=value;select.onchange=()=>change(select.value);label.append(select);picker.append(label);return select;
        };
        selectField('職務','role',Object.entries(roleLabels),role,value=>choose(value,level,selected?.id,'role'));
        selectField('難度','level',Object.entries(levelLabels),level,value=>choose(role,value,selected?.id,'level'));
        const question=selectField('題目','question',choices.map(e=>[e.id,e.title]),selected?.id||'',value=>choose(role,level,value,'question'));
        question.disabled=!choices.length;host.append(picker);
        host.append(el('p',choices.length+' / '+m.exercises.length+' 題'+(selected?' · '+selected.minutes+' 分鐘':''),'eng-interview-count'));
        if(!selected){
          host.append(el('p','這個組合目前沒有題目。'),btn('顯示所有題目',()=>choose('all','all',null,'question')));
          return;
        }
        visibleExercises=[selected];
      }
      for(const e of visibleExercises){
        let row=getExercise(m,e),timerToggle=null,tick=()=>{};
        const persist=(patch,visible)=>{const changes=patch.answer!==undefined||patch.reflection!==undefined?{...patch,writer:editorId}:patch;row=updateExercise(row,changes,Date.now(),visible);project(m).exercises[e.id]=row;save();};
        const section=el('section',null,'eng-exercise');section.dataset.engExercise=e.id;
        section.append(el('h4',e.title),el('p',e.prompt));
        const label=el('label',m.interview?'你的解法與口述稿':'先寫下你的推理'),area=el('textarea');
        area.rows=6;area.value=row.answer;area.dataset.engAnswer=e.id;
        let visibleAnswer=row.answer;area.oninput=()=>{persist({answer:area.value},{answer:visibleAnswer});visibleAnswer=area.value;};label.append(area);section.append(label);
        if(m.interview){
          const timer=el('div',null,'eng-timer'),clock=el('output'),budget=(e.minutes||20)*60;
          clock.dataset.engClock=e.id;clock.setAttribute('aria-label','面試練習時間');
          tick=()=>{const used=timerSeconds(row,Date.now()),remaining=Math.max(0,budget-used);clock.textContent=(used>=budget?'時間到 · 已練習 ':'剩餘 ')+Math.floor((used>=budget?used:remaining)/60)+':'+String((used>=budget?used:remaining)%60).padStart(2,'0');};
          timerToggle=btn(row.runningSince?'暫停':row.elapsed?'繼續計時':'開始計時',()=>{
            const now=Date.now();persist(row.runningSince?{elapsed:row.elapsed+Math.max(0,now-row.runningSince),runningSince:0}:{runningSince:now});
            timerToggle.textContent=row.runningSince?'暫停':'繼續計時';tick();
          });
          timer.append(clock,timerToggle,btn('重新計時',()=>{persist({elapsed:0,runningSince:0});timerToggle.textContent='開始計時';tick();}));
          section.append(timer);tick();
        }
        const actions=el('div',null,'training-actions'),hint=el('p',e.hint,'eng-hint');hint.hidden=!row.hinted;
        actions.append(btn('提示',()=>{persist({hinted:true});hint.hidden=false;}));
        const answer=el('div',null,'eng-answer');answer.hidden=!row.revealed;answer.append(el('h5','對照推導'),el('p',e.answer));
        for(const [index,explanation]of (e.followupAnswers||[]).entries()){
          const detail=el('details',null,'eng-followup-answer');
          detail.append(el('summary','追問 '+(index+1)+'：'+(e.followups[index]||'')),el('p',explanation));answer.append(detail);
        }
        actions.append(btn('對照推導',()=>{if(!row.answer.trim()){status('寫下你的解法後，再展開推導。');area.focus();return;}persist({revealed:true});answer.hidden=false;}));
        if(e.followups?.length){
          const questions=el('ol',null,'eng-followups');const show=()=>{questions.replaceChildren(...e.followups.slice(0,row.followups).map(q=>el('li',q)));};show();
          actions.append(btn('面試官追問',()=>{if(!row.answer.trim()){status('先說明目前解法，再接受追問。');area.focus();return;}persist({followups:Math.min(e.followups.length,row.followups+1)});show();}));section.append(questions);
        }
        section.append(actions,hint,answer);
        const reflection=el('label',m.interview?'追問後的修正與下一次要練的地方':'和推導相比，你會改哪一步？'),notes=el('textarea');
        notes.rows=3;notes.value=row.reflection;let visibleReflection=row.reflection;notes.oninput=()=>{persist({reflection:notes.value},{reflection:visibleReflection});visibleReflection=notes.value;};reflection.append(notes);section.append(reflection);
        const message=el('p','', 'eng-save');message.setAttribute('role','status');
        const roundActions=el('div',null,'training-actions');
        roundActions.append(btn('完成這次練習',()=>{
          try{
            if(row.reviewedAt){message.textContent='這輪已完成。要重新回想，按「開始新一輪」。';return;}
            row=finishRound(row,Date.now());project(m).exercises[e.id]=row;save();
            if(timerToggle)timerToggle.textContent='繼續計時';tick();
            message.textContent=(row.revealed||row.hinted||row.viewedHistory?'參考後反思已儲存':'解法與反思已儲存')+'，七天後再練一次。';
          }catch(error){message.textContent=error.message;}
        }),btn('開始新一輪',()=>{
          project(m).exercises[e.id]=startRound(row,Date.now());save();render();
          status('已開始新一輪，先前的解法與練習紀錄已保留。');
          host.querySelector('[data-eng-answer="'+e.id+'"]')?.focus();
        }));section.append(roundActions,message);
        if(row.reviewedAt)message.textContent='上次完成 '+new Date(row.reviewedAt).toLocaleDateString('zh-TW')+' · '+(row.dueAt<=Date.now()?'今天可以開始新一輪':'下次 '+new Date(row.dueAt).toLocaleDateString('zh-TW'));
        if(row.alternatives.length){
          const alternatives=el('details');alternatives.append(el('summary','其他裝置的解法'));
          for(const draft of row.alternatives){alternatives.append(el('pre',draft.answer),btn('使用這份解法',()=>{
            const previous={answer:row.answer,reflection:row.reflection,updatedAt:row.updatedAt};
            persist({answer:draft.answer,reflection:draft.reflection,alternatives:unique([...row.alternatives.filter(v=>v.answer!==draft.answer||v.reflection!==draft.reflection),...(previous.answer?[previous]:[])])});render();
          }));}section.append(alternatives);
        }
        const history=row.history.filter(hasRoundWork);
        if(history.length){
          const past=el('details',null,'eng-round-history');past.append(el('summary','先前的練習（'+history.length+'）'));
          for(const round of history.slice().reverse()){
            const item=el('section');item.append(el('h5',round.reviewedAt?'完成於 '+new Date(round.reviewedAt).toLocaleDateString('zh-TW'):'先前草稿'),el('pre',round.answer),el('p',round.reflection),el('p',round.hinted||round.revealed||round.viewedHistory?'本輪曾參考提示、推導或先前解法':'本輪未開啟提示、推導與先前解法'));
            past.append(item);
          }
          past.addEventListener('toggle',()=>{if(past.isConnected&&past.open&&!row.viewedHistory)persist({viewedHistory:true});});section.append(past);
        }
        host.append(section);
      }
      if(m.interview)interval=setInterval(()=>{for(const e of visibleExercises){const clock=host?.querySelector('[data-eng-clock="'+e.id+'"]');if(!clock)continue;const s=getExercise(m,e),used=timerSeconds(s,Date.now()),budget=(e.minutes||20)*60,n=used>=budget?used:budget-used;clock.textContent=(used>=budget?'時間到 · 已練習 ':'剩餘 ')+Math.floor(n/60)+':'+String(n%60).padStart(2,'0');}},1000);
    }
    function esc(value){return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
    function reviewPage(m,c,row){
      const packet={format:'engineering-feedback',version:1,course,project:m.id,checkpoint:c.id,artifact:row.artifact,submittedAt:row.completedAt};
      return '<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(m.title)+' · 作品評審</title><style>body{max-width:820px;margin:32px auto;padding:0 20px;font:17px/1.7 system-ui;color:#20342e;background:#fbfaf7}pre{white-space:pre-wrap;overflow-wrap:anywhere;padding:20px;background:#eef3ed}label{display:block;margin:20px 0}input,textarea,select,button{box-sizing:border-box;width:100%;font:inherit;padding:12px}button{background:#17655c;color:white;border:0;cursor:pointer}textarea{min-height:170px}h1{line-height:1.3}</style><main><h1>'+esc(m.title)+'</h1><h2>'+esc(c.title)+'</h2><p>'+esc(c.deliverable)+'</p><pre>'+esc(row.artifact)+'</pre><h2>評審條件</h2><ul>'+c.criteria.map(s=>'<li>'+esc(s)+'</li>').join('')+'</ul><form id="review"><label>評審姓名<input id="name" required autocomplete="name"></label><label>具體回饋<textarea id="comment" required placeholder="指出作品中的具體位置、需要修改的原因，以及下一步驗證方式。"></textarea></label><label>下一步<select id="verdict"><option value="revise">修改後再評審</option><option value="ready">可以進入下一階段</option></select></label><button>下載回饋 JSON</button><p id="status" role="status"></p></form></main><script>const base='+JSON.stringify(packet).replace(/</g,'\\u003c')+';document.getElementById("review").onsubmit=e=>{e.preventDefault();const reviewer=document.getElementById("name").value.trim(),comment=document.getElementById("comment").value.trim();if(!reviewer||!comment)return;const result={...base,reviewer,comment,verdict:document.getElementById("verdict").value,at:Date.now()},a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify(result,null,2)],{type:"application/json"}));a.download=base.project+"-"+base.checkpoint+"-feedback.json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);document.getElementById("status").textContent="已下載回饋，請交回作品作者匯入。"};<'+'/script></html>';
    }
    function exportMarkdown(){const lines=['## 工程實戰作品',''];for(const m of modules){lines.push('### '+m.title,'');for(const c of m.checkpoints){const r=getCheckpoint(m,c);if(!r.artifact&&!r.feedback.length)continue;lines.push('#### '+c.title,'',r.completedAt?'自查完成：'+new Date(r.completedAt).toLocaleDateString('zh-TW'):'草稿','',r.artifact,'','驗收：',...c.criteria.map((s,i)=>'- ['+(r.checks[i]?'x':' ')+'] '+s),'');for(const f of r.feedback)lines.push('評審：'+f.reviewer+'；'+(f.verdict==='ready'?'進入下一階段':'建議修改')+(matchingFeedback(r).includes(f)?'':'（較早版本）'),'',f.comment,'');for(const review of r.revisits)lines.push('隔週回顧：'+new Date(review.at).toLocaleDateString('zh-TW'),'',review.text,'');for(const alternative of r.alternatives)lines.push('另一份草稿：','',alternative.artifact,'');}for(const e of m.exercises){const r=getExercise(m,e);for(const [i,round]of [...r.history,r].entries()){if(!hasRoundWork(round))continue;lines.push('#### '+e.title+' · 第 '+(i+1)+' 輪','',e.prompt,'',round.reviewedAt?'完成：'+new Date(round.reviewedAt).toLocaleDateString('zh-TW'):'草稿','',round.answer,'',round.hinted||round.revealed||round.viewedHistory?'本輪曾參考提示、推導或先前解法':'本輪未開啟提示、推導與先前解法','',round.reflection,'');for(const alternative of round.alternatives)lines.push('另一份解法：','',alternative.answer,'',alternative.reflection,'');}}}return lines.join('\n');}
    function activities(){const events=[];for(const m of modules){for(const c of m.checkpoints){const r=project(m).checkpoints[c.id];if(r?.completedAt)events.push({id:'project-'+m.id+'-'+c.id,when:r.completedAt});for(const v of r?.revisits||[])events.push({id:'project-review-'+m.id+'-'+c.id,when:v.at});}}events.push(...exerciseActivities(state,modules));return events;}
    function summary(){const rows=modules.flatMap(m=>m.checkpoints.map(c=>getCheckpoint(m,c)));return {total:rows.length,completed:rows.filter(r=>r.completedAt).length,reviewed:rows.filter(r=>matchingFeedback(r).length).length,due:rows.filter(r=>r.completedAt&&r.dueAt<=Date.now()).length};}
    function recommendation(container){const next=nextAction(state,modules,Date.now());if(!next)return;const reviewing=['review','practice'].includes(next.kind),s=el('section');s.append(el('h3',reviewing?'回顧工程作品':'把知識做成作品'),el('p',next.module.title+' · '+(next.checkpoint?.title||next.exercise.title)));const b=link(reviewing?'開始回顧':'繼續工程實戰','#engineering-path');b.onclick=e=>{e.preventDefault();open(next.module.id,next.kind==='practice'?'practice':'build',next.checkpoint?.id,next.exercise?.id);};s.append(b);container.append(s);}
    function readingRoute(){const hash=win.location.hash.slice(1);doc.body.classList.toggle('engineering-reading-active',hash==='engineering-reading'||hash.startsWith('eng-reading-'));}
    win.addEventListener('hashchange',()=>{readingRoute();if(win.location.hash!=='#engineering-path'&&interval){clearInterval(interval);interval=null;}});readingRoute();
    win.addEventListener('popstate',()=>{if(win.location.hash==='#engineering-path'){syncURL();win.dispatchEvent(new win.HashChangeEvent('hashchange',{newURL:win.location.href}));}});
    win.addEventListener('storage',event=>{
      if(event.key!==storageKey||!event.newValue)return;
      try{
        mergeInto(state,JSON.parse(event.newValue),course,modules);save(true);
        const editing=host?.contains(doc.activeElement)&&['TEXTAREA','INPUT'].includes(doc.activeElement?.tagName);
        if(host&&win.location.hash==='#engineering-path'&&!editing)render();
        else if(editing)status(storageError||'另一分頁的進度已合併，現在可以繼續編輯。');
      }catch(_){}
    });
    return {storageKey,mount,open,snapshot:()=>copy(state),merge:(a,b)=>merge(a,b,course,modules),exportMarkdown,activities,summary,recommendation,
      searchEntries:()=>modules.map(m=>({id:'engineering-path',chapter:'工程實戰',title:m.title,text:$('eng-lesson-'+m.id)?.textContent||m.subtitle,keywords:m.outcomes.join(' '),nodes:[],href:(()=>{const u=new URL(win.location.href);u.searchParams.set('project',m.id);u.searchParams.set('projectTab','learn');u.hash='engineering-path';return u.href;})(),activate:()=>open(m.id,'learn')}))};
  }
  return {DAY,initial,restore,merge,mergeInto,checkpoint,exercise,updateCheckpoint,complete,receiveFeedback,matchingFeedback,nextAction,timerSeconds,startRound,updateExercise,finishRound,exerciseActivities,mountApp};
});
