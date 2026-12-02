/* Closed-book explanations and transfer practice for every reading unit. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.RecallPractice=api;})(typeof globalThis!=='undefined'?globalThis:this,function(root){
'use strict';
const DAY=86400000,copy=x=>JSON.parse(JSON.stringify(x));
const changes={
dsa:[
['輸入量變成一百萬，另有一半工作藏在切片或複製中。','把迴圈、遞迴深度與資料複製分開估算；說明哪一項先成為瓶頸。'],
['原本全為正數的資料加入負數，而且只能讀取一次。','找出指標能否只向前移動的條件，用最小輸入驗證。'],
['同一筆資料會重複出現，還可能以不同順序抵達。','說明鍵代表什麼、何時更新，以及去重和計數的差異。'],
['輸入可能為空、只有一個節點，尾端也可能接回前方。','逐步追蹤指標，指出最後一個有效連結與停止條件。'],
['相等元素連續出現，資料還會從視窗左側過期。','明確寫出保留或移除相等元素的規則與失效時機。'],
['圖中出現環、平行邊與無法抵達的節點。','分清入列、走訪與完成的時機；用圖上路徑驗證答案。'],
['k 接近 n，而且元素持續抵達、舊資料會失效。','比較排序與堆的更新成本，明確定義目前保存的 k 個元素。'],
['局部最划算的選擇會用掉後續唯一可用的資源。','構造最小反例，或給交換論證中每一步維持的可行性。'],
['所有值都小於目標、都大於目標，或陣列全相等。','寫出區間語意、單調判定，以及每輪確實縮小的範圍。'],
['輸入包含重複值，而且解答數量遠大於記憶體。','說明去重位置、回復狀態與產生器式輸出成本。'],
['答案需要重建實際選擇，還要處理不存在可行解的情況。','定義狀態的完整含義、初始值、依賴順序和重建資訊。'],
['面試官移除原先的排序保證，並要求先交付可運作版本。','重述契約，給可驗證的基準解，再用測試支持優化。'],
['資料會插入或刪除，而且某些邊的權重變成負數。','指出原資料結構或演算法的適用假設，選擇符合更新模式的方案。'],
['排序鍵相同時，原始先後順序有業務意義。','比較穩定性、最壞時間、額外空間和串流輸入限制。'],
['運算值很大，模數也可能不是質數。','標出整除、逆元或數值範圍的必要條件，給失敗案例。'],
['文字包含 emoji、重疊匹配，而且資料分塊抵達。','定義字元單位、匹配位置與跨塊狀態，驗證重疊答案。'],
['你只可用固定記憶體，輸入長度直到結束才知道。','從每個項目的機率推導無偏性，區分單次結果與分布測試。'],
['讀取與更新交錯，查詢區間可能為空或只有一點。','明確定義端點、單位元素與更新如何組合。'],
['刪掉一條邊後，連通性或可行流量會改變。','保留邊的身份，指出哪些不變量需要重算。'],
['線段共線、端點相碰，座標也可能為負數。','列出事件同時發生的順序與精確的幾何判定。'],
['同一鍵會更新，容量可能為零，而且查詢會改變狀態。','說明每個操作後的結構不變量與最壞／攤銷成本。'],
['對手也會選擇最佳回應，最後一步的勝負定義改變。','從終止狀態回推，給出狀態分類和策略成立的理由。'],
['兩個執行緒同時修改資料，讀者又需要一致的查詢結果。','列出可能的交錯順序、原子操作與資料庫／鎖的邊界。'],
['事件時間相同，還有取消事件與中途新增事件。','寫出穩定的事件順序、狀態轉移與終止條件。'],
['不同請求的 token 長度差很多，品質目標與延遲預算同時收緊。','同時檢查數值穩定性、記憶體、排程公平性與近似誤差。']
],
sd:[
['產品把離線報表改成互動查詢，使用者兩秒內需要可用結果。','區分接收、處理與交付事件，重寫可量測的成功條件。'],
['尖峰流量變為三倍，一個副本同時失效。','列單位、尖峰假設、可用容量、排隊與錯誤預算。'],
['CPU 使用率不高，p99 卻突然上升；跨區流量還會收費。','分解等待、運算、記憶體與網路成本，用可反駁的量測定位。'],
['舊版客戶端半年內無法升級，伺服器卻必須改資料格式。','提供相容演進順序、錯誤語意與撤回條件。'],
['資料更新後需要立即撤銷權限，快取節點可能失聯。','說明新鮮度與授權的界線、失效路徑和失聯時的行為。'],
['Worker 提交結果後當機，訊息稍後再次被投遞。','標出提交、確認、去重的順序與可觀察的重複效果。'],
['寫入確認後節點故障，另一筆交易正在讀取相同資料。','定義耐久性、隔離、恢復與索引更新的驗收方式。'],
['連線成功但應用程式超時，部分封包重送。','區分傳輸完成與應用效果，估算連線、重試及逾時預算。'],
['網路分割持續五分鐘，兩區都接到互相衝突的寫入。','對照一致性需求、quorum、leader任期與恢復後的合併規則。'],
['大批次提升吞吐，短請求卻開始排到期限之外。','分解批次等待、執行與傳輸時間，寫出何時提前送出。'],
['一個熱門租戶占據六成流量，而且無法直接拆分其資料。','描述熱點、隔離、重分區與搬遷期間的雙讀寫行為。'],
['整體容量足夠，但某個租戶開始重試風暴。','定義入場、排隊、拒絕與公平性的可觀察結果。'],
['下游失效二十分鐘，上游仍持續接收新工作。','給端到端deadline、有限重試、背壓與復原後的追平方式。'],
['評審突然把預算減半，並要求三週內上線。','比較至少兩個可交付方案，指出犧牲的品質與量測方式。'],
['短網址被撤銷後，全球邊緣節點仍可能持有舊值。','量化撤銷期限、快取失效、儲存一致性與濫用防護。'],
['權限變更與資料同步交錯，而且事故中需要追查誰讀過資料。','把認證、授權、稽核與可觀測性串到實際請求路徑。'],
['產品品質達標，卻因推論成本無法以目前價格提供服務。','連結模型選擇、品質指標、容量、單位成本與產品決策。'],
['一個GPU故障後需要恢復訓練，剩下的網路頻寬也變小。','估算狀態、checkpoint間隔、通訊與恢復進度的代價。'],
['長上下文請求突然增加，短請求的首字延遲變差。','分開prefill/decode，檢查KV cache、批次、限流及排程。'],
['文件刪除、權限撤銷與索引重建同時發生。','追蹤版本、授權、索引落後與檢索品質的驗證資料。'],
['工具回覆不確定是否成功，Agent準備再次執行有副作用的動作。','定義狀態、冪等鍵、權限、人工接手及停止條件。'],
['平均品質提高，但一小群重要使用者的失敗率明顯增加。','設計切片評估、污染檢查、上線門檻和回退觸發條件。'],
['推薦模型變好，但新增特徵來源的延遲與缺值也增加。','驗證線上離線一致性、偏差、降級與端到端產品指標。'],
['多個團隊同時調整模型、檢索與前端，事故責任難以定位。','定義邊界、版本、owner、實驗隔離與跨團隊驗收。']
]};
function initial(course){return {version:1,course,active:null,lessons:{}};}
function catalogue(data,meta){return meta.flatMap(ch=>ch.topics.map(topic=>{const q=data.questions.find(x=>x.lesson===topic.id);const [change,criterion]=changes[data.course][Number(ch.number)-1];return {id:topic.id,chapter:ch.id,title:topic.text,question:q?.prompt||'用自己的話說明「'+topic.text+'」的主要推理。',reference:q?(q.type==='choice'?q.choices[q.answer].text:String(q.answer))+'。'+q.explanation:'以本節推導中的條件、步驟與結果對照。',change,criterion,questionId:q?.id};}));}
function blank(){return {draft:{recall:'',change:'',evidence:''},checks:[false,false,false],reviews:[],updatedAt:0,stage:0,due:0,revealed:false};}
function review(state,id,rating,now=Date.now()){
 if(![0,1,2].includes(rating))throw new Error('請選擇自評結果。');
 const s=copy(state),item=s.lessons[id]||blank();
 if(!['recall','change','evidence'].every(k=>String(item.draft[k]||'').trim()))throw new Error('先寫下推理、條件變更與驗證案例。');
 if(!item.revealed)throw new Error('先展開對照，檢查自己的推理。');
 if(rating===2&&!item.checks.every(Boolean))throw new Error('逐項檢查三個判準，或選擇需要再練的結果。');
 const due=Number(item.due)||0,last=item.reviews.at(-1);
 const canAdvance=(!last||now-last.when>=DAY)&&now>=due;
 item.stage=rating===0?0:rating===1?Math.min(item.stage,1):canAdvance?Math.min(item.stage+1,5):item.stage;
 const days=rating===0?1:rating===1?1:[1,1,3,7,14,30][item.stage];
 item.due=now+days*DAY;item.updatedAt=now;
 item.reviews.push({when:now,rating,stage:item.stage});s.lessons[id]=item;s.active=id;return s;
}
function merge(a,b){
 if(!a)return b?copy(b):null;if(!b)return copy(a);
 const result=copy(a);
 for(const [id,other] of Object.entries(b.lessons||{})){
  const own=result.lessons[id];if(!own){result.lessons[id]=copy(other);continue;}
  const latest=copy(Number(other.updatedAt||0)>Number(own.updatedAt||0)?other:own),older=latest.updatedAt===other.updatedAt?own:other;
  latest.reviews=[...(own.reviews||[]),...(other.reviews||[])].filter((v,i,arr)=>arr.findIndex(w=>w.when===v.when&&w.rating===v.rating)===i).sort((x,y)=>x.when-y.when);
  latest.alternatives=[...(own.alternatives||[]),...(other.alternatives||[])];
  if(JSON.stringify(own.draft)!==JSON.stringify(other.draft)&&Object.values(older.draft||{}).some(Boolean))latest.alternatives.push({draft:copy(older.draft),when:older.updatedAt});
  latest.alternatives=latest.alternatives.filter((v,i,arr)=>arr.findIndex(w=>JSON.stringify(w)===JSON.stringify(v))===i);
  result.lessons[id]=latest;
 }
 return result;
}
let data,meta,tasks=[],state,key,host,uiMessage='';
const $=id=>root.document?.getElementById(id);
function setup(){if(data)return;data=root.CoursePractice;if(!data)return;meta=JSON.parse($('course-meta').textContent);tasks=catalogue(data,meta);key=data.course+'-recall-v1';state=initial(data.course);try{const s=JSON.parse(root.localStorage.getItem(key));if(s?.course===data.course&&s.lessons)state=s;}catch(_){}
}
function save(){try{root.localStorage.setItem(key,JSON.stringify(state));root.dispatchEvent(new root.CustomEvent('course:saved'));uiMessage='已保存';return true;}catch(_){uiMessage='草稿保留在本頁；到「我的進展」匯出即可帶走。';return false;}}
const el=(tag,text,cls)=>{const n=root.document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
function btn(text,fn,cls='button secondary'){const n=el('button',text,cls);n.type='button';n.addEventListener('click',fn);return n;}
function pick(){const now=Date.now();return tasks.filter(t=>state.lessons[t.id]?.due&&state.lessons[t.id].due<=now).sort((a,b)=>state.lessons[a.id].due-state.lessons[b.id].due)[0]||tasks.find(t=>state.lessons[t.id]&&!state.lessons[t.id].reviews.length)||tasks.find(t=>!state.lessons[t.id])||tasks[0];}
function open(id){setup();const task=tasks.find(t=>t.id===id)||pick();state.active=task.id;save();const url=new URL(root.location.href);url.hash='recall-practice';url.searchParams.set('recall',task.id);root.history.pushState(null,'',url);root.dispatchEvent(new root.HashChangeEvent('hashchange'));if(host)render();return true;}
function mount(container){setup();host=container;if(!host||!data)return;const wanted=new URL(root.location.href).searchParams.get('recall');if(tasks.some(t=>t.id===wanted))state.active=wanted;if(!tasks.some(t=>t.id===state.active))state.active=pick().id;render();}
function render(){
 const task=tasks.find(t=>t.id===state.active)||pick(),item=state.lessons[task.id]||(state.lessons[task.id]=blank());host.replaceChildren();host.classList.add('recall-content');
 const controls=el('div',null,'recall-controls'),label=el('label','單元'),select=el('select');select.id='recall-unit';label.htmlFor=select.id;
 for(const ch of meta){const group=el('optgroup');group.label=ch.number+' '+ch.short;for(const t of tasks.filter(x=>x.chapter===ch.id)){const option=el('option',t.title);option.value=t.id;group.append(option);}select.append(group);}select.value=task.id;select.addEventListener('change',()=>open(select.value));
 const read=el('a','回到原理');read.href='#'+task.id;controls.append(label,select,read,btn('下一個到期單元',()=>open(pick().id),'small-button'));host.append(controls);
 const title=el('h3',task.title);host.append(title);
 if(item.reviews.length){const last=item.reviews.at(-1);host.append(el('p','上次自評：'+['需要重建推理','推理清楚，變式再練','三項判準皆達成'][last.rating]+' · 下次回顧 '+new Date(item.due).toLocaleDateString('zh-TW'),'training-small'));}
 const form=el('div',null,'recall-fields'),fields=[
 ['recall','閉卷解釋',task.question],
 ['change','改變條件',task.change+' 請把這個變化套到本節「'+task.title+'」，說明原推理會保留或改動哪些步驟。'],
 ['evidence','用案例驗證','給出具體輸入或事件順序、預期結果，以及會讓錯誤解法露出破綻的邊界。']
 ];
 const status=el('p',uiMessage,'training-small');status.id='recall-save-status';status.setAttribute('role','status');
 for(const [name,labelText,prompt] of fields){const field=el('section'),label=el('label',labelText);label.htmlFor='recall-'+name;const p=el('p',prompt),input=el('textarea');input.id=label.htmlFor;input.rows=4;input.maxLength=16000;input.value=item.draft[name]||'';input.addEventListener('input',()=>{item.draft[name]=input.value;item.updatedAt=Date.now();item.checks=[false,false,false];save();status.textContent=uiMessage;host.querySelectorAll('[data-recall-check]').forEach(n=>n.checked=false);});field.append(label,p,input);form.append(field);}host.append(form,status);
 const reveal=btn(item.revealed?'收起對照':'展開對照與自評',()=>{item.revealed=!item.revealed;item.updatedAt=Date.now();save();render();const target=$('recall-reference')||$('recall-reveal');target?.setAttribute('tabindex','-1');target?.focus({preventScroll:true});target?.scrollIntoView({block:'nearest'});});reveal.id='recall-reveal';reveal.setAttribute('aria-expanded',String(item.revealed));host.append(reveal);
 if(item.revealed){
  const reference=el('section',null,'recall-reference');reference.id='recall-reference';reference.append(el('h4','對照推理'),el('p',task.reference),el('p',task.criterion));
  const criteria=['原問題：答案與理由符合上方推導，並寫出適用條件。','條件變更：說明哪個假設改變，以及解法或設計如何調整。','案例驗證：有具體輸入、預期結果和能區分對錯的邊界。'];
  criteria.forEach((text,i)=>{const label=el('label',null,'recall-check'),input=el('input');input.type='checkbox';input.dataset.recallCheck=String(i);input.checked=!!item.checks[i];input.addEventListener('change',()=>{item.checks[i]=input.checked;item.updatedAt=Date.now();save();status.textContent=uiMessage;});label.append(input,el('span',text));reference.append(label);});
  const actions=el('div',null,'training-actions'),feedback=el('p',null,'recall-feedback');feedback.setAttribute('role','status');feedback.id='recall-feedback';
  ['需要重看原理','變式還要再練','三項都能說清楚'].forEach((label,i)=>{const action=btn(label,()=>{try{state=review(state,task.id,i);save();render();const msg=el('p','已保存自評，下次回顧：'+new Date(state.lessons[task.id].due).toLocaleDateString('zh-TW'),'recall-feedback');msg.setAttribute('role','status');host.prepend(msg);}catch(e){feedback.textContent=e.message;feedback.scrollIntoView({block:'nearest'});}},i===2?'button primary':'button secondary');action.dataset.recallRating=String(i);actions.append(action);});
  reference.append(actions,feedback);host.append(reference);
 }
 if(item.alternatives?.length){const details=el('details'),summary=el('summary','其他裝置的草稿');details.append(summary);for(const version of item.alternatives){details.append(el('p',new Date(version.when).toLocaleString('zh-TW'),'training-small'));for(const [name,label] of fields)if(version.draft[name])details.append(el('h4',label),el('p',version.draft[name]));}host.append(details);}
 const challenge=el('a',data.course==='dsa'?'用陌生題驗證':'進入工程決策演練');challenge.href=data.course==='dsa'?'#transfer-lab':'#principal-lab';challenge.className='recall-next';host.append(challenge);
}
function summary(now=Date.now()){setup();if(!state)return {written:0,due:0,reviewed:0};const values=Object.values(state.lessons);return {written:values.filter(v=>Object.values(v.draft||{}).some(Boolean)).length,due:values.filter(v=>v.due&&v.due<=now).length,reviewed:values.filter(v=>v.reviews?.length).length};}
function snapshot(){setup();return state?copy(state):null;}
function exportMarkdown(){setup();if(!state)return '';const lines=['## 閉卷推理與遷移練習',''];for(const t of tasks){const item=state.lessons[t.id];if(!item||!Object.values(item.draft||{}).some(Boolean))continue;lines.push('### '+t.title,'');for(const [field,label] of [['recall','閉卷解釋'],['change','改變條件'],['evidence','案例驗證']])lines.push('#### '+label,'',item.draft[field]||'尚未撰寫','');if(item.reviews.length)lines.push('最近自評：'+['需要重建推理','變式再練','三項判準達成'][item.reviews.at(-1).rating]+'；下次回顧 '+new Date(item.due).toISOString().slice(0,10),'');}return lines.join('\n');}
if(root.document){root.addEventListener('course:import',()=>{data=null;setup();if(host)render();});root.addEventListener('storage',e=>{if(e.key===key&&e.newValue){try{state=merge(state,JSON.parse(e.newValue));if(host&&!host.closest('[hidden]'))render();}catch(_){}}});}
return {DAY,changes,initial,blank,catalogue,review,merge,mount,open,summary,snapshot,exportMarkdown,get storageKey(){setup();return key;}};
});
