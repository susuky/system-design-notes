'use strict';
const assert=require('node:assert/strict');
const A=require('../source/professional-tracks.js');
const id='swe-queue';
const work={artifact:'repo/queue',command:'python run.py --lab cpp-ring',result:'base result',decision:'base decision',english:'base English'};
const freshA=A.updateWork(A.initial(),id,{result:'first device result'},1000,'A');
const freshB=A.updateWork(A.initial(),id,{english:'second device English'},2000,'B');
const freshMerged=A.merge(freshA,freshB);
assert.equal(freshMerged.rows[id].work.result,'first device result');
assert.equal(freshMerged.rows[id].work.english,'second device English');
assert.deepEqual(freshMerged.rows[id].conflicts,{});
const base=A.updateWork(A.initial(),id,work,1000,'base-session');
const left=A.updateWork(base,id,{result:'Device A measured bounded memory'},2000,'A');
const right=A.updateWork(base,id,{english:'Device B explained the invariant'},3000,'B');
for(const merged of [A.merge(left,right),A.merge(right,left)]){
 assert.equal(merged.rows[id].work.result,'Device A measured bounded memory');
 assert.equal(merged.rows[id].work.english,'Device B explained the invariant');
 assert.deepEqual(merged.rows[id].conflicts,{});
 assert.deepEqual(A.merge(merged,right),merged);
}
// Empty is an intentional edit, and wall-clock order does not define ancestry.
const cleared=A.updateWork(base,id,{result:''},500,'A');
assert.equal(A.merge(cleared,right).rows[id].work.result,'');
// Repeated edits in one browser must preserve a concurrent branch in another.
let a=A.updateWork(base,id,{result:'A first'},2000,'A');
a=A.updateWork(a,id,{result:'A final'},2100,'A');
const b=A.updateWork(base,id,{result:'B independent'},3000,'B');
let conflict=A.merge(a,b);
assert.equal(conflict.rows[id].work.result,'B independent');
assert.equal(conflict.rows[id].conflicts.result[0].value,'A final');
assert.throws(()=>A.submit(conflict,id,4000),/先選擇/);
assert.ok(A.exportMarkdown(conflict).includes('A final'));
assert.deepEqual(A.merge(b,a),conflict);
assert.deepEqual(A.merge(conflict,b),conflict);
// Choosing an older alternative consumes both branches: reimport cannot resurrect it.
const resolved=A.resolveField(conflict,id,'result',1,4000,'A');
assert.equal(resolved.rows[id].work.result,'A final');
assert.deepEqual(resolved.rows[id].conflicts,{});
assert.equal(A.merge(resolved,b).rows[id].work.result,'A final');
assert.deepEqual(A.merge(resolved,b).rows[id].conflicts,{});
// Published work never carries an old approval onto a combined draft.
const sent=A.submit(left,id,2500);
const combined=A.merge(sent,right);
assert.equal(A.status(combined.rows[id]),'attempted');
assert.equal(combined.rows[id].submittedAt,0);
assert.ok(combined.rows[id].history.some(h=>h.submittedAt===2500));
// Old exports have no edit ancestry. Both divergent texts stay recoverable.
const legacyA={version:1,updatedAt:2000,rows:{[id]:{revision:1,updatedAt:2000,work:{...work,result:'legacy A'}}}};
const legacyB={version:1,updatedAt:3000,rows:{[id]:{revision:1,updatedAt:3000,work:{...work,result:'legacy B'}}}};
const legacy=A.merge(legacyA,legacyB);
assert.equal(legacy.rows[id].work.result,'legacy B');
assert.equal(legacy.rows[id].conflicts.result[0].value,'legacy A');
// JSON export/import retains both edits and pending alternatives.
assert.deepEqual(A.normalize(JSON.parse(JSON.stringify(conflict))),conflict);
console.log('PASS professional merge: independent fields, cleared fields, causal edits, concurrent alternatives, recovery, stale reimport, submitted revisions and legacy JSON');
