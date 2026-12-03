'use strict';
const assert=require('node:assert/strict');
const V=require('../source/capstone-visuals.js');
let passed=0;
const test=(name,fn)=>{fn();passed++;console.log('PASS '+name);};
const near=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<tol,`${a} != ${b}`);
test('shared DAG adds direct and indirect contributions after the join',()=>{
  const p=V.gradient(3,2),g=V.gradient(3,3);
  assert.equal(p.dq,4);assert.equal(p.dx,9);assert.equal(g.dx,33);
  assert.equal(g.z,36);assert.equal(V.gradient(3,0).dq,0);
});
test('displayed gradient agrees with central differences for changed inputs',()=>{
  const f=x=>x*x+x*x*x,eps=1e-5;
  for(const x of [-2,-.5,0,2,3,4])near(V.gradient(x,3).dx,(f(x+eps)-f(x-eps))/(2*eps),1e-7);
});
test('DDP scaled rank mean is the independent per-token mean',()=>{
  for(const a of [1,2,8])for(const b of [1,5,8]){
    const g=V.weighted(a,b),tokens=[...Array(a).fill(2),...Array(b).fill(8)];
    near(g.correct,tokens.reduce((x,y)=>x+y,0)/tokens.length);
    near((g.scale0*2+g.scale1*8)/2,g.correct);
    near(g.scale0/(2*a),1/(a+b));near(g.scale1/(2*b),1/(a+b));
  }
  near(V.weighted(2,5).correct,44/7);near(V.weighted(3,3).correct,5);
});
test('KV append reuses a partial page, then allocates only across a boundary',()=>{
  assert.deepEqual(V.pages(0).mapA,[0,2]);assert.deepEqual(V.pages(1).mapA,[0,2]);
  assert.equal(V.pages(1).cells[2][2],'A5');assert.deepEqual(V.pages(2).mapA,[0,2,4]);
  assert.equal(V.pages(2).cells[4][0],'A6');assert.deepEqual(V.pages(2).free,[]);
});
test('cancelling B restores its pages without moving any live A token',()=>{
  const before=V.pages(2),after=V.pages(3);
  assert.deepEqual(after.free,[1,3]);assert.deepEqual(after.mapB,[]);
  for(const page of before.mapA)assert.deepEqual(after.cells[page],before.cells[page]);
  assert.deepEqual(V.pages(0).free,[4]);
});
test('causal uniform-score attention reads the full visible prefix',()=>{
  for(let p=0;p<4;p++){
    const a=V.attention(p,false);assert.equal(a.keys.length,p+1);
    near(a.context,10*(p+2)/2);assert.ok(a.keys.every(k=>k<=p));
  }
});
test('cache upper-left mask counterexample loses the absolute offset',()=>{
  assert.equal(V.attention(2,true).context,10);assert.equal(V.attention(2,false).context,20);
  assert.equal(V.attention(3,true).expected,25);assert.equal(V.attention(0,true).context,10);
});
test('DPO hand example and equal-reference preference have the stated gradient',()=>{
  const d=V.dpo(1,.2);near(d.margin,.3);near(d.loss,.5543552444685271);near(d.chosenGradient,-.0851114966376682);
  const same=V.dpo(-.5,.2);near(same.loss,Math.log(2));near(same.chosenGradient,-.1);
});
test('DPO derivative agrees with central difference for every displayed beta',()=>{
  for(const beta of [.1,.2,1])for(const gap of [-2,-.5,0,2]){
    const e=1e-5,d=V.dpo(gap,beta);near(d.chosenGradient,(V.dpo(gap+e,beta).loss-V.dpo(gap-e,beta).loss)/(2*e));
    near(d.chosenGradient+d.rejectedGradient,0);
  }
});
test('extreme DPO margins keep finite loss and meaningful saturation',()=>{
  const a=V.dpo(-1000,.2),b=V.dpo(1000,.2);
  assert.ok(Number.isFinite(a.loss));assert.ok(Number.isFinite(b.loss));near(a.chosenGradient,-.2);near(b.chosenGradient,0);
});
console.log(JSON.stringify({passed}));
