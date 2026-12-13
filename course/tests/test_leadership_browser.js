'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),os=require('node:os');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url'),data=require('../source/leadership-data.js'),core=require('../source/leadership-studio.js');
const root=path.resolve(__dirname,'..');
const shots=process.env.COURSE_TEST_ARTIFACT_DIR||path.join(os.tmpdir(),'course-leadership-review');fs.mkdirSync(shots,{recursive:true});
const message='先確認客戶承諾、資源與決策權。我建議縮小到能取得證據的範圍，說清楚代價與退出方式。';
const reply='我會先回述你正在承擔的成本，再和有權調整承諾的人共同決定取捨。';
const critique='請把沒有取得資源的承諾改成有期限的取證，並說清楚誰能決定下一步。';
const revision='新資訊改變了範圍與順序。我會先處理已確認的工作障礙，再依使用者結果決定擴張。';
const followup='兩週後由採用者與負責人共同檢查工作結果、支援工時和風險，未達條件就重新決定。';
const recall='把對方正在承擔的成本和需要的決策權放進共同承諾。';
const transfer='我會先確認新情境中最會改變結果的限制，約定責任和觀察時間；如果驗證結果不同，就調整承諾。';
(async()=>{
 const server=http.createServer((req,res)=>{if(!new URL(req.url,'http://localhost').pathname.endsWith('/offline.html')){res.writeHead(404);res.end();return;}res.setHeader('Content-Type','text/html; charset=utf-8');res.end(fs.readFileSync(path.join(root,'offline.html')));});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base='http://127.0.0.1:'+server.address().port+'/offline.html';
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 let passed=0;
 try{
  for(const [folder,project,checkpoint]of [['data-structures-algorithms-notes','runtime-engineering','counter'],['system-design-notes',data.project,'listen']]){
   for(const entry of ['index.html','offline.html']){
    const entryPath=path.resolve(root,'..',folder,entry);
    if(!fs.existsSync(entryPath)&&folder!==path.basename(root)&&process.env.CI){console.log('SKIP sibling file-entry smoke '+folder+' '+entry+' in single-repository CI');continue;}
    const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,offline:true}),page=await context.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(String(e)));
    await page.goto(pathToFileURL(entryPath).href+'?project='+project+'&projectTab=build&projectStep='+checkpoint+'#engineering-path');
    const card=page.locator('[data-eng-checkpoint="'+checkpoint+'"]');await card.waitFor({state:'visible'});
    assert(await card.getByRole('textbox',{name:'作品與執行結果',exact:true}).isVisible());
    if(folder==='system-design-notes'){
     const studio=card.locator('.lead-studio');await studio.waitFor({state:'visible'});
     await studio.locator('input[name="lead-choice-listen"]').first().check();await studio.locator('[data-lead-field="message"]').fill(message);
     await studio.getByRole('button',{name:'提出決定，看看接下來',exact:true}).click();
     await page.reload();await studio.waitFor({state:'visible'});assert.equal(await studio.getAttribute('data-lead-stage'),'challenge');
    }
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert.deepEqual(errors,[]);
    console.log('PASS offline file-entry '+folder+' '+entry+' mobile assets'+(folder==='system-design-notes'?' and saved practice':''));await context.close();
   }
  }
  for(const [width,height]of [[1440,900],[390,844],[320,640]]){
   for(const [index,scenario]of data.scenarios.entries()){
    const context=await browser.newContext({viewport:{width,height},isMobile:width<500,acceptDownloads:true});
    const page=await context.newPage(),errors=[],external=[];
    await context.route('http://local.adguard.org/**',route=>route.abort());
    page.on('pageerror',e=>errors.push(String(e)));page.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith('http://127.0.0.1:')&&new URL(r.url()).hostname!=='local.adguard.org')external.push(r.url());});
    await page.goto(base+'?project='+data.project+'&projectTab=build&projectStep='+scenario.id+'#engineering-path');
    const card=page.locator('[data-eng-checkpoint="'+scenario.id+'"]'),studio=card.locator('.lead-studio');
    const lesson=core.lessonRound(scenario,core.initial(scenario.id));
    const select=async(question,answer)=>studio.locator('[data-lead-question="'+question.id+'"] input[value="'+answer+'"]').check();
    const field=name=>studio.locator('[data-lead-field="'+name+'"]');
    const stored=()=>page.evaluate(({project,id})=>EngineeringPath.snapshot().projects[project].checkpoints[id],{project:data.project,id:scenario.id});
    const layout=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no horizontal page overflow at '+width+' '+scenario.id);
    const feedbackFocus=async()=>page.waitForFunction(id=>{const h=document.querySelector('[data-eng-checkpoint="'+id+'"] .lead-feedback h5'),r=h?.getBoundingClientRect();return h===document.activeElement&&r.top>=0&&r.bottom<innerHeight;},scenario.id);
    async function reloadAt(stage){await page.reload();await studio.waitFor({state:'visible'});assert.equal(await studio.getAttribute('data-lead-stage'),stage);await layout();}
    await studio.waitFor({state:'visible'});await layout();
    assert.equal(await studio.locator('.lead-feedback').count(),0);
    await studio.getByRole('button',{name:'提出決定，看看接下來',exact:true}).click();assert.equal(await studio.locator('.lead-status').innerText(),'選擇你要採取的行動。');
    await studio.locator('input[name="lead-choice-'+scenario.id+'"]').nth(index%3).check();await field('message').fill(message);
    await reloadAt('proposal');assert.equal(await field('message').inputValue(),message);
    await studio.getByRole('button',{name:'提出決定，看看接下來',exact:true}).click();
    assert((await studio.locator('.lead-event').innerText()).includes(scenario.choices[index%3].event));
    assert(!(await studio.innerText()).includes(scenario.variants[0].twist),'changed condition stays unrevealed before critique');
    assert.equal(await studio.locator('.lead-feedback').count(),0);
    await field('solo.challenge.reply').fill(reply);
    const challengeAnswer=index===0?lesson.challenge.question.options.find(o=>o.id!==lesson.challenge.question.answer).id:lesson.challenge.question.answer;
    await select(lesson.challenge.question,challengeAnswer);await reloadAt('challenge');
    assert.equal(await field('solo.challenge.reply').inputValue(),reply);
    await studio.getByRole('button',{name:'送出回覆',exact:true}).click();
    await feedbackFocus();
    assert((await studio.locator('.lead-feedback').innerText()).includes(lesson.challenge.question.reasoning));
    assert(await field('solo.challenge.reply').getAttribute('readonly')!==null);
    await reloadAt('challenge');assert.equal((await stored()).practice.solo.challenge.locked.answer,challengeAnswer);
    for(const input of await studio.locator('[data-lead-question="challenge"] input').all())assert(await input.isDisabled());
    await studio.getByRole('button',{name:'接著評閱兩份提案',exact:true}).click();
    assert.equal(await studio.locator('.lead-feedback').count(),0);
    for(const proposal of lesson.review.proposals)assert((await studio.locator('.lead-proposals').innerText()).includes(proposal.text));
    await field('solo.critique.note').fill(critique);
    for(const question of lesson.review.questions)await select(question,question.answer);
    await reloadAt('critique');assert.equal(await field('solo.critique.note').inputValue(),critique);
    if(index===0){await studio.locator('.lead-section-title').scrollIntoViewIfNeeded();await page.screenshot({path:path.join(shots,'solo-leadership-'+width+'-critique.jpg'),type:'jpeg',quality:85});}
    await studio.getByRole('button',{name:'交出評閱',exact:true}).click();
    await feedbackFocus();
    assert.equal(await studio.locator('.lead-feedback').count(),2);await reloadAt('critique');
    await studio.getByRole('button',{name:'處理新的限制',exact:true}).click();
    assert((await studio.locator('.lead-event').innerText()).includes(scenario.variants[0].twist));
    await field('revision').fill(revision);await field('followup').fill(followup);await reloadAt('revision');
    assert.equal(await field('revision').inputValue(),revision);
    await studio.getByRole('button',{name:'保存修訂，換個場景',exact:true}).click();
    assert.equal(await studio.locator('.lead-first,.lead-coach,.lead-feedback').count(),0,'retrieval begins without earlier worked answers');
    assert((await studio.innerText()).includes(lesson.transfer.context));
    await field('solo.transfer.recall').fill(recall);await select(lesson.transfer.question,lesson.transfer.question.answer);await field('solo.transfer.reason').fill(transfer);
    await reloadAt('transfer');assert.equal(await field('solo.transfer.recall').inputValue(),recall);
    await studio.getByRole('button',{name:'交出換題回覆',exact:true}).click();
    await feedbackFocus();
    assert((await studio.locator('.lead-feedback').innerText()).includes(lesson.transfer.question.reasoning));
    await reloadAt('transfer');assert.equal((await stored()).practice.solo.transfer.locked.reason,transfer);
    if(width===390&&index===0)await page.locator('[aria-label="顯示主題"]').selectOption('dark');
    await studio.getByRole('button',{name:'完成這輪，帶回作品',exact:true}).click();
    const formal=card.getByRole('textbox',{name:'作品與執行結果',exact:true}),text=await formal.inputValue();
    for(const value of [message,reply,critique,revision,followup,recall,transfer,scenario.variants[0].twist])assert(text.includes(value));
    let row=await stored();assert.equal(row.practice.attempts.length,1);assert.equal(row.feedback.length,0);
    assert((await studio.locator('.lead-done').innerText()).includes('這輪獨自練習已完成'));
    assert((await studio.locator('[data-lead-progress]').innerText()).includes('5 / 5 步完成'));
    await reloadAt('complete');row=await stored();assert.equal(row.practice.attempts.length,1);
    assert.equal(await studio.getByRole('button',{name:'完成這輪，帶回作品',exact:true}).count(),0);
    assert.equal(row.practice.first.message,message);assert.equal(row.practice.solo.challenge.locked.answer,challengeAnswer);
    if(index===0){await studio.locator('.lead-heading h4').scrollIntoViewIfNeeded();await page.screenshot({path:path.join(shots,'solo-leadership-'+width+'-complete.jpg'),type:'jpeg',quality:85});}
    await studio.getByRole('button',{name:'換個條件再練',exact:true}).click();
    assert((await studio.innerText()).includes(scenario.variants[1].context));assert.equal(await formal.inputValue(),text,'new practice keeps the formal artifact');
    await reloadAt('proposal');assert((await studio.innerText()).includes('第 2 次練習'));assert.equal((await stored()).practice.attempts.length,1);
    await studio.locator('.lead-history>summary').click();assert((await studio.locator('.lead-history').innerText()).includes('第 1 次'));
    if(width===1440&&index===0){
     await page.evaluate(({project,id})=>{
      const key='sd-engineering-path-v1',state=JSON.parse(localStorage.getItem(key)),row=state.projects[project].checkpoints[id];
      const practice={version:1,checkpoint:id,round:0,phase:'done',choice:'pilot',message:'舊訊息',revision:'舊修訂',followup:'舊交接',usedExample:false,first:{choice:'pilot',message:'舊首次決定',round:0},attempts:[]};
      practice.attempts.push({round:0,first:{...practice.first},revision:'舊修訂',followup:'舊交接',usedExample:false,at:10});row.practice=practice;localStorage.setItem(key,JSON.stringify(state));
     },{project:data.project,id:scenario.id});
     await reloadAt('legacy');assert((await studio.innerText()).includes('先前的演練已保留'));assert.equal(await formal.inputValue(),text);
     await studio.getByRole('button',{name:'換個條件再練',exact:true}).click();assert.equal((await stored()).practice.attempts[0].first.message,'舊首次決定');
    }
    assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
    console.log('PASS '+width+' '+scenario.id+' commit → challenge → evidence critique → changed condition → retrieval → independent completion → persistence');passed++;await context.close();
   }
  }
  console.log(passed+' leadership browser flows passed; screenshots '+shots);
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});

