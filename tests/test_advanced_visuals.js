'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const A=require('../source/advanced-visuals.js');
let passed=0;
function test(name,run){run();passed++;console.log('PASS',name);}
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} != ${b}`);

test('historical availability prevents a late event from changing an old prediction',()=>{
  assert.equal(A.visibleFeatures(0,'event').count,1);
  assert.equal(A.visibleFeatures(4,'event').count,2);
  assert.equal(A.visibleFeatures(4,'available').count,1);
  assert.deepEqual(A.visibleFeatures(4,'available').records.filter(e=>e.used).map(e=>e.id),['A']);
});
test('DP copies weights while TP and PP partition one model',()=>{
  for(const mode of ['dp','tp','pp','hybrid']){
    const r=A.parallelism(mode);
    assert.equal(r.tp*r.pp*r.dp,8);
    assert.equal(new Set(r.ranks.map(x=>[x.d,x.p,x.t].join('/'))).size,8);
    assert.equal(r.perRankWeights*8,80*r.dp);
    for(let d=0;d<r.dp;d++)assert.equal(r.ranks.filter(x=>x.d===d).length,r.perReplica);
  }
  assert.equal(A.parallelism('dp').perRankWeights,80);
  assert.equal(A.parallelism('hybrid').perRankWeights,20);
});
test('pipeline schedule preserves every microbatch on every stage',()=>{
  for(const count of [2,4,8]){
    const r=A.pipeline(count);
    assert.equal(r.slots,count+3);
    r.cells.forEach(row=>assert.deepEqual(row.filter(Boolean),Array.from({length:count},(_,i)=>i+1)));
    for(let stage=1;stage<4;stage++)assert.equal(r.cells[stage].indexOf(1),r.cells[stage-1].indexOf(1)+1);
    near(r.utilization,count/(count+3));
  }
});
test('first token is emitted at TTFT and only N-1 decode gaps remain',()=>{
  const r=A.tokenTimeline(100,6,30);
  assert.equal(r.ttft,600);assert.equal(r.end,750);
  assert.deepEqual(r.emissions,[600,630,660,690,720,750]);
  const single=A.tokenTimeline(0,1,100);
  assert.equal(single.end,single.ttft);assert.equal(single.tpot,null);
});
test('KV allocation grows only at a block boundary and preserves shared references',()=>{
  let state=A.firstPages();
  const initial=A.pageSnapshot(state);
  assert.equal(initial.blocks,3);assert.equal(initial.refs[2],2);
  for(const expected of [3,3,4]){const r=A.pageAction(state,'append');assert.equal(r.blocks,expected);state=r.state;}
  let r=A.pageAction(state,'cancel-a');assert.equal(r.blocks,2);assert.equal(r.freed,2);assert.equal(r.refs[2],1);
  r=A.pageAction(r.state,'cancel-b');assert.equal(r.blocks,0);assert.ok(r.refs.every(x=>x===0));
  r=A.pageAction(r.state,'cancel-b');assert.equal(r.freed,0);assert.equal(r.blocks,0);
});
test('RAG packing enforces authorization, deduplication and citation overhead',()=>{
  const r=A.retrieval(1600,'yes');
  assert.deepEqual(r.selected.map(x=>x.id),['A','D']);assert.equal(r.remaining,20);assert.equal(r.evidence,2);
  assert.equal(r.rows[0].reason,'權限已撤銷');assert.equal(r.rows[2].reason,'與 A 重複');
  const smaller=A.retrieval(1500,'yes');assert.deepEqual(smaller.selected.map(x=>x.id),['A','E']);assert.equal(smaller.evidence,1);
  for(const budget of [600,1500,1600,3000]){const q=A.retrieval(budget,'no');assert.ok(q.selected.reduce((s,x)=>s+x.tokens+40,0)<=budget);assert.ok(q.remaining>=0);}
});
test('an ambiguous refund keeps one effect only when its original intent is reused',()=>{
  assert.equal(A.refund('query').refunds,1);assert.equal(A.refund('same').refunds,1);
  assert.equal(A.refund('new').refunds,2);assert.equal(A.refund('cancel').refunds,1);
});
test('paired task results expose a regressing high-risk slice',()=>{
  const all=A.paired('all'),risk=A.paired('risk');
  near(all.baseline,.8);near(all.candidate,.85);near(all.delta,5);
  near(risk.baseline,.9);near(risk.candidate,.75);near(risk.delta,-15);
  for(const key of ['both','loss','gain','neither'])assert.ok(risk[key]<=all[key]);
});
test('waiting for independent shards multiplies deadline probabilities',()=>{
  near(A.fanout(1,99).all,.99);near(A.fanout(100,99).all,.99**100);
  assert.equal(A.fanout(100,100).all,1);assert.ok(A.fanout(100,99).all<A.fanout(10,99).all);
});
test('failure routing keeps reserve capacity and selects the authoritative boundary',()=>{
  const gpu=A.servicePath('gpu');assert.equal(gpu.replicas,29);near(gpu.admitted,406);assert.ok(gpu.demand>578);
  assert.equal(A.servicePath('acl').focus,'retrieve');assert.equal(A.servicePath('tool').focus,'tool');
});
test('all ten figures include accessible static diagrams and a worked answer',()=>{
  assert.equal(Object.keys(A.definitions).length,10);
  const chapters=new Set();
  for(const [key,def]of Object.entries(A.definitions)){
    const html=A.staticPanel(key);chapters.add(def.chapter);
    assert.equal((html.match(/role="img"/g)||[]).length,2);
    assert.equal((html.match(/<desc /g)||[]).length,2);
    assert.ok(html.includes('class="av-worked"'));
    assert.ok(!/NaN|undefined/.test(html));
    const result=A.initialResult(key);assert.ok(result.metrics.length>=2);
  }
  assert.deepEqual([...chapters],[17,18,19,20,21,22,23,24]);
});
test('invalid field values fail before changing a figure',()=>{
  assert.throws(()=>A.evaluate('tokens',{...A.defaults('tokens'),queue:-1}));
  assert.throws(()=>A.evaluate('fanout',{...A.defaults('fanout'),timely:101}));
  assert.throws(()=>A.evaluate('parallelism',{mode:'unknown'}));
});
test('each inline example sits beside its chapter content',()=>{
  const root=path.resolve(__dirname,'..');
  for(const [key,def]of Object.entries(A.definitions)){
    const file=path.join(root,'chapters',String(def.chapter).padStart(2,'0')+'.html');
    const html=fs.readFileSync(file,'utf8');
    assert.equal((html.match(new RegExp('data-advanced-visual="'+key+'"','g'))||[]).length,1,key);
    assert.ok(html.indexOf('data-advanced-visual="'+key+'"')<html.lastIndexOf('</article>'));
  }
});
console.log(`${passed} advanced visualization test groups passed`);
