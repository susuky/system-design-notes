/* Merge portable progress without losing an unfinished practice or a note. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.ProgressTransfer = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const copy = value => JSON.parse(JSON.stringify(value));
  const later = (a, b, field = 'last') => !a ? copy(b) : !b ? copy(a) : copy(Number(b[field] || 0) > Number(a[field] || 0) ? b : a);
  function events(a, b) {
    const result = (a || []).map(copy), indexed = new Map();
    const bucket = item => {
      if (!indexed.has(item.id)) indexed.set(item.id, new Map());
      const times = indexed.get(item.id);
      if (!times.has(item.when)) times.set(item.when, []);
      return times.get(item.when);
    };
    for (const item of result) bucket(item).push(item);
    for (const item of b || []) {
      const matches = bucket(item);
      if (!matches.some(x => JSON.stringify(x) === JSON.stringify(item))) {
        const saved = copy(item);result.push(saved);matches.push(saved);
      }
    }
    return result.sort((x, y) => x.when - y.when);
  }
  function note(a, b) {
    if (!a) return b || '';
    if (!b || a === b || a.includes(b)) return a;
    if (b.includes(a)) return b;
    return a + '\n\n【另一份進度的筆記】\n' + b;
  }
  function training(left, right, core, questions) {
    const a = core.restore(left, left.course, questions), b = core.restore(right, left.course, questions), result = copy(a);
    result.history = events(a.history, b.history);
    result.workHistory = events(a.workHistory, b.workHistory);
    const answerCounts = new Map(), workCounts = new Map();
    for (const event of result.history) {
      const count = answerCounts.get(event.id) || {attempts:0, correct:0, lapses:0};
      count.attempts++;if (event.correct && !event.assisted) count.correct++;if (!event.correct) count.lapses++;
      answerCounts.set(event.id, count);
    }
    for (const event of result.workHistory) workCounts.set(event.id, (workCounts.get(event.id) || 0) + 1);
    for (const id of new Set([...Object.keys(a.cards), ...Object.keys(b.cards)])) {
      const card = later(a.cards[id], b.cards[id]);
      const counts = answerCounts.get(id) || {attempts:0, correct:0, lapses:0};
      card.attempts = Math.max(a.cards[id]?.attempts || 0, b.cards[id]?.attempts || 0, counts.attempts);
      card.correct = Math.max(a.cards[id]?.correct || 0, b.cards[id]?.correct || 0, counts.correct);
      card.lapses = Math.max(a.cards[id]?.lapses || 0, b.cards[id]?.lapses || 0, counts.lapses);
      result.cards[id] = card;
    }
    for (const id of new Set([...Object.keys(a.work), ...Object.keys(b.work)])) {
      const work = later(a.work[id], b.work[id]);
      work.bestScore = Math.max(a.work[id]?.bestScore || 0, b.work[id]?.bestScore || 0);
      work.attempts = Math.max(a.work[id]?.attempts || 0, b.work[id]?.attempts || 0, workCounts.get(id) || 0);
      result.work[id] = work;
    }
    for (const id of new Set([...Object.keys(a.notes), ...Object.keys(b.notes)])) result.notes[id] = note(a.notes[id], b.notes[id]);
    const sessions = [a.session, ...a.pausedSessions, b.session, ...b.pausedSessions].filter(s => s && s.cursor < s.ids.length);
    const merged = [];
    for (const s of sessions) {
      if (merged.some(item => JSON.stringify(item) === JSON.stringify(s))) continue;
      const index = merged.findIndex(x => x.started === s.started && x.mode === s.mode && JSON.stringify(x.ids) === JSON.stringify(s.ids));
      if (index < 0) merged.push(copy(s));
      else if (s.cursor > merged[index].cursor || (s.cursor === merged[index].cursor && Object.keys(s.answers).length > Object.keys(merged[index].answers).length)) merged[index] = copy(s);
      else if (s.cursor === merged[index].cursor && s.draft?.response && merged[index].draft?.response !== s.draft.response) merged.push(copy(s));
    }
    result.session = merged.shift() || a.session || b.session;
    result.pausedSessions = merged;
    return result;
  }
  function reader(a = {}, b = {}) {
    const result = {...copy(a), unitRead: {...copy(a.unitRead || {})}, bookmarkEdits: {...copy(a.bookmarkEdits || {})}};
    for (const field of ['unitRead', 'bookmarkEdits']) for (const [id, value] of Object.entries(b[field] || {})) result[field][id] = later(result[field][id], value, 'when');
    result.bookmarks = [...new Set([...(a.bookmarks || []), ...(b.bookmarks || [])])];
    for (const [id, edit] of Object.entries(result.bookmarkEdits)) result.bookmarks = edit.saved ? [...new Set([...result.bookmarks, id])] : result.bookmarks.filter(x => x !== id);
    result.completed = [...new Set([...(a.completed || []), ...(b.completed || [])])];
    result.progress = {...a.progress};
    for (const [id, value] of Object.entries(b.progress || {})) result.progress[id] = Math.max(result.progress[id] || 0, value);
    if (Number(b.lastAt || 0) > Number(a.lastAt || 0)) {result.last = copy(b.last); result.lastAt = b.lastAt;}
    else if (!result.last && b.last) {result.last = copy(b.last); result.lastAt = b.lastAt || 0;}
    return result;
  }
  function workshop(a, b) {
    if (!a) return b ? copy(b) : null;
    if (!b) return copy(a);
    const result = {...copy(b), ...copy(a)};
    // Drafts keep both independent challenges; a conflict keeps the active device's edit.
    for (const field of ['drafts', 'projects', 'results', 'solutions', 'records', 'assisted', 'languages', 'pythonDrafts']) {
      if (a[field] && b[field] && typeof a[field] === 'object' && !Array.isArray(a[field])) result[field] = {...copy(b[field]), ...copy(a[field])};
    }
    const version = Math.max(Number(a.evaluationVersion || 0), Number(b.evaluationVersion || 0));
    const credited = [a, b].filter(s => Number(s.evaluationVersion || 0) >= version);
    if ('passed' in a || 'passed' in b) {
      result.passed = {};
      result.languagePassed = {js: {}, py: {}};
      for (const source of credited) {
        for (const [id, value] of Object.entries(source.passed || {})) if (value) result.passed[id] = true;
        for (const language of ['js', 'py']) for (const [id, value] of Object.entries(source.languagePassed?.[language] || {})) if (value) result.languagePassed[language][id] = true;
      }
      if (version) result.evaluationVersion = version;
    }
    if (a.assisted || b.assisted) {
      result.assisted = {...a.assisted};
      for (const [id, day] of Object.entries(b.assisted || {})) if (!result.assisted[id] || String(day) > String(result.assisted[id])) result.assisted[id] = day;
    }
    for (const [field, times] of [['drafts','draftUpdatedAt'],['pythonDrafts','pythonDraftUpdatedAt']]) {
      if (!(field in a) && !(field in b)) continue;
      result[field] = {...copy(b[field] || {}), ...copy(a[field] || {})};
      result[times] = {...copy(b[times] || {}), ...copy(a[times] || {})};
      for (const [id, value] of Object.entries(b[field] || {})) if (Number(b[times]?.[id] || 0) > Number(a[times]?.[id] || 0)) {result[field][id] = copy(value); result[times][id] = b[times][id];}
    }
    for (const [id, draft] of Object.entries(b.drafts || {})) if (draft && typeof draft === 'object' && Number(draft.updatedAt || 0) > Number(a.drafts?.[id]?.updatedAt || 0)) result.drafts[id] = copy(draft);
    for (const id of new Set([...Object.keys(a.drafts || {}),...Object.keys(b.drafts || {})])) {
      const left=a.drafts?.[id],right=b.drafts?.[id],draft=result.drafts?.[id];
      if(!left||!right||!draft||typeof draft!=='object')continue;
      if(left.reasoning||right.reasoning){
        draft.reasoning={};
        for(const key of new Set([...Object.keys(left.reasoning||{}),...Object.keys(right.reasoning||{})])){
          draft.reasoning[key]=note(left.reasoning?.[key],right.reasoning?.[key]);
          if(draft.reasoning[key]!==left.reasoning?.[key] || draft.reasoning[key]!==right.reasoning?.[key]){
            if(draft.reasoningReviews)delete draft.reasoningReviews[key];
          }
        }
        draft.notes=note(left.notes,right.notes);
        const reviewedDecision=draft.reasoning.decisions;
        draft.reasoning.decisions=note(draft.reasoning.decisions,draft.notes);
        if(draft.reasoning.decisions!==reviewedDecision && draft.reasoningReviews)delete draft.reasoningReviews.decisions;
        draft.notes=draft.reasoning.decisions;
      }
    }
    return result;
  }
  return {training, reader, workshop, note};
});
