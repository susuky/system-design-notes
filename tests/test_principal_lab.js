'use strict';
const assert=require('node:assert/strict');
const lab=require('../source/principal-lab.js');
let groups=0;
function test(name,fn){fn();groups++;console.log('PASS '+name);}
const answerFor=q=>(q.answers||[q.answer])[0];
const answersFor=stage=>Object.fromEntries(stage.questions.map(q=>[q.id,answerFor(q)]));
function reviewedDraft(scenario,stage,at=1000){return {answers:answersFor(stage),writing:Object.fromEntries(stage.writing.map(f=>[f.id,'選擇分階段放量；用對帳結果與錯誤預算決定是否繼續。'])),reviews:Object.fromEntries(stage.writing.map(f=>[f.id,{level:2,evidence:'比較表、故障重播結果與停止門檻。'}])),attempts:1,assisted:false,lastResult:lab.evaluate(scenario.id,stage.id,answersFor(stage)),submittedAt:at,reviewDueAt:at+7*86400000,updatedAt:at};}
test('every scenario accepts its stated calculation and all valid policy alternatives',()=>{
  for(const c of lab.cases)for(const s of c.stages){const a=answersFor(s),r=lab.evaluate(c.id,s.id,a);assert.equal(r.valid,true,c.id+'/'+s.id);assert.equal(r.passed,true,c.id+'/'+s.id);assert.equal(r.score,1);
    for(const q of s.questions)for(const answer of q.answers||[q.answer])assert.equal(lab.evaluate(c.id,s.id,{...a,[q.id]:answer}).passed,true,c.id+'/'+s.id+'/'+q.id);
  }
});
test('blank, nonfinite and unlisted answers cannot pass',()=>{
  for(const c of lab.cases)for(const s of c.stages)for(const q of s.questions){const a=answersFor(s);for(const value of ['',null,undefined,'not-an-answer']){const r=lab.evaluate(c.id,s.id,{...a,[q.id]:value});assert.equal(r.valid,false,c.id+'/'+s.id+'/'+q.id);assert.equal(r.passed,false);}
    if(q.type==='number')for(const value of [NaN,Infinity,-Infinity])assert.equal(lab.evaluate(c.id,s.id,{...a,[q.id]:value}).valid,false);
  }
});
test('numeric tolerance is explicit and wrong policies receive useful feedback',()=>{
  for(const c of lab.cases)for(const s of c.stages)for(const q of s.questions){const a=answersFor(s);if(q.type==='number'){
    const expected=Number(answerFor(q)),delta=Math.max(1,Math.abs(expected)*.01,(q.tolerance||0)*3);let wrong=expected+delta;while((q.answers||[q.answer]).some(x=>Math.abs(Number(x)-wrong)<=(q.tolerance||1e-6)))wrong+=delta;
    assert.equal(lab.evaluate(c.id,s.id,{...a,[q.id]:wrong}).passed,false);
  }else for(const option of q.options.filter(o=>!(q.answers||[q.answer]).map(String).includes(String(o.value))))assert.equal(lab.evaluate(c.id,s.id,{...a,[q.id]:option.value}).passed,false);
    assert.ok(q.explanation&&q.explanation.trim(),c.id+'/'+q.id+' explanation');
  }
});
test('open writing remains explicit self-review with evidence, not automatic semantic grading',()=>{
  const c=lab.cases[0],s=c.stages[0],d=reviewedDraft(c,s);
  let r=lab.assessWriting(s.writing,d.writing,{});assert.equal(r.kind,'self-review');assert.equal(r.ready,false);assert.equal(r.reviewed,0);
  r=lab.assessWriting(s.writing,d.writing,d.reviews);assert.equal(r.ready,true);assert.equal('score'in r,false);
  const key=s.writing[0].id;assert.equal(lab.assessWriting(s.writing,{...d.writing,[key]:''},d.reviews).ready,false);
  assert.equal(lab.assessWriting(s.writing,d.writing,{...d.reviews,[key]:{level:2,evidence:''}}).ready,false);
  assert.equal(lab.assessWriting(s.writing,d.writing,{...d.reviews,[key]:{level:1,evidence:'方向'}}).ready,false);
});
test('reference viewing and repeated attempts are not reported as first independent passes',()=>{
  const c=lab.cases[0],s=c.stages[0],d=reviewedDraft(c,s);
  assert.equal(lab.stageStatus(c.id,s.id,d).independent,true);
  assert.equal(lab.stageStatus(c.id,s.id,{...d,assisted:true}).independent,false);
  assert.equal(lab.stageStatus(c.id,s.id,{...d,attempts:2}).independent,false);
  assert.equal(lab.stageStatus(c.id,s.id,{...d,lastResult:null}).submitted,false);
  assert.equal(lab.stageStatus(c.id,s.id,{...d,reviews:{}}).submitted,false);
});
test('editing an answer invalidates a stale successful submission',()=>{
  const c=lab.cases[0],s=c.stages[0],d=reviewedDraft(c,s),q=s.questions[0];d.answers[q.id]='';assert.equal(lab.stageStatus(c.id,s.id,d).submitted,false);assert.equal(lab.stageStatus(c.id,s.id,d).objective.passed,false);
});
test('a week review becomes due only after every stage has been submitted',()=>{
  const state=lab.initial(),c=lab.cases[0],at=Date.UTC(2026,11,2,4);state.cases[c.id]={stageId:c.stages[0].id,stages:{},updatedAt:at};
  for(const s of c.stages)state.cases[c.id].stages[s.id]=reviewedDraft(c,s,at);
  assert.equal(lab.progress(state,at+7*86400000-1).due.length,0);assert.equal(lab.progress(state,at+7*86400000).due.length,1);
  state.cases[c.id].reviewedAt=at+7*86400000;assert.equal(lab.progress(state,at+8*86400000).due.length,0);
  state.cases[c.id].reviewedAt=0;state.cases[c.id].stages[c.stages[0].id].submittedAt=0;assert.equal(lab.progress(state,at+8*86400000).due.length,0);
});
test('merging separate-stage edits keeps both decisions and newer notes',()=>{
  const a=lab.initial(),b=lab.initial(),c=lab.cases[0],m=lab.modules[0];
  a.cases[c.id]={stageId:c.stages[0].id,stages:{[c.stages[0].id]:reviewedDraft(c,c.stages[0],10)},updatedAt:10};
  b.cases[c.id]={stageId:c.stages[1].id,stages:{[c.stages[1].id]:reviewedDraft(c,c.stages[1],20)},updatedAt:20};
  a.modules[m.id]={notes:'舊版',reviews:{},updatedAt:10};b.modules[m.id]={notes:'新版',reviews:{},updatedAt:20};
  const merged=lab.merge(a,b);assert.equal(Object.keys(merged.cases[c.id].stages).length,2);assert.equal(merged.modules[m.id].notes,'新版');merged.cases[c.id].stages[c.stages[0].id].writing={};assert.notDeepEqual(a.cases[c.id].stages[c.stages[0].id].writing,{});
});
test('exports retain the actual answers, self-review provenance, sources and later reflection',()=>{
  const state=lab.initial(),c=lab.cases[0],s=c.stages[0];state.cases[c.id]={stageId:s.id,stages:{[s.id]:reviewedDraft(c,s)},reflection:'若預算減半，先縮短context並重新量測品質。'};
  const md=lab.exportMarkdown(state);assert.ok(md.includes(c.title));assert.ok(md.includes(s.questions[0].label));assert.ok(md.includes('自評：2 / 3'));assert.ok(md.includes(state.cases[c.id].reflection));assert.ok(md.includes('計算：通過'));
});
test('same-module and same-stage merge preserves the other draft through round trips and export',()=>{
  const a=lab.initial(),b=lab.initial(),c=lab.cases[0],stage=c.stages[0],m=lab.modules[0],key=stage.writing[0].id;
  a.modules[m.id]={notes:'另一台裝置的完整 RFC',reviews:{},updatedAt:10};b.modules[m.id]={notes:'目前採用的 RFC',reviews:{},updatedAt:20};
  const left=reviewedDraft(c,stage,10),right=reviewedDraft(c,stage,20);left.writing[key]='採用逐租戶遷移';right.writing[key]='採用影子流量比對';
  a.cases[c.id]={stageId:stage.id,stages:{[stage.id]:left},updatedAt:10};b.cases[c.id]={stageId:stage.id,stages:{[stage.id]:right},updatedAt:20};
  const merged=lab.normalize(lab.merge(a,b));assert.equal(merged.modules[m.id].notes,'目前採用的 RFC');assert.equal(merged.modules[m.id].alternatives[0].notes,'另一台裝置的完整 RFC');assert.equal(merged.cases[c.id].stages[stage.id].alternatives[0].writing[key],'採用逐租戶遷移');
  const repeated=lab.merge(merged,a);assert.equal(repeated.modules[m.id].alternatives.length,1);assert.equal(repeated.cases[c.id].stages[stage.id].alternatives.length,1);
  const md=lab.exportMarkdown(repeated);for(const text of ['目前採用的 RFC','另一台裝置的完整 RFC','採用逐租戶遷移','採用影子流量比對'])assert.ok(md.includes(text));
  assert.equal(lab.merge(a,b,false).modules[m.id].alternatives.length,0,'ordinary autosave does not create a draft for every keystroke');
});
test('blank and null self-ratings stay unreviewed',()=>{
  const c=lab.cases[0],s=c.stages[0],d=reviewedDraft(c,s),id=s.writing[0].id;
  for(const level of [null,'',true,' 2','2.0',4,-1])assert.equal(lab.assessWriting(s.writing,d.writing,{...d.reviews,[id]:{level,evidence:'支持證據'}}).ready,false);
  assert.equal(lab.assessWriting(s.writing,d.writing,{...d.reviews,[id]:{level:'2',evidence:'支持證據'}}).ready,true);
});
test('all module and case links name real curriculum items',()=>{
  for(const m of lab.modules){for(const id of m.caseIds||[])assert.ok(lab.cases.some(c=>c.id===id),id);for(const id of m.prerequisites||[])assert.ok(lab.modules.some(x=>x.id===id),id);}
  for(const c of lab.cases)for(const id of c.moduleIds||[])assert.ok(lab.modules.some(m=>m.id===id),id);
});
console.log(JSON.stringify({suite:'principal-lab',groups,modules:lab.modules.length,cases:lab.cases.length,stages:lab.cases.reduce((n,c)=>n+c.stages.length,0)}));
