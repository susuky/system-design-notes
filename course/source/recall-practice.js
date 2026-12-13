/* Closed-book explanations and transfer practice for every reading unit. */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;if(root)root.RecallPractice=api;})(typeof globalThis!=='undefined'?globalThis:this,function(root){
'use strict';
const DAY=86400000,copy=x=>JSON.parse(JSON.stringify(x));
const changes={
dsa:[
['輸入量放大到一百萬，還有一半的工作量藏在切片或複製裡。','把迴圈次數、遞迴深度與資料複製成本分開估算，說明哪一項會先變成瓶頸。'],
['原本全為正數的資料加入了負數，而且只能掃描一次。','找出指標只往前移動時仍成立的條件，並用最小輸入驗證。'],
['同一筆資料會重複出現，還可能不按順序抵達。','說明鍵值代表什麼、何時更新狀態，以及去重和計數的差異。'],
['輸入可能為空、只有一個節點，尾端也可能接回前面形成環。','逐步追蹤每個指標的變化，指出最後一個有效連結與停止條件。'],
['相等的元素連續出現，舊資料還會從視窗左側過期。','明確寫出保留或移除相等元素的規則，以及資料失效的時機。'],
['圖中出現了環、平行邊，還有無法抵達的節點。','分清楚節點入列、走訪與標記完成的時機，並用實際路徑驗證答案。'],
['k 接近 n，而且新元素持續進來、舊資料也會失效。','比較重新排序與使用 Heap 的更新成本，並明確定義目前維護的 k 個元素。'],
['眼下最划算的局部選擇，會把後續唯一可用的資源用光。','構造一個最小反例，或用交換論證說明每一步都維持可行性的原因。'],
['所有數值都小於目標、都大於目標，或整個陣列的值都相等。','寫清楚搜尋區間的語意、單調判定條件，以及每輪如何確實縮小範圍。'],
['輸入包含重複值，而且所有解答的數量遠超過記憶體上限。','說明在哪一層去重、如何回復狀態，以及改用產生器逐筆輸出的成本。'],
['題目要求重建出實際的選擇過程，還要處理無解的情況。','定義狀態的完整含義、邊界初始值、轉移的依賴順序與回溯重建資訊。'],
['面試官拿掉了原本的排序保證，並要求先交出一個能動的版本。','重述新的輸入契約，先給出可驗證正確性的基準解，再用測試數據支持後續改進。'],
['資料會動態插入或刪除，某些邊的權重還變成負數。','指出原本資料結構或演算法依賴的假設，挑出符合新更新模式的方案。'],
['排序鍵相同時，原本的先後順序帶有業務意義。','比較穩定性、最壞時間複雜度、額外空間開銷，以及面對串流輸入時的限制。'],
['運算過程中的數值很大，而且模數不一定是質數。','標出整除、模逆元與數值溢位的必要條件，並舉出會失敗的案例。'],
['文字裡包含 emoji、重疊匹配，而且資料是分塊送進來的。','定義字元計算單位、匹配起訖位置與跨塊保留的狀態，並驗證重疊答案。'],
['你只能用固定大小的記憶體，且直到資料結束才知道總長度。','從每個元素被選中的機率推導無偏性，並區分單次結果與長期分布測試。'],
['讀取與更新交錯進行，查詢區間還可能為空或只有一個點。','明確定義區間端點、單位元素，以及多次更新要如何合併。'],
['刪掉一條邊之後，整張圖的連通性或可行流量都會改變。','保留每條邊的身份識別，指出哪些不變量需要重新計算。'],
['線段彼此共線、端點相碰，座標也可能是負數。','列出事件同時發生時的處理順序，以及精確不產生誤差的幾何判定方式。'],
['同一個鍵會被反覆更新，容量可能為零，而且查詢本身也會改變狀態。','說明每次操作後仍成立的結構不變量，以及最壞與攤銷時間成本。'],
['對手也會挑對他最有利的回應，最後一步的勝負定義也反過來了。','從終止狀態往回推，給出每個狀態的勝負分類與必勝策略成立的理由。'],
['兩個執行緒同時修改資料，讀者同時還需要一致的查詢結果。','列出可能的交錯執行順序、原子操作選擇，以及資料庫或鎖的保護邊界。'],
['多個事件的時間戳相同，中途還會有取消事件與新增事件。','寫清楚時間相同時的穩定排序規則、狀態轉移邏輯與終止條件。'],
['不同請求的 token 長度落差很大，品質目標與延遲預算又同時收緊。','同時檢查數值穩定性、記憶體用量、排程公平性與近似計算帶來的誤差。']
],
sd:[
['產品把離線報表改成互動式查詢，使用者兩秒內就要看到可用結果。','區分接收、處理與交付三個階段的事件，重寫成可量測的成功條件。'],
['尖峰流量突然變成三倍，同時又有一個副本失效。','列出單位換算、尖峰假設、剩餘可用容量、排隊效應與錯誤預算。'],
['CPU 使用率不高，P99 延遲卻突然飆升，而且跨區流量還會另外計費。','拆解等待、運算、記憶體與網路傳輸成本，用可被反駁的量測定位瓶頸。'],
['舊版客戶端半年內都無法升級，但伺服器端必須先改資料格式。','提出向後相容的演進順序、錯誤語意定義與安全撤回條件。'],
['資料更新後必須立刻撤銷權限，但快取節點這時可能會失聯。','說明資料新鮮度與授權檢查的界線、快取失效路徑，以及節點失聯時的預設行為。'],
['Worker 提交結果後剛好當機，同一則訊息稍後又被重新投遞。','標出提交、確認與去重的執行順序，以及使用者看得到的重複副作用。'],
['寫入確認後節點立刻故障，同時另一筆交易正在讀取同一筆資料。','定義耐久性、隔離層級、故障恢復與索引更新的驗收標準。'],
['TCP 連線成功但應用程式逾時，部分封包已經觸發重送。','區分網路傳輸完成與應用層實際效果，估算連線數、重試次數與逾時預算。'],
['網路分割持續了五分鐘，兩邊分區都接到互相衝突的寫入請求。','對照一致性需求、quorum 設定、leader 任期與網路恢復後的資料合併規則。'],
['放大批次確實拉高了吞吐量，但短請求卻開始排到超過期限。','拆解批次等待、實際執行與傳輸時間，寫清楚什麼條件下應該提前送出。'],
['某個熱門租戶吃掉六成流量，而且他的資料沒辦法直接切分。','描述熱點成因、隔離手段、重新分區策略與搬遷期間的雙讀雙寫行為。'],
['系統整體容量還夠，但某個租戶開始引發重試風暴。','定義入場控制、排隊上限、主動拒絕與多租戶公平性的可觀察指標。'],
['下游服務已經失效二十分鐘，上游卻還在源源不絕地接進新工作。','設計端到端 deadline、有限重試、背壓機制，以及下游恢復後的追平策略。'],
['評審突然把預算砍半，還要求三週內就得上線。','比較至少兩個能準時交付的方案，明確指出犧牲了哪些品質以及如何量測。'],
['短網址已經被撤銷，但全球各地的邊緣節點可能還留著舊的對應值。','量化撤銷生效期限、快取失效機制、儲存層一致性與濫用防護。'],
['權限變更與資料同步同時交錯發生，事後追查事故還需要知道誰讀過資料。','把認證、授權、稽核紀錄與可觀測性完整串進實際請求路徑。'],
['產品品質達標了，但推論成本太高，目前的定價根本撐不住。','把模型選型、品質指標、算力容量、單位請求成本與產品定價決策串起來。'],
['其中一顆 GPU 故障後需要恢復訓練，剩下的可用網路頻寬也縮水了。','估算訓練狀態大小、checkpoint 間隔、跨機通訊量與恢復進度的代價。'],
['長上下文請求突然暴增，導致短請求的首字延遲大幅惡化。','拆開 prefill 與 decode 階段，檢查 KV cache 用量、批次組裝、限流與排程策略。'],
['文件刪除、權限撤銷與向量索引重建三件事同時發生。','追蹤文件版本、授權檢查順序、索引落後時間與檢索品質的驗證資料。'],
['工具呼叫回傳的結果不確定有沒有成功，Agent 卻準備再執行一次有副作用的動作。','定義執行狀態機、冪等鍵、權限邊界、人工接手時機與強制停止條件。'],
['整體平均品質提升了，但一小群核心使用者的失敗率卻明顯飆高。','設計切片評估、資料污染檢查、上線門檻與自動回退的觸發條件。'],
['新推薦模型效果更好，但新接的特徵來源延遲變高、缺值也變多了。','驗證線上與離線特徵一致性、分布偏差、特徵缺失時的降級策略與端到端產品指標。'],
['多個團隊同時改動模型、檢索層與前端介面，出了事故卻很難定位責任。','切清楚系統邊界、版本標記、負責人（owner）、實驗隔離與跨團隊驗收流程。']
]};
function initial(course){return {version:1,course,active:null,lessons:{}};}
function catalogue(data,meta){return meta.flatMap(ch=>ch.topics.map(topic=>{const q=data.questions.find(x=>x.lesson===topic.id);const [change,criterion]=changes[data.course][Number(ch.number)-1];return {id:topic.id,chapter:ch.id,title:topic.text,question:q?.prompt||'用自己的話說明「'+topic.text+'」的主要推理。',reference:q?(q.type==='choice'?q.choices[q.answer].text:String(q.answer))+'。'+q.explanation:'以本節推導中的條件、步驟與結果對照。',change,criterion,questionId:q?.id};}));}
function blank(){return {draft:{recall:'',change:'',evidence:''},checks:[false,false,false],reviews:[],updatedAt:0,stage:0,due:0,revealed:false};}
function review(state,id,rating,now=Date.now()){
 if(![0,1,2].includes(rating))throw new Error('請選擇自評結果。');
 const s=copy(state),item=s.lessons[id]||blank();
 if(!['recall','change','evidence'].every(k=>String(item.draft[k]||'').trim()))throw new Error('先寫下推理、條件變更與驗證案例。');
 if(!item.revealed)throw new Error('先展開對照，檢查自己的推理。');
 if(rating===2&&!item.checks.every(Boolean))throw new Error('請逐項確認三個判準，或選擇「還需要再練」的結果。');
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
function save(){try{root.localStorage.setItem(key,JSON.stringify(state));root.dispatchEvent(new root.CustomEvent('course:saved'));uiMessage='已儲存';return true;}catch(_){uiMessage='草稿先保留在本頁；到「我的進展」匯出就能帶走。';return false;}}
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
 if(item.reviews.length){const last=item.reviews.at(-1);host.append(el('p','上次自評：'+['需要重建推理','推理清楚，變式還要再練','三項判準皆達成'][last.rating]+' · 下次回顧 '+new Date(item.due).toLocaleDateString('zh-TW'),'training-small'));}
 const form=el('div',null,'recall-fields'),fields=[
 ['recall','閉卷解釋',task.question],
 ['change','改變條件',task.change+' 請把這個變化套用到本節「'+task.title+'」，說明原本的推理會保留或改動哪些步驟。'],
 ['evidence','用案例驗證','舉出具體的輸入或事件順序、預期結果，以及能讓錯誤解法露出破綻的邊界條件。']
 ];
 const status=el('p',uiMessage,'training-small');status.id='recall-save-status';status.setAttribute('role','status');
 for(const [name,labelText,prompt] of fields){const field=el('section'),label=el('label',labelText);label.htmlFor='recall-'+name;const p=el('p',prompt),input=el('textarea');input.id=label.htmlFor;input.rows=4;input.maxLength=16000;input.value=item.draft[name]||'';input.addEventListener('input',()=>{item.draft[name]=input.value;item.updatedAt=Date.now();item.checks=[false,false,false];save();status.textContent=uiMessage;host.querySelectorAll('[data-recall-check]').forEach(n=>n.checked=false);});field.append(label,p,input);form.append(field);}host.append(form,status);
 const reveal=btn(item.revealed?'收起對照':'展開對照與自評',()=>{item.revealed=!item.revealed;item.updatedAt=Date.now();save();render();const target=$('recall-reference')||$('recall-reveal');target?.setAttribute('tabindex','-1');target?.focus({preventScroll:true});target?.scrollIntoView({block:'nearest'});});reveal.id='recall-reveal';reveal.setAttribute('aria-expanded',String(item.revealed));host.append(reveal);
 if(item.revealed){
  const reference=el('section',null,'recall-reference');reference.id='recall-reference';reference.append(el('h4','對照推理'),el('p',task.reference),el('p',task.criterion));
  const criteria=['原問題：答案與理由符合上方推導，並寫出適用條件。','條件變更：說明哪個假設改變了，以及解法或設計該如何跟著調整。','案例驗證：有具體輸入、預期結果，以及能區分對錯的邊界案例。'];
  criteria.forEach((text,i)=>{const label=el('label',null,'recall-check'),input=el('input');input.type='checkbox';input.dataset.recallCheck=String(i);input.checked=!!item.checks[i];input.addEventListener('change',()=>{item.checks[i]=input.checked;item.updatedAt=Date.now();save();status.textContent=uiMessage;});label.append(input,el('span',text));reference.append(label);});
  const actions=el('div',null,'training-actions'),feedback=el('p',null,'recall-feedback');feedback.setAttribute('role','status');feedback.id='recall-feedback';
  ['需要重看原理','變式還要再練','三項都能說清楚'].forEach((label,i)=>{const action=btn(label,()=>{try{state=review(state,task.id,i);save();render();const msg=el('p','已儲存自評，下次回顧：'+new Date(state.lessons[task.id].due).toLocaleDateString('zh-TW'),'recall-feedback');msg.setAttribute('role','status');host.prepend(msg);}catch(e){feedback.textContent=e.message;feedback.scrollIntoView({block:'nearest'});}},i===2?'button primary':'button secondary');action.dataset.recallRating=String(i);actions.append(action);});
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
