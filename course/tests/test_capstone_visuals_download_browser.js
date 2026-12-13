'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{spawnSync}=require('node:child_process');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),course=require('../source/practice-data.js').course;
const entry=process.env.COURSE_ENTRY||'index.html';
assert(['index.html','offline.html'].includes(entry),'COURSE_ENTRY must name a built course entry');
const base=process.env.COURSE_BASE_URL?new URL(path.basename(root)+'/'+entry,process.env.COURSE_BASE_URL.replace(/\/?$/,'/')).href:pathToFileURL(path.join(root,entry)).href;
const projects=course==='dsa'?['autograd-engine','mixed-systems']:['inference-engine','parallel-training','post-training','principal-strategy','reliable-worker','research-reproduction','research-stack'];
const output=process.env.COURSE_TEST_ARTIFACT_DIR||fs.mkdtempSync(path.join(os.tmpdir(),'course-workbook-'+course+'-'));
fs.mkdirSync(output,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 const context=await browser.newContext({acceptDownloads:true});
 await context.route('**://local.adguard.org/**',route=>route.abort());
 const coursePage=await context.newPage(),errors=[];coursePage.on('pageerror',e=>errors.push(String(e)));let checks=0;
 try{
  for(const project of projects){
   const url=new URL(base);url.searchParams.set('project','capstone-'+project);url.searchParams.set('projectTab','learn');url.hash='engineering-path';
   await coursePage.goto(url.href);await coursePage.locator('.eng-lesson:not([id]) .cv-scene').first().waitFor({state:'visible'});
   const pending=coursePage.waitForEvent('download');await coursePage.locator('[data-eng-download="capstone-'+project+'"]').click();const download=await pending;
   const zipPath=path.join(output,project+'.zip'),destination=path.join(output,project);await download.saveAs(zipPath);assert.equal(await download.failure(),null);
   const extracted=spawnSync(process.env.PYTHON_PATH||'python',['-c','import pathlib,sys,zipfile; p=pathlib.Path(sys.argv[2]); p.mkdir(parents=True,exist_ok=True); zipfile.ZipFile(sys.argv[1]).extractall(p); print("\\n".join(str(f) for f in p.rglob("lesson.html")))',zipPath,destination],{encoding:'utf8'});
   assert.equal(extracted.status,0,extracted.stderr);const lessons=extracted.stdout.trim().split(/\r?\n/);assert.equal(lessons.length,1,'download contains one complete workbook');assert(fs.existsSync(lessons[0]));
   const page=await context.newPage();page.on('pageerror',e=>errors.push(project+': '+String(e)));
   const requests=[];page.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().includes('local.adguard.org/'))requests.push(r.url());});
   await page.goto(pathToFileURL(lessons[0]).href);await page.locator('.cv-scene').first().waitFor({state:'visible'});
   assert.equal(await page.evaluate(()=>typeof window.CapstoneVisuals),'object','download includes interactive runtime');
   assert(await page.locator('h1').count(),'download has its own page heading');
   for(const width of [1440,390,320]){
    await page.setViewportSize({width,height:900});
    const state=await page.evaluate(()=>{
     const bad=[];let min=100;
     for(const svg of document.querySelectorAll('.cv-scene svg')){
      const box=svg.viewBox.baseVal,rect=svg.getBoundingClientRect(),scale=rect.width/box.width;
      if(rect.width>svg.closest('figure').clientWidth+1)bad.push('SVG wider than its visible figure');
      for(const t of svg.querySelectorAll('text')){const b=t.getBBox();if(b.x<-.6||b.y<-.6||b.x+b.width>box.width+.6||b.y+b.height>box.height+.6)bad.push(t.textContent);min=Math.min(min,parseFloat(getComputedStyle(t).fontSize)*scale);}
      for(const id of (svg.getAttribute('aria-labelledby')||'').split(/\s+/).filter(Boolean))if(!svg.contains(document.getElementById(id)))bad.push('title '+id);
      for(const e of svg.querySelectorAll('path[marker-end]'))if((e.getAttribute('d').match(/[Mm]/g)||[]).length>1)bad.push('multiple directed branches share one end marker');
      for(const e of svg.querySelectorAll('[marker-end]')){const id=e.getAttribute('marker-end').match(/url\(#([^)]+)\)/)?.[1];if(id&&!svg.querySelector('[id="'+id+'"]'))bad.push('marker '+id);}
     }
     return {bad,min,overflow:document.documentElement.scrollWidth>innerWidth+1};
    });
    assert.deepEqual(state.bad,[],project+' detached SVG references or text clipping');assert.equal(state.overflow,false,project+' standalone page overflow');assert(state.min>=11,project+' minimum text '+state.min);
   }
   if(project==='research-reproduction'){const marks=await page.locator('circle[data-cv-seed]').evaluateAll(nodes=>nodes.map(n=>({delta:+n.dataset.cvDelta,x:+n.getAttribute('cx'),end:+n.previousElementSibling.getAttribute('x2')})));assert.equal(marks.length,5);for(const mark of marks){assert(Math.abs(mark.x-(118+1400*mark.delta))<.001);assert.equal(mark.end,mark.x,'downloaded seed stem must reach its point');}}
   const reveal=page.locator('.cv-reveal').first();await reveal.locator('summary').focus();await page.keyboard.press('Enter');assert.equal(await reveal.getAttribute('open'),'');await page.keyboard.press('Enter');assert.equal(await reveal.getAttribute('open'),null);
   const scene=page.locator('[data-cv-model]').first();
   if(await scene.count()){
    const kind=await scene.getAttribute('data-cv-model');
    if(kind==='gradient'){await scene.locator('[name=step]').selectOption('3');assert.equal(await scene.locator('[data-cv-value=dx]').textContent(),'33');}
    if(kind==='pages'){await scene.locator('[name=step]').selectOption('3');assert.equal(await scene.locator('[data-cv-value=mapB]').textContent(),'[]');}
    if(kind==='weighted'){await scene.locator('[name=n0]').focus();await page.keyboard.press('End');assert.equal(await scene.locator('[data-cv-value=correct]').textContent(),'4.307692');}
    if(kind==='attention'){await scene.locator('[name=wrong]').check();assert.match(await scene.locator('[data-cv-result]').textContent(),/context=10/);}
    if(kind==='dpo'){await scene.locator('[name=beta]').selectOption('1');assert.equal(await scene.locator('[data-cv-value=margin]').textContent(),'1.5');}
    await scene.locator('[data-cv-reset]').click();
   }
   assert.deepEqual(requests,[],'download operates with local assets');
   await page.setViewportSize({width:390,height:900});await page.locator('.cv-scene').first().screenshot({path:path.join(output,project+'-download-390.jpg'),type:'jpeg',quality:82});
   await page.close();checks++;console.log('PASS '+project+' actual ZIP workbook renders, reveals and operates offline');
  }
  assert.deepEqual(errors,[]);checks++;console.log(JSON.stringify({course,entry,checks,errors,output}));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
