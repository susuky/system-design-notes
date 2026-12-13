/* Saved self-explanation practice and an optional server-backed Socratic tutor. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.CourseStudyDialogue=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const prompts={
 dsa:['先用一個最小輸入說明：輸入是什麼，正確輸出應該是什麼？','執行到一半時，哪個條件必須一直成立？用自己的例子走三步。','找一個會讓直覺解法出錯的反例，說明你要改哪一行或哪個條件。','如果輸入放大十倍，時間與空間各會怎樣變化？指出造成變化的操作。','Explain your invariant, a failing example, and the complexity trade-off in English.'],
 sd:['先寫下使用情境、尖峰需求與一個可測量的服務目標。','選出第一個可能到達上限的資源。帶入單位估算，再說明估算的假設。','指定一個故障：哪些使用者會受到影響？系統如何偵測、限制影響並恢復？','如果成本砍半或流量增加十倍，你會改哪個決策？列出接受的代價與驗證方式。','Defend your design in English: state the constraint, rejected alternative, evidence, and rollback trigger.']};
const copy=x=>JSON.parse(JSON.stringify(x));
const hasWork=s=>!!s&&(s.turns?.length||s.draft?.trim()||s.context?.trim()||s.completedAt);
function initial(course){return {version:1,course,sessions:[],active:null,activeAt:0};}
function normalize(raw,course){const state=initial(course);if(!raw||raw.course!==course)return state;state.sessions=(Array.isArray(raw.sessions)?raw.sessions:[]).filter(s=>s&&typeof s.id==='string'&&Array.isArray(s.turns)).map(s=>({...s,turns:s.turns.filter(t=>t&&['user','assistant'].includes(t.role)&&typeof t.content==='string').map(t=>({...t,content:t.content}))}));state.active=state.sessions.some(s=>s.id===raw.active)?raw.active:null;state.activeAt=state.active?(Number(raw.activeAt)||0):0;return state;}
function merge(a,b,course){
 const left=normalize(a,course),right=normalize(b,course),byId=new Map(left.sessions.map(s=>[s.id,s]));
 for(const incoming of right.sessions){
  const old=byId.get(incoming.id);if(!old){byId.set(incoming.id,incoming);continue;}
  const equalTurns=JSON.stringify(old.turns)===JSON.stringify(incoming.turns);
  const newer=(incoming.updatedAt||0)>(old.updatedAt||0)||((incoming.updatedAt||0)===(old.updatedAt||0)&&JSON.stringify(incoming)>JSON.stringify(old));
  const latest=newer?incoming:old,earlier=latest===old?incoming:old;
  const prefix=earlier.turns.every((t,i)=>JSON.stringify(t)===JSON.stringify(latest.turns[i]));
  const differentDraft=old.draft?.trim()&&incoming.draft?.trim()&&old.draft!==incoming.draft;
  byId.set(incoming.id,latest);
  if((!equalTurns&&!prefix)||differentDraft){const id=earlier.id+'-alternate-'+(earlier.updatedAt||earlier.startedAt||0);if(!byId.has(id))byId.set(id,{...earlier,id,context:(earlier.context||'')+'\n（另一台裝置的推理版本）'});}
 }
 left.sessions=[...byId.values()].sort((x,y)=>(x.startedAt||0)-(y.startedAt||0)||x.id.localeCompare(y.id));const leftChosen=!!(left.activeAt||hasWork(left.sessions.find(s=>s.id===left.active))),rightChosen=!!(right.activeAt||hasWork(left.sessions.find(s=>s.id===right.active)));if(right.active&&(!left.active||(rightChosen&&!leftChosen)||(rightChosen===leftChosen&&(right.activeAt>left.activeAt||(right.activeAt===left.activeAt&&right.active>left.active))))){left.active=right.active;left.activeAt=right.activeAt;}left.sessions=left.sessions.filter(s=>hasWork(s)||s.id===left.active);return left;
}
function sameReviewWork(a,b){if(!a||!b)return false;return [...new Set([...Object.keys(a),...Object.keys(b)])].every(key=>(a[key]??'')===(b[key]??''));}
function reviewSessions(dialogue,versions,course){
 const target=course==='sd'?'sd':'dsa',source=normalize({...dialogue,course:target},target);
 source.sessions=source.sessions.filter(session=>{const p=session.review;return p&&versions.some(v=>v.submittedAt&&p.stage===v.stage&&p.revision===v.revision&&p.submittedAt===v.submittedAt&&sameReviewWork(p.work,v.work));});
 if(!source.sessions.some(s=>s.id===source.active)){source.active=null;source.activeAt=0;}return copy(source);
}
function reviewMarkdown(sessions){
 if(!Array.isArray(sessions)||!sessions.length)return '';
 const date=at=>Number.isFinite(at)&&at>0?new Date(at).toISOString():'時間未記錄';
 let out='### AI 評審與改題答辯\n\n';
 for(const s of [...sessions].sort((a,b)=>(a.startedAt||0)-(b.startedAt||0))){const p=s.review||{};
  out+=`#### ${p.title||p.stage||'作品評審'} · 版本 ${p.revision}\n\n送審：${date(p.submittedAt)}\n\n`;
  if(p.challenge)out+=`原始改題：${p.challenge}\n\n`;if(p.english)out+=`English prompt: ${p.english}\n\n`;
  for(const turn of s.turns||[]){const ai=turn.role==='assistant'&&turn.source==='ai';out+=`**${turn.role==='user'?'我的答辯':ai?'AI 導師 · '+(turn.model||'模型未記錄'):'自問提示'} · ${date(turn.at)}**\n\n${turn.content}\n\n`;
   const a=ai&&turn.assessment;if(!a||typeof a!=='object')continue;
   out+=`評審狀態：${a.status||'未記錄'}；結論：${a.verdict||'未記錄'}\n\n${a.summary||''}\n\n`;
   for(const c of Array.isArray(a.criteria)?a.criteria:[]){const index=(p.criterionIds||[]).indexOf(c.id),criterion=index>=0?p.criteria?.[index]:'';out+=`##### ${c.id||'規準'}${criterion?' · '+criterion:''} · ${Number.isFinite(c.score)?c.score+'/3':'未評分'}\n\n證據：${c.evidence||'未記錄'}\n\n評語：${c.feedback||'未記錄'}\n\n`;}
   if(a.challenge)out+=`改題追問：${a.challenge}\n\n`;
   if(a.defense)out+=`答辯狀態：${a.defense.status||'未記錄'}\n\n答辯證據：${a.defense.evidence||'未記錄'}\n\n答辯評語：${a.defense.feedback||'未記錄'}\n\n`;
  }
  if(s.draft?.trim())out+=`**尚未送出的答辯草稿**\n\n${s.draft}\n\n`;
 }return out;
}
function mount(container,{course,onChange}={}){
 const key=course+'-study-dialogue-v1';let state=initial(course),busy=false,controller=null,viewingId=null,saveNotice='';
 try{state=normalize(JSON.parse(localStorage.getItem(key)),course);}catch(_){}
 try{viewingId=sessionStorage.getItem(key+'-active');}catch(_){}
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
 const button=(text,fn)=>{const n=el('button',text,'small-button');n.type='button';n.onclick=fn;return n;};
 function save(){try{localStorage.setItem(key,JSON.stringify(state));saveNotice='';status('已保存');}catch(_){saveNotice='此瀏覽器無法保存。草稿仍在本頁，請從「我的進展」匯出後再離開。';status(saveNotice);}onChange?.();window.dispatchEvent(new CustomEvent('course:saved'));return !saveNotice;}
 function status(text){const n=container.querySelector('.study-status');if(n)n.textContent=saveNotice||text;}
 function current(){const view=state.sessions.find(s=>s.id===viewingId),active=state.sessions.find(s=>s.id===state.active);return view&&(hasWork(view)||view.id===state.active)?view:active||view;}
 function select(id){viewingId=id;state.active=id;state.activeAt=Date.now();try{sessionStorage.setItem(key+'-active',id);}catch(_){}}
 function sessionFor(id,fallback){let session=state.sessions.find(s=>s.id===id);if(!session){session=copy(fallback);state.sessions.push(session);}return session;}
 function open(context,forceNew=false){if(forceNew||!current()||context||current().completedAt){const now=Date.now(),s={id:course+'-'+now+'-'+state.sessions.length,startedAt:now,updatedAt:now,context:context||'',mode:'self',turns:[],draft:'',step:0};state.sessions.push(s);select(s.id);save();}render();}
 function openReview(packet){const prior=[...state.sessions].reverse().find(s=>s.review&&s.review.stage===packet.stage&&s.review.revision===packet.revision&&s.review.submittedAt===packet.submittedAt&&sameReviewWork(s.review.work,packet.work));if(prior){select(prior.id);save();render();return;}const now=Date.now(),review=copy(packet),s={id:course+'-review-'+now+'-'+state.sessions.length,startedAt:now,updatedAt:now,context:JSON.stringify(review,null,2),review,mode:'ai',turns:[],draft:'請依本版作品的每一項評審標準，指出具體證據、最重要的修訂，以及一個改變條件後需要我回答的問題。',step:0};state.sessions.push(s);select(s.id);save();render();}
 function contextFromPage(){const active=document.querySelector('.lesson-unit:not([hidden])');return active?.innerText?.slice(0,6000)||'';}
 function render(){
  if(!current()){const s={id:course+'-'+Date.now(),startedAt:Date.now(),updatedAt:Date.now(),context:'',mode:'self',turns:[],draft:'',step:0};state.sessions.push(s);state.active=s.id;state.activeAt=0;viewingId=s.id;}else if(viewingId!==current().id){viewingId=current().id;try{sessionStorage.setItem(key+'-active',viewingId);}catch(_){}}
  const s=current();container.className='study-dialogue';container.replaceChildren();
  const controls=el('div',undefined,'training-actions'),label=el('label','練習方式'),mode=el('select');mode.id='study-mode';label.htmlFor=mode.id;
  for(const [value,text] of [['self','自問練習'],['ai','AI 導師']]){const option=el('option',text);option.value=value;mode.append(option);}mode.value=s.mode||'self';mode.disabled=busy||!!s.review;mode.onchange=()=>{select(s.id);s.mode=mode.value;s.updatedAt=Date.now();save();render();};controls.append(label,mode,button('另開練習',()=>open('',true)));container.append(controls);
  if(s.review){const banner=el('div',undefined,'study-review-version');banner.append(el('strong',s.review.title+' · 版本 '+s.review.revision),button('回到作品修訂',()=>{if(s.review.purpose==='career-training'){window.CareerTraining?.open?.(s.review.stage);location.hash='career-training';}else{window.ProfessionalPractice?.open(s.review.stage);location.hash='professional-practice';}}));container.append(banner);}
  const context=el('details'),contextLabel=el('summary',s.review?'送審作品與標準':'本次題目與背景');context.append(contextLabel);const contextInput=el('textarea');contextInput.id='study-context';contextInput.setAttribute('aria-label','本次題目與背景');contextInput.placeholder='貼上題目、程式或你正在權衡的設計。';contextInput.value=s.context;contextInput.disabled=busy;contextInput.readOnly=!!s.review;contextInput.oninput=()=>{select(s.id);s.context=contextInput.value;s.updatedAt=Date.now();save();};context.append(contextInput);container.append(context);
  if(s.mode==='ai'){const setup=el('a','AI 連線設定');setup.href='docs/study-service.md';setup.onclick=e=>{if(window.CourseService?.openSetup){e.preventDefault();window.CourseService.openSetup();}};controls.append(setup);}
  const prompt=el('p',s.completedAt?'本次推理已保存。可以回到題目驗證，或另開練習。':s.review?'先檢查送審內容，再送出評審請求；後續可貼上程式片段、執行輸出並回答需求變更。':prompts[course][Math.min(s.step||0,4)],'study-prompt');container.append(prompt);
  const transcript=el('ol',undefined,'study-transcript');transcript.setAttribute('aria-label','推理歷程');for(const turn of s.turns){const li=el('li');li.append(el('strong',turn.role==='user'?'我的推理':turn.source==='ai'?'AI 導師'+(turn.model?' · '+turn.model:'')+(turn.assessment?.status==='needs_evidence'?' · 需補證據':turn.assessment?.status==='reviewed'?' · 逐項規準':''):'自問提示'),document.createTextNode(turn.content));transcript.append(li);}container.append(transcript);
  const answerLabel=el('label','我的推理'),answer=el('textarea');answer.id='study-answer';answerLabel.htmlFor=answer.id;answer.value=s.draft||'';answer.disabled=busy;answer.placeholder='先寫你自己的判斷，再用例子或測量說明。';answer.oninput=()=>{select(s.id);s.draft=answer.value;s.updatedAt=Date.now();save();};container.append(answerLabel,answer);
  const actions=el('div',undefined,'training-actions');const send=button(s.mode==='ai'?(s.review&&!s.turns.length?'送出 AI 評審':'請導師追問'):'保存，下一個追問',()=>submit());send.id='study-send';send.disabled=busy;actions.append(send);
  const cancel=button('停止回覆',()=>controller?.abort());cancel.hidden=!busy;actions.append(cancel,button('完成本次推理',()=>{if(s.draft?.trim()){s.turns.push({role:'user',content:s.draft,at:Date.now()});s.draft='';}if(!s.turns.some(t=>t.role==='user')){status('先留下你的推理。');answer.focus();return;}s.completedAt=Date.now();s.updatedAt=s.completedAt;save();render();status('已保存推理歷程；能力驗證會使用實作與複驗結果。');}));container.append(actions);
  const notice=el('p',saveNotice, 'study-status');notice.setAttribute('role','status');notice.setAttribute('aria-live','polite');container.append(notice);
  if(state.sessions.length>1){const history=el('details');history.append(el('summary','先前的推理'));for(const row of [...state.sessions].reverse()){history.append(button(new Date(row.startedAt).toLocaleDateString('zh-TW')+' · '+(row.context?.slice(0,40)||row.turns.find(t=>t.role==='user')?.content.slice(0,40)||'推理練習'),()=>{select(row.id);save();render();}));}container.append(history);}
 }
 async function submit(){
  if(busy)return;const s=current(),text=s.draft.trim();if(!text){status('先寫下你的推理，才能針對它繼續。');container.querySelector('#study-answer')?.focus();return;}
  const userTurn={role:'user',content:text,at:Date.now()};s.turns.push(userTurn);s.draft='';s.updatedAt=Date.now();save();
  if(s.mode!=='ai'){s.step=Math.min(4,(s.step||0)+1);s.turns.push({role:'assistant',source:'self',content:prompts[course][s.step],at:Date.now()});save();render();container.querySelector('#study-answer')?.focus();return;}
  busy=true;controller=new AbortController();render();status('導師正在閱讀你的推理…');
  const timeout=setTimeout(()=>controller.abort(),60000);
  try{
   const response=await fetch('/api/study-tutor',{method:'POST',headers:{'Content-Type':'application/json','X-Course-Agent':'1',...(sessionStorage.getItem('study-service-token')?{'X-Study-Token':sessionStorage.getItem('study-service-token')}:{})},body:JSON.stringify({course,purpose:s.review?'review':'practice',context:s.context,review:s.review||undefined,messages:s.turns.filter(t=>t.source!=='self').slice(-16).map(({role,content})=>({role,content}))}),signal:controller.signal});
   const payload=await response.json().catch(()=>({error:'請先用學習服務開啟教材，或切回自問練習。'}));
   if(!response.ok)throw new Error(payload.error||'導師暫時無法回覆。');if(typeof payload.reply!=='string'||!payload.reply.trim())throw new Error('導師沒有回傳內容，推理已保留。');
   const target=sessionFor(s.id,s);target.turns.push({role:'assistant',source:'ai',model:typeof payload.model==='string'?payload.model:'',content:payload.reply,assessment:payload.assessment&&typeof payload.assessment==='object'?copy(payload.assessment):null,at:Date.now(),replyTo:userTurn.at});target.updatedAt=Date.now();save();busy=false;render();status(current()?.id!==s.id?'導師回覆已保存在原本的推理練習。':payload.assessment?.status==='needs_evidence'?'請依回覆補上程式或原始輸出，再重新評審。':payload.assessment?.status==='reviewed'?'已保存逐項回饋。接著回答改題追問，或回到作品修訂。':'已收到導師回覆。');
  }catch(error){const target=sessionFor(s.id,s);if(!target.draft?.trim()||target.draft===text){target.turns=target.turns.filter(t=>!(t.role==='user'&&t.at===userTurn.at&&t.content===userTurn.content));target.draft=text;}target.updatedAt=Date.now();busy=false;render();status(error.name==='AbortError'?'回覆已停止，你的推理仍在草稿。':error.message);save();status(error.name==='AbortError'?'回覆已停止，你的推理仍在草稿。':error.message);}
  finally{clearTimeout(timeout);busy=false;controller=null;}
 }
 const api={storageKey:key,snapshot:()=>{const result=copy(state);result.sessions=result.sessions.filter(s=>s.turns.length||s.draft?.trim()||s.context?.trim()||s.completedAt);if(!result.sessions.some(s=>s.id===result.active)){result.active=null;result.activeAt=0;}return result;},merge:(a,b)=>merge(a,b,course),restore:raw=>{state=normalize(raw,course);render();},importState:raw=>{state=merge(state,raw?.state||raw,course);save();render();return api.snapshot();},open,openReview,refresh:render,destroy:()=>controller?.abort(),exportMarkdown:()=>['## 技術推理歷程',...state.sessions.flatMap(s=>['','### '+new Date(s.startedAt).toLocaleDateString('zh-TW'),s.context||'',...s.turns.map(t=>(t.role==='user'?'我的推理：':t.source==='ai'?'AI 導師'+(t.model?'（'+t.model+'）':'')+'：':'自問提示：')+t.content)])].join('\n')};
 window.addEventListener('storage',event=>{if(event.key!==key||!event.newValue)return;try{state=merge(state,JSON.parse(event.newValue),course);if(!container.closest('[hidden]'))render();}catch(_){}});
 render();return api;
}
return {initial,normalize,merge,sameReviewWork,reviewSessions,reviewMarkdown,mount};
});


