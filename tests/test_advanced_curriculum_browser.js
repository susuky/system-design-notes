// The HTML-only cross-course fixture serves each complete single-file edition.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),parent=path.dirname(root),course=require('../source/practice-data.js').course;
const output=process.env.COURSE_TEST_ARTIFACT_DIR||path.join(require('node:os').tmpdir(),'course-advanced-curriculum');fs.mkdirSync(output,{recursive:true});
const expected=course==='dsa'?['capstone-autograd-engine']:['capstone-principal-leadership','capstone-principal-strategy','capstone-inference-engine','capstone-parallel-training','capstone-research-reproduction','capstone-post-training'];
(async()=>{
 const server=http.createServer((req,res)=>{let file=path.join(parent,decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(path.basename(file)==='index.html')file=path.join(path.dirname(file),'offline.html');try{res.setHeader('Content-Type','text/html; charset=utf-8');res.end(fs.readFileSync(file));}catch(e){res.statusCode=404;res.end('Missing course');}});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 const context=await browser.newContext({acceptDownloads:true}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 const url='http://127.0.0.1:'+server.address().port+'/'+path.basename(root)+'/index.html';let checks=0;
 const check=async(name,fn)=>{await fn();checks++;console.log('PASS '+name);};
 const openPath=async()=>{await page.goto(url+'#learning-path');await page.waitForFunction(()=>!!window.GrowthPath);await page.locator('#growth-role').selectOption('research');await page.locator('#growth-level').selectOption('4');};
 try{
  await check('all advanced projects are embedded with lessons and executable downloads',async()=>{
   await openPath();const ids=await page.evaluate(()=>EngineeringData.modules.map(m=>m.id));for(const id of expected){assert(ids.includes(id),id);assert((await page.locator('#eng-lesson-'+id).textContent()).length>1000);assert.match(await page.locator('#eng-download-'+id).getAttribute('href'),/^data:application\/zip;base64,/);}
  });
  await check('advanced work progress is readable on desktop and narrow phones',async()=>{
   for(const width of [1440,390,320])for(const theme of ['light','dark']){
    await page.setViewportSize({width,height:900});await page.locator('#theme-select').selectOption(theme);await openPath();
    const principal=page.locator('[data-growth-track="principal"]'),frontier=page.locator('[data-growth-track="frontier"]');assert.equal(await page.locator('[data-growth-track="leadership"] progress').getAttribute('max'),'6');assert.equal(await principal.locator('progress').getAttribute('max'),'6');assert.equal(await frontier.locator('progress').getAttribute('max'),'27');assert.equal(await frontier.locator('progress').getAttribute('value'),'0');
    await frontier.locator('summary').focus();assert.equal(await frontier.locator('summary').evaluate(e=>e===document.activeElement),true);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));if(width<=600){const title=await frontier.locator('summary strong').boundingBox(),status=await frontier.locator('summary .training-small').boundingBox();assert(title.width>width/2,'title keeps a readable line width');assert(status.y>=title.y+title.height-1,'review count sits below the title');}
    await frontier.scrollIntoViewIfNeeded();await page.screenshot({path:path.join(output,course+'-advanced-'+width+'-'+theme+'.jpg'),type:'jpeg',quality:78});
   }
  });
  await check('each new local project opens from the actual advanced route and downloads',async()=>{
   for(const id of expected){await openPath();const row=page.locator('[data-curriculum-project="'+id+'"]').first(),step=await row.getAttribute('data-curriculum-step');await row.locator('a').click();await page.locator('[data-eng-checkpoint="'+step+'"]').waitFor({state:'visible'});assert.equal(await page.locator('[data-eng-project="'+id+'"]').getAttribute('aria-pressed'),'true');assert.match(await page.locator('[data-eng-checkpoint="'+step+'"] > summary').textContent(),/尚未開始/);
    const download=page.waitForEvent('download');await page.locator('#engineering-path-content').getByRole('link',{name:/下載專案 ZIP/}).click();const file=await download;await file.saveAs(path.join(output,course+'-'+id+'.zip'));assert((await file.failure())===null);
   }
  });
  await check('cross-course advanced links retain their project and checkpoint',async()=>{
   await openPath();const id=course==='dsa'?'capstone-principal-strategy':'capstone-autograd-engine',row=page.locator('[data-curriculum-project="'+id+'"]').first(),step=await row.getAttribute('data-curriculum-step'),href=await row.locator('a').getAttribute('href'),target=new URL(href,page.url());assert.equal(target.searchParams.get('project'),id);assert.equal(target.searchParams.get('projectStep'),step);
   if(fs.existsSync(path.join(parent,decodeURIComponent(target.pathname)))){await row.locator('a').click();await page.waitForFunction(()=>!!window.EngineeringPath);await page.locator('[data-eng-checkpoint="'+step+'"]').waitFor({state:'visible'});assert.equal(await page.locator('[data-eng-project="'+id+'"]').getAttribute('aria-pressed'),'true');}else console.log('SKIP cross-course runtime navigation: sibling repository is not installed');
  });
  await check('only current reviewed work advances the complete curriculum denominator',async()=>{
   await openPath();await page.evaluate(()=>{const criteria=EngineeringData.modules.find(m=>m.id==='capstone-principal-strategy')?.checkpoints.find(c=>c.id==='strategy')?.criteria||["把產品承諾連到業務不變條件與可量測的結果", "至少比較三個可行方案與各自的退出成本", "遇到預算砍半或產品轉向時，能說清楚該停掉與提前哪些工作"];const key='sd-engineering-path-v1',packet={version:1,course:'sd',projects:{'capstone-principal-strategy':{checkpoints:{strategy:{artifact:'Strategy v1',checks:criteria.map(()=>true),completedAt:5,updatedAt:8,feedback:[{version:2,artifact:'Strategy v1',submittedAt:5,at:8,verdict:'ready',reviewer:'Peer',comment:'Alternatives and stop conditions are explicit.',evaluation:criteria.map(criterion=>({criterion,level:2,evidence:'Measured alternatives and stop conditions'})),defense:{prompt:'What changes at twice the load?',response:'Recompute capacity and compare the stop conditions.',observation:'Recomputed independently.'},application:{setting:'simulation',observation:'Rollback condition detected.',nextStep:'Repeat at twice the load.'}}]}}}}};if(CoursePractice.course==='sd')localStorage.setItem(key,JSON.stringify(packet));else localStorage.setItem('dsa-learning-passport-v1',JSON.stringify({format:'course-learning-passport',version:1,courses:{dsa:[],sd:[{format:'course-learning-progress',version:1,course:'sd',exportedAt:new Date().toISOString(),training:{course:'sd'},storage:{[key]:packet}}]}}));});
   await page.reload();await openPath();const progress=page.locator('[data-growth-track="principal"] progress');assert.equal(await progress.getAttribute('value'),'1');assert.equal(await progress.getAttribute('max'),'6');
  });
  await check('advanced flows finish without application errors',async()=>assert.deepEqual(errors,[]));
  console.log(JSON.stringify({course,checks,errors,output}));
 }finally{await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});
