'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const api=require(process.argv[2]?path.resolve(process.argv[2]):'../source/skill-assessment.js');
let checks=0;
const eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++;},ok=(a,m)=>{assert.ok(a,m);checks++;};
const val=(p,id)=>p.fields.find(f=>f.id===id).answer;
const list=(p,id)=>{const x=String(val(p,id));return x==='無'?[]:x.split(',').map(x=>x.trim());};
const nums=(p,id)=>list(p,id).map(Number);
const sum=a=>a.reduce((a,b)=>a+b,0);
const answers=p=>Object.fromEntries(p.fields.map(f=>[f.id,String(f.answer)]));
const isNew=(course,id)=>!({'dsa':['work-count','lower-bound','prefix-state','window-condition','weighted-route','interval-plan','coin-state','components','top-k','amortized'],'sd':['failure-capacity','error-budget','queue-recovery','cache-origin','retry-load','quorum','critical-path','kv-admission','paired-evaluation','retry-ledger']}[course].includes(id));
function subsets(values){const result=[];function visit(i,indices,total){if(i===values.length){result.push({indices:[...indices],total});return;}visit(i+1,indices,total);indices.push(i);visit(i+1,indices,total+values[i]);indices.pop();}visit(0,[],0);return result;}
function game(n,moves,memo=new Map()){if(memo.has(n))return memo.get(n);const result=moves.some(m=>m<=n&&!game(n-m,moves,memo));memo.set(n,result);return result;}
function factorial(n){return n<2?1:n*factorial(n-1);}
for(const course of ['dsa','sd']){
 const all=api.families[course],chapters=Array.from({length:course==='dsa'?25:24},(_,i)=>i+1);
 eq([...new Set(all.map(f=>f.chapter))].sort((a,b)=>a-b),chapters,'every chapter has a directly linked assessment');
 for(const f of all){ok(api.groups[course][f.group]&&api.levels[f.level],'every family has meaningful group and practice level');}
 for(const f of all.filter(f=>isNew(course,f.id)))for(let seed=0;seed<80;seed++){
  const p=api.generate(course,f.id,seed),d=p.data,m=d.mode;
  ok(api.grade(p,answers(p)).passed,'canonical answer passes '+f.id+'/'+seed);
  if(f.id==='linked-rewire'){
   let nodes=[...d.nodes];if(m===0){let l=d.left,h=d.right;while(l<h){[nodes[l],nodes[h]]=[nodes[h],nodes[l]];l++;h--;}}
   if(m===1){const next={};for(let i=0;i<nodes.length;i++)next[nodes[i]]=nodes[i+1]||null;let head=nodes[0],previous=null,current=head;while(current&&next[current]){const b=next[current],tail=next[b];if(previous)next[previous]=b;else head=b;next[b]=current;next[current]=tail;previous=current;current=tail;}nodes=[];while(head){nodes.push(head);head=next[head];}}
   if(m===2)nodes=nodes.filter((_,i)=>i!==d.removed);eq(list(p,'order'),nodes,'linked structure identity traversal');
  }
  if(f.id==='monotonic-frontier'){
   const expected=[];if(m<2){for(let i=0;i<d.a.length;i++){let next=-1;for(let j=i+1;j<d.a.length;j++)if(m===0?d.a[j]>d.a[i]:d.a[j]>=d.a[i]){next=j;break;}expected.push(next);}}
   else{for(let i=0;i<=d.a.length-d.k;i++){let max=-Infinity;for(let j=i;j<i+d.k;j++)max=Math.max(max,d.a[j]);expected.push(max);}}eq(nums(p,'values'),expected,'independent monotonic output oracle');
  }
  if(f.id==='backtrack-state'){
   if(m===0){const permutations=new Set();function permute(left,out){if(!left.length){permutations.add(out.join(','));return;}for(let i=0;i<left.length;i++)permute(left.filter((_,j)=>j!==i),out.concat(left[i]));}permute(d.items,[]);eq(val(p,'count'),permutations.size,'complete permutation enumeration');}
   else eq(val(p,'count'),subsets(d.values).filter(x=>x.total===d.target).length,'complete subset enumeration');
  }
  if(f.id==='differential-witness'){
   const a=answers(p),alternate=m===0?'-1, -2':m===1?'2, 2, 3':`${d.target+1}, -1`;
   ok(api.grade(p,{...a,witness:alternate}).passed,'semantic witness accepts noncanonical valid construction');
   ok(!api.grade(p,{...a,witness:m===0?'1':m===1?'1, 2':'1, 1'}).passed,'invalid counterexample rejected');
   ok(!api.grade(p,{...a,witness:'100, 100'}).passed,'construction constraints enforced');
  }
  if(f.id==='difference-boundary'){
   const final=Array(d.n).fill(0);for(let i=0;i<d.n;i++)for(const[l,h,delta]of d.updates)if(l<=i&&i<=h)final[i]+=delta;
   if(m!==1)eq(nums(p,'values'),final,'difference reconstructed by pointwise interval membership');
   else{const diff=nums(p,'values');let running=0;for(let i=0;i<diff.length;i++){running+=diff[i];eq(running,i<d.n?final[i]:0,'sentinel returns prefix to zero');}}
  }
  if(f.id==='stable-order'){
   const order=list(p,'order');eq(new Set(order).size,d.rows.length,'every record preserved exactly once');
   for(let i=1;i<order.length;i++){const a=d.rows.find(x=>x.id===order[i-1]),b=d.rows.find(x=>x.id===order[i]);ok(m===1?a.key>=b.key:a.key<=b.key,'primary ordering');if(a.key===b.key){if(m===2)ok(a.secondary<=b.secondary,'secondary ordering');if(m!==2||a.secondary===b.secondary)ok(a.id<b.id,'stable equal-key identity');}}
  }
  if(f.id==='integer-reasoning'){
   if(m===0){const divisors=[];for(let i=1;i<=Math.min(d.a,d.m);i++)if(d.a%i===0&&d.m%i===0)divisors.push(i);eq(val(p,'gcd'),Math.max(...divisors),'gcd by divisor enumeration');const solutions=[];for(let i=0;i<d.m;i++)if(d.a*i%d.m===1)solutions.push(i);eq(val(p,'inverse'),solutions.length?solutions[0]:-1,'inverse by exhaustive multiplication');}
   if(m===1){let factors=0;for(let i=1;i<=d.n;i++){let x=i;while(x%5===0){factors++;x/=5;}}eq(val(p,'zeros'),factors,'factor each integer independently');}
   if(m===2)eq(BigInt(val(p,'residue')),BigInt(d.a)**BigInt(d.e)%BigInt(d.m),'exact BigInt exponent oracle');
  }
  if(f.id==='prefix-fallback'){
   if(m===2){const starts=[];for(let i=0;i<d.text.length;i++)if(d.text.startsWith(d.pattern,i))starts.push(i);eq(nums(p,'values'),starts,'native substring enumeration');}
   else{const pi=[];for(let end=1;end<=d.pattern.length;end++){const s=d.pattern.slice(0,end);let border=0;for(let len=1;len<s.length;len++)if(s.slice(0,len)===s.slice(-len))border=len;pi.push(border);}eq(nums(p,'values'),pi,'brute proper-border oracle');}
  }
  if(f.id==='sampling-bias'){
   if(m===0){let probability=1/d.t;for(let i=d.t+1;i<=d.n;i++)probability*=(i-1)/i;ok(Math.abs(val(p,'probability')-probability)<1e-12,'reservoir survival product');}
   if(m===1){eq(val(p,'paths'),d.size**d.size,'shuffle path product');eq(val(p,'remainder'),d.size**d.size%factorial(d.size),'equiprobable path divisibility');}
   if(m===2){const expanded=d.weights.flatMap((w,i)=>Array(w).fill(i));eq(val(p,'selected'),expanded[d.draw],'weighted sample expanded integer space');eq(val(p,'probability'),expanded.filter(i=>i===1).length/expanded.length,'weighted probability by count');}
  }
  if(f.id==='range-update'){
   let expected=sum(d.a.slice(0,d.right));if(m===0)expected+=d.delta;if(m===2)expected=d.a.slice(d.index-1,d.right).map(x=>x+d.delta).reduce((a,b)=>a+b,0);eq(val(p,'sum'),expected,'range result direct array oracle');
   if(m<2){const visited=nums(p,'visited');if(m===0){for(const i of visited)ok(i-(i&-i)<d.index&&d.index<=i,'updated Fenwick segment contains changed point');}
    else{const positions=[];for(const i of visited)for(let j=i-(i&-i)+1;j<=i;j++)positions.push(j);eq(positions.sort((a,b)=>a-b),Array.from({length:d.right},(_,i)=>i+1),'query decomposes exact disjoint prefix');}}
  }
  if(f.id==='sweep-geometry'){
   if(m===1){const determinant=d.o[0]*(d.a[1]-d.b[1])+d.a[0]*(d.b[1]-d.o[1])+d.b[0]*(d.o[1]-d.a[1]);eq(val(p,'cross'),determinant,'three-point determinant oracle');}
   else{let covered=0;for(let t=0.5;t<16;t++)if(d.intervals.some(([l,h])=>l<=t&&t<h))covered++;eq(val(p,'length'),covered,'unit-cell interval union');eq(val(p,'active'),d.intervals.filter(([l,h])=>l<=d.point&&d.point<h).length,'half-open membership');}
  }
  if(f.id==='adversarial-state'){
   eq(val(p,'winning'),game(d.n,d.moves)?1:0,'recursive minimax independent from bottom-up production');
   if(val(p,'winning'))for(const move of d.moves)if(move<=d.n)eq(api.grade(p,{...answers(p),move:String(move)}).passed,!game(d.n-move,d.moves),'all legal first moves evaluated semantically');
  }
  if(f.id==='execution-order'){
   if(m<2){const base=answers(p);ok(api.grade(p,{...base,schedule:'Br, Ar, Bw, Aw'}).passed,'other lost-update interleaving accepted');ok(!api.grade(p,{...base,schedule:'Ar, Aw, Br, Bw'}).passed,'serialized schedule not mistaken for lost update');ok(!api.grade(p,{...base,schedule:'Aw, Ar, Br, Bw'}).passed,'per-thread order required');eq(val(p,'expected'),d.initial+d.delta+d.delta,'atomic effects');}
   else{const joined=d.amounts.flatMap(amount=>Array(d.tags).fill(amount));eq(val(p,'wrong'),sum(joined),'join cartesian multiplicity');eq(val(p,'correct'),sum(d.amounts),'one effect per detail');}
  }
  if(f.id==='subset-transfer'){
   const solutions=subsets(d.values).filter(x=>x.indices.length&&x.total===d.target&&(m!==1||x.indices.length===3)),count=Math.min(...solutions.map(x=>x.indices.length));eq(val(p,'count'),count,'full powerset minimum oracle');for(const solution of solutions.filter(x=>x.indices.length===count).slice(0,5))ok(api.grade(p,{...answers(p),indices:solution.indices.reverse().join(',')}).passed,'all valid minimum witnesses including alternate order');ok(!api.grade(p,{...answers(p),indices:'0, 0'}).passed,'repeated index rejected');
  }
  if(f.id==='ai-algorithm'){
   if(m===0){const out=list(p,'ids'),scored=d.docs.map(x=>({id:x.id,score:x.v[0]*d.q[0]+x.v[1]*d.q[1]}));const sorted=[...scored].sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));eq(out,sorted.slice(0,d.k).map(x=>x.id),'exact inner-product ranking');}
   if(m===1){const count=list(p,'ids').length,total=sum(d.weights),prefix=sum(d.weights.slice(0,count));ok(prefix/total>=d.threshold,'top-p reaches threshold');ok(count===1||sum(d.weights.slice(0,count-1))/total<d.threshold,'top-p prefix is minimal');eq(val(p,'normalized'),d.weights[0]/prefix,'renormalize retained probability');}
   if(m===2){const tokens=[...d.tokens],out=[];while(tokens.length){const first=tokens.shift();if(first==='a'&&tokens[0]==='b'){tokens.shift();out.push('ab');}else out.push(first);}eq(list(p,'tokens'),out,'one nonoverlapping merge pass');}
  }
  if(f.id==='durable-accept'){
   const base=answers(p),order=list(p,'order');for(const[a,b]of d.edges)ok(order.indexOf(a)<order.indexOf(b),'every durability dependency precedes effect');ok(!api.grade(p,{...base,order:[...order].reverse().join(',')}).passed,'reversed causal order rejected');
   const alternatives=[];function permute(prefix,left){if(!left.length){if(d.edges.every(([a,b])=>prefix.indexOf(a)<prefix.indexOf(b)))alternatives.push(prefix);return;}for(const n of left)permute(prefix.concat(n),left.filter(x=>x!==n));}permute([],d.nodes);for(const alt of alternatives)ok(api.grade(p,{...base,order:alt.join(',')}).passed,'all legal topological orders accepted');
  }
  if(f.id==='storage-recovery'){
   if(m===0)eq(val(p,'balance'),d.base+d.a+d.c,'only durable committed effects replayed');
   if(m===1){ok(d.newer>d.v&&d.v>d.old,'tombstone strictly newest');eq(val(p,'read'),'2','tombstone masks every older value');}
   if(m===2){let remaining=d.rows,pages=0;while(remaining>0){pages++;remaining-=d.perPage;}eq(val(p,'reads'),pages+d.height-1-d.cached,'page scan with first leaf counted once');}
  }
  if(f.id==='delivery-cursor'){
   if(m===0)eq(nums(p,'ids'),Array.from({length:d.last-d.cursor},(_,i)=>d.cursor+i+1),'strict cursor replay');
   if(m===1)eq(val(p,'gap'),d.start-d.oldCursor-1,'retention gap excludes completed and available boundaries');
   if(m===2)eq(val(p,'stale')+d.elapsed,d.ttl,'DNS expiry absolute time');
  }
  if(f.id==='batch-deadline'){
   if(m===0){const end=(d.n-1)*d.interval+d.fixed+d.n*d.per,latencies=Array.from({length:d.n},(_,i)=>end-i*d.interval);eq(val(p,'first'),latencies[0],'arrival timeline first item');eq(val(p,'average'),sum(latencies)/d.n,'enumerated arrival mean');}
   if(m===1){const feasible=[];for(let n=1;n<100;n++)if((n-1)*d.interval+d.fixed+d.per*n<=d.deadline)feasible.push(n);eq(val(p,'max'),Math.max(...feasible),'enumerate feasible batch sizes');}
   if(m===2){eq(val(p,'raw'),d.size/d.bandwidth,'raw path');eq(val(p,'compressed'),d.cpu+d.size*d.ratio/d.bandwidth,'serial compression path');}
  }
  if(f.id==='ownership-fence'){
   let highest=d.initialFence,last=0;const accepted=[];d.writes.forEach(([token,value],i)=>{if(token>=highest){accepted.push(i+1);last=value;highest=token;}});eq(nums(p,'accepted'),accepted,'fence event replay');eq(val(p,'value'),last,'last accepted effect');
  }
  if(f.id==='admission-fairness'){
   if(m===0){let tokens=d.capacity,t=0;const accepted=[];d.events.forEach((e,i)=>{while(t<e.t){tokens=Math.min(d.capacity,tokens+d.rate);t++;}if(tokens>=e.cost){tokens-=e.cost;accepted.push(i+1);}});eq(nums(p,'admitted'),accepted,'integer-second token bucket simulation');eq(val(p,'remaining'),tokens,'token accounting');}
   if(m===1){ok(val(p,'a')+val(p,'b')<=d.capacity,'tenant allocations fit capacity');eq(val(p,'b'),Math.min(d.b,d.reserve),'reserved demand protected');eq(val(p,'a'),Math.min(d.a,d.capacity-val(p,'b')),'remaining allocation');}
   if(m===2){const n=val(p,'admit');ok((d.active+n)*d.per<=d.memory,'admitted inflight memory fits');ok(n===d.arrivals||(d.active+n+1)*d.per>d.memory,'admission maximal');eq(val(p,'reject'),d.arrivals-n,'all arrivals accounted');}
  }
  if(f.id==='tail-fanout'){
   if(m<2){let success=m===1?1-d.shared:1;for(let i=0;i<d.n;i++)success*=1-(m===1?d.conditional:d.fail);ok(Math.abs(val(p,'success')-success)<1e-12,'product conditioned on shared cause');}
   else{const t=val(p,'finish');ok(d.times.filter(x=>x<t).length<d.k&&d.times.filter(x=>x<=t).length>=d.k,'kth completion event');}
  }
  if(f.id==='revocation-bound'){
   const expiry=d.ttl-d.elapsed,cdntime=m===1?expiry:Math.min(expiry,d.push);eq(val(p,'bound'),m===2?Math.max(cdntime,d.browser):cdntime,'independent old-value paths expire');
  }
  if(f.id==='point-in-time'){
   const eligible=d.rows.filter(x=>x.event<=d.cutoff&&x.available<=d.prediction);eq(list(p,'eligible'),eligible.map(x=>x.id).sort(),'both event and availability gates');const maximum=eligible.reduce((a,b)=>b.event>a.event||b.event===a.event&&b.id>a.id?b:a);eq(val(p,'value'),maximum.value,'latest visible event');
  }
  if(f.id==='training-budget'){
   if(m===0){eq(val(p,'state')*d.gpus,d.params*d.bytes,'state partitions reconstruct full model');ok(Math.abs(val(p,'total')*1024**3-val(p,'state')-d.activation)<0.001,'memory unit conversion');}
   if(m===1){let sequences=0;for(let rep=0;rep<d.replicas;rep++)for(let acc=0;acc<d.accum;acc++)sequences+=d.micro;eq(val(p,'batch'),sequences,'enumerate independent microbatches');eq(val(p,'tokens'),sequences*d.tokens,'token count');}
   if(m===2){const chunk=d.bytes/d.gpus;let traffic=0;for(let phase=0;phase<2;phase++)for(let step=0;step<d.gpus-1;step++)traffic+=chunk;eq(val(p,'traffic'),traffic,'ring chunk sends');eq(val(p,'seconds'),traffic/d.bandwidth,'communication lower-bound model');}
  }
  if(f.id==='retrieval-acl'){
   const actual=list(p,'docs'),all=d.docs.filter(x=>x.tenant===d.tenant&&!x.deleted&&(m===0||x.current===x.indexed));ok(actual.length<=d.k,'retrieval respects context count');for(const id of actual)ok(all.some(x=>x.id===id),'each context item passes current access rules');eq(actual,[...all].sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id)).slice(0,d.k).map(x=>x.id),'ranking after eligibility filtering');
  }
  if(f.id==='agent-recovery'){
   if(m===0)eq(val(p,'effects'),d.amount,'same atomic operation key preserves single effect');
   if(m===1)eq(val(p,'effects'),0,'approval wait has no tool effect');
   if(m===2){const n=val(p,'calls');ok(d.spent+n*d.cost<=d.budget&&d.spent+(n+1)*d.cost>d.budget,'hard budget maximal calls');eq(val(p,'remaining'),d.budget-d.spent-n*d.cost,'budget remainder');}
  }
  if(f.id==='retrieval-funnel'){
   const captured=d.relevant.filter(x=>d.candidates.includes(x));eq(val(p,'recall'),captured.length/d.relevant.length,'recall denominator is relevant set');eq(val(p,'maxHits'),Math.min(d.k,captured.length),'reranker upper bound');eq(list(p,'missing'),d.relevant.filter(x=>!d.candidates.includes(x)),'candidate generation missing set');
  }
  if(f.id==='capacity-plan'){
   const options=[];for(let id=0;id<d.configs.length;id++){const c=d.configs[id];if(c.quality<d.quality||c.latency>d.deadline)continue;for(let n=1;n<40;n++)if((n-d.failed)*c.rate>=d.load){options.push({id,n,cost:n*c.cost});break;}}options.sort((a,b)=>a.cost-b.cost||a.id-b.id);eq(val(p,'config'),String(options[0].id),'exhaustive feasible deployment cost');eq(val(p,'replicas'),options[0].n,'minimum replica count includes failed nodes');eq(val(p,'cost'),options[0].cost,'complete deployed cost');
  }
 }
 let s=api.startSession(api.initial(course),{scope:'level:advanced',minutes:15},1700000000000);ok(s.session.tasks.every(t=>api.families[course].find(f=>f.id===t.family).level==='advanced'),'level-scoped practice');
 const before=s.session.tasks[0],p=api.generate(course,before.family,before.seed);s=api.record(s,p,answers(p),false,1700000000000).state;
 const copy=api.normalize(s,course);eq(copy.attempts[0].answers,s.attempts[0].answers,'constructed answer persistence');eq(copy.settings.scope,'level:advanced','scope survives normalization');
 const stats=api.summary(s);eq(stats.coverage.totalChapters,course==='dsa'?25:24,'coverage metadata');eq(Object.values(stats.byGroup).reduce((n,x)=>n+x.total,0),stats.total,'group coverage accounts for every family');
}
console.log(`PASS chapter coverage: ${checks} checks; 49 chapter families, independent case oracles, constructive answer semantics, scoped scheduling and progress compatibility.`);
