'use strict';
// Regression cases discovered while independently exploring progress import/export.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');
const data = require('../source/practice-data.js');
const root = path.resolve(__dirname, '..');
const course = data.course;
const url = process.env.COURSE_URL || 'http://127.0.0.1:4173/index.html';
const trainingKey = course + '-training-v1';
const workshopKey = course === 'sd' ? 'sd-design-studio-v1' : 'dsa-code-arena-v1';
const readerKey = course === 'sd' ? 'system-design-textbook-v1' : 'dsa-course-state-v1';
const keys = [trainingKey, workshopKey, readerKey];
const lesson = data.questions[0].lesson;
const bookmark = lesson;
const originalDraft = course === 'sd' ? '原有的工程草稿' : 'function solve(nums, target) { return -10; }\n// 原有的工程草稿';
const importedDraft = course === 'sd' ? '匯入的工程草稿' : 'function solve(nums, target) { return -20; }\n// 匯入的工程草稿';
const liveDraft = course === 'sd' ? '記憶體中的工程草稿' : 'function solve(nums, target) { return -30; }\n// 記憶體中的工程草稿';
const draftSelector = course === 'sd' ? '#ds-notes' : '.arena-editor';

function workshopText(value) {
  assert(value && value.drafts, 'The progress file must include the workshop draft');
  const id = value.selected || Object.keys(value.drafts)[0];
  return course === 'sd' ? value.drafts[id].notes : value.drafts[id];
}
function changeWorkshopText(value, text) {
  const id = value.selected || Object.keys(value.drafts)[0];
  if (course === 'sd') value.drafts[id].notes = text;
  else value.drafts[id] = text;
}

async function openProgressTools(page, records=false) {
 const menu=page.locator('.gallery-progress-tools');
 if(!await menu.evaluate(el=>el.open)) await menu.locator(':scope > summary').click();
 if(records){const bulk=page.locator('.gallery-progress-records');if(!await bulk.evaluate(el=>el.open)) await bulk.locator(':scope > summary').click();}
}
(async () => {
  const browser = await chromium.launch({headless:true, ...(process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH} : {})});
  const errors = [], checks = [];
  async function contextFor() {
    const context = await browser.newContext({viewport:{width:1280,height:900},acceptDownloads:true});
    // Read the built artifact directly; local traffic filters must not change the fixture.
    await context.route('**/index.html', route => route.fulfill({
      status:200, contentType:'text/html; charset=utf-8',
      body:fs.readFileSync(path.join(root, 'offline.html'))
    }));
    return context;
  }
  async function openWorkshop(page) {
    const picker=page.locator(course==='sd'?'#ds-scenario':'.arena-select');
    await picker.waitFor({state:'attached'});
    const selected=await picker.inputValue();
    const card=page.locator('#workshop-content .gallery-catalog [data-gallery-choice="'+selected+'"]');
    await page.locator(draftSelector+':visible').or(card.filter({visible:true})).first().waitFor();
    if(await card.isVisible())await card.click();
    await page.locator(draftSelector).waitFor({state:'visible'});
  }
  async function pageFor(context) {
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(String(error)));
    await page.goto(url + '#engineering-workshop');
    await openWorkshop(page);
    return page;
  }
  async function move(page, hash, selector) {
    await page.evaluate(value => {location.hash = value;}, hash);
    if(hash==='#engineering-workshop')await openWorkshop(page);
    await page.locator(selector).waitFor({state:'visible'});
  }
  async function notebook(page, text, bookmark) {
    await move(page, '#' + lesson, '#reader-practice');
    const details = page.locator('#reader-practice');
    if (!(await details.getAttribute('open'))) {
      if (!(await page.locator('#reader-note').isVisible())) await page.locator('#reader-practice summary').click();
    }
    await page.locator('#reader-note').fill(text);
    if (bookmark && (await page.locator('#bookmark-button').getAttribute('aria-pressed')) !== 'true') {
      await page.locator('#bookmark-button').click();
    }
  }
  async function exported(page) {
    await move(page, '#learning-progress', '.gallery-progress-tools');await openProgressTools(page);
    const pending = page.waitForEvent('download');
    await openProgressTools(page);await page.locator('#training-export').click();
    const download = await pending;
    return JSON.parse(fs.readFileSync(await download.path(), 'utf8'));
  }
  async function upload(page, bundle) {
    await openProgressTools(page);await page.locator('#training-import-file').setInputFiles({
      name:course + '-progress.json', mimeType:'application/json',
      buffer:Buffer.from(JSON.stringify(bundle))
    });
    await page.locator('#training-import-preview').waitFor({state:'visible'});
  }
  async function persisted(page) {
    return page.evaluate(storageKeys => Object.fromEntries(storageKeys.map(key => [key, localStorage.getItem(key)])), keys);
  }
  async function check(name, run) {
    await run(); checks.push(name); console.log('PASS ' + name);
  }
  try {
    await check('blocked writes export live workshop, notebook, and reader bookmarks', async () => {
      const context = await contextFor();
      await context.addInitScript(() => {
        Storage.prototype.setItem = function () {throw new DOMException('Test storage quota', 'QuotaExceededError');};
      });
      try {
        const page = await pageFor(context);
        await page.locator(draftSelector).fill(liveDraft);
        await notebook(page, '仍在記憶體中的筆記', true);
        assert.equal(await page.locator('#reader-note-status').innerText(), '暫存於本頁');
        const bundle = await exported(page);
        assert.equal(bundle.course, course);
        assert.equal(workshopText(bundle.storage[workshopKey]), liveDraft);
        assert.equal(bundle.training.notes[lesson], '仍在記憶體中的筆記');
        assert(bundle.storage[readerKey].bookmarks.includes(bookmark), 'The unsaved bookmark must be exported');
        assert.equal(await page.evaluate(key => localStorage.getItem(key), workshopKey), null);
        assert.equal(await page.evaluate(key => localStorage.getItem(key), readerKey), null);
      } finally {await context.close();}
    });

    async function importFailure(mode) {
      const context = await contextFor();
      try {
        const page = await pageFor(context);
        await page.locator(draftSelector).fill(originalDraft);
        await notebook(page, '原有的學習筆記', true);
        const bundle = await exported(page);
        const oldState = await page.evaluate(() => CourseTraining.snapshot());
        const oldStorage = await persisted(page);
        const oldDraft = JSON.parse(oldStorage[workshopKey]);
        assert.equal(workshopText(oldDraft), originalDraft);
        bundle.training.notes[lesson] = '匯入的學習筆記';
        if (mode === 'remove') delete bundle.storage[workshopKey];
        else changeWorkshopText(bundle.storage[workshopKey], importedDraft);
        bundle.storage[readerKey].bookmarks = [];
        // Model the same removal record that the live reader exports.
        bundle.storage[readerKey].bookmarkEdits = {...bundle.storage[readerKey].bookmarkEdits,
          [bookmark]: {saved:false, when:Math.max(Date.now(), Number(bundle.storage[readerKey].bookmarkEdits?.[bookmark]?.when || 0) + 1)}};

        // Only the workshop operation fails; preceding successful writes must roll back.
        await page.evaluate(({key,operation}) => {
          const originals = {setItem:Storage.prototype.setItem, getItem:Storage.prototype.getItem, removeItem:Storage.prototype.removeItem};
          window.__storageFailure = {enabled:true, key, operation};
          for (const method of Object.keys(originals)) {
            Storage.prototype[method] = function (name, ...args) {
              const failure = window.__storageFailure;
              if (failure.enabled && name === failure.key && method === failure.operation) {
                throw new DOMException('Test workshop storage failure', method === 'getItem' ? 'SecurityError' : 'QuotaExceededError');
              }
              return originals[method].call(this, name, ...args);
            };
          }
        }, {key:workshopKey, operation:mode === 'remove' ? 'removeItem' : mode === 'read' ? 'getItem' : 'setItem'});
        let loads = 0;
        page.on('load', () => {loads++;});
        await upload(page, bundle);
        await page.getByRole('button', {name:'匯入這份進度',exact:true}).click();
        await page.waitForFunction(() => document.querySelector('#training-import-status').textContent.includes('匯入未完成'));
        assert.equal(loads, 0, 'A failed import must not reload');
        assert.equal(await page.locator('#training-import-preview').isVisible(), true);
        assert.deepEqual(await page.evaluate(() => CourseTraining.snapshot()), oldState);
        // Restore access for observation; no application state is changed here.
        await page.evaluate(() => {window.__storageFailure.enabled = false;});
        assert.deepEqual(await persisted(page), oldStorage);
        await page.evaluate(() => {window.__storageFailure.enabled = true;});
        await page.getByRole('button', {name:'取消',exact:true}).click();
        assert.equal(await page.locator('#training-import-preview').isVisible(), false);
        assert.deepEqual(await page.evaluate(() => CourseTraining.snapshot()), oldState);

        // A new preview can fail and be retried in place when storage becomes writable.
        await upload(page, bundle);
        await page.getByRole('button', {name:'匯入這份進度',exact:true}).click();
        await page.waitForFunction(() => document.querySelector('#training-import-status').textContent.includes('匯入未完成'));
        assert.equal(loads, 0);
        await page.evaluate(() => {window.__storageFailure.enabled = false;});
        await Promise.all([
          page.waitForEvent('load'),
          page.getByRole('button', {name:'匯入這份進度',exact:true}).click()
        ]);
        await page.waitForFunction(() => !!window.CourseTraining);
        assert.equal(loads, 1, 'The successful retry must reload exactly once');
        const restored = await page.evaluate(() => CourseTraining.snapshot());
        assert.equal(restored.notes[lesson], '匯入的學習筆記');
        const saved = await persisted(page);
        assert.equal(JSON.parse(saved[readerKey]).bookmarks.length, 0);
        if (mode === 'remove') {
          const cleared = saved[workshopKey] ? JSON.parse(saved[workshopKey]) : {};
          assert.equal(Object.values(cleared.drafts || {}).some(draft => (typeof draft === 'string' ? draft : draft.notes) === originalDraft), false, 'An empty imported workshop must discard the old draft');
        } else {
          assert.equal(workshopText(JSON.parse(saved[workshopKey])), importedDraft);
        }
        await move(page, '#engineering-workshop', draftSelector);
        if (mode === 'remove') assert.notEqual(await page.locator(draftSelector).inputValue(), originalDraft);
        else assert.equal(await page.locator(draftSelector).inputValue(), importedDraft);
      } finally {await context.close();}
    }
    await check('workshop write failure preserves every old state; cancel and retry succeed', () => importFailure('write'));
    await check('workshop removal failure preserves every old state; retry removes the old draft', () => importFailure('remove'));
    await check('workshop read failure preserves every old state; cancel and retry succeed', () => importFailure('read'));
    assert.deepEqual(errors, []);
    console.log(JSON.stringify({course, checks:checks.length, errors}));
  } finally {await browser.close();}
})().catch(error => {console.error(error); process.exitCode = 1;});
