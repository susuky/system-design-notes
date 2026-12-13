'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),course=require('../source/practice-data.js').course;
const output=process.env.COURSE_TEST_ARTIFACT_DIR||path.join(os.tmpdir(),'course-capstone-visuals-'+course);fs.mkdirSync(output,{recursive:true});
const projects=course==='dsa'?['autograd-engine','mixed-systems']:['inference-engine','parallel-training','post-training','principal-strategy','reliable-worker','research-reproduction','research-stack'];
const entry=process.env.COURSE_ENTRY||'index.html';
assert(['index.html','offline.html'].includes(entry),'COURSE_ENTRY must name a built course entry');
const base=process.env.COURSE_BASE_URL?new URL(path.basename(root)+'/'+entry,process.env.COURSE_BASE_URL.replace(/\/?$/,'/')).href:pathToFileURL(path.join(root,entry)).href;
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));let checks=0;
 const check=async(name,fn)=>{await fn();checks++;console.log('PASS '+name);};
 const open=async id=>{const url=new URL(base);url.searchParams.set('project','capstone-'+id);url.searchParams.set('projectTab','learn');url.hash='engineering-path';await page.goto(url.href);await page.locator('.eng-lesson:not([id]) .cv-scene').first().waitFor({state:'visible'});};
 const model=kind=>page.locator('.eng-lesson:not([id]) [data-cv-model="'+kind+'"]');
 const measure=async scope=>scope.evaluate(host=>{
   const clipped=[],references=[];let minText=100;
   for(const svg of host.querySelectorAll('.cv-scene svg')){
     const v=svg.viewBox.baseVal,rect=svg.getBoundingClientRect(),scale=rect.width/v.width;
     if(rect.width>svg.closest('figure').clientWidth+1)clipped.push({reason:'SVG wider than its visible figure',width:rect.width,available:svg.closest('figure').clientWidth});
     for(const el of svg.querySelectorAll('text')){const b=el.getBBox();if(b.x<-.6||b.y<-.6||b.x+b.width>v.width+.6||b.y+b.height>v.height+.6)clipped.push({text:el.textContent,x:b.x,y:b.y,w:b.width,h:b.height});minText=Math.min(minText,parseFloat(getComputedStyle(el).fontSize)*scale);}
     for(const id of (svg.getAttribute('aria-labelledby')||'').split(/\s+/).filter(Boolean))if(!svg.contains(document.getElementById(id)))references.push(id);
     for(const el of svg.querySelectorAll('path[marker-end]'))if((el.getAttribute('d').match(/[Mm]/g)||[]).length>1)references.push('multiple directed branches share one end marker');
     for(const el of svg.querySelectorAll('[marker-end]')){const id=el.getAttribute('marker-end').match(/url\(#([^)]+)\)/)?.[1];if(id&&!svg.querySelector('[id="'+id+'"]'))references.push(id);}
   }
   return {clipped,references,minText,figures:host.querySelectorAll('.cv-scene svg').length,overflow:document.documentElement.scrollWidth>innerWidth+1};
 });
 try{
  for(const project of projects)await check(project+' worked diagrams remain readable at desktop and narrow phone widths',async()=>{
    await open(project);
    for(const width of [1440,390,320]){
      await page.setViewportSize({width,height:900});const host=page.locator('.eng-lesson:not([id])');const m=await measure(host);
      assert(m.figures>=2,project);assert.deepEqual(m.clipped,[],project+' clipped labels');assert.deepEqual(m.references,[],project+' local SVG references');assert.equal(m.overflow,false,project+' page overflow');assert(m.minText>=11,project+' minimum diagram text '+m.minText);
      if(project==='research-reproduction'){const marks=await host.locator('circle[data-cv-seed]').evaluateAll(nodes=>nodes.map(n=>({delta:+n.dataset.cvDelta,x:+n.getAttribute('cx'),end:+n.previousElementSibling.getAttribute('x2')})));assert.equal(marks.length,5);for(const mark of marks){assert(Math.abs(mark.x-(118+1400*mark.delta))<.001);assert.equal(mark.end,mark.x,'seed stem must reach its data point');}}
      const reveal=host.locator('.cv-reveal').first();await reveal.locator('summary').focus();await page.keyboard.press('Enter');assert.equal(await reveal.getAttribute('open'),'');await page.keyboard.press('Enter');assert.equal(await reveal.getAttribute('open'),null);
      if(width!==320){const scene=host.locator('.cv-scene').first();await scene.screenshot({path:path.join(output,project+'-'+width+'.jpg'),type:'jpeg',quality:82});}
    }
  });
  if(course==='dsa'){
    await check('chapter 25 connects the four existing labs to visible worked states',async()=>{
      const topics=['c25-bpe','c25-vector','c25-softmax','c25-schedule'];
      for(const [i,topic]of topics.entries()){
        await page.goto(base+'#'+topic);const host=page.locator('#chapter-25 [data-lesson="'+topic+'"]');await host.waitFor({state:'visible'});
        for(const width of [1440,390,320]){
          await page.setViewportSize({width,height:900});const m=await measure(host);
          assert.equal(m.figures,1,topic);assert.deepEqual(m.clipped,[],topic);assert.deepEqual(m.references,[],topic);assert.equal(m.overflow,false,topic);assert(m.minText>=11,topic+' minimum diagram text '+m.minText);assert.equal(await host.locator('.topic-lab').count(),1);
          if(width!==320)await host.locator('.cv-scene').screenshot({path:path.join(output,'chapter25-'+i+'-'+width+'.jpg'),type:'jpeg',quality:82});
        }
      }
      assert.equal(await page.locator('#chapter-25 .cv-scene svg').count(),4);assert.equal(await page.locator('#chapter-25 .topic-lab').count(),4);
    });
    await check('shared-node backward advances, changes inputs and resets through keyboard controls',async()=>{
      await open('autograd-engine');const scene=model('gradient');await scene.locator('select[name=x]').selectOption('4');
      const next=scene.locator('[data-cv-step="1"]');await next.focus();for(let i=0;i<3;i++)await page.keyboard.press('Enter');
      assert.match(await scene.locator('[data-cv-result]').textContent(),/dz\/dx=56/);assert.equal(await scene.locator('[data-cv-value=dx]').textContent(),'56');assert.equal(await next.isDisabled(),true);
      await scene.locator('[data-cv-reset]').click();assert.equal(await scene.locator('select[name=x]').inputValue(),'3');assert.equal(await scene.locator('select[name=step]').inputValue(),'0');assert.equal(await scene.locator('[data-cv-value=dx]').textContent(),'—');
    });
  }else{
    await check('KV lifecycle reuses partial pages and returns only cancelled ownership',async()=>{
      await open('inference-engine');const scene=model('pages');for(let i=0;i<3;i++)await scene.locator('[data-cv-step="1"]').click();
      assert.equal(await scene.locator('[data-cv-value=mapA]').textContent(),'[0, 2, 4]');assert.equal(await scene.locator('[data-cv-value=mapB]').textContent(),'[]');assert.match(await scene.locator('[data-cv-result]').textContent(),/可用頁：\[1, 3\]/);
      assert.equal(await scene.locator('[data-cv-cell="4,0"]').textContent(),'A6');await scene.locator('[data-cv-reset]').click();assert.equal(await scene.locator('[data-cv-value=mapA]').textContent(),'[0, 2]');assert.equal(await scene.locator('[data-cv-cell="4,0"]').textContent(),'·');
    });
    await check('DDP controls demonstrate unequal and equal per-token weighting',async()=>{
      await open('parallel-training');const scene=model('weighted');
      for(const name of ['n0','n1']){await scene.locator('[name='+name+']').focus();await page.keyboard.press('Home');await page.keyboard.press('ArrowRight');await page.keyboard.press('ArrowRight');}
      assert.equal(await scene.locator('[data-cv-value=correct]').textContent(),'5');assert.equal(await scene.locator('[data-cv-value=naive]').textContent(),'5');
      await scene.locator('[name=n1]').focus();await page.keyboard.press('End');assert.equal(await scene.locator('[data-cv-value=correct]').textContent(),'6.363636');await scene.locator('[data-cv-reset]').click();assert.equal(await scene.locator('[data-cv-value=correct]').textContent(),'6.285714');
    });
    await check('causal cache offset can be broken, explained and restored',async()=>{
      await open('research-stack');const scene=model('attention');await scene.locator('[name=position]').focus();await page.keyboard.press('End');
      assert.match(await scene.locator('[data-cv-result]').textContent(),/context=25/);await scene.locator('[name=wrong]').check();assert.match(await scene.locator('[data-cv-result]').textContent(),/context=10.*應得到 25/);await scene.locator('[name=wrong]').uncheck();assert.match(await scene.locator('[data-cv-result]').textContent(),/context=25/);
      await scene.locator('[data-cv-reset]').click();assert.equal(await scene.locator('[name=position]').inputValue(),'2');assert.match(await scene.locator('[data-cv-result]').textContent(),/context=20/);
    });
    await check('DPO interaction retains a preference gradient at equal reference',async()=>{
      await open('post-training');const scene=model('dpo');await scene.locator('[name=gap]').focus();await page.keyboard.press('Home');for(let i=0;i<3;i++)await page.keyboard.press('ArrowRight');
      assert.equal(await scene.locator('[data-cv-value=margin]').textContent(),'0');assert.equal(await scene.locator('[data-cv-value=loss]').textContent(),'0.693147');assert.equal(await scene.locator('[data-cv-value=gradient]').textContent(),'-0.1');
      await scene.locator('[name=beta]').selectOption('1');assert.equal(await scene.locator('[data-cv-value=gradient]').textContent(),'-0.5');await scene.locator('[data-cv-reset]').click();assert.equal(await scene.locator('[data-cv-value=margin]').textContent(),'0.3');assert.equal(await scene.locator('[name=beta]').inputValue(),'0.2');
    });
  }
  await check('worked examples finish without application errors',async()=>assert.deepEqual(errors,[]));
  console.log(JSON.stringify({course,entry,checks,errors,output}));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
