'use strict';
const assert=require('node:assert/strict');
const studio=require('../source/design-studio.js');
let groups=0;
function test(name,fn){fn();groups++;console.log('PASS '+name);}
const scenario=studio.scenarios.find(s=>s.id==='orders'),values=scenario.reference,results=studio.allStages('orders',values);
test('nonempty prose and passing simulations do not silently become reviewed reasoning',()=>{
  const reasoning=Object.fromEntries(studio.reasoningFields.map(f=>[f.key,'x'])),r=studio.critique('orders',values,results,reasoning);
  assert.equal(r.tested,3);assert.equal(r.failed.length,0);assert.equal(r.missing.length,0);
  assert.equal(r.reasoningReview.kind,'self-review');assert.equal(r.reasoningReview.reviewed,0);assert.equal(r.reasoningReview.ready,false);assert.equal(r.readyForDiscussion,false);assert.equal('score'in r,false);
});
test('a rationale self-review requires its chosen level and supporting evidence',()=>{
  const reasoning=Object.fromEntries(studio.reasoningFields.map(f=>[f.key,'尖峰 180 筆／秒，故障後仍有 8 個 worker，120 秒內消化積壓。']));
  const reviews=Object.fromEntries(studio.reasoningFields.map(f=>[f.key,{level:2,evidence:'比較 8 與 12 個 worker；40 秒尖峰重播和 ACK 遺失案例。'}]));
  let r=studio.critique('orders',values,results,reasoning,reviews);assert.equal(r.reasoningReview.reviewed,5);assert.equal(r.reasoningReview.ready,true);assert.equal(r.readyForDiscussion,true);
  r=studio.critique('orders',values,results,reasoning,{...reviews,failure:{level:2,evidence:''}});assert.equal(r.reasoningReview.ready,false);assert.equal(r.readyForDiscussion,false);
  r=studio.critique('orders',values,results,reasoning,{...reviews,failure:{level:1,evidence:'只描述可重試'}});assert.equal(r.reasoningReview.reviewed,5);assert.equal(r.reasoningReview.ready,false);
  r=studio.critique('orders',values,results,{...reasoning,estimate:''},reviews);assert.equal(r.readyForDiscussion,false);assert.equal(r.reasoningReview.items.find(x=>x.key==='estimate').hasDraft,false);
});
test('changed capacity is recalculated against old successful test results',()=>{
  const reasoning=Object.fromEntries(studio.reasoningFields.map(f=>[f.key,'完整決策草稿'])),reviews=Object.fromEntries(studio.reasoningFields.map(f=>[f.key,{level:3,evidence:'可重播的故障演練'}]));
  const r=studio.critique('orders',{...values,workers:1},results,reasoning,reviews);assert.ok(r.failed.some(f=>f.label==='兩分鐘內追平'));assert.equal(r.readyForDiscussion,false);
});
test('out-of-range self-ratings are not accepted, and all rubric levels are actionable',()=>{
  for(const level of [-1,4,Infinity,'not-a-level',null,'',true,' 2','2.0']){const r=studio.critique('orders',values,results,{requirements:'內容'},{requirements:{level,evidence:'證據'}});assert.equal(r.reasoningReview.items[0].reviewed,false);}
  for(const f of studio.reasoningFields){assert.equal(f.levels.length,4);assert.ok(f.levels[2].length>15);assert.notEqual(f.levels[2],f.levels[3]);}
});
test('portfolio and markdown preserve self-review provenance and evidence',()=>{
  const reasoning={decisions:'增加 worker 保留故障容量。'},reviews={decisions:{level:2,evidence:'8 台與 12 台成本及故障比較'}};
  const state={drafts:{orders:{values,results,reasoning,reasoningReviews:reviews}}},entry=studio.portfolio(state)[0];assert.deepEqual(entry.reasoningReviews,reviews);entry.reasoningReviews.decisions.level=3;assert.equal(reviews.decisions.level,2);
  const md=studio.exportMarkdown('orders',values,results,reasoning.decisions,reasoning,reviews);assert.ok(md.includes('自評 2 / 3'));assert.ok(md.includes(reviews.decisions.evidence));assert.ok(md.includes('尚未自評'));
});
console.log(JSON.stringify({suite:'principal-reasoning',groups}));
