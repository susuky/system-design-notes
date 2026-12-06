'use strict';
const assert=require('node:assert/strict'),path=require('path'),{pathToFileURL}=require('url'),{chromium}=require('playwright');
(async()=>{const b=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});let failures=0;try{
for(const [w,h] of [[320,640],[390,844],[1440,900]]){
const context=await b.newContext({viewport:{width:w,height:h},offline:true,deviceScaleFactor:1});const page=await context.newPage();await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);await page.waitForFunction(()=>!!window.CourseTraining);
assert(await page.locator('#course-home').isVisible(),'first visit starts at reading');
if(await page.locator('#menu-button').isVisible())await page.locator('#menu-button').click();
await page.locator('#sidebar a[href="#learning-hub"]').click();await page.locator('#learning-today').waitFor({state:'visible'});
const btn=page.locator('#training-start'), box=await btn.boundingBox(), height=await page.evaluate(()=>innerHeight), width=await page.evaluate(()=>document.documentElement.scrollWidth);
console.log(JSON.stringify({course:await page.locator('body').getAttribute('data-course'),viewport:[w,h],cta:box,visible:box.y>=0&&box.y+box.height<=height,width}));
try {assert(box.y>=0&&box.y+box.height<=height,'daily CTA must fit the Today viewport');assert(width<=w+1,'document overflow');assert(box.height>=44,'touch target too small');await btn.click();await page.locator('#skill-assessment').waitFor({state:'visible'});await page.waitForFunction(()=>SkillAssessment.snapshot().session?.tasks.length>0);}
catch(e){failures++;console.error(e.message)}
await context.close();
}
}finally{await b.close()}if(failures)process.exitCode=1})().catch(e=>{console.error(e);process.exitCode=1})
