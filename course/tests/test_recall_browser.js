'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const {pathToFileURL}=require('node:url');
async function openProgressTools(page, records=false) {
 const menu=page.locator('.gallery-progress-tools');
 if(!await menu.evaluate(el=>el.open)) await menu.locator(':scope > summary').click();
 if(records){const bulk=page.locator('.gallery-progress-records');if(!await bulk.evaluate(el=>el.open)) await bulk.locator(':scope > summary').click();}
}
(async()=>{
const root=path.resolve(__dirname,'..'),course=require('../source/practice-data.js').course;
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined});
try{
for(const width of [320,390,1440]){
const context=await browser.newContext({viewport:{width,height:width===320?640:900},offline:true});
const page=await context.newPage(),errors=[],requests=[];
page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
await page.goto(pathToFileURL(path.join(root,'index.html')).href);await page.waitForFunction(()=>window.CourseTraining&&window.RecallPractice);
const meta=await page.evaluate(()=>JSON.parse(document.getElementById('course-meta').textContent)),lesson=meta[0].topics[0].id;
await page.goto(pathToFileURL(path.join(root,'index.html')).href+'#'+lesson);
await page.locator('#reader-recall-button').click();
await page.locator('#recall-recall').waitFor({state:'visible'});
assert(page.url().includes('#recall-practice'));
await page.locator('#recall-recall').fill('先明確定義輸入條件，再逐步推導結果。');
await page.locator('#recall-change').fill('取消原先保證後，用最小反例檢查假設，重新選擇處理順序。');
await page.locator('#recall-evidence').fill('空集合的輸出為0；測試等值邊界與重複資料，逐步核對預期結果。');
await page.reload();await page.locator('#recall-recall').waitFor({state:'visible'});
assert.equal(await page.locator('#recall-change').inputValue(),'取消原先保證後，用最小反例檢查假設，重新選擇處理順序。');
await page.locator('#recall-reveal').click();
await page.locator('[data-recall-rating="2"]').click();
assert.match(await page.locator('#recall-feedback').textContent(),/判準/);
for(const check of await page.locator('[data-recall-check]').all())await check.check();
await page.locator('[data-recall-rating="2"]').click();
const bundle=await page.evaluate(()=>window.CourseTraining.buildBundle());
assert.equal(bundle.storage[course+'-recall-v1'].lessons[lesson].reviews.length,1);
assert.equal(Object.keys(bundle.training.cards).length,0);
assert.equal(bundle.storage[course+'-recall-v1'].lessons[lesson].stage,1);
assert((await page.evaluate(()=>window.RecallPractice.exportMarkdown())).includes('空集合的輸出'));
const merged=await page.evaluate(b=>window.CourseTraining.mergeBundle(window.CourseTraining.buildBundle(),b),bundle);
assert.equal(merged.storage[course+'-recall-v1'].lessons[lesson].reviews.length,1);
await page.goto(pathToFileURL(path.join(root,'index.html')).href+'#learning-hub');
assert.equal(await page.locator('#training-week .training-day-cell').last().locator('strong').textContent(),'1','a completed recall belongs in today activity');
await page.goto(pathToFileURL(path.join(root,'index.html')).href+'#learning-progress');
const downloaded=page.waitForEvent('download');await openProgressTools(page);await page.locator('#training-export').click();const download=await downloaded;
const file=await download.path(),parsed=JSON.parse(fs.readFileSync(file,'utf8'));
assert.equal(parsed.storage[course+'-recall-v1'].lessons[lesson].draft.recall,bundle.storage[course+'-recall-v1'].lessons[lesson].draft.recall);
await page.goto(pathToFileURL(path.join(root,'index.html')).href+'#learning-path');
await page.getByRole('heading',{name:'從解題到技術決策'}).waitFor({state:'visible'});
const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+1);
assert(!overflow,'page should fit viewport '+width);
assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
console.log(JSON.stringify({course,width,groups:11,offline:true,result:'passed'}));
await context.close();
}
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
