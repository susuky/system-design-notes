'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const artifactDir=process.env.COURSE_TEST_ARTIFACT_DIR||process.env.UX_ARTIFACT_DIR||path.join(require('node:os').tmpdir(),'learn-cs-ux-review');
const contrast=(a,b)=>{const lum=c=>{const rgb=c.match(/[\d.]+/g).slice(0,3).map(Number).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4});return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722};const x=lum(a),y=lum(b);return(Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
(async()=>{
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
let cases=0;
try {
  if(artifactDir)fs.mkdirSync(artifactDir,{recursive:true});
  for(const [width,height] of [[320,640],[390,844],[1440,900]])for(const theme of ['light','dark']){
    const context=await browser.newContext({viewport:{width,height},offline:true,deviceScaleFactor:1});
    const page=await context.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
    await page.waitForFunction(()=>!!window.CourseTraining);
    await page.locator('#theme-select').selectOption(theme);
    const course=await page.locator('body').getAttribute('data-course');
    const capture=async step=>{if(artifactDir)await page.screenshot({path:path.join(artifactDir,course+'-'+width+'-'+theme+'-'+step+'.jpg'),quality:85})};
    const fits=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'horizontal page overflow');
    assert.equal(await page.locator('#course-home').isVisible(),true,'first visit opens reading');
    const reading=page.locator('#resume-link'),readingBox=await reading.boundingBox();
    assert(readingBox&&readingBox.y>=64&&readingBox.y+readingBox.height<=height,'reading action fits the first viewport');
    assert(readingBox.height>=44,'reading touch target');
    const readingColors=await reading.evaluate(el=>({foreground:getComputedStyle(el).color,background:getComputedStyle(el).backgroundColor}));
    assert(contrast(readingColors.foreground,readingColors.background)>=4.5,'reading action text contrast');
    await fits();await capture('home');
    if(await page.locator('#menu-button').isVisible())await page.locator('#menu-button').click();
    await page.locator('#sidebar a[href="#learning-hub"]').click();
    await page.locator('#learning-today').waitFor({state:'visible'});
    const start=page.locator('#training-start'),startBox=await start.boundingBox();
    assert(startBox.y>=64&&startBox.y+startBox.height<=height,'daily action must fit the first viewport');
    assert(startBox.height>=44,'daily touch target');
    assert.equal(await page.locator('#hero-training-start').count(),0,'duplicate hero training action');
    const nav=await page.locator('.training-nav a').evaluateAll(links=>links.map(a=>({text:a.textContent,rect:a.getBoundingClientRect().toJSON()})));
    for(const item of nav){assert(item.rect.x>=0&&item.rect.right<=width&&item.rect.height>=44,'training destination visible and touchable: '+item.text);}
    for(const hash of ['#engineering-path','#engineering-workshop','#transfer-lab','#principal-lab']){
      assert.equal(await page.locator('.sidebar-links a[href="'+hash+'"]').count(),0,'duplicate training navigation '+hash);
    }
    await fits();await capture('today');
    await start.focus();
    assert(await start.evaluate(el=>parseFloat(getComputedStyle(el).outlineWidth)>=2),'keyboard focus must be visible');
    await start.press('Enter');
    await page.locator('#skill-assessment').waitFor({state:'visible'});
    await page.locator('.training-nav a[href="#learning-path"]').click();
    await page.locator('#learning-path').waitFor({state:'visible'});
    await page.locator('.training-nav a[href="#practice-library"]').click();
    await page.locator('.practice-catalogue a[href="#engineering-path"]').click();
    await page.locator('#engineering-path').waitFor({state:'visible'});
    assert(await page.locator('#engineering-path .gallery-catalog [data-gallery-choice]').count()>=3,'engineering projects remain discoverable');
    await page.locator('.training-nav a[href="#learning-hub"]').click();
    await page.locator('#training-start').waitFor({state:'visible'});
    await page.locator('.brand').click();
    await page.locator('.course-overview').waitFor({state:'visible'});
    assert.equal(await page.locator('#learning-hub').isVisible(),false,'course map must lead directly to chapters');
    assert(await page.locator('.chapter-map .map-content').evaluateAll(cards=>cards.every(card=>{const title=card.querySelector('strong').getBoundingClientRect(),summary=card.querySelector('.map-summary')?.getBoundingClientRect();return !title.width||!summary||summary.top>=title.bottom-1;})),'chapter descriptions must sit below their titles');
    await fits();await capture('map');
    const firstId=await page.evaluate(()=>JSON.parse(document.getElementById('course-meta').textContent)[0].topics[0].id);
    await page.locator('.hero-actions a.button[href="#chapter-01"]').click();
    await page.locator('#chapter-01 [data-gallery-topic]').first().click();
    await page.waitForFunction(id=>document.querySelector('.lesson-unit:not([hidden])')?.dataset.lesson===id,firstId);
    await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
    await page.waitForTimeout(100);
    const geometry=await page.evaluate(()=>{
      const rect=s=>document.querySelector(s).getBoundingClientRect().toJSON();
      return {tools:rect('.reader-tools'),steps:rect('#unit-steps'),title:rect('.lesson-unit:not([hidden]) > h3'),buttons:[...document.querySelectorAll('.reader-tool-buttons button')].map(el=>({name:el.textContent,...el.getBoundingClientRect().toJSON()}))};
    });
    if(await page.locator('#unit-steps').isVisible()){
      assert(geometry.steps.top>=geometry.tools.bottom-1,'unit progress strip covered by reader toolbar');
      assert(geometry.title.top>=geometry.steps.bottom,'title must follow unit navigation');
    }else{
      assert(width>650,'mobile unit navigation must be visible');
      assert(geometry.title.top>=geometry.tools.bottom,'reader title must follow the toolbar');
      assert(await page.locator('#next-chapter').isVisible(),'desktop has direct next-unit navigation');
    }
    for(const b of geometry.buttons)assert(b.width>=44&&b.height>=44,'reader touch target '+b.name);
    await fits();await capture('reader');
    const next=await page.locator('#unit-steps').isVisible()?page.locator('#unit-steps a').nth(1):page.locator('#next-chapter'),nextHash=await next.getAttribute('href');
    await next.click();await page.waitForFunction(hash=>location.hash===hash,nextHash);
    await page.locator('#bookmark-button').click();
    assert.equal(await page.locator('#bookmark-button').getAttribute('aria-pressed'),'true');
    await page.locator('#complete-button').click();
    assert.equal(await page.locator('#complete-button').getAttribute('aria-pressed'),'true');
    await page.locator('button[data-reading-view="chapter"]').click();
    const keepId=await page.evaluate(()=>JSON.parse(document.getElementById('course-meta').textContent)[0].topics[2].id);
    await page.locator('#'+keepId).evaluate(el=>el.scrollIntoView({block:'start'}));
    const unitButton=await page.locator('button[data-reading-view="unit"]').boundingBox();
    await page.mouse.click(unitButton.x+unitButton.width/2,unitButton.y+unitButton.height/2);
    await page.waitForFunction(id=>document.querySelector('.lesson-unit:not([hidden])')?.dataset.lesson===id,keepId);
    if(width<=650){
      for(const s of ['#menu-button','#search-button','#theme-select']){
        const box=await page.locator(s).boundingBox();assert(box.height>=44,'top bar touch target '+s);
      }
      await page.locator('#menu-button').click();
      await page.locator('.sidebar-links a[href="#learning-hub"]').click();
      assert.equal(await page.locator('#menu-button').getAttribute('aria-expanded'),'false','drawer closes after navigation');
    }
    assert.deepEqual(errors,[],'browser exceptions');
    console.log(JSON.stringify({course,viewport:[width,height],theme,checks:'daily action, visible navigation, keyboard, real practice/engineering/reader flow, unobscured strip, 44px controls, contrast, drawer',reader:geometry}));
    cases++;await context.close();
  }
}finally{await browser.close();}
console.log('UX review: '+cases+' desktop/mobile/theme flows passed.');
})().catch(e=>{console.error(e);process.exitCode=1});
