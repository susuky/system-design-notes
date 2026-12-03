(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.LeadershipStudio=api;})(typeof globalThis==='undefined'?null:globalThis,function(root){
'use strict';
const copy=value=>JSON.parse(JSON.stringify(value));
const plain=value=>typeof value==='string'?value:'';
function initial(id,round=0){return {version:1,checkpoint:id,round,phase:'proposal',choice:'',message:'',revision:'',followup:'',usedExample:false,first:null,attempts:[]};}
function restore(raw,id){
 if(!raw||raw.version!==1||raw.checkpoint!==id)return initial(id);
 const s={...initial(id),...copy(raw)};
 s.round=Number.isInteger(s.round)&&s.round>=0?s.round:0;
 s.attempts=Array.isArray(s.attempts)?s.attempts:[];
 s.phase=['proposal','revision','done'].includes(s.phase)?s.phase:'proposal';
 for(const key of ['choice','message','revision','followup'])s[key]=plain(s[key]);
 if(s.phase!=='proposal'&&(!s.first||!s.first.message||!s.first.choice))s.phase='proposal';
 return s;
}
function variant(scenario,state){return scenario.variants[state.round%scenario.variants.length];}
function reveal(scenario,state){
 if(state.phase!=='proposal')return copy(state);
 if(!scenario.choices.some(c=>c.id===state.choice))throw Error('選擇你要採取的行動。');
 if(!state.message.trim())throw Error('請先寫出你打算對對方說的話。');
 return {...copy(state),phase:'revision',first:{choice:state.choice,message:state.message.trim(),round:state.round}};
}
function outcome(scenario,state){
 const selected=scenario.choices.find(c=>c.id===(state.first?.choice||state.choice));
 if(!selected)return null;
 const change=variant(scenario,state);
 return {choice:selected.title,event:selected.event,signals:copy(selected.signals),twist:change.twist,question:change.question};
}
function finish(scenario,state,at=Date.now()){
 if(state.phase==='done')return copy(state);
 if(state.phase!=='revision'||!state.first)throw Error('先提出決定，再處理後續變化。');
 if(!state.revision.trim())throw Error('請寫出掌握新資訊後調整的決定。');
 if(!state.followup.trim())throw Error('請補上接下來要觀察的結果與負責人。');
 const next=copy(state),attempt={round:state.round,first:copy(state.first),revision:state.revision.trim(),followup:state.followup.trim(),usedExample:!!state.usedExample,at};
 next.attempts.push(attempt);next.phase='done';return next;
}
function nextRound(state){
 if(state.phase!=='done')throw Error('先把這次決定帶回作品，再開始下一次。');
 return {...initial(state.checkpoint,state.round+1),attempts:copy(state.attempts)};
}
function artifact(scenario,state){
 const change=variant(scenario,state),result=outcome(scenario,state),first=state.first;
 if(!first||!result)return '';
 return ['# '+scenario.title,'','## 情境',scenario.brief,change.context,'','## 當時各方的顧慮',...scenario.stakeholders.map(p=>'- '+p.name+'：'+p.words),'','## 首次決定',result.choice,first.message,'','## 後續事件',result.event,result.twist,'','## 修訂後的決定',state.revision.trim(),'','## 後續觀察與交接',state.followup.trim(),'','練習條件：'+change.label+'；'+(state.usedExample?'修訂時參考了範例':'自行完成修訂')].join('\n');
}
function exportPractice(project,id,raw){
 const data=root?.LeadershipData;
 if(project!==data?.project||!raw)return '';
 const scenario=data.scenarios.find(s=>s.id===id);if(!scenario)return '';
 const state=restore(raw,id);
 if(!state.attempts.length)return '';
 return '## 領導情境演練歷程\n\n'+state.attempts.map((a,i)=>'### 第 '+(i+1)+' 次\n\n'+artifact(scenario,{...a,phase:'done'})).join('\n\n');
}
function mount(host,options){
 const data=root?.LeadershipData;
 if(!data||options.project!==data.project)return false;
 const scenario=data.scenarios.find(s=>s.id===options.checkpoint);if(!scenario)return false;
 const doc=host.ownerDocument;
 let state=restore(options.getPractice?.(),scenario.id);
 const el=(tag,text,cls)=>{const n=doc.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
 const button=(text,action,primary=false)=>{const b=el('button',text,primary?'button primary':'small-button');b.type='button';b.addEventListener('click',action);return b;};
 const save=()=>options.savePractice?.(copy(state));
 let status;
 function change(action){try{state=action();save();render(true);}catch(error){status.textContent=error.message;status.focus();}}
 function field(parent,label,key,rows){const wrap=el('label',label,'lead-field'),input=el('textarea');input.rows=rows;input.value=state[key];input.dataset.leadField=key;input.setAttribute('aria-label',label);input.addEventListener('input',()=>{state[key]=input.value;save();status.textContent='已儲存草稿';});wrap.append(input);parent.append(wrap);return input;}
 function render(focus=false){
  host.replaceChildren();host.className='lead-studio';
  const changeInfo=variant(scenario,state),heading=el('div',null,'lead-heading'),h=el('h4',scenario.title);
  h.tabIndex=-1;heading.append(el('span',scenario.skill,'lead-skill'),h,el('p',changeInfo.label+' · 第 '+(state.round+1)+' 次練習','lead-round'));host.append(heading);
  const progress=el('ol',null,'lead-steps');progress.setAttribute('aria-label','情境進度');
  ['提出決定','處理新變化','帶回作品'].forEach((label,i)=>{const item=el('li',label);if(i===['proposal','revision','done'].indexOf(state.phase))item.setAttribute('aria-current','step');progress.append(item);});host.append(progress);
  status=el('p','','lead-status');status.setAttribute('role','status');status.tabIndex=-1;
  if(state.phase==='proposal'){
   host.append(el('p',scenario.brief,'lead-brief'),el('p',changeInfo.context,'lead-constraint'));
   const people=el('div',null,'lead-people');for(const person of scenario.stakeholders){const detail=el('details'),summary=el('summary',person.name);detail.append(summary,el('p',person.words),el('p',person.interest,'lead-interest'));people.append(detail);}host.append(people);
   const decisions=el('fieldset',null,'lead-choices');decisions.append(el('legend','你會從哪裡著手？'));
   for(const choice of scenario.choices){const label=el('label',null,'lead-choice'),radio=el('input');radio.type='radio';radio.name='lead-choice-'+scenario.id;radio.value=choice.id;radio.checked=state.choice===choice.id;radio.addEventListener('change',()=>{state.choice=choice.id;save();status.textContent='已儲存選擇';});const content=el('span');content.append(el('strong',choice.title),el('span',choice.reason));label.append(radio,content);decisions.append(label);}host.append(decisions);
   field(host,scenario.prompt,'message',5);
   host.append(button('提出決定，看看接下來',()=>change(()=>reveal(scenario,state)),true));
  }else{
   const first=el('details',null,'lead-first');first.append(el('summary','回看我的首次決定'),el('p',outcome(scenario,state).choice),el('p',state.first.message,'lead-preserve'));host.append(first);
   const result=outcome(scenario,state),event=el('section',null,'lead-event');event.append(el('h5','接下來發生了什麼'),el('p',result.event));
   const signals=el('dl',null,'lead-signals');for(const [name,value]of result.signals){const item=el('div');item.append(el('dt',name),el('dd',value));signals.append(item);}event.append(signals,el('p',result.twist,'lead-twist'),el('p',result.question));host.append(event);
   if(state.phase==='revision'){
    field(host,scenario.revisionPrompt,'revision',5);field(host,scenario.followupPrompt,'followup',3);
    const coach=el('details',null,'lead-coach');coach.append(el('summary','想一下該怎麼改'),el('p',scenario.debrief));
    const example=el('details');example.append(el('summary','看一個處理方式'),el('p',scenario.example));example.addEventListener('toggle',()=>{if(example.open&&!state.usedExample){state.usedExample=true;save();}});coach.append(example);host.append(coach);
    host.append(button('把這次決定帶回作品',()=>{try{const next=finish(scenario,state);options.applyArtifact(artifact(scenario,next));state=next;save();render(true);status.textContent='演練紀錄已經加進下方的正式作品了，你可以繼續修改，再拿去給同事審閱。';}catch(error){status.textContent=error.message;status.focus();}},true));
   }else{
    const done=el('div',null,'lead-done');done.append(el('h5','這次決定已帶回作品'),el('p','往下檢查你的正式作品與交接內容，接著可以請同事用新條件來追問挑戰。'));
    const compare=el('details');compare.append(el('summary','比較初稿與修訂'),el('h6','首次決定'),el('p',state.first.message,'lead-preserve'),el('h6','修訂後'),el('p',state.revision,'lead-preserve'),el('h6','後續觀察'),el('p',state.followup,'lead-preserve'));done.append(compare);
    const actions=el('div',null,'lead-actions');actions.append(button('換個條件再練',()=>change(()=>nextRound(state))),button('回到正式作品',()=>{const section=host.closest('[data-eng-checkpoint]');const input=section?.querySelector('textarea:not([data-lead-field])');input?.scrollIntoView({block:'center'});input?.focus();}));done.append(actions);host.append(done);
   }
  }
  if(state.attempts.length){const history=el('details',null,'lead-history');history.append(el('summary','過去 '+state.attempts.length+' 次決定'));state.attempts.forEach((attempt,i)=>{const detail=el('details');detail.append(el('summary','第 '+(i+1)+' 次 · '+scenario.variants[attempt.round%scenario.variants.length].label),el('pre',artifact(scenario,{...attempt,phase:'done'})));history.append(detail);});host.append(history);}
  host.append(status);if(focus){h.focus({preventScroll:true});h.scrollIntoView({block:'start'});}
 }
 render();return true;
}
return {initial,restore,variant,reveal,outcome,finish,nextRound,artifact,exportPractice,mount};
});
