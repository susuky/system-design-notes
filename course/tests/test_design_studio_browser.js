'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const input=process.argv[2],integrated=!!input;
const target=input?(/^(?:https?|file):/i.test(input)?input:pathToFileURL(path.resolve(input)).href):null;
const destination=target?(target.includes('#')?target:target+'#engineering-workshop'):null;
const imagePrefix=integrated?'design-studio-integrated-':'design-studio-';
const studio=require('../source/design-studio.js');
const root=path.resolve(__dirname,'..'),screenshots=process.env.COURSE_SCREENSHOTS||path.join(os.tmpdir(),'learn-cs-design-studio');
fs.mkdirSync(screenshots,{recursive:true});
const html='<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>'+fs.readFileSync(path.join(root,'source/styles.css'),'utf8')+fs.readFileSync(path.join(root,'source/design-studio.css'),'utf8')+'body{padding:20px}#host{max-width:1180px;margin:auto}</style><body><main id="host"></main><script>'+fs.readFileSync(path.join(root,'source/design-scenarios.js'),'utf8')+'</script><script>'+fs.readFileSync(path.join(root,'source/design-studio.js'),'utf8')+'</script><script>DesignStudio.mount(document.getElementById("host"));</script></body></html>';
(async()=>{
  const server=integrated?null:http.createServer((req,res)=>{res.writeHead(200,{'Content-Type':'text/html;charset=utf-8'});res.end(html);});
  if(server)await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||(process.platform==='win32'?'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe':undefined)});
  let groups=0;
  try{
    for(const width of [1280,390,320]){
      const context=await browser.newContext({viewport:{width,height:900},acceptDownloads:true,timezoneId:'Asia/Taipei'});
      await context.addInitScript(()=>{window.attempts=[];window.addEventListener('course:attempt',e=>window.attempts.push(e.detail));});
      const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
      await page.goto(destination||('http://127.0.0.1:'+server.address().port));
      if(integrated)await page.locator('#workshop-content .gallery-catalog [data-gallery-choice="redirect"]').click();
      await page.locator('#ds-scenario').waitFor({state:'visible'});
      assert.equal(await page.locator('#ds-scenario').inputValue(),'redirect');groups++;
      await page.selectOption('#ds-scenario','chat');await page.fill('#ds-field-gateways','5');
      assert.ok((await page.locator('.ds-architecture').innerText()).includes('記憶體 ACK'));assert.ok((await page.locator('.ds-architecture').innerText()).includes('即時推播'));groups++;
      await page.selectOption('#ds-scenario','rag');await page.selectOption('#ds-field-acl','2');
      assert.ok((await page.locator('.ds-architecture').innerText()).includes('目前 ACL 過濾'));groups++;
      for(const s of studio.scenarios){
        await page.selectOption('#ds-scenario',s.id);
        await page.locator('.ds-form button[type=submit]').click();
        assert.ok((await page.locator('.ds-verdict').innerText()).includes('繼續調整'),s.id+' starter');groups++;
        await page.locator('.ds-reference summary').click();
        await page.locator('[data-ds-action=reference]').click();
        for(const stage of studio.stages){
          await page.locator('[data-ds-stage='+stage.id+']').click();
          await page.locator('.ds-form button[type=submit]').click();
          assert.equal(await page.locator('[data-ds-stage-status='+stage.id+']').innerText(),'通過',s.id+' '+stage.id);
          if(width<=1000){const box=await page.locator('.ds-results').boundingBox();assert.ok(box.y>=0&&box.y<300,'mobile result scroll '+box.y);}
        }
        assert.ok((await page.locator('.ds-verdict').innerText()).includes('三階段數值通過'));groups++;
        const attempts=await page.evaluate(()=>window.attempts);
        assert.equal(attempts.at(-1).passed,true);assert.equal(attempts.at(-1).score,1);assert.equal(attempts.at(-1).assisted,true);
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'overflow '+width+' '+s.id);groups++;
        if(s.id==='llm'){
          await page.evaluate(()=>scrollTo(0,0));
          await page.screenshot({path:path.join(screenshots,imagePrefix+width+'.png')});
        }
      }
      await page.selectOption('#ds-scenario','recommendation');
      await page.fill('#ds-field-replicas','');
      assert.equal(await page.locator('.ds-verdict').count(),0);
      assert.deepEqual(await page.locator('[data-ds-stage-status]').allTextContents(),['待驗收','待驗收','待驗收']);
      await page.locator('.ds-form button[type=submit]').click();
      assert.ok((await page.locator('.ds-result-body [role=alert]').innerText()).includes('請填寫'));groups++;
      await page.fill('#ds-field-replicas','49');await page.locator('.ds-form button[type=submit]').click();
      assert.ok((await page.locator('.ds-result-body [role=alert]').innerText()).includes('1–48'));groups++;
      const note='備選特徵限制在 60 秒，先保護尾延遲。';
      await page.fill('#ds-notes',note);await page.reload();
      assert.equal(await page.locator('#ds-scenario').inputValue(),'recommendation');
      assert.equal(await page.locator('#ds-notes').inputValue(),note);
      assert.equal(await page.locator('#ds-field-replicas').inputValue(),'49');groups++;
      await page.evaluate(()=>{
        localStorage.setItem(DesignStudio.storageKey,JSON.stringify({selected:'rag',drafts:{rag:{values:DesignStudio.scenarios.find(s=>s.id==='rag').reference,stage:'peak',results:{},notes:'匯入的 RAG 設計',assisted:false}}}));
        dispatchEvent(new Event('course:import'));
      });
      assert.equal(await page.locator('#ds-scenario').inputValue(),'rag');assert.equal(await page.locator('#ds-notes').inputValue(),'匯入的 RAG 設計');groups++;
      await page.locator('.ds-form button[type=submit]').click();
      await page.locator('.ds-reasoning summary').click();
      for(const [key,text]of Object.entries({requirements:'40 queries/s；只用目前 ACL',estimate:'兩個存活檢索副本：60 queries/s',failure:'資料庫離線時拒絕未授權查詢',validation:'注入刪除與撤銷事件'}))await page.fill('[data-ds-reasoning='+key+']',text);
      await page.locator('.ds-rubric summary').click();
      for(const f of studio.reasoningFields){await page.selectOption('[data-ds-review-level='+f.key+']','2');await page.fill('[data-ds-review-evidence='+f.key+']','比較兩個 AZ 的容量、撤銷重播與停止門檻。');}
      await page.locator('[data-ds-action=critique]').click();
      assert.ok((await page.locator('.ds-critique').innerText()).includes('架構追問'));
      assert.ok((await page.locator('.ds-critique').innerText()).includes('5 / 5'));
      await page.fill('#ds-notes','匯入的 RAG 設計，改成分批同步撤銷。');
      await page.locator('[data-ds-action=critique]').click();
      assert.ok((await page.locator('.ds-critique').innerText()).includes('4 / 5'));
      assert.equal(await page.locator('[data-ds-review-level=decisions]').inputValue(),'');
      assert.equal(await page.locator('[data-ds-review-evidence=decisions]').inputValue(),'');
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'reasoning rubric overflow '+width);
      const portfolio=await page.evaluate(()=>DesignStudio.portfolio().find(x=>x.id==='rag'));assert.equal(portfolio.reasoning.failure,'資料庫離線時拒絕未授權查詢');groups++;
      await page.locator('[data-ds-jump=reasoning]').click();
      assert.equal(await page.locator('#ds-notes').evaluate(e=>e===document.activeElement),true);
      assert.equal(await page.locator('[data-ds-action=critique]').getAttribute('tabindex'),null);groups++;
      const before=await page.evaluate(()=>window.attempts.length);
      await page.locator('[data-ds-action=baseline]').click();
      assert.equal(await page.evaluate(()=>window.attempts.length),before);groups++;
      const downloadPromise=page.waitForEvent('download');await page.locator('[data-ds-action=export]').click();const download=await downloadPromise;
      assert.equal(download.suggestedFilename(),'system-design-rag.md');
      const report=fs.readFileSync(await download.path(),'utf8');assert.ok(report.includes('匯入的 RAG 設計'));assert.ok(report.includes('流量尖峰 | 通過'));assert.ok(report.includes('自評 2 / 3'));assert.ok(report.includes('撤銷重播'));assert.ok(report.includes('設計取捨：尚未自評'));groups++;
      await page.fill('#ds-field-replicas','5');
      await page.locator('[data-ds-action=critique]').click();
      assert.ok((await page.locator('.ds-critique').innerText()).includes('0 / 5'));
      assert.deepEqual(await page.evaluate(()=>DesignStudio.snapshot().drafts.rag.reasoningReviews),{});groups++;
      await page.evaluate(()=>{document.documentElement.dataset.theme='dark';scrollTo(0,0);});
      await page.screenshot({path:path.join(screenshots,imagePrefix+'dark-'+width+'.png')});
      if(width===1280){
        await page.selectOption('#ds-scenario','llm');
        await page.locator('.ds-reference summary').click();
        assert.equal(await page.evaluate(()=>DesignStudio.snapshot().drafts.llm.assisted),true);
        await page.evaluate(()=>{
          window.__dsRealDate=Date;const now=new Date();
          window.__dsToday={year:now.getFullYear(),month:now.getMonth(),day:now.getDate()};
          window.__dsClock=new Date(now.getFullYear(),now.getMonth(),now.getDate(),23,30).getTime();
          window.Date=class extends window.__dsRealDate{constructor(...args){super(...(args.length?args:[window.__dsClock]));}static now(){return window.__dsClock;}};
        });
        await page.locator('[data-ds-action=reset]').click();
        assert.equal(await page.evaluate(()=>DesignStudio.snapshot().drafts.llm.assisted),true,'same-day reset retains reference use');groups++;
        await page.evaluate(()=>{const d=window.__dsToday;window.__dsClock=new window.__dsRealDate(d.year,d.month,d.day+1,0,30).getTime();});
        await page.locator('[data-ds-action=reset]').click();
        assert.equal(await page.evaluate(()=>DesignStudio.snapshot().drafts.llm.assisted),false,'next local day at 00:30 supports fresh independent design');groups++;
        await page.locator('.ds-reference summary').click();
        assert.equal(await page.evaluate(()=>{const d=new Date(),key=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');return DesignStudio.snapshot().drafts.llm.assistedOn===key;}),true);groups++;
        await page.evaluate(()=>{window.__dsSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw new DOMException('blocked','QuotaExceededError');};});
        const liveNote='儲存空間不足時仍保留這份設計。';
        await page.fill('#ds-notes',liveNote);
        assert.equal(await page.evaluate(()=>DesignStudio.snapshot().drafts.llm.notes),liveNote);
        assert.ok((await page.locator('.ds-save-status').innerText()).includes('暫存'));
        const copied=await page.evaluate(()=>{const copy=DesignStudio.snapshot();copy.drafts.llm.notes='changed copy';return DesignStudio.snapshot().drafts.llm.notes;});
        assert.equal(copied,liveNote);groups++;
        await page.evaluate(()=>{Storage.prototype.setItem=window.__dsSetItem;window.Date=window.__dsRealDate;});
      }
      assert.deepEqual(errors,[]);groups++;
      await context.close();
    }
    console.log(JSON.stringify({suite:'design-studio-browser',mode:integrated?'integrated':'isolated',target:destination,groups,viewports:[1280,390,320],scenarios:studio.scenarios.length,stageRuns:studio.scenarios.length*studio.stages.length*3,screenshots,errors:[]}));
  }finally{await browser.close();if(server)await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);process.exitCode=1;});
