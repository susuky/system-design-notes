'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
(async()=>{
 const root=path.resolve(__dirname,'..'),data=require('../source/principal-data.js'),url=pathToFileURL(path.join(root,'index.html')).href;
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined});
 try{
  for(const width of [320,1440]){
   const context=await browser.newContext({javaScriptEnabled:false,offline:true,viewport:{width,height:900}}),page=await context.newPage();
   await page.goto(url+'#principal-reading');
   assert(await page.locator('#principal-reading').isVisible());
   for(const module of data.modules)assert(await page.locator('#principal-reading-'+module.id).isVisible(),module.id);
   assert.equal(await page.locator('#principal-reading a[download]').count(),3);
   await page.locator('#principal-reading details').evaluateAll(items=>items.forEach(d=>d.open=true));
   assert(!(await page.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+1)),'no-JS reading width '+width);
   console.log(JSON.stringify({width,noJavaScript:true,modules:data.modules.length,projects:3,result:'passed'}));await context.close();
  }
  const context=await browser.newContext({offline:true}),page=await context.newPage();await page.goto(url);await page.waitForFunction(()=>window.CourseTraining);
  assert(!(await page.locator('#principal-reading').isVisible()));
  await page.evaluate(()=>window.dispatchEvent(new Event('beforeprint')));await page.emulateMedia({media:'print'});
  assert(await page.locator('#principal-reading').isVisible());
  assert.equal(await page.locator('#principal-reading details:not([open])').count(),0);
  await page.emulateMedia({media:'screen'});await page.evaluate(()=>window.dispatchEvent(new Event('afterprint')));
  assert(!(await page.locator('#principal-reading').isVisible()));console.log('PASS Principal print contains every lesson, worked example and answer');await context.close();
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
