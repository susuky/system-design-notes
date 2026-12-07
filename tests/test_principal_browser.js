'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const lab=require('../source/principal-lab.js');
const root=path.resolve(__dirname,'..'),isolated=process.argv.includes('--isolated');
const input=process.argv[2]&&!process.argv[2].startsWith('--')?process.argv[2]:path.join(root,'index.html');
const target=/^(?:https?|file):/i.test(input)?input:pathToFileURL(path.resolve(input)).href;
const screenshots=process.env.COURSE_SCREENSHOTS||path.join(os.tmpdir(),'learn-cs-principal');
fs.mkdirSync(screenshots,{recursive:true});
const html='<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>'+['styles.css','principal-lab.css'].map(f=>fs.readFileSync(path.join(root,'source',f),'utf8')).join('\n')+'body{padding:20px}#principal-lab-content{max-width:1180px;margin:auto}</style><body><main id="principal-lab-content"></main>'+['principal-data.js','principal-lab.js'].map(f=>'<script>'+fs.readFileSync(path.join(root,'source',f),'utf8')+'</script>').join('')+'<script>PrincipalLab.mount(document.getElementById("principal-lab-content"));</script></body></html>';
async function chooseCard(page,id){
 const card=page.locator('#principal-lab-content .gallery-catalog [data-gallery-choice="'+id+'"]');
 const back=page.locator('#principal-lab-content [data-gallery-return="principal-lab"]');
 await card.filter({visible:true}).or(back.filter({visible:true})).first().waitFor();
 if(!await card.isVisible())await back.click();
 await card.click();
}
(async()=>{
  const server=null,fixture=path.join(screenshots,'principal-isolated.html');if(isolated)fs.writeFileSync(fixture,html,'utf8');
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':undefined)});
  let groups=0,stageRuns=0;
  try{
    if(!isolated)assert.equal(lab.projects.filter(p=>p.download).length,3,'the integrated course must include all three downloadable projects');
    for(const width of [1440,390,320]){
      const context=await browser.newContext({viewport:{width,height:900},timezoneId:'Asia/Taipei',acceptDownloads:true});
      if(isolated||target.startsWith('file:'))await context.setOffline(true);
      await context.addInitScript(()=>{window.principalAttempts=[];window.addEventListener('course:attempt',e=>window.principalAttempts.push(e.detail));});
      const page=await context.newPage(),errors=[],network=[];
      page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith('http://127.0.0.1:'))network.push(r.url());});
      const destination=isolated?pathToFileURL(fixture).href:target.split('#')[0]+'#principal-lab';
      await page.goto(destination);if(!isolated)await page.locator('#principal-lab-content .gallery-catalog [data-gallery-choice="'+lab.modules[0].id+'"]').click();await page.locator('#principal-lab-content .pl-tabs').waitFor({state:'visible'});
      assert.equal(await page.locator('.pl-tabs [aria-current]').innerText(),'課程');groups++;
      const note='把客訴中的逾時轉成 99.9% 在 400 ms 內完成；流量尖峰與刪除正確性各自驗證。';
      await page.fill('#pl-module-notes',note);
      for(const m of lab.modules){
        if(!isolated)await chooseCard(page,m.id);else if(width>800)await page.locator('[data-pl-module="'+m.id+'"]').click();else await page.selectOption('#pl-module-picker',m.id);
        assert.equal(await page.locator('.pl-page-title').innerText(),m.title);await page.locator('[data-pl-reference=module] summary').click();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'module and worked artifact overflow '+m.id+' '+width);
      }groups++;
      const first=lab.modules[0];if(!isolated)await chooseCard(page,first.id);else if(width>800)await page.locator('[data-pl-module="'+first.id+'"]').click();else await page.selectOption('#pl-module-picker',first.id);
      assert.equal(await page.locator('#pl-module-notes').inputValue(),note);groups++;
      await page.locator('.pl-exercise .pl-review-details summary').click();
      const rubric=first.rubric[0];await page.locator('[data-pl-rating="'+rubric.id+'"][value="2"]').check();await page.fill('[data-pl-evidence="'+rubric.id+'"]','範圍與對帳門檻');
      await page.fill('#pl-module-notes',note+' 新增回退條件。');
      assert.deepEqual(await page.evaluate(()=>PrincipalLab.snapshot().modules[PrincipalLab.modules[0].id].reviews),{});
      assert.equal((await page.evaluate(()=>PrincipalLab.snapshot().modules[PrincipalLab.modules[0].id].alternatives||[])).length,0);groups++;
      await page.evaluate(()=>{const current=PrincipalLab.snapshot(),other=PrincipalLab.initial(),id=PrincipalLab.modules[0].id;other.modules[id]={notes:'另一台裝置先寫的替代方案',reviews:{},updatedAt:current.modules[id].updatedAt-1};localStorage.setItem(PrincipalLab.storageKey,JSON.stringify(PrincipalLab.merge(current,other)));dispatchEvent(new Event('course:import'));});
      await page.locator('.pl-versions summary').click();assert.ok((await page.locator('.pl-versions').innerText()).includes('另一台裝置'));
      await page.locator('[data-pl-restore="module/0"]').click();assert.equal(await page.locator('#pl-module-notes').inputValue(),'另一台裝置先寫的替代方案');
      await page.locator('.pl-versions summary').click();await page.locator('[data-pl-restore="module/0"]').click();assert.ok((await page.locator('#pl-module-notes').inputValue()).startsWith(note));groups++;
      await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:path.join(screenshots,'principal-lesson-'+width+'.jpg'),quality:85});
      await page.locator('[data-pl-tab=cases]').click();
      for(const c of lab.cases){
        if(!isolated)await chooseCard(page,c.id);else await page.selectOption('#pl-case-picker',c.id);
        for(const s of c.stages){
          await page.locator('[data-pl-stage="'+s.id+'"]').click();
          if(c===lab.cases[0]&&s===c.stages[0]){
            await page.locator('.pl-objective button[type=submit]').click();assert.ok(await page.locator('.pl-objective [aria-invalid]').count());groups++;
            const partial=s.questions[0];await page.fill('[data-pl-answer="'+partial.id+'"]','1');
            await page.locator('.pl-objective button[type=submit]').click();
            const feedback=await page.locator('.pl-result').innerText();
            assert.ok(feedback.includes('請先完成全部'));
            assert.ok(!feedback.includes(partial.explanation));
            assert.equal(await page.evaluate(()=>PrincipalLab.progress().tested),0);groups++;

          }
          for(const q of s.questions){const a=(q.answers||[q.answer])[0];if(q.type==='number')await page.fill('[data-pl-answer="'+q.id+'"]',String(a));else await page.locator('[data-pl-answer="'+q.id+'"][value="'+a+'"]').check();}
          await page.locator('.pl-objective button[type=submit]').click();assert.ok((await page.locator('.pl-result').innerText()).includes('通過'));stageRuns++;
          await page.locator('[data-pl-action=submit]').click();assert.ok((await page.locator('.pl-submission-state').innerText()).includes('理由'));
          for(const f of s.writing){const part=page.locator('[data-pl-writing="'+f.id+'"]').locator('..');await page.fill('[data-pl-writing="'+f.id+'"]','先採小流量雙寫與逐筆對帳，將停止門檻設為不變量違反；比較切換速度與復原成本。');await part.locator('.pl-review-details summary').click();await part.locator('[data-pl-rating="'+f.id+'"][value="2"]').check();await part.locator('[data-pl-evidence="'+f.id+'"]').fill('決策第 2 段的成本比較、推導結果，以及故障回放。');}
          await page.locator('[data-pl-action=submit]').click();assert.ok((await page.locator('.pl-submission-state').innerText()).includes('已保存'));
          if(c===lab.cases[0]&&s===c.stages[0]){const before=await page.evaluate(()=>principalAttempts.length);await page.locator('[data-pl-action=submit]').click();assert.equal(await page.evaluate(()=>principalAttempts.length),before,'repeated submit must not duplicate progress');assert.equal(await page.locator('[data-pl-stage="'+s.id+'"] .pl-stage-mark').count(),1);groups++;}
          if(c===lab.cases[0]&&s===c.stages[0]&&(c.moduleIds||[]).length){await page.locator('.pl-methods summary').click();await page.locator('.pl-methods [data-pl-module]').first().click();assert.equal(await page.locator('.pl-page-title').innerText(),lab.modules.find(m=>m.id===c.moduleIds[0]).title);await page.locator('[data-pl-tab=cases]').click();if(!isolated)await chooseCard(page,c.id);assert.equal(await page.locator('#pl-case-picker').inputValue(),c.id);groups++;}
          if(c===lab.cases[0]&&s===c.stages[0]&&await page.evaluate(()=>!!window.CourseTraining)){
            await page.evaluate(()=>location.hash='learning-progress');await page.locator('#learning-progress').waitFor({state:'visible'});
            assert.equal(await page.evaluate(id=>CourseTraining.openWork(id),'principal-'+c.id+'-'+s.id),true);
            await page.locator('#principal-lab').waitFor({state:'visible'});assert.equal(await page.locator('#pl-case-picker').inputValue(),c.id);assert.equal(await page.locator('.pl-stages [aria-current]').getAttribute('data-pl-stage'),s.id);
            const bundle=await page.evaluate(()=>CourseTraining.buildBundle());assert.ok(bundle.storage[lab.storageKey]);assert.ok(bundle.storage[lab.storageKey].cases[c.id].stages[s.id].submittedAt);assert.ok(bundle.storage[lab.storageKey].cases[c.id].stages[s.id].writing[s.writing[0].id].includes('對帳'));groups+=2;
          }
          assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'case overflow '+c.id+'/'+s.id+' '+width);
        }groups++;
      }
      const firstCase=lab.cases[0],firstStage=firstCase.stages[0];if(!isolated)await chooseCard(page,firstCase.id);else await page.selectOption('#pl-case-picker',firstCase.id);await page.locator('[data-pl-stage="'+firstStage.id+'"]').click();
      await page.reload();await page.locator('#pl-case-picker').waitFor({state:'attached'});await page.locator('.pl-stages').waitFor({state:'visible'});assert.equal(await page.locator('#pl-case-picker').inputValue(),firstCase.id);assert.equal(await page.locator('.pl-stages [aria-current]').getAttribute('data-pl-stage'),firstStage.id);assert.ok((await page.locator('[data-pl-writing]').first().inputValue()).includes('對帳'));groups++;
      assert.ok(page.url().includes('principalCase='+firstCase.id));groups++;
      if(await page.evaluate(()=>!!window.CourseTraining)){
        const id='principal-'+firstCase.id+'-'+firstStage.id;
        const bundle=await page.evaluate(()=>CourseTraining.buildBundle());
        assert.equal(bundle.training.work[id].assessment,'objective-with-self-review');
        assert.ok(bundle.training.workHistory.some(e=>e.id===id&&e.assessment==='objective-with-self-review'));
        assert.equal(await page.evaluate(()=>TrainingCore.workEvidence(CourseTraining.buildBundle().training).independent),0);groups++;
      }

      const before=await page.evaluate(()=>PrincipalLab.progress());assert.equal(before.objectivePassed,lab.cases.reduce((n,c)=>n+c.stages.length,0));assert.equal(before.independent,before.objectivePassed);assert.equal(before.due.length,0);groups++;
      await page.locator('.pl-worked summary').click();await page.waitForFunction(()=>PrincipalLab.snapshot().cases[PrincipalLab.cases[0].id].stages[PrincipalLab.cases[0].stages[0].id].assisted);assert.equal(await page.evaluate(()=>PrincipalLab.progress().independent),before.independent-1);groups++;
      const changedWriting=firstStage.writing[0];await page.fill('[data-pl-writing="'+changedWriting.id+'"]','改成按租戶逐批遷移，重新推演停用與回退。');
      assert.equal(await page.locator('[data-pl-evidence="'+changedWriting.id+'"]').inputValue(),'');
      assert.equal(await page.locator('[data-pl-stage="'+firstStage.id+'"] .pl-stage-mark').count(),0);
      assert.equal(await page.evaluate(()=>PrincipalLab.stageStatus(PrincipalLab.cases[0].id,PrincipalLab.cases[0].stages[0].id,PrincipalLab.snapshot().cases[PrincipalLab.cases[0].id].stages[PrincipalLab.cases[0].stages[0].id]).writing.ready),false);groups++;
      const q=firstStage.questions.find(q=>q.type==='number')||firstStage.questions[0];if(q.type==='number')await page.fill('[data-pl-answer="'+q.id+'"]','');else {const wrong=q.options.find(o=>!(q.answers||[q.answer]).map(String).includes(String(o.value)));if(wrong)await page.locator('[data-pl-answer="'+q.id+'"][value="'+wrong.value+'"]').check();}
      assert.ok((await page.locator('.pl-result').innerText()).includes('重新檢查'));assert.equal(await page.evaluate(()=>PrincipalLab.stageStatus(PrincipalLab.cases[0].id,PrincipalLab.cases[0].stages[0].id,PrincipalLab.snapshot().cases[PrincipalLab.cases[0].id].stages[PrincipalLab.cases[0].stages[0].id]).submitted),false);groups++;
      await page.locator('[data-pl-tab=projects]').click();assert.equal(await page.locator('.pl-project').count(),lab.projects.length);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'project overflow '+width);groups++;
      for(const project of lab.projects.filter(p=>p.download)){const promise=page.waitForEvent('download');await page.locator('[data-pl-project="'+project.id+'"]').click();const download=await promise;assert.equal(download.suggestedFilename(),project.download.filename);const bytes=fs.readFileSync(await download.path());assert.ok(bytes.length>100);assert.equal(bytes.subarray(0,2).toString(),'PK');groups++;}
      await page.locator('[data-pl-tab=portfolio]').click();const reportPromise=page.waitForEvent('download');await page.locator('.pl-main [data-pl-action=export]').click();const report=await reportPromise;assert.equal(report.suggestedFilename(),'principal-engineer-portfolio.md');const markdown=fs.readFileSync(await report.path(),'utf8');assert.ok(markdown.includes(note));assert.ok(markdown.includes('自評：2 / 3'));groups++;
      await page.evaluate(()=>{document.documentElement.dataset.theme='dark';scrollTo(0,0);});await page.screenshot({path:path.join(screenshots,'principal-portfolio-dark-'+width+'.jpg'),quality:85});
      await page.evaluate(()=>{localStorage.setItem(PrincipalLab.storageKey,JSON.stringify({...PrincipalLab.initial(),tab:'learn',modules:{[PrincipalLab.modules[0].id]:{notes:'另一台裝置的決策草稿',reviews:{},updatedAt:Date.now()}}}));dispatchEvent(new Event('course:import'));});
      assert.equal(await page.locator('#pl-module-notes').inputValue(),'另一台裝置的決策草稿');groups++;
      if(width===1440){const casesTab=page.locator('[data-pl-tab=cases]:visible').or(page.locator('.gallery-tab:visible').filter({hasText:'決策演練'})).first();await casesTab.focus();await page.keyboard.press('Enter');assert.equal(await page.locator('.pl-tabs [aria-current]').innerText(),'決策演練');if(!isolated)await chooseCard(page,lab.cases[0].id);groups++;
        await page.locator('[data-pl-tab=learn]').click();if(!isolated)await chooseCard(page,lab.modules[0].id);await page.evaluate(()=>{window.__principalSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw new DOMException('full','QuotaExceededError');};});await page.fill('#pl-module-notes','暫存空間滿了，這份修改仍可下載。');assert.ok((await page.locator('.pl-save-status').innerText()).includes('本頁'));assert.ok((await page.evaluate(()=>PrincipalLab.exportMarkdown())).includes('暫存空間滿了'));if(await page.evaluate(()=>!!window.CourseTraining)){const bundle=await page.evaluate(()=>CourseTraining.buildBundle());assert.ok(bundle.storage[lab.storageKey].modules[lab.modules[0].id].notes.includes('暫存空間滿了'));groups++;}await page.evaluate(()=>Storage.prototype.setItem=window.__principalSetItem);groups++;
      }
      assert.deepEqual(errors,[]);assert.deepEqual(network,[]);groups++;await context.close();
    }
    console.log(JSON.stringify({suite:'principal-browser',mode:isolated?'isolated':'integrated',viewports:[1440,390,320],groups,stageRuns,screenshots,errors:[]}));
  }finally{await browser.close();if(server)await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
