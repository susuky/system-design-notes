/* Regressions for actionable feedback without rejecting alternate valid schedules. */
const assert = require('node:assert/strict');
const api = require('../source/skill-assessment.js');
const observed = {
 fields:[{id:'order',label:'完整事件順序',type:'sequence',rule:'topological',
  answer:'S,Q,A,X1,R,D',reason:'所有依賴都要成立。',
  data:{nodes:['S','Q','A','R','D','X1'],edges:[['S','Q'],['Q','A'],['Q','R'],['R','D'],['A','X1'],['X1','R']]}}]
};
const wrong=api.grade(observed,{order:'S,Q,A,R,X1,D'});
assert.equal(wrong.passed,false);
assert.match(wrong.rows[0].explanation,/R 排在第 4 步、X1 排在第 5 步/);
assert.match(wrong.rows[0].explanation,/X1 → R/);
assert.match(wrong.rows[0].explanation,/S → Q → A → X1 → R → D/);
assert.equal(api.grade(observed,{order:'S,Q,A,X1,R,D'}).passed,true);
const independent={fields:[{...observed.fields[0],answer:'S,Q,A,R,D',data:{nodes:['S','Q','A','R','D'],edges:[['S','Q'],['Q','A'],['Q','R'],['R','D']]}}]};
assert.equal(api.grade(independent,{order:'S,Q,R,D,A'}).passed,true);
for(let seed=0;seed<300;seed++){
 const p=api.generate('sd','durable-accept',seed);
 const answers=Object.fromEntries(p.fields.map(f=>[f.id,String(f.answer)]));
 assert.equal(api.grade(p,answers).passed,true);
 const order=p.fields[0].answer.split(',').map(s=>s.trim());
 const reversed=api.grade(p,{...answers,order:[...order].reverse().join(',')});
 assert.equal(reversed.passed,false);assert.match(reversed.rows[0].explanation,/排在第/);
 assert.match(api.grade(p,{...answers,order:order.slice(1).join(',')}).rows[0].explanation,/缺少/);
 assert.match(api.grade(p,{...answers,order:[...order,order[0]].join(',')}).rows[0].explanation,/超過一次/);
}
console.log('PASS reported ordering failure, alternate valid witness and 300 generated dependency cases');
