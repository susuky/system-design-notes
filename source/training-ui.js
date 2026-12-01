/* Practice, review, notebook and engineering portfolio UI. */
(function () {
  'use strict';
  const core = window.TrainingCore, data = window.CoursePractice, hub = document.getElementById('learning-hub');
  if (!core || !data || !hub) return;
  const $ = id => document.getElementById(id);
  const questions = data.questions, byQuestion = new Map(questions.map(q => [q.id, q]));
  const meta = JSON.parse($('course-meta').textContent);
  const storageKey = data.course + '-training-v1';
  const workshopStorageKey = data.course === 'dsa' ? 'dsa-code-arena-v1' : 'sd-design-studio-v1';
  const readerStorageKey = data.course === 'sd' ? 'system-design-textbook-v1' : 'dsa-course-state-v1';
  let state = core.initial(data.course), workshopMounted = false, activePane = 'learning-today';
  let restoreCandidate = null, activeLesson = null;
  function el(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined && text !== null) node.textContent = text;
    if (className) node.className = className;
    return node;
  }
  function button(text, action, className) {
    const node = el('button', text, className || 'button secondary');
    node.type = 'button'; node.addEventListener('click', action); return node;
  }
  function link(text, id) { const node = el('a', text); node.href = '#' + id; return node; }
  function storageMessage(text) {
    $('training-storage-status').hidden = !text; $('training-storage-status').textContent = text || '';
  }
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved) state = core.restore(JSON.parse(saved), data.course, questions);
  } catch (error) { storageMessage('這次先在頁面中保留進度；可到「我的進展」匯出。' + (error instanceof SyntaxError ? ' 儲存的進度檔格式有誤。' : '')); }
  function save() {
    try { localStorage.setItem(storageKey, JSON.stringify(state)); storageMessage(''); return true; }
    catch (_) { storageMessage('瀏覽器未能保存這次進度。請到「我的進展」匯出，保留作答與筆記。'); return false; }
  }
  function formatDue(time) {
    const diff = time - Date.now();
    if (diff <= 0) return '現在';
    if (diff < 3600000) return Math.ceil(diff / 60000) + ' 分鐘後';
    const days = Math.ceil(diff / core.DAY);
    return days === 1 ? '明天' : days + ' 天後';
  }
  function metric(label, value) {
    const item = el('div', null, 'training-metric'); item.append(el('strong', value), el('span', label)); return item;
  }
  function setHash(id) {
    if (location.hash === '#' + id) route($(id), null);
    else location.hash = id;
  }
  function start(mode, chapter, resume) {
    if (!(resume && state.session && state.session.cursor < state.session.ids.length)) {
      const ids = core.select(questions, state, {mode: mode, chapter: chapter, track: chapter ? 'all' : state.settings.track}, Date.now());
      state.session = {ids: ids, cursor: 0, mode: mode || 'daily', started: Date.now(), answers: {}};
      save();
    }
    setHash('practice-session'); renderPractice();
    $('practice-session').scrollIntoView({block: 'start'}); $('practice-session').focus({preventScroll: true});
  }
  function renderDashboard() {
    const now = Date.now(), summary = core.summary(questions, state, now);
    $('training-day').textContent = new Date().toLocaleDateString('zh-TW', {month: 'long', day: 'numeric', weekday: 'short'});
    $('training-metrics').replaceChildren(metric('到期複習', summary.due), metric('練過的題目', summary.practiced + ' / ' + questions.length), metric('工程挑戰通過', summary.projects));
    const ongoing = state.session && state.session.cursor < state.session.ids.length;
    $('training-plan-title').textContent = ongoing ? '接著完成這一組' : summary.due ? '把上次學的，再解一次' : '從一小組題目開始';
    $('training-plan-copy').textContent = ongoing ? '已完成 ' + state.session.cursor + ' / ' + state.session.ids.length + ' 題，答案與草稿已保留。' : summary.repair ? '先練尚未解開的觀念，再穿插新的應用題。每題都有推導和對應單元。' : '作答後看推導、回到實驗驗證；到期的題目會優先出現。';
    $('training-start').textContent = ongoing ? '繼續這一組' : '開始今天的訓練';
    $('training-minutes').value = String(state.settings.minutes); $('training-track').value = state.settings.track;
    const future = Object.values(state.cards).filter(c => c.due > now).sort((a, b) => a.due - b.due);
    $('training-next-review').textContent = summary.due ? summary.due + ' 題已到複習時間。' : future.length ? '下一次複習：' + formatDue(future[0].due) + '。' : '做完第一組，就會排好下次複習。';
    const week = [];
    for (let i = 6; i >= 0; i--) {
      const date = new Date(now); date.setDate(date.getDate() - i);
      const key = core.dayKey(date.getTime());
      const count = state.history.filter(h => core.dayKey(h.when) === key).length;
      const work = (state.workHistory || []).filter(w => core.dayKey(w.when) === key).length;
      const cell = el('div', null, 'training-day-cell');
      cell.setAttribute('aria-label', date.toLocaleDateString('zh-TW') + '，' + count + ' 次作答，' + work + ' 個工程練習');
      const bar = el('div', null, 'training-day-bar'); bar.style.setProperty('--activity', String(Math.min(100, (count + work) * 12.5)) + '%');
      cell.append(el('span', ['日', '一', '二', '三', '四', '五', '六'][date.getDay()]), bar, el('strong', count + work)); week.push(cell);
    }
    $('training-week').replaceChildren(...week);
    const weak = questions.filter(q => state.cards[q.id]?.lastScore === 0).sort((a, b) => (state.cards[b.id].confidence === 'sure') - (state.cards[a.id].confidence === 'sure') || state.cards[a.id].due - state.cards[b.id].due).slice(0, 3);
    $('training-weak').replaceChildren(...(weak.length ? weak.map(q => {
      const row = el('div', null, 'training-weak-row');
      row.append(link(q.skill, q.lesson), button('再練', () => start('wrong', q.chapter), 'small-button'));
      return row;
    }) : [el('p', summary.practiced ? '目前沒有待修正的題目。試試工程挑戰，把解題方法接成完整功能。' : '做一次能力診斷，就能從最值得補強的地方開始。', 'training-small')]));
  }
  function answerFeedback(q, answer) {
    const panel = el('section', null, 'practice-feedback ' + (answer.correct ? 'is-correct' : 'is-repair'));
    panel.setAttribute('role', 'status'); panel.setAttribute('aria-live', 'polite');
    panel.append(el('h3', answer.correct ? (answer.assisted ? '看過提示後答對了' : '答對了') : '這裡需要再想一步'));
    if (q.type === 'choice' && q.choices[Number(answer.response)]) {
      panel.append(el('p', q.choices[Number(answer.response)].feedback));
    }
    if (!answer.correct) {
      const expected = q.type === 'choice' ? q.choices[q.answer].text : String(q.answer);
      panel.append(el('p', '答案：' + expected, 'practice-answer'));
    }
    panel.append(el('p', q.explanation));
    const footer = el('div', null, 'training-actions');
    footer.append(link('回到這個單元', q.lesson));
    const c = state.cards[q.id];
    footer.append(el('span', '下次複習：' + formatDue(c?.due || Date.now()), 'training-small'));
    panel.append(footer); return panel;
  }
  function renderPractice() {
    const body = $('practice-content'), s = state.session;
    body.replaceChildren();
    if (!s) {
      body.append(el('p', '選一個起點。每次作答都會保留推導、錯題與下次複習時間。'));
      const actions = el('div', null, 'training-actions');
      actions.append(button('開始今天的訓練', () => start('daily'), 'button primary'), button('到期複習', () => start('due')), button('重練錯題', () => start('wrong')), button('能力診斷', () => start('diagnostic')));
      body.append(actions);
      const list = el('div', null, 'practice-chapter-list');
      for (const chapter of meta) list.append(button(chapter.number + ' ' + chapter.short, () => start('chapter', chapter.id), 'practice-chapter-button'));
      body.append(el('h3', '按章練習'), list); return;
    }
    if (s.cursor >= s.ids.length || !s.ids.length) {
      const answers = Object.values(s.answers), independent = answers.filter(a => !a.assisted);
      body.append(el('h3', s.ids.length ? '這一組完成了' : '目前沒有符合的題目'));
      body.append(el('p', s.ids.length ? '作答 ' + answers.length + ' 題，其中 ' + independent.filter(a => a.correct).length + ' 題獨立答對。' : '可以改練新題，或到工作室做一個完整的工程挑戰。'));
      if (answers.some(a => a.assisted)) body.append(el('p', '看過提示的題目已排入短期複習。', 'training-small'));
      const actions = el('div', null, 'training-actions');
      actions.append(button('看看我的進展', () => setHash('learning-progress'), 'button primary'), button('選其他練習', () => {state.session = null; save(); renderPractice();}), link('做工程挑戰', 'engineering-workshop'));
      body.append(actions);
      for (const id of s.ids.filter(id => s.answers[id] && !s.answers[id].correct)) {
        const q = byQuestion.get(id), row = el('div', null, 'practice-recap');
        row.append(el('strong', q.skill), el('p', q.explanation), link('複習原理', q.lesson)); body.append(row);
      }
      return;
    }
    const q = byQuestion.get(s.ids[s.cursor]), answered = s.answers[q.id], draft = s.draft || {};
    const position = el('div', null, 'practice-position');
    position.append(el('span', (s.cursor + 1) + ' / ' + s.ids.length), el('span', q.skill), el('span', ['基礎', '應用', '整合'][(q.difficulty || 1) - 1]));
    const progress = el('progress'); progress.max = s.ids.length; progress.value = s.cursor; progress.setAttribute('aria-label', '本組練習進度');
    const form = el('form', null, 'practice-form'); form.noValidate = true;
    const prompt = el('h3', q.prompt); prompt.id = 'practice-prompt'; form.setAttribute('aria-labelledby', prompt.id);
    form.append(prompt);
    const inputs = el('fieldset', null, 'practice-inputs'); inputs.append(el('legend', '你的答案', 'sr-only'));
    if (q.type === 'choice') {
      s.orders = s.orders || {};
      if (!s.orders[q.id]) {s.orders[q.id] = core.choiceOrder(q.choices.length); save();}
      s.orders[q.id].forEach(index => {
        const choice = q.choices[index];
        const label = el('label', null, 'practice-choice'), input = el('input');
        input.type = 'radio'; input.name = 'answer'; input.value = String(index);
        input.checked = String(answered ? answered.response : draft.response) === String(index);
        input.disabled = !!answered;
        label.append(input, el('span', choice.text)); inputs.append(label);
      });
    } else {
      const label = el('label', '計算結果', 'practice-number-label'), input = el('input');
      input.type = 'text'; input.inputMode = 'decimal'; input.name = 'answer'; input.id = 'practice-number-answer';
      input.autocomplete = 'off'; input.value = String(answered ? answered.response : draft.response ?? '');
      input.disabled = !!answered; label.htmlFor = input.id;
      inputs.append(label, input);
      if (q.tolerance) inputs.append(el('p', '可接受誤差：±' + q.tolerance, 'training-small'));
    }
    form.append(inputs);
    const confidence = el('label', '把握程度', 'practice-confidence'), confidenceInput = el('select');
    confidenceInput.id = 'practice-confidence'; confidence.htmlFor = confidenceInput.id;
    for (const [value, text] of [['unsure', '還在推理'], ['sure', '有把握']]) { const option = el('option', text); option.value = value; confidenceInput.append(option); }
    confidenceInput.value = answered?.confidence || draft.confidence || 'unsure'; confidenceInput.disabled = !!answered;
    confidence.append(confidenceInput); form.append(confidence);
    const hint = el('details', null, 'practice-hint'); hint.append(el('summary', '需要提示'), el('p', q.hint || '先回想這個方法保證的不變量，再代入題目的數字。'));
    hint.open = !!draft.hint || !!answered?.assisted;
    let assisted = hint.open;
    const error = el('p', '', 'practice-error'); error.setAttribute('role', 'alert'); error.hidden = true;
    const controls = el('div', null, 'training-actions');
    const submit = el('button', '送出答案', 'button primary'); submit.type = 'submit'; submit.disabled = !!answered;
    controls.append(submit);
    if (!answered) controls.append(button('稍後再練', () => {s.cursor++; delete s.draft; save(); renderPractice();}, 'text-button'));
    form.append(hint, error, controls);
    function currentResponse() {
      return q.type === 'choice' ? form.querySelector('input[name="answer"]:checked')?.value ?? '' : form.querySelector('input[name="answer"]').value;
    }
    function saveDraft() {
      if (s.answers[q.id]) return;
      s.draft = {response: currentResponse(), confidence: confidenceInput.value, hint: assisted}; save();
    }
    form.addEventListener('input', saveDraft); form.addEventListener('change', saveDraft);
    hint.querySelector('summary').addEventListener('click', () => { if (!hint.open) {assisted = true; saveDraft();} });
    hint.addEventListener('toggle', () => { if (hint.open) {assisted = true; saveDraft();} });
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (s.answers[q.id]) return;
      const result = core.grade(q, currentResponse());
      if (!result.valid) {error.textContent = result.message; error.hidden = false; return;}
      result.assisted = assisted; result.confidence = confidenceInput.value;
      state = core.record(state, q, result, Date.now());
      s.answers[q.id] = {correct: result.correct, assisted: assisted, response: result.answer, confidence: result.confidence};
      delete s.draft; state.session = s; save(); renderDashboard(); renderPractice();
      body.querySelector('.practice-feedback')?.scrollIntoView({block: 'nearest'});
    });
    body.append(position, progress, form);
    if (answered) {
      body.append(answerFeedback(q, answered));
      const next = button(s.cursor + 1 === s.ids.length ? '完成這一組' : '下一題', () => {s.cursor++; delete s.draft; save(); renderPractice(); $('practice-session').scrollIntoView({block: 'start'});}, 'button primary practice-next');
      body.append(next); next.focus({preventScroll: true});
    }
  }
  function renderProgress() {
    const summary = core.summary(questions, state, Date.now());
    $('learning-progress-summary').replaceChildren(metric('已練題目', summary.practiced + ' / ' + questions.length), metric('間隔複習通過', summary.retained), metric('獨立作答正確率', summary.accuracy === null ? '—' : summary.accuracy + '%'));
    const names = {new: '未練習', repair: '再練一次', due: '到期複習', learning: '學習中', retained: '間隔複習通過'};
    $('training-chapter-progress').replaceChildren(...meta.map(chapter => {
      const qs = questions.filter(q => q.chapter === chapter.id), practiced = qs.filter(q => state.cards[q.id]), correct = qs.filter(q => state.cards[q.id]?.lastScore === 1), retained = qs.filter(q => core.status(state.cards[q.id], Date.now()) === 'retained');
      const row = el('div', null, 'training-chapter-row'), info = el('div');
      info.append(link(chapter.number + ' ' + chapter.short, chapter.id));
      const statuses = [...new Set(qs.map(q => names[core.status(state.cards[q.id], Date.now())]))];
      info.append(el('span', statuses.join(' · '), 'training-small'));
      const progress = el('progress'); progress.max = qs.length || 1; progress.value = correct.length; progress.setAttribute('aria-label', chapter.short + '，最近獨立答對 ' + correct.length + ' / ' + qs.length);
      row.append(info, progress, el('span', practiced.length + ' / ' + qs.length, 'training-small'), button(practiced.length ? '再練' : '開始', () => start('chapter', chapter.id), 'small-button')); return row;
    }));
    const work = Object.values(state.work).sort((a, b) => b.last - a.last);
    $('training-work-progress').replaceChildren(...(work.length ? work.map(item => {
      const row = el('div', null, 'training-work-row');
      row.append(el('strong', item.skill || item.id), el('span', (item.passed ? '通過' : '繼續調整') + (item.assisted ? ' · 參考解答後' : '') + ' · ' + Math.round(item.score * 100) + '%'), link('開啟工作室', 'engineering-workshop'));
      return row;
    }) : [el('p', '從第一個工程挑戰開始，通過的案例和最近一次評分會出現在這裡。')]));
  }
  function download(filename, text, type) {
    const blob = new Blob([text], {type: type || 'text/plain;charset=utf-8'}), url = URL.createObjectURL(blob);
    const anchor = el('a'); anchor.href = url; anchor.download = filename; document.body.append(anchor); anchor.click(); anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function exportProgress() {
    const bundle = {format: 'course-learning-progress', version: 1, course: data.course, exportedAt: new Date().toISOString(), training: state, storage: {}};
    const liveWorkshop = (window.CodeArena || window.DesignStudio)?.snapshot?.();
    const liveReader = window.CourseReaderState?.snapshot?.();
    for (const [key, live] of [[workshopStorageKey, liveWorkshop], [readerStorageKey, liveReader]]) {
      if (live) bundle.storage[key] = live;
      else {try { const value = localStorage.getItem(key); if (value) bundle.storage[key] = JSON.parse(value); } catch (_) {}}
    }
    download(data.course + '-learning-progress.json', JSON.stringify(bundle, null, 2), 'application/json');
    $('training-import-status').textContent = '已匯出練習、複習時間、筆記與工作室草稿。';
  }
  function portfolio() {
    const summary = core.summary(questions, state, Date.now());
    const lines = ['# ' + (data.course === 'dsa' ? '演算法' : '系統設計') + '學習成果', '', '匯出日期：' + new Date().toLocaleDateString('zh-TW'), '', '已練 ' + summary.practiced + ' / ' + questions.length + ' 題；間隔複習通過 ' + summary.retained + ' 題。', '', '## 工程挑戰', ''];
    for (const work of Object.values(state.work)) lines.push('### ' + (work.skill || work.id), '', '最近評分：' + Math.round(work.score * 100) + '%；' + (work.passed ? '通過' : '待修正') + (work.assisted ? '；參考解答後作答' : '') + '。練習 ' + work.attempts + ' 次。', '');
    if (!Object.keys(state.work).length) lines.push('尚未提交工程挑戰。', '');
    lines.push('## 學習筆記', '');
    for (const [id, text] of Object.entries(state.notes)) {
      if (!text.trim()) continue;
      lines.push('### ' + ($(id)?.textContent || id), '', text, '');
    }
    lines.push('## 待複習', '');
    for (const q of questions.filter(q => state.cards[q.id]?.lastScore === 0)) lines.push('- ' + q.skill + '：' + q.prompt);
    download(data.course + '-learning-portfolio.md', lines.join('\n'), 'text/markdown;charset=utf-8');
  }
  function route(target, chapter) {
    const inHub = target === hub || hub.contains(target);
    hub.hidden = !!chapter || (!inHub && target.id !== 'course-home');
    if (!hub.hidden) {
      const pane = target.closest('.training-pane');
      activePane = pane?.id || 'learning-today';
      for (const p of hub.querySelectorAll(':scope > .training-pane')) p.hidden = p.id !== activePane;
      for (const a of hub.querySelectorAll('.training-nav a')) {
        const current = a.hash === '#' + (activePane === 'learning-today' ? 'learning-hub' : activePane);
        if (current) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
      }
      if (activePane === 'learning-today') renderDashboard();
      if (activePane === 'practice-session') renderPractice();
      if (activePane === 'learning-progress') renderProgress();
      if (activePane === 'engineering-workshop' && !workshopMounted) {
        (window.CodeArena || window.DesignStudio)?.mount($('workshop-content')); workshopMounted = true;
      }
    }
    const tools = $('reader-practice');
    if (tools) {
      tools.hidden = !chapter;
      if (chapter) {
        activeLesson = target.closest('.lesson-unit')?.dataset.lesson || (target.closest('article')?.querySelector('.lesson-unit')?.dataset.lesson);
        $('reader-practice-button').onclick = () => start('chapter', chapter.id);
        $('reader-return-practice').hidden = !state.session || state.session.cursor >= state.session.ids.length;
        $('reader-return-practice').onclick = () => setHash('practice-session');
        $('reader-note').value = state.notes[activeLesson] || '';
        $('reader-note-status').textContent = '';
      }
    }
  }
  $('hero-training-start')?.addEventListener('click', event => {event.preventDefault(); start('daily', null, true);});
  $('training-start').addEventListener('click', () => start('daily', null, true));
  $('training-diagnostic').addEventListener('click', () => start('diagnostic'));
  $('training-minutes').addEventListener('change', event => {state.settings.minutes = Number(event.target.value); save(); renderDashboard();});
  $('training-track').addEventListener('change', event => {state.settings.track = event.target.value; save(); renderDashboard();});
  $('practice-pause').addEventListener('click', () => {save(); setHash('learning-hub');});
  $('training-export').addEventListener('click', exportProgress);
  $('training-portfolio').addEventListener('click', portfolio);
  $('training-import-file').addEventListener('change', async event => {
    const file = event.target.files[0]; event.target.value = ''; if (!file) return;
    const output = $('training-import-status'), preview = $('training-import-preview');
    preview.hidden = true; preview.replaceChildren(); restoreCandidate = null;
    try {
      const bundle = JSON.parse(await file.text());
      if (bundle.format !== 'course-learning-progress' || bundle.version !== 1 || bundle.course !== data.course) throw new Error('請選擇本課程匯出的進度檔。');
      const candidate = core.restore(bundle.training, data.course, questions);
      restoreCandidate = {state: candidate, storage: bundle.storage || {}};
      const count = core.summary(questions, candidate, Date.now());
      output.textContent = '檔案包含 ' + count.practiced + ' 題練習與 ' + Object.keys(candidate.notes).length + ' 則筆記。';
      preview.append(el('p', '匯入後會以這份檔案取代目前的學習進度與草稿。'), button('匯入這份進度', () => {
        if (!restoreCandidate) return;
        const candidate = restoreCandidate, keys = [storageKey, workshopStorageKey, readerStorageKey], original = {}, changed = [];
        let keyInProgress = storageKey;
        try {
          for (const key of keys) original[key] = localStorage.getItem(key);
          const writes = {[storageKey]: JSON.stringify(candidate.state)};
          for (const key of [workshopStorageKey, readerStorageKey]) writes[key] = Object.prototype.hasOwnProperty.call(candidate.storage, key) ? JSON.stringify(candidate.storage[key]) : null;
          for (const key of keys) {
            keyInProgress = key;
            if (writes[key] === null) localStorage.removeItem(key); else localStorage.setItem(key, writes[key]);
            changed.push(key);
          }
        } catch (error) {
          let restored = true;
          for (const key of changed.reverse()) {
            try { if (original[key] === null) localStorage.removeItem(key); else localStorage.setItem(key, original[key]); } catch (_) { restored = false; }
          }
          const label = keyInProgress === workshopStorageKey ? '工作室草稿' : keyInProgress === readerStorageKey ? '閱讀進度' : '訓練進度';
          output.textContent = '匯入未完成：瀏覽器未能保存' + label + '。' + (restored ? '原有進度已保留，可重新嘗試。' : '目前頁面仍保留原有練習；請先匯出進度，再重試。');
          return;
        }
        state = candidate.state; preview.hidden = true; restoreCandidate = null;
        window.dispatchEvent(new CustomEvent('course:import'));
        location.reload();
      }, 'button primary'), button('取消', () => {restoreCandidate = null; preview.hidden = true; output.textContent = '已取消匯入。';}));
      preview.hidden = false;
    } catch (error) { output.textContent = '匯入失敗：' + error.message; }
  });
  if ($('reader-note')) $('reader-note').addEventListener('input', event => {
    if (!activeLesson) return;
    state.notes[activeLesson] = event.target.value.slice(0, 12000); const saved = save();
    $('reader-note-status').textContent = saved ? '已保存' : '暫存於本頁';
  });
  document.addEventListener('course:route', event => {
    if (!event.detail?.chapter || !event.detail?.unit || !$('reader-note')) return;
    activeLesson = event.detail.unit; $('reader-note').value = state.notes[activeLesson] || ''; $('reader-note-status').textContent = '';
  });
  window.addEventListener('course:attempt', event => {state = core.recordWork(state, event.detail, Date.now()); save(); renderDashboard();});
  window.CourseTraining = {route, start, snapshot: () => JSON.parse(JSON.stringify(state)), exportProgress};
  renderDashboard();
})();
