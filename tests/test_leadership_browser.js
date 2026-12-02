'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),os=require('node:os');
const {chromium}=require('playwright'),data=require('../source/leadership-data.js');
const root=path.resolve(__dirname,'..');
const shots=process.env.COURSE_TEST_ARTIFACT_DIR||path.join(os.tmpdir(),'course-leadership-review');fs.mkdirSync(shots,{recursive:true});
const message='我理解你正在承擔客戶承諾和人力限制。我建議先縮小到一個可退出的試點，請各隊一起決定驗收條件，平台提供工具和必要支援。';
const revision='新資訊改變了原本的範圍。我會先補足採用者需要的能力，延後全面推廣；請負責人用實際工作結果重新決定下一階段。';
const followup='兩週後由採用團隊與技術負責人共同看完成時間、支援工時和故障結果。未達條件就暫停擴張，若安負責主持後續決策。';
(async()=>{
 const server=http.createServer((req,res)=>{if(!new URL(req.url,'http://localhost').pathname.endsWith('/index.html')){res.writeHead(404);res.end();return;}res.setHeader('Content-Type','text/html; charset=utf-8');res.end(fs.readFileSync(path.join(root,'index.html')));});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base='http://127.0.0.1:'+server.address().port+'/index.html';
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 let passed=0;
 try{
  for(const [width,height]of [[1440,900],[390,844],[320,640]]){
   for(const [index,scenario]of data.scenarios.entries()){
    const context=await browser.newContext({viewport:{width,height},acceptDownloads:true});const page=await context.newPage(),errors=[],external=[];
    // Windows AdGuard injects its own content-script request into local Chrome pages.
    // Block that exact machine-owned origin; every other external request still fails.
    await context.route('http://local.adguard.org/**',route=>route.abort());
    page.on('pageerror',e=>errors.push(String(e)));page.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith('http://127.0.0.1:')&&new URL(r.url()).hostname!=='local.adguard.org')external.push(r.url());});
    await page.goto(base+'?project='+data.project+'&projectTab=build&projectStep='+scenario.id+'#engineering-path');
    const card=page.locator('[data-eng-checkpoint="'+scenario.id+'"]'),studio=card.locator('.lead-studio');await studio.waitFor({state:'visible'});
    const header=card.locator('summary').first();await page.waitForFunction(id=>{const heading=document.querySelector('[data-eng-checkpoint="'+id+'"]>summary'),r=heading.getBoundingClientRect();return document.activeElement===heading&&r.top>=60&&r.bottom<innerHeight;},scenario.id);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no horizontal page overflow');
    if(index===0)await page.screenshot({path:path.join(shots,'leadership-'+width+'-decision.jpg'),type:'jpeg',quality:85});
    await studio.getByRole('button',{name:'提出決定，看看接下來',exact:true}).click();assert.equal(await studio.locator('.lead-status').innerText(),'選擇你要採取的行動。');
    await studio.locator('input[type=radio]').nth(index%3).check();await studio.locator('[data-lead-field="message"]').fill(message);
    await page.reload();await studio.waitFor({state:'visible'});assert.equal(await studio.locator('[data-lead-field="message"]').inputValue(),message);
    await studio.getByRole('button',{name:'提出決定，看看接下來',exact:true}).click();
    assert((await studio.locator('.lead-event').innerText()).includes(scenario.choices[index%3].event));
    await page.waitForFunction(id=>{const r=document.querySelector('[data-eng-checkpoint="'+id+'"] .lead-heading h4').getBoundingClientRect();return r.top>=0&&r.bottom<innerHeight;},scenario.id);
    await studio.locator('[data-lead-field="revision"]').fill(revision);await studio.locator('[data-lead-field="followup"]').fill(followup);
    if(width===390&&index===0){await page.locator('[aria-label="顯示主題"]').selectOption('dark');}
    await page.reload();await studio.waitFor({state:'visible'});assert.equal(await studio.locator('[data-lead-field="revision"]').inputValue(),revision);
    await studio.getByRole('button',{name:'把這次決定帶回作品',exact:true}).click();
    const formal=card.getByRole('textbox',{name:'作品與執行結果',exact:true});const text=await formal.inputValue();for(const value of [message,revision,followup,scenario.variants[0].twist])assert(text.includes(value));
    assert((await card.locator('summary').first().innerText()).includes('進行中'),'a completed simulation is a draft until self-check and external review');
    if(index===0){await studio.locator('.lead-heading h4').scrollIntoViewIfNeeded();await page.screenshot({path:path.join(shots,'leadership-'+width+'.jpg'),type:'jpeg',quality:80});}
    await studio.getByRole('button',{name:'換個條件再練',exact:true}).click();assert((await studio.innerText()).includes(scenario.variants[1].context));assert.equal(await formal.inputValue(),text,'new practice preserves formal work');
    await studio.locator('.lead-history>summary').click();assert((await studio.locator('.lead-history').innerText()).includes('第 1 次'));
    await page.reload();assert((await studio.innerText()).includes('第 2 次練習'));
    assert.deepEqual(errors,[]);assert.deepEqual(external,[]);console.log('PASS '+width+' '+scenario.id+' proposal → changed constraint → reload → artifact → next variant');passed++;await context.close();
   }
  }
  console.log(passed+' leadership browser flows passed; screenshots '+shots);
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
