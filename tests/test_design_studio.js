'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const studio=require('../source/design-studio.js');
const practice=require('../source/practice-data.js');
let checks=0;
function test(name,fn){fn();checks++;console.log('PASS '+name);}
function near(a,b,eps=1e-8){assert.ok(Math.abs(a-b)<=eps,a+' != '+b);}
function get(r,id){return r.checks.find(x=>x.id===id);}
test('six scenarios and all three stages have a feasible reference',()=>{
  assert.equal(studio.scenarios.length,6);
  for(const s of studio.scenarios)for(const stage of studio.stages){
    const r=studio.evaluate(s.id,s.reference,stage.id);
    assert.equal(r.valid,true,s.id+' '+stage.id+' '+r.error);
    assert.equal(r.passed,true,s.id+' '+stage.id+' '+JSON.stringify(r.checks.filter(c=>!c.pass)));
    assert.equal(r.score,1);assert.ok(r.metrics.every(m=>Number.isFinite(m.value)));
  }
});
test('starters expose meaningful engineering failures',()=>{
  for(const s of studio.scenarios){const r=studio.evaluate(s.id,studio.defaults(s.id),'failure');assert.equal(r.valid,true,s.id);assert.equal(r.passed,false,s.id);assert.ok(r.checks.some(c=>!c.pass&&c.fix&&c.lesson));}
});
test('every field rejects missing, nonfinite, out of range and invalid step',()=>{
  for(const s of studio.scenarios)for(const f of s.fields){
    for(const invalid of ['',null,undefined,'NaN',Infinity,-Infinity]){
      const r=studio.evaluate(s.id,{...s.reference,[f.key]:invalid});assert.equal(r.valid,false,s.id+'/'+f.key+'/'+invalid);assert.equal(r.score,0);assert.equal(r.field,f.key);
    }
    if(f.options)assert.equal(studio.evaluate(s.id,{...s.reference,[f.key]:9999}).valid,false);
    else {assert.equal(studio.evaluate(s.id,{...s.reference,[f.key]:f.max+f.step}).valid,false);assert.equal(studio.evaluate(s.id,{...s.reference,[f.key]:f.min+f.step/2}).valid,false);}
  }
  assert.equal(studio.evaluate('llm',studio.defaults('llm'),'unknown').valid,false);
});
test('all valid input boundaries produce finite scores and no NaN metrics',()=>{
  for(const s of studio.scenarios)for(const f of s.fields)for(const value of f.options?f.options.map(o=>o.value):[f.min,f.max]){
    for(const stage of studio.stages){const r=studio.evaluate(s.id,{...s.reference,[f.key]:value},stage.id);assert.equal(r.valid,true);assert.ok(Number.isFinite(r.score)&&r.score>=0&&r.score<=1);assert.ok(r.metrics.every(m=>!Number.isNaN(m.value)));}
  }
});
test('alternative compliant designs are accepted',()=>{
  const alternatives={
    redirect:{...studio.scenarios.find(s=>s.id==='redirect').reference,db:4,hit:90},
    orders:{...studio.scenarios.find(s=>s.id==='orders').reference,workers:8,partitions:8},
    rag:{...studio.scenarios.find(s=>s.id==='rag').reference,replicas:4,k:32,chunk:300,context:4096},
    llm:{...studio.scenarios.find(s=>s.id==='llm').reference,replicas:63},
    training:{...studio.scenarios.find(s=>s.id==='training').reference,mfu:40},
    recommendation:{...studio.scenarios.find(s=>s.id==='recommendation').reference,parallel:16}
  };
  for(const [id,values]of Object.entries(alternatives))for(const stage of studio.stages){const r=studio.evaluate(id,values,stage.id);assert.equal(r.passed,true,id+' '+stage.id+' '+JSON.stringify(r.checks.filter(c=>!c.pass)));}
});
test('short URL revocation checks deadline and worst AZ capacity',()=>{
  const v=studio.scenarios.find(s=>s.id==='redirect').reference;
  assert.equal(get(studio.evaluate('redirect',{...v,invalidate:0,ttl:5},'failure'),'revocation').pass,true);
  assert.equal(get(studio.evaluate('redirect',{...v,invalidate:0,ttl:6},'failure'),'revocation').pass,false);
  assert.equal(get(studio.evaluate('redirect',{...v,db:1},'failure'),'db').pass,false);
  near(studio.evaluate('redirect',v,'failure').metrics.find(m=>m.label==='DB 讀取').value,600);
});
test('queue drain uses net service capacity and accepts exact 120-second boundary',()=>{
  const v={...studio.scenarios.find(s=>s.id==='orders').reference,workers:8,partitions:8};
  const r=studio.evaluate('orders',v,'failure');near(r.metrics.find(m=>m.label==='回復時間').value,120);assert.equal(get(r,'drain').pass,true);
  const slow=studio.evaluate('orders',{...v,workers:6},'failure');near(slow.metrics.find(m=>m.label==='回復時間').value,300);assert.equal(get(slow,'drain').pass,false);
  assert.equal(get(studio.evaluate('orders',{...v,dedup:0}),'dedup').pass,false);
});
test('RAG recall, context selection, ACL and deletion are separate acceptance gates',()=>{
  const v=studio.scenarios.find(s=>s.id==='rag').reference;
  assert.equal(get(studio.evaluate('rag',{...v,k:14}),'evidence').pass,false);
  assert.equal(get(studio.evaluate('rag',{...v,context:1024}),'evidence').pass,false);
  assert.equal(get(studio.evaluate('rag',{...v,acl:1}),'acl').pass,false);
  assert.equal(get(studio.evaluate('rag',{...v,lag:31}),'fresh').pass,false);
  assert.equal(get(studio.evaluate('rag',{...v,rerank:0}),'evidence').pass,false);
});
test('LLM peak capacity uses discrete AZ loss, separately checks KV and output promise',()=>{
  const v=studio.scenarios.find(s=>s.id==='llm').reference;
  const p=studio.evaluate('llm',{...v,replicas:63},'failure');
  assert.equal(p.metrics.find(m=>m.label==='存活 replicas').value,42);assert.equal(get(p,'decode').pass,true);
  assert.equal(get(studio.evaluate('llm',{...v,replicas:62},'failure'),'decode').pass,false);
  assert.equal(get(studio.evaluate('llm',{...v,context:32768},'failure'),'kv').pass,false);
  assert.equal(get(studio.evaluate('llm',{...v,output:250}),'contract').pass,false);
  const uncached=studio.evaluate('llm',{...v,prefix:0},'peak'),cached=studio.evaluate('llm',{...v,prefix:60},'peak');
  near(uncached.metrics.find(m=>m.label==='Decode 利用率').value,cached.metrics.find(m=>m.label==='Decode 利用率').value);
  assert.ok(uncached.metrics.find(m=>m.label==='Prefill 利用率').value>cached.metrics.find(m=>m.label==='Prefill 利用率').value);
});
test('distributed training includes memory, topology and lost progress',()=>{
  const v=studio.scenarios.find(s=>s.id==='training').reference,r=studio.evaluate('training',v);
  near(r.metrics.find(m=>m.label==='每 GPU 記憶體').value,67);
  assert.equal(get(studio.evaluate('training',{...v,shards:16}),'memory').pass,false);
  assert.equal(get(studio.evaluate('training',{...v,gpus:1056},'failure'),'layout').pass,false);
  const fault=studio.evaluate('training',v,'failure');
  assert.ok(fault.metrics.find(m=>m.label==='預估完成時間').value>r.metrics.find(m=>m.label==='預估完成時間').value);
  assert.equal(get(studio.evaluate('training',{...v,interval:10,bandwidth:1}),'overhead').pass,false);
});
test('recommendation failure isolation and rank waves affect the calculated outcome',()=>{
  const v=studio.scenarios.find(s=>s.id==='recommendation').reference;
  assert.equal(get(studio.evaluate('recommendation',{...v,fallback:0},'failure'),'latency').pass,false);
  assert.equal(get(studio.evaluate('recommendation',{...v,candidates:900}),'candidates').pass,false);
  assert.equal(get(studio.evaluate('recommendation',{...v,freshness:150}),'freshness').pass,false);
  near(studio.evaluate('recommendation',v).metrics.find(m=>m.label==='精排本身耗時').value,6.4);
});
test('question coverage and all links point to actual lessons',()=>{
  assert.equal(practice.questions.length,48);assert.equal(new Set(practice.questions.map(q=>q.chapter)).size,24);
  assert.equal(new Set(practice.questions.map(q=>q.id)).size,48);
  const html=fs.readdirSync(path.join(__dirname,'../chapters')).filter(f=>f.endsWith('.html')).map(f=>fs.readFileSync(path.join(__dirname,'../chapters',f),'utf8')).join('');
  const exists=id=>html.includes('id="'+id+'"');
  for(const q of practice.questions){assert.ok(exists(q.lesson),q.lesson);assert.ok(q.prompt&&q.explanation&&q.hint);if(q.type==='choice'){assert.ok(q.answer>=0&&q.answer<q.choices.length);assert.ok(q.choices.every(x=>x.text&&x.feedback));}else assert.ok(Number.isFinite(q.answer));}
  for(const s of studio.scenarios){assert.ok(exists(s.lesson));for(const r of Object.values(studio.allStages(s.id,s.reference)))for(const c of r.checks)assert.ok(exists(c.lesson),c.lesson);}
});
test('export contains test state, actual constraints and the learner rationale',()=>{
  const s=studio.scenarios.find(s=>s.id==='llm');
  const md=studio.exportMarkdown('llm',s.reference,studio.allStages('llm',s.reference),'保留 AZ 故障餘裕，下一步驗證混合 context。');
  assert.ok(md.includes('正常流量 | 通過'));assert.ok(md.includes('尖峰中故障 | 通過'));assert.ok(md.includes('保留 AZ 故障餘裕'));assert.ok(md.includes('Decode 餘裕'));assert.ok(md.includes('#c24-capstone-requirements'));
  assert.ok(studio.exportMarkdown('llm',s.reference,{},'').includes('尚未測試'));
});
test('unmounted snapshot reads valid saved state without sharing references',()=>{
  const original=globalThis.localStorage;
  try{
    const stored={selected:'rag',drafts:{rag:{values:studio.defaults('rag'),notes:'尚未開啟工作室的草稿'}}};
    globalThis.localStorage={getItem:key=>key===studio.storageKey?JSON.stringify(stored):null};
    const first=studio.snapshot();assert.equal(first.drafts.rag.notes,stored.drafts.rag.notes);
    first.drafts.rag.notes='changed';assert.equal(studio.snapshot().drafts.rag.notes,stored.drafts.rag.notes);
    globalThis.localStorage={getItem:()=>'{broken'};
    assert.deepEqual(studio.snapshot(),{selected:'llm',drafts:{}});
    globalThis.localStorage={getItem:()=>{throw Error('blocked');}};
    assert.deepEqual(studio.snapshot(),{selected:'llm',drafts:{}});
  }finally{if(original===undefined)delete globalThis.localStorage;else globalThis.localStorage=original;}
});
console.log(JSON.stringify({suite:'design-studio',groups:checks,scenarios:studio.scenarios.length,stages:18,questions:48,numeric:practice.questions.filter(q=>q.type==='number').length,choices:practice.questions.filter(q=>q.type==='choice').length}));
