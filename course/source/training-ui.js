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
  let restoreCandidate = null, activeLesson = null, dailyCoach = null;
  const extensionModules = () => [window.RecallPractice, window.TransferLab || window.PrincipalLab, window.EngineeringPath, window.GrowthPath, window.SkillAssessment, window.ProfessionalPractice, window.CareerTraining, window.StudyDialogue].filter(Boolean);
  const extraStorageKeys = () => extensionModules().map(m => m.storageKey).filter(Boolean);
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
  } catch (error) { storageMessage('這次先幫你把進度留在目前頁面，記得等一下到「我的進展」匯出備份。' + (error instanceof SyntaxError ? '（原本存下來的進度檔格式有誤，所以沒有自動載入。）' : '')); }
  function save() {
    try { localStorage.setItem(storageKey, JSON.stringify(state)); window.dispatchEvent(new CustomEvent('course:saved')); storageMessage(''); return true; }
    catch (_) { storageMessage('瀏覽器目前存不進這次的進度，請到「我的進展」匯出檔案，才不會遺失作答跟筆記。'); return false; }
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

  function catalogue() { return window.LearningPath?.catalogue?.() || []; }
  function openWork(id) {
    if(id.startsWith('principal-') && window.PrincipalData && window.PrincipalLab){
      for(const scenario of window.PrincipalData.cases) for(const stage of scenario.stages) {
        if(id === 'principal-'+scenario.id+'-'+stage.id) {
          window.PrincipalLab.open({caseId:scenario.id,stageId:stage.id,tab:'cases'});
          setHash('principal-lab'); return true;
        }
      }
      return false;
    }
    const architecture = id.startsWith('architecture-'), changing = location.hash !== '#engineering-workshop';
    const accepted = data.course === 'dsa' ? window.CodeArena?.open(id) :
      window.DesignStudio?.open(id.replace(/^(design|architecture)-/, ''));
    if (accepted === false) return false;
    const jump = () => requestAnimationFrame(() => document.querySelector('[data-ds-jump="architecture"]')?.click());
    if (architecture && changing) window.addEventListener('hashchange', jump, {once:true});
    setHash('engineering-workshop');
    if (architecture && !changing) jump();
    if (!architecture) $('engineering-workshop').scrollIntoView({block:'start'});
    return true;
  }
  function renderWorkRecommendation() {
    const next = core.recommendWork(catalogue(), state, questions);
    if (!next) return;
    $('training-next-title').textContent = next.title;
    $('training-next-copy').textContent = next.reason;
    const action = document.querySelector('.training-workshop-link');
    action.textContent = (state.work[next.id] ? '繼續實作' : '開始實作') + ' · ' + (next.minutes || 20) + ' 分鐘';
    action.dataset.workId = next.id;
    action.onclick = event => {event.preventDefault(); openWork(next.id);};
  }
  function renderEvidence() {
    const tasks = catalogue(), evidence = core.workEvidence(state, tasks);
    const finalMetric = tasks.some(task => task.transferOf)
      ? metric('延伸題獨立通過', evidence.transferred)
      : metric('提示後獨立完成', evidence.assistedToIndependent);
    $('training-evidence-metrics').replaceChildren(metric('曾獨立通過', evidence.independent),
      metric('一週後再次通過', evidence.revisited), finalMetric);
    const body = $('training-evidence-list');
    const rows = evidence.rows.filter(row => row.independent).sort((a,b)=>b.lastIndependent-a.lastIndependent);
    if (!rows.length) {
      body.replaceChildren(el('p', '完成第一個實作後，這裡就會顯示你獨立通過和隔週重練的成果。','training-small'));
      return;
    }
    body.replaceChildren(...rows.map(row => {
      const item=el('div',null,'training-evidence-row'), info=el('div');
      info.append(el('strong',row.title));
      const milestones=['首次獨立通過 '+new Date(row.firstIndependent).toLocaleDateString('zh-TW')];
      if(row.firstAssisted<row.firstIndependent)milestones.push('從提示走到獨立完成');
      if(row.revisited)milestones.push('一週後再次通過');
      if(row.transferred)milestones.push('完成延伸題');
      info.append(el('p',milestones.join(' · '),'training-small'));
      if(!row.latest.passed || row.latest.assisted)info.append(el('span',row.latest.passed?'最新一次使用了提示':'最新解法仍有案例要修正','training-small'));
      const action=button('再挑戰',()=>openWork(row.id),'small-button');action.dataset.workId=row.id;
      item.append(info,action);return item;
    }));
  }
  function unfinished(s) { return !!s && s.cursor < s.ids.length; }
  function sessionFits(s) { return !!s && s.ids.every(id=>core.matchesTrack(byQuestion.get(id),data.course,state.settings.track)); }
  function pauseCurrent() {
    const s = state.session;
    if (unfinished(s) && (s.cursor > 0 || Object.keys(s.answers).length || s.draft?.response || s.draft?.hint || s.draft?.confidence === 'sure')) state.pausedSessions.push(s);
  }
  function resumePaused(index) {
    const saved = state.pausedSessions.splice(index, 1)[0];
    if (!saved) return;
    pauseCurrent(); state.session = saved; save(); renderDashboard();
    setHash('practice-session'); renderPractice();
    $('practice-session').scrollIntoView({block: 'start'}); $('practice-session').focus({preventScroll: true});
  }
  function start(mode, chapter, resume, lesson) {
    if (!(resume && unfinished(state.session) && sessionFits(state.session))) {
      const ids = core.select(questions, state, {mode: mode, chapter: chapter, lesson: lesson, track: chapter ? 'all' : state.settings.track}, Date.now());
      pauseCurrent();
      state.session = {ids: ids, cursor: 0, mode: mode || 'daily', started: Date.now(), answers: {}};
      save(); renderDashboard();
    }
    setHash('practice-session'); renderPractice();
    $('practice-session').scrollIntoView({block: 'start'}); $('practice-session').focus({preventScroll: true});
  }
  function startQuestions(ids, mode = 'lesson') {
    const valid = [...new Set(ids)].filter(id => byQuestion.has(id));
    if (!valid.length) return;
    pauseCurrent(); state.session = {ids: valid, cursor: 0, mode, started: Date.now(), answers: {}};
    save(); renderDashboard(); setHash('practice-session'); renderPractice();
  }
  function openAssessment(options = {}) {
    window.SkillAssessment?.start(options); setHash('skill-assessment');
  }
  function startDaily() {
    const goal = window.GrowthPath?.goalWork(state);
    if (goal?.assessment) { window.GrowthPath.openGoalWork(goal); return; }
    if (unfinished(state.session) && sessionFits(state.session)) { start('daily', null, true); return; }
    const followup = window.GrowthPath?.next(state);
    if (followup) { startQuestions([followup.question.id], 'transfer-repair'); return; }
    if (goal) { window.GrowthPath.openGoalWork(goal); return; }
    const pending = core.select(window.GrowthPath?.practicePool(state) || questions, state, {mode:'daily', track:state.settings.track}, Date.now());
    if (!pending.length) {
      const next = core.recommendWork(catalogue(), state, questions);
      if (next) { openWork(next.id); return; }
    }
    startQuestions(pending, 'daily');
  }
  function advancedActivity() {
    const events=[];
    const recall=window.RecallPractice?.snapshot?.();
    for(const [id,lesson] of Object.entries(recall?.lessons||{}))for(const review of lesson.reviews||[])events.push({id:'recall-'+id,when:review.when});
    for(const attempt of window.TransferLab?.snapshot?.().attempts||[])events.push({id:'transfer-'+attempt.family,when:attempt.at});
    for(const event of state.workHistory||[])if(event.id.startsWith('principal-'))events.push({id:event.id,when:event.when});
    events.push(...(window.EngineeringPath?.activities?.() || []));
    return events;
  }
  function renderGrowth() {
    const container = $('training-growth'); if (!container) return;
    const recall = window.RecallPractice?.summary() || {due:0, written:0};
    const first = el('section'), second = el('section');
    first.append(el('h3','把原理說清楚'),el('p',recall.due ? recall.due+' 個閉卷練習到期' : '試著用自己的話走一遍推理、改變條件或找反例，檢查這次到底學會了多少。'));
    const recallLink=link(recall.due?'回顧到期單元':'開始閉卷回想','recall-practice');
    recallLink.onclick=event=>{event.preventDefault();window.RecallPractice?.open();}; first.append(recallLink);
    const dsa=data.course==='dsa';
    const revisit=window.PrincipalLab?.progress?.().due||[];
    second.append(el('h3',dsa?'陌生題與工程實作':'Principal Engineer'),el('p',dsa?'自己構造反例、抓出程式毛病，完成能真正跑起來的工程專題。':'在成本、線上事故與需求變動的夾擊下，寫出一份經得起審閱的技術決策。'),link(dsa?'挑戰陌生題':'進入進階課程',dsa?'transfer-lab':'principal-lab'));
    if(revisit.length){const resume=link('回顧 '+revisit[0].title,'principal-lab');resume.onclick=event=>{event.preventDefault();window.PrincipalLab.open({caseId:revisit[0].id,tab:'cases'});setHash('principal-lab');};second.replaceChildren(el('h3','Principal Engineer'),el('p',revisit.length+' 個決策案例到期回顧'),resume);}
    container.replaceChildren(first,second);
    window.EngineeringPath?.recommendation(container);
  }
  function completedInSession(session) {
    return session ? session.ids.filter(id => session.answers?.[id]).length : 0;
  }
  function renderDashboard() {
    const now = Date.now(), pool = questions.filter(q => core.matchesTrack(q,data.course,state.settings.track)), summary = core.summary(pool, state, now);
    const ids = new Set(pool.map(q=>q.id));
    const workIds = new Set(catalogue().filter(item=>core.matchesTrack(item,data.course,state.settings.track)).map(item=>item.id));
    const learned = core.workEvidence(state,catalogue(),now).rows.filter(row=>row.independent && (workIds.has(row.id)||workIds.has(row.id.replace(/^architecture-/,'design-')))).length;
    window.LearningPath?.recommend($('training-recommendation'), {data, meta, state, start, startQuestions, openWork});
    renderGrowth();
    $('training-day').textContent = new Date().toLocaleDateString('zh-TW', {month: 'long', day: 'numeric', weekday: 'short'});
    const diagnostic = window.SkillAssessment?.summary?.() || {due:0,diagnosed:0,total:10,rows:[]};
    $('training-metrics').replaceChildren(metric('到期複驗與複習', summary.due + diagnostic.due), metric('已診斷題型', diagnostic.diagnosed + ' / ' + diagnostic.total), metric('曾獨立通過實作', learned));
    const ongoing = unfinished(state.session) && sessionFits(state.session);
    $('training-plan-title').textContent = ongoing ? '繼續完成這一組' : summary.due ? '把上次學過的觀念再解一次' : '先從一小組題目開始';
    $('training-plan-copy').textContent = ongoing ? '已作答 ' + completedInSession(state.session) + ' / ' + state.session.ids.length + ' 題，之前的答案與草稿都還留著。' : summary.repair ? '先回頭補上之前卡住的觀念，再穿插新的應用題；每一題都有推導和對應單元。' : '作答完先看推導，再回互動實驗驗證；到複習時間的題目會優先跳出來。';
    $('training-start').textContent = ongoing ? '繼續這一組' : '開始今天的訓練';
    $('training-minutes').value = String(state.settings.minutes); $('training-track').value = state.settings.track;
    const future = [...pool.map(q=>state.cards[q.id]),...diagnostic.rows.map(row=>({due:row.dueAt}))].filter(c => c && c.due > now).sort((a, b) => a.due - b.due);
    $('training-next-review').textContent = summary.due + diagnostic.due ? (summary.due + diagnostic.due) + ' 項已到複習時間。' : future.length ? '下一次複習：' + formatDue(future[0].due) + '。' : '做完第一組題目，系統就會幫你排好下次複習時間。';
    const paused = $('training-paused');
    if (paused) {
      const otherTrack=unfinished(state.session)&&!sessionFits(state.session);
      paused.hidden = !state.pausedSessions.length && !otherTrack;
      const modes = {daily:'每日訓練', diagnostic:'能力診斷', wrong:'錯題複習', due:'到期複習'};
      $('training-paused-list').replaceChildren(...state.pausedSessions.map((s, index) => {
        const row = el('div', null, 'training-weak-row');
        const q = byQuestion.get(s.ids[s.cursor]);
        const title = modes[s.mode] || meta.find(c => c.id === q?.chapter)?.short || '章節練習';
        const info = el('div'); info.append(el('strong', title), el('div', (s.cursor + 1) + ' / ' + s.ids.length + ' · ' + (q?.skill || ''), 'training-small'));
        row.append(info, button('繼續', () => resumePaused(index), 'small-button')); return row;
      }));
      if(otherTrack){
        const row=el('div',null,'training-weak-row'),info=el('div'),q=byQuestion.get(state.session.ids[state.session.cursor]);
        info.append(el('strong','上一組練習'),el('span',q?.skill||'','training-small'));
        row.append(info,button('繼續上一組',()=>{setHash('practice-session');renderPractice();},'small-button'));
        $('training-paused-list').prepend(row);
      }
    }
    const week = [], advancedEvents=advancedActivity();
    for (let i = 6; i >= 0; i--) {
      const date = new Date(now); date.setDate(date.getDate() - i);
      const key = core.dayKey(date.getTime());
      const count = new Set(state.history.filter(h => ids.has(h.id) && core.dayKey(h.when) === key).map(h=>h.id)).size;
      const work = new Set((state.workHistory || []).filter(w => (workIds.has(w.id)||workIds.has(w.id.replace(/^architecture-/,'design-'))) && core.dayKey(w.when) === key).map(w=>w.id)).size;
      const reflection=new Set(advancedEvents.filter(e=>core.dayKey(e.when)===key).map(e=>e.id)).size;
      const cell = el('div', null, 'training-day-cell');
      cell.setAttribute('aria-label', date.toLocaleDateString('zh-TW') + '，' + count + ' 道題目，' + work + ' 個工程練習，' + reflection + ' 個回想與進階挑戰');
      const bar = el('div', null, 'training-day-bar'); bar.style.setProperty('--activity', String(Math.min(100, (count + work + reflection) * 12.5)) + '%');
      cell.append(el('span', ['日', '一', '二', '三', '四', '五', '六'][date.getDay()]), bar, el('strong', count + work + reflection)); week.push(cell);
    }
    $('training-week').replaceChildren(...week);
    renderWorkRecommendation();
    const weak = pool.filter(q => state.cards[q.id]?.lastScore === 0).sort((a, b) => (state.cards[b.id].confidence === 'sure') - (state.cards[a.id].confidence === 'sure') || state.cards[a.id].due - state.cards[b.id].due).slice(0, 3);
    $('training-weak').replaceChildren(...(weak.length ? weak.map(q => {
      const row = el('div', null, 'training-weak-row');
      row.append(link(q.skill, q.lesson), button('再練', () => start('wrong', q.chapter), 'small-button'));
      return row;
    }) : [el('p', summary.practiced ? '目前沒有卡住待修正的題目，去挑個工程挑戰，把學到的方法串成完整設計吧。' : '先做一次能力診斷，就能找出最值得優先補強的地方。', 'training-small')]));
    window.GrowthPath?.daily({data,meta,state,start,startQuestions,openWork});
    dailyCoach?.render();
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
    const variants = questions.filter(item => item.id !== q.id && item.lesson === q.lesson);
    if (variants.length) footer.append(button('換一道同觀念', () => startQuestions(variants.map(item => item.id), 'transfer'), 'small-button'));
    panel.append(footer); return panel;
  }
  function renderPractice() {
    const body = $('practice-content'), s = state.session;
    body.replaceChildren();
    if (!s) {
      body.append(el('p', '挑一個起點開始吧，每次作答的推導、錯題跟下次複習時間都會幫你留著。'));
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
      body.append(el('p', s.ids.length ? '這組共作答 ' + answers.length + ' 題，其中有 ' + independent.filter(a => a.correct).length + ' 題是靠自己獨立答對的。' : '目前這類都練完了，可以改練新題，或到工作室挑一個完整的工程挑戰。'));
      if (answers.some(a => a.assisted)) body.append(el('p', '看過提示才答對的題目，已經排進短期複習清單。', 'training-small'));
      const actions = el('div', null, 'training-actions');
      actions.append(button('看看我的進展', () => setHash('learning-progress'), 'button primary'), button('選其他練習', () => {state.session = null; save(); renderPractice();}), link('做工程挑戰', 'engineering-workshop'));
      const nextWork = core.recommendWork(catalogue(),state,questions,{chapters:[...new Set(s.ids.map(id=>byQuestion.get(id)?.chapter))]});
      if(nextWork){
        const task=el('section',null,'practice-apply');task.append(el('h3',data.course==='dsa'?'把方法寫成程式':'用這個觀念做設計'),el('p',nextWork.title));
        const action=button('開始實作',()=>openWork(nextWork.id),'button primary');action.dataset.workId=nextWork.id;task.append(action);body.append(task);
      }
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
    const progress = el('progress'); progress.max = s.ids.length; progress.value = completedInSession(s); progress.setAttribute('aria-label', '本組作答進度');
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
    const hint = el('details', null, 'practice-hint'); hint.append(el('summary', '需要提示'), el('p', q.hint || '先想一下這個方法保證什麼不變量，再把題目的數字代進去試算。'));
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
    const totals=window.CourseLearningCoach.answerStats([...(state.history||[]),...(window.SkillAssessment?.snapshot?.().attempts||[])]);
    $('learning-progress-summary').replaceChildren(metric('閱讀題庫已練', summary.practiced + ' / ' + questions.length), metric('閱讀題複習通過', summary.retained), metric('累計獨立答對率', totals.rate === null ? '—' : totals.rate + '%'));
    const evidence = core.workEvidence(state,catalogue());
    const names = {new: '未練', repair: '待補強', due: '到期', learning: '學習中', retained: '複習通過'};
    $('training-chapter-progress').replaceChildren(...meta.map(chapter => {
      const qs = questions.filter(q => q.chapter === chapter.id), practiced = qs.filter(q => state.cards[q.id]), correct = qs.filter(q => state.cards[q.id]?.lastScore === 1), retained = qs.filter(q => core.retained(state.cards[q.id]));
      const row = el('div', null, 'training-chapter-row'), info = el('div');
      info.append(link(chapter.number + ' ' + chapter.short, chapter.id));
      const counts=new Map();for(const q of qs){const status=core.status(state.cards[q.id],Date.now());counts.set(status,(counts.get(status)||0)+1);}const statuses=[...counts].map(([status,count])=>names[status]+' '+count+' 題');
      const projects=evidence.rows.filter(item=>item.independent && (item.chapters||[]).includes(chapter.id)).length;
      info.append(el('span',statuses.join(' · ')+(projects?' · '+projects+' 個實作獨立通過':''),'training-small'));
      const progress = el('progress'); progress.max = qs.length || 1; progress.value = correct.length; progress.setAttribute('aria-label', chapter.short + '，最近獨立答對 ' + correct.length + ' / ' + qs.length);
      row.append(info, progress, el('span', practiced.length + ' / ' + qs.length, 'training-small'), button(practiced.length ? '再練' : '開始', () => start('chapter', chapter.id), 'small-button')); return row;
    }));
    renderEvidence();
    dailyCoach?.progress($('learning-progress'));
    window.GrowthPath?.mountProgress($('learning-progress'));
    const recall=window.RecallPractice?.summary();
    let advanced=$('learning-recall-progress');
    if(!advanced){advanced=el('p',null,'training-small');advanced.id='learning-recall-progress';$('learning-progress-summary').after(advanced);}
    if(recall)advanced.textContent='閉卷練習：'+recall.written+' 節有推理草稿 · '+recall.reviewed+' 節完成自評 · '+recall.due+' 節到期回顧。';
    const principal=window.PrincipalLab?.progress?.(), transfer=window.TransferLab?.snapshot?.();
    if(principal)advanced.textContent+=' Principal：'+principal.objectivePassed+' / '+principal.totalStages+' 階段計算通過 · '+principal.selfReviewed+' 階段理由自評完成。';
    if(transfer){const independent=new Set(transfer.attempts.filter(a=>a.passed&&!a.assisted).map(a=>a.family));advanced.textContent+=' 陌生題：'+independent.size+' / '+window.TransferLab.families.length+' 類型曾獨立通過。';}
    const engineering=window.EngineeringPath?.summary?.();
    let projectProgress=$('learning-engineering-progress');
    if(!projectProgress){projectProgress=el('p',null,'training-small');projectProgress.id='learning-engineering-progress';advanced.after(projectProgress);}
    if(engineering){projectProgress.replaceChildren(document.createTextNode('工程作品：'+engineering.completed+' / '+engineering.total+' 項自我檢查完成 · '+engineering.reviewed+' 項有本版回饋 · '+engineering.due+' 項到期回顧。 '),link('繼續工程實戰','engineering-path'));}
    let soloProgress=$('learning-leadership-progress');
    if(engineering?.soloTotal){
      if(!soloProgress){soloProgress=el('p',null,'training-small');soloProgress.id='learning-leadership-progress';projectProgress.after(soloProgress);}
      soloProgress.textContent='領導力獨練：'+engineering.soloCompleted+' / '+engineering.soloTotal+' 題完成 · '+engineering.soloRounds+' 輪練習。';
    }
    const work = Object.values(state.work).sort((a, b) => b.last - a.last);
    $('training-work-progress').replaceChildren(...(work.length ? work.map(item => {
      const row = el('div', null, 'training-work-row');
      const target = link('開啟工作室', 'engineering-workshop');
      target.dataset.workId = item.id;
      target.addEventListener('click', event => {event.preventDefault();openWork(item.id);});
      const principalWork=item.id.startsWith('principal-');
      if(principalWork)target.textContent='開啟決策演練';
      row.append(el('strong', item.skill || item.id), el('span', principalWork ? '曾提交討論 · 計算通過／理由自評' : (item.passed ? '通過' : '繼續調整') + (item.assisted ? ' · 參考解答後' : '') + ' · ' + Math.round(item.score * 100) + '%'), target);
      return row;
    }) : [el('p', '從第一個工程挑戰開始吧，之後通過的案例與最近一次評分都會顯示在這裡。')]));
  }
  function download(filename, text, type) {
    const blob = new Blob([text], {type: type || 'text/plain;charset=utf-8'}), url = URL.createObjectURL(blob);
    const anchor = el('a'); anchor.href = url; anchor.download = filename; document.body.append(anchor); anchor.click(); anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function buildBundle() {
    const bundle = {format: 'course-learning-progress', version: 1, course: data.course, exportedAt: new Date().toISOString(), training: state, storage: {}, inventory: Object.fromEntries((window.EngineeringData?.modules || []).map(m => [m.id, m.checkpoints.map(c => ({id:c.id,title:c.title}))]))};
    const liveWorkshop = (window.CodeArena || window.DesignStudio)?.snapshot?.();
    const liveReader = window.CourseReaderState?.snapshot?.();
    for (const [key, live] of [[workshopStorageKey, liveWorkshop], [readerStorageKey, liveReader], ...extensionModules().map(m=>[m.storageKey,m.snapshot?.()])]) {
      if (live) bundle.storage[key] = live;
      else {try { const value = localStorage.getItem(key); if (value) bundle.storage[key] = JSON.parse(value); } catch (_) {}}
    }
    return bundle;
  }
  function exportProgress() {
    const bundle = buildBundle();
    download(data.course + '-learning-progress.json', JSON.stringify(bundle, null, 2), 'application/json');
    $('training-import-status').textContent = '已匯出練習、複習時間、工程作品、評審回饋與草稿。';
  }
  function mergeBundle(local, remote) {
    const result = {...local, training: window.ProgressTransfer.training(local.training, remote.training, core, questions), storage: {}};
    result.storage[readerStorageKey] = window.ProgressTransfer.reader(local.storage[readerStorageKey], remote.storage?.[readerStorageKey]);
    result.storage[workshopStorageKey] = window.ProgressTransfer.workshop(local.storage[workshopStorageKey], remote.storage?.[workshopStorageKey]);
    for (const module of extensionModules()) {
      const key=module.storageKey;
      result.storage[key]=module.merge(local.storage?.[key],remote.storage?.[key]);
    }
    return result;
  }
  function applyBundle(bundle, options = {}) {
    const next = core.restore(bundle.training, data.course, questions), keys = [storageKey, workshopStorageKey, readerStorageKey, ...extraStorageKeys()], before = {}, changed = [];
    try {
      for (const key of keys) before[key] = localStorage.getItem(key);
      for (const key of keys) {
        const value = key === storageKey ? next : bundle.storage?.[key];
        if (value == null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(value));
        changed.push(key);
      }
    } catch (error) {
      for (const key of changed.reverse()) {try {if (before[key] == null) localStorage.removeItem(key); else localStorage.setItem(key, before[key]);} catch (_) {}}
      throw new Error('瀏覽器存不進這份進度。同步檔還沒動到，等空間清出來或換個環境再匯入就好。');
    }
    state = next;
    for (const key of keys) if (before[key] !== localStorage.getItem(key)) window.dispatchEvent(new StorageEvent('storage', {key, oldValue:before[key], newValue:localStorage.getItem(key), storageArea:localStorage}));
    window.dispatchEvent(new CustomEvent('course:import',{detail:{reload:options.reload!==false}}));
    if (options.reload !== false) location.reload();
    else {renderDashboard();if(activePane==='learning-progress')renderProgress();}
  }
  function portfolio() {
    const summary = core.summary(questions, state, Date.now());
    const lines = ['# ' + (data.course === 'dsa' ? '演算法' : '系統設計') + '學習成果', '', '匯出日期：' + new Date().toLocaleDateString('zh-TW'), '', '已練 ' + summary.practiced + ' / ' + questions.length + ' 題；間隔複習通過 ' + summary.retained + ' 題。', '', '## 工程挑戰', ''];
    const evidence=core.workEvidence(state,catalogue());
    const milestone = catalogue().some(task => task.transferOf)
      ? '延伸題獨立通過 '+evidence.transferred : '提示後獨立完成 '+evidence.assistedToIndependent;
    lines.push('曾獨立通過 '+evidence.independent+' 個實作；一週後再次通過 '+evidence.revisited+' 個；'+milestone+' 個。','');
    for(const row of evidence.rows.filter(item=>item.independent)){
      lines.push('- '+row.title+'：首次獨立通過 '+new Date(row.firstIndependent).toLocaleDateString('zh-TW')+
        (row.revisited?'；一週後再次通過':'')+(row.transferred?'；完成延伸題':'')+
        (!row.latest.passed?'；最新解法仍需修正':''), '');
    }
    const savedWorkshop=(window.CodeArena||window.DesignStudio)?.snapshot?.();
    if(data.course==='dsa'&&savedWorkshop){
      for(const task of catalogue()){
        const js=savedWorkshop.drafts?.[task.id],py=savedWorkshop.pythonDrafts?.[task.id];
        if(!state.work[task.id])continue;
        lines.push('### '+task.title,'','對應單元：'+task.lesson,'');
        if(js)lines.push('~~~~javascript',js,'~~~~','');
        if(py)lines.push('~~~~python',py,'~~~~','');
      }
    }
    if(data.course==='sd'&&window.DesignStudio?.portfolio){
      for(const item of window.DesignStudio.portfolio(savedWorkshop)){
        lines.push('### '+item.title,'');
        const labels={requirements:'需求與目標',estimate:'容量估算',decisions:'方案與取捨',failure:'故障處理',validation:'驗證方式'};
        for(const [key,value] of Object.entries(item.reasoning||{}))if(value?.trim())lines.push('#### '+(labels[key]||key),'',value,'');
        if(item.notes?.trim())lines.push('#### 設計筆記','',item.notes,'');
        for(const field of window.DesignStudio.reasoningFields||[]){const review=item.reasoningReviews?.[field.key];if(review)lines.push('- '+field.label+'：自評 '+review.level+' / 3；'+(review.evidence||''),'');}
        lines.push('#### 參數與測試結果','','~~~~json',JSON.stringify({values:item.values,results:item.results},null,2),'~~~~','');
      }
    }
    for (const work of Object.values(state.work)) lines.push('### ' + (work.skill || work.id), '', '最近評分：' + Math.round(work.score * 100) + '%；' + (work.passed ? '通過' : '待修正') + (work.assisted ? '；參考解答後作答' : '') + '。練習 ' + work.attempts + ' 次。', '');
    if (!Object.keys(state.work).length) lines.push('尚未提交工程挑戰。', '');
    lines.push('## 學習筆記', '');
    for (const [id, text] of Object.entries(state.notes)) {
      if (!text.trim()) continue;
      lines.push('### ' + ($(id)?.textContent || id), '', text, '');
    }
    lines.push('## 待複習', '');
    for (const q of questions.filter(q => state.cards[q.id]?.lastScore === 0)) lines.push('- ' + q.skill + '：' + q.prompt);
    for (const module of extensionModules()) if (module.exportMarkdown) lines.push('',module.exportMarkdown(),'');
    download(data.course + '-learning-portfolio.md', lines.join('\n'), 'text/markdown;charset=utf-8');
  }
  function route(target, chapter) {
    const inHub = target === hub || hub.contains(target);
    hub.hidden = !!chapter || !inHub;
    if (!hub.hidden) {
      const pane = target.closest('.training-pane');
      activePane = pane?.id || 'learning-today';
      for (const p of hub.querySelectorAll(':scope > .training-pane')) p.hidden = p.id !== activePane;
      for (const a of hub.querySelectorAll('.training-nav a')) {
        const navigation = activePane === 'learning-today' ? 'learning-hub' : ['learning-path', 'learning-progress'].includes(activePane) ? activePane : 'practice-library';
        const current = a.hash === '#' + navigation;
        if (current) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
      }
      const navigation=hub.querySelector('.training-nav'), selected=navigation?.querySelector('[aria-current="page"]');
      if(navigation&&selected&&navigation.scrollWidth>navigation.clientWidth){
        const box=navigation.getBoundingClientRect(), item=selected.getBoundingClientRect();
        if(item.left<box.left||item.right>box.right)navigation.scrollLeft+=(item.left+item.right-box.left-box.right)/2;
      }
      if (activePane === 'learning-today') renderDashboard();
      if (activePane === 'skill-assessment') window.SkillAssessment?.mount($('skill-assessment-content'));
      if (activePane === 'professional-practice') {showCareer(!!target.closest('#career-training-panel'));window.ProfessionalPractice?.refresh?.();window.CareerTraining?.refresh?.();}
      if (activePane === 'study-dialogue') window.StudyDialogue?.refresh?.();
      if (activePane === 'practice-session') renderPractice();
      if (activePane === 'learning-progress') renderProgress();
      if (activePane === 'recall-practice') window.RecallPractice?.mount($('recall-content'));
      if (activePane === 'transfer-lab') window.TransferLab?.mount($('transfer-lab-content'));
      if (activePane === 'principal-lab') window.PrincipalLab?.mount($('principal-lab-content'));
      if (activePane === 'engineering-path') window.EngineeringPath?.mount($('engineering-path-content'));
      if (activePane === 'learning-path') { window.LearningPath?.mount($('learning-path-content'), {data, meta, state, start, startQuestions, openWork}); window.GrowthPath?.mountPath($('learning-path-content'), {data,meta,state,start,startQuestions,openWork}); const professional = link('專業實戰與可審閱作品', 'professional-practice'); professional.className='professional-route-link'; $('learning-path-content').prepend(professional); }
      if (activePane === 'engineering-workshop' && !workshopMounted) {
        (window.CodeArena || window.DesignStudio)?.mount($('workshop-content')); workshopMounted = true;
      }
    }
    const tools = $('reader-practice');
    if (tools) {
      const readingLesson = !!chapter && !document.body.classList.contains('is-chapter-gallery');
      tools.hidden = !readingLesson;
      if (readingLesson) {
        activeLesson = target.closest('.lesson-unit')?.dataset.lesson || (target.closest('article')?.querySelector('.lesson-unit')?.dataset.lesson);
        $('reader-recall-button').onclick = () => window.RecallPractice?.open(activeLesson);
        $('reader-dialogue-button').onclick = () => {const unit=document.querySelector('.lesson-unit[data-lesson="'+CSS.escape(activeLesson||'')+'"]');window.StudyDialogue?.open((unit?.innerText||$(activeLesson)?.textContent||'').slice(0,6000));setHash('study-dialogue');};
        $('reader-practice-button').onclick = () => start('lesson', chapter.id, false, activeLesson);
        $('reader-return-practice').hidden = !state.session || state.session.cursor >= state.session.ids.length;
        $('reader-return-practice').onclick = () => setHash('practice-session');
        $('reader-note').value = state.notes[activeLesson] || '';
        $('reader-note-status').textContent = '';
      }
    }
  }
  $('hero-training-start')?.addEventListener('click', event => {event.preventDefault(); dailyCoach ? dailyCoach.start() : startDaily();});
  $('training-start').addEventListener('click', () => dailyCoach ? dailyCoach.start() : startDaily());
  $('training-diagnostic').addEventListener('click', () => openAssessment({minutes:state.settings.minutes}));
  $('training-minutes').addEventListener('change', event => {state.settings.minutes = Number(event.target.value); save(); renderDashboard();});
  $('training-track').addEventListener('change', event => {
    state.settings.track = event.target.value;
    save();renderDashboard();
  });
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
      const projects = Object.values(bundle.storage?.[data.course + '-engineering-path-v1']?.projects || {});
      const checkpoints = projects.flatMap(project => Object.values(project.checkpoints || {}));
      const artifacts = checkpoints.filter(row => typeof row.artifact === 'string' && row.artifact.trim()).length;
      const feedback = checkpoints.reduce((total, row) => total + (Array.isArray(row.feedback) ? row.feedback.length : 0), 0);
      const reasoning = projects.flatMap(project => Object.values(project.exercises || {})).flatMap(row => [row, ...(Array.isArray(row.history) ? row.history : [])]).filter(row => typeof row.answer === 'string' && row.answer.trim()).length;
      const engineering = artifacts || feedback || reasoning ? '；工程實戰含 ' + artifacts + ' 份作品、' + feedback + ' 份評審回饋、' + reasoning + ' 份推理紀錄' : '';
      const diagnostics = bundle.storage?.[data.course+'-skill-assessment-v1']?.attempts?.length || 0;
      const workRows = [...Object.values(bundle.storage?.[data.course+'-professional-practice-v1']?.rows||{}),...Object.values(bundle.storage?.[data.course+'-career-training-v1']?.rows||{})];
      const works = workRows.filter(row=>Object.values(row.work||{}).some(value=>typeof value==='string'&&value.trim())).length;
      const conversations = (bundle.storage?.[data.course+'-study-dialogue-v1']?.sessions||[]).filter(row=>row.context?.trim()||row.draft?.trim()||row.turns?.length).length;
      const parts = [count.practiced?count.practiced+' 題閱讀練習':'',Object.keys(candidate.notes).length?Object.keys(candidate.notes).length+' 則筆記':'',diagnostics?diagnostics+' 次能力診斷':'',works?works+' 份作品（含草稿）':'',conversations?conversations+' 段推理對話':''].filter(Boolean);
      output.textContent = '檔案包含 '+(parts.length?parts.join('、'):'尚未作答的學習設定')+engineering+'。';
      const keepBoth = button('合併兩份進度', () => {
        const local = buildBundle(), remote = restoreCandidate;
        if (!remote) return;
        const merged = mergeBundle(local, {training: remote.state, storage: remote.storage});
        restoreCandidate = {state: merged.training, storage: merged.storage};
        output.textContent = '已合併作答、閱讀、筆記與未完成練習。';
        preview.querySelector('[data-import-replace]').click();
      }, 'button primary');
      const replace = button('匯入這份進度', () => {
        if (!restoreCandidate) return;
        const candidate = restoreCandidate, keys = [storageKey, workshopStorageKey, readerStorageKey, ...extraStorageKeys()], original = {}, changed = [];
        let keyInProgress = storageKey;
        try {
          for (const key of keys) original[key] = localStorage.getItem(key);
          const writes = {[storageKey]: JSON.stringify(candidate.state)};
          for (const key of [workshopStorageKey, readerStorageKey, ...extraStorageKeys()]) writes[key] = Object.prototype.hasOwnProperty.call(candidate.storage, key) ? JSON.stringify(candidate.storage[key]) : null;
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
      }, 'button secondary');
      replace.dataset.importReplace = 'true';
      preview.append(el('p', '「合併兩份進度」會把兩台裝置的作答和筆記都留下來；選「匯入這份進度」則會整份覆蓋掉目前的資料。'), keepBoth, replace, button('取消', () => {restoreCandidate = null; preview.hidden = true; output.textContent = '已取消匯入。';}));
      preview.hidden = false;
    } catch (error) { output.textContent = '匯入失敗：' + error.message; }
  });
  if ($('reader-note')) $('reader-note').addEventListener('input', event => {
    if (!activeLesson) return;
    state.notes[activeLesson] = event.target.value.slice(0, 64000); const saved = save();
    $('reader-note-status').textContent = saved ? '已保存' : '暫存於本頁';
  });
  document.addEventListener('course:route', event => {
    if (!event.detail?.chapter || !event.detail?.unit || !$('reader-note')) return;
    activeLesson = event.detail.unit; $('reader-note').value = state.notes[activeLesson] || ''; $('reader-note-status').textContent = '';
  });
  window.addEventListener('storage', event => {
    if (event.key !== storageKey || !event.newValue) return;
    try {
      const latest = localStorage.getItem(storageKey);
      if (!latest) return;
      const updated = core.restore(JSON.parse(latest), data.course, questions);
      const changed = JSON.stringify(state.session) !== JSON.stringify(updated.session);
      if (!changed) updated.session = state.session;
      state = updated; renderDashboard();
      if (!hub.hidden && activePane === 'practice-session' && changed) renderPractice();
      if (!hub.hidden && activePane === 'learning-progress') renderProgress();
      if (activeLesson && !$('reader-practice')?.hidden && document.activeElement !== $('reader-note')) $('reader-note').value = state.notes[activeLesson] || '';
    } catch (_) { /* Keep the current usable state if another tab's saved data is invalid. */ }
  });
  window.addEventListener('course:attempt', event => {state = core.recordWork(state, event.detail, Date.now()); save(); renderDashboard();});
  window.CourseTraining = {route, start, startQuestions, openWork, snapshot: () => JSON.parse(JSON.stringify(state)), exportProgress, buildBundle, mergeBundle, applyBundle};
  window.SkillAssessment = window.CourseSkillAssessment?.create({course:data.course});
  window.ProfessionalPractice = window.CourseProfessionalTracks?.mount($('professional-content'), {course:data.course,onChange:()=>window.dispatchEvent(new CustomEvent('course:saved',{detail:{source:'professional-practice'}}))});
  window.StudyDialogue = window.CourseStudyDialogue?.mount($('study-dialogue-content'), {course:data.course});
  window.CareerTraining = window.CourseCareerTraining?.mount($('career-training'), {
    course:data.course,
    dialogue:()=>window.StudyDialogue?.snapshot?.(),
    onBack:()=>{showCareer(false);setHash('professional-practice');},
    onReview:packet=>{window.StudyDialogue?.openReview(packet);setHash('study-dialogue');},
    onOpenNative:id=>{showCareer(false);window.ProfessionalPractice?.open(id);},
    onChange:()=>window.dispatchEvent(new CustomEvent('course:saved',{detail:{source:'career-training'}}))
  });
  function showCareer(visible){$('career-training-panel').hidden=!visible;$('professional-content').hidden=visible;}
  if(window.CareerTraining){const openCareer=window.CareerTraining.open;window.CareerTraining.open=(id,context)=>{showCareer(true);openCareer?.(id,context);setHash('career-training');$('career-training').scrollIntoView({block:'start'});};}

  dailyCoach = window.CourseLearningCoach?.mount({course:data.course,training:()=>state,legacyStart:startDaily,openAssessment,openWork});
  let refreshScheduled=false;
  window.addEventListener('course:saved',()=>{if(refreshScheduled)return;refreshScheduled=true;queueMicrotask(()=>{refreshScheduled=false;if(!hub.hidden&&activePane==='learning-today')renderDashboard();if(!hub.hidden&&activePane==='learning-progress')renderProgress();});});
  window.CourseSync?.mount?.();
  window.CourseService?.mount?.();
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!hub.hidden&&activePane==='learning-today')renderDashboard();});
  renderDashboard();
})();
