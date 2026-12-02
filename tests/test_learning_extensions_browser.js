'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
(async()=>{
 const root=path.resolve(__dirname,'..'),course=require('../source/practice-data.js').course;
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined});
 try{for(const width of [320,1440]){
  const context=await browser.newContext({viewport:{width,height:900},offline:true}),page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const base=pathToFileURL(path.join(root,'index.html')).href;
  await page.goto(base+'#chapter-01');
  await page.waitForFunction(()=>window.CourseExtensions&&window.CourseTraining);
  const entries=await page.evaluate(()=>window.CourseExtensions.searchEntries().map(e=>({title:e.title,href:e.href})));
  const candidates=course==='dsa'?entries.slice(0,2):[entries[0],entries.find(e=>e.href.includes('principalCase='))];
  assert(candidates.every(Boolean));
  for(const target of candidates){
   await page.locator('#search-button').click();
   await page.locator('#search-input').fill(target.title);
   const link=page.locator('#search-results a').filter({hasText:target.title}).first();
   await link.waitFor({state:'visible'});
   const href=await link.getAttribute('href');assert(href.includes(course==='dsa'?'transfer=':'principal'));
   await link.click();
   await page.locator(course==='dsa'?'#transfer-lab-content':'#principal-lab-content').waitFor({state:'visible'});
   const navFits=await page.evaluate(()=>{const nav=document.querySelector('.training-nav'),active=nav.querySelector('[aria-current="page"]'),a=active.getBoundingClientRect(),n=nav.getBoundingClientRect();return a.left>=n.left-1&&a.right<=n.right+1;});
   assert(navFits,'the selected advanced navigation item must be visible');
   const expected=new URL(href);
   const verify=async()=>{
    const state=await page.evaluate(()=>window.TransferLab?window.TransferLab.snapshot():window.PrincipalLab.snapshot());
    if(course==='dsa')assert.equal(state.selected,expected.searchParams.get('transfer'));
    else if(expected.searchParams.has('principalCase')){assert.equal(state.tab,'cases');assert.equal(state.caseId,expected.searchParams.get('principalCase'));}
    else{assert.equal(state.tab,'learn');assert.equal(state.moduleId,expected.searchParams.get('principalModule'));}
   };
   await verify();await page.reload();await page.waitForFunction(()=>window.CourseTraining);await verify();
   const fresh=await context.newPage();await fresh.goto(href);await fresh.waitForFunction(()=>window.CourseTraining);
   const state=await fresh.evaluate(()=>window.TransferLab?window.TransferLab.snapshot():window.PrincipalLab.snapshot());
   if(course==='dsa')assert.equal(state.selected,expected.searchParams.get('transfer'));else if(expected.searchParams.has('principalCase'))assert.equal(state.caseId,expected.searchParams.get('principalCase'));else assert.equal(state.moduleId,expected.searchParams.get('principalModule'));
   await fresh.close();
  }
  await page.goto(base+'#learning-progress');await page.locator('#learning-progress').waitFor({state:'visible'});
  assert(!(await page.locator('#learning-progress').textContent()).includes('undefined'));
  assert(!(await page.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+1)));
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({course,width,groups:6,searchAndDeepLinks:true,result:'passed'}));await context.close();
 }}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
