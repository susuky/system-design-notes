'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const A=require('../source/advanced-visuals.js');
const root=path.resolve(__dirname,'..');
const output=process.env.SCREENSHOT_DIR||path.join(os.tmpdir(),'learn-cs-advanced-visuals');
fs.mkdirSync(output,{recursive:true});
const fixture=process.argv.includes('--fixture');
let fixtureDir;
let base=process.env.COURSE_URL||pathToFileURL(process.env.COURSE_ENTRY||path.join(root,'index.html')).href;
if(fixture){
  fixtureDir=fs.mkdtempSync(path.join(os.tmpdir(),'advanced-visuals-fixture-'));
  const css=fs.readFileSync(path.join(root,'source/styles.css'),'utf8')+fs.readFileSync(path.join(root,'source/advanced-visuals.css'),'utf8');
  const chapters=Array.from({length:8},(_,i)=>fs.readFileSync(path.join(root,'chapters',String(i+17)+'.html'),'utf8')).join('\n');
  const html='<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+css+' body{max-width:960px;margin:auto;padding:24px} .chapter{display:block!important} @media(max-width:600px){body{padding:14px}}</style><body>'+chapters+'<script>'+fs.readFileSync(path.join(root,'source/advanced-visuals.js'),'utf8')+'</script><script>AdvancedVisuals.mount(document)</script></body></html>';
  const file=path.join(fixtureDir,'index.html');fs.writeFileSync(file,html);base=pathToFileURL(file).href;
}
const cases={
  'feature-time':{values:{replay:'4',rule:'event'},guess:'1',answer:'結果為 2 筆'},
  parallelism:{values:{mode:'dp'},guess:'10',answer:'80 GB'},
  pipeline:{values:{microbatches:'8'},guess:'50',answer:'72.7%'},
  tokens:{values:{tokens:'1'},guess:'630',answer:'單 token，無間隔'},
  pages:{values:{action:'cancel-a'},guess:'1',answer:'P2 還有 1 個引用'},
  retrieval:{values:{budget:'1500'},guess:'2',answer:'A、E'},
  refund:{values:{action:'new'},guess:'1',answer:'退款'},
  paired:{values:{slice:'risk'},guess:'5',answer:'-15 pp'},
  fanout:{values:{shards:'10'},guess:'99',answer:'90.4%'},
  architecture:{values:{scenario:'acl'},guess:'serve',answer:'這次由原文授權處理'}
};
async function geometry(panel,label){
  const svg=panel.locator('.av-plot svg:visible');
  assert.equal(await svg.count(),1,label+' visible SVG');
  assert(await svg.locator('title').textContent(),label+' accessible title');
  assert(await svg.locator('desc').textContent(),label+' accessible description');
  const frame=await svg.evaluate(svg=>{const bounds=svg.getBoundingClientRect(),plot=svg.closest('.av-plot').getBoundingClientRect();return {fits:bounds.left>=plot.left-1&&bounds.right<=plot.right+1,background:getComputedStyle(svg).backgroundColor};});
  assert.equal(frame.fits,true,label+' SVG itself fits its plot');
  assert.equal(frame.background,'rgba(0, 0, 0, 0)',label+' SVG inherits the course theme');
  const outside=await svg.evaluate(svg=>{
    const box=svg.getBoundingClientRect();
    return [...svg.querySelectorAll('text')].map(t=>({text:t.textContent,b:t.getBoundingClientRect()})).filter(({b})=>b.left<box.left-1||b.right>box.right+1||b.top<box.top-1||b.bottom>box.bottom+1).map(({text,b})=>({text,left:b.left-box.left,right:b.right-box.left,width:box.width}));
  });
  assert.deepEqual(outside,[],label+' text fits SVG');
}
async function fields(panel,values){
  for(const [name,value]of Object.entries(values)){
    const input=panel.locator('[name="'+name+'"]');
    if(await input.evaluate(el=>el.tagName)==='SELECT')await input.selectOption(value);else await input.fill(value);
  }
}
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined});let groups=0;
  try{
    for(const width of [1440,390,320]){
      const context=await browser.newContext({viewport:{width,height:900},offline:true,reducedMotion:'reduce'}),page=await context.newPage(),errors=[];
      page.on('pageerror',error=>errors.push(error.message));
      await page.goto(base+'#chapter-17');
      await page.waitForFunction(()=>window.AdvancedVisuals&&document.querySelector('[data-av-mounted]'));
      for(const [key,def]of Object.entries(A.definitions)){
        if(!fixture){
          const lesson=await page.locator('#av-'+key).evaluate(panel=>panel.closest('.lesson-unit')?.dataset.lesson);
          assert(lesson,key+' belongs to a readable lesson');
          await page.goto(base+'#'+lesson);
        }
        const panel=page.locator('#av-'+key);await panel.waitFor({state:'visible'});await panel.scrollIntoViewIfNeeded();
        await page.waitForFunction(key=>document.querySelector('#av-'+key+' .av-plot').querySelectorAll('svg').length===1,key);
        await geometry(panel,key+' default '+width);
        if(width!==390&&['parallelism','tokens','pages','architecture'].includes(key))await panel.screenshot({path:path.join(output,`advanced-${key}-${width}-initial.png`)});
        const c=cases[key];await fields(panel,c.values);
        const prediction=panel.locator('[name=prediction]');
        if(def.predictionOptions)await prediction.selectOption(c.guess);else await prediction.fill(c.guess);
        await panel.locator('.av-submit').click();
        await panel.locator('.av-feedback').waitFor({state:'visible'});
        assert((await panel.locator('.av-feedback').innerText()).includes(c.answer),key+' computed feedback');
        await geometry(panel,key+' changed '+width);
        if(key==='pages'){
          await fields(panel,{action:'cancel-b'});await panel.locator('.av-submit').click();
          assert((await panel.locator('.av-feedback').innerText()).includes('P2 還有 0 個引用'));
          assert((await panel.locator('.av-plot desc').textContent()).includes('共0個實體block'));
        }
        if(key==='refund')assert((await panel.locator('.av-feedback').innerText()).includes('2 筆'));
        const controls=await panel.locator('button,input,select').evaluateAll(nodes=>nodes.map(node=>({tag:node.tagName,h:node.getBoundingClientRect().height})));
        assert.ok(controls.every(control=>control.h>=43.5),key+' touch target '+JSON.stringify(controls));
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),key+' page width');
        if(width!==390)await panel.screenshot({path:path.join(output,`advanced-${key}-${width}.png`)});
        await page.evaluate(()=>{document.documentElement.dataset.theme='dark';});await geometry(panel,key+' dark '+width);
        if(width===390&&['parallelism','tokens','pages','architecture'].includes(key))await panel.screenshot({path:path.join(output,`advanced-${key}-${width}-dark.png`)});
        await page.evaluate(()=>{document.documentElement.dataset.theme='light';});
        await panel.locator('.av-reset').click();assert.equal(await panel.locator('.av-feedback').isVisible(),false);await geometry(panel,key+' reset '+width);
        groups++;console.log('PASS',width,key,'prediction / result / reset / geometry');
      }
      assert.deepEqual(errors,[],'page errors');await context.close();
    }
    for(const width of [1440,320]){
      const context=await browser.newContext({viewport:{width,height:900},javaScriptEnabled:false,offline:true}),page=await context.newPage();
      await page.goto(base+'#chapter-17');
      for(const key of Object.keys(A.definitions)){
        const panel=page.locator('#av-'+key);await panel.scrollIntoViewIfNeeded();await geometry(panel,'no JS '+key+' '+width);
        await panel.locator('.av-worked>summary').click();assert(await panel.locator('.av-worked>p').isVisible());
      }
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no JS page width');
      groups++;console.log('PASS',width,'all ten no-JS figures and worked answers');await context.close();
    }
    console.log(groups+' advanced visualization browser groups passed; screenshots '+output);
  }finally{await browser.close();if(fixtureDir)fs.rmSync(fixtureDir,{recursive:true,force:true});}
})().catch(error=>{console.error(error);process.exitCode=1;});
