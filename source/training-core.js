/* Shared, deterministic practice scheduling for both offline courses. */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.TrainingCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const DAY = 86400000, INTERVALS = [0, 1, 3, 7, 14, 30, 60];
  function dayKey(time) {
    const d = new Date(time);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function initial(course) {
    return {version: 1, course: course, settings: {minutes: 15, track: 'all'}, cards: {}, history: [], work: {}, workHistory: [], notes: {}, session: null, pausedSessions: []};
  }
  function grade(question, input) {
    if (question.type === 'choice') {
      if (input === '' || input === null || input === undefined) return {valid: false, message: '請選一個答案。'};
      const value = Number(input);
      if (!Number.isInteger(value) || value < 0 || value >= question.choices.length) return {valid: false, message: '請選一個答案。'};
      return {valid: true, correct: value === question.answer, answer: value};
    }
    const raw = String(input ?? '').trim();
    if (!raw || !/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(raw) || !Number.isFinite(Number(raw))) {
      return {valid: false, message: '請輸入有效的有限數值，例如 0、2.5 或 1e3。'};
    }
    const value = Number(raw);
    return {valid: true, correct: Math.abs(value - question.answer) <= (question.tolerance ?? 1e-9), answer: value};
  }
  function record(state, question, result, now) {
    if (!result.valid) return state;
    const previous = state.cards[question.id] || {attempts: 0, correct: 0, lapses: 0, stage: 0, due: 0};
    const independent = !!result.correct && !result.assisted;
    const eligible = independent && (!previous.attempts || now >= previous.due);
    let stage = previous.stage;
    let due = previous.due;
    if (!independent) {
      stage = 0;
      due = now + 10 * 60000;
    } else if (eligible) {
      stage = Math.min(INTERVALS.length - 1, stage + 1);
      due = now + INTERVALS[stage] * DAY;
    }
    const card = {
      attempts: previous.attempts + 1,
      correct: previous.correct + (independent ? 1 : 0),
      lapses: previous.lapses + (!result.correct ? 1 : 0),
      stage: stage, due: due, last: now, lastDay: dayKey(now),
      lastScore: independent ? 1 : 0, assisted: !!result.assisted,
      confidence: result.confidence || 'unsure'
    };
    const event = {id: question.id, chapter: question.chapter, skill: question.skill, when: now, correct: !!result.correct, assisted: !!result.assisted, confidence: card.confidence, answer: result.answer};
    return Object.assign({}, state, {cards: Object.assign({}, state.cards, {[question.id]: card}), history: state.history.concat(event)});
  }
  function status(card, now) {
    if (!card || !card.attempts) return 'new';
    if (card.lastScore === 0) return 'repair';
    if (card.due <= now) return 'due';
    if (card.stage >= 3) return 'retained';
    return 'learning';
  }

  function retained(card) { return !!card && card.stage >= 3 && card.lastScore === 1; }
  function workEvidence(state, catalogue = [], now = Date.now()) {
    const meta = new Map(catalogue.map(item => [item.id, item]));
    const grouped = new Map();
    for (const item of state.workHistory || []) {
      if (!(item.when <= now && !item.id.startsWith('principal-'))) continue;
      if (!grouped.has(item.id)) grouped.set(item.id, []);
      grouped.get(item.id).push(item);
    }
    for (const work of Object.values(state.work || {})) {
      if (!grouped.has(work.id) && work.last <= now && !work.id.startsWith('principal-')) grouped.set(work.id, [{...work, when: work.last}]);
    }
    const rows = [];
    for (const [id, recorded] of grouped) {
      const events = recorded.slice().sort((a,b) => a.when-b.when);
      const independent = events.filter(item => item.passed && !item.assisted);
      const first = independent[0]?.when, last = independent.at(-1)?.when;
      const item = meta.get(id) || {}, saved = state.work[id] || {};
      rows.push({id, title: item.title || saved.skill || id, chapter: item.chapter || saved.chapter,
        chapters: item.chapters || item.relatedChapters || [item.chapter || saved.chapter],
        attempts: events.length, firstIndependent: first, lastIndependent: last,
        firstAssisted: events.find(event => event.assisted)?.when,
        independent: independent.length > 0, revisited: independent.length > 1 && last-first >= 7*DAY,
        latest: events.at(-1), transferOf: item.transferOf || '', transferred: false});
    }
    const byId = new Map(rows.map(row => [row.id,row]));
    for (const row of rows) {
      const base = byId.get(row.transferOf);
      row.transferred = !!base?.independent && row.independent && row.lastIndependent > base.firstIndependent;
    }
    return {rows, independent: rows.filter(row => row.independent).length,
      revisited: rows.filter(row => row.revisited).length, transferred: rows.filter(row => row.transferred).length,
      assistedToIndependent: rows.filter(row => row.independent && row.firstAssisted < row.firstIndependent).length};
  }
  function recommendWork(catalogue, state, questions, options = {}, now = Date.now()) {
    const evidence = workEvidence(state, catalogue, now), byId = new Map(evidence.rows.map(row => [row.id,row]));
    const chapters = options.chapters || [];
    const recent = state.history.filter(item => !item.assisted && item.correct).slice(-8).map(item => item.chapter);
    const weak = questions.filter(q => state.cards[q.id]?.lastScore === 0).map(q => q.chapter);
    const pool = catalogue.filter(item => matchesTrack(item,state.course,options.track || state.settings.track));
    function rank(item) {
      const row = byId.get(item.id), related = item.chapters || item.relatedChapters || [item.chapter];
      if (chapters.length && !related.some(chapter => chapters.includes(chapter))) return 20;
      if (row && !row.latest.passed) return 0;
      if (row?.independent && now-row.lastIndependent >= 7*DAY) return 1;
      if (!row?.independent && item.transferOf && byId.get(item.transferOf)?.independent) return 2;
      if (!row?.independent && related.some(chapter => recent.includes(chapter) || weak.includes(chapter) || chapters.includes(chapter))) return 3;
      if (!row?.independent) return 4;
      return dayKey(row.latest.when) === dayKey(now) ? 8 : 6;
    }
    pool.sort((a,b) => rank(a)-rank(b) ||
      (Number(a.chapter?.slice(-2))||99)-(Number(b.chapter?.slice(-2))||99) ||
      (Number(a.level)||1)-(Number(b.level)||1) || (Number(a.minutes)||20)-(Number(b.minutes)||20));
    const item = pool[0];
    if (!item) return null;
    const row = byId.get(item.id), score = rank(item);
    const reason = score === 0 ? '延續上次還沒解開的地方' :
      score === 1 ? '已經隔了一週，再做一次確認自己還能獨立完成' :
      score === 2 ? '把已經掌握的方法拿來挑戰延伸題' :
      score === 3 ? '把剛練過的觀念整合進完整任務' :
      row?.independent ? '隔一陣子重新實作，檢查自己還記不記得關鍵取捨' : '挑一個可以具體驗收的實作來做';
    return {...item, reason, revisit: score === 1};
  }

  function choiceOrder(length, rng) {
    const random = rng || Math.random, order = Array.from({length: length}, (_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.min(i, Math.floor(random() * (i + 1)));
      const value = order[i]; order[i] = order[j]; order[j] = value;
    }
    return order;
  }
  function matchesTrack(question, course, track) {
    if (track !== 'ai') return true;
    const n = Number(question.chapter.slice(-2));
    return course === 'sd' ? n >= 17 : [3, 6, 7, 9, 11, 13, 16, 17, 18, 21, 23, 25].includes(n);
  }
  function select(questions, state, options, now) {
    const opts = options || {};
    let pool = questions.filter(q => matchesTrack(q, state.course, opts.track || state.settings.track));
    if (opts.chapter) pool = pool.filter(q => q.chapter === opts.chapter);
    if (opts.skill) pool = pool.filter(q => q.skill === opts.skill);
    if (opts.lesson) pool = pool.filter(q => q.lesson === opts.lesson);
    if (opts.mode === 'wrong') pool = pool.filter(q => state.cards[q.id]?.lastScore === 0);
    if (opts.mode === 'due') pool = pool.filter(q => state.cards[q.id] && state.cards[q.id].due <= now);
    if ((!opts.mode || opts.mode === 'daily') && !opts.chapter) pool = pool.filter(q => !state.cards[q.id] || state.cards[q.id].due <= now);
    if (opts.mode === 'diagnostic') {
      const chapters = [...new Set(pool.map(q => q.chapter))];
      const picked = [];
      const count = Math.min(8, chapters.length);
      for (let i = 0; i < count; i++) {
        const chapter = chapters[Math.floor(i * chapters.length / count)];
        const items = pool.filter(q => q.chapter === chapter);
        picked.push(items[i % items.length].id);
      }
      return picked;
    }
    const rank = q => {
      const c = state.cards[q.id];
      if (c && c.due <= now) return c.lastScore === 0 ? 0 : 1;
      if (!c) return 2;
      if (c.lastScore === 0) return 3;
      return 4;
    };
    const weaknesses = new Map();
    for (const q of questions) {
      const c = state.cards[q.id];
      if (c?.lastScore === 0) weaknesses.set(q.chapter, (weaknesses.get(q.chapter) || 0) + 1);
    }
    pool.sort((a, b) => rank(a) - rank(b) || (weaknesses.get(b.chapter) || 0) - (weaknesses.get(a.chapter) || 0) || (a.difficulty || 1) - (b.difficulty || 1) || a.chapter.localeCompare(b.chapter) || a.id.localeCompare(b.id));
    let minutes = 0;
    const limit = Number(opts.minutes) || state.settings.minutes;
    const selected = [];
    for (const question of pool) {
      if (selected.length && minutes + (question.minutes || 2) > limit) break;
      selected.push(question.id);
      minutes += question.minutes || 2;
      if (selected.length >= 12) break;
    }
    return selected;
  }
  function summary(questions, state, now) {
    const cards = questions.map(q => state.cards[q.id]).filter(Boolean);
    const allowed = new Set(questions.map(q => q.id));
    const independent = state.history.filter(h => allowed.has(h.id) && !h.assisted);
    return {
      practiced: cards.length,
      due: cards.filter(c => c.due <= now).length,
      repair: cards.filter(c => c.lastScore === 0).length,
      retained: cards.filter(retained).length,
      accuracy: independent.length ? Math.round(100 * independent.filter(h => h.correct).length / independent.length) : null,
      projects: Object.values(state.work).filter(w => w.passed && !w.assisted).length,
      activeDays: new Set(state.history.map(h => dayKey(h.when)).concat((state.workHistory || []).map(w => dayKey(w.when)))).size
    };
  }
  function recordWork(state, detail, now) {
    if (!detail || typeof detail.id !== 'string' || !['code', 'design'].includes(detail.kind) || !Number.isFinite(detail.score)) return state;
    const old = state.work[detail.id] || {attempts: 0, bestScore: 0};
    const score = Math.max(0, Math.min(1, detail.score));
    const assessment = detail.id.startsWith('principal-') ? 'objective-with-self-review' : undefined;
    const item = {id: detail.id, ...(assessment ? {assessment} : {}), kind: detail.kind, chapter: detail.chapter || '', skill: detail.skill || '', score: score, bestScore: Math.max(old.bestScore, score), passed: !!detail.passed, assisted: !!detail.assisted, attempts: old.attempts + 1, last: now};
    return Object.assign({}, state, {work: Object.assign({}, state.work, {[detail.id]: item}), workHistory: (state.workHistory || []).concat({id: detail.id, ...(assessment ? {assessment} : {}), kind: detail.kind, when: now, score: score, passed: !!detail.passed, assisted: !!detail.assisted})});
  }
  function restore(payload, course, questions) {
    if (!payload || payload.version !== 1 || payload.course !== course || !payload.cards || typeof payload.cards !== 'object') throw new Error('這份進度檔不是本課程的格式，或內容不完整。');
    const result = initial(course), allowed = new Set(questions.map(q => q.id));
    if ([5, 15, 30].includes(payload.settings?.minutes)) result.settings.minutes = payload.settings.minutes;
    if (['all', 'ai'].includes(payload.settings?.track)) result.settings.track = payload.settings.track;
    for (const id of allowed) {
      const c = payload.cards[id];
      if (!c) continue;
      if (!Number.isInteger(c.attempts) || c.attempts < 1 || !Number.isInteger(c.stage) || c.stage < 0 || c.stage >= INTERVALS.length || !Number.isFinite(c.due) || !Number.isFinite(c.last) || ![0, 1].includes(c.lastScore) || !Number.isInteger(c.correct) || c.correct < 0 || !Number.isInteger(c.lapses) || c.lapses < 0) throw new Error('這份進度檔裡的複習紀錄格式有誤。');
      result.cards[id] = {attempts: c.attempts, correct: c.correct, lapses: c.lapses, stage: c.stage, due: c.due, last: c.last, lastDay: dayKey(c.last), lastScore: c.lastScore, assisted: !!c.assisted, confidence: ['sure', 'unsure'].includes(c.confidence) ? c.confidence : 'unsure'};
    }
    result.history = Array.isArray(payload.history) ? payload.history.filter(h => h && allowed.has(h.id) && Number.isFinite(h.when) && typeof h.correct === 'boolean').map(h => ({id: h.id, chapter: String(h.chapter || ''), skill: String(h.skill || ''), when: h.when, correct: h.correct, assisted: !!h.assisted, confidence: h.confidence === 'sure' ? 'sure' : 'unsure', answer: h.answer})) : [];
    for (const [id, work] of Object.entries(payload.work || {})) {
      if (/^(code|design|architecture|principal)-[a-z0-9-]+$/i.test(id) && work && Number.isFinite(work.score) && Number.isFinite(work.last)) {
        result.work[id] = {id: id, ...(id.startsWith('principal-') ? {assessment:'objective-with-self-review'} : {}), kind: work.kind === 'code' ? 'code' : 'design', chapter: String(work.chapter || ''), skill: String(work.skill || ''), score: Math.max(0, Math.min(1, work.score)), bestScore: Math.max(0, Math.min(1, Number(work.bestScore) || 0)), passed: !!work.passed, assisted: !!work.assisted, attempts: Math.max(1, Number(work.attempts) || 1), last: work.last};
      }
    }
    result.workHistory = Array.isArray(payload.workHistory) ? payload.workHistory.filter(w => w && /^(code|design|architecture|principal)-[a-z0-9-]+$/i.test(w.id) && Number.isFinite(w.when) && Number.isFinite(w.score)).map(w => ({id: w.id, ...(w.id.startsWith('principal-') ? {assessment:'objective-with-self-review'} : {}), kind: w.kind === 'code' ? 'code' : 'design', when: w.when, score: Math.max(0, Math.min(1, w.score)), passed: !!w.passed, assisted: !!w.assisted})) : Object.values(result.work).map(w => ({id: w.id, ...(w.id.startsWith('principal-') ? {assessment:'objective-with-self-review'} : {}), kind: w.kind, when: w.last, score: w.score, passed: w.passed, assisted: w.assisted}));
    for (const [key, value] of Object.entries(payload.notes || {})) {
      if (/^[a-z][a-z0-9-]{1,100}$/i.test(key) && typeof value === 'string') result.notes[key] = value.slice(0, 64000);
    }
    function restoreSession(s) {
    let session = null;
    if (s && Array.isArray(s.ids) && s.ids.length && s.ids.every(id => allowed.has(id)) && new Set(s.ids).size === s.ids.length && Number.isInteger(s.cursor) && s.cursor >= 0 && s.cursor <= s.ids.length) {
      session = {ids: s.ids, cursor: s.cursor, mode: String(s.mode || 'daily'), started: Number(s.started) || Date.now(), answers: {}};
      for (const [id, answer] of Object.entries(s.answers || {})) {
        if (allowed.has(id) && answer && typeof answer.correct === 'boolean') session.answers[id] = {correct: answer.correct, assisted: !!answer.assisted, response: answer.response, confidence: answer.confidence === 'sure' ? 'sure' : 'unsure'};
      }
      session.orders = {};
      for (const id of s.ids) {
        const order = s.orders?.[id], q = questions.find(item => item.id === id);
        if (q?.type === 'choice' && Array.isArray(order) && order.length === q.choices.length && new Set(order).size === order.length && order.every(n => Number.isInteger(n) && n >= 0 && n < order.length)) session.orders[id] = order;
      }
      if (s.draft && typeof s.draft === 'object') session.draft = {response: String(s.draft.response ?? ''), confidence: s.draft.confidence === 'sure' ? 'sure' : 'unsure', hint: !!s.draft.hint};
    }
    return session;
    }
    result.session = restoreSession(payload.session);
    result.pausedSessions = Array.isArray(payload.pausedSessions) ? payload.pausedSessions.map(restoreSession).filter(s => s && s.cursor < s.ids.length) : [];
    return result;
  }
  return {DAY, INTERVALS, dayKey, initial, grade, record, status, retained, workEvidence, recommendWork, choiceOrder, matchesTrack, select, summary, recordWork, restore};
});
