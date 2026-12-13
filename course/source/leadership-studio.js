(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.LeadershipStudio=api;})(typeof globalThis==='undefined'?null:globalThis,function(root){
'use strict';
const copy=value=>JSON.parse(JSON.stringify(value));
const plain=value=>typeof value==='string'?value:'';
const stages=['proposal','challenge','critique','revision','transfer'];
const stageLabels=['提出決定','回應追問','評閱提案','修訂承諾','換題練習'];
function soloInitial(){return {version:1,stage:'proposal',challenge:{reply:'',answer:'',locked:null},critique:{note:'',verdict:'',evidence:'',locked:null},revision:null,transfer:{recall:'',answer:'',reason:'',locked:null}};}
function initial(id,round=0){return {version:1,checkpoint:id,round,phase:'proposal',choice:'',message:'',revision:'',followup:'',usedExample:false,first:null,attempts:[],solo:soloInitial()};}
function restore(raw,id){
 if(!raw||raw.version!==1||raw.checkpoint!==id)return initial(id);
 const s={...initial(id),...copy(raw)};
 s.round=Number.isInteger(s.round)&&s.round>=0?s.round:0;
 s.attempts=Array.isArray(s.attempts)?s.attempts:[];
 s.phase=['proposal','revision','done'].includes(s.phase)?s.phase:'proposal';
 for(const key of ['choice','message','revision','followup'])s[key]=plain(s[key]);
 if(s.phase!=='proposal'&&(!s.first||!s.first.message||!s.first.choice))s.phase='proposal';
 const saved=raw.solo?.version===1?raw.solo:null,base=soloInitial();
 s.solo={...base,...(saved?copy(saved):{})};
 for(const key of ['challenge','critique','transfer'])s.solo[key]={...base[key],...(saved?.[key]?copy(saved[key]):{})};
 if(s.phase==='proposal')s.solo.stage='proposal';
 else if(!saved)s.solo.stage=s.phase==='done'?'legacy':'challenge';
 else if(![...stages,'complete','legacy'].includes(s.solo.stage))s.solo.stage='challenge';
 return s;
}
function variant(scenario,state){return scenario.variants[state.round%scenario.variants.length];}
function lessonRound(scenario,state){const index=state.round%scenario.solo.reviews.length;return {challenge:scenario.solo.challenge,review:scenario.solo.reviews[index],transfer:scenario.solo.transfers[index]};}
function feedback(question,answer){
 const selected=question.options.find(o=>o.id===answer),expected=question.options.find(o=>o.id===question.answer);
 if(!selected)throw Error('請選擇一個判斷。');
 return {criterion:question.criterion,question:question.prompt,answer:selected.text,matched:answer===question.answer,feedback:selected.feedback,expected:expected.text,reasoning:question.reasoning};
}
function requireStage(state,stage){if(state.phase!=='revision'||state.solo?.stage!==stage)throw Error('請先完成目前這一步。');}
function requireText(value,message){if(!plain(value).trim())throw Error(message);return value.trim();}
function reveal(scenario,state){
 if(state.phase!=='proposal')return copy(state);
 if(!scenario.choices.some(c=>c.id===state.choice))throw Error('選擇你要採取的行動。');
 const message=requireText(state.message,'請先寫出你打算對對方說的話。');
 const next=copy(state);next.phase='revision';next.first={choice:state.choice,message,round:state.round};next.solo={...soloInitial(),stage:'challenge'};return next;
}
function outcome(scenario,state){
 const selected=scenario.choices.find(c=>c.id===(state.first?.choice||state.choice));
 if(!selected)return null;
 const change=variant(scenario,state);
 return {choice:selected.title,event:selected.event,signals:copy(selected.signals),twist:change.twist,question:change.question};
}
function submitChallenge(scenario,state,at=Date.now()){
 requireStage(state,'challenge');if(state.solo.challenge.locked)return copy(state);
 const row=state.solo.challenge,reply=requireText(row.reply,'請先寫下你對這個追問的回覆。');
 feedback(lessonRound(scenario,state).challenge.question,row.answer);
 const next=copy(state);next.solo.challenge.locked={reply,answer:row.answer,at};return next;
}
function startCritique(state){requireStage(state,'challenge');if(!state.solo.challenge.locked)throw Error('請先送出回覆，再評閱兩份提案。');const next=copy(state);next.solo.stage='critique';return next;}
function submitCritique(scenario,state,at=Date.now()){
 requireStage(state,'critique');if(state.solo.critique.locked)return copy(state);
 const row=state.solo.critique,note=requireText(row.note,'請先挑出提案中的一個承諾並改寫。');
 for(const question of lessonRound(scenario,state).review.questions)feedback(question,row[question.id]);
 const next=copy(state);next.solo.critique.locked={note,verdict:row.verdict,evidence:row.evidence,at};return next;
}
function startRevision(state){requireStage(state,'critique');if(!state.solo.critique.locked)throw Error('請先交出評閱，再處理新的限制。');const next=copy(state);next.solo.stage='revision';return next;}
function submitRevision(state,at=Date.now()){
 requireStage(state,'revision');
 const revision=requireText(state.revision,'請寫出拿到新資訊後，你會怎麼調整決定。'),followup=requireText(state.followup,'請補上接下來要觀察什麼結果，以及由誰負責看。');
 const next=copy(state);next.solo.revision={revision,followup,at};next.solo.stage='transfer';return next;
}
function submitTransfer(scenario,state,at=Date.now()){
 requireStage(state,'transfer');if(state.solo.transfer.locked)return copy(state);
 const row=state.solo.transfer,recall=requireText(row.recall,'請先憑記憶寫下這次想帶走的判斷原則。'),reason=requireText(row.reason,'請寫出在這個新情境裡，你會怎麼跟對方說。');
 feedback(lessonRound(scenario,state).transfer.question,row.answer);
 const next=copy(state);next.solo.transfer.locked={recall,answer:row.answer,reason,at};return next;
}
function responses(scenario,state){
 const solo=state.solo;if(!solo||solo.version!==1)return [];
 const round=lessonRound(scenario,state),rows=[];
 if(solo.challenge?.locked)rows.push(feedback(round.challenge.question,solo.challenge.locked.answer));
 if(solo.critique?.locked)for(const question of round.review.questions)rows.push(feedback(question,solo.critique.locked[question.id]));
 if(solo.transfer?.locked)rows.push(feedback(round.transfer.question,solo.transfer.locked.answer));
 return rows;
}
function finish(scenario,state,at=Date.now()){
 if(state.phase==='done')return copy(state);
 requireStage(state,'transfer');
 if(!state.first||!state.solo.challenge.locked||!state.solo.critique.locked||!state.solo.revision||!state.solo.transfer.locked)throw Error('請先完成追問、評閱、修訂和換題練習。');
 const next=copy(state);next.phase='done';next.solo.stage='complete';
 const attempt={round:state.round,first:copy(state.first),revision:state.solo.revision.revision,followup:state.solo.revision.followup,usedExample:!!state.usedExample,solo:copy(next.solo),at};
 next.attempts.push(attempt);return next;
}
function nextRound(state){if(state.phase!=='done')throw Error('請先完成這一輪，再換下一個條件。');return {...initial(state.checkpoint,state.round+1),attempts:copy(state.attempts)};}
function progress(raw,id){
 const state=restore(raw,id||raw?.checkpoint),scenario=root?.LeadershipData?.scenarios.find(s=>s.id===(id||raw?.checkpoint));
 const completed=state.attempts.filter(a=>a.solo?.stage==='complete'),solo=state.solo;
 const completedSteps=solo.stage==='legacy'?0:(state.first?1:0)+(solo.challenge?.locked?1:0)+(solo.critique?.locked?1:0)+(solo.revision?1:0)+(solo.transfer?.locked?1:0);
 const checks=scenario?responses(scenario,state):[];
 return {completedRounds:completed.length,completedSteps,totalSteps:5,stage:solo.stage,label:solo.stage==='complete'?'這輪已完成':solo.stage==='legacy'?'先前情境演練':stageLabels[stages.indexOf(solo.stage)],currentDone:state.phase==='done'&&solo.stage==='complete',lastCompletedAt:Math.max(0,...completed.map(a=>a.at||0)),
  criteria:scenario?scenario.solo.labels.map((label,i)=>({label,answered:checks.filter(r=>r.criterion===i).length,matched:checks.filter(r=>r.criterion===i&&r.matched).length})):[]};
}
function artifact(scenario,state){
 const change=variant(scenario,state),result=outcome(scenario,state),first=state.first;if(!first||!result)return '';
 const lines=['# '+scenario.title,'','## 情境',scenario.brief,change.context,'','## 當時各方的顧慮',...scenario.stakeholders.map(p=>'- '+p.name+'：'+p.words),'','## 首次決定',result.choice,first.message,'','## 後續事件',result.event,result.twist,'','## 修訂後的決定',state.solo?.revision?.revision||state.revision.trim(),'','## 後續觀察與交接',state.solo?.revision?.followup||state.followup.trim()];
 if(state.solo?.challenge?.locked){
  const round=lessonRound(scenario,state),challenge=state.solo.challenge.locked,critique=state.solo.critique.locked,transfer=state.solo.transfer.locked;
  lines.push('','## 利害關係人的追問',round.challenge.speaker+'：'+round.challenge.words,challenge.reply);
  if(critique)lines.push('','## 評閱與改寫',...round.review.proposals.map(p=>p.label+'：'+p.text),critique.note);
  if(transfer)lines.push('','## 換題練習',round.transfer.context,'憑記憶寫下的原則：'+transfer.recall,'我的回應：'+transfer.reason);
  lines.push('','## 首次判斷與案例推理',...responses(scenario,state).flatMap(r=>['','### '+scenario.solo.labels[r.criterion],r.question,'首次選擇：'+r.answer,'案例推理：'+r.reasoning]));
  lines.push('','練習條件：'+change.label+'；'+(state.usedExample?'練習時有展開參考說法':'文字回覆時沒有展開參考說法'));
 }else lines.push('','練習條件：'+change.label+'；'+(state.usedExample?'修訂時有參考範例':'自行完成修訂'));
 return lines.join('\n');
}
function exportPractice(project,id,raw){
 const data=root?.LeadershipData;if(project!==data?.project||!raw)return '';
 const scenario=data.scenarios.find(s=>s.id===id);if(!scenario)return '';
 const state=restore(raw,id);if(!state.attempts.length)return '';
 return '## 領導情境演練歷程\n\n'+state.attempts.map((a,i)=>'### 第 '+(i+1)+' 次\n\n'+artifact(scenario,{...a,phase:'done'})).join('\n\n');
}
function mount(host,options){
 const data=root?.LeadershipData;if(!data||options.project!==data.project)return false;
 const scenario=data.scenarios.find(s=>s.id===options.checkpoint);if(!scenario)return false;
 const doc=host.ownerDocument;let state=restore(options.getPractice?.(),scenario.id),status;
 const el=(tag,text,cls)=>{const n=doc.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
 const button=(text,action,primary=false)=>{const b=el('button',text,primary?'button primary':'small-button');b.type='button';b.addEventListener('click',action);return b;};
 const save=()=>options.savePractice?.(copy(state));
 function change(action,showResult=false){try{state=action();save();render(true,showResult);}catch(error){status.textContent=error.message;status.focus();}}
 function field(parent,label,key,rows,locked=false){
  const parts=key.split('.'),name=parts.pop(),owner=parts.reduce((value,part)=>value[part],state);
  const wrap=el('label',label,'lead-field'),input=el('textarea');input.rows=rows;input.value=plain(owner[name]);input.readOnly=locked;input.dataset.leadField=key;input.setAttribute('aria-label',label);
  input.addEventListener('input',()=>{if(locked)return;owner[name]=input.value;save();status.textContent='已儲存草稿';});wrap.append(input);parent.append(wrap);return input;
 }
 function choices(parent,question,value,onChange,locked=false){
  const set=el('fieldset',null,'lead-choices lead-question');set.dataset.leadQuestion=question.id;set.disabled=locked;set.append(el('legend',question.prompt));
  for(const option of question.options){const label=el('label',null,'lead-choice'),radio=el('input');radio.type='radio';radio.name='lead-'+scenario.id+'-'+question.id;radio.value=option.id;radio.checked=value===option.id;radio.addEventListener('change',()=>{onChange(option.id);save();status.textContent='已儲存判斷';});label.append(radio,el('span',option.text));set.append(label);}parent.append(set);
 }
 function showFeedback(parent,question,answer){
  const result=feedback(question,answer),box=el('section',null,'lead-feedback'),title=el('h5',scenario.solo.labels[result.criterion]);box.dataset.criterion=String(result.criterion);title.tabIndex=-1;
  box.append(title,el('p',result.matched?'這個判斷對得上案例裡的證據。':'這個承諾還缺幾個條件，再回頭對一下。','lead-feedback-result'),el('p',result.feedback),el('p',result.reasoning));
  if(!result.matched)box.append(el('p','照目前的條件來看，較有依據的判斷是：'+result.expected,'lead-feedback-answer'));
  parent.append(box);
 }
 function remembered(){const first=el('details',null,'lead-first');first.append(el('summary','回頭看我第一次的決定'),el('p',outcome(scenario,state).choice),el('p',state.first.message,'lead-preserve'));host.append(first);}
 function originalEvent(withTwist){const result=outcome(scenario,state),event=el('section',null,'lead-event');event.append(el('h5',withTwist?'條件改變了':'你的決定之後'),el('p',result.event));const signals=el('dl',null,'lead-signals');for(const [name,value]of result.signals){const row=el('div');row.append(el('dt',name),el('dd',value));signals.append(row);}event.append(signals);if(withTwist)event.append(el('p',result.twist,'lead-twist'),el('p',result.question));host.append(event);}
 function render(focus=false,showResult=false){
  host.replaceChildren();host.className='lead-studio';host.dataset.leadStage=state.solo.stage;
  const changeInfo=variant(scenario,state),round=lessonRound(scenario,state),heading=el('div',null,'lead-heading'),h=el('h4',scenario.title),summary=progress(state,scenario.id);
  h.tabIndex=-1;heading.append(el('span',scenario.skill,'lead-skill'),h,el('p',changeInfo.label+' · 第 '+(state.round+1)+' 次練習','lead-round'));host.append(heading);
  const steps=el('ol',null,'lead-steps');steps.setAttribute('aria-label','獨自練習進度');stageLabels.forEach((label,i)=>{const item=el('li',label);if(stages[i]===state.solo.stage)item.setAttribute('aria-current','step');if(i<summary.completedSteps)item.className='lead-step-done';steps.append(item);});host.append(steps);
  const meter=el('p',summary.completedSteps+' / 5 步完成'+(summary.completedRounds?' · 已完成 '+summary.completedRounds+' 輪':''),'lead-progress');meter.dataset.leadProgress='';host.append(meter);
  status=el('p','','lead-status');status.setAttribute('role','status');status.tabIndex=-1;
  if(state.phase==='proposal'){
   host.append(el('p',scenario.brief,'lead-brief'),el('p',changeInfo.context,'lead-constraint'));
   const people=el('div',null,'lead-people');for(const person of scenario.stakeholders){const detail=el('details');detail.append(el('summary',person.name),el('p',person.words),el('p',person.interest,'lead-interest'));people.append(detail);}host.append(people);
   const decisions=el('fieldset',null,'lead-choices');decisions.append(el('legend','你會從哪裡著手？'));
   for(const choice of scenario.choices){const label=el('label',null,'lead-choice'),radio=el('input');radio.type='radio';radio.name='lead-choice-'+scenario.id;radio.value=choice.id;radio.checked=state.choice===choice.id;radio.addEventListener('change',()=>{state.choice=choice.id;save();status.textContent='已儲存選擇';});const content=el('span');content.append(el('strong',choice.title),el('span',choice.reason));label.append(radio,content);decisions.append(label);}host.append(decisions);
   field(host,scenario.prompt,'message',5);host.append(button('提出決定，看看接下來',()=>change(()=>reveal(scenario,state)),true));
  }else if(state.solo.stage==='challenge'){
   remembered();originalEvent(false);
   const challenge=el('section',null,'lead-stakeholder');challenge.append(el('h5',round.challenge.speaker),el('p',round.challenge.words));host.append(challenge);
   const row=state.solo.challenge,locked=!!row.locked;
   field(host,round.challenge.replyPrompt,'solo.challenge.reply',4,locked);
   choices(host,round.challenge.question,locked?row.locked.answer:row.answer,value=>{row.answer=value;},locked);
   if(locked){showFeedback(host,round.challenge.question,row.locked.answer);host.append(button('接著評閱兩份提案',()=>change(()=>startCritique(state)),true));}
   else host.append(button('送出回覆',()=>change(()=>submitChallenge(scenario,state),true),true));
  }else if(state.solo.stage==='critique'){
   host.append(el('h5','兩份提案裡，哪些承諾真的站得住腳？','lead-section-title'));
   const facts=el('ul',null,'lead-facts');for(const fact of round.review.facts)facts.append(el('li',fact));host.append(facts);
   const proposals=el('div',null,'lead-proposals');for(const proposal of round.review.proposals){const box=el('section');box.append(el('h5','提案 '+proposal.label),el('p',proposal.text));proposals.append(box);}host.append(proposals);
   const row=state.solo.critique,locked=!!row.locked;
   field(host,round.review.rewritePrompt,'solo.critique.note',4,locked);
   for(const question of round.review.questions)choices(host,question,locked?row.locked[question.id]:row[question.id],value=>{row[question.id]=value;},locked);
   if(locked){for(const question of round.review.questions)showFeedback(host,question,row.locked[question.id]);host.append(button('處理新的限制',()=>change(()=>startRevision(state)),true));}
   else host.append(button('交出評閱',()=>change(()=>submitCritique(scenario,state),true),true));
  }else if(state.solo.stage==='revision'){
   remembered();originalEvent(true);field(host,scenario.revisionPrompt,'revision',5);field(host,scenario.followupPrompt,'followup',3);
   host.append(el('p','把會調整的範圍、資源或決策權寫進新承諾，再寫清楚接下來由誰看什麼結果。','lead-revision-guide'));
   host.append(button('保存修訂，換個場景',()=>change(()=>submitRevision(state)),true));
  }else if(state.solo.stage==='transfer'){
   host.append(el('h5','換個新場景，再試一次','lead-section-title'),el('p',round.transfer.context,'lead-constraint'));
   const row=state.solo.transfer,locked=!!row.locked;
   field(host,round.transfer.recallPrompt,'solo.transfer.recall',3,locked);
   choices(host,round.transfer.question,locked?row.locked.answer:row.answer,value=>{row.answer=value;},locked);
   field(host,round.transfer.reasonPrompt,'solo.transfer.reason',4,locked);
   if(locked){
    showFeedback(host,round.transfer.question,row.locked.answer);
    const example=el('details',null,'lead-coach');example.append(el('summary','參考一段具體說法'),el('p',round.transfer.example));example.addEventListener('toggle',()=>{if(example.open&&!state.usedExample){state.usedExample=true;save();}});host.append(example);
    host.append(button('完成這輪，帶回作品',()=>{if(state.phase==='done')return;try{const next=finish(scenario,state);options.applyArtifact(artifact(scenario,next));state=next;save();render(true);status.textContent='這輪獨自練習已完成，首次判斷、修訂和換題回覆都已經存進作品裡了。';}catch(error){status.textContent=error.message;status.focus();}},true));
   }else host.append(button('交出換題回覆',()=>change(()=>submitTransfer(scenario,state),true),true));
  }else{
   const done=el('div',null,'lead-done');done.append(el('h5',summary.currentDone?'這輪獨自練習已完成':'先前的演練已保留'));
   if(summary.currentDone){
    const criteria=el('ul',null,'lead-criteria-results');for(const row of summary.criteria){const item=el('li');item.append(el('strong',row.label),el('span','首次判斷有 '+row.matched+' / '+row.answered+' 項對得上案例證據'));criteria.append(item);}done.append(criteria);
    const retry=summary.criteria.filter(r=>r.matched<r.answered).map(r=>r.label);done.append(el('p',retry.length?'下一輪換一組條件，可以特別練：'+retry.join('、')+'。':'下一輪換個限制，看看同一套判斷原則要怎麼跟著調整。'));
   }else done.append(el('p','你原本的首次決定、修訂和練習紀錄都還在，可以直接從這裡開始五步獨自練習。'));
   const compare=el('details');compare.append(el('summary','比較首次決定與修訂'),el('h6','首次決定'),el('p',state.first.message,'lead-preserve'),el('h6','修訂後'),el('p',state.solo.revision?.revision||state.revision,'lead-preserve'),el('h6','後續觀察'),el('p',state.solo.revision?.followup||state.followup,'lead-preserve'));done.append(compare);
   const actions=el('div',null,'lead-actions');actions.append(button('換個條件再練',()=>change(()=>nextRound(state)),true),button('回到正式作品',()=>{const section=host.closest('[data-eng-checkpoint]');const input=section?.querySelector('textarea:not([data-lead-field])');input?.scrollIntoView({block:'center'});input?.focus();}));done.append(actions);host.append(done);
  }
  if(state.attempts.length&&(state.solo.stage!=='transfer'||state.solo.transfer.locked)){const history=el('details',null,'lead-history');history.append(el('summary','過去 '+state.attempts.length+' 次決定'));state.attempts.forEach((attempt,i)=>{const detail=el('details');detail.append(el('summary','第 '+(i+1)+' 次 · '+scenario.variants[attempt.round%scenario.variants.length].label),el('pre',artifact(scenario,{...attempt,phase:'done'})));history.append(detail);});host.append(history);}
  host.append(status);if(focus){const target=(showResult&&host.querySelector('.lead-feedback h5'))||h;target.focus({preventScroll:true});target.scrollIntoView({block:'start'});}
 }
 render();return true;
}
return {initial,restore,variant,reveal,outcome,submitChallenge,startCritique,submitCritique,startRevision,submitRevision,submitTransfer,finish,nextRound,artifact,exportPractice,progress,feedback,lessonRound,mount};
});

