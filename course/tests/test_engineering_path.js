'use strict';
const assert=require('node:assert/strict');
const E=require('../source/engineering-path.js');
const proof={procedure:'python tests/test_runtime.py --seed 17',observation:'兩個執行緒各增量一次，觀察值由 1 修正為 2。',decision:'以鎖保護臨界區；若吞吐不足改比較分片計數。'};
const modules=[{id:'runtime',checkpoints:[{id:'race',criteria:['race reproduced','fixed under contention']}],exercises:[{id:'lock'}]}];
const course='dsa',now=1700000000000;let groups=0;
function test(name,run){run();groups++;console.log('PASS '+name);}
test('self-check requires actual artifact and every criterion',()=>{const row=E.checkpoint({},modules[0].checkpoints[0]);assert.throws(()=>E.complete(row,now));assert.throws(()=>E.complete({...row,artifact:'result'},now));const done=E.complete({...row,artifact:'race=1; locked=2',evidence:proof,checks:[true,true]},now);assert.equal(done.completedAt,now);assert.equal(done.dueAt,now+7*E.DAY);assert.equal(E.complete(done,now+1).completedAt,now);});
test('editing a completed artifact invalidates its old completion and current review',()=>{const row={...E.checkpoint({},modules[0].checkpoints[0]),artifact:'v1',checks:[true,true],completedAt:now,feedback:[{artifact:'v1',submittedAt:now}]};assert.equal(E.matchingFeedback(row).length,1);const changed=E.updateCheckpoint(row,{artifact:'v2'},now+1);assert.equal(changed.completedAt,0);assert.equal(E.matchingFeedback(changed).length,0);});
test('restore retains drafts and due dates and removes an impossible completion',()=>{const state=E.initial(course,modules);state.projects.runtime={checkpoints:{race:{artifact:'result',checks:[true,false],completedAt:now}},exercises:{lock:{answer:'mutex',runningSince:now}}};const restored=E.restore(state,course,modules);assert.equal(restored.projects.runtime.checkpoints.race.artifact,'result');assert.equal(restored.projects.runtime.checkpoints.race.completedAt,0);assert.equal(restored.projects.runtime.exercises.lock.runningSince,now);});
test('merging from an empty device preserves work and different-device edits remain recoverable',()=>{const state=E.initial(course,modules);state.projects.runtime={checkpoints:{race:{artifact:'device A',checks:[true,true],completedAt:now,updatedAt:now}},exercises:{}};const first=E.merge(null,state,course,modules);assert.equal(first.projects.runtime.checkpoints.race.artifact,'device A');const other=JSON.parse(JSON.stringify(first));other.projects.runtime.checkpoints.race.artifact='device B';other.projects.runtime.checkpoints.race.updatedAt=now+1;const combined=E.merge(first,other,course,modules);assert.equal(combined.projects.runtime.checkpoints.race.artifact,'device B');assert.equal(combined.projects.runtime.checkpoints.race.alternatives[0].artifact,'device A');assert.deepEqual(E.merge(combined,other,course,modules),combined);});
test('review import validates course and project, keeps old-version feedback without promoting it',()=>{const state=E.restore(null,course,modules);state.projects.runtime={checkpoints:{race:{...E.checkpoint({},modules[0].checkpoints[0]),artifact:'current',checks:[true,true],completedAt:now}},exercises:{}};const packet={format:'engineering-feedback',version:1,course,project:'runtime',checkpoint:'race',reviewer:'Peer',comment:'Show the barrier schedule.',verdict:'revise',artifact:'previous',submittedAt:now-1};assert.equal(E.receiveFeedback(state,packet,course,modules,now+1).current,false);assert.equal(E.matchingFeedback(state.projects.runtime.checkpoints.race).length,0);assert.throws(()=>E.receiveFeedback(state,{...packet,course:'sd'},course,modules,now));const current={...packet,artifact:'current',submittedAt:now};assert.equal(E.receiveFeedback(state,current,course,modules,now+2).current,true);E.receiveFeedback(state,current,course,modules,now+2);assert.equal(state.projects.runtime.checkpoints.race.feedback.length,2);});
test('next task prioritizes due work and interview timer survives reload by wall time',()=>{const state=E.restore(null,course,modules);assert.equal(E.nextAction(state,modules,now).kind,'build');state.projects.runtime={checkpoints:{race:{completedAt:now-8*E.DAY,dueAt:now-1}},exercises:{}};assert.equal(E.nextAction(state,modules,now).kind,'review');assert.equal(E.timerSeconds({elapsed:30000,runningSince:now},now+45000),75);assert.equal(E.timerSeconds({elapsed:30000,runningSince:0},now+45000),30);});

function fresh(){const s=E.initial(course,modules);s.projects.runtime={checkpoints:{},exercises:{}};return s;}
function doneCheckpoint(){return E.complete({...E.checkpoint({},modules[0].checkpoints[0]),artifact:'v1',evidence:proof,checks:[true,true]},now);}
function packet(overrides={}){return {format:'engineering-feedback',version:1,course,project:'runtime',checkpoint:'race',reviewer:'Peer',comment:'Inspect the schedule.',verdict:'ready',artifact:'v1',submittedAt:now,at:now+2000,...overrides};}
test('late feedback on an old device never replaces a newer artifact',()=>{
  const local=fresh(),remote=fresh();local.projects.runtime.checkpoints.race=E.updateCheckpoint(doneCheckpoint(),{artifact:'v2 new work'},now+1000);
  remote.projects.runtime.checkpoints.race=doneCheckpoint();E.receiveFeedback(remote,packet(),course,modules,now+2000);
  const merged=E.merge(local,remote,course,modules),r=merged.projects.runtime.checkpoints.race;
  assert.equal(r.artifact,'v2 new work');assert.equal(r.completedAt,0);assert.equal(r.feedback.length,1);assert.equal(E.matchingFeedback(r).length,0);
  assert.deepEqual(E.merge(remote,local,course,modules),merged);
});
test('same-version reflection and review schedule survive unrelated newer feedback',()=>{
  const local=fresh(),remote=fresh(),reviewTime=now+8*E.DAY;
  local.projects.runtime.checkpoints.race={...doneCheckpoint(),reflection:'a new restriction',reflectionAt:reviewTime,
    revisits:[{at:reviewTime,text:'retested with capacity one'}],dueAt:reviewTime+14*E.DAY,scheduleAt:reviewTime,updatedAt:reviewTime};
  remote.projects.runtime.checkpoints.race=doneCheckpoint();E.receiveFeedback(remote,packet({at:reviewTime+1}),course,modules,reviewTime+1);
  const r=E.merge(local,remote,course,modules).projects.runtime.checkpoints.race;
  assert.equal(r.reflection,'a new restriction');assert.equal(r.dueAt,reviewTime+14*E.DAY);assert.equal(r.revisits.length,1);
});
test('feedback received without a local draft cannot promote an empty artifact on restore',()=>{
  const local=fresh(),remote=fresh();local.projects.runtime.checkpoints.race=E.updateCheckpoint(E.checkpoint({},modules[0].checkpoints[0]),{artifact:'new work'},now+1000);
  E.receiveFeedback(remote,packet(),course,modules,now+2000);
  assert.equal(E.merge(local,remote,course,modules).projects.runtime.checkpoints.race.artifact,'new work');
});
test('same-round assistance is monotone without promoting a stale answer',()=>{
  const a=fresh(),b=fresh();a.projects.runtime.exercises.lock=E.updateExercise(E.exercise(),{answer:'old draft'},now+10);
  b.projects.runtime.exercises.lock=E.updateExercise(E.exercise(),{answer:'new draft'},now+20);
  a.projects.runtime.exercises.lock=E.updateExercise(a.projects.runtime.exercises.lock,{hinted:true,revealed:true},now+30);
  const r=E.merge(a,b,course,modules).projects.runtime.exercises.lock;
  assert.equal(r.answer,'new draft');assert.equal(r.hinted,true);assert.equal(r.revealed,true);assert.equal(r.alternatives[0].answer,'old draft');
});
test('new rounds clear every cue and timer while retaining completed history',()=>{
  let r=E.exercise({answer:'mutex',reflection:'lock the entire operation',hinted:true,revealed:true,followups:2,elapsed:10000,runningSince:now,updatedAt:now});
  r=E.finishRound(r,now+20000);const next=E.startRound(r,now+8*E.DAY);
  assert.equal(next.answer,'');assert.equal(next.reflection,'');assert.equal(next.hinted,false);assert.equal(next.revealed,false);
  assert.equal(next.followups,0);assert.equal(next.elapsed,0);assert.equal(next.runningSince,0);assert.equal(next.reviewedAt,0);
  assert.equal(next.history.length,1);assert.equal(next.history[0].answer,'mutex');assert.equal(next.history[0].hinted,true);
  assert.equal(next.history[0].elapsed,30000);assert.equal(next.history[0].reviewedAt,now+20000);
});
test('normal reload keeps the active round and its hidden answer state',()=>{
  const s=fresh();s.projects.runtime.exercises.lock=E.startRound(E.exercise({answer:'old',revealed:true,updatedAt:now}),now+1);
  s.projects.runtime.exercises.lock=E.updateExercise(s.projects.runtime.exercises.lock,{answer:'fresh recall'},now+2);
  const r=E.restore(JSON.parse(JSON.stringify(s)),course,modules).projects.runtime.exercises.lock;
  assert.deepEqual(r,s.projects.runtime.exercises.lock);assert.equal(r.revealed,false);assert.equal(r.history[0].revealed,true);
});
test('late writes to an earlier round stay in history instead of replacing current practice',()=>{
  const a=fresh(),b=fresh(),old=E.updateExercise(E.exercise(),{answer:'first draft',reflection:'first reasoning'},now);
  a.projects.runtime.exercises.lock=E.updateExercise(E.startRound(old,now+10),{answer:'second round'},now+11);
  b.projects.runtime.exercises.lock=E.finishRound(E.updateExercise(old,{hinted:true},now+20),now+21);
  const merged=E.merge(a,b,course,modules),r=merged.projects.runtime.exercises.lock;
  assert.equal(r.answer,'second round');assert.equal(r.hinted,false);assert.equal(r.history.length,1);
  assert.equal(r.history[0].hinted,true);assert.equal(r.history[0].reviewedAt,now+21);
  assert.deepEqual(E.merge(merged,b,course,modules),merged);assert.deepEqual(E.merge(b,a,course,modules),merged);
});
test('weekly completions preserve both activity dates and cannot repeat the same round',()=>{
  let r=E.finishRound(E.exercise({answer:'first',reflection:'first lesson',updatedAt:now}),now+1);
  assert.equal(E.finishRound(r,now+8*E.DAY).reviewedAt,now+1);
  r=E.startRound(r,now+8*E.DAY);r=E.updateExercise(r,{answer:'second',reflection:'second lesson'},now+8*E.DAY+1);r=E.finishRound(r,now+8*E.DAY+2);
  const s=fresh();s.projects.runtime.exercises.lock=r;
  assert.deepEqual(E.exerciseActivities(s,modules).map(x=>x.when),[now+1,now+8*E.DAY+2]);
});
test('editing a completed answer preserves its prior completion and assistance',()=>{
  const done=E.finishRound(E.exercise({answer:'first',reflection:'reason',hinted:true,updatedAt:now}),now+1);
  const changed=E.updateExercise(done,{answer:'changed'},now+2);
  assert.equal(changed.reviewedAt,0);assert.equal(changed.history[0].reviewedAt,now+1);assert.equal(changed.history[0].hinted,true);
  assert.equal(changed.viewedHistory,true);assert.ok(changed.roundStartedAt>done.roundStartedAt);
});
test('timer events merge independently from answer edits',()=>{
  const a=fresh(),b=fresh(),base=E.updateExercise(E.exercise(),{answer:'first'},now);
  a.projects.runtime.exercises.lock=E.updateExercise(base,{answer:'better'},now+10);
  b.projects.runtime.exercises.lock=E.updateExercise(base,{runningSince:now+20},now+20);
  const r=E.merge(a,b,course,modules).projects.runtime.exercises.lock;
  assert.equal(r.answer,'better');assert.equal(r.runningSince,now+20);assert.equal(E.timerSeconds(r,now+1020),1);
});
test('exercise history roundtrips and preserves archived alternative drafts',()=>{
  let r=E.exercise({answer:'a',reflection:'r',hinted:true,updatedAt:now,alternatives:[{answer:'other device',reflection:'other reason',updatedAt:now-1}]});
  r=E.startRound(r,now+1);r=E.updateExercise(r,{answer:'b'},now+2);r=E.startRound(r,now+3);
  const state=fresh();state.projects.runtime.exercises.lock=r;const restored=E.restore(state,course,modules);
  assert.equal(restored.projects.runtime.exercises.lock.history.length,2);
  assert.equal(restored.projects.runtime.exercises.lock.history[0].alternatives[0].answer,'other device');
  assert.deepEqual(E.merge(restored,restored,course,modules),restored);
});
test('project navigation uses the shared hash router and browser history',()=>{
  const classes=new Set(),listeners={},stack=[];
  const fake={crypto:{randomUUID:()=> 'test-tab'},location:{href:'file:///course/index.html#eng-reading-runtime',hash:'#eng-reading-runtime'},
    localStorage:{getItem:()=>null,setItem:()=>{}},document:{getElementById:()=>null,body:{classList:{toggle:(name,on)=>on?classes.add(name):classes.delete(name)}}},
    HashChangeEvent:class{constructor(type,options){this.type=type;Object.assign(this,options);}},
    addEventListener:(name,fn)=>(listeners[name]||=[]).push(fn),dispatchEvent:event=>{for(const fn of listeners[event.type]||[])fn(event);},
    history:{pushState:(_,__,url)=>{stack.push(fake.location.href);fake.location.href=String(url);fake.location.hash=new URL(url).hash;}}};
  const app=E.mountApp(fake,{course,modules});let routed=0;fake.addEventListener('hashchange',()=>routed++);
  assert.equal(classes.has('engineering-reading-active'),true);app.open('runtime','practice');
  assert.equal(classes.has('engineering-reading-active'),false);assert.equal(routed,1);assert.equal(stack.length,1);
  app.open('runtime','build');assert.equal(stack.length,2);assert.equal(routed,2);
  fake.location.href=stack.pop();fake.location.hash=new URL(fake.location.href).hash;fake.dispatchEvent({type:'popstate'});
  assert.equal(routed,3);assert.equal(app.snapshot().tab,'practice');
  fake.location.href='file:///course/index.html#architecture-rag';fake.location.hash='#architecture-rag';fake.dispatchEvent({type:'popstate'});
  assert.equal(routed,3,'other routes receive only the native hashchange event');
});


test('merging durable state preserves live project and editor object identities',()=>{
  const live=fresh(),incoming=fresh();live.projects.runtime.exercises.lock=E.updateExercise(E.exercise(),{answer:'local'},now);
  const project=live.projects.runtime,row=project.exercises.lock;
  incoming.projects.runtime.checkpoints.race=E.updateCheckpoint(E.checkpoint({},modules[0].checkpoints[0]),{artifact:'remote'},now+1);
  assert.equal(E.mergeInto(live,incoming,course,modules),live);assert.equal(live.projects.runtime,project);assert.equal(live.projects.runtime.exercises.lock,row);
  row.answer='continued typing';assert.equal(live.projects.runtime.exercises.lock.answer,'continued typing');assert.equal(project.checkpoints.race.artifact,'remote');
});
test('merged review and alternative order is deterministic across tabs',()=>{
  const a=fresh(),b=fresh();a.projects.runtime.checkpoints.race=doneCheckpoint();b.projects.runtime.checkpoints.race=doneCheckpoint();
  E.receiveFeedback(a,packet({reviewer:'Zoe',comment:'Z',at:now+1}),course,modules,now+1);
  E.receiveFeedback(b,packet({reviewer:'Amy',comment:'A',at:now+2}),course,modules,now+2);
  assert.equal(JSON.stringify(E.merge(a,b,course,modules)),JSON.stringify(E.merge(b,a,course,modules)));
});
test('save merges newer durable work and storage reconciliation does not bounce navigation',()=>{
  const aState=fresh(),bState=fresh();aState.projects.runtime.checkpoints.race=E.updateCheckpoint(E.checkpoint({},modules[0].checkpoints[0]),{artifact:'A work'},now);
  bState.projects.runtime.exercises.lock=E.updateExercise(E.exercise(),{answer:'B answer'},now+1);
  let persisted=JSON.stringify(bState),writes=0;
  function windowFor(initial){
    let first=true;const listeners={};const win={crypto:{randomUUID:()=> 'test-tab-'+Math.random()},location:{href:'file:///index.html#engineering-path',hash:'#engineering-path'},
      localStorage:{getItem:()=>{if(first){first=false;return JSON.stringify(initial);}return persisted;},setItem:(_,value)=>{persisted=value;writes++;}},
      document:{getElementById:()=>null,body:{classList:{toggle:()=>{}}}},
      HashChangeEvent:class{constructor(type,options){this.type=type;Object.assign(this,options);}},
      addEventListener:(name,fn)=>(listeners[name]||=[]).push(fn),dispatchEvent:event=>{for(const fn of listeners[event.type]||[])fn(event);},
      history:{pushState:(_,__,url)=>{win.location.href=String(url);win.location.hash=new URL(url).hash;}}};return win;
  }
  const wa=windowFor(aState),wb=windowFor(bState),a=E.mountApp(wa,{course,modules}),b=E.mountApp(wb,{course,modules});
  a.open('runtime','practice');b.open('runtime','build');
  assert.equal(JSON.parse(persisted).projects.runtime.checkpoints.race.artifact,'A work');
  assert.equal(JSON.parse(persisted).projects.runtime.exercises.lock.answer,'B answer');
  wa.dispatchEvent({type:'storage',key:a.storageKey,newValue:persisted});wb.dispatchEvent({type:'storage',key:b.storageKey,newValue:persisted});
  const settled=writes;for(let i=0;i<3;i++){wa.dispatchEvent({type:'storage',key:a.storageKey,newValue:persisted});wb.dispatchEvent({type:'storage',key:b.storageKey,newValue:persisted});}
  assert.equal(writes,settled);assert.equal(a.snapshot().tab,'practice');assert.equal(b.snapshot().tab,'build');
});


test('continuing a stale focused artifact preserves the closed peer version',()=>{
  const remote=E.updateCheckpoint(E.checkpoint({},modules[0].checkpoints[0]),{artifact:'peer version'},now+1);
  const changed=E.updateCheckpoint(remote,{artifact:'my visible version plus typing'},now+2,'my visible version');
  assert.equal(changed.artifact,'my visible version plus typing');assert.equal(changed.alternatives[0].artifact,'peer version');
});
test('continuing stale reasoning or reflection retains the peer draft across restore and merge',()=>{
  const remote=E.updateExercise(E.exercise(),{answer:'peer answer',reflection:'peer reflection'},now+1);
  const changed=E.updateExercise(remote,{answer:'my answer plus typing'},now+2,{answer:'my answer'});
  assert.equal(changed.alternatives[0].answer,'peer answer');
  const notes=E.updateExercise(remote,{reflection:'my revised reflection'},now+3,{reflection:'my old reflection'});
  const a=fresh(),b=fresh();a.projects.runtime.exercises.lock=notes;b.projects.runtime.exercises.lock=remote;
  const merged=E.merge(a,b,course,modules).projects.runtime.exercises.lock;
  assert.equal(merged.reflection,'my revised reflection');assert(merged.alternatives.some(v=>v.answer==='peer answer'&&v.reflection==='peer reflection'));
});


test('live typing does not turn each character into an alternative, but backups preserve versions',()=>{
  const first=fresh(),second=fresh();first.projects.runtime.exercises.lock=E.updateExercise(E.exercise(),{answer:'hel',writer:'tab-a'},now);
  second.projects.runtime.exercises.lock=E.updateExercise(E.exercise(),{answer:'hello',writer:'tab-a'},now+1);
  const live=JSON.parse(JSON.stringify(first));E.mergeInto(live,second,course,modules);
  assert.equal(live.projects.runtime.exercises.lock.alternatives.length,0);
  assert.equal(E.merge(first,second,course,modules).projects.runtime.exercises.lock.alternatives[0].answer,'hel');
  const fork=fresh();fork.projects.runtime.exercises.lock=E.updateExercise(E.exercise(),{answer:'other tab',writer:'tab-b'},now+2);
  E.mergeInto(live,fork,course,modules);assert(live.projects.runtime.exercises.lock.alternatives.some(v=>v.answer==='hello'));
});

console.log(JSON.stringify({suite:'engineering-path',groups}));
