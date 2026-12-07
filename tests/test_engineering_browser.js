'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),course=require('../source/practice-data.js').course;
const output=process.env.SCREENSHOT_DIR||path.join(os.tmpdir(),'learn-cs-engineering-qa');
fs.mkdirSync(output,{recursive:true});
const base=pathToFileURL(path.join(root,'index.html')).href;
const expectedModules=['engineering','capstones'].flatMap(folder=>fs.readdirSync(path.join(root,'practice',folder),{withFileTypes:true}).filter(entry=>entry.isDirectory()).map(entry=>path.join(root,'practice',folder,entry.name,'metadata.json')).filter(file=>fs.existsSync(file)).map(file=>JSON.parse(fs.readFileSync(file,'utf8')).id)).sort();
const wait=page=>page.waitForFunction(()=>window.EngineeringPath&&window.CourseTraining);
async function fits(page,label){assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1),label+' must fit viewport');}
async function opened(section){if(!await section.evaluate(el=>el.open))await section.locator('summary').first().click();}
async function download(page,action,filename){const event=page.waitForEvent('download');await action();const d=await event,target=path.join(output,filename||d.suggestedFilename());await d.saveAs(target);assert.equal(await d.failure(),null);return target;}
async function openProgressTools(page, records=false) {
 const menu=page.locator('.gallery-progress-tools');
 if(!await menu.evaluate(el=>el.open)) await menu.locator(':scope > summary').click();
 if(records){const bulk=page.locator('.gallery-progress-records');if(!await bulk.evaluate(el=>el.open)) await bulk.locator(':scope > summary').click();}
}
async function chooseProject(page,id){
 const card=page.locator('#engineering-path-content .gallery-catalog [data-gallery-choice="'+id+'"]');
 const back=page.locator('#engineering-path-content [data-gallery-return="engineering-path"]');
 await card.filter({visible:true}).or(back.filter({visible:true})).first().waitFor();
 if(!await card.isVisible())await back.click();
 await card.click();
}
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined});let groups=0;
 try{for(const width of [1440,390,320]){
  const context=await browser.newContext({viewport:{width,height:900},offline:true,acceptDownloads:true}),page=await context.newPage(),errors=[],requests=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
  await page.goto(base);await wait(page);
  assert(await page.locator('#course-home').isVisible());
  await page.locator('.chapter-directory a[href="#practice-library"]').click();
  await page.locator('.practice-catalogue a[href="#engineering-path"]').click();
  await page.locator('#engineering-path-content .gallery-catalog [data-gallery-choice]').first().waitFor({state:'visible'});
  const modules=await page.evaluate(()=>window.EngineeringData.modules.map(m=>({id:m.id,title:m.title,checkpoints:m.checkpoints,exercises:m.exercises,interview:!!m.interview})));
  assert.deepEqual(modules.map(m=>m.id).sort(),expectedModules);
  const first=modules[0];
  for(const m of modules){
   await chooseProject(page,m.id);
   assert.equal(await page.evaluate(()=>window.EngineeringPath.snapshot().selected),m.id);
   assert.equal(await page.locator('.training-nav a[href="#practice-library"]').getAttribute('aria-current'),'page');
   assert(await page.locator('#engineering-path-content .eng-lesson').textContent());
   assert(!(/undefined|\[object Object\]/.test(await page.locator('#engineering-path-content').innerText())));
   await fits(page,m.id+' lesson');
   for(const tab of ['build','practice','learn']){await page.locator('[data-eng-tab="'+tab+'"]').click();await fits(page,m.id+' '+tab);}
   if(width===1440){const zip=await download(page,()=>page.locator('[data-eng-download="'+m.id+'"]').click(),course+'-'+m.id+'.zip');assert(fs.statSync(zip).size>1000);}
  }
  groups+=modules.length;
  // A search from a chapter must leave the reader and activate the full project route.
  await page.goto(base+'#chapter-01');await wait(page);
  await page.locator('#search-button').click();await page.locator('#search-input').fill(first.title);
  await page.locator('#search-results a').filter({hasText:first.title}).first().click();
  await page.locator('#engineering-path-content').waitFor({state:'visible'});
  assert.equal(await page.locator('#reader').isVisible(),false);
  assert.equal(await page.locator('.training-nav a[href="#practice-library"]').getAttribute('aria-current'),'page');
  await page.locator('[data-eng-tab="build"]').click();
  const c=first.checkpoints[0],section=page.locator('[data-eng-checkpoint="'+c.id+'"]');await opened(section);
  await section.getByRole('button',{name:'完成自查',exact:true}).click();
  assert.equal(await page.evaluate(()=>window.EngineeringPath.summary().completed),0);
  const artifact='實際輸出：全部驗收案例通過。\n作品版本 A。\n邊界：空輸入、並行、失敗恢復。\n<em>這是文字，不執行 HTML</em>';
  await section.locator('[data-eng-artifact]').fill(artifact);
  if(!await section.locator('[data-eng-evidence-panel]').evaluate(el=>el.open))await section.locator('[data-eng-evidence-panel] summary').click();
  for(const [key,value]of Object.entries({procedure:'python tests/test_runtime.py --seed 17',observation:'重播兩個工作者，結果符合預期且沒有重複寫入。',decision:'先採用鎖保護臨界區，吞吐下降時比較分片方案。'}))await section.locator('[data-eng-evidence="'+key+'"]').fill(value);
  for(const check of await section.locator('[data-eng-check]').all())await check.check();
  await section.getByRole('button',{name:'完成自查',exact:true}).click();
  assert.equal(await page.evaluate(()=>window.EngineeringPath.summary().completed),1);
  await page.reload();await wait(page);await opened(section);
  assert.equal(await section.locator('[data-eng-artifact]').inputValue(),artifact);groups++;
  const review=await download(page,()=>section.getByRole('button',{name:'下載評審頁',exact:true}).click(),course+'-'+width+'-review.html');
  const reviewer=await context.newPage();reviewer.on('pageerror',e=>errors.push(e.message));await reviewer.goto(pathToFileURL(review).href);
  assert.equal(await reviewer.locator('pre').textContent(),artifact);
  await reviewer.locator('#name').fill('獨立評審');await reviewer.locator('#comment').fill('並行失敗案例能重現；請補上相同負載下的效能比較。');
  for(let i=0;i<c.criteria.length;i++){await reviewer.locator('#level-'+i).selectOption('1');await reviewer.locator('#evidence-'+i).fill('需要提示才找到競爭時序；請加入可控制的交錯測試。');}
  await reviewer.locator('#defense-prompt').fill('在資料提交後、回應前中止程序。');
  await reviewer.locator('#defense-response').fill('追蹤持久化狀態，重送取得同一結果。');
  await reviewer.locator('#defense-observation').fill('能解釋重送，但需要補上並行驗證。');
  await reviewer.locator('#verdict').selectOption('revise');
  const feedback=await download(reviewer,()=>reviewer.getByRole('button',{name:'下載回饋 JSON'}).click(),course+'-'+width+'-feedback.json');
  await reviewer.close();await section.locator('[data-eng-feedback]').setInputFiles(feedback);
  await page.waitForFunction(()=>window.EngineeringPath.summary().reviewed===1);
  assert(await section.evaluate(el=>el.open),'imported feedback must remain expanded');
  assert(await section.locator('.eng-feedback').isVisible(),'imported reviewer feedback is visible immediately');
  assert((await section.locator('.eng-feedback').innerText()).includes('獨立評審'));
  await section.locator('[data-eng-artifact]').fill(artifact+'\n版本 B：補上效能比較。');
  assert.equal(await page.evaluate(()=>window.EngineeringPath.summary().reviewed),0);
  assert.equal(await page.evaluate(()=>window.EngineeringPath.summary().completed),0);
  await page.reload();await wait(page);await opened(section);
  assert((await section.locator('.eng-feedback').innerText()).includes('較早版本'));groups++;
  // Portable backup includes drafts, review provenance, and project state.
  await page.locator('.training-nav a[href="#learning-progress"]').click();
  await openProgressTools(page);const bundleFile=await download(page,()=>page.locator('#training-export').click(),course+'-'+width+'-progress.json');
  const bundle=JSON.parse(fs.readFileSync(bundleFile,'utf8')),key=course+'-engineering-path-v1';
  assert(bundle.storage[key].projects[first.id].checkpoints[c.id].artifact.endsWith('版本 B：補上效能比較。'));
  const freshContext=await browser.newContext({viewport:{width,height:900},offline:true,acceptDownloads:true}),fresh=await freshContext.newPage();
  await fresh.goto(base+'#learning-progress');await wait(fresh);await openProgressTools(fresh);await fresh.locator('#training-import-file').setInputFiles(bundleFile);
  await fresh.locator('[data-import-replace]').waitFor({state:'visible'});
  assert((await fresh.locator('#training-import-status').innerText()).includes('1 份作品、1 份評審回饋'),'backup preview lists engineering work');
  await fresh.locator('[data-import-replace]').click();await wait(fresh);
  await fresh.waitForFunction(([id,cp])=>window.EngineeringPath.snapshot().projects[id]?.checkpoints[cp]?.artifact.includes('版本 B'),[first.id,c.id]);
  assert.equal(await fresh.evaluate(()=>window.EngineeringPath.summary().reviewed),0);await freshContext.close();groups++;
  // Reference viewing, a clean new round, timer, and reload all preserve their meaning.
  await page.locator('.training-nav a[href="#practice-library"]').click();
  await page.locator('.practice-catalogue a[href="#engineering-path"]').click();
  await chooseProject(page,'career');await page.locator('[data-eng-tab="practice"]').click();
  const e=modules.find(m=>m.id==='career').exercises[0],exercise=page.locator('[data-eng-exercise="'+e.id+'"]');
  await exercise.getByRole('button',{name:'對照推導',exact:true}).click();assert.equal(await exercise.locator('.eng-answer').isVisible(),false);
  await exercise.locator('[data-eng-answer]').fill('先界定不變量，再用邊界與故障案例檢查方案。');
  await exercise.getByRole('button',{name:'提示',exact:true}).click();await exercise.getByRole('button',{name:'對照推導',exact:true}).click();assert(await exercise.locator('.eng-answer').isVisible());
  await exercise.locator('textarea').last().fill('補上容量與重試的限制，下一次比較不同故障順序。');
  await exercise.getByRole('button',{name:'開始計時',exact:true}).click();await page.waitForTimeout(1100);
  await page.reload();await wait(page);assert((await exercise.locator('.eng-timer').innerText()).includes('暫停'));
  await exercise.getByRole('button',{name:'完成這次練習',exact:true}).click();
  await exercise.getByRole('button',{name:'開始新一輪',exact:true}).click();
  assert.equal(await exercise.locator('[data-eng-answer]').inputValue(),'');
  assert.equal(await exercise.locator('.eng-answer').isVisible(),false);
  assert.equal(await exercise.locator('.eng-hint').isVisible(),false);
  assert((await page.evaluate(()=>window.EngineeringPath.exportMarkdown())).includes('先界定不變量'));groups++;
  // Navigation from static reading and browser Back must return to the right pane.
  await page.locator('[data-eng-tab="learn"]').click();await page.getByRole('link',{name:'閱讀與列印',exact:true}).click();
  await page.locator('#engineering-reading').waitFor({state:'visible'});
  await page.locator('#eng-reading-career a[href="#engineering-path"]').click();
  await chooseProject(page,first.id);await chooseProject(page,'career');await page.goBack();
  await page.waitForFunction(id=>window.EngineeringPath.snapshot().selected===id,first.id);
  assert.equal(await page.locator('#engineering-reading').isVisible(),false);await fits(page,'return route');groups++;
  if(!await page.locator('[data-eng-tab="learn"]').isVisible())await chooseProject(page,first.id);
   await page.locator('[data-eng-tab="learn"]').click();await page.locator('#engineering-path').scrollIntoViewIfNeeded();
  await page.screenshot({path:path.join(output,course+'-'+width+'-engineering.png')});
  await page.locator('#theme-select').selectOption('dark');await fits(page,'dark');
  await page.screenshot({path:path.join(output,course+'-'+width+'-engineering-dark.png')});
  await page.emulateMedia({media:'print'});assert(await page.locator('#engineering-reading').isVisible());await page.emulateMedia({media:'screen'});
  assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);await context.close();
  console.log(JSON.stringify({course,width,modules:modules.length,projectReviewRoundTrip:true,portableProgress:true,interview:true,errors}));
 }
 const context=await browser.newContext({viewport:{width:390,height:844},javaScriptEnabled:false,offline:true});const page=await context.newPage();await page.goto(base);
 await page.locator('main > noscript a[href="#engineering-reading"]').click();assert(await page.locator('#engineering-reading').isVisible());assert((await page.locator('.eng-reading-unit').count())===expectedModules.length);await fits(page,'no-JavaScript reading');await context.close();groups++;
 console.log(JSON.stringify({suite:'engineering-browser',course,groups,screenshots:output}));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
