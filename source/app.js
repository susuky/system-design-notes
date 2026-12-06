(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const offlineDownload = $('offline-download');
  if (location.protocol === 'file:' && offlineDownload) {
    if (offlineDownload.getAttribute('href')) {
      offlineDownload.textContent = '開啟單檔離線版';
      offlineDownload.removeAttribute('download');
    } else offlineDownload.closest('[data-offline-download]').hidden = true;
  }
  const meta = JSON.parse($('course-meta').textContent);
  const validChapters = new Set(meta.map(ch => ch.id));
  const validUnits = new Set(meta.flatMap(ch => ch.topics.map(t => t.id)));
  const validBookmarks = new Set([...validChapters, ...validUnits]);
  let currentUnit = null;
  const storageKey = 'system-design-textbook-v1';
  const systemDark = window.matchMedia('(prefers-color-scheme: dark)');
  let current = null, saveTimer, storageAvailable = true, pendingSearchTarget = null;
  let activeLab = 'lab-sd-cache', printing = false;
  const dialogFocus = new Map();
  let state = {theme: 'system', bookmarks: [], completed: [], unitRead: {}, bookmarkEdits: {}, lastAt: 0, progress: {}, last: null};
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || 'null');
    if (saved && typeof saved === 'object') {
      if (['system', 'light', 'dark'].includes(saved.theme)) state.theme = saved.theme;
      for (const key of ['bookmarks', 'completed']) if (Array.isArray(saved[key])) state[key] = [...new Set(saved[key].filter(id => (key === 'bookmarks' ? validBookmarks : validChapters).has(id)))];
      if (saved.progress && typeof saved.progress === 'object') {
        for (const id of validChapters) {
          const value = saved.progress[id];
          if (typeof value === 'number' && Number.isFinite(value)) state.progress[id] = Math.max(0, Math.min(100, value));
        }
      }
      state.lastAt = Number(saved.lastAt) || 0;
      for (const [id, value] of Object.entries(saved.unitRead || {})) {
        if (validUnits.has(id) && value && typeof value.done === 'boolean' && Number.isFinite(value.when)) state.unitRead[id] = {done: value.done, when: value.when};
      }
      if (!saved.unitRead) for (const chapter of meta.filter(ch => state.completed.includes(ch.id))) {
        for (const unit of chapter.topics) state.unitRead[unit.id] = {done: true, when: 0};
      }
      for (const [id, value] of Object.entries(saved.bookmarkEdits || {})) {
        if (validBookmarks.has(id) && value && typeof value.saved === 'boolean' && Number.isFinite(value.when)) state.bookmarkEdits[id] = value;
      }
      // Keep the original reader's state key and {chapter, anchor} resume shape.
      const last = typeof saved.last === 'string' ? {chapter: $(saved.last)?.closest('article')?.id, anchor: saved.last} : saved.last;
      if (last && validChapters.has(last.chapter)) {
        const anchor = typeof last.anchor === 'string' && $(last.anchor)?.closest('article')?.id === last.chapter ? last.anchor : last.chapter;
        state.last = {chapter: last.chapter, anchor};
      }
    }
  } catch (_) { storageAvailable = false; }
  function mergeReader(saved) {
    if (saved && typeof saved === 'object') {
      const incoming = {
        ...saved,
        bookmarks: (Array.isArray(saved.bookmarks) ? saved.bookmarks : []).filter(id => validBookmarks.has(id)),
        unitRead: Object.fromEntries(Object.entries(saved.unitRead || {}).filter(([id, value]) => validUnits.has(id) && value && typeof value.done === 'boolean' && Number.isFinite(value.when))),
        bookmarkEdits: Object.fromEntries(Object.entries(saved.bookmarkEdits || {}).filter(([id, value]) => validBookmarks.has(id) && value && typeof value.saved === 'boolean' && Number.isFinite(value.when))),
        progress: Object.fromEntries(Object.entries(saved.progress || {}).filter(([id, value]) => validChapters.has(id) && typeof value === 'number' && Number.isFinite(value)).map(([id, value]) => [id, Math.max(0, Math.min(100, value))]))
      };
      const last = typeof incoming.last === 'string' ? {chapter: $(incoming.last)?.closest('article')?.id, anchor: incoming.last} : incoming.last;
      if (last && validChapters.has(last.chapter)) {
        incoming.last = {chapter: last.chapter, anchor: typeof last.anchor === 'string' && $(last.anchor)?.closest('article')?.id === last.chapter ? last.anchor : last.chapter};
      } else {delete incoming.last; incoming.lastAt = 0;}
      state = window.ProgressTransfer.reader(state, incoming);
    }
    state.completed = meta.filter(ch => ch.topics.length && ch.topics.every(t => state.unitRead[t.id]?.done)).map(ch => ch.id);
  }
  function save() {
    try {
      const raw = localStorage.getItem(storageKey);
      let saved = null; try {saved = JSON.parse(raw || 'null');} catch (_) {}
      mergeReader(saved);
      localStorage.setItem(storageKey, JSON.stringify(state)); storageAvailable = true;
      window.dispatchEvent(new CustomEvent('course:saved'));
    }
    catch (_) { storageAvailable = false; }
    $('storage-note').hidden = storageAvailable;
    if (!storageAvailable) $('storage-note').textContent = '瀏覽器無法保存資料，關閉後會遺失本次進度。';
  }
  function setTheme() {
    document.documentElement.dataset.theme = state.theme === 'system' ? (systemDark.matches ? 'dark' : 'light') : state.theme;
    $('theme-select').value = state.theme;
  }
  function refreshProgress() {
    const count = Object.values(state.unitRead).filter(u => u.done).length;
    $('course-progress').max = validUnits.size;
    $('course-progress').value = count;
    $('course-progress').textContent = `${count} / ${validUnits.size}`;
    $('course-progress-text').textContent = `${count} / ${validUnits.size}`;
    $('bookmark-count').textContent = state.bookmarks.length;
    document.querySelectorAll('.chapter-link[data-chapter]').forEach(link => {
      const completed = state.completed.includes(link.dataset.chapter);
      link.classList.toggle('is-complete', completed);
      link.querySelector('.nav-done').textContent = completed ? '✓' : '';
      link.setAttribute('aria-label', `${link.textContent.replace('✓', '').trim()}${completed ? '，已完成' : ''}`);
    });
    if (current) {
      const bookmarked = state.bookmarks.includes(currentUnit || current.id), complete = !!state.unitRead[currentUnit]?.done;
      $('bookmark-button').setAttribute('aria-pressed', String(bookmarked));
      $('bookmark-button').setAttribute('aria-label', bookmarked ? '移除本節書籤' : '加入本節書籤');
      $('bookmark-button').querySelector('span').textContent = bookmarked ? '已加入書籤' : '加入書籤';
      $('complete-button').setAttribute('aria-pressed', String(complete));
      $('complete-button').querySelector('span').textContent = complete ? '本節已讀完' : '標記讀完';
    }
    if (state.last) {
      const chapter = meta.find(c => c.id === state.last.chapter);
      if (chapter) {
        $('resume-link').hidden = false;
        $('resume-link').href = '#' + state.last.anchor;
        $('resume-link').textContent = `繼續上次閱讀：${chapter.number} ${chapter.short}`;
      }
    }
  }
  function toggleProgress(key) {
    if (!current) return;
    if (key === 'completed') {
      if (!currentUnit) return;
      state.unitRead[currentUnit] = {done: !state.unitRead[currentUnit]?.done, when: Date.now()};
      save(); refreshProgress();
      document.dispatchEvent(new CustomEvent('course:reading-progress'));
      return;
    }
    const id = currentUnit || current.id;
    const index = state[key].indexOf(id);
    if (index === -1) state[key].push(id); else state[key].splice(index, 1);
    state.bookmarkEdits[id] = {saved: index === -1, when: Date.now()};
    save(); refreshProgress();
  }
  function setDrawer(open, restoreFocus = true) {
    $('sidebar').classList.toggle('is-open', open);
    $('drawer-backdrop').hidden = !open;
    $('menu-button').setAttribute('aria-expanded', String(open));
    document.body.classList.toggle('drawer-open', open);
    const lock = open && window.matchMedia('(max-width: 900px)').matches;
    $('main-content').inert = lock;
    document.querySelector('.topbar').inert = lock;
    if (open) { $('sidebar').setAttribute('role', 'dialog'); $('sidebar').setAttribute('aria-modal', 'true'); $('sidebar-close').focus(); } else { $('sidebar').removeAttribute('role'); $('sidebar').removeAttribute('aria-modal'); }
    if (!open && restoreFocus) $('menu-button').focus();
  }
  function safeHash() {
    try { return decodeURIComponent(location.hash.slice(1)); } catch (_) { return ''; }
  }
  function updateReadingProgress() {
    if (!current || document.body.classList.contains('is-chapter-gallery')) { $('reading-progress').style.width = '0%'; return; }
    const article = $(current.id), top = article.getBoundingClientRect().top + window.scrollY;
    const length = Math.max(1, article.offsetHeight - window.innerHeight * 0.65);
    const percentage = Math.max(0, Math.min(100, (window.scrollY - top + 110) / length * 100));
    $('reading-progress').style.width = percentage + '%';
    state.progress[current.id] = Math.max(state.progress[current.id] || 0, percentage);
    clearTimeout(saveTimer); saveTimer = setTimeout(save, 250);
  }
  function trackReading() {
    if (printing) return;
    updateReadingProgress();
    if (!current || document.body.dataset.readingView !== 'chapter') return;
    let anchor = current.id;
    for (const topic of current.topics) {
      if (!$(topic.id).closest('[hidden]') && $(topic.id).getBoundingClientRect().top <= 150) anchor = topic.id;
    }
    if (state.last?.chapter !== current.id || state.last?.anchor !== anchor) {
      state.last = {chapter: current.id, anchor}; state.lastAt = Date.now();
    }
  }
  function route() {
    const hash = safeHash(), routeURL = location.href;
    let target = $(hash || 'course-home');
    if (!target || target.closest('dialog')) target = $('course-home');
    if (pendingSearchTarget?.id === hash) target = pendingSearchTarget.node;
    pendingSearchTarget = null;
    const article = target.closest('article');
    current = article ? meta.find(ch => ch.id === article.id) || null : null;
    if (article && !current && !target.closest('#course-home')) target = $('course-home');
    const lab = target.closest('[data-sd-lab]');
    if (lab) activeLab = lab.id;
    document.querySelectorAll('[data-sd-lab]').forEach(panel => { panel.hidden = panel.id !== activeLab; });
    document.querySelectorAll('.lab-index a').forEach(link => {
      if (link.getAttribute('href') === '#' + activeLab) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
    const browsingTopics = !!current && (target === article || !!target.closest('[data-chapter-gallery]'));
    $('course-home').hidden = !!current;
    $('reader').hidden = !current;
    meta.forEach(ch => {$(ch.id).hidden = current ? ch.id !== current.id : true;});
    document.querySelectorAll('.chapter-link[data-chapter]').forEach(link => {
      const active = link.dataset.chapter === current?.id;
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current');
    });
    if (current) {
      document.title = `${current.short}｜系統設計`;
      $('reader-position').textContent = `${current.number} / ${meta.length}`;
      $('topic-count').textContent = `（${current.topics.length}）`;
      $('topic-list').replaceChildren(...current.topics.map(topic => {
        const li = document.createElement('li'), a = document.createElement('a');
        a.href = '#' + topic.id; a.textContent = topic.text; li.append(a); return li;
      }));
      const position = meta.indexOf(current);
      for (const [id, next] of [['prev-chapter', meta[position - 1]], ['next-chapter', meta[position + 1]]]) {
        const link = $(id);
        link.href = '#' + (next?.id || 'course-home');
        link.querySelector('strong').textContent = next ? `${next.number} ${next.short}` : '首頁';
        link.querySelector('span').textContent = next ? (id === 'prev-chapter' ? '上一章' : '下一章') : '回到首頁';
      }
      if (!browsingTopics) state.last = {chapter: current.id, anchor: hash || current.id};
    } else document.title = '系統設計';
    if (window.CourseReader) {
      target = window.CourseReader.show(current, target);
      if (current && !browsingTopics) { state.last = {chapter: current.id, anchor: target.id || target.closest('.lesson-unit')?.dataset.lesson || current.id}; }
    }
    currentUnit = current && !browsingTopics ? target.closest('.lesson-unit')?.dataset.lesson || current.topics[0]?.id : null;
    if (current && !browsingTopics) {state.lastAt = Date.now(); save();}
    window.CourseTraining?.route(target, current);
    refreshProgress();
    if ($('sidebar').classList.contains('is-open')) setDrawer(false, false);
    if (target.id === 'course-home') { window.scrollTo({top: 0, behavior: 'instant'}); target.focus({preventScroll: true}); }
    else {
      // Reveal an anchored answer if a deep link points inside a closed details element.
      let ancestor = target.parentElement;
      while (ancestor && ancestor !== document.body) { if (ancestor.tagName === 'DETAILS') ancestor.open = true; ancestor = ancestor.parentElement; }
      window.SystemDesignVisuals?.reveal(target);
      const focusRoute = () => {
        if (location.href !== routeURL) return;
        const active = document.activeElement;
        const editing = active?.matches('input, textarea, select') || active?.isContentEditable;
        if (editing && target.contains(active)) return;
        if (window.EngineeringPath?.focusCheckpoint(target)) return;
        let scrollTarget = target;
        if (target.matches('[data-sd-simulation]')) scrollTarget = $('system-labs');
        else if (target.matches('[data-sd-lab]')) scrollTarget = document.querySelector('#system-labs .trace-title') || target;
        scrollTarget.scrollIntoView({block: 'start'});
        if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
        target.focus({preventScroll: true});
      };
      if (document.readyState === 'complete') requestAnimationFrame(focusRoute);
      else window.addEventListener('load', () => requestAnimationFrame(focusRoute), {once: true});
    }
    updateReadingProgress();
  }
  const searchIndex = [];
  for (const chapter of meta) {
    const article = $(chapter.id);
    const walker = document.createTreeWalker(article, NodeFilter.SHOW_ELEMENT);
    let node, section = {id: chapter.id, chapter: chapter.short, title: chapter.title, text: '', keywords: chapter.keywords, nodes: []};
    while ((node = walker.nextNode())) {
      if (node.closest('[data-chapter-gallery]')) continue;
      const tag = node.tagName.toUpperCase();
      if (tag === 'H3' && node.id) { searchIndex.push(section); section = {id: node.id, chapter: chapter.short, title: node.textContent.trim(), text: '', keywords: node.dataset.syllabus || '', nodes: []}; }
      if (['P', 'LI', 'PRE', 'FIGCAPTION', 'TD', 'TH', 'SUMMARY', 'H2', 'H4', 'TEXT'].includes(tag)) { section.text += ' ' + node.textContent.trim(); section.nodes.push(node); }
    }
    searchIndex.push(section);
  }
  for (const lab of document.querySelectorAll('[data-sd-lab]')) {
    const nodes = [...lab.querySelectorAll('p, li')];
    searchIndex.push({id: lab.id, chapter: '互動實驗', title: lab.querySelector('h3').textContent, text: nodes.map(node => node.textContent).join(' '), keywords: '', nodes});
  }
  searchIndex.push(...(window.CourseExtensions?.searchEntries() || []));
  for (const section of searchIndex) {
    section.searchTitle = section.title.toLocaleLowerCase();
    section.searchKeywords = (section.keywords || '').toLocaleLowerCase();
    section.searchIntro = (/^chapter-/.test(section.id) ? '' : (section.nodes || []).find(node => node.tagName === 'P')?.textContent || '').toLocaleLowerCase();
    section.searchSlug = /^(?:c|ch)\d+-/.test(section.id) ? section.id.replace(/^(?:c|ch)\d+-/, '').replace(/[-_]+/g, ' ').toLocaleLowerCase() : '';
    section.searchText = section.text.toLocaleLowerCase();
    section.searchable = [section.searchTitle, section.searchKeywords, section.searchSlug, section.searchText].join(' ');
  }
  function search() {
    const query = $('search-input').value.trim().toLocaleLowerCase();
    $('search-results').replaceChildren();
    if (!query) { $('search-status').textContent = ''; return; }
    const terms = query.split(/\s+/).filter(Boolean);
    const results = searchIndex.filter(s => terms.every(term => s.searchable.includes(term))).map(s => {
      const score = terms.reduce((n, term) => n
        + (s.searchTitle.includes(term) ? 12 : 0)
        + (s.searchSlug.split(' ').includes(term) ? 16 : 0)
        + (s.searchIntro.includes(term) ? 8 : 0)
        + (s.searchKeywords.includes(term) ? (/^chapter-/.test(s.id) ? 2 : 5) : 0)
        + (s.searchText.includes(term) ? 1 : 0), 0);
      return {...s, score};
    }).sort((a, b) => b.score - a.score);
    $('search-status').textContent = results.length ? `找到 ${results.length} 個小節${results.length > 40 ? '，顯示前 40 個' : ''}。` : '沒有找到相符內容。試試較短的中文關鍵字或英文名詞。';
    for (const result of results.slice(0, 40)) {
      const li = document.createElement('li'), a = document.createElement('a'), small = document.createElement('small'), strong = document.createElement('strong'), p = document.createElement('p');
      a.className = 'search-result'; a.href = result.href || '#' + result.id;
      small.textContent = result.chapter; strong.textContent = result.title;
      const text = result.text.replace(/\s+/g, ' ').trim(), found = Math.max(0, text.toLocaleLowerCase().indexOf(terms[0])), start = Math.max(0, found - 35);
      p.textContent = (start ? '…' : '') + text.slice(start, start + 160) + (text.length > start + 160 ? '…' : '');
      a.append(small, strong, p); li.append(a); $('search-results').append(li);
      a.addEventListener('click', event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button > 0) return;
        if (result.activate) {event.preventDefault();dialogFocus.delete($('search-dialog'));$('search-dialog').close();result.activate();return;}
        const match = result.nodes.find(node => terms.every(term => node.textContent.toLocaleLowerCase().includes(term)));
        pendingSearchTarget = match ? {id: result.id, node: match.closest('figure') || match} : null;
        dialogFocus.delete($('search-dialog'));
        $('search-dialog').close(); if (safeHash() === result.id) route();
      });
    }
  }
  function openDialog(dialog, focusTarget) {
    if (dialog.open) return;
    const drawerOpen = $('sidebar').classList.contains('is-open');
    dialogFocus.set(dialog, drawerOpen ? $('menu-button') : document.activeElement);
    if (drawerOpen) setDrawer(false, false);
    if (typeof dialog.showModal === 'function') dialog.showModal(); else dialog.setAttribute('open', '');
    focusTarget?.focus();
  }
  function showBookmarks() {
    $('bookmark-list').replaceChildren();
    const saved = state.bookmarks.map(id => {
      const chapter = meta.find(ch => ch.id === id || ch.topics.some(topic => topic.id === id));
      return chapter && {...chapter, bookmarkId: id, bookmarkTitle: chapter.topics.find(topic => topic.id === id)?.text || chapter.short};
    }).filter(Boolean);
    $('empty-bookmarks').hidden = saved.length > 0;
    for (const ch of saved) {
      const li = document.createElement('li'), a = document.createElement('a');
      a.className = 'bookmark-result'; a.href = '#' + ch.bookmarkId; a.textContent = `${ch.number}　${ch.bookmarkTitle}`;
      a.addEventListener('click', event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button > 0) return;
        dialogFocus.delete($('bookmark-dialog'));
        $('bookmark-dialog').close(); if (safeHash() === ch.bookmarkId) route();
      });
      const remove = document.createElement('button');
      remove.type = 'button'; remove.className = 'small-button bookmark-remove'; remove.textContent = '移除';
      remove.setAttribute('aria-label', '移除書籤：' + ch.bookmarkTitle);
      remove.addEventListener('click', () => {
        const next = li.nextElementSibling?.querySelector('a') || li.previousElementSibling?.querySelector('a') || $('close-bookmarks');
        state.bookmarks = state.bookmarks.filter(id => id !== ch.bookmarkId);
        state.bookmarkEdits[ch.bookmarkId] = {saved: false, when: Date.now()};
        save(); refreshProgress(); li.remove(); $('empty-bookmarks').hidden = state.bookmarks.length > 0; next.focus();
      });
      li.append(a, remove); $('bookmark-list').append(li);
    }
    openDialog($('bookmark-dialog'), $('close-bookmarks'));
  }
  const printDetails = [];
  function beforePrint() {
    if (printing) return;
    printing = true;
    printDetails.length = 0;
    document.querySelectorAll('#chapters details, #principal-reading details, #engineering-reading details').forEach(detail => { if (!detail.open) { printDetails.push(detail); detail.open = true; } });
  }
  function afterPrint() { printDetails.splice(0).forEach(detail => { detail.open = false; }); printing = false; }
  document.querySelector('.skip-link').addEventListener('click', event => { event.preventDefault(); $('main-content').focus({preventScroll: true}); });
  $('search-button').addEventListener('click', () => openDialog($('search-dialog'), $('search-input')));
  $('close-search').addEventListener('click', () => $('search-dialog').close());
  $('search-input').addEventListener('input', search);
  $('show-bookmarks').addEventListener('click', showBookmarks);
  $('close-bookmarks').addEventListener('click', () => $('bookmark-dialog').close());
  $('bookmark-button').addEventListener('click', () => toggleProgress('bookmarks'));
  $('complete-button').addEventListener('click', () => toggleProgress('completed'));
  $('theme-select').addEventListener('change', event => {state.theme = event.target.value; setTheme(); save();});
  systemDark.addEventListener('change', () => { if (state.theme === 'system') setTheme(); });
  $('menu-button').addEventListener('click', () => setDrawer(true));
  $('sidebar-close').addEventListener('click', () => setDrawer(false));
  $('sidebar').addEventListener('click', event => { const link = event.target.closest('a[href^="#"]'); if (link && $('sidebar').classList.contains('is-open')) { setDrawer(false, false); if (link.hash === location.hash) route(); } });
  $('drawer-backdrop').addEventListener('click', () => setDrawer(false));
  for (const id of ['print-button', 'sidebar-print']) $(id).addEventListener('click', () => window.print());
  for (const dialog of [$('search-dialog'), $('bookmark-dialog')]) {
    dialog.addEventListener('click', event => {if (event.target === dialog) {const rect = dialog.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();}});
    dialog.addEventListener('close', () => { dialogFocus.get(dialog)?.focus({preventScroll: true}); dialogFocus.delete(dialog); });
  }
  document.addEventListener('keydown', event => {
    const editing = event.target.matches('input, textarea, select') || event.target.isContentEditable;
    if (event.key === '/' && !editing && !event.ctrlKey && !event.metaKey && !event.altKey && !$('bookmark-dialog').open) { event.preventDefault(); openDialog($('search-dialog'), $('search-input')); }
    if (event.key === 'Escape' && $('sidebar').classList.contains('is-open')) setDrawer(false);
    if (event.key === 'Tab' && $('sidebar').classList.contains('is-open')) {
      const focusable = [...$('sidebar').querySelectorAll('a, button')].filter(el => el.offsetParent !== null);
      if (event.shiftKey && document.activeElement === focusable[0]) {event.preventDefault(); focusable.at(-1).focus();}
      else if (!event.shiftKey && document.activeElement === focusable.at(-1)) {event.preventDefault(); focusable[0].focus();}
    }
  });
  window.addEventListener('storage', event => {
    if (event.key !== storageKey || !event.newValue) return;
    try {
      mergeReader(JSON.parse(event.newValue)); refreshProgress();
      document.dispatchEvent(new CustomEvent('course:reading-progress'));
    } catch (_) {}
  });
  window.addEventListener('hashchange', route);
  window.addEventListener('scroll', trackReading, {passive: true});
  let replacingProgress = false;
  window.addEventListener('course:import', event => {replacingProgress = event.detail?.reload !== false;});
  window.addEventListener('pagehide', () => {if (!replacingProgress) save();});
  window.addEventListener('resize', () => {if (!window.matchMedia('(max-width: 900px)').matches && $('sidebar').classList.contains('is-open')) setDrawer(false, false);});
  window.addEventListener('beforeprint', beforePrint);
  window.addEventListener('afterprint', afterPrint);
  document.addEventListener('course:route', event => {if (event.detail?.chapter) {currentUnit = event.detail.unit; refreshProgress();}});
  window.CourseReaderState = {snapshot: () => JSON.parse(JSON.stringify(state))};
  document.body.classList.remove('no-js'); document.body.classList.add('js');
  window.SystemDesignSimulation?.init(document);
  setTheme(); save(); route();
  window.SystemDesignLabs.init(document);
})();
