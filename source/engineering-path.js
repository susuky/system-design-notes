/* Offline engineering projects, interview practice and reviewable work. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root && root.document) {root.EngineeringReview={reviewEvidence:api.reviewEvidence};if(root.EngineeringData)root.EngineeringPath = api.mountApp(root, root.EngineeringData);}
})(typeof window === 'undefined' ? null : window, function () {
  'use strict';
  const DAY = 86400000;
  const copy = value => JSON.parse(JSON.stringify(value));
  const time = value => Number.isFinite(value) && value >= 0 ? value : 0;
  const text = value => typeof value === 'string' ? value : '';
  const stamp = (value,key,fallback=0) => Object.prototype.hasOwnProperty.call(value,key) ? time(value[key]) : fallback;
  const reviewLevels = ['尚未示範','需要提示','獨立完成並解釋','換條件後能修正'];
  const evidenceFields=[['procedure','重現方式'],['observation','實際觀察'],['decision','取捨與反例']];
  const meaningful=value=>!!text(value).trim()&&!/^(?:x+|todo|tbd|test|n\/a|待補|測試|完成|無|\.\.\.)$/i.test(text(value).trim());
  function submissionEvidence(value){const d=value||{};return Object.fromEntries(evidenceFields.map(([key])=>[key,text(d[key])]));}
  function evidenceStatus(row){
    const evidence=submissionEvidence(row?.evidence),missing=evidenceFields.filter(([key])=>!meaningful(evidence[key])).map(([key,label])=>({key,label}));
    return {kind:'self-reported',complete:meaningful(row?.artifact)&&!missing.length,missing,evidence};
  }
  function evidenceMarkdown(row){return evidenceFields.filter(([key])=>text(row?.evidence?.[key]).trim()).flatMap(([key,label])=>['### '+label,'',row.evidence[key],'']);}
  function feedbackRecord(value) {
    const result={version:value.version===2?2:1,reviewer:text(value.reviewer),comment:text(value.comment),verdict:value.verdict,
      artifact:text(value.artifact),submittedAt:time(value.submittedAt),at:time(value.at)};
    if(result.version===2||Array.isArray(value.evaluation)||value.defense){
      if(value.submissionEvidence)result.submissionEvidence=submissionEvidence(value.submissionEvidence);
      result.evaluation=Array.isArray(value.evaluation)?value.evaluation.map(item=>({criterion:text(item?.criterion),level:Number.isInteger(item?.level)?item.level:-1,evidence:text(item?.evidence)})):[];
      result.defense={prompt:text(value.defense?.prompt),response:text(value.defense?.response),observation:text(value.defense?.observation)};
      if(value.application)result.application={setting:text(value.application.setting),observation:text(value.application.observation),nextStep:text(value.application.nextStep)};
    }
    return result;
  }
  function validateEvaluation(packet, definition) {
    const rows=packet.evaluation;
    if(!Array.isArray(rows)||rows.length!==definition.criteria.length||rows.some((row,i)=>row?.criterion!==definition.criteria[i]||!Number.isInteger(row.level)||row.level<0||row.level>3||!text(row.evidence).trim()))
      throw new Error('請逐項評量目前版本的驗收條件，並寫下具體觀察。');
    if(!text(packet.defense?.prompt).trim()||!text(packet.defense?.response).trim()||!text(packet.defense?.observation).trim())
      throw new Error('請補上改變的條件、學員的回答，以及評審觀察。');
    if(packet.application&&(!['simulation','project','workplace'].includes(packet.application.setting)||!text(packet.application.observation).trim()||!text(packet.application.nextStep).trim()))
      throw new Error('請填入採用情境、實際觀察結果與下一步安排。');
    if(packet.verdict==='ready'&&rows.some(row=>row.level<2))throw new Error('仍有項目需要提示；請選擇修改後再評審，並指出下一次要驗證的部分。');
  }
  function initial(course, modules) {
    return {version:1, course, selected:modules[0]?.id || '', tab:'learn', projects:{}};
  }
  function checkpoint(value, definition) {
    const d = value || {};
    const checks = definition.criteria.map((_, i) => d.checks?.[i] === true);
    const artifact = text(d.artifact);
    const complete = artifact.trim() && checks.every(Boolean) ? time(d.completedAt) : 0;
    return {artifact, evidence:submissionEvidence(d.evidence), checks, writer:text(d.writer), completedAt:complete, dueAt:complete ? time(d.dueAt) || complete + 7 * DAY : 0,
      reflection:text(d.reflection), revisits:Array.isArray(d.revisits) ? d.revisits.filter(x => x && time(x.at) && text(x.text)).map(x=>({at:x.at,text:x.text})) : [],
      artifactAt:stamp(d,'artifactAt',time(d.updatedAt) || complete),
      reflectionAt:stamp(d,'reflectionAt',text(d.reflection) ? time(d.updatedAt) : 0),
      scheduleAt:stamp(d,'scheduleAt',Math.max(complete, ...((d.revisits || []).map?.(x=>time(x?.at)) || []))),
      practice:d.practice&&typeof d.practice==='object'&&!Array.isArray(d.practice)?copy(d.practice):null,
      practiceAt:stamp(d,'practiceAt',d.practice?time(d.updatedAt):0),
      updatedAt:time(d.updatedAt), feedback:Array.isArray(d.feedback) ? d.feedback.filter(x=>x && text(x.reviewer) && text(x.comment) && ['revise','ready'].includes(x.verdict)).map(feedbackRecord) : [],
      alternatives:Array.isArray(d.alternatives) ? d.alternatives.filter(x=>x && text(x.artifact)).map(x=>({artifact:x.artifact,updatedAt:time(x.updatedAt),...(x.evidence?{evidence:submissionEvidence(x.evidence)}:{})})) : []};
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
    if(!row.answer.trim()||!row.reflection.trim())throw new Error('請先補上解法與修正想法，再完成這輪練習。');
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
        const latest=choose(x,y,'artifactAt',r=>[r.artifact,r.evidence,r.checks,r.completedAt]), older=latest===x?y:x, row=copy(latest);
        const sameVersion=r=>r&&r.artifact===row.artifact&&r.completedAt===row.completedAt&&JSON.stringify(r.evidence)===JSON.stringify(row.evidence)&&JSON.stringify(r.checks)===JSON.stringify(row.checks);
        const reflection=choose(sameVersion(x)?x:null,sameVersion(y)?y:null,'reflectionAt',r=>r.reflection);
        row.reflection=reflection.reflection;row.reflectionAt=reflection.reflectionAt;
        const schedule=choose(sameVersion(x)?x:null,sameVersion(y)?y:null,'scheduleAt',r=>r.dueAt);
        row.dueAt=schedule.dueAt;row.scheduleAt=schedule.scheduleAt;
        const practice=choose(x,y,'practiceAt',r=>r.practice);
        row.practice=copy(practice.practice);row.practiceAt=practice.practiceAt;
        row.updatedAt=Math.max(x?.updatedAt||0,y?.updatedAt||0);
        row.feedback=unique([...(x?.feedback||[]),...(y?.feedback||[])]);
        row.revisits=unique([...(x?.revisits||[]),...(y?.revisits||[])]).sort((p,q)=>p.at-q.at);
        const preserve=options.preserveSequential!==false||!row.writer||!older?.writer||row.writer!==older.writer;
        row.alternatives=unique([...(x?.alternatives||[]),...(y?.alternatives||[]),
          ...(preserve&&older?.artifact && (older.artifact!==row.artifact||JSON.stringify(older.evidence)!==JSON.stringify(row.evidence))?[{artifact:older.artifact,evidence:copy(older.evidence),updatedAt:older.updatedAt}]:[])]).filter(v=>v.artifact!==row.artifact||JSON.stringify(submissionEvidence(v.evidence))!==JSON.stringify(row.evidence));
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
      next.alternatives=unique([...(row.alternatives||[]),{artifact:row.artifact,evidence:submissionEvidence(row.evidence),updatedAt:row.updatedAt}]);
    if((patch.artifact!==undefined&&patch.artifact!==row.artifact)||(patch.checks&&JSON.stringify(patch.checks)!==JSON.stringify(row.checks))||(patch.evidence&&JSON.stringify(submissionEvidence(patch.evidence))!==JSON.stringify(submissionEvidence(row.evidence)))) {
      next.artifactAt=now;next.completedAt=0;next.dueAt=0;next.scheduleAt=0;
      next.reflection='';next.reflectionAt=0;
    }
    return next;
  }
  function complete(row, now) {
    if(!meaningful(row.artifact))throw new Error('請寫下實際作品或連結；佔位文字還不能交付。');
    if(!row.checks.length||!row.checks.every(Boolean))throw new Error('請逐項確認驗收條件；還沒做到的項目可以先回去修改。');
    if(row.completedAt)return row;
    const evidence=evidenceStatus(row);
    if(!evidence.complete)throw new Error('交付證據還缺少：'+evidence.missing.map(x=>x.label).join('、')+'。請填入能讓另一人重現與討論的內容。');
    return {...row,artifactAt:now,completedAt:now,dueAt:now+7*DAY,scheduleAt:now,updatedAt:now};
  }
  function matchingFeedback(row) {return (row.feedback||[]).filter(f=>f.artifact===row.artifact && f.submittedAt===row.completedAt && row.completedAt);}
  function latestFeedback(row) {return matchingFeedback(row).sort((a,b)=>b.at-a.at||String(a.reviewer).localeCompare(String(b.reviewer)))[0]||null;}
  function reviewEvidence(row, definition, module) {
    const current=latestFeedback(row||{}),result={current,qualified:false,ready:false,legacy:!!current&&current.version!==2};
    if(!current||!text(current.reviewer).trim()||!text(current.comment).trim()||!['ready','revise'].includes(current.verdict))return result;
    const rows=Array.isArray(current.evaluation)?current.evaluation:[],criteria=definition?.criteria||rows.map(item=>item?.criterion);
    if(!Array.isArray(criteria)||!criteria.length||criteria.some(item=>!text(item).trim())||new Set(criteria).size!==criteria.length||Array.isArray(row.checks)&&row.checks.length!==criteria.length)return result;
    try{validateEvaluation(current,{criteria});if(reviewChallenges(module||{},definition||{}).some(item=>item.application)&&!current.application)return result;}catch(_){return result;}
    return {...result,qualified:true,ready:current.verdict==='ready'};
  }
  function receiveFeedback(state, packet, course, modules, now) {
    const m=modules.find(x=>x.id===packet?.project), c=m?.checkpoints.find(x=>x.id===packet?.checkpoint);
    if(packet?.format!=='engineering-feedback'||![1,2].includes(packet.version)||packet.course!==course||!c)throw new Error('請選擇這份教材匯出的工程評審回饋檔。');
    if(!text(packet.reviewer).trim()||!text(packet.comment).trim()||!['ready','revise'].includes(packet.verdict)||!text(packet.artifact).trim()||!time(packet.submittedAt))throw new Error('回饋必須包含評審姓名、具體意見、結論與對應的作品版本。');
    if(packet.version===2){validateEvaluation(packet,c);if(reviewChallenges(m,c).some(item=>item.application)&&!packet.application)throw new Error('這項作品還需要補上採用或交接後的觀察與下一步。');}
    const row=checkpoint(state.projects[m.id]?.checkpoints[c.id],c);
    const feedback=feedbackRecord({...packet,reviewer:packet.reviewer.trim(),comment:packet.comment.trim(),at:time(packet.at)||now});
    row.feedback=unique([...row.feedback,feedback]);row.updatedAt=now;
    state.projects[m.id] ||= {checkpoints:{},exercises:{}};
    state.projects[m.id].checkpoints[c.id]=row;
    return {current:feedback.artifact===row.artifact&&feedback.submittedAt===row.completedAt,qualified:reviewEvidence(row,c,m).qualified,project:m.id,checkpoint:c.id};
  }
  function nextAction(state, modules, now) {
    const rows=modules.flatMap(m=>m.checkpoints.map(c=>({module:m,checkpoint:c,row:state.projects[m.id]?.checkpoints[c.id]})));
    return rows.filter(x=>x.row&&latestFeedback(x.row)?.verdict==='revise').map(x=>({...x,kind:'revise'}))[0]
      || rows.filter(x=>x.row?.completedAt&&x.row.dueAt<=now).sort((a,b)=>a.row.dueAt-b.row.dueAt).map(x=>({...x,kind:'review'}))[0]
      || modules.flatMap(m=>m.exercises.map(e=>({module:m,exercise:e,row:state.projects[m.id]?.exercises[e.id]}))).filter(x=>x.row?.reviewedAt&&x.row.dueAt<=now).sort((a,b)=>a.row.dueAt-b.row.dueAt).map(x=>({...x,kind:'practice'}))[0]
      || rows.filter(x=>x.module.id===state.selected&&!x.row?.completedAt).map(x=>({...x,kind:'build'}))[0]
      || rows.filter(x=>!x.row?.completedAt).map(x=>({...x,kind:'build'}))[0]
      || rows.sort((a,b)=>(a.row?.dueAt||Infinity)-(b.row?.dueAt||Infinity)).map(x=>({...x,kind:'scheduled'}))[0];
  }
  function timerSeconds(session, now) {return Math.max(0,Math.floor((session.elapsed+(session.runningSince?Math.max(0,now-session.runningSince):0))/1000));}
  function reviewChallenges(module, definition) {
    const options=definition.reviewChallenges||module.reviewChallenges||[];
    return options.filter(item=>item&&text(item.prompt).trim()).map(item=>({prompt:item.prompt,questions:(item.questions||[]).filter(q=>typeof q==='string'),application:text(item.application)}));
  }
  function esc(value){return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
  function reviewPage(course,m,c,row) {
    const packet={format:'engineering-feedback',version:2,course,project:m.id,checkpoint:c.id,artifact:row.artifact,submittedAt:row.completedAt,submissionEvidence:submissionEvidence(row.evidence)};
    const challenges=reviewChallenges(m,c),application=challenges.find(item=>item.application)?.application||'';
    const serial=value=>JSON.stringify(value).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
    const evaluation=c.criteria.map((criterion,i)=>`<fieldset class="criterion"><legend>${esc(criterion)}</legend><label>完成程度<select id="level-${i}" required><option value="">請選擇</option>${reviewLevels.map((label,level)=>`<option value="${level}">${level} · ${label}</option>`).join('')}</select></label><label>你實際看到的證據<textarea id="evidence-${i}" required rows="3" placeholder="指出操作、輸出或決策裡的具體位置；如果還需要修改，請寫清楚怎樣才算達標。"></textarea></label></fieldset>`).join('');
    const script=`const base=${serial(packet)},criteria=${serial(c.criteria)},challenges=${serial(challenges)},needsApplication=${Boolean(application)};
const text=value=>typeof value==='string'?value:'';
${validateEvaluation.toString()}
const get=id=>document.getElementById(id),form=get('review'),status=get('status');
get('challenge-choice').onchange=()=>{const challenge=challenges[Number(get('challenge-choice').value)];get('defense-prompt').value=challenge?.prompt||'';const list=get('questions');list.replaceChildren();for(const question of challenge?.questions||[]){const item=document.createElement('li');item.textContent=question;list.append(item);}};
get('challenge-choice').dispatchEvent(new Event('change'));
form.onsubmit=event=>{event.preventDefault();const evaluation=criteria.map((criterion,i)=>({criterion,level:Number(get('level-'+i).value),evidence:get('evidence-'+i).value.trim()}));const result={...base,reviewer:get('name').value.trim(),comment:get('comment').value.trim(),verdict:get('verdict').value,evaluation,defense:{prompt:get('defense-prompt').value.trim(),response:get('defense-response').value.trim(),observation:get('defense-observation').value.trim()},at:Date.now()};
if(needsApplication)result.application={setting:get('application-setting').value,observation:get('application-observation').value.trim(),nextStep:get('application-next').value.trim()};
try{if(!result.reviewer||!result.comment)throw new Error('請填入評審姓名與下一步回饋。');if(criteria.some((_,i)=>get('level-'+i).value===''))throw new Error('請先完成每一項評量。');validateEvaluation(result,{criteria});const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(result,null,2)],{type:'application/json'}));a.download=base.project+'-'+base.checkpoint+'-feedback.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);status.textContent='已下載回饋 JSON，請交還給作品作者匯入。';}catch(error){status.textContent=error.message;status.focus();}};`;
    return `<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(m.title)} · 作品評審</title><style>body{max-width:820px;margin:32px auto;padding:0 20px;font:17px/1.7 system-ui;color:#20342e;background:#fbfaf7}*{box-sizing:border-box}h1,h2,legend{line-height:1.4;overflow-wrap:anywhere}h1{font-size:1.8rem}h2{font-size:1.3rem;margin-top:34px}pre{white-space:pre-wrap;overflow-wrap:anywhere;padding:20px;background:#eef3ed}label{display:flex;flex-direction:column;gap:8px;margin:18px 0}input,textarea,select,button{width:100%;font:inherit;padding:12px;min-width:0;min-height:44px;border:1px solid #95aaa2;border-radius:5px;background:#fff;color:inherit}textarea{resize:vertical}button{background:#17655c;color:white;border:0;cursor:pointer}fieldset{min-width:0;border:1px solid #bdccc6;border-radius:8px;padding:14px 18px;margin:22px 0}legend{font-weight:650;padding:0 8px}input:focus-visible,textarea:focus-visible,select:focus-visible,button:focus-visible{outline:3px solid #17655c;outline-offset:2px}#status{color:#17655c;white-space:pre-wrap}small{color:#536b61}ul{padding-left:22px}@media(max-width:420px){body{padding:0 14px;margin:20px auto;font-size:16px}fieldset{padding:10px 12px}h1{font-size:1.5rem}}@media print{button{display:none}}</style></head><body><main><h1>${esc(m.title)}</h1><h2>${esc(c.title)}</h2><p>${esc(c.deliverable)}</p><pre>${esc(row.artifact)}</pre>${evidenceFields.filter(([key])=>text(row.evidence?.[key]).trim()).map(([key,label])=>`<section><h2>${esc(label)}</h2><p style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(row.evidence[key])}</p></section>`).join('')}<form id="review"><label>評審姓名<input id="name" required autocomplete="name"></label><h2>逐項看作品</h2><p>2 分：獨立完成並解釋。3 分：遇到條件改變時，能修正方案並驗證結果。</p>${evaluation}<h2>換一個條件，再問一次</h2><label>答辯情境<select id="challenge-choice">${challenges.map((item,i)=>`<option value="${i}">情境 ${i+1}：${esc(item.prompt)}</option>`).join('')}<option value="-1">由評審出題</option></select></label><label>臨時改變的條件<textarea id="defense-prompt" required rows="3" placeholder="出一個作品原本沒處理到的限制，例如不同負載、反對意見或資源砍半。"></textarea></label><ul id="questions"></ul><label>學員如何回答或操作<textarea id="defense-response" required rows="4" placeholder="記下關鍵推理、修改方向與實際執行結果。"></textarea></label><label>評審的觀察<textarea id="defense-observation" required rows="3" placeholder="對方調整了哪個假設？能不能舉出反例並驗證？下次還需要補什麼？"></textarea></label>${application?`<h2>採用與交接的結果</h2><p>${esc(application)}</p><label>練習情境<select id="application-setting"><option value="simulation">角色扮演</option><option value="project">共同專案</option><option value="workplace">工作現場</option></select></label><label>他人接手後發生了什麼<textarea id="application-observation" required rows="4" placeholder="寫出誰做了哪個決定、遇到什麼阻力，以及最後的實際結果。"></textarea></label><label>下一次要驗證什麼<textarea id="application-next" required rows="3" placeholder="寫出負責人、觀察期限，以及繼續推行或調整方案的條件。"></textarea></label>`:''}<h2>交回下一步</h2><label>具體回饋<textarea id="comment" required rows="4" placeholder="先肯定最值得保留的做法，再指出最需要修訂的地方與下次的驗收方式。"></textarea></label><label>結論<select id="verdict"><option value="revise">修改後再評審</option><option value="ready">可以進入下一階段</option></select></label><button type="submit">下載回饋 JSON</button><p id="status" role="status" tabindex="-1"></p></form></main><script>${script}<'+'/script></body></html>`.replace("<'+'/script>",'<'+'/script>');
  }
  function feedbackMarkdown(feedback) {
    const lines=[];
    if(feedback.submissionEvidence)lines.push('受評版本的交付證據：','',...evidenceMarkdown({evidence:feedback.submissionEvidence}));
    for(const item of feedback.evaluation||[])lines.push('- '+item.criterion+'：'+reviewLevels[item.level], '  '+item.evidence);
    if(feedback.defense)lines.push('','答辯條件：'+feedback.defense.prompt,'','回答與操作：'+feedback.defense.response,'','評審觀察：'+feedback.defense.observation);
    if(feedback.application)lines.push('','採用情境：'+({simulation:'角色扮演',project:'共同專案',workplace:'工作現場'}[feedback.application.setting]||feedback.application.setting),'',feedback.application.observation,'','下一步：'+feedback.application.nextStep);
    return lines;
  }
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
    try{lastStored=win.localStorage.getItem(storageKey);state=restore(JSON.parse(lastStored||'null'),course,modules);}catch(_){storageError='這次先在頁面上暫存你的作品，完成後再到「我的進展」匯出保存。';}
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
      }catch(_){storageError='瀏覽器無法寫入儲存空間，請到「我的進展」匯出，以免這次的作品遺失。';status(storageError);return false;}
    }
    function project(m){return state.projects[m.id] ||= {checkpoints:{},exercises:{}};}
    function getCheckpoint(m,c){const p=project(m);return p.checkpoints[c.id] ||= checkpoint(null,c);}
    function getExercise(m,e){const p=project(m);return p.exercises[e.id] ||= exercise();}
    function saveCheckpoint(m,c,patch,visibleArtifact){const p=project(m);p.checkpoints[c.id]=updateCheckpoint(getCheckpoint(m,c),{...patch,writer:editorId},Date.now(),visibleArtifact);save();}
    function download(name,contents,type){const a=link('',URL.createObjectURL(new Blob([contents],{type})));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);}
    function open(id,tab,step,exerciseId,lessonId){
      win.CourseGallery?.work('engineering-path');
      const url=new URL(win.location.href),previousProject=url.searchParams.get('project');
      if(modules.some(m=>m.id===id))state.selected=id;
      if(['learn','build','practice'].includes(tab))state.tab=tab;
      url.searchParams.set('project',state.selected);url.searchParams.set('projectTab',state.tab);
      if(step)url.searchParams.set('projectStep',step);else if(previousProject!==state.selected)url.searchParams.delete('projectStep');
      if(lessonId&&state.tab==='learn')url.searchParams.set('projectLesson',lessonId);else url.searchParams.delete('projectLesson');
      if(exerciseId){url.searchParams.set('projectExercise',exerciseId);url.searchParams.delete('projectRole');url.searchParams.delete('projectLevel');}
      url.hash='engineering-path';const previous=win.location.href;
      if(url.href!==previous)win.history.pushState(null,'',url);save();
      win.dispatchEvent(new win.HashChangeEvent('hashchange',{oldURL:previous,newURL:url.href}));
      if(!((state.tab==='build'&&step)||(state.tab==='learn'&&lessonId))){
        $('engineering-path')?.scrollIntoView({block:'start'});
        $('engineering-path')?.focus({preventScroll:true});
      }
    }
    function syncURL(){const params=new URL(win.location.href).searchParams;if(modules.some(m=>m.id===params.get('project')))state.selected=params.get('project');if(['learn','build','practice'].includes(params.get('projectTab')))state.tab=params.get('projectTab');}
    function focusCheckpoint(target){
      if(target?.id!=='engineering-path'||!host)return false;
      const params=new URL(win.location.href).searchParams;
      const step=state.tab==='build'?params.get('projectStep'):state.tab==='learn'?params.get('projectLesson'):null;
      if(!step)return false;
      const section=state.tab==='build'?[...host.querySelectorAll('[data-eng-checkpoint]')].find(node=>node.dataset.engCheckpoint===step):[...host.querySelectorAll('[data-eng-prerequisite]')].find(node=>node.dataset.engPrerequisite===step);
      if(!section)return false;
      const margin=parseFloat(win.getComputedStyle(section).scrollMarginTop)||0;
      win.scrollTo({top:section.getBoundingClientRect().top+win.scrollY-margin,behavior:'auto'});
      const focus=section.querySelector(state.tab==='build'?'summary':'h4,h5');if(focus){focus.tabIndex=-1;focus.focus({preventScroll:true});}return true;
    }
    function mount(target){host=target;syncURL();render();}
    function render(){
      if(!host)return;if(interval){clearInterval(interval);interval=null;}host.replaceChildren();
      const m=modules.find(x=>x.id===state.selected)||modules[0];if(!m)return;
      const head=el('div',null,'eng-heading');head.append(el('h2','工程實戰'));
      const output=el('p',storageError,'eng-status');output.id='eng-status';output.setAttribute('role','status');output.setAttribute('aria-live','polite');
      const picker=el('nav',null,'eng-projects');picker.setAttribute('aria-label','工程專題');
      for(const item of modules){const b=btn(item.title,()=>open(item.id,'learn'),'eng-project');b.dataset.engProject=item.id;b.setAttribute('aria-pressed',String(item.id===m.id));const complete=item.checkpoints.filter(c=>project(item).checkpoints[c.id]?.completedAt).length;b.append(el('span',item.id==='capstone-principal-leadership'?item.checkpoints.filter(c=>soloRounds(project(item).checkpoints[c.id]).length).length+' / '+item.checkpoints.length+' 題完成獨練':complete+' / '+item.checkpoints.length+' 項自檢完成'));picker.append(b);}
      const selectedStep=new URL(win.location.href).searchParams.get('projectStep')||nextAction(state,[m],Date.now())?.checkpoint?.id||m.checkpoints[0]?.id;
      const entryLevel=state.tab==='build'?m.checkpoints.find(c=>c.id===selectedStep)?.level:state.tab==='learn'?m.entryLevel:'';
      const intro=el('div',null,'eng-intro');intro.append(el('span',entryLevel?entryLevel+' · 完整專題 '+m.level:m.level,'eng-level'),el('h3',m.title),el('p',m.subtitle));
      const actions=el('div',null,'training-actions');const archive=$('eng-download-'+m.id);
      if(archive){const a=link('下載專案 ZIP',archive.href);a.download=archive.download;a.className='button primary';a.dataset.engDownload=m.id;actions.append(a);}
      actions.append(link('閱讀與列印','#eng-reading-'+m.id));intro.append(actions);
      const nav=el('div',null,'eng-tabs');nav.setAttribute('role','group');nav.setAttribute('aria-label','專題步驟');
      for(const [tab,label]of [['learn','教學'],['build','作品與評審'],['practice',m.interview?'模擬面試':'推理練習']]){const b=btn(label,()=>open(m.id,tab));b.dataset.engTab=tab;b.setAttribute('aria-pressed',String(state.tab===tab));nav.append(b);}
      host.append(head,picker,intro,nav,output);
      const selected=picker.querySelector('[aria-pressed="true"]');if(selected)picker.scrollLeft=selected.offsetLeft-picker.offsetLeft;
      if(state.tab==='build')renderBuild(m);else if(state.tab==='practice')renderPractice(m);else renderLearn(m);
      const other=course==='dsa'?'../system-design-notes/index.html#engineering-path':'../data-structures-algorithms-notes/index.html#engineering-path';
      const footer=el('p',null,'eng-cross');footer.append(link(course==='dsa'?'接著挑戰 Raft、服務維運與模型訓練':'補齊並行處理、效能調校與程式碼維護',other));host.append(footer);
    }
    function lessonLink(m,title,lessonId){
      const url=new URL(win.location.href);url.searchParams.set('project',m.id);url.searchParams.set('projectTab','learn');url.searchParams.set('projectLesson',lessonId);url.hash='engineering-path';
      const a=link(title,url.href);a.dataset.engLessonLink=lessonId;
      a.onclick=e=>{if(e.button||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;e.preventDefault();open(m.id,'learn',null,null,lessonId);};return a;
    }
    function renderLearn(m){
      const prereq=el('details',null,'eng-prerequisites');prereq.append(el('summary','先備知識與學習成果'));
      const list=el('ul');for(const s of m.prerequisites){const li=el('li');if(typeof s==='string')li.textContent=s;else li.append(s.lesson?lessonLink(m,s.title,s.lesson):link(s.title,s.href));list.append(li);}prereq.append(list);
      const outcomes=el('ul');for(const s of m.outcomes)outcomes.append(el('li',s));prereq.append(outcomes);host.append(prereq);
      const source=$('eng-lesson-'+m.id);if(source){const lesson=source.cloneNode(true);lesson.removeAttribute('id');lesson.classList.add('eng-lesson');const references=new Map([...lesson.querySelectorAll('[id]')].map(node=>[node.id,'eng-live-'+node.id]));
      for(const node of lesson.querySelectorAll('[id]'))node.id=references.get(node.id);
      for(const node of lesson.querySelectorAll('*'))for(const attr of [...node.attributes]){
        if(attr.name==='id')continue;
        let value=attr.value;
        if(['aria-labelledby','aria-describedby','for'].includes(attr.name))value=value.split(/\s+/).map(id=>references.get(id)||id).join(' ');
        if(['href','xlink:href'].includes(attr.name)&&value.startsWith('#')&&references.has(value.slice(1)))value='#'+references.get(value.slice(1));
        value=value.replace(/url\(#([^)]+)\)/g,(_,id)=>'url(#'+(references.get(id)||id)+')');
        if(value!==attr.value)node.setAttribute(attr.name,value);
      }host.append(lesson);}
      const actions=el('div',null,'training-actions');actions.append(btn('開始第一項實作',()=>open(m.id,'build',m.checkpoints[0]?.id), 'button primary'),btn(m.interview?'開始模擬面試':'用新情境練一次',()=>open(m.id,'practice')));host.append(actions);
    }
    const soloRounds=row=>(row?.practice?.attempts||[]).filter(a=>a.solo?.version===1&&a.solo.stage==='complete');
    const checkpointLabel=row=>latestFeedback(row)?.verdict==='revise'?'待修訂':latestFeedback(row)?.verdict==='ready'?(reviewEvidence(row).ready?'評審通過':'待補逐項評審'):row.completedAt?'自檢完成':soloRounds(row).length?'獨練完成':(row.artifact.trim()||row.checks.some(Boolean))?'進行中':'尚未開始';
    function renderBuild(m){
      const progress=el('p',m.id==='capstone-principal-leadership'?m.checkpoints.filter(c=>soloRounds(getCheckpoint(m,c)).length).length+' / '+m.checkpoints.length+' 題完成獨練':m.checkpoints.filter(c=>getCheckpoint(m,c).completedAt).length+' / '+m.checkpoints.length+' 項自檢完成','eng-progress');host.append(progress);
      const next=nextAction(state,[m],Date.now()), wanted=new URL(win.location.href).searchParams.get('projectStep')||next?.checkpoint?.id||m.checkpoints[0]?.id;
      for(const [i,c] of m.checkpoints.entries()){
        let row=getCheckpoint(m,c);const section=el('details',null,'eng-checkpoint');section.open=c.id===wanted;section.dataset.engCheckpoint=c.id;
        section.addEventListener('toggle',()=>{
          if(!section.isConnected||!section.open||state.tab!=='build')return;
          const url=new URL(win.location.href);
          if(url.hash!=='#engineering-path'||url.searchParams.get('project')!==m.id||url.searchParams.get('projectTab')!=='build')return;
          if(url.searchParams.get('projectStep')!==c.id){url.searchParams.set('projectStep',c.id);win.history.replaceState(win.history.state,'',url);}
          const level=host.querySelector('.eng-level');if(level)level.textContent=c.level?c.level+' · 完整專題 '+m.level:m.level;
        });
        const summary=el('summary');summary.append(el('strong',String(i+1).padStart(2,'0')+'　'+c.title),el('span',checkpointLabel(row)));section.append(summary);
        const body=el('div',null,'eng-checkpoint-body'),deliverable=el('p',c.deliverable);if(c.preparation){deliverable.append(' · ',lessonLink(m,c.preparation.title,c.preparation.lesson));}body.append(deliverable);let refreshFeedback=()=>{};
        const studioHost=el('div');body.append(studioHost);
        const label=el('label','作品與執行結果');const input=el('textarea');input.rows=8;input.value=row.artifact;input.placeholder='貼上程式或作品連結、實際執行輸出，以及你做這個決定的理由。';input.dataset.engArtifact=c.id;label.append(input);body.append(label);
        const saved=el('p','草稿會隨著輸入自動儲存。','eng-save');saved.setAttribute('role','status');
        let visibleArtifact=row.artifact;input.oninput=()=>{input.removeAttribute('aria-invalid');saveCheckpoint(m,c,{artifact:input.value},visibleArtifact);visibleArtifact=input.value;summary.lastChild.textContent=checkpointLabel(getCheckpoint(m,c));refreshFeedback();saved.textContent=storageError||'草稿已儲存';};
        const proof=el('details',null,'eng-submission-evidence'),proofTitle=el('summary','交付證據');proof.dataset.engEvidencePanel=c.id;proof.append(proofTitle);
        const placeholders={procedure:'版本、輸入與重現步驟，例如 python tests/test_worker.py 或 RFC 第 3 節的故障推演。',observation:'執行輸出、量測值、算式或可定位的決策段落，以及觀察結果。',decision:'選擇此方案的代價；哪個反例會讓你改變決策，下一步如何驗證？'};
        const refreshEvidence=()=>{const detail=evidenceStatus(getCheckpoint(m,c));proofTitle.textContent='交付證據 · '+(evidenceFields.length-detail.missing.length)+' / '+evidenceFields.length;};
        for(const [key,title]of evidenceFields){const field=el('label',title),area=el('textarea');area.rows=3;area.dataset.engEvidence=key;area.value=row.evidence[key];area.placeholder=placeholders[key];area.oninput=()=>{const current=getCheckpoint(m,c);saveCheckpoint(m,c,{evidence:{...current.evidence,[key]:area.value}});area.removeAttribute('aria-invalid');summary.lastChild.textContent=checkpointLabel(getCheckpoint(m,c));refreshEvidence();refreshFeedback();saved.textContent=storageError||'草稿已儲存';};field.append(area);proof.append(field);}refreshEvidence();body.append(proof);
        win.LeadershipStudio?.mount(studioHost,{project:m.id,checkpoint:c.id,definition:c,artifact:row.artifact,
          getPractice:()=>copy(getCheckpoint(m,c).practice),
          savePractice:value=>{saveCheckpoint(m,c,{practice:copy(value),practiceAt:Math.max(Date.now(),getCheckpoint(m,c).practiceAt+1)});summary.lastChild.textContent=checkpointLabel(getCheckpoint(m,c));},
          applyArtifact:value=>{input.value=value;input.oninput();input.focus();}});
        const checks=el('fieldset',null,'eng-checks');checks.append(el('legend','驗收條件'));
        c.criteria.forEach((criterion,index)=>{const l=el('label'),check=el('input');check.type='checkbox';check.checked=row.checks[index];check.dataset.engCheck=String(index);check.onchange=()=>{const current=getCheckpoint(m,c),values=current.checks.slice();values[index]=check.checked;saveCheckpoint(m,c,{checks:values});summary.lastChild.textContent=checkpointLabel(getCheckpoint(m,c));refreshFeedback();saved.textContent=storageError||'草稿已儲存';};l.append(check,el('span',criterion));checks.append(l);});body.append(checks,saved);
        const actions=el('div',null,'training-actions');actions.append(btn('完成自查',()=>{try{project(m).checkpoints[c.id]=complete(getCheckpoint(m,c),Date.now());save();render();status('已完成自檢，七天後再來回顧這份作品。');}catch(e){saved.textContent=e.message;const current=getCheckpoint(m,c);if(!meaningful(current.artifact)){input.setAttribute('aria-invalid','true');input.focus();}else if(current.checks.some(value=>!value)){checks.querySelector('input:not(:checked)')?.focus();}else{const missing=evidenceStatus(current).missing;if(missing.length){proof.open=true;const target=proof.querySelector('[data-eng-evidence="'+missing[0].key+'"]');target?.setAttribute('aria-invalid','true');target?.focus();}}}} ,'button primary'));
        actions.append(btn('下載評審頁',()=>{const current=getCheckpoint(m,c);if(!current.completedAt){saved.textContent='完成自查後，就可以把這個版本交給評審。';return;}download(m.id+'-'+c.id+'-review.html',reviewPage(course,m,c,current),'text/html;charset=utf-8');saved.textContent='已下載評審頁，評審可以離線填寫並下載回饋檔。';}));body.append(actions);
        const importLabel=el('label','匯入評審回饋','eng-import');const file=el('input');file.type='file';file.accept='.json,application/json';file.dataset.engFeedback=c.id;importLabel.append(file);body.append(importLabel);
        file.onchange=async()=>{try{const selected=file.files[0];if(!selected)return;const packet=JSON.parse(await selected.text());if(packet.project!==m.id||packet.checkpoint!==c.id)throw new Error('這份回饋屬於另一項作品，請切換到對應項目再匯入。');const result=receiveFeedback(state,packet,course,modules,Date.now());save();open(m.id,'build',c.id);host.querySelector('[data-eng-checkpoint="'+c.id+'"] .eng-feedback')?.scrollIntoView({block:'nearest'});status(result.current?(result.qualified?'回饋已寫入目前這個版本。':'歷史回饋已保留。請下載新版評審頁，補上逐項觀察與條件改變答辯。'):'回饋已保留在歷史紀錄中，對應的是較早的作品版本。');}catch(e){saved.textContent=e.message;}};
        const feedback=el('div',null,'eng-feedback'),latest=latestFeedback(row),headings=[];
        for(const f of row.feedback.slice().sort((a,b)=>b.at-a.at)){
          const entry=el('section'),current=f.artifact===row.artifact&&f.submittedAt===row.completedAt;
          const heading=el('h4');headings.push({heading,review:f});entry.append(heading,el('p',f.comment));
          if(f.evaluation?.length){const list=el('ul',null,'eng-evaluation');for(const item of f.evaluation){const li=el('li');li.append(el('strong',item.criterion),el('span',reviewLevels[item.level],'eng-review-level'),el('p',item.evidence));list.append(li);}entry.append(list);}
          if(f.defense){const defense=el('details',null,'eng-defense');defense.open=current&&f===latest&&f.verdict==='revise';defense.append(el('summary','條件改變與答辯'),el('h5','評審出題'),el('p',f.defense.prompt),el('h5','回答與操作'),el('p',f.defense.response),el('h5','評審觀察'),el('p',f.defense.observation));entry.append(defense);}
          if(f.application){const application=el('div',null,'eng-application');application.append(el('h5','採用與交接 · '+({simulation:'角色扮演',project:'共同專案',workplace:'工作現場'}[f.application.setting]||f.application.setting)),el('p',f.application.observation),el('p','下一步：'+f.application.nextStep));entry.append(application);}
          if(current&&f===latest&&f.verdict==='revise')entry.append(btn('修改這份作品',()=>{input.focus();input.setSelectionRange(input.value.length,input.value.length);input.scrollIntoView({block:'center'});}));
          feedback.append(entry);
        }
        refreshFeedback=()=>{const current=getCheckpoint(m,c),latest=latestFeedback(current);for(const {heading,review:f}of headings){const same=f.artifact===current.artifact&&f.submittedAt===current.completedAt,isLatest=same&&f.at===latest?.at&&f.reviewer===latest?.reviewer&&f.comment===latest?.comment;heading.textContent=f.reviewer+' · '+(f.verdict==='ready'?(reviewEvidence({...current,feedback:[f]},c,m).ready?'可以進入下一階段':'歷史意見 · 待補逐項評審'):'建議修改')+(same?(isLatest?'':' · 已有後續評審'):' · 較早版本');}};refreshFeedback();
        if(row.feedback.length)body.append(feedback);
        if(row.completedAt){const review=el('div',null,'eng-revisit');review.append(el('h4',row.dueAt<=Date.now()?'這份作品到期要回顧了':'隔週回顧 · '+new Date(row.dueAt).toLocaleDateString('zh-TW')));const l=el('label','如果現在換一個限制條件，你會怎麼修改？'),area=el('textarea');area.rows=4;area.value=row.reflection;area.oninput=()=>{const r=getCheckpoint(m,c);r.reflection=area.value;r.reflectionAt=Date.now();r.updatedAt=r.reflectionAt;save();};l.append(area);review.append(l,btn('完成這次回顧',()=>{const r=getCheckpoint(m,c),now=Date.now();if(now<r.dueAt){saved.textContent='回顧排在 '+new Date(r.dueAt).toLocaleDateString('zh-TW')+'，現在可以先記下初步想法。';return;}if(!r.reflection.trim()){saved.textContent='請寫下條件改變後的推理，再完成這次回顧。';return;}r.revisits.push({at:now,text:r.reflection});r.reflection='';r.reflectionAt=now;r.dueAt=now+14*DAY;r.scheduleAt=now;r.updatedAt=now;save();render();status('回顧已完成，下一次排在兩週後。');}));body.append(review);}
        if(row.alternatives.length){const alt=el('details');alt.append(el('summary','其他裝置的草稿'));for(const draft of row.alternatives){const pre=el('pre',[draft.artifact,...evidenceMarkdown(draft)].join('\n'));alt.append(pre,btn('使用這份草稿',()=>{const old=getCheckpoint(m,c);const others=old.alternatives.filter(x=>JSON.stringify(x)!==JSON.stringify(draft));if(old.artifact)others.push({artifact:old.artifact,evidence:copy(old.evidence),updatedAt:old.updatedAt});saveCheckpoint(m,c,{artifact:draft.artifact,evidence:submissionEvidence(draft.evidence),alternatives:unique(others)});render();}));}body.append(alt);}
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
        actions.append(btn('對照推導',()=>{if(!row.answer.trim()){status('先寫下你的解法，再展開對照推導。');area.focus();return;}persist({revealed:true});answer.hidden=false;}));
        if(e.followups?.length){
          const questions=el('ol',null,'eng-followups');const show=()=>{questions.replaceChildren(...e.followups.slice(0,row.followups).map(q=>el('li',q)));};show();
          actions.append(btn('面試官追問',()=>{if(!row.answer.trim()){status('先說明目前的解法，再開啟面試官追問。');area.focus();return;}persist({followups:Math.min(e.followups.length,row.followups+1)});show();}));section.append(questions);
        }
        section.append(actions,hint,answer);
        const reflection=el('label',m.interview?'追問後的修正與下一次要練的地方':'和推導相比，你會改哪一步？'),notes=el('textarea');
        notes.rows=3;notes.value=row.reflection;let visibleReflection=row.reflection;notes.oninput=()=>{persist({reflection:notes.value},{reflection:visibleReflection});visibleReflection=notes.value;};reflection.append(notes);section.append(reflection);
        const message=el('p','', 'eng-save');message.setAttribute('role','status');
        const roundActions=el('div',null,'training-actions');
        roundActions.append(btn('完成這次練習',()=>{
          try{
            if(row.reviewedAt){message.textContent='這輪已經完成了。如果想重新練習回想，請按「開始新一輪」。';return;}
            row=finishRound(row,Date.now());project(m).exercises[e.id]=row;save();
            if(timerToggle)timerToggle.textContent='繼續計時';tick();
            message.textContent=(row.revealed||row.hinted||row.viewedHistory?'參考提示與推導後的反思已儲存':'解法與反思已儲存')+'，七天後再回來練一次。';
          }catch(error){message.textContent=error.message;}
        }),btn('開始新一輪',()=>{
          project(m).exercises[e.id]=startRound(row,Date.now());save();render();
          status('已開始新一輪，之前的解法與練習紀錄都保留在歷史區。');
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
    function exportMarkdown(){const lines=['## 工程實戰作品',''];for(const m of modules){lines.push('### '+m.title,'');for(const c of m.checkpoints){const r=getCheckpoint(m,c);if(!r.artifact&&!r.feedback.length&&!r.practice)continue;lines.push('#### '+c.title,'',r.completedAt?'自檢完成：'+new Date(r.completedAt).toLocaleDateString('zh-TW'):'草稿','',r.artifact,'',...evidenceMarkdown(r),'驗收：',...c.criteria.map((s,i)=>'- ['+(r.checks[i]?'x':' ')+'] '+s),'');for(const f of r.feedback)lines.push('評審：'+f.reviewer+'；'+(f.verdict==='ready'?(reviewEvidence({...r,feedback:[f]},c,m).ready?'進入下一階段':'歷史意見，待補逐項評審'):'建議修改')+(matchingFeedback(r).includes(f)?'':'（較早版本）'),'',f.comment,'',...feedbackMarkdown(f),'');const practice=win.LeadershipStudio?.exportPractice(m.id,c.id,r.practice);if(practice)lines.push(practice,'');for(const review of r.revisits)lines.push('隔週回顧：'+new Date(review.at).toLocaleDateString('zh-TW'),'',review.text,'');for(const alternative of r.alternatives)lines.push('另一份草稿：','',alternative.artifact,'',...evidenceMarkdown(alternative));}for(const e of m.exercises){const r=getExercise(m,e);for(const [i,round]of [...r.history,r].entries()){if(!hasRoundWork(round))continue;lines.push('#### '+e.title+' · 第 '+(i+1)+' 輪','',e.prompt,'',round.reviewedAt?'完成：'+new Date(round.reviewedAt).toLocaleDateString('zh-TW'):'草稿','',round.answer,'',round.hinted||round.revealed||round.viewedHistory?'本輪曾參考提示、推導或先前解法':'本輪未開啟提示、推導與先前解法','',round.reflection,'');for(const alternative of round.alternatives)lines.push('另一份解法：','',alternative.answer,'',alternative.reflection,'');}}}return lines.join('\n');}
    function activities(){const events=[];for(const m of modules){for(const c of m.checkpoints){const r=project(m).checkpoints[c.id];for(const attempt of soloRounds(r))events.push({id:'leadership-solo-'+c.id+'-'+attempt.round,when:attempt.at});if(r?.completedAt)events.push({id:'project-'+m.id+'-'+c.id,when:r.completedAt});for(const v of r?.revisits||[])events.push({id:'project-review-'+m.id+'-'+c.id,when:v.at});}}events.push(...exerciseActivities(state,modules));return events;}
    function summary(){const rows=modules.flatMap(m=>m.checkpoints.map(c=>getCheckpoint(m,c)));return {soloTotal:modules.find(m=>m.id==='capstone-principal-leadership')?.checkpoints.length||0,soloCompleted:rows.filter(r=>soloRounds(r).length).length,soloRounds:rows.reduce((n,r)=>n+soloRounds(r).length,0),total:rows.length,completed:rows.filter(r=>r.completedAt).length,reviewed:rows.filter(r=>reviewEvidence(r).qualified).length,reviewPassed:rows.filter(r=>reviewEvidence(r).ready).length,revisions:rows.filter(r=>latestFeedback(r)?.verdict==='revise').length,due:rows.filter(r=>r.completedAt&&r.dueAt<=Date.now()).length};}
    function recommendation(container){const next=nextAction(state,modules,Date.now());if(!next)return;const reviewing=['review','practice'].includes(next.kind),s=el('section');s.append(el('h3',next.kind==='revise'?'依評審意見修訂':reviewing?'回顧工程作品':'把知識做成作品'),el('p',next.module.title+' · '+(next.checkpoint?.title||next.exercise.title)));const b=link(next.kind==='revise'?'修訂這份作品':reviewing?'開始回顧':'繼續工程實戰','#engineering-path');b.onclick=e=>{e.preventDefault();open(next.module.id,next.kind==='practice'?'practice':'build',next.checkpoint?.id,next.exercise?.id);};s.append(b);container.append(s);}
    function readingRoute(){const hash=win.location.hash.slice(1);doc.body.classList.toggle('engineering-reading-active',hash==='engineering-reading'||hash.startsWith('eng-reading-'));}
    win.addEventListener('hashchange',()=>{readingRoute();if(win.location.hash!=='#engineering-path'&&interval){clearInterval(interval);interval=null;}});readingRoute();
    win.addEventListener('popstate',()=>{if(win.location.hash==='#engineering-path'){syncURL();win.dispatchEvent(new win.HashChangeEvent('hashchange',{newURL:win.location.href}));}});
    win.addEventListener('storage',event=>{
      if(event.key!==storageKey||!event.newValue)return;
      try{
        mergeInto(state,JSON.parse(event.newValue),course,modules);save(true);
        const editing=host?.contains(doc.activeElement)&&['TEXTAREA','INPUT'].includes(doc.activeElement?.tagName);
        if(host&&win.location.hash==='#engineering-path'&&!editing)render();
        else if(editing)status(storageError||'另一個分頁的進度已經合併進來，現在可以繼續編輯。');
      }catch(_){}
    });
    return {storageKey,mount,open,focusCheckpoint,snapshot:()=>copy(state),merge:(a,b)=>merge(a,b,course,modules),exportMarkdown,activities,summary,recommendation,
      searchEntries:()=>modules.map(m=>({id:'engineering-path',chapter:'工程實戰',title:m.title,text:$('eng-lesson-'+m.id)?.textContent||m.subtitle,keywords:m.outcomes.join(' '),nodes:[],href:(()=>{const u=new URL(win.location.href);u.searchParams.set('project',m.id);u.searchParams.set('projectTab','learn');u.hash='engineering-path';return u.href;})(),activate:()=>open(m.id,'learn')}))};
  }
  return {DAY,initial,restore,merge,mergeInto,checkpoint,exercise,updateCheckpoint,submissionEvidence,evidenceStatus,evidenceMarkdown,complete,receiveFeedback,matchingFeedback,latestFeedback,reviewEvidence,reviewLevels,reviewPage,validateEvaluation,feedbackMarkdown,nextAction,timerSeconds,startRound,updateExercise,finishRound,exerciseActivities,mountApp};
});
