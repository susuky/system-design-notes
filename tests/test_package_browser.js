/* Exercise the shipped light directory and a relocated single-file edition. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
(async()=>{
 const root=path.resolve(__dirname,'..'),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'course-package-'));
 const server=http.createServer((req,res)=>{
  const filename=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
  if(!filename.startsWith(root+path.sep)||!fs.existsSync(filename)||!fs.statSync(filename).isFile()){res.writeHead(404);res.end();return;}
  const types={'.js':'text/javascript','.css':'text/css','.html':'text/html','.zip':'application/zip'};
  res.setHeader('content-type',types[path.extname(filename)]||'application/octet-stream');fs.createReadStream(filename).pipe(res);
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 async function saveOffline(page,destination){
  const link=page.locator('#offline-download'),before=page.url();
  assert.equal(await link.innerText(),'下載單檔離線版');
  assert.ok(await link.getAttribute('download'));
  const received=page.waitForEvent('download');
  await link.click();
  const download=await received;
  assert.equal(await download.failure(),null);
  await download.saveAs(destination);
  assert.ok(fs.statSync(destination).size>1000);
  assert.equal(page.url(),before,'HTTP downloads keep the reader on the current page.');
 }
 async function readCareerGuide(page,course){
  const originalPath=new URL(page.url()).pathname;
  await page.locator('.practice-catalogue a[href="#learning-path"]').click();
  const guide=page.locator('#growth-specializations');
  await guide.locator('summary').click();
  assert.equal(await guide.locator('.growth-guide h4').count(),6,'All six guide sections are embedded.');
  const text=await page.evaluate(source=>{
   const normalize=value=>value.replace(/\s+/g,' ').trim();
   const original=new DOMParser().parseFromString(source,'text/html').querySelector('main');
   return {original:normalize(original.textContent),embedded:normalize(document.querySelector('.growth-guide').textContent)};
  },fs.readFileSync(path.join(root,'docs/career-specializations.html'),'utf8'));
  assert.equal(text.embedded,text.original,'The embedded guide preserves this course’s complete original text.');
  await guide.getByRole('link',{name:'後訓練',exact:true}).click();
  await page.waitForFunction(()=>{
   const heading=document.getElementById('career-guide-track-4'),box=heading?.getBoundingClientRect();
   return document.getElementById('growth-specializations')?.open&&box.top>=0&&box.bottom<innerHeight;
  });
  assert.equal(new URL(page.url()).hash,'#learning-path','Guide navigation does not rebuild and close the learning path.');
  await page.setViewportSize({width:320,height:844});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'The full guide and its table fit a narrow phone.');
  await guide.locator('.table-scroll').focus();
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(()=>document.querySelector('.growth-guide .table-scroll').scrollLeft>0);
  await page.setViewportSize({width:390,height:844});
  const projectLink=guide.locator('a[href^="?project="]').first(),target=new URL(await projectLink.getAttribute('href'),page.url());
  assert.equal(target.pathname,originalPath,'Own-course guide links keep the current filename.');
  await projectLink.click();
  await page.locator('#engineering-path:visible [data-eng-download]').waitFor();
  assert.equal(new URL(page.url()).pathname,originalPath);
  assert.equal(await page.locator('[data-eng-download]').getAttribute('data-eng-download'),target.searchParams.get('project'));
  assert.equal(await page.locator('body').getAttribute('data-course'),course);
  await page.locator('.training-nav a[href="#practice-library"]').click();
 }
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 try{
  for(const edition of ['light','single']){
   const ctx=await browser.newContext({viewport:{width:390,height:844},offline:edition==='single',acceptDownloads:true});
   // This Windows host injects an AdGuard content script outside the course.
   await ctx.route('http://local.adguard.org/**',route=>route.abort());
   const page=await ctx.newPage(),requests=[],errors=[];
   page.on('request',r=>{if(!r.url().startsWith('http://local.adguard.org/'))requests.push(r.url());});page.on('pageerror',e=>errors.push(e.message));
   await page.goto(edition==='light'?origin+'/index.html':pathToFileURL(path.join(tmp,'renamed-course.html')).href);
   await page.locator('.chapter-directory').waitFor();
   const course=await page.locator('body').getAttribute('data-course');
   assert.equal(await page.locator('#learning-hub').isVisible(),false);
   const sourceLink=page.locator('#source-download'),archive=course==='dsa'?'data-structures-algorithms-source.zip':'system-design-notes-source.zip';
   assert.equal(await sourceLink.getAttribute('href'),edition==='light'?archive:'https://susuky.github.io/'+(course==='dsa'?'data-structures-algorithms-notes':'system-design-notes')+'/'+archive);
   assert.equal(await sourceLink.innerText(),edition==='light'?'教材原始碼':'教材原始碼（線上）');
   const originalPath=new URL(page.url()).pathname;
   await page.setViewportSize({width:1440,height:900});
   const currentCourse=page.locator('.course-switch a[aria-current="page"]');
   assert.equal(await currentCourse.getAttribute('href'),'#course-home');
   await page.locator('#resume-link').click();await page.locator('#reader:visible').waitFor();
   await currentCourse.click();await page.locator('.chapter-directory').waitFor();
   assert.equal(new URL(page.url()).pathname,originalPath,'The current-course tab returns within a renamed single file.');
   await page.setViewportSize({width:390,height:844});
   if(edition==='light'){
    assert.equal(await page.locator('#offline-download').getAttribute('href'),'offline.html');
    await saveOffline(page,path.join(tmp,'renamed-course.html'));
   }else{
    assert.equal(await page.locator('#offline-download').getAttribute('href'),'');
    assert.equal(await page.locator('[data-offline-download]').isVisible(),false,'A relocated single file has no self-download action.');
   }
   assert.equal(requests.some(x=>x.endsWith('/python-runtime.js')),false,'Reading does not load Python.');
   if(edition==='light'){
    assert.ok(requests.some(x=>x.endsWith('/assets/course.css')));
    assert.ok(requests.some(x=>x.endsWith('/assets/course-1.js')));
   }
   await page.locator('.chapter-directory a[href="#practice-library"]').click();
   await readCareerGuide(page,course);
   if(course==='sd'){
    await page.locator('.practice-catalogue [data-leadership-practice]').click();
    const studio=page.locator('[data-eng-checkpoint="listen"] .lead-studio');
    await studio.waitFor({state:'visible'});
    assert.ok(await studio.locator('[data-lead-field="message"]').isVisible());
    await page.locator('.training-nav a[href="#practice-library"]').click();
   }
   await page.locator('.practice-catalogue a[href="#engineering-workshop"]').click();
   if(course==='dsa'){
    await page.locator('#workshop-content .gallery-catalog [data-gallery-choice="code-lower-bound"]').click();
    await page.locator('.arena-language').selectOption('py');
    await page.locator('.arena-editor').fill('def solve(arr, target):\n    lo, hi = 0, len(arr)\n    while lo < hi:\n        mid = (lo + hi) // 2\n        if arr[mid] < target:\n            lo = mid + 1\n        else:\n            hi = mid\n    return lo\n');
    assert.equal(requests.some(x=>x.endsWith('/python-runtime.js')),false,'Selecting Python waits until execution.');
    if(edition==='light'){
     let release,requested;
     const gate=new Promise(resolve=>release=resolve),seen=new Promise(resolve=>requested=resolve);
     await page.route('**/assets/python-runtime.js',async route=>{requested();await gate;await route.continue();});
     await page.locator('.arena-run').click();await seen;
     await page.locator('.arena-stop').click();release();
     await page.waitForFunction(()=>!!window.CoursePythonRuntime);
     assert.equal(await page.locator('.arena-run').isEnabled(),true);
     assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('dsa-code-arena-v1')||'{}').languagePassed?.py?.['code-lower-bound']||false),false,'Stopping during the lazy load does not record an attempt.');
    }
    await page.locator('.arena-run').click();
    await page.waitForFunction(()=>JSON.parse(localStorage.getItem('dsa-code-arena-v1')||'{}').languagePassed?.py?.['code-lower-bound']===true,null,{timeout:45000});
    assert.equal(await page.locator('.arena-run').isEnabled(),true);
    if(edition==='light')assert.equal(requests.filter(x=>x.endsWith('/python-runtime.js')).length,1,'The loaded runtime is reused.');
   }else{
    await page.locator('#workshop-content').waitFor();
    assert.ok(await page.locator('#workshop-content').innerText());
   }
   await page.locator('.training-nav a[href="#practice-library"]').click();
   await page.locator('.practice-catalogue a[href="#engineering-path"]').click();
   await page.locator('#engineering-path-content .gallery-catalog [data-gallery-choice]').first().click();
   const downloadEvent=page.waitForEvent('download');
   await page.locator('#engineering-path-content [data-eng-download]:visible').click();
   const download=await downloadEvent;await download.saveAs(path.join(tmp,edition+'-project.zip'));
   assert.ok(fs.statSync(path.join(tmp,edition+'-project.zip')).size>1000);
   assert.deepEqual(errors,[]);
   assert.equal(requests.filter(x=>/^https?:/.test(x)&&!x.startsWith(origin+'/')).length,0,'All resources belong to the local course: '+JSON.stringify(requests.filter(x=>/^https?:/.test(x)&&!x.startsWith(origin+'/'))));
   console.log(course+' '+edition+': current-course navigation, full embedded guide, own-course project, offline HTML and project ZIP download passed');
   await ctx.close();
  }
  const localContext=await browser.newContext({viewport:{width:390,height:844},offline:true,acceptDownloads:true});
  await localContext.route('http://local.adguard.org/**',route=>route.abort());
  const localPage=await localContext.newPage(),localErrors=[],localDownloads=[];
  localPage.on('pageerror',e=>localErrors.push(e.message));localPage.on('download',d=>localDownloads.push(d));
  await localPage.goto(pathToFileURL(path.join(root,'index.html')).href);
  const localCourse=await localPage.locator('body').getAttribute('data-course'),offlineLink=localPage.locator('#offline-download');
  assert.equal(await offlineLink.innerText(),'開啟單檔離線版');
  assert.equal(await offlineLink.getAttribute('download'),null);
  assert.equal(await offlineLink.getAttribute('href'),'offline.html');
  await offlineLink.click();
  await localPage.waitForURL(pathToFileURL(path.join(root,'offline.html')).href);
  await localPage.locator('.chapter-directory').waitFor();
  assert.equal(await localPage.locator('[data-offline-download]').isVisible(),false);
  assert.equal(localDownloads.length,0,'The file directory opens its offline edition without promising a download.');
  assert.ok(await localPage.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await localContext.setOffline(false);
  await localPage.goto(origin+'/offline.html');
  assert.equal(await localPage.locator('#offline-download').getAttribute('href'),'');
  await saveOffline(localPage,path.join(tmp,'http-single.html'));
  assert.equal(localDownloads.length,1,'The HTTP single-file edition still downloads normally.');
  assert.deepEqual(localErrors,[]);
  console.log(localCourse+': local directory → single file, hidden self-link and HTTP single-file download passed');
  await localContext.close();
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve));fs.rmSync(tmp,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exit(1);});
