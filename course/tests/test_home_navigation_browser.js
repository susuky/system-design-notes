/* Regression for the first-visit reading path and the practice directory. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {pathToFileURL,fileURLToPath} = require('node:url');
const path = require('node:path');
const {chromium} = require('playwright');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 const url=pathToFileURL(path.resolve(process.argv[2]||'index.html')).href;
 try{
  for(const width of [1440,390,320]){
   const context=await browser.newContext({viewport:{width,height:900},offline:true});
   const page=await context.newPage(), errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.goto(url);
   const course=await page.locator('body').getAttribute('data-course');
   assert.equal(await page.locator('#learning-hub').isVisible(),false,'The first visit starts at the reading directory.');
   assert.equal(await page.locator('.chapter-map a').first().getAttribute('href'),'#chapter-01','Foundation chapters precede advanced material.');
   assert.equal(await page.locator('.hero-actions .button:visible').count(),1);
   await page.locator('#resume-link').click();
   await page.locator('#reader:visible').waitFor();
   assert.ok(await page.locator('#chapter-01 [data-chapter-gallery]').isVisible());
   assert.equal(await page.locator('#chapter-01 > .lesson-unit:visible').count(),0,'Chapter entry shows its visual unit choices.');
   await page.locator('#chapter-01 [data-gallery-topic]').first().click();
   await page.locator('#chapter-01 > .lesson-unit:visible').first().waitFor({state:'visible'});
   await page.locator('.brand').click();
   assert.match(await page.locator('#resume-link').innerText(),/繼續.*閱讀/);
   await page.locator('.chapter-directory a[href="#practice-library"]').click();
   await page.locator('#practice-library:visible').waitFor();
   assert.equal(await page.locator('.training-nav a').count(),4);
   const targets=await page.locator('.practice-catalogue a[href^="#"]').evaluateAll(xs=>xs.map(x=>x.hash));
   for(const target of targets){
    await page.locator('.practice-catalogue a[href="'+target+'"]').click();
    await page.waitForFunction(id=>!!document.querySelector(id)&&document.querySelector(id).getClientRects().length, target);
    await page.goto(url+'#practice-library');
   }
   const leadership=page.locator('.practice-catalogue [data-leadership-practice]');
   assert.equal(await leadership.count(),1,'One direct leadership entry is enough.');
   assert.equal(await leadership.locator('xpath=ancestor::section[1]/h3').innerText(),'進階');
   assert.match(await leadership.innerText(),/領導力獨練/);
   const leadershipURL=new URL(await leadership.getAttribute('href'),page.url());
   assert.equal(leadershipURL.searchParams.get('project'),'capstone-principal-leadership');
   assert.equal(leadershipURL.searchParams.get('projectTab'),'build');
   assert.equal(leadershipURL.searchParams.get('projectStep'),'listen');
   assert.equal(leadershipURL.hash,'#engineering-path');
   assert.equal(leadershipURL.pathname,new URL(course==='dsa'?'../system-design-notes/index.html':url,url).pathname);
   if(course==='dsa'&&!fs.existsSync(fileURLToPath(leadershipURL))){
    console.log('SKIP DSA → SD rendered destination: this checkout does not include the sibling SD course.');
   }else{
    await leadership.click();
    await page.locator('[data-eng-checkpoint="listen"] .lead-studio').waitFor({state:'visible'});
    assert.equal(await page.locator('body').getAttribute('data-course'),'sd');
    const field=page.locator('[data-eng-checkpoint="listen"] [data-lead-field="message"]');
    assert.ok(await field.isVisible(),'The direct link opens the first solo exercise.');
    await field.fill('先請對方說明上次採用平台時付出了哪些維運成本。');
    await page.reload();
    assert.equal(await field.inputValue(),'先請對方說明上次採用平台時付出了哪些維運成本。');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    console.log(course+' '+width+'px: direct leadership entry and saved draft passed');
   }
   await page.goto(url+'#practice-library');
   await page.locator('.training-nav a[href="#learning-hub"]').click();
   await page.locator('#training-minutes').selectOption('5');
   await page.locator('#training-start').click();
   await page.locator('#skill-assessment:visible [data-sa-form]').waitFor();
   assert.equal(new URL(page.url()).hash,'#skill-assessment','A fresh five-minute daily plan starts the promised diagnosis.');
   assert.equal(await page.locator('#skill-assessment-content').evaluate(el=>el.classList.contains('gallery-browsing')),false);
   await page.locator('[data-sa-end]').click();
   await page.goto(url+'#practice-library');
   await page.locator('.practice-catalogue a[href="#practice-session"]').click();
   await page.locator('#practice-content .gallery-catalog [data-gallery-choice]').first().click();
   await page.locator('#practice-session:visible').waitFor();
   await page.locator('#practice-content form').waitFor();
   await page.locator('#practice-pause').click();
   await page.locator('.brand').click();
   if(width<900){
    await page.locator('#menu-button').click();
    assert.equal(await page.locator('#sidebar').getAttribute('role'),'dialog');
    await page.locator('#sidebar a[href="#practice-library"]').click();
    assert.equal(await page.locator('#menu-button').getAttribute('aria-expanded'),'false');
    assert.equal(await page.locator('#drawer-backdrop').isVisible(),false);
   }
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'No page-wide horizontal overflow.');
   assert.deepEqual(errors,[]);
   console.log(course+' '+width+'px: first reading, resume, '+targets.length+' destinations, practice and mobile menu passed');
   await context.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
