'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const api=require(process.argv[2]?path.resolve(process.argv[2]):'../source/skill-assessment.js');
const answer=p=>Object.fromEntries(p.fields.map(f=>[f.id,String(f.answer)]));
const value=(p,id)=>p.fields.find(f=>f.id===id).answer;
let checks=0;
function eq(actual,expected,label){assert.equal(actual,expected,label);checks++;}
function ok(value,label){assert.ok(value,label);checks++;}
function minCoinsBFS(coins,target){let frontier=[0],seen=new Set([0]),count=0;while(frontier.length){if(frontier.includes(target))return count;const next=[];for(const sum of frontier)for(const coin of coins){const n=sum+coin;if(n<=target&&!seen.has(n)){seen.add(n);next.push(n);}}frontier=next;count++;}}
for(const course of ['dsa','sd'])for(const f of api.families[course]){
 const contexts=new Set();
 for(let seed=0;seed<80;seed++){
  const p=api.generate(course,f.id,seed),a=answer(p),d=p.data;contexts.add(p.context);
  ok(api.grade(p,a).passed,`${course}/${f.id}/${seed} oracle answers accepted`);
  const bad={...a,[p.fields[0].id]:''};ok(!api.grade(p,bad).valid,'blank is not zero');
  const wrong={...a,[p.fields[0].id]:String(Number(p.fields[0].answer)+123.45)};ok(!api.grade(p,wrong).passed,'wrong step cannot pass');
  assert.deepEqual(api.generate(course,f.id,seed),p,'deterministic variant');checks++;
  if(f.id==='lower-bound'){eq(value(p,'index'),d.a.filter(x=>x<d.target).length,'lower bound partition');}
  if(f.id==='prefix-state'){
   let sum=0;for(let i=d.left;i<=d.right;i++)sum+=d.a[i];eq(value(p,'sum'),sum,'inclusive prefix query');
   const prefix=[0];for(const x of d.a)prefix.push(prefix.at(-1)+x);let count=0;for(let j=1;j<prefix.length;j++)for(let i=0;i<j;i++)if(prefix[j]-prefix[i]===d.target)count++;eq(value(p,'count'),count,'prefix pair count');
  }
  if(f.id==='window-condition'){let expected=0;outer:for(let len=1;len<=d.a.length;len++)for(let i=0;i+len<=d.a.length;i++)if(d.a.slice(i,i+len).reduce((a,b)=>a+b,0)>=d.k){expected=len;break outer;}eq(value(p,'length'),expected,'shortest interval by length enumeration');}
  if(f.id==='weighted-route'){const paths=[];function walk(node,cost){if(node===3)paths.push(cost);for(const [a,b,w]of d.edges)if(a===node)walk(b,cost+w);}walk(0,0);eq(value(p,'distance'),Math.min(...paths),'all DAG paths oracle');}
  if(f.id==='interval-plan'){let expected=0;for(let mask=0;mask<2**d.intervals.length;mask++){const chosen=d.intervals.filter((_,i)=>mask&(1<<i));if(chosen.every((a,i)=>chosen.every((b,j)=>i===j||a[1]<=b[0]||b[1]<=a[0])))expected=Math.max(expected,chosen.length);}eq(value(p,'count'),expected,'exhaustive interval subset oracle');}
  if(f.id==='coin-state')eq(value(p,'optimal'),minCoinsBFS(d.coins,d.target),'minimum coins by BFS');
  if(f.id==='components'){const seen=new Set();let groups=0;for(let start=0;start<d.n;start++){if(seen.has(start))continue;groups++;const stack=[start];while(stack.length){const node=stack.pop();if(seen.has(node))continue;seen.add(node);for(const [a,b]of d.edges){if(a===node)stack.push(b);if(b===node)stack.push(a);}}}eq(value(p,'groups'),groups,'connected components by DFS');}
  if(f.id==='top-k'){const x=value(p,'value'),all=d.a.concat(d.next);ok(all.filter(v=>v>x).length<d.k&&all.filter(v=>v>=x).length>=d.k,'order statistic with duplicate multiplicity');}
  if(f.id==='amortized'){const nextPower=2**Math.ceil(Math.log2(d.n));eq(value(p,'copies'),nextPower-1,'geometric sum including power-of-two boundary');}
  if(f.id==='failure-capacity'){const n=value(p,'replicas');ok((n-d.failed)*d.rate*d.limit>=d.load,'capacity meets peak after failure');ok((n-1-d.failed)*d.rate*d.limit<d.load,'one fewer replica violates capacity');}
  if(f.id==='error-budget'){eq(value(p,'remaining'),d.budget-d.used,'budget subtraction');ok(Math.abs(value(p,'burn')*(100-d.slo)/100-d.rate)<1e-9,'burn reverses to observed error rate');}
  if(f.id==='queue-recovery'){let jobs=d.initial;for(let t=0;t<d.seconds;t++)jobs+=d.burst-d.service;eq(value(p,'backlog'),jobs,'queue time-stepping oracle');let t=0;while(jobs>0){jobs-=d.service-d.normal;t++;}eq(value(p,'drain'),t,'drain including continuing arrival');}
  if(f.id==='cache-origin'){const measured=(d.hit*d.cache+(100-d.hit)*(d.cache+d.origin))/100;ok(Math.abs(value(p,'mean')-measured)<1e-9,'weighted latency from complete paths');let reads=0;for(let key=0;key<d.keys;key++)for(let request=0;request<d.perKey;request++)if(!d.coalesced||request===0)reads++;eq(value(p,'burst'),reads,'coalescing is per key, absent coalescing every request reads');}
  if(f.id==='retry-load'){let calls=1;for(let l=0;l<d.layers;l++){let next=0;for(let i=0;i<d.tries;i++)next+=calls;calls=next;}eq(value(p,'amplification'),calls,'nested retries enumeration');}
  if(f.id==='quorum'){const sets=[];for(let mask=0;mask<2**d.n;mask++)sets.push(Array.from({length:d.n},(_,i)=>i).filter(i=>mask&(1<<i)));const writes=sets.filter(s=>s.length===d.w),reads=sets.filter(s=>s.length===d.rd);eq(value(p,'overlap'),Math.min(...writes.flatMap(w=>reads.map(r=>r.filter(x=>w.includes(x)).length))),'all quorum set intersections');}
  if(f.id==='critical-path'){eq(value(p,'latency'),Math.max(d.auth+d.a,d.auth+d.b)+d.mergeTime+d.network,'event dependency finish times');}
  if(f.id==='kv-admission'){const n=value(p,'admit'),request=2*d.layers*d.heads*d.dim*d.bytes*d.tokens;ok(n*request<=d.available&&(n+1)*request>d.available,'admission floor and maximum');}
  if(f.id==='paired-evaluation'){const improvement=d.candidate.reduce((a,b)=>a+b,0)-d.base.reduce((a,b)=>a+b,0),gate=improvement>=d.meanThreshold*d.base.length&&d.criticalIndices.every(i=>d.candidate[i]-d.base[i]>=d.criticalThreshold);eq(value(p,'delta'),improvement/d.base.length,'paired mean arithmetic at variable sample count');eq(value(p,'decision'),gate?'0':'1','predefined mean and indexed slice gates both satisfied');ok(new Set(d.criticalIndices).size===d.criticalIndices.length&&d.criticalIndices.every(i=>i>=0&&i<d.base.length),'critical slice positions are unique valid samples');}
  if(f.id==='retry-ledger'){let effects=0,remembered=false;for(let attempt=0;attempt<d.calls;attempt++){if(!remembered){effects+=d.amount;if(d.atomic||attempt>=d.crashes)remembered=true;}}eq(value(p,'effects'),effects,'trace every crash window and deduplicated retry');}
 }
 ok(contexts.size>=15,`${f.id} offers varied inputs (${contexts.size})`);
}
// A new baseline must not camouflage a repeated answer vector. Check each seed mode separately.
for(let mode=0;mode<3;mode++){
 const means=new Set(),decisions=new Set(),lengths=new Set(),slices=new Set(),vectors=new Set();
 for(let seed=mode;seed<150;seed+=3){const p=api.generate('sd','paired-evaluation',seed);means.add(value(p,'delta'));decisions.add(value(p,'decision'));lengths.add(p.data.base.length);slices.add(p.data.criticalIndices.join(','));vectors.add(p.data.diff.join(','));}
 ok(means.size>=20,'each mode has at least 20 different computed means');eq(decisions.size,2,'each mode contains both advance and repair decisions');ok(lengths.size>=4,'each mode varies sample count');ok(slices.size>=20,'each mode varies critical slice positions');eq(vectors.size,50,'every inspected difference vector is fresh');
}
const fractionalQueue=api.generate('sd','queue-recovery',1),queueData=fractionalQueue.data;
ok(value(fractionalQueue,'drain')>value(fractionalQueue,'backlog')/(queueData.service-queueData.normal),'fractional drain case is rounded up');
ok(fractionalQueue.fields.find(f=>f.id==='drain').label.includes('向上取整'),'whole-second rounding is explicit in the question');
for(let mode=0;mode<3;mode++){
 const slack=new Set(),burst=new Set(),effects=new Set();for(let seed=mode;seed<120;seed+=3){slack.add(value(api.generate('sd','critical-path',seed),'slack'));burst.add(value(api.generate('sd','cache-origin',seed),'burst'));const p=api.generate('sd','retry-ledger',seed);effects.add(value(p,'effects')/p.data.amount);}
 ok(slack.size>=8,'deadline slack varies inside each mode');ok(burst.size>=8,'origin reads vary inside each mode');ok(effects.size>=3,'business effect count varies inside each mode');
}
const t=1700000000000,day=api.DAY;
let state=api.initial('dsa');
function pass(family,seed,time,assisted=false){const p=api.generate('dsa',family,seed);state=api.record(state,p,answer(p),assisted,time).state;}
pass('prefix-state',0,t);eq(api.familySummary(state,'prefix-state',t).stage,1,'first independent credit');
pass('prefix-state',1,t+1000);eq(api.familySummary(state,'prefix-state',t).stage,1,'same day fresh variants do not jump stages');
pass('prefix-state',0,t+day);eq(api.familySummary(state,'prefix-state',t+day).stage,1,'same question never promotes retention');
pass('prefix-state',2,t+day);eq(api.familySummary(state,'prefix-state',t+day).stage,2,'new variant after due advances');
pass('prefix-state',3,t+4*day);ok(!api.familySummary(state,'prefix-state',t+4*day).retained,'three passes in four days are not seven-day retention');
pass('prefix-state',4,t+11*day);ok(api.familySummary(state,'prefix-state',t+11*day).retained,'spaced fresh independent variants qualify');
pass('prefix-state',5,t+12*day,true);eq(api.familySummary(state,'prefix-state',t+12*day).status,'repair','hinted attempt creates independent practice need');
pass('prefix-state',6,t+13*day);pass('prefix-state',7,t+14*day);pass('prefix-state',8,t+17*day);ok(!api.familySummary(state,'prefix-state',t+17*day).retained,'old pre-lapse credit cannot shorten new retention span');
let s=api.startSession(api.initial('sd'),{minutes:15},t);ok(s.session.tasks.length>=3,'15-minute session has multiple skill families');const original=s.session.id;s=api.startSession(s,{minutes:5},t+1);eq(s.session.id,original,'unfinished session resumes');
s.session.hinted[0]=true;s.session.drafts[0]={x:'draft'};s.updatedAt=t+1;let other=api.normalize(s,'sd');other.session.hinted[0]=false;other.updatedAt=t+2;other.session.drafts[1]={x:'other'};const merged=api.merge(s,other,'sd');eq(merged.session.hinted[0],true,'hint use survives cross-tab merge');eq(merged.session.drafts[0].x,'draft','merge preserves first draft');eq(merged.session.drafts[1].x,'other','merge preserves other draft');
assert.deepEqual(api.merge(state,state,'dsa'),api.normalize(state,'dsa'),'idempotent merge');checks++;
let fresh=api.startSession(state,{family:'prefix-state',minutes:5},t+20*day);ok(!state.attempts.some(a=>a.family==='prefix-state'&&a.seed===fresh.session.tasks[0].seed),'fresh sessions reserve unused seed');
ok(api.exportMarkdown(state).includes('作答紀錄'),'portable evidence includes answers');
eq(api.grade(api.generate('sd','failure-capacity',0),{replicas:'Infinity',remaining:'0'}).valid,false,'Infinity rejected');
eq(api.grade(api.generate('sd','failure-capacity',0),{replicas:'0x10',remaining:'0'}).valid,false,'hex not silently parsed');
console.log(`PASS skill assessment: ${checks} checks, ${api.families.dsa.length+api.families.sd.length} families × 80 variants, independent oracles and retention/merge regressions.`);

