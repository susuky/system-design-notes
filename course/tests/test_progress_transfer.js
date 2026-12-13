'use strict';
const assert=require('node:assert/strict');
const core=require('../source/training-core.js'), transfer=require('../source/progress-transfer.js');
const questions=[{id:'q1',chapter:'chapter-01',lesson:'c01-a',skill:'Binary search',type:'number',answer:3},{id:'q2',chapter:'chapter-02',lesson:'c02-a',skill:'Bounds',type:'number',answer:4}];
let count=0;const test=(name,run)=>{run();console.log('PASS '+name);count++;};
const make=()=>core.initial('dsa');
const answer=(s,q,n,time)=>core.record(s,q,{valid:true,correct:n===q.answer,answer:n,assisted:false},time);
test('merge keeps independent answers and is idempotent',()=>{
 const a=answer(make(),questions[0],3,100),b=answer(make(),questions[1],4,200),m=transfer.training(a,b,core,questions);
 assert.equal(Object.keys(m.cards).length,2);assert.equal(m.history.length,2);
 assert.deepEqual(transfer.training(m,b,core,questions),m);
});
test('a later error takes precedence over older mastery',()=>{
 let a=answer(make(),questions[0],3,100),b=answer(a,questions[0],9,200);
 const m=transfer.training(a,b,core,questions);assert.equal(m.cards.q1.stage,0);assert.equal(m.cards.q1.lastScore,0);assert.equal(m.cards.q1.due,600200);
});
test('two notes survive repeated merge including long drafts',()=>{
 let a=make(),b=make();a.notes['c01-a']='local '.repeat(1500);b.notes['c01-a']='remote '.repeat(1500);
 const m=transfer.training(a,b,core,questions);assert(m.notes['c01-a'].includes(b.notes['c01-a']));
 assert.equal(transfer.training(m,b,core,questions).notes['c01-a'],m.notes['c01-a']);
});
test('unfinished sessions from both devices are resumable',()=>{
 let a=make(),b=make();
 a.session={ids:['q1'],cursor:0,mode:'daily',started:1,answers:{},draft:{response:'2',confidence:'sure',hint:false}};
 b.session={ids:['q2'],cursor:0,mode:'chapter',started:2,answers:{},draft:{response:'9',confidence:'unsure',hint:true}};
 let m=transfer.training(a,b,core,questions);assert.equal(m.session.draft.response,'2');assert.equal(m.pausedSessions[0].draft.response,'9');
 m=transfer.training(m,b,core,questions);assert.equal(m.pausedSessions.length,1);
});
test('conflicting drafts of the same unfinished session are both kept once',()=>{
 let a=make(),b=make();a.session={ids:['q1'],cursor:0,mode:'daily',started:1,answers:{},draft:{response:'2',confidence:'sure',hint:false}};
 b.session=JSON.parse(JSON.stringify(a.session));b.session.draft.response='7';
 let m=transfer.training(a,b,core,questions);assert.equal(m.pausedSessions.length,1);m=transfer.training(m,b,core,questions);assert.equal(m.pausedSessions.length,1);
});
test('reading and bookmark removals use the latest edit',()=>{
 const a={bookmarks:['chapter-01'],unitRead:{'c01-a':{done:true,when:10}},bookmarkEdits:{'chapter-01':{saved:true,when:10}}};
 const b={bookmarks:['chapter-02'],unitRead:{'c01-a':{done:false,when:20},'c02-a':{done:true,when:30}},bookmarkEdits:{'chapter-01':{saved:false,when:20}}};
 const m=transfer.reader(a,b);assert.equal(m.unitRead['c01-a'].done,false);assert.equal(m.unitRead['c02-a'].done,true);assert.deepEqual(m.bookmarks,['chapter-02']);
});
test('JS and Python draft updates merge independently',()=>{
 const a={drafts:{a:'js1'},draftUpdatedAt:{a:20},pythonDrafts:{a:'py1'},pythonDraftUpdatedAt:{a:10}};
 const b={drafts:{a:'js2',b:'jsB'},draftUpdatedAt:{a:10,b:30},pythonDrafts:{a:'py2'},pythonDraftUpdatedAt:{a:20}};
 const m=transfer.workshop(a,b);assert.equal(m.drafts.a,'js1');assert.equal(m.drafts.b,'jsB');assert.equal(m.pythonDrafts.a,'py2');
});
test('architecture drafts follow the latest project edit',()=>{
 const a={drafts:{url:{updatedAt:10,architecture:{nodes:['old']}}}},b={drafts:{url:{updatedAt:20,architecture:{nodes:['new']}}}};
 assert.deepEqual(transfer.workshop(a,b).drafts.url.architecture.nodes,['new']);
});
test('lesson selection only returns that lesson even in an AI track',()=>{
 const s=make();assert.deepEqual(core.select(questions,s,{mode:'lesson',lesson:'c02-a',chapter:'chapter-02',track:'all'},0),['q2']);
});
test('cross-device merge keeps both language passes and the latest assistance date',()=>{
 const a={passed:{a:true},languagePassed:{js:{a:true},py:{}},assisted:{a:'2026-12-01'},evaluationVersion:2};
 const b={passed:{b:true},languagePassed:{js:{b:true},py:{c:true}},assisted:{a:'2026-12-02'},evaluationVersion:2};
 const m=transfer.workshop(a,b);assert.deepEqual(m.passed,{a:true,b:true});assert(m.languagePassed.js.a&&m.languagePassed.js.b&&m.languagePassed.py.c);assert.equal(m.assisted.a,'2026-12-02');
});
test('older correctness-only credit does not become a new complexity pass',()=>{
 const a={passed:{a:true},evaluationVersion:2},b={passed:{b:true},evaluationVersion:1};
 const m=transfer.workshop(a,b);assert.equal(m.evaluationVersion,2);assert.deepEqual(m.passed,{a:true});
});
test('merging different design reasoning invalidates only changed reviews',()=>{
 const a={drafts:{url:{updatedAt:10,reasoning:{decisions:'use queue',tradeoffs:'pay for memory'},reasoningReviews:{decisions:{level:3,evidence:'queue tested'},tradeoffs:{level:2,evidence:'cost measured'}},notes:'use queue'}}};
 const b={drafts:{url:{updatedAt:20,reasoning:{decisions:'use synchronous calls',tradeoffs:'pay for memory'},reasoningReviews:{decisions:{level:3,evidence:'latency tested'},tradeoffs:{level:2,evidence:'cost measured'}},notes:'use synchronous calls'}}};
 const m=transfer.workshop(a,b).drafts.url;
 assert(m.reasoning.decisions.includes('use queue')&&m.reasoning.decisions.includes('use synchronous calls'));
 assert.equal(m.reasoningReviews.decisions,undefined);assert.equal(m.reasoningReviews.tradeoffs.level,2);
});
test('legacy notes changing reviewed decisions require another review',()=>{
 const common={updatedAt:10,reasoning:{decisions:'keep one writer'},reasoningReviews:{decisions:{level:3,evidence:'epoch test'}}};
 const a={drafts:{url:{...common,notes:'add a second writer'}}},b={drafts:{url:{...common,notes:'keep one writer'}}};
 const m=transfer.workshop(a,b).drafts.url;
 assert(m.reasoning.decisions.includes('add a second writer'));assert.equal(m.reasoningReviews.decisions,undefined);
});
console.log(count+' progress-transfer checks passed');
