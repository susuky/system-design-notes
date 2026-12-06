'use strict';
const assert=require('node:assert/strict');
const E=require('../source/engineering-path.js');
const definition={id:'race',title:'Counter',criteria:['reproduce','repair']};
const modules=[{id:'runtime',title:'Runtime',checkpoints:[definition],exercises:[]}];
const course='dsa',now=1700000000000;
const proof={procedure:'python test_counter.py --workers 2 --seed 17',observation:'Before 1, after 2; 100 deterministic interleavings passed.',decision:'Lock the critical section; compare sharding if contention exceeds 10 ms.'};
const draft=()=>({...E.checkpoint({},definition),artifact:'counter.py: increment is protected by a lock',checks:[true,true],evidence:{...proof}});
let groups=0;function test(name,fn){fn();groups++;console.log('PASS '+name);}
test('placeholder artifacts and absent evidence never complete a new submission',()=>{
  for(const artifact of ['','x','xxx','TODO','待補'])assert.throws(()=>E.complete({...draft(),artifact},now));
  for(const key of Object.keys(proof))for(const value of ['', 'x'])assert.throws(()=>E.complete({...draft(),evidence:{...proof,[key]:value}},now));
  assert.throws(()=>E.complete({...draft(),evidence:undefined},now));
});
test('complete evidence is explicitly self reported and does not create a peer verdict',()=>{
  const row=E.complete(draft(),now);assert.equal(row.completedAt,now);assert.equal(E.evidenceStatus(row).kind,'self-reported');assert.equal(E.evidenceStatus(row).complete,true);assert.deepEqual(E.matchingFeedback(row),[]);
  assert.equal(E.complete(row,now+1).completedAt,now);
});
test('changing reproducibility evidence invalidates this version and retains prior review',()=>{
  const row=E.complete(draft(),now);row.feedback=[{reviewer:'Peer',comment:'Reproduced',verdict:'ready',artifact:row.artifact,submittedAt:now,at:now+1}];
  const changed=E.updateCheckpoint(row,{evidence:{...proof,procedure:'python test_counter.py --workers 4 --seed 18'}},now+2);
  assert.equal(changed.completedAt,0);assert.equal(changed.artifactAt,now+2);assert.equal(E.matchingFeedback(changed).length,0);assert.equal(changed.feedback.length,1);
  const done=E.complete(changed,now+3);assert.equal(E.matchingFeedback(done).length,0);
});
test('evidence survives restoring and merging the same artifact from another device',()=>{
  const a=E.initial(course,modules);a.projects.runtime={checkpoints:{race:E.complete(draft(),now)},exercises:{}};
  const b=JSON.parse(JSON.stringify(a));b.projects.runtime.checkpoints.race=E.updateCheckpoint(b.projects.runtime.checkpoints.race,{evidence:{...proof,observation:'Failure found with four workers; investigate the barrier.'}},now+5);
  const result=E.merge(a,b,course,modules);assert.deepEqual(result.projects.runtime.checkpoints.race.evidence,b.projects.runtime.checkpoints.race.evidence);assert.equal(result.projects.runtime.checkpoints.race.completedAt,0);assert(result.projects.runtime.checkpoints.race.alternatives.some(x=>x.artifact===draft().artifact&&x.evidence.observation===proof.observation));assert.deepEqual(E.merge(b,a,course,modules),result);assert.deepEqual(E.restore(result,course,modules),result);
});
test('legacy self checks retain their original provenance and new evidence edits require review',()=>{
  const legacy={artifact:'Old complete report',checks:[true,true],completedAt:now};
  const restored=E.checkpoint(legacy,definition);assert.equal(restored.completedAt,now);assert.equal(E.evidenceStatus(restored).complete,false);
  const edited=E.updateCheckpoint(restored,{evidence:proof},now+1);assert.equal(edited.completedAt,0);
});
test('review packets and portfolio include escaped reproducibility evidence',()=>{
  const row=E.complete(draft(),now);row.evidence.observation='<script>throw new Error("injected")</script>';
  const html=E.reviewPage(course,modules[0],definition,row);assert(html.includes(proof.procedure));assert(html.includes('&lt;script&gt;throw'));assert.equal((html.match(/<script>/g)||[]).length,1);
  const markdown=E.evidenceMarkdown(row).join('\n');assert(markdown.includes(proof.procedure));assert(markdown.includes(proof.decision));
});
try{const P=require('../source/principal-lab.js');test('Principal reasoning rejects placeholders and circular evidence without semantic scores',()=>{
  const fields=[{id:'reason',label:'Decision'}];for(const value of ['x','TODO','待補'])assert.equal(P.assessWriting(fields,{reason:value},{reason:{level:3,evidence:value}}).ready,false);
  const same='Use a rollout with a halt threshold';assert.equal(P.assessWriting(fields,{reason:same},{reason:{level:3,evidence:same}}).ready,false);
  const result=P.assessWriting(fields,{reason:same},{reason:{level:2,evidence:'Replay logs: 0 duplicate writes at 100 concurrent attempts.'}});assert.equal(result.ready,true);assert.equal(result.kind,'self-review');assert.equal('score'in result,false);
});}catch(error){if(error.code!=='MODULE_NOT_FOUND')throw error;}
console.log(JSON.stringify({suite:'submission-evidence',groups}));
