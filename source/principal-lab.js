/* Principal Engineer: decisions, calculations and reviewable engineering work. */
(function(root,factory){
  const api=factory(typeof module==='object'&&module.exports?require('./principal-data.js'):root.PrincipalData);
  if(typeof module==='object'&&module.exports)module.exports=api;else root.PrincipalLab=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(data){
  'use strict';
  const storageKey='sd-principal-lab-v1',week=7*24*60*60*1000;
  const modules=data.modules||[],cases=data.cases||[],projects=data.projects||[];
  let liveState=null,liveOpen=null,pendingOpen=null;
  const copy=value=>JSON.parse(JSON.stringify(value));
  const esc=value=>String(value==null?'':value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const plain=value=>String(value==null?'':value).replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();
  function initial(){return {version:1,tab:'learn',moduleId:modules[0]&&modules[0].id,caseId:cases[0]&&cases[0].id,modules:{},cases:{},updatedAt:0};}
  function reviewLevel(value){return typeof value==='number'&&Number.isInteger(value)&&value>=0&&value<=3?value:typeof value==='string'&&/^[0-3]$/.test(value)?Number(value):-1;}
  function cleanAlternative(value){const result=copy(value);delete result.alternatives;return result;}
  function sameDraft(a,b){return String(a.notes||'')===String(b.notes||'')&&JSON.stringify(a.answers||{})===JSON.stringify(b.answers||{})&&JSON.stringify(a.writing||{})===JSON.stringify(b.writing||{})&&JSON.stringify(a.reviews||{})===JSON.stringify(b.reviews||{});}
  function alternatives(left,right,current,preserve){const entries=[...(left&&left.alternatives||[]),...(right&&right.alternatives||[])];if(preserve&&left&&right&&!sameDraft(left,right))entries.push(current===left?right:left);const kept=[];for(const entry of entries){const value=cleanAlternative(entry);if(!sameDraft(value,current)&&!kept.some(x=>sameDraft(x,value)))kept.push(value);}return kept;}
  function normalize(raw){
    const state=initial();
    if(!raw||typeof raw!=='object'||Array.isArray(raw))return state;
    if(['learn','cases','projects','portfolio'].includes(raw.tab))state.tab=raw.tab;
    if(modules.some(x=>x.id===raw.moduleId))state.moduleId=raw.moduleId;
    if(cases.some(x=>x.id===raw.caseId))state.caseId=raw.caseId;
    for(const module of modules){const d=raw.modules&&raw.modules[module.id];if(d&&typeof d==='object'&&!Array.isArray(d))state.modules[module.id]={notes:String(d.notes||''),reviews:copy(d.reviews||{}),updatedAt:Number(d.updatedAt)||0,openedAt:Number(d.openedAt)||0,assisted:!!d.assisted,alternatives:(Array.isArray(d.alternatives)?d.alternatives:[]).map(cleanAlternative)};}
    for(const scenario of cases){const c=raw.cases&&raw.cases[scenario.id];if(!c||typeof c!=='object')continue;
      const saved={stageId:scenario.stages.some(s=>s.id===c.stageId)?c.stageId:scenario.stages[0].id,stages:{},reflection:String(c.reflection||''),reviewedAt:Number(c.reviewedAt)||0,updatedAt:Number(c.updatedAt)||0};
      for(const stage of scenario.stages){const d=c.stages&&c.stages[stage.id];if(!d||typeof d!=='object')continue;saved.stages[stage.id]={answers:copy(d.answers||{}),writing:copy(d.writing||{}),reviews:copy(d.reviews||{}),attempts:Number(d.attempts)||0,assisted:!!d.assisted,lastResult:d.lastResult?copy(d.lastResult):null,submittedAt:Number(d.submittedAt)||0,reviewDueAt:Number(d.reviewDueAt)||0,updatedAt:Number(d.updatedAt)||0,alternatives:(Array.isArray(d.alternatives)?d.alternatives:[]).map(cleanAlternative)};}
      state.cases[scenario.id]=saved;
    }
    state.updatedAt=Number(raw.updatedAt)||0;return state;
  }
  function mergeStates(a,b,preserveAlternatives=true){
    a=normalize(a);b=normalize(b);const merged=copy(b.updatedAt>a.updatedAt?b:a);
    for(const module of modules){const left=a.modules[module.id],right=b.modules[module.id];if(left||right){const latest=!left?right:!right?left:right.updatedAt>left.updatedAt?right:left;merged.modules[module.id]=copy(latest);merged.modules[module.id].alternatives=alternatives(left,right,latest,preserveAlternatives);}}
    for(const scenario of cases){const left=a.cases[scenario.id],right=b.cases[scenario.id];if(!left&&!right)continue;
      const next=copy(!left?right:!right?left:right.updatedAt>left.updatedAt?right:left);next.stages={};
      for(const stage of scenario.stages){const l=left&&left.stages[stage.id],r=right&&right.stages[stage.id];if(l||r){const latest=!l?r:!r?l:r.updatedAt>l.updatedAt?r:l;next.stages[stage.id]=copy(latest);next.stages[stage.id].alternatives=alternatives(l,r,latest,preserveAlternatives);}}
      merged.cases[scenario.id]=next;
    }return merged;
  }
  function snapshot(){if(liveState)return copy(liveState);try{return normalize(JSON.parse(globalThis.localStorage.getItem(storageKey)||'null'));}catch(e){return initial();}}
  function findCase(id){const value=cases.find(c=>c.id===id);if(!value)throw new Error('未知的決策演練：'+id);return value;}
  function findStage(id,stageId){const scenario=findCase(id),stage=scenario.stages.find(s=>s.id===stageId);if(!stage)throw new Error('未知的演練階段：'+stageId);return stage;}
  function evaluate(caseId,stageId,answers){
    const stage=findStage(caseId,stageId),checks=[],errors=[];
    for(const q of stage.questions||[]){const raw=answers&&answers[q.id],empty=raw===undefined||raw===null||String(raw).trim()==='';
      let valid=!empty,actual=raw,pass=false;
      if(q.type==='number'){
        actual=empty?null:Number(raw);valid=!empty&&Number.isFinite(actual);
        if(valid&&q.min!==undefined)valid=actual>=q.min;if(valid&&q.max!==undefined)valid=actual<=q.max;
        if(valid){const expected=q.answers||[q.answer];pass=expected.some(x=>Math.abs(actual-Number(x))<=(q.tolerance===undefined?1e-6:Number(q.tolerance)));}
      }else{
        actual=empty?'':String(raw);valid=!empty&&(q.options||[]).some(o=>String(o.value)===actual);
        if(valid)pass=(q.answers||[q.answer]).some(x=>String(x)===actual);
      }
      if(!valid)errors.push({id:q.id,label:q.label,message:'請'+(q.type==='number'?'填入有效數字':'選擇一項答案')+'：'+q.label});
      checks.push({id:q.id,label:q.label,valid,pass:!!pass,actual,unit:q.unit||'',explanation:q.explanation||'',answer:q.answers||[q.answer]});
    }
    const passed=checks.length>0&&checks.every(c=>c.pass);
    return {caseId,stageId,valid:errors.length===0,passed,score:checks.length?checks.filter(c=>c.pass).length/checks.length:0,checks,errors};
  }
  const meaningful=value=>!!value&&!/^(?:x+|todo|tbd|test|n\/a|待補|測試|完成|無|\.\.\.)$/i.test(value);
  function assessWriting(fields,writing,reviews){
    const items=(fields||[]).map(f=>{const r=reviews&&reviews[f.id],level=r?reviewLevel(r.level):-1,text=String(writing&&writing[f.id]||'').trim(),evidence=String(r&&r.evidence||'').trim();
      const hasDraft=meaningful(text),hasEvidence=meaningful(evidence)&&evidence!==text,issue=hasDraft&&evidence===text?'證據與決策理由相同；請指出支持判斷的算式、輸出或可定位段落。':'';return {id:f.id,label:f.label,level:level>=0&&level<=3?level:-1,hasDraft,hasEvidence,issue,reviewed:hasDraft&&level>=0&&level<=3&&hasEvidence,ready:hasDraft&&level>=2&&level<=3&&hasEvidence};});
    return {items,reviewed:items.filter(x=>x.reviewed).length,total:items.length,ready:items.length>0&&items.every(x=>x.ready),kind:'self-review'};
  }
  function stageStatus(caseId,stageId,draft){
    const stage=findStage(caseId,stageId),d=draft||{},result=d.lastResult?evaluate(caseId,stageId,d.answers||{}):null,objective=result&&result.valid?result:null,writing=assessWriting(stage.writing,d.writing,d.reviews);
    return {objective,writing,submitted:!!d.submittedAt&&!!objective&&objective.passed&&writing.ready,independent:!!objective&&objective.passed&&!d.assisted&&d.attempts===1};
  }
  function progress(state=snapshot(),now=Date.now()){
    let tested=0,objectivePassed=0,independent=0,selfReviewed=0,submitted=0;const due=[];
    for(const scenario of cases){const c=state.cases&&state.cases[scenario.id];if(!c)continue;for(const stage of scenario.stages){const d=c.stages&&c.stages[stage.id];if(!d)continue;const s=stageStatus(scenario.id,stage.id,d);if(s.objective)tested++;if(s.objective&&s.objective.passed)objectivePassed++;if(s.independent)independent++;if(s.writing.ready)selfReviewed++;if(s.submitted)submitted++;}
      const all=scenario.stages.every(s=>stageStatus(scenario.id,s.id,c.stages[s.id]).submitted),dates=scenario.stages.map(s=>(c.stages[s.id]||{}).reviewDueAt).filter(Boolean),when=dates.length?Math.max(...dates):0;
      if(all&&when&&when<=now&&(!c.reviewedAt||c.reviewedAt<when))due.push({id:scenario.id,title:scenario.title,dueAt:when});
    }
    return {tested,objectivePassed,independent,selfReviewed,submitted,totalStages:cases.reduce((n,c)=>n+c.stages.length,0),due};
  }
  function sourceList(sources){return (sources||[]).map(s=>'<li><a href="'+esc(s.url)+'" target="_blank" rel="noopener">'+esc(s.title)+'</a></li>').join('');}
  function rubricMarkup(id,label,levels,review){
    const selected=review?reviewLevel(review.level):-1;
    return '<fieldset class="pl-rubric"><legend>'+esc(label)+'</legend>'+levels.map((text,level)=>'<label class="pl-rubric-choice"><input type="radio" name="pl-rating-'+esc(id)+'" data-pl-rating="'+esc(id)+'" value="'+level+'"'+(selected===level?' checked':'')+'><span><strong>'+level+' · '+['尚未處理','提出方向','有理由與證據','能應對反例'][level]+'</strong>'+esc(text)+'</span></label>').join('')+'<label class="pl-evidence-label" for="pl-evidence-'+esc(id)+'">能佐證這項自評的段落、算式或實驗結果<textarea id="pl-evidence-'+esc(id)+'" data-pl-evidence="'+esc(id)+'" rows="2">'+esc(review&&review.evidence||'')+'</textarea></label></fieldset>';
  }
  function exportMarkdown(state=snapshot()){
    const p=progress(state);let out='# Principal Engineer 學習作品\n\n截至目前，已完成 '+p.objectivePassed+' / '+p.totalStages+' 個階段的計算驗收，其中 '+p.independent+' 個階段為首次獨立通過，'+p.selfReviewed+' 個階段已完成理由自評。\n\n';
    for(const module of modules){const d=state.modules&&state.modules[module.id];if(!d||!d.notes)continue;out+='## '+module.title+'\n\n### 我的練習\n\n'+d.notes+'\n\n';
      for(const r of module.rubric||[]){const v=d.reviews&&d.reviews[r.id];out+='- '+r.label+'：'+(v&&v.level!==undefined?'自評 '+v.level+' / 3；'+(v.evidence||'尚未補上佐證資料'):'尚未自評')+'\n';}
      for(const [i,v] of (d.alternatives||[]).entries())out+='\n### 合併時保留的草稿 '+(i+1)+'\n\n'+String(v.notes||'')+'\n\n'+Object.entries(v.reviews||{}).map(([key,r])=>'- '+key+'：自評 '+r.level+'；'+String(r.evidence||'')).join('\n')+'\n';
      if(module.sources&&module.sources.length)out+='\n'+module.sources.map(s=>'- ['+s.title+']('+s.url+')').join('\n')+'\n\n';
    }
    for(const scenario of cases){const c=state.cases&&state.cases[scenario.id];if(!c)continue;out+='## '+scenario.title+'\n\n'+plain(scenario.brief)+'\n\n';
      for(const stage of scenario.stages){const d=c.stages&&c.stages[stage.id];if(!d)continue;const status=stageStatus(scenario.id,stage.id,d);out+='### '+stage.title+'\n\n'+plain(stage.brief)+'\n\n';
        out+='計算：'+(status.objective?(status.objective.passed?'通過':'需修改'):'尚未測試')+'；理由：'+(status.writing.ready?'自評完成':'持續修訂')+'；'+(d.assisted?'已看過參考解':'尚未開啟參考解')+'。\n\n';
        for(const q of stage.questions||[]){const raw=d.answers&&d.answers[q.id],option=q.options&&q.options.find(x=>String(x.value)===String(raw));out+='- '+q.label+'：'+(raw===undefined?'尚未作答':option?option.label:String(raw))+(q.unit?' '+q.unit:'')+'\n';}
        for(const f of stage.writing||[]){const r=d.reviews&&d.reviews[f.id];out+='\n#### '+f.label+'\n\n'+String(d.writing&&d.writing[f.id]||'尚未撰寫')+'\n\n自評：'+(r&&r.level!==undefined?r.level+' / 3':'尚未自評')+'\n\n證據：'+String(r&&r.evidence||'尚未補上')+'\n';}
        for(const [i,v] of (d.alternatives||[]).entries())out+='\n#### 合併時保留的草稿 '+(i+1)+'\n\n'+Object.entries(v.writing||{}).map(([key,text])=>'##### '+key+'\n\n'+text).join('\n\n')+'\n\n估算答案\n\n'+JSON.stringify(v.answers||{},null,2)+'\n\n'+Object.entries(v.reviews||{}).map(([key,r])=>'- '+key+'：自評 '+r.level+'；'+String(r.evidence||'')).join('\n')+'\n';
        if(d.submittedAt)out+='\n提交討論：'+new Date(d.submittedAt).toISOString().slice(0,10)+'\n';
      }
      if(c.reflection)out+='\n### 一週後重新決策\n\n'+c.reflection+'\n';
      if(scenario.sources&&scenario.sources.length)out+='\n'+scenario.sources.map(s=>'- ['+s.title+']('+s.url+')').join('\n')+'\n';
    }return out;
  }
  function open(request){pendingOpen=typeof request==='string'?{caseId:request,tab:'cases'}:request;return liveOpen?liveOpen(pendingOpen):true;}
  function mount(container){
    if(!container||container.dataset.principalMounted)return null;container.dataset.principalMounted='true';container.classList.add('principal-lab');
    const doc=container.ownerDocument,win=doc.defaultView;let state=initial(),storageIssue=false,notice='';
    try{state=normalize(JSON.parse(win.localStorage.getItem(storageKey)||'null'));}catch(e){storageIssue=true;}
    function moduleDraft(){if(!state.modules[state.moduleId])state.modules[state.moduleId]={notes:'',reviews:{},updatedAt:0,openedAt:Date.now(),assisted:false};return state.modules[state.moduleId];}
    function caseDraft(){const scenario=findCase(state.caseId);if(!state.cases[state.caseId])state.cases[state.caseId]={stageId:scenario.stages[0].id,stages:{},reflection:'',reviewedAt:0,updatedAt:0};return state.cases[state.caseId];}
    function stageDraft(){const c=caseDraft();if(!c.stages[c.stageId])c.stages[c.stageId]={answers:{},writing:{},reviews:{},attempts:0,assisted:false,lastResult:null,submittedAt:0,reviewDueAt:0,updatedAt:0};return c.stages[c.stageId];}
    function save(touch){const now=Date.now();state.updatedAt=now;if(touch==='module')moduleDraft().updatedAt=now;if(touch==='stage'){stageDraft().updatedAt=now;caseDraft().updatedAt=now;}if(touch==='case')caseDraft().updatedAt=now;
      try{state=mergeStates(state,JSON.parse(win.localStorage.getItem(storageKey)||'null'),false);win.localStorage.setItem(storageKey,JSON.stringify(state));storageIssue=false;}catch(e){storageIssue=true;}liveState=state;
      const status=container.querySelector('.pl-save-status');if(status)status.textContent=storageIssue?'草稿保留在本頁；請下載作品保存。':'草稿已保存';
    }
    function downloadZip(project){const download=project.download,bytes=Uint8Array.from(win.atob(download.base64),c=>c.charCodeAt(0)),url=win.URL.createObjectURL(new win.Blob([bytes],{type:download.mime||'application/zip'})),a=doc.createElement('a');a.href=url;a.download=download.filename;doc.body.append(a);a.click();a.remove();win.setTimeout(()=>win.URL.revokeObjectURL(url),1000);}
    function download(name,text,type='text/plain;charset=utf-8'){const url=win.URL.createObjectURL(new win.Blob([text],{type})),a=doc.createElement('a');a.href=url;a.download=name;doc.body.append(a);a.click();a.remove();win.setTimeout(()=>win.URL.revokeObjectURL(url),1000);}
    function setRequest(request){if(!request)return;const r=typeof request==='string'?{caseId:request,tab:'cases'}:request;
      if(modules.some(m=>m.id===r.moduleId)){state.moduleId=r.moduleId;state.tab='learn';}if(cases.some(c=>c.id===r.caseId)){state.caseId=r.caseId;state.tab='cases';}if(['learn','cases','projects','portfolio'].includes(r.tab))state.tab=r.tab;
      if(r.stageId&&cases.some(c=>c.id===state.caseId&&c.stages.some(s=>s.id===r.stageId)))caseDraft().stageId=r.stageId;
    }
    const query=new win.URLSearchParams(win.location.search);setRequest(pendingOpen||{moduleId:query.get('principalModule'),caseId:query.get('principalCase'),stageId:query.get('principalStage')});
    function focusContent(){const heading=container.querySelector('.pl-main h3');if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});heading.scrollIntoView({block:'start'});}}
    function header(){const p=progress(state);return '<header class="pl-header"><div><h2>Principal Engineer</h2><p>從架構取捨出發，走到整個團隊都能實際執行的工程決策。</p></div><button type="button" data-pl-action="export">下載作品</button></header><nav class="pl-tabs" aria-label="進階學院">'+[['learn','課程'],['cases','決策演練'],['projects','工程專題'],['portfolio','作品集']].map(([id,label])=>'<button type="button" data-pl-tab="'+id+'"'+(state.tab===id?' aria-current="page"':'')+'>'+label+'</button>').join('')+'</nav>'+(p.due.length?'<div class="pl-due"><strong>到期回顧</strong>'+p.due.map(c=>'<button type="button" data-pl-case="'+c.id+'">'+esc(c.title)+'</button>').join('')+'</div>':'')+'<p class="pl-save-status" role="status">'+(storageIssue?'草稿保留在本頁；請下載作品保存。':'草稿自動保存')+'</p><div class="pl-notice" role="status" aria-live="polite">'+esc(notice)+'</div>';}
    function versionsMarkup(d,kind){const versions=d.alternatives||[];return versions.length?'<details class="pl-versions"><summary>合併時保留的 '+versions.length+' 份草稿</summary>'+versions.map((v,i)=>'<article><h5>草稿 '+(i+1)+(v.updatedAt?' · '+new Date(v.updatedAt).toLocaleDateString('zh-TW'):'')+'</h5><pre>'+esc(kind==='module'?v.notes||'':Object.entries(v.writing||{}).map(([key,text])=>key+'\n'+text).join('\n\n')+'\n\n估算答案\n'+JSON.stringify(v.answers||{},null,2))+'</pre><button type="button" data-pl-restore="'+kind+'/'+i+'">切回這份草稿</button></article>').join('')+'</details>':'';}
    function renderLearn(){const m=modules.find(x=>x.id===state.moduleId),d=moduleDraft();
      const nav='<label class="pl-mobile-picker" for="pl-module-picker">課程<select id="pl-module-picker">'+modules.map(x=>'<option value="'+x.id+'"'+(x.id===m.id?' selected':'')+'>'+esc(x.title)+'</option>').join('')+'</select></label><nav class="pl-course-list" aria-label="進階課程">'+modules.map((x,i)=>'<button type="button" data-pl-module="'+x.id+'"'+(x.id===m.id?' aria-current="page"':'')+'><span>'+String(i+1).padStart(2,'0')+'</span>'+esc(x.title)+'</button>').join('')+'</nav>';
      const linked=cases.filter(c=>(c.moduleIds||[]).includes(m.id)||(m.caseIds||[]).includes(c.id));
      return '<div class="pl-layout">'+nav+'<article class="pl-main pl-lesson"><div class="pl-eyebrow">'+esc(m.phase||m.level||'工程決策')+(m.minutes?' · '+m.minutes+' 分鐘':'')+'</div><h3 class="pl-page-title">'+esc(m.title)+'</h3>'+(m.summary?'<p class="pl-lead">'+esc(m.summary)+'</p>':'')+(m.lessonHtml||'')+'<section class="pl-exercise"><h4>換你做一次</h4><p>'+esc(typeof m.exercise==='string'?m.exercise:m.exercise&&m.exercise.prompt||'')+'</p><label for="pl-module-notes">你的決策<textarea id="pl-module-notes" rows="8" placeholder="寫出你的方案、關鍵算式、取捨依據，以及下一個最想驗證的假設。">'+esc(d.notes)+'</textarea></label>'+versionsMarkup(d,'module')+'<details class="pl-review-details"><summary>對照判準自評</summary>'+(m.rubric||[]).map(r=>rubricMarkup(r.id,r.label,r.levels,d.reviews[r.id])).join('')+'</details><details data-pl-reference="module"><summary>看一份完整示範</summary><div class="pl-example">'+(m.workedExample||'')+'</div></details></section>'+(linked.length?'<section class="pl-next"><h4>把這個方法帶進決策</h4>'+linked.map(c=>'<button type="button" data-pl-case="'+c.id+'">'+esc(c.title)+' <span aria-hidden="true">→</span></button>').join('')+'</section>':'')+(m.sources&&m.sources.length?'<details class="pl-sources"><summary>延伸閱讀</summary><ul>'+sourceList(m.sources)+'</ul></details>':'')+'</article></div>';
    }
    function questionMarkup(q,d){const value=d.answers[q.id];if(q.type==='number')return '<label class="pl-question" for="pl-answer-'+q.id+'"><span>'+esc(q.label)+'</span><span class="pl-number"><input id="pl-answer-'+q.id+'" data-pl-answer="'+q.id+'" name="'+q.id+'" type="number" inputmode="decimal" step="any"'+(q.min!==undefined?' min="'+q.min+'"':'')+(q.max!==undefined?' max="'+q.max+'"':'')+' value="'+esc(value===undefined?'':value)+'">'+(q.unit?'<span>'+esc(q.unit)+'</span>':'')+'</span></label>';
      return '<fieldset class="pl-question"><legend>'+esc(q.label)+'</legend>'+(q.options||[]).map(o=>'<label class="pl-option"><input data-pl-answer="'+q.id+'" type="radio" name="'+q.id+'" value="'+esc(o.value)+'"'+(value!==undefined&&String(value)===String(o.value)?' checked':'')+'><span>'+esc(o.label)+'</span></label>').join('')+'</fieldset>';
    }
    function resultMarkup(d){if(!d.lastResult)return '<p>完成估算與選擇後，就可以檢查這一階段的假設是否成立。</p>';const r=evaluate(state.caseId,caseDraft().stageId,d.answers),independent=r.passed&&!d.assisted&&d.attempts===1;
      if(!r.valid)return '<h4>請先完成全部估算與選擇</h4><ul class="pl-checks">'+r.errors.map(e=>'<li class="is-revise">'+esc(e.message)+'</li>').join('')+'</ul>';
      return '<h4>'+(r.passed?(independent?'第一次獨立通過':'計算與策略條件通過'):'還有幾個環節需要重算')+'</h4><ul class="pl-checks">'+r.checks.map(c=>'<li class="'+(c.pass?'is-pass':'is-revise')+'"><strong>'+(c.pass?'✓ ':'↻ ')+esc(c.label)+'</strong><p>'+esc(!c.valid?'尚未填入有效答案。':c.explanation)+'</p></li>').join('')+'</ul>';
    }
    function renderCases(){const scenario=findCase(state.caseId),c=caseDraft(),stage=findStage(scenario.id,c.stageId),d=stageDraft(),status=stageStatus(scenario.id,stage.id,d);
      const companion=win.DesignStudio&&win.DesignStudio.scenarios.find(x=>x.id===scenario.studioScenario),methods=(scenario.moduleIds||[]).map(id=>modules.find(m=>m.id===id)).filter(Boolean);
      const stages=scenario.stages.map((s,i)=>{const st=stageStatus(scenario.id,s.id,c.stages[s.id]);return '<button type="button" data-pl-stage="'+s.id+'"'+(s.id===stage.id?' aria-current="step"':'')+'><span>'+String(i+1).padStart(2,'0')+'</span>'+esc(s.title)+(st.submitted?'<span class="pl-stage-mark" aria-label="已提交討論">✓</span>':'')+'</button>';}).join('');
      return '<div class="pl-main"><label class="pl-case-picker" for="pl-case-picker">決策情境<select id="pl-case-picker">'+cases.map(x=>'<option value="'+x.id+'"'+(x.id===scenario.id?' selected':'')+'>'+esc(x.title)+'</option>').join('')+'</select></label><h3 class="pl-page-title">'+esc(scenario.title)+'</h3><p class="pl-lead">'+esc(scenario.brief||'')+'</p><nav class="pl-stages" aria-label="需求演變">'+stages+'</nav><section class="pl-brief"><h4>'+esc(stage.title)+'</h4><p>'+esc(stage.brief)+'</p>'+(stage.metrics&&stage.metrics.length?'<dl class="pl-facts">'+stage.metrics.map(m=>'<div><dt>'+esc(m.label)+'</dt><dd>'+esc(m.value)+' <small>'+esc(m.unit||'')+'</small></dd></div>').join('')+'</dl>':'')+'</section>'+(methods.length?'<details class="pl-methods"><summary>搭配課程</summary><div>'+methods.map(m=>'<button type="button" data-pl-module="'+m.id+'">'+esc(m.title)+'</button>').join('')+'</div></details>':'')+'<div class="pl-decision-grid"><form class="pl-objective" novalidate><h4>估算與選擇</h4>'+(stage.questions||[]).map(q=>questionMarkup(q,d)).join('')+'<button type="submit" class="pl-primary">檢查推導</button></form><section class="pl-result" aria-label="計算回饋" aria-live="polite">'+resultMarkup(d)+'</section></div><section class="pl-writing"><h4>寫成可以討論的決策</h4>'+(stage.writing||[]).map(f=>'<section class="pl-writing-part"><label for="pl-writing-'+f.id+'">'+esc(f.label)+'</label><p>'+esc(f.prompt)+'</p><textarea id="pl-writing-'+f.id+'" data-pl-writing="'+f.id+'" rows="5">'+esc(d.writing[f.id]||'')+'</textarea><details class="pl-review-details"><summary>對照判準自評</summary>'+rubricMarkup(f.id,f.label,f.rubric||[],d.reviews[f.id])+'</details>'+(f.example?'<details data-pl-reference="case"><summary>參考一份推理</summary><p class="pl-example">'+esc(f.example)+'</p></details>':'')+'</section>').join('')+'<div class="pl-submit"><button type="button" class="pl-primary" data-pl-action="submit">準備好，提交討論</button><p class="pl-submission-state">'+(status.submitted?'已保存這版決策。':'計算通過、理由與自評證據完整後，可提交這一版決策。')+'</p></div></section>'+versionsMarkup(d,'case')+'<details class="pl-worked" data-pl-reference="case"><summary>完整決策範例</summary><p class="pl-example">'+esc(stage.workedExample||'')+'</p></details>'+(scenario.studioScenario?'<div class="pl-next"><button type="button" data-pl-studio="'+esc(scenario.studioScenario)+'">延伸實作：'+esc(companion?companion.title:'容量與故障演練')+' →</button></div>':'')+((stage.sources||scenario.sources||[]).length?'<details class="pl-sources"><summary>延伸閱讀</summary><ul>'+sourceList(stage.sources||scenario.sources)+'</ul></details>':'')+'<details class="pl-reflection"><summary>一週後重新決策</summary><p>如果預算直接被砍半，你會推翻哪一個既有決定？請明確寫出需要的新證據、影響範圍與下一個最小實驗。</p><label for="pl-reflection">重新評估<textarea id="pl-reflection" rows="5">'+esc(c.reflection)+'</textarea></label><button type="button" data-pl-action="review">完成回顧</button><p class="pl-review-status" role="status">'+(c.reviewedAt?'已完成 '+new Date(c.reviewedAt).toLocaleDateString('zh-TW')+' 的回顧。':'提交所有階段後，首頁會在一週後提醒回顧。')+'</p></details></div>';
    }
    function renderProjects(){return '<section class="pl-main"><h3>把決策化為可重跑的工程實驗</h3><div class="pl-projects">'+projects.map(p=>'<article class="pl-project"><h4>'+esc(p.title)+'</h4><p>'+esc(p.summary||p.brief||'')+'</p>'+(p.steps&&p.steps.length?'<ol>'+p.steps.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ol>':'')+(p.command?'<pre><code>'+esc(p.command)+'</code></pre>':'')+(p.path?'<p class="pl-project-path">'+esc(p.path)+'</p>':'')+(p.deliverables&&p.deliverables.length?'<h5>帶回來的成果</h5><ul>'+p.deliverables.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':'')+(p.download?'<button type="button" class="pl-primary" data-pl-project="'+esc(p.id)+'">下載完整專題 ZIP</button>':'')+(p.files&&p.files.length?'<details><summary>分別下載檔案</summary><div class="pl-project-downloads">'+p.files.map((f,i)=>'<button type="button" data-pl-file="'+esc(p.id)+'/'+i+'">下載 '+esc(f.name)+'</button>').join('')+'</div></details>':'')+'</article>').join('')+'</div></section>';}
    function renderPortfolio(){const p=progress(state);return '<section class="pl-main"><h3>你的決策作品</h3><dl class="pl-summary"><div><dt>計算通過</dt><dd>'+p.objectivePassed+' <small>/ '+p.totalStages+'</small></dd></div><div><dt>首次獨立通過</dt><dd>'+p.independent+'</dd></div><div><dt>理由自評完成</dt><dd>'+p.selfReviewed+'</dd></div></dl><div class="pl-portfolio-list">'+cases.map(c=>{const d=state.cases[c.id],status=c.stages.map(s=>stageStatus(c.id,s.id,d&&d.stages[s.id]));return '<article><h4>'+esc(c.title)+'</h4><p>'+status.filter(s=>s.objective&&s.objective.passed).length+' / '+c.stages.length+' 階段計算通過 · '+status.filter(s=>s.writing.ready).length+' 階段完成理由自評</p><button type="button" data-pl-case="'+c.id+'">'+(d?'繼續修訂':'開始演練')+'</button></article>';}).join('')+'</div><details class="pl-peer-review"><summary>邀請同事審閱時，請他們重點確認這幾件事</summary><ol><li>問題定義跟成功門檻，有沒有確實扣緊使用者的實際損失？</li><li>替代方案之間，有沒有公平比較過成本、可靠性與交付時程？</li><li>每個關鍵假設，都有設計出「有機會推翻它」的驗證實驗嗎？</li><li>一旦出事，誰有權限停止、回退或接手？資料事後又該怎麼對帳？</li><li>跨團隊的相依性、權責歸屬跟下一次拍板檢討的時間點，都交代清楚了嗎？</li></ol></details><button type="button" class="pl-primary" data-pl-action="export">下載完整作品集</button></section>';}
    function render(){container.innerHTML=header()+({learn:renderLearn,cases:renderCases,projects:renderProjects,portfolio:renderPortfolio}[state.tab])();bind();liveState=state;}
    function syncUrl(){const url=new win.URL(win.location.href);['principalModule','principalCase','principalStage'].forEach(key=>url.searchParams.delete(key));if(state.tab==='learn')url.searchParams.set('principalModule',state.moduleId);if(state.tab==='cases'){url.searchParams.set('principalCase',state.caseId);url.searchParams.set('principalStage',caseDraft().stageId);}win.history.replaceState(win.history.state,'',url.href);}
    function switchView(change){notice='';change();save();syncUrl();render();focusContent();}
    function clearReviews(d,key){if(key)delete d.reviews[key];else d.reviews={};container.querySelectorAll('[data-pl-rating],[data-pl-evidence]').forEach(input=>{if(!key||(input.dataset.plRating||input.dataset.plEvidence)===key){if(input.type==='radio')input.checked=false;else input.value='';}});}
    function submissionChanged(){const status=container.querySelector('.pl-submission-state');if(status)status.textContent='修改後的決策尚未提交。';const stageButton=container.querySelector('[data-pl-stage="'+caseDraft().stageId+'"]');if(stageButton){stageButton.removeAttribute('aria-label');const mark=stageButton.querySelector('.pl-stage-mark');if(mark)mark.remove();}const next=container.querySelector('.pl-next-stage');if(next)next.remove();}
    function invalidateStage(){const d=stageDraft();d.lastResult=null;d.submittedAt=0;d.reviewDueAt=0;clearReviews(d);save('stage');submissionChanged();const result=container.querySelector('.pl-result');if(result)result.innerHTML='<p>答案已修改，重新檢查推導。</p>';const submission=container.querySelector('.pl-submission-state');if(submission)submission.textContent='修改後的決策尚未提交。';}
    function bind(){
      container.querySelectorAll('[data-pl-tab]').forEach(b=>b.onclick=()=>switchView(()=>state.tab=b.dataset.plTab));
      container.querySelectorAll('[data-pl-module]').forEach(b=>b.onclick=()=>switchView(()=>{state.moduleId=b.dataset.plModule;state.tab='learn';}));
      container.querySelectorAll('[data-pl-case]').forEach(b=>b.onclick=()=>switchView(()=>{state.caseId=b.dataset.plCase;state.tab='cases';}));
      container.querySelectorAll('[data-pl-stage]').forEach(b=>b.onclick=()=>switchView(()=>caseDraft().stageId=b.dataset.plStage));
      const modulePicker=container.querySelector('#pl-module-picker');if(modulePicker)modulePicker.onchange=e=>switchView(()=>state.moduleId=e.target.value);
      const casePicker=container.querySelector('#pl-case-picker');if(casePicker)casePicker.onchange=e=>switchView(()=>state.caseId=e.target.value);
      const notes=container.querySelector('#pl-module-notes');if(notes)notes.oninput=e=>{const d=moduleDraft();d.notes=e.target.value;clearReviews(d);save('module');};
      container.querySelectorAll('[data-pl-answer]').forEach(input=>input.addEventListener(input.type==='radio'?'change':'input',()=>{stageDraft().answers[input.dataset.plAnswer]=input.value;invalidateStage();}));
      const objective=container.querySelector('.pl-objective');if(objective)objective.onsubmit=e=>{e.preventDefault();const d=stageDraft(),r=evaluate(state.caseId,caseDraft().stageId,d.answers);d.lastResult=r;if(r.valid)d.attempts++;save('stage');container.querySelector('.pl-result').innerHTML=resultMarkup(d);
        objective.querySelectorAll('[aria-invalid]').forEach(x=>x.removeAttribute('aria-invalid'));for(const error of r.errors){const input=objective.querySelector('[data-pl-answer="'+error.id+'"]');if(input)input.setAttribute('aria-invalid','true');}if(r.errors.length){const input=objective.querySelector('[aria-invalid]');if(input)input.focus();}else if(win.innerWidth<850)container.querySelector('.pl-result').scrollIntoView({block:'nearest'});
      };
      container.querySelectorAll('[data-pl-writing]').forEach(input=>input.oninput=()=>{const d=stageDraft();d.writing[input.dataset.plWriting]=input.value;clearReviews(d,input.dataset.plWriting);d.submittedAt=0;d.reviewDueAt=0;save('stage');submissionChanged();const status=container.querySelector('.pl-submission-state');if(status)status.textContent='修改後的決策尚未提交。';});
      container.querySelectorAll('[data-pl-rating],[data-pl-evidence]').forEach(input=>input.addEventListener(input.dataset.plRating?'change':'input',()=>{const key=input.dataset.plRating||input.dataset.plEvidence,d=state.tab==='learn'?moduleDraft():stageDraft();if(!d.reviews[key])d.reviews[key]={level:-1,evidence:''};if(input.dataset.plRating)d.reviews[key].level=Number(input.value);else d.reviews[key].evidence=input.value;if(state.tab==='cases'){d.submittedAt=0;d.reviewDueAt=0;submissionChanged();}save(state.tab==='learn'?'module':'stage');}));
      container.querySelectorAll('[data-pl-reference]').forEach(details=>{const kind=details.dataset.plReference,moduleId=state.moduleId,caseId=state.caseId,stageId=kind==='case'?caseDraft().stageId:null;const mark=()=>{if(!details.isConnected)return;const d=kind==='module'?state.modules[moduleId]:state.cases[caseId].stages[stageId];d.assisted=true;d.updatedAt=Date.now();save();if(kind==='case'&&state.caseId===caseId&&caseDraft().stageId===stageId){const result=container.querySelector('.pl-result');if(result)result.innerHTML=resultMarkup(d);}};details.querySelector('summary').addEventListener('click',()=>{if(!details.open)mark();});details.addEventListener('toggle',()=>{if(details.open)mark();});});
      const reflection=container.querySelector('#pl-reflection');if(reflection)reflection.oninput=e=>{caseDraft().reflection=e.target.value;save('case');};
      container.querySelectorAll('[data-pl-studio]').forEach(button=>button.onclick=()=>{if(win.DesignStudio)win.DesignStudio.open(button.dataset.plStudio);win.location.hash='engineering-workshop';});
      container.querySelectorAll('[data-pl-restore]').forEach(button=>button.onclick=()=>{const [kind,index]=button.dataset.plRestore.split('/'),d=kind==='module'?moduleDraft():stageDraft(),old=cleanAlternative(d),chosen=cleanAlternative(d.alternatives[Number(index)]),other=(d.alternatives||[]).filter((_,i)=>i!==Number(index));Object.assign(d,chosen,{alternatives:[...other,old],updatedAt:Date.now()});save(kind==='module'?'module':'stage');notice='已切回這份草稿；原本編輯到一半的版本也替你保留下來了。';render();});
      container.querySelectorAll('[data-pl-project]').forEach(button=>button.onclick=()=>downloadZip(projects.find(p=>p.id===button.dataset.plProject)));
      container.querySelectorAll('[data-pl-file]').forEach(button=>button.onclick=()=>{const [id,index]=button.dataset.plFile.split('/'),project=projects.find(p=>p.id===id),file=project.files[Number(index)];download(file.name,file.content);});
      container.querySelectorAll('[data-pl-action]').forEach(button=>button.onclick=()=>{const action=button.dataset.plAction;if(action==='export'){download('principal-engineer-portfolio.md',exportMarkdown(state),'text/markdown;charset=utf-8');return;}
        if(action==='submit'){const d=stageDraft(),stage=findStage(state.caseId,caseDraft().stageId),status=stageStatus(state.caseId,stage.id,d),box=container.querySelector('.pl-submission-state');
          if(status.submitted){box.textContent='這版決策已保存。把其他階段也完成後，一週後再回來重新檢視一次。';return;}
          if(!status.objective||!status.objective.passed){box.textContent='請先通過這一階段的估算與策略檢查，再提交討論。';return;}
          if(!status.writing.ready){const needs=status.writing.items.filter(x=>!x.ready);box.textContent=needs.map(x=>{const field=stage.writing.find(f=>f.id===x.id);return x.label+'：'+(x.issue||(!x.hasDraft?'寫出你的決策理由。':x.level<0?'選擇目前達到的自評層級。':!x.hasEvidence?'附上能佐證自評的段落、算式或實驗結果。':'依第 2 級判準修訂理由：'+field.rubric[2]));}).join(' ');return;}
          const now=Date.now();d.submittedAt=now;d.reviewDueAt=now+week;save('stage');box.textContent='這版決策已保存。把其他階段也完成後，一週後再回來重新檢視一次。';
          const scenario=findCase(state.caseId),companion=win.DesignStudio&&win.DesignStudio.scenarios.find(s=>s.id===scenario.studioScenario);win.dispatchEvent(new win.CustomEvent('course:attempt',{detail:{id:'principal-'+state.caseId+'-'+stage.id,title:scenario.title+' · '+stage.title,skill:scenario.title+' · '+stage.title,chapter:companion?companion.chapter:'chapter-14',kind:'design',score:status.objective.score,passed:true,assisted:!status.independent,assessment:'objective-with-self-review'}}));
          const next=findCase(state.caseId).stages.find(s=>!stageStatus(state.caseId,s.id,caseDraft().stages[s.id]).submitted);if(next&&next.id!==stage.id){const b=doc.createElement('button');b.type='button';b.className='pl-next-stage';b.textContent='前往'+next.title;b.onclick=()=>switchView(()=>caseDraft().stageId=next.id);const old=container.querySelector('.pl-next-stage');if(old)old.remove();box.parentNode.append(b);}
          const stageButton=container.querySelector('[data-pl-stage="'+stage.id+'"]');stageButton.setAttribute('aria-label',stage.title+'，已提交討論');if(!stageButton.querySelector('.pl-stage-mark')){const mark=doc.createElement('span');mark.className='pl-stage-mark';mark.textContent='✓';mark.setAttribute('aria-label','已提交討論');stageButton.append(mark);}
        }
        if(action==='review'){const c=caseDraft(),all=findCase(state.caseId).stages.every(s=>stageStatus(state.caseId,s.id,c.stages[s.id]).submitted),status=container.querySelector('.pl-review-status');if(!all){status.textContent='請先完成這個情境的所有階段，再進行整體回顧。';return;}const due=Math.max(...Object.values(c.stages).map(s=>s.reviewDueAt||0));if(Date.now()<due){status.textContent='回顧時間安排在 '+new Date(due).toLocaleDateString('zh-TW')+'，你可以先把初步想法存下來。';return;}if(!c.reflection.trim()){status.textContent='請先寫下想推翻的決策與支持的新證據，再完成回顧。';return;}c.reviewedAt=Date.now();save('case');status.textContent='回顧已完成，這份新的判斷會一併收進你的作品集。';}
      });
    }
    function importState(){try{state=normalize(JSON.parse(win.localStorage.getItem(storageKey)||'null'));storageIssue=false;}catch(e){storageIssue=true;}notice='進度已更新。';render();}
    function onStorage(event){if(event.key===storageKey)importState();}
    win.addEventListener('course:import',importState);win.addEventListener('storage',onStorage);
    liveOpen=request=>{setRequest(request);save();syncUrl();render();return true;};render();
    return {render,open:liveOpen,destroy(){win.removeEventListener('course:import',importState);win.removeEventListener('storage',onStorage);delete container.dataset.principalMounted;liveOpen=null;}};
  }
  return {modules,cases,projects,storageKey,initial,normalize,mergeStates,merge:mergeStates,evaluate,assessWriting,stageStatus,progress,snapshot,exportMarkdown,mount,open};
});
