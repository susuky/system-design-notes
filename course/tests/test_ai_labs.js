const assert=require('node:assert/strict');const {defs,evaluate}=require('../source/ai-labs.js');
const defaults=k=>Object.fromEntries(defs[k].fields.map(f=>[f.key,f.value]));
const run=(k,v={})=>evaluate(k,{...defaults(k),...v});
const metric=(k,i,v={})=>run(k,v).metrics[i][1];
for(const k of Object.keys(defs)){const r=run(k);assert(r.metrics.length>=3);assert(r.ratio>=0&&r.ratio<=1);assert(r.metrics.every(x=>!/(NaN|Infinity)/.test(x[1])));for(const f of defs[k].fields)assert.throws(()=>run(k,{[f.key]:''}));}
assert.equal(metric('features',1),'1,000');assert.equal(metric('features',1,{hit:100}),'0');assert.equal(metric('training',1),'17.5 GB');assert.equal(metric('kv',0),'128 KiB');assert.equal(metric('kv',1),'1 GiB');assert.equal(metric('kv',3),'32');assert.equal(metric('kv',3,{context:32768}),'8');assert.equal(metric('kv',3,{weights:80}),'0');
assert.equal(metric('retrieval',0),'66.7%');assert.equal(metric('retrieval',2,{k:6,budget:1800}),'100%');assert.equal(metric('retrieval',2,{budget:100}),'0%');
assert(run('agent',{retries:1}).ratio>run('agent').ratio);assert.equal(run('agent',{p:100}).ratio,1);
assert.throws(()=>run('eval',{s2:101}));assert.equal(metric('eval',2),'5 pp');assert.equal(metric('ranking',1),'110 ms');assert.equal(metric('capacity',2),'42');assert.equal(metric('capacity',3,{lost:30}),'29');assert.equal(metric('capacity',4,{lost:100}),'0');
console.log('AI workbenches: all eight models, boundary validation and arithmetic regressions passed');
