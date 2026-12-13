// This HTML-only fixture serves the complete single-file edition.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),data=require('../source/practice-data.js'),course=data.course;
const core=require('../source/training-core.js');
const shots=process.env.COURSE_TEST_ARTIFACT_DIR||path.join(require('node:os').tmpdir(),'learn-cs-learning-experience');fs.mkdirSync(shots,{recursive:true});
async function openProgressTools(page, records=false) {
 const menu=page.locator('.gallery-progress-tools');
 if(!await menu.evaluate(el=>el.open)) await menu.locator(':scope > summary').click();
 if(records){const bulk=page.locator('.gallery-progress-records');if(!await bulk.evaluate(el=>el.open)) await bulk.locator(':scope > summary').click();}
}
(async()=>{
 const server=http.createServer((req,res)=>{res.setHeader('Content-Type','text/html; charset=utf-8');res.end(fs.readFileSync(path.join(root,'offline.html')));});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const url='http://127.0.0.1:'+server.address().port+'/index.html';
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 const context=await browser.newContext({viewport:{width:1280,height:900},acceptDownloads:true});
 await context.route('**/index.html*',r=>r.fulfill({status:200,contentType:'text/html; charset=utf-8',body:fs.readFileSync(path.join(root,'offline.html'))}));
 const page=await context.newPage(),errors=[],checks=[];page.on('pageerror',e=>errors.push(String(e)));
 const check=async(name,run)=>{await run();checks.push(name);console.log('PASS '+name);};
 const snapshot=()=>page.evaluate(()=>CourseTraining.snapshot());
 const go=async hash=>{await page.evaluate(hash=>{location.hash=hash;},hash);await page.locator('#'+hash).waitFor({state:'visible'});};
 const capture=async name=>page.screenshot({path:path.join(shots,course+'-'+name+'.jpg'),type:'jpeg',quality:78});
 const overflow=()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
 const readyPractice=async()=>{
   await page.waitForFunction(()=>location.hash==='#practice-session');
   await page.locator('.practice-form').waitFor({state:'visible'});
   const prompt=page.locator('#practice-prompt');await prompt.waitFor({state:'visible'});await prompt.scrollIntoViewIfNeeded();
   const s=await snapshot(),q=data.questions.find(q=>q.id===s.session.ids[s.session.cursor]);
   assert.equal(await prompt.innerText(),q.prompt);
   const box=await prompt.boundingBox(),viewport=page.viewportSize();
   assert(box&&box.width>=200&&box.height>10&&box.y>=0&&box.y+box.height<=viewport.height,'question must be visibly rendered in viewport');
   const form=await page.locator('.practice-form').boundingBox();assert(form&&form.width>=200&&form.height>100);
   return q;
 };
 try {
 await page.goto(url);await page.waitForFunction(()=>!!window.CourseTraining);
 await check('reading home leads to Today and its visible primary action',async()=>{
   assert(await page.locator('#course-home').isVisible());
   assert(await page.locator('[data-home-overview]').first().isVisible());
   await page.locator('#sidebar a[href="#learning-hub"]').click();
   await page.locator('#learning-today').waitFor({state:'visible'});
   assert(await page.locator('#learning-today').isVisible());assert(await page.locator('[data-home-overview]').first().isHidden());
   const box=await page.locator('#training-start').boundingBox();assert(box&&box.y+box.height<900);await capture('today-desktop');
 });
 const meta=await page.locator('#course-meta').evaluate(el=>JSON.parse(el.textContent));
 await check('roadmap includes every chapter, unit, prerequisite and real exercise',async()=>{
   await page.locator('.training-nav a[href="#learning-path"]').click();await page.locator('.path-chapter').first().waitFor({state:'visible'});
   assert.equal(await page.locator('.path-chapter').count(),meta.length);
   assert.equal(await page.locator('.path-unit').count(),meta.flatMap(c=>c.topics).length);
   const invalid=await page.locator('#learning-path a[href^="#"]').evaluateAll(links=>links.filter(a=>!document.getElementById(a.hash.slice(1))).map(a=>a.hash));assert.deepEqual(invalid,[]);
   assert.equal(await page.locator('.path-projects > .path-project').count(),3);
    const engineeringEntry=page.locator('#learning-path-content > .path-project a[href="#engineering-path"]');
    assert.equal(await engineeringEntry.count(),1);await engineeringEntry.click();
    await page.locator('#engineering-path').waitFor({state:'visible'});
    assert(await page.locator('#engineering-path [data-eng-project]').count()>0,'engineering entry opens executable projects');
    await go('learning-path');await capture('path-desktop');
 });
 const first=meta[0].topics[0].id,second=meta[0].topics[1].id;
 await check('reading one unit leaves the rest of its chapter unread',async()=>{
   await go(first);await page.locator('#complete-button').click();
   const s=await page.evaluate(()=>CourseReaderState.snapshot());assert.equal(s.unitRead[Object.keys(s.unitRead)[0]].done,true);assert.equal(s.completed.length,0);
   assert.equal(await page.locator('#course-progress-text').innerText(),'1 / '+meta.flatMap(c=>c.topics).length);
   await go(second);assert.equal(await page.locator('#complete-button').getAttribute('aria-pressed'),'false');
   await page.reload();assert.equal(await page.locator('#complete-button').getAttribute('aria-pressed'),'false');
 });
 await check('reader practice targets this exact unit and preserves reading context',async()=>{
   await page.locator('#reader-practice-button').click();await readyPractice();const s=await snapshot();assert(s.session.ids.length>0);
   assert(s.session.ids.every(id=>data.questions.find(q=>q.id===id).lesson===second));
   await page.locator('#practice-pause').click();
 });
 await check('different devices merge answers, both notes and unfinished sessions',async()=>{
   const bundle=await page.evaluate(()=>{
     const q=CoursePractice.questions[0],s=CourseTraining.snapshot();s.notes[q.lesson]='這台裝置：先核對邊界。';
     localStorage.setItem(CoursePractice.course+'-training-v1',JSON.stringify(s));
     const other=TrainingCore.record(TrainingCore.initial(CoursePractice.course),CoursePractice.questions[1],{valid:true,correct:true,answer:CoursePractice.questions[1].answer,assisted:false},Date.now()-10);
     other.notes[q.lesson]='另一台裝置：用反例確認。';other.session={ids:[q.id],cursor:0,mode:'daily',started:1234,answers:{},draft:{response:'7',confidence:'sure',hint:false}};
     return {format:'course-learning-progress',version:1,course:CoursePractice.course,training:other,storage:{}};
   });
   await page.reload();await go('learning-progress');await openProgressTools(page);await page.locator('#training-import-file').setInputFiles({name:'other-device.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(bundle))});
   await Promise.all([page.waitForEvent('load'),page.getByRole('button',{name:'合併兩份進度',exact:true}).click()]);
   await page.waitForFunction(()=>!!window.CourseTraining);let s=await snapshot();assert(s.cards[data.questions[1].id]);
   assert(s.notes[data.questions[0].lesson].includes('這台裝置'));assert(s.notes[data.questions[0].lesson].includes('另一台裝置'));
   const sessions=[s.session,...s.pausedSessions].filter(Boolean);assert(sessions.some(x=>x.draft?.response==='7'));
   const before=s.history.length;await openProgressTools(page);await page.locator('#training-import-file').setInputFiles({name:'other-device.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(bundle))});
   await Promise.all([page.waitForEvent('load'),page.getByRole('button',{name:'合併兩份進度',exact:true}).click()]);await page.waitForFunction(()=>!!window.CourseTraining);s=await snapshot();assert.equal(s.history.length,before);
 });
 await check('wrong-course import leaves the current work intact',async()=>{
   const before=await snapshot();await openProgressTools(page);await page.locator('#training-import-file').setInputFiles({name:'wrong.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'course-learning-progress',version:1,course:course==='dsa'?'sd':'dsa',training:{}}))});
   await page.waitForFunction(()=>document.getElementById('training-import-status').textContent.includes('匯入失敗'));
   assert.match(await page.locator('#training-import-status').innerText(),/匯入失敗/);assert.deepEqual(await snapshot(),before);
 });
 await check('320px and 390px learning, roadmap, practice and reader stay usable',async()=>{
   for(const width of [320,390]){
     await page.setViewportSize({width,height:844});await go('learning-hub');assert(await overflow());
     const start=await page.locator('#training-start').boundingBox();assert(start&&start.y+start.height<=844,'start action below fold at '+width);await capture('today-'+width);
     await go('learning-path');assert(await overflow());await capture('path-'+width);
     await go(first);assert(await overflow());await page.locator('#reader-practice-button').click();await readyPractice();assert(await overflow());await capture('practice-'+width);
     const button=await page.getByRole('button',{name:'送出答案',exact:true}).boundingBox();assert(button.height>=44);
   }
 });
 await check('same-concept follow-up changes the problem and keeps the earlier session',async()=>{
   const group=data.questions.find(q=>data.questions.some(x=>x.id!==q.id&&x.lesson===q.lesson));assert(group,'bank needs variants');
   await page.evaluate(id=>CourseTraining.startQuestions([id]),group.id);
   if(group.type==='choice')await page.locator('.practice-form input[name="answer"][value="'+group.answer+'"]').check();else await page.locator('#practice-number-answer').fill(String(group.answer));
   await page.getByRole('button',{name:'送出答案',exact:true}).click();
   await page.getByRole('button',{name:'換一道同觀念',exact:true}).click();const s=await snapshot();assert(!s.session.ids.includes(group.id));assert(s.session.ids.every(id=>data.questions.find(q=>q.id===id).lesson===group.lesson));
 });
 await check('dark mode, restored unit progress and app errors',async()=>{
   await page.setViewportSize({width:1280,height:900});await go('learning-hub');await page.locator('#theme-select').selectOption('dark');await capture('today-dark');await page.reload();assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
   const s=await page.evaluate(()=>CourseReaderState.snapshot());assert(s.unitRead[first].done);assert.deepEqual(errors,[]);
 });
 const recommendation=page.locator('#training-recommendation a').first();
 const openRecommendation=async()=>{
   const options=page.locator('.training-personalize');
   if(!await options.evaluate(el=>el.open))await options.locator('summary').click();
   await recommendation.waitFor({state:'visible'});
 };
 const tracked=meta.flatMap(c=>c.topics.map(t=>({...t,chapter:c.id,questions:data.questions.filter(q=>q.lesson===t.id&&core.matchesTrack(q,course,'ai'))}))).filter(t=>t.questions.length);
 const fresh=()=>{const s=core.initial(course);s.settings.track='ai';return s;};
 const loadTraining=async s=>{
   await page.evaluate(s=>localStorage.setItem(CoursePractice.course+'-training-v1',JSON.stringify(s)),s);
   await page.reload();await page.waitForFunction(()=>!!window.CourseTraining);await go('learning-hub');await openRecommendation();
 };
 const submitCorrect=async q=>{
   if(q.type==='choice')await page.locator('.practice-form input[name="answer"][value="'+q.answer+'"]').check();
   else await page.locator('#practice-number-answer').fill(String(q.answer));
   await page.getByRole('button',{name:'送出答案',exact:true}).click();
   await page.waitForFunction(id=>!!CourseTraining.snapshot().cards[id],q.id);
 };
 await check('cross-course projects link to the chapters used by their tasks',async()=>{
   const expected=course==='dsa'?[[3,12,21,25],[7,24,25],[3,21,23]]:[[16,19,20,22],[2,19,22],[6,7,9,13,16]];
   await go('learning-path');
   for(let i=0;i<expected.length;i++){
     const anchors=await page.locator('.path-projects > .path-project').nth(i).locator('.training-small a').evaluateAll(links=>links.map(a=>a.hash));
     assert.deepEqual(anchors,expected[i].map(n=>'#'+meta.find(c=>c.id==='chapter-'+String(n).padStart(2,'0')).topics[0].id));
   }
 });
 await check('AI track recommends its actual first lesson and survives reload',async()=>{
   await loadTraining(core.initial(course));assert.equal(await recommendation.getAttribute('href'),'#'+first);
   await page.locator('#training-track').selectOption('ai');
   assert.equal(tracked[0].chapter,course==='dsa'?'chapter-03':'chapter-17');
   assert.equal(await recommendation.getAttribute('href'),'#'+tracked[0].id);
   assert.equal(await page.locator('#training-recommendation strong').innerText(),tracked[0].text);
   await page.reload();await openRecommendation();
   assert.equal(await page.locator('#training-track').inputValue(),'ai');assert.equal(await recommendation.getAttribute('href'),'#'+tracked[0].id);
 });
 await check('independently answering all recommended lesson questions advances to the next lesson',async()=>{
   for(let i=0;i<2;i++){
     const lesson=tracked[i];
     await recommendation.click();await page.locator('#'+lesson.id).waitFor({state:'visible'});
     await page.locator('#reader-practice-button').click();
     let q=await readyPractice();assert.equal(q.lesson,lesson.id);
     while(true){
       await submitCorrect(q);const s=await snapshot();assert.equal(s.cards[q.id].lastScore,1);
       if(s.session.cursor+1===s.session.ids.length)break;
       await page.locator('.practice-next').click();q=await readyPractice();assert.equal(q.lesson,lesson.id);
     }
     await go('learning-hub');assert.equal(await recommendation.getAttribute('href'),'#'+tracked[i+1].id);
   }
 });
 await check('AI recommendation repairs in-track mistakes and excludes other-track mistakes',async()=>{
   const outside=data.questions.find(q=>!core.matchesTrack(q,course,'ai')),inside=tracked[3].questions[0];
   let s=fresh();
   s=core.record(s,outside,{valid:true,correct:false,answer:outside.answer,confidence:'sure'},Date.now());
   s=core.record(s,inside,{valid:true,correct:false,answer:inside.answer,confidence:'unsure'},Date.now());
   await loadTraining(s);assert.equal(await recommendation.getAttribute('href'),'#'+inside.lesson);
   assert.equal(await page.locator('#training-recommendation .training-small').innerText(),'先補這個觀念');
   await page.locator('#training-track').selectOption('all');assert.equal(await recommendation.getAttribute('href'),'#'+outside.lesson);
   await page.locator('#training-track').selectOption('ai');assert.equal(await recommendation.getAttribute('href'),'#'+inside.lesson);
 });
 await check('a correct answer after opening a hint remains the recommended repair lesson',async()=>{
   await loadTraining(fresh());await recommendation.click();await page.locator('#'+tracked[0].id).waitFor({state:'visible'});
   await page.locator('#reader-practice-button').click();const q=await readyPractice();
   await page.locator('.practice-hint summary').click();await page.waitForFunction(()=>CourseTraining.snapshot().session.draft?.hint);
   await submitCorrect(q);const s=await snapshot();assert.equal(s.cards[q.id].assisted,true);assert.equal(s.cards[q.id].lastScore,0);
   await go('learning-hub');assert.equal(await recommendation.getAttribute('href'),'#'+q.lesson);
   assert.equal(await page.locator('#training-recommendation .training-small').innerText(),'先補這個觀念');
 });
 await check('partially mastered lessons remain recommended until every in-track question is independently correct',async()=>{
   for(const track of ['all','ai']){
     const lessons=meta.flatMap(c=>c.topics.map(t=>({...t,questions:data.questions.filter(q=>q.lesson===t.id&&core.matchesTrack(q,course,track))}))).filter(t=>t.questions.length);
     const i=lessons.findIndex((t,i)=>t.questions.length>1&&i+1<lessons.length);
     if(i<0)continue;
     const target=lessons[i];let s=core.initial(course);s.settings.track=track;const now=Date.now();
     const correct=q=>{s=core.record(s,q,{valid:true,correct:true,answer:q.answer,assisted:false},now);};
     for(const lesson of lessons.slice(0,i))for(const q of lesson.questions)correct(q);
     correct(target.questions[0]);
     await loadTraining(s);assert.equal(await recommendation.getAttribute('href'),'#'+target.id);
     for(const q of target.questions.slice(1))correct(q);
     await loadTraining(s);assert.equal(await recommendation.getAttribute('href'),'#'+lessons[i+1].id);
   }
 });
 await check('completed AI lessons review the earliest due lesson within the selected track',async()=>{
   let s=fresh();const now=Date.now(),last=tracked.at(-1).questions[0];
   for(const lesson of tracked)for(const q of lesson.questions)s=core.record(s,q,{valid:true,correct:true,answer:q.answer,assisted:false},now);
   s.cards[last.id].due=now-1;
   const outside=data.questions.find(q=>!core.matchesTrack(q,course,'ai'));
   s=core.record(s,outside,{valid:true,correct:false,answer:outside.answer,confidence:'sure'},now);
   await loadTraining(s);assert.equal(await recommendation.getAttribute('href'),'#'+last.lesson);
   assert.equal(await page.locator('#training-recommendation .training-small').innerText(),'回顧這個單元');
   assert.deepEqual(errors,[]);
 });
 const readerContext=await browser.newContext({viewport:{width:1280,height:900}});
 await readerContext.route('**/index.html*',r=>r.fulfill({status:200,contentType:'text/html; charset=utf-8',body:fs.readFileSync(path.join(root,'offline.html'))}));
 const readerA=await readerContext.newPage(),readerB=await readerContext.newPage();
 const readerKey=course==='dsa'?'dsa-course-state-v1':'system-design-textbook-v1';
 const unitA=meta[0].topics[0].id,unitB=meta[1].topics[0].id,chapterA=meta[0].id,chapterB=meta[1].id;
 for(const tab of [readerA,readerB])tab.on('pageerror',e=>errors.push(String(e)));
 let stale;
 try {
 await check('two reader tabs preserve both completions and refresh without changing routes or themes',async()=>{
   await readerA.goto(url+'#'+unitA);await readerB.goto(url+'#'+unitB);
   for(const tab of [readerA,readerB])await tab.waitForFunction(()=>!!window.CourseReaderState);
   const themeB=await readerB.locator('#theme-select').inputValue();
   await readerA.locator('#theme-select').selectOption('dark');
   await readerA.locator('#complete-button').click();await readerB.locator('#complete-button').click();
   for(const tab of [readerA,readerB])await tab.waitForFunction(ids=>ids.every(id=>CourseReaderState.snapshot().unitRead[id]?.done),[unitA,unitB]);
   assert.equal(await readerB.evaluate(()=>location.hash),'#'+unitB);
   assert.equal(await readerB.locator('#theme-select').inputValue(),themeB);
   assert.equal(await readerA.locator('#theme-select').inputValue(),'dark');
   await readerA.reload();await readerA.waitForFunction(()=>!!window.CourseReaderState);
   const s=await readerA.evaluate(()=>CourseReaderState.snapshot());assert(s.unitRead[unitA].done&&s.unitRead[unitB].done);
   assert.equal(await readerA.locator('#course-progress-text').innerText(),'2 / '+meta.flatMap(c=>c.topics).length);
 });
 await check('a stale reader tab preserves bookmark additions, removals and unread edits when saving',async()=>{
   stale=await readerContext.newPage();stale.on('pageerror',e=>errors.push(String(e)));
   // Delay cross-tab delivery to exercise save-time merging, as with a suspended tab.
   await stale.addInitScript(()=>window.addEventListener('storage',event=>event.stopImmediatePropagation(),true));
   await stale.goto(url+'#'+unitB);await stale.waitForFunction(()=>!!window.CourseReaderState);
   await readerA.locator('#bookmark-button').click();await stale.locator('#bookmark-button').click();
   let s=await stale.evaluate(()=>CourseReaderState.snapshot());assert.deepEqual([...s.bookmarks].sort(),[unitA,unitB]);
   await readerA.waitForFunction(id=>CourseReaderState.snapshot().bookmarks.includes(id),unitB);
   await readerA.locator('#bookmark-button').click();
   assert((await stale.evaluate(()=>CourseReaderState.snapshot())).bookmarks.includes(unitA),'fixture keeps the old bookmark until its next save');
   await stale.locator('#complete-button').click();
   s=await stale.evaluate(key=>JSON.parse(localStorage.getItem(key)),readerKey);
   assert.equal(s.bookmarks.includes(unitA),false);assert(s.bookmarks.includes(unitB));assert.equal(s.unitRead[unitB].done,false);
   await readerA.waitForFunction(id=>CourseReaderState.snapshot().unitRead[id]?.done===false,unitB);
 });
 await check('the last deliberate lesson change survives scrolling and a stale-tab save and restores the resume link',async()=>{
   const target=meta[2].topics[1].id;
   await readerA.evaluate(id=>{location.hash=id;},target);await readerA.locator('#'+target).waitFor({state:'visible'});
   await readerA.waitForFunction(id=>{const s=CourseReaderState.snapshot();return (typeof s.last==='string'?s.last:s.last?.anchor)===id;},target);
   const selectedAt=await readerA.evaluate(()=>CourseReaderState.snapshot().lastAt);
   // Let route scrolling finish, then return to the top of the same visible unit.
   await readerA.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   await readerA.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
   await readerA.waitForFunction(()=>scrollY===0);
   await readerA.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   const afterScroll=await readerA.evaluate(()=>CourseReaderState.snapshot());
   assert.equal(typeof afterScroll.last==='string'?afterScroll.last:afterScroll.last.anchor,target,'scrolling within a unit preserves the chosen lesson');
   assert.equal(afterScroll.lastAt,selectedAt,'layout scrolling does not become a newer lesson choice');
   await stale.locator('#bookmark-button').click();
   const s=await stale.evaluate(key=>JSON.parse(localStorage.getItem(key)),readerKey);
   assert.equal(typeof s.last==='string'?s.last:s.last.anchor,target);assert.equal(s.bookmarks.includes(unitA),false);assert.equal(s.unitRead[unitB].done,false);
   assert.equal(await readerB.evaluate(()=>location.hash),'#'+unitB);
   await readerA.evaluate(()=>{location.hash='learning-hub';});await readerA.locator('#learning-today').waitFor({state:'visible'});
   await readerA.reload();await readerA.waitForFunction(()=>!!window.CourseReaderState);
   assert.equal(await readerA.locator('#resume-link').getAttribute('href'),'#'+target);
   await readerA.getByRole('link',{name:'課程地圖',exact:true}).first().click();
   await readerA.locator('#resume-link').click();await readerA.locator('#'+target).waitFor({state:'visible'});
 });
 } finally {await readerContext.close();}
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({course,checks:checks.length,errors,shots}));
 } finally {await browser.close();await new Promise(r=>server.close(r));}
})().catch(error=>{console.error(error);process.exitCode=1;});
