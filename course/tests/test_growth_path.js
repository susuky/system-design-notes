/* Behavioral regressions for the evidence and adaptive paths, without browser state. */
'use strict';
const peerEvidence={version:2,reviewer:'Peer',comment:'Observed the complete submitted artifact.',evaluation:[{criterion:'Reproduce and explain the outcome',level:2,evidence:'The reviewer ran the command and compared outputs.'}],defense:{prompt:'Double the concurrency.',response:'Replay the schedules and measure contention.',observation:'The learner explained the invariant and revised the plan.'}};
const assert=require('node:assert/strict');
const core=require('../source/growth-path.js'),data=require('../source/growth-data.js');
let passed=0;const test=(name,fn)=>{fn();passed++;console.log('PASS '+name);};
const now=20*core.DAY;
test('every local role action resolves to a real project and checkpoint',()=>{const fs=require('node:fs'),path=require('node:path'),course=require('../source/practice-data.js').course,modules=new Map();for(const folder of ['engineering','capstones']){const dir=path.join(__dirname,'..','practice',folder);for(const name of fs.readdirSync(dir)){const file=path.join(dir,name,'metadata.json');if(fs.existsSync(file)){const m=JSON.parse(fs.readFileSync(file,'utf8'));modules.set(m.id,m);}}}for(const r of data.roles)for(const s of data.stages(r.id))for(const t of s.tasks.filter(t=>t.course===course)){assert(modules.has(t.project),t.project);if(t.step)assert(modules.get(t.project).checkpoints.some(c=>c.id===t.step),t.step);}});
test('role goals have five distinct stages and real engineering actions',()=>{for(const r of data.roles){const stages=data.stages(r.id);assert.equal(stages.length,5);for(const s of stages){assert(s.tasks.length>=2);assert(s.criteria.length>=3);assert(s.read.dsa.length&&s.read.sd.length);}assert.notEqual(stages[0].title,stages[4].title);}});
const questions=[{id:'base',skill:'邊界',explanation:'右界不包含',type:'number'},{id:'variant',skill:'邊界'},{id:'later',skill:'邊界'},{id:'unrelated',skill:'網路'}];
const failure={id:'base',when:now-100,correct:false,assisted:false,confidence:'sure'};
test('a real error leads to a different unseen question with matching explanation',()=>{const p=core.followup({history:[failure]},questions,{base:['variant']},now);assert.equal(p.question.id,'variant');assert.equal(p.feedback,'右界不包含');assert.equal(p.delayed,false);});
test('hints remain assistance and do not clear repair',()=>{const p=core.followup({history:[failure,{id:'variant',when:now-50,correct:true,assisted:true}]},questions,{base:['variant','later']},now);assert.equal(p.question.id,'later');});
test('independent followup stops immediate repeated repair',()=>{assert.equal(core.followup({history:[failure,{id:'variant',when:now-50,correct:true,assisted:false}]},questions,{base:['variant','later']},now),null);});
test('a delayed followup uses a new condition after a week',()=>{const p=core.followup({history:[failure,{id:'variant',when:now-50,correct:true,assisted:false}]},questions,{base:['variant','later']},now+8*core.DAY);assert.equal(p.question.id,'later');assert.equal(p.delayed,true);});
test('unrelated errors do not invent an exercise',()=>assert.equal(core.followup({history:[failure]},[questions[0],questions[3]],{},now),null));
test('reading and self-checking do not award a reviewer result',()=>{assert.equal(core.checkpointStatus({checks:[true,true],completedAt:now}).kind,'new');assert.equal(core.checkpointStatus({artifact:'implementation',completedAt:now}).kind,'submitted');});
test('review stays attached to the actual submitted artifact',()=>{const row={artifact:'v1',completedAt:10,feedback:[{artifact:'v1',submittedAt:10,...peerEvidence,verdict:'ready',reviewer:'R',at:20}]};assert.equal(core.checkpointStatus(row).kind,'reviewed');assert.equal(core.checkpointStatus({...row,artifact:'v2'}).kind,'submitted');assert.equal(core.checkpointStatus({...row,completedAt:30}).kind,'submitted');});
test('week trends count independent success and delayed retention separately',()=>{const s=core.trends({history:[{when:now-1,correct:true,assisted:true},{when:now-2,correct:true,assisted:false},{when:now-8*core.DAY,correct:false}],cards:{x:{attempts:3,stage:3,lastScore:1},y:{attempts:1,stage:0,lastScore:0}}},now);assert.equal(s.current.attempts,2);assert.equal(s.current.independent,1);assert.equal(s.previous.attempts,1);assert.equal(s.retained,1);});
test('a passport keeps both courses and rejects mixed identities',()=>{const b=course=>({format:'course-learning-progress',version:1,course,training:{course,notes:{x:'draft'}}});const p=core.readPassport({format:'course-learning-passport',version:1,courses:{dsa:[b('dsa')],sd:[b('sd')]}});assert.equal(p.courses.sd[0].training.notes.x,'draft');assert.throws(()=>core.readPassport({...p,courses:{dsa:[b('sd')]}}));});
test('reports label reference work and validate actual check outcomes',()=>{const r={format:'course-capstone-result',version:1,course:'dsa',project:'mixed-systems',implementation:'reference',passed:true,checks:[{name:'contract',passed:true}]};assert.equal(core.parseReport(r,'dsa').implementation,'reference');assert.throws(()=>core.parseReport({...r,checks:[{name:'contract',passed:false}]},'dsa'));assert.throws(()=>core.parseReport(r,'sd'));});
test('concurrent preference and result changes both survive merge',()=>{const a={...core.initial('dsa'),goalAt:20,role:'ml'},b={...core.initial('dsa'),goalAt:10,reports:[{format:'course-capstone-result',course:'dsa',id:1}]};const merged=core.merge(a,b,'dsa');assert.equal(merged.role,'ml');assert.equal(merged.reports.length,1);assert.deepEqual(core.merge(merged,b,'dsa'),merged);});
test('advanced routes point to real local deliverables',()=>{const fs=require('node:fs'),path=require('node:path'),course=require('../source/practice-data.js').course;for(const track of data.advanced){assert(track.units.length>=6);assert.equal(new Set(track.units.map(u=>u.course+'/'+u.project+'/'+u.step)).size,track.units.length);for(const unit of track.units.filter(u=>u.course===course)){const project=JSON.parse(fs.readFileSync(path.join(__dirname,'..','practice','capstones',unit.project.replace(/^capstone-/,''),'metadata.json'),'utf8'));assert.equal(project.id,unit.project);assert(project.checkpoints.some(c=>c.id===unit.step),unit.project+'/'+unit.step);}}});
test('one reviewed work cannot fill the whole advanced progress bar',()=>{const track=data.advanced.find(t=>t.id==='principal'),first=track.units[0];const row={artifact:'RFC v1',completedAt:5,feedback:[{artifact:'RFC v1',submittedAt:5,at:8,...peerEvidence,verdict:'ready',reviewer:'Peer'}]};const progress=core.trackProgress(track,u=>u.step===first.step?row:null);assert.equal(progress.total,6);assert.equal(progress.reviewed,1);assert.equal(progress.rows.filter(r=>r.status.kind==='new').length,5);assert.equal(core.trackProgress(track,()=>({...row,artifact:'RFC v2'})).reviewed,0);});
test('advanced roles expose the intended learning routes',()=>{assert.deepEqual(data.advancedFor('swe',0),[]);assert.deepEqual(data.advancedFor('swe',4).map(t=>t.id),['leadership','principal']);assert.deepEqual(data.advancedFor('research',4).map(t=>t.id),['leadership','principal','frontier']);assert.equal(data.advanced.find(t=>t.id==='frontier').units.length,27);});
test('all new executable reports import with their test scope',()=>{for(const [course,project]of [['dsa','autograd-engine'],['sd','principal-strategy'],['sd','inference-engine'],['sd','parallel-training'],['sd','research-reproduction'],['sd','post-training']]){const r={format:'course-capstone-result',version:1,course,project,implementation:'learner',stage:'independent-cases',passed:true,checks:[{name:'real behavior',passed:true}]};assert.equal(core.parseReport(r,course).stage,'independent-cases');assert.throws(()=>core.parseReport(r,course==='dsa'?'sd':'dsa'));}});
test('daily Principal work follows the ordered curriculum and skips work awaiting review',()=>{
 const goal={role:'research',level:4},units=data.advancedFor(goal.role,goal.level).flatMap(t=>t.units);
 const submitted={artifact:'draft',completedAt:5,feedback:[]};
 const reviewed={...submitted,feedback:[{artifact:'draft',submittedAt:5,at:8,...peerEvidence,verdict:'ready',reviewer:'Peer'}]};
 const revision={...submitted,feedback:[{artifact:'draft',submittedAt:5,at:8,verdict:'revise',reviewer:'Peer'}]};
 assert.equal(core.principalNext(goal,data,()=>null),units[0]);
 assert.equal(core.principalNext(goal,data,u=>u===units[0]?reviewed:u===units[1]?submitted:u===units[2]?revision:null),units[2]);
 assert.equal(core.principalNext(goal,data,()=>reviewed),null);
 assert.equal(core.principalNext({...goal,level:0},data,()=>null),null);
});

test('portable project inventories include every required local checkpoint',()=>{
 const fs=require('node:fs'),path=require('node:path'),course=require('../source/practice-data.js').course;
 for(const folder of ['engineering','capstones'])for(const name of fs.readdirSync(path.join(__dirname,'..','practice',folder))){
  const file=path.join(__dirname,'..','practice',folder,name,'metadata.json');if(!fs.existsSync(file))continue;
  const m=JSON.parse(fs.readFileSync(file,'utf8'));
  assert.deepEqual(data.projectSteps[course][m.id]?.map(c=>c.id),m.checkpoints.map(c=>c.id),m.id);
 }
});
test('one reviewed checkpoint never completes a multi-checkpoint project',()=>{
 const row={artifact:'RFC',completedAt:10,feedback:[{artifact:'RFC',submittedAt:10,...peerEvidence,verdict:'ready',at:11}]};
 const p=core.projectStatus({first:row},['first','second','third']);
 assert.equal(p.reviewed,1);assert.equal(p.total,3);assert.notEqual(p.kind,'reviewed');assert.match(p.label,/1 \/ 3/);
 assert.equal(core.projectStatus({first:row,second:row,third:row},['first','second','third']).kind,'reviewed');
});
test('each selected role and level expands into real ordered checkpoint actions',()=>{
 for(const role of data.roles)for(let level=0;level<5;level++){
  const units=core.goalUnits({role:role.id,level},data);
  assert(units.length>0);assert(units.every(u=>u.step));assert.equal(new Set(units.map(u=>u.course+'/'+u.project+'/'+u.step)).size,units.length);
  if(level===4){assert.equal(units[0].project,'capstone-principal-leadership');assert.equal(units[0].step,'listen');}
 }
});
test('Principal technical actions follow the selected role between leadership practice',()=>{
 const swe=core.goalUnits({role:'swe',level:4},data),research=core.goalUnits({role:'research',level:4},data),ml=core.goalUnits({role:'ml',level:4},data);
 assert.equal(swe[1].project,'capstone-principal-strategy');assert.equal(swe[1].step,'strategy');
 assert.equal(research[1].project,'capstone-research-reproduction');assert.equal(research[1].step,'research-review');
 assert.equal(ml[1].step,'investment');assert.equal(research[2].step,'alignment');
});
test('review feedback, due work and a real draft outrank untouched curriculum',()=>{
 const goal={role:'swe',level:1},units=core.goalUnits(goal,data),rows=new Map();
 rows.set(units[1].step,{artifact:'unfinished',updatedAt:now-10});
 rows.set(units[2].step,{artifact:'submitted',completedAt:10,dueAt:now-1});
 rows.set(units[3].step,{artifact:'change me',completedAt:10,feedback:[{artifact:'change me',submittedAt:10,verdict:'revise',at:20}]});
 const lookup=u=>rows.get(u.step);let next=core.goalNext(goal,data,lookup,now);
 assert.equal(next.kind,'revise');assert.equal(next.step,units[3].step);rows.delete(units[3].step);
 next=core.goalNext(goal,data,lookup,now);assert.equal(next.kind,'review');assert.equal(next.step,units[2].step);
 rows.set(units[2].step,{artifact:'submitted',completedAt:10,dueAt:now+core.DAY});
 next=core.goalNext(goal,data,lookup,now);assert.equal(next.kind,'draft');assert.equal(next.step,units[1].step);
 rows.delete(units[1].step);next=core.goalNext(goal,data,lookup,now);assert.equal(next.kind,'new');assert.equal(next.step,units[0].step);
});
test('submitted work is skipped until its review date, without losing the role goal',()=>{
 const goal={role:'ml',level:2},units=core.goalUnits(goal,data),submitted={artifact:'current',completedAt:now-1,dueAt:now+7*core.DAY};
 assert.equal(core.goalNext(goal,data,()=>submitted,now),null);
 assert.equal(core.goalNext(goal,data,()=>submitted,now+8*core.DAY).kind,'review');
 assert.equal(core.goalNext(goal,data,u=>u.step===units[0].step?submitted:null,now).step,units[1].step);
});
test('foreign course snapshots keep earlier checkpoints and old version feedback',()=>{
 const old={artifact:'old',completedAt:1,updatedAt:2,feedback:[{artifact:'old',submittedAt:1,at:2,...peerEvidence,verdict:'ready',comment:'old review'}]};
 const fresh={artifact:'new',completedAt:3,updatedAt:4,feedback:[]};
 const pack=p=>({storage:{'sd-engineering-path-v1':{projects:{p:{checkpoints:p}}}}});
 const snapshots=[pack({one:old,two:old}),pack({one:fresh})],before=JSON.stringify(snapshots),merged=core.courseProjects(snapshots,'sd').p.checkpoints;
 assert.equal(merged.one.artifact,'new');assert.equal(merged.one.feedback[0].artifact,'old');assert.equal(core.checkpointStatus(merged.one).kind,'submitted');
 assert.equal(merged.two.artifact,'old');assert.equal(JSON.stringify(snapshots),before);
});
test('Frontier training includes the full research-stack and post-training deliverables',()=>{
 const units=data.advanced.find(t=>t.id==='frontier').units;
 for(const project of ['capstone-research-stack','capstone-post-training']){
  assert.deepEqual(units.filter(u=>u.project===project).map(u=>u.step),data.projectSteps.sd[project].map(c=>c.id));
 }
});


test('completed post-training experiments retain a separate reject or hold release decision',()=>{
 const r={format:'course-capstone-result',version:1,course:'sd',project:'post-training',implementation:'reference',passed:true,checks:[{name:'numerical gradient',passed:true}],release_ready:false,decision:{action:'reject',reasons:['critical-failure','slice-regression:length-reversal']}};
 assert.equal(core.parseReport(r,'sd').passed,true);assert.match(core.releaseSummary(r),/停止發布/);assert.match(core.releaseSummary(r),/length-reversal/);
 assert.match(core.releaseSummary({...r,decision:{action:'hold',reasons:['cost']}}),/繼續觀察.*成本/);
 assert.throws(()=>core.parseReport({...r,release_ready:true},'sd'));
 assert.equal(core.releaseSummary({}), '');
});


test('an unfinished leadership rehearsal resumes while its formal artifact stays reviewed',()=>{
 const goal={role:'swe',level:4},formal={artifact:'reviewed formal work',completedAt:10,feedback:[{artifact:'reviewed formal work',submittedAt:10,at:20,...peerEvidence,verdict:'ready'}]};
 const rehearsal={...formal,practiceAt:30,practice:{phase:'proposal',choice:'listen-first',message:'',revision:''}},before=JSON.stringify(rehearsal);
 const next=core.goalNext(goal,data,u=>u.project==='capstone-principal-leadership'&&u.step==='listen'?rehearsal:formal,now);
 assert.equal(next.kind,'practice');assert.equal(next.step,'listen');assert.equal(core.checkpointStatus(rehearsal).kind,'reviewed');assert.equal(JSON.stringify(rehearsal),before);
 assert.equal(core.activePractice({...rehearsal,practice:{phase:'revision',choice:'',message:'A revised decision'}}),true);
 assert.equal(core.activePractice({...rehearsal,practice:{phase:'proposal',choice:'',message:''}}),false);
 assert.equal(core.activePractice({...rehearsal,practice:{phase:'done',choice:'listen-first',message:'complete'}}),false);
});


test('foreign course merge preserves newer rehearsal progress beside a newer formal review',()=>{
 const artifact='current formal artifact',formal={artifact,completedAt:90,updatedAt:500,practiceAt:100,practice:{phase:'done',message:'earlier rehearsal'},feedback:[{artifact,submittedAt:90,at:500,...peerEvidence,verdict:'ready'}]};
 const rehearsal={artifact:'older formal artifact',completedAt:50,updatedAt:300,practiceAt:300,practice:{phase:'revision',message:'new reasoning',revision:'carry this revision'},feedback:[]};
 const packet=row=>({storage:{'sd-engineering-path-v1':{projects:{'capstone-principal-leadership':{checkpoints:{listen:row}}}}}});
 for(const snapshots of [[packet(formal),packet(rehearsal)],[packet(rehearsal),packet(formal)]]){
  const before=JSON.stringify(snapshots),row=core.courseProjects(snapshots,'sd')['capstone-principal-leadership'].checkpoints.listen;
  assert.equal(row.artifact,artifact);assert.equal(core.checkpointStatus(row).kind,'reviewed');
  assert.equal(row.practiceAt,300);assert.equal(row.practice.revision,'carry this revision');assert.equal(core.activePractice(row),true);
  assert.equal(JSON.stringify(snapshots),before);
 }
});

console.log(passed+' growth-path behavioral checks passed');
