'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const model=require('../source/architecture-workbench.js');
const html=fs.readFileSync(path.join(__dirname,'../offline.html'),'utf8');
const screenshots=process.env.COURSE_SCREENSHOTS||path.join(require('node:os').tmpdir(),'learn-cs-architecture');fs.mkdirSync(screenshots,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'});let groups=0;
 try{
 for(const width of [1280,390]){
  const context=await browser.newContext({viewport:{width,height:900},acceptDownloads:true,timezoneId:'Asia/Taipei'});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('https://sd-architecture.test/**',route=>route.fulfill({contentType:'text/html;charset=utf-8',body:html}));
  await page.goto('https://sd-architecture.test/#engineering-workshop');
   await page.locator('#workshop-content .gallery-catalog [data-gallery-choice="redirect"]').click();
  await page.locator('#ds-scenario').waitFor();
  assert.equal(await page.locator('#ds-scenario').inputValue(),'redirect');groups++;
  await page.locator('[data-ds-jump=architecture]').click();
  await page.locator('[data-aw-tab=run]').click();
  await page.locator('[data-aw-run]').click();
  assert.ok((await page.locator('.aw-verdict').innerText()).includes('可以修正'));groups++;
  for(const id of Object.keys(model.specs)){
   await page.selectOption('#ds-scenario',id);
   await page.locator('.aw-reference summary').click();
   await page.locator('[data-aw-reference]').click();
   await page.locator('[data-aw-tab=run]').click();
   await page.locator('[data-aw-run]').click();
   assert.ok((await page.locator('.aw-verdict').innerText()).includes('通過演練'),id+' reference '+width);groups++;
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,id+' overflow '+width);groups++;
   const saved=await page.evaluate(id=>JSON.parse(localStorage.getItem('sd-design-studio-v1')).drafts[id],id);
   assert.ok(saved.updatedAt>0&&saved.architecture.updatedAt>0);assert.equal(saved.architecture.result.passed,true);groups++;
   const expectedLoad=model.specs[id].rps;
   assert.equal(saved.architecture.rps,expectedLoad,id+' stated workload');assert.equal(saved.architecture.rateUnit,model.specs[id].unit);assert.ok((await page.locator('.aw-frame').innerText()).includes(model.specs[id].unit));assert.equal(saved.architecture.workloadVersion,2);assert.ok((await page.locator('.aw-heading').innerText()).includes('題面'));assert.ok((await page.locator('.aw-workload-basis').innerText()).length>40);groups++;
   const readFrame=()=>page.locator('.aw-frame dl').evaluate(dl=>Object.fromEntries([...dl.children].map(row=>[row.querySelector('dt').textContent,row.querySelector('dd').textContent])));
   const number=text=>Number(text.replace(/,/g,''));
   const normalFrame=await readFrame();assert.ok(Math.abs(number(normalFrame['進入 '+model.specs[id].unit])-expectedLoad)<.01,id+' normal displayed input');
   await page.locator('[data-aw-time]').fill('80');const failureFrame=await readFrame();
   assert.ok(Math.abs(number(failureFrame['進入 '+model.specs[id].unit])-expectedLoad*model.specs[id].peak)<.01,id+' fault displayed input');
   assert.ok(failureFrame['事件'].includes('一個區域失效'),id+' actual region event');
   assert.ok(number(failureFrame['容量 '+model.specs[id].unit])>0,id+' surviving processing capacity');
   assert.equal(saved.architecture.result.summary.completed,saved.architecture.result.summary.offered,id+' completed unique work');
   assert.equal(saved.architecture.result.summary.lost,0,id+' no lost reference workload');groups++;
   if(id==='training'){
    const trainingDownload=page.waitForEvent('download');await page.locator('[data-aw-export]').click();const file=await trainingDownload;const report=JSON.parse(fs.readFileSync(await file.path(),'utf8'));
    assert.equal(report.workload.rateUnit,'tokens/s');assert.equal(report.workload.quantityUnit,'tokens');assert.equal(report.evaluation.run.quantityUnit,'tokens');assert.equal(report.architecture.nodes.find(n=>n.type==='worker').capacityUnit,'tokens/s');assert.equal(report.architecture.nodes.find(n=>n.type==='database').capacityUnit,'metadata ops/s');
    assert.ok((await page.locator('[data-aw-setting=queueLimit]').locator('..').innerText()).includes('tokens'));groups++;
    await page.locator('[data-aw-tab=graph]').click();assert.ok((await page.locator('.aw-svg-detail').allTextContents()).filter(t=>!t.startsWith('database')).every(t=>t.includes('tokens/s')));await page.locator('.aw-diagram').screenshot({path:path.join(screenshots,'sd-training-tokens-diagram-'+width+'.png')});await page.locator('[data-aw-tab=run]').click();
   }
   if(['redirect','llm','training'].includes(id)){await page.locator('.aw-workload-basis').scrollIntoViewIfNeeded();await page.screenshot({path:path.join(screenshots,'sd-'+id+'-workload-'+width+'.png'),fullPage:false});}


  }
  await page.selectOption('#ds-scenario','redirect');await page.locator('[data-aw-tab=run]').click();await page.locator('[data-aw-setting=rps]').fill('120');await page.locator('[data-aw-run]').click();assert.ok((await page.locator('.aw-checks .is-revise').allTextContents()).some(t=>t.includes('題面工作量')));groups++;
  await page.selectOption('#ds-scenario','orders');
  await page.locator('[data-aw-tab=contract]').click();
  await page.locator('[data-aw-policy=idempotent]').uncheck();
  await page.locator('[data-aw-decisions]').fill('本次設計以最老事件年齡驗證恢復，保留另一個方案比較。');
  await page.locator('[data-aw-tab=run]').click();
  await page.locator('[data-aw-run]').click();
  assert.ok((await page.locator('.aw-checks').innerText()).includes('30 次重複副作用'));groups++;
  await page.locator('[data-aw-time]').fill('104');
  assert.ok((await page.locator('.aw-frame').innerText()).includes('30'));groups++;
  await page.reload();await page.locator('[data-aw-tab=contract]').click();
  assert.equal(await page.locator('[data-aw-policy=idempotent]').isChecked(),false);
  assert.ok((await page.locator('[data-aw-decisions]').inputValue()).includes('最老事件年齡'));groups++;
  await page.locator('[data-aw-policy=idempotent]').check();
  await page.locator('[data-aw-tab=graph]').click();
  await page.locator('.aw-add-node input[name=label]').fill('候選快取');
  await page.locator('.aw-add-node select[name=type]').selectOption('cache');
  await page.locator('.aw-add-node button').click();
  assert.equal(await page.locator('[data-aw-remove-node=cache-1]').count(),1);groups++;
  await page.locator('.aw-add-edge select[name=from]').selectOption('api');
  await page.locator('.aw-add-edge select[name=to]').selectOption('cache-1');
  await page.locator('.aw-add-edge button').click();
  assert.ok((await page.locator('.aw-edge-list').innerText()).includes('api → cache-1'));groups++;
  await page.locator('[data-aw-remove-edge="0"]').click();
  const disconnectedGraph=await page.locator('.aw-diagram svg').evaluate(svg=>{
   const boxes=Array.from(svg.querySelectorAll('g')).map(g=>{const r=g.querySelector('rect');return {type:g.querySelector('.aw-svg-detail').textContent.split(' · ')[0],x:+r.getAttribute('x'),y:+r.getAttribute('y'),w:+r.getAttribute('width'),h:+r.getAttribute('height')};});
   const hidden=[];for(const path of svg.querySelectorAll(':scope > path')){const length=path.getTotalLength();for(let i=1;i<80;i++){const p=path.getPointAtLength(length*i/80);if(boxes.some(b=>p.x>b.x+2&&p.x<b.x+b.w-2&&p.y>b.y+2&&p.y<b.y+b.h-2)){hidden.push(path.getAttribute('d'));break;}}}
   return {levels:Object.fromEntries(boxes.map(b=>[b.type,b.y])),hidden,diagramHeight:svg.getBoundingClientRect().height,wrapperHeight:svg.closest('.aw-diagram-wrap').getBoundingClientRect().height};
  });
  assert.ok(disconnectedGraph.levels.api<disconnectedGraph.levels.queue&&disconnectedGraph.levels.queue<disconnectedGraph.levels.worker&&disconnectedGraph.levels.worker<disconnectedGraph.levels.database,'disconnected service chain remains legible '+width);
  assert.deepEqual(disconnectedGraph.hidden,[],'edges remain outside node boxes '+width);assert.ok(disconnectedGraph.wrapperHeight>=disconnectedGraph.diagramHeight-1,'whole architecture uses page scroll '+width);groups++;

  await page.locator('[data-aw-tab=run]').click();await page.locator('[data-aw-run]').click();
  assert.ok((await page.locator('.aw-checks .is-revise').allTextContents()).some(t=>t.includes('請求走到結果')));groups++;
  const downloadPromise=page.waitForEvent('download');
  await page.locator('[data-aw-export]').click();const download=await downloadPromise;
  const exported=JSON.parse(fs.readFileSync(await download.path(),'utf8'));
  assert.equal(exported.scenario,'orders');assert.equal(exported.evaluation.passed,false);assert.ok(exported.architecture.decisions.includes('最老事件年齡'));groups++;
  await page.locator('[data-aw-tab=contract]').click();await page.locator('[data-aw-contract=api]').fill('{');
  await page.locator('[data-aw-tab=run]').click();await page.locator('[data-aw-run]').click();
  assert.ok((await page.locator('.aw-checks .is-revise').allTextContents()).some(t=>t.includes('API 契約')));groups++;
  await page.locator('[data-aw-tab=graph]').click();await page.locator('.aw-diagram').scrollIntoViewIfNeeded();await page.screenshot({path:path.join(screenshots,'sd-open-architecture-'+width+'.png'),fullPage:false});await page.locator('.aw-diagram').screenshot({path:path.join(screenshots,'sd-architecture-diagram-'+width+'.png')});
  await page.locator('[data-aw-tab=run]').click();await page.screenshot({path:path.join(screenshots,'sd-failure-replay-'+width+'.png'),fullPage:false});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'final overflow '+width);assert.deepEqual(errors,[]);groups++;
  await context.close();
 }
 const context=await browser.newContext();const page=await context.newPage();await page.route('https://sd-architecture.test/**',r=>r.fulfill({contentType:'text/html',body:html}));await page.goto('https://sd-architecture.test/?scenario=rag#engineering-workshop');assert.equal(await page.locator('#ds-scenario').inputValue(),'rag');groups++;await context.close();
 const legacyContext=await browser.newContext({viewport:{width:390,height:900}});const legacy=await legacyContext.newPage();await legacy.route('https://sd-architecture.test/**',r=>r.fulfill({contentType:'text/html;charset=utf-8',body:html}));await legacy.goto('https://sd-architecture.test/#engineering-workshop');
 await legacy.evaluate(()=>{const all=JSON.parse(localStorage.getItem('sd-design-studio-v1'));const a=ArchitectureWorkbench.initial('redirect',true);delete a.workloadVersion;a.rps=120;a.decisions='保留舊設計決策';for(const n of a.nodes){n.capacity=n.type==='client'?5000:300;n.replicas=n.type==='client'?1:6;n.domains=n.type==='client'?1:3;}a.result={passed:true};all.drafts.redirect.architecture=a;localStorage.setItem('sd-design-studio-v1',JSON.stringify(all));});
 await legacy.reload();await legacy.locator('#workshop-content .gallery-catalog [data-gallery-choice="redirect"]').click();await legacy.locator('[data-aw-tab=run]').click();assert.equal(await legacy.locator('[data-aw-setting=rps]').inputValue(),'6000');await legacy.locator('[data-aw-run]').click();assert.ok((await legacy.locator('.aw-checks .is-revise').allTextContents()).some(t=>t.includes('120 秒請求')));await legacy.locator('[data-aw-tab=contract]').click();assert.equal(await legacy.locator('[data-aw-decisions]').inputValue(),'保留舊設計決策');groups++;await legacyContext.close();
 console.log(JSON.stringify({groups,viewports:[1280,390],scenarios:Object.keys(model.specs).length,errors:0,screenshots}));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
