/* Image-first course browsing. Learning state stays in the original course tools. */
(function () {
  'use strict';
  const win = window, doc = document, config = win.COURSE_GALLERY;
  if (!config || !config.covers) return;
  const course = config.course, covers = config.covers;
  const qs = (s, r = doc) => r.querySelector(s);
  const all = (s, r = doc) => Array.from(r.querySelectorAll(s));
  const node = (tag, cls, text) => { const n = doc.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const clean = value => String(value || '').replace(/\s+/g, ' ').trim();
  const short = (value, limit = 100) => { const text = clean(value); return text.length > limit ? text.slice(0, limit).replace(/[，、：； ]+$/, '') + '…' : text; };
  const routeKeys = ['engineering-workshop', 'engineering-path', 'professional-practice', 'career-training', 'recall-practice', 'transfer-lab', 'principal-lab', 'skill-assessment', 'practice-session'];
  const historyRoutes = new Set(routeKeys);
  const drilldownHistoryRoutes = new Set(['professional-practice', 'career-training']);
  const modes = new Map(), selectors = new Map(), filters = new Map(), wrapped = new WeakSet(), observed = new WeakSet();
  const initialURL = new URL(win.COURSE_GALLERY_ENTRY || location.href);
  const queryKeys = {
    'engineering-workshop': ['challenge', 'scenario', 'code', 'design'],
    'engineering-path': ['project', 'projectTab', 'projectStep', 'projectExercise'],
    'professional-practice': ['professional', 'stage'], 'career-training': ['career', 'careerRole', 'careerStage'],
    'recall-practice': ['recall'], 'transfer-lab': ['transfer', 'assessment'],
    'principal-lab': ['principalModule', 'principalCase', 'principalStage']
  };
  let scheduled = false, refreshing = false, replayingHistory = false;
  const storageKey = route => course + '-gallery-view-' + route;
  function savedMode(route) { try { return win.sessionStorage.getItem(storageKey(route)); } catch (_) { return null; } }
  function setMode(route, value, source) {
    modes.set(route, value);
    if (source !== undefined) selectors.set(route, source);
    try { win.sessionStorage.setItem(storageKey(route), value); } catch (_) {}
  }
  for (const route of routeKeys) {
    const explicit = initialURL.hash === '#' + route && (queryKeys[route] || []).some(key => initialURL.searchParams.has(key));
    modes.set(route, explicit || savedMode(route) === 'work' ? 'work' : 'browse');
  }
  modes.set('algorithm-studio', savedMode('algorithm-studio') === 'work' ? 'work' : 'browse');
  const entry = win.history.state?.courseGallery;
  if (entry?.course === course && historyRoutes.has(entry.route) && initialURL.hash === '#' + entry.route) {
    modes.set(entry.route, entry.mode === 'work' ? 'work' : 'browse'); selectors.set(entry.route, entry.source || ''); filters.set(entry.route, entry.filter || '');
  }
  const roleKeys = {swe: 'software', software: 'software', ml: 'ml', research: 'research', native: 'native'};
  const projectStepCovers = {
    'capstone-principal-leadership': {listen:'stakeholder-constraints', alignment:'decision-alignment', executive:'executive-brief', delegation:'decision-ownership', incident:'incident-communication', adoption:'adoption-outcomes'},
    'capstone-principal-strategy': {strategy:'strategy-horizons', investment:'portfolio-investment', migration:'migration', governance:'platform-contract', incident:'incident-roadmap', adoption:'adoption-outcomes'},
    'capstone-parallel-training': {recovery:'checkpoint'}
  };
  const projectCover = (project, step) => projectStepCovers[project]?.[step] || project;
  const assessmentCovers = {
    dsa: {'work-count':'work-count','lower-bound':'binary-search','prefix-state':'prefix-history','window-condition':'shortest-window','weighted-route':'negative-route','interval-plan':'intervals','coin-state':'dp','components':'union-find','top-k':'heap-topk','amortized':'dynamic-resize','linked-rewire':'linked-list','monotonic-frontier':'monotonic-queue','backtrack-state':'choose-undo','differential-witness':'problem-contract','difference-boundary':'difference','stable-order':'stable-priority','integer-reasoning':'mod-power','prefix-fallback':'kmp','sampling-bias':'reservoir','range-update':'fenwick','sweep-geometry':'orientation','adversarial-state':'stone-game','execution-order':'concurrency','subset-transfer':'mitm','ai-algorithm':'vector'},
    sd: {'failure-capacity':'capacity-failure','error-budget':'slo-budget','queue-recovery':'queue','cache-origin':'cache','retry-load':'retry-amplification','quorum':'quorum','critical-path':'straggler-barrier','kv-admission':'kv-budget','paired-evaluation':'evaluation','retry-ledger':'idempotency','durable-accept':'durable-accept','storage-recovery':'wal-recovery','delivery-cursor':'chat-delivery','batch-deadline':'batch-wait','ownership-fence':'generation-fence','admission-fairness':'tokens','tail-fanout':'fanout-tail','revocation-bound':'dns-ttl','point-in-time':'feature-time','training-budget':'training-memory','retrieval-acl':'permissions','agent-recovery':'idempotency','retrieval-funnel':'retrieval','capacity-plan':'cost-budget'}
  };
  const assessmentModeCovers = {
    'work-count':['work-count','two-scans','work-count'], 'execution-order':['concurrency','concurrency','sql'], 'ai-algorithm':['vector','distribution','bpe'],
    'storage-recovery':['wal-recovery','tombstone-version','btree'], 'delivery-cursor':['chat-delivery','cursor-snapshot','dns-ttl'], 'batch-deadline':['batch-wait','batch-wait','compression'],
    'admission-fairness':['tokens','isolated-pools','kv-budget'], 'training-budget':['training-memory','all-reduce','all-reduce'], 'agent-recovery':['idempotency','agent','agent-budget']
  };
  function assessmentCover(family, mode = 0, chapter) {
    return assessmentModeCovers[family]?.[Number(mode)] || assessmentCovers[course]?.[family] || (String(chapter || '').startsWith('chapter-') ? chapter : 'chapter-' + String(chapter || 1).padStart(2, '0'));
  }
  // These names describe the mechanism shown in the card, rather than a generic course icon.
  const contentCovers = {
    'practice-session':course === 'sd' ? 'durable-accept' : 'problem-contract', 'skill-assessment':course === 'sd' ? 'durable-accept' : 'assessment-map', 'recall-practice':'recall',
    'algorithm-labs':'sorting', 'system-labs':'load-balancing', 'engineering-workshop':course === 'dsa' ? 'coding' : 'tradeoff',
    'engineering-path':'project-gallery', 'professional-practice':'professional-evidence',
    'career-training':'career-project', 'study-dialogue':'review', 'learning-path':'learning-route', 'learning-progress':'progress',
    'topic-categories':'category-map', 'principal-lab':'principal', 'transfer-lab':'problem-contract',
    '_mixed':'problem-contract', '_repair':'coding',
    'runtime-engineering':'memory', 'codebase-engineering':'coding', 'capstone-autograd-engine':'autograd',
    'capstone-mixed-systems':'problem-contract', 'career':'career-project',
    'raft-kv':'quorum', 'production-service':'availability', 'ml-systems':'all-reduce',
    'capstone-inference-engine':'llm-serving', 'capstone-parallel-training':'all-reduce',
    'capstone-post-training':'evaluation', 'capstone-principal-leadership':'principal',
    'capstone-principal-strategy':'principal', 'capstone-reliable-worker':'idempotency',
    'capstone-research-reproduction':'research', 'capstone-research-stack':'llm-architecture',
    'swe-contract':'problem-contract', 'swe-queue':'queue', 'swe-lease':'generation-fence',
    'swe-worker':'concurrency', 'swe-incident':'availability', 'swe-migration':'migration', 'swe-adoption':'independent-handoff',
    'ml-baseline':'autograd', 'ml-kernel':'performance', 'ml-scheduling':'batch',
    'ml-recovery':'checkpoint', 'ml-cost':'cost-budget', 'ml-adoption':'independent-handoff',
    'research-question':'research', 'research-baseline':'ml-lifecycle', 'research-protocol':'research',
    'research-ablation':'evaluation', 'research-replication':'research', 'research-contribution':'references',
    'principal-direction':'strategy-horizons', 'principal-investment':'portfolio-investment', 'principal-pilot':'adoption-outcomes',
    'principal-migration':'migration', 'principal-incident':'incident-roadmap', 'principal-succession':'decision-ownership',
    'contract':'api-contract', 'durability':'transaction', 'measurement':'latency',
    'migration':'migration', 'incident':'availability', 'handover':'independent-handoff',
    'framing':'problem-framing', 'economics':'cost-budget', 'rfc':'review',
    'reliability':'availability', 'performance':'performance', 'ml-evaluation':'evaluation',
    'research':'research', 'roadmap':'strategy-horizons', 'influence':'decision-ownership', 'platform':'platform-contract', 'principal-capstone':'professional-evidence',
    'inference-budget':'cost-budget', 'ledger-migration':'migration', 'regional-outage':'availability',
    'platform-adoption':'adoption-outcomes', 'gpu-performance':'performance', 'rag-evaluation':'evaluation',
    'research-reproduction':'research', 'principal-roadmap':'portfolio-investment',
    'code-lower-bound':'binary-search', 'code-unique-window':'unique-string', 'code-prefix-count':'prefix-history',
    'code-brackets':'brackets', 'code-bfs-distance':'bfs', 'code-coin-change':'dp',
    'code-top-frequency':'heap', 'code-merge-intervals':'interval-merge', 'code-window-max':'monotonic-queue',
    'code-union-find':'union-find', 'code-lru-cache':'lru', 'code-rate-limiter':'window',
    'code-stable-softmax':'softmax', 'code-nearest-k':'vector', 'code-token-scheduler':'llm-serving',
    'code-diverse-ranking':'recommendation', 'code-rag-consistency':'permissions', 'code-admission-control':'request-admission',
    'code-retry-ledger':'idempotency', 'code-work-count':'doubling-work', 'code-deduplicate':'stable-filter',
    'code-reverse-links':'linked-list', 'code-combination-once':'backtracking', 'code-wall-route':'grid-bfs',
    'code-inversion-count':'merge-sort', 'code-mod-power':'mod-power', 'code-kmp-matches':'kmp',
    'code-reservoir':'reservoir', 'code-range-add-sum':'segment-tree', 'code-bridges':'bridge-edge',
    'code-segment-intersection':'geometry', 'code-subtraction-game':'stone-game', 'code-build-schedule':'topological',
    'code-nqueens':'queens', 'code-fft-convolution':'convolution', 'code-distinct-substrings':'suffix',
    'code-max-flow':'flow', 'code-fenwick-orders':'fenwick', 'code-stable-sort':'sorting',
    'cost-model':'loop-costs', 'negative-window':'window', 'prefix-witness':'prefix-history',
    'reverse-identity':'linked-list', 'next-threshold':'monotonic', 'dependency-order':'topological',
    'stable-priority':'stable-priority', 'greedy-breaker':'greedy-counterexample', 'boundary-contract':'binary-search',
    'combination-set':'backtracking', 'knapsack-plan':'knapsack', 'mutation-tests':'coding',
    'negative-edge':'shortest', 'stable-records':'sorting', 'modular-inverse':'gcd',
    'overlap-matching':'kmp', 'reservoir-trace':'reservoir', 'range-updates':'segment-tree',
    'multigraph-bridges':'parallel-bridges', 'segment-relation':'geometry', 'cache-lifetime':'lru',
    'game-witness':'stone-game', 'race-schedule':'concurrency', 'subset-witness':'backtracking', 'online-softmax':'softmax',
    'sim-sd-routing':'load-balancing', 'sim-sd-cache':'cache', 'sim-sd-queue':'queue',
    'sim-sd-quorum':'quorum', 'sim-sd-breaker':'circuit', 'sim-sd-hashing':'partition',
    'lab-sd-cache':'cache', 'lab-sd-queue':'queue', 'lab-sd-retry':'idempotency',
    'lab-sd-replication':'replicas', 'lab-sd-token-bucket':'tokens', 'lab-sd-hashing':'partition',
    'lab-two-pointers':'two-pointers', 'lab-sliding-window':'window', 'lab-binary-search':'binary-search',
    'lab-bfs':'bfs', 'lab-backtracking':'backtracking', 'lab-dp':'dp'
  };
  if (course === 'sd') Object.assign(contentCovers, {
    redirect:'short-url', orders:'idempotency', rag:'retrieval', llm:'llm-architecture', training:'all-reduce',
    recommendation:'recommendation', chat:'chat-delivery', feed:'queue', collab:'vector-clock', search:'index',
    pipeline:'event-log', video:'cdn', filesync:'checkpoint', 'rate-limit':'tokens', ticketing:'transaction',
    payments:'saga', webhooks:'retry', observability:'time-series', scheduler:'queue', geo:'geometry'
  });
  const explicitCover = id => { const key = contentCovers[String(id || '').replace(/^#/, '')]; return key && covers[key] ? key : ''; };
  function keyFor(identity, title) {
    const id = String(identity || '').replace(/^#/, '');
    const label = clean(title);
    if (routeKeys.includes(id) || (!covers[id] && !explicitCover(id))) {
      const rows = [...(win.EngineeringData?.modules || []), ...(win.PrincipalLab?.modules || []), ...(win.PrincipalLab?.cases || []),
        ...(win.CourseProfessionalTracks?.tracks || []).flatMap(track => track.stages), ...(win.CourseCareerTraining?.milestones || [])];
      const item = rows.find(row => clean(row.title) === label);
      const titleKey = item && (explicitCover(item.id) || (covers[item.id] ? item.id : ''));
      if (titleKey) return titleKey;
    }
    const mapped = explicitCover(id); if (mapped) return mapped;
    if (covers[id]) return id;
    if (roleKeys[id] && covers[roleKeys[id]]) return roleKeys[id];
    const text = (id + ' ' + label).toLowerCase();
    const exact = Object.keys(covers).find(key => key.toLowerCase() === label.toLowerCase());
    if (exact) return exact;
    const target = doc.getElementById(id), lesson = target?.closest('.lesson-unit')?.dataset.lesson;
    if (lesson && covers[lesson]) return lesson;
    const rules = [
      [/inference|推論|llm-serving/, 'inference'], [/rag|retrieval|檢索/, 'retrieval'],
      [/all-reduce|parallel-training|分散式訓練|資料平行|(^|[- ])training([- ]|$)/, 'all-reduce'],
      [/attention|softmax|注意力/, 'attention'], [/evaluation|評估|發布門檻/, 'evaluation'],
      [/lower-bound|binary-search|二分搜尋/, 'binary-search'], [/heap|top-k|堆積/, 'heap-top-k'],
      [/sliding-window|滑動視窗/, 'sliding-window'], [/union-find|並查集/, 'union-find'],
      [/attention|softmax|embedding|transformer|張量|梯度|向量|神經/, 'ml'],
      [/cache|快取|ttl|lru|lfu/, 'cache'], [/queue|佇列|背壓|排程|scheduling|batch/, 'queue'],
      [/consensus|quorum|仲裁|共識|raft|paxos|一致性|replicat|複寫|複本/, 'consensus'],
      [/transaction|交易|轉帳|ledger|冪等|retry|重試|訂單/, 'transaction'],
      [/concurr|並行|競態|鎖|deadlock|mutex|atomic/, 'concurrency'],
      [/compiler|編譯|parser|ast|語法/, 'compiler'], [/performance|效能|profil|延遲|容量|routing|負載|benchmark/, 'performance'],
      [/research|研究|論文|ablation|重現/, 'research'], [/native|cuda|gpu|kernel|c\+\+|即時|核心/, 'native'],
      [/principal|leadership|領導|跨團隊|主任|決策/, 'principal'], [/recall|閉卷|回想/, 'recall'],
      [/diagnostic|assessment|診斷|複驗|驗收/, 'diagnostic'], [/transfer|遷移|變式|反例/, 'transfer'],
      [/review|複習|回顧/, 'review'], [/daily|今天/, 'daily'], [/progress|進展|成果/, 'progress'],
      [/coding|程式實作|code-arena|code-|實作題/, 'coding'], [/learning-path|路徑|學習|learning/, 'learning'],
      [/system|系統|架構|服務|分散|可靠|網路|rag|檢索/, 'systems'], [/algorithm|演算法|資料結構|排序|搜尋|陣列|鏈結|樹|圖論/, 'algorithms']
    ];
    for (const [pattern, key] of rules) if (pattern.test(text) && covers[key]) return key;
    const chapter = target?.closest('article[id^="chapter-"]')?.id || target?.closest('[data-chapter]')?.dataset.chapter;
    if (chapter && covers[chapter]) return chapter;
    const chapterMatch = /chapter-\d+/.exec(id);
    if (chapterMatch && covers[chapterMatch[0]]) return chapterMatch[0];
    return course === 'dsa' ? 'algorithms' : 'systems';
  }
  function cover(identity, title) {
    const key = keyFor(identity, title), span = node('span', 'gallery-cover');
    span.setAttribute('aria-hidden', 'true'); span.dataset.galleryKey = key;
    span.innerHTML = covers[key] || covers[course === 'dsa' ? 'algorithms' : 'systems'] || '';
    const svg = qs('svg', span);
    if (svg) { svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false'); svg.removeAttribute('role'); }
    return span;
  }
  function identity(element) {
    const explicit = element.dataset.galleryKey || element.dataset.category || element.dataset.engProject || element.dataset.plModule || element.dataset.plCase || element.dataset.workId;
    if (explicit) return explicit;
    const href = element.getAttribute('href');
    if (href) {
      const url = new URL(href, location.href);
      if (href.includes('?') && url.searchParams.has('project')) return projectCover(url.searchParams.get('project'),url.searchParams.get('projectStep'));
      if (href.includes('?')) for (const key of ['challenge','scenario','recall','transfer','principalModule','principalCase']) if (url.searchParams.has(key)) return url.searchParams.get(key);
      return url.hash.slice(1) || href;
    }
    return element.id;
  }
  function decorate(element, id, title, compact) {
    if (!element || element.closest('.gallery-catalog')) return;
    element.classList.add('gallery-card');
    if (compact) element.classList.add('gallery-compact');
    if (!qs(':scope > .gallery-cover', element)) {
      const label = title || clean(qs('strong', element)?.textContent || element.textContent), body = qs(':scope > .gallery-card-body', element);
      if (!body) { const contents = node('span', 'gallery-card-body'); while (element.firstChild) contents.append(element.firstChild); element.append(contents); }
      element.prepend(cover(id || identity(element), label));
    }
  }
  function makeCard(choice, choose) {
    const li = node('li'), button = node('button', 'gallery-card'); button.type = 'button';
    button.dataset.galleryChoice = choice.id;
    const body = node('span', 'gallery-card-body');
    if (choice.meta) body.append(node('span', 'gallery-card-meta', short(choice.meta, 70)));
    body.append(node('strong', 'gallery-card-title', choice.title));
    const description = choice.description || config.captions?.[keyFor(choice.key || choice.id, choice.title)];
    if (description) body.append(node('span', 'gallery-card-description', short(description, 108)));
    if (choice.current) body.append(node('span', 'gallery-card-state', '目前選擇'));
    button.append(cover(choice.key || choice.id, choice.title), body);
    button.addEventListener('click', () => choose(choice));
    li.append(button); return li;
  }
  const gridIcon = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>';
  function button(text, click, cls) { const b = node('button', cls || 'gallery-text-button', text); b.type = 'button'; b.addEventListener('click', click); return b; }
  function selectChoices(select, metadata) {
    if (!select) return [];
    return Array.from(select.options).filter(option => option.value && !option.disabled).map(option => {
      const item = (metadata || []).find(row => String(row.id) === option.value) || {};
      const target = doc.getElementById(option.value);
      return {id: option.value, title: item.title || item.name || clean(option.textContent), key: explicitCover(option.value) || item.cover || (item.chapter ? (String(item.chapter).startsWith('chapter-') ? item.chapter : 'chapter-' + String(item.chapter).padStart(2, '0')) : item.id) || option.value,
        search:[option.value, item.aliases, item.keywords, target?.dataset.syllabus, target?.closest('.lesson-unit')?.dataset.keywords].filter(Boolean).join(' '),
        description: item.subtitle || item.outcome || item.goal || item.brief || item.prompt || item.principle || item.project || item.task || item.ask || '',
        meta: item.level || item.kind || item.week || item.version || (option.parentElement.tagName === 'OPTGROUP' ? option.parentElement.label : ''),
        current: option.selected, select};
    });
  }
  function originalButtonChoices(elements, metadata, attribute) {
    return elements.map((source, index) => {
      const id = source.dataset[attribute] || source.id || String(index), item = (metadata || []).find(row => String(row.id) === id) || {};
      return {id, title: item.title || clean(source.childNodes.length ? Array.from(source.childNodes).filter(n => n.nodeType === 3).map(n => n.textContent).join(' ') : source.textContent) || clean(source.textContent),
        description: item.subtitle || item.summary || item.goal || item.brief || '', meta: item.week || item.kind || clean(qs('small', source)?.textContent),
        key: explicitCover(id) || item.cover || item.project || id, current: source.hasAttribute('aria-current'), source};
    });
  }
  function meta() { try { return JSON.parse(qs('#course-meta')?.textContent || '[]'); } catch (_) { return []; } }
  const descriptors = [
    {route:'engineering-workshop', host:'#workshop-content', title:course === 'dsa' ? '程式實作' : '系統設計挑戰', control:'.arena-top, .ds-header, .ds-toolbar, .ds-picker-label',
      choices(host) { return selectChoices(qs('.arena-select, #ds-scenario', host), win.CodeArena?.challenges || win.DesignStudio?.scenarios); }},
    {route:'recall-practice', host:'#recall-content', title:'閉卷回想', control:'.recall-controls', choices(host) { return selectChoices(qs('#recall-unit', host)); }},
    {route:'transfer-lab', host:'#transfer-lab-content', title:'遷移與變式', control:'.transfer-controls', choices(host) {
      const select = qs('#transfer-topic', host);
      if (select) return selectChoices(select, win.TransferLab?.families);
      return (win.TransferLab?.families || []).map(item => ({id:item.id, title:item.title, description:item.principle || '', meta:item.kind || '', key:explicitCover(item.id) || 'chapter-' + String(item.chapter).padStart(2,'0'), run:() => win.TransferLab.open(item.id)})).concat([
        {id:'_mixed', title:'混合驗收 · 5 題', key:'problem-contract', run:() => win.TransferLab.openAssessment('mixed')},
        {id:'_repair', title:'讀程式修 bug', key:'coding', run:() => win.TransferLab.openAssessment('repair')}
      ]);
    }},
    {route:'engineering-path', host:'#engineering-path-content', title:'工程專題', control:'.eng-heading',
      choices(host) { return originalButtonChoices(all('.eng-projects [data-eng-project]', host), win.EngineeringData?.modules, 'engProject'); }},
    {route:'professional-practice', host:'#professional-content', title:'專業實戰', control:'.professional-toolbar',
      choices(host, source) {
        if (source === 'stages') { const track = win.CourseProfessionalTracks?.tracks.find(t => t.id === qs('[data-prof-track]', host)?.value); return originalButtonChoices(all('[data-prof-stage]', host), track?.stages, 'profStage'); }
        return selectChoices(qs('[data-prof-track]', host), win.CourseProfessionalTracks?.tracks);
      }, subTitle(host) { return qs('[data-prof-track] option:checked', host)?.textContent; }, next:'stages'},
    {route:'career-training', host:'#career-training', title:'長期作品', control:'.career-role-controls, .career-toolbar',
      choices(host, source) {
        if (source === 'milestones') return selectChoices(qs('[data-career-milestone]', host), win.CourseCareerTraining?.milestones);
        if (source === 'levels') return selectChoices(qs('[data-career-level]', host), win.CourseCareerTraining?.levels);
        return selectChoices(qs('[data-career-role]', host), win.CourseCareerTraining?.roles);
      }, subTitle(host) { return qs('[data-career-role] option:checked', host)?.textContent; }, next:'milestones'},
    {route:'principal-lab', host:'#principal-lab-content', title:'Principal Engineer', control:'.pl-header',
      choices(host) {
        const tab = qs('[data-pl-tab][aria-current]', host)?.dataset.plTab;
        if (tab === 'cases') return selectChoices(qs('#pl-case-picker', host), win.PrincipalLab?.cases);
        if (tab === 'learn') return originalButtonChoices(all('.pl-course-list [data-pl-module]', host), win.PrincipalLab?.modules, 'plModule');
        return [];
      }},
    {route:'skill-assessment', host:'#skill-assessment-content', title:'能力診斷', control:'.sa-heading, .sa-header',
      choices(host) {
        return all('[data-sa-family]', host).map(source => { const row = source.closest('li'), id = source.dataset.saFamily, item = win.CourseSkillAssessment?.families?.[course]?.find(f => f.id === id) || {};
          return {id, title:item.skill || item.title || clean(qs('strong', row)?.textContent) || id, meta:clean(qs('small', row)?.textContent), key:assessmentCover(id, 0, item.chapter), source}; });
      }},
    {route:'practice-session', host:'#practice-content', title:'題目練習', control:null,
      choices() { return meta().map(chapter => ({id:chapter.id, title:chapter.short || chapter.title, key:chapter.id, description:chapter.summary || '', meta:'第 ' + Number(chapter.number) + ' 章', run:() => win.CourseTraining?.start('chapter', chapter.id)})); }}
  ];
  function rememberHistory(descriptor, host, mode, source, push) {
    if (replayingHistory || !historyRoutes.has(descriptor.route) || location.hash !== '#' + descriptor.route) return;
    if (push && !drilldownHistoryRoutes.has(descriptor.route)) return;
    const selection = descriptor.route === 'professional-practice'
      ? {track:qs('[data-prof-track]',host)?.value, stage:qs('[data-prof-stage][aria-current]',host)?.dataset.profStage}
      : descriptor.route === 'career-training' ? {role:qs('[data-career-role]',host)?.value, milestone:qs('[data-career-milestone]',host)?.value} : {};
    const previous = win.history.state && typeof win.history.state === 'object' ? win.history.state : {};
    const state = {...previous, courseGallery:{course, route:descriptor.route, mode, source:source || '', filter:filters.get(descriptor.route) || '', ...selection}};
    win.history[push ? 'pushState' : 'replaceState'](state, '', location.href);
  }
  function restoreHistory(event) {
    const entry = event.state?.courseGallery;
    if (entry?.course !== course || !historyRoutes.has(entry.route) || location.hash !== '#' + entry.route) return;
    const descriptor = descriptors.find(d => d.route === entry.route), host = qs(descriptor.host); if (!host) return;
    replayingHistory = true;
    try {
      removeCatalogue(host);
      const selectValue = (selector, value) => { const input = qs(selector,host); if (input && value && input.value !== value) { input.value=value; input.dispatchEvent(new Event('change',{bubbles:true})); } };
      if (entry.route === 'professional-practice') {
        selectValue('[data-prof-track]',entry.track);
        if (entry.stage && qs('[data-prof-stage][aria-current]',host)?.dataset.profStage !== entry.stage) win.ProfessionalPractice?.open(entry.stage);
      } else if (entry.route === 'career-training') { selectValue('[data-career-role]',entry.role); selectValue('[data-career-milestone]',entry.milestone); }
      setMode(entry.route,entry.mode === 'work' ? 'work' : 'browse',entry.source || ''); filters.set(entry.route,entry.filter || '');
      refresh(host);
      if (entry.mode !== 'work') focusCatalogue(host);
    } finally { replayingHistory = false; }
  }
  function removeCatalogue(host) {
    const catalog = qs(':scope > .gallery-catalog', host); if (!catalog) return;
    const saved = catalog._galleryReturnControl;
    if (saved?.marker.isConnected) saved.marker.replaceWith(saved.control);
    catalog.remove();
  }
  function work(route) {
    setMode(route, 'work');
    const descriptor = descriptors.find(d => d.route === route), host = descriptor && qs(descriptor.host);
    if (host) { host.classList.remove('gallery-browsing'); removeCatalogue(host); }
  }
  function clearTransferAssessment() {
    const url = new URL(location.href);
    if (url.searchParams.has('assessment')) { url.searchParams.delete('assessment'); win.history.replaceState(win.history.state, '', url); }
  }
  function focusCatalogue(host) {
    win.requestAnimationFrame(() => {
      const heading = qs('.gallery-catalog-title', host);
      if (heading) { heading.focus({preventScroll:true}); heading.scrollIntoView({block:'start', behavior:'instant'}); }
    });
  }
  function browse(route, source) {
    const descriptor = descriptors.find(d => d.route === route), host = descriptor && qs(descriptor.host);
    if (host) rememberHistory(descriptor,host,modes.get(route),selectors.get(route),false);
    setMode(route, 'browse', source || '');
    if (host) { removeCatalogue(host); rememberHistory(descriptor,host,'browse',source,true); refresh(host); focusCatalogue(host); }
  }
  function focusWork(host) {
    win.requestAnimationFrame(() => {
      const heading = qs('.arena-title, .ds-title, .professional-work h3, .career-work h3, .pl-page-title, .eng-intro h3, .sa-round h3, h3', host);
      const target = heading || qs('textarea, input, select', host);
      if (target) { if (!target.matches('input,textarea,select,button,a')) target.setAttribute('tabindex', '-1'); target.focus({preventScroll:true}); target.scrollIntoView({block:'nearest'}); }
    });
  }
  function activate(descriptor, host, choice) {
    const currentSource = selectors.get(descriptor.route) || '';
    const isFirstLevel = descriptor.next && !currentSource;
    rememberHistory(descriptor,host,'browse',currentSource,false);
    if (isFirstLevel) setMode(descriptor.route, 'browse', descriptor.next); else work(descriptor.route);
    if (choice.select) { choice.select.value = choice.id; choice.select.dispatchEvent(new Event('change', {bubbles:true})); }
    else if (choice.source) choice.source.click();
    else choice.run?.();
    // Existing handlers may replace the host contents synchronously.
    if (isFirstLevel) { setMode(descriptor.route, 'browse', descriptor.next); removeCatalogue(host); rememberHistory(descriptor,host,'browse',descriptor.next,true); refresh(host); focusCatalogue(host); }
    else { work(descriptor.route); rememberHistory(descriptor,host,'work',currentSource,true); refresh(host); focusWork(host); }
  }
  function returnControl(descriptor, host) {
    if (qs('[data-gallery-return="' + descriptor.route + '"]', host)) return;
    const control = descriptor.control ? qs(descriptor.control, host) : null;
    const b = button('圖庫', () => browse(descriptor.route), 'gallery-return');
    b.dataset.galleryReturn = descriptor.route; b.setAttribute('aria-label', '回到' + descriptor.title + '圖庫'); b.insertAdjacentHTML('afterbegin', gridIcon);
    if (control) { if (control.tagName === 'LABEL') control.after(b); else control.append(b); }
    else host.prepend(b);
    if (descriptor.route === 'principal-lab' && control) {
      const source = qs('.principal-leadership-entry a[href]');
      if (source && !qs('.gallery-leadership-link', control)) { const link = node('a', 'gallery-return gallery-leadership-link', '領導力演練'); link.href = source.href; control.append(link); }
    }
    if (descriptor.next) {
      const stage = button(descriptor.next === 'stages' ? '階段' : '里程碑', () => browse(descriptor.route, descriptor.next), 'gallery-return gallery-stage-return');
      stage.setAttribute('aria-label', descriptor.next === 'stages' ? '以圖庫選擇實戰階段' : '以圖庫選擇作品里程碑'); b.after(stage);
    }
  }
  function catalogue(descriptor, host) {
    returnControl(descriptor, host);
    rememberHistory(descriptor,host,modes.get(descriptor.route),selectors.get(descriptor.route),false);
    if (modes.get(descriptor.route) !== 'browse') { host.classList.remove('gallery-browsing'); removeCatalogue(host); return; }
    if (qs(':scope > .gallery-catalog', host)) return;
    const source = selectors.get(descriptor.route) || '', choices = descriptor.choices(host, source);
    if (!choices.length) { host.classList.remove('gallery-browsing'); return; }
    const catalog = node('section', 'gallery-catalog'); catalog.dataset.galleryOwned = 'true';
    const headingRow = node('header', 'gallery-catalog-heading'), heading = node('h3', 'gallery-catalog-title', source && descriptor.subTitle ? clean(descriptor.subTitle(host)) : descriptor.title);
    heading.tabIndex = -1; headingRow.append(heading);
    const actions = node('div', 'gallery-catalog-actions');
    if (descriptor.route === 'career-training') {
      const control = qs('[data-career-back]', host);
      if (control) { const marker = doc.createComment('career navigation'); control.replaceWith(marker); control.classList.add('gallery-text-button'); actions.append(control); catalog._galleryReturnControl = {control, marker}; }
    }
    if (source) actions.append(button('所有方向', () => browse(descriptor.route)));
    if (descriptor.route === 'skill-assessment') actions.append(button('依進度選題', () => { const start = qs('[data-sa-start]', host); work(descriptor.route); if (start) start.click(); else win.SkillAssessment?.open(); refresh(host); focusWork(host); }));
    if (descriptor.route === 'practice-session' && win.CourseTraining?.snapshot().session) actions.append(button('繼續本回合', () => {work(descriptor.route); refresh(host); focusWork(host);}));
    if (descriptor.route === 'principal-lab') {
      for (const tab of all('[data-pl-tab]', host)) { const b = button(tab.textContent, () => { setMode(descriptor.route, 'browse'); tab.click(); refresh(host); focusCatalogue(host); }, 'gallery-tab'); if(tab.hasAttribute('aria-current')) b.setAttribute('aria-current','page'); actions.append(b); }
      const source = qs('.principal-leadership-entry a[href]');
      if (source) { const link = node('a', 'gallery-text-button gallery-leadership-link', '領導力演練'); link.href = source.href; actions.append(link); }
    }
    headingRow.append(actions); catalog.append(headingRow);
    let search;
    const list = node('ul', 'gallery-grid');
    if (choices.length > 12) {
      search = node('input', 'gallery-filter'); search.type = 'search'; search.placeholder = '搜尋' + descriptor.title; search.setAttribute('aria-label', '搜尋' + descriptor.title);
      actions.prepend(search);
    }
    for (const choice of choices) list.append(makeCard(choice, c => activate(descriptor, host, c)));
    catalog.append(list);
    if (search) {
      const empty = node('p', 'gallery-empty', '換個關鍵字，或清空搜尋。'); empty.hidden = true; catalog.append(empty);
      const applyFilter = () => { const query = search.value.trim().toLocaleLowerCase(); let visible = 0; Array.from(list.children).forEach((li, index) => { const choice = choices[index]; li.hidden = !clean(choice.title + ' ' + choice.description + ' ' + choice.meta + ' ' + choice.id + ' ' + (choice.search || '')).toLocaleLowerCase().includes(query); if (!li.hidden) visible++; }); empty.hidden = visible !== 0; };
      search.value = filters.get(descriptor.route) || ''; applyFilter();
      search.addEventListener('input', () => { filters.set(descriptor.route, search.value); rememberHistory(descriptor,host,'browse',source,false); applyFilter(); });
    }
    host.prepend(catalog); host.classList.add('gallery-browsing');
  }
  function homeActions() {
    const daily = qs('.course-overview .home-daily');
    if (!daily || qs('.gallery-desktop-label', daily)) return;
    const label = clean(daily.textContent), mobile = label.includes('進展') ? '今天的進展' : '今天的練習';
    daily.setAttribute('aria-label', label);
    const full = node('span', 'gallery-desktop-label', label), brief = node('span', 'gallery-mobile-label', mobile);
    full.setAttribute('aria-hidden', 'true'); brief.setAttribute('aria-hidden', 'true');
    daily.replaceChildren(full, brief);
  }
  function dailyPreview(element, minutes) {
    const kind = element.dataset.dailyKind, training = win.CourseTraining?.snapshot?.() || {};
    const chapterKey = chapter => String(chapter || '').startsWith('chapter-') ? chapter : 'chapter-' + String(chapter || 1).padStart(2, '0');
    if (kind === 'assessment' && win.CourseSkillAssessment && win.SkillAssessment) {
      // The pure planner runs on a snapshot; viewing the card never starts a session.
      const snapshot = win.SkillAssessment.snapshot(), done = element.classList.contains('is-done');
      const options = {minutes:minutes <= 5 ? 5 : 15};
      if (element.dataset.dailyFamily) options.family = element.dataset.dailyFamily;
      let task;
      if (done) task = [...(snapshot.attempts || [])].sort((a,b) => b.at - a.at)[0];
      else { const planned = win.CourseSkillAssessment.startSession(snapshot, options); task = planned.session.tasks[planned.session.cursor]; }
      if (task) {
        const problem = win.CourseSkillAssessment.generate(course, task.family, task.seed);
        const key = assessmentCover(task.family, problem.mode, problem.chapter);
        return {key, title:problem.title, description:problem.context, question:problem.fields[0]?.label, family:task.family, seed:task.seed};
      }
      if (done) return {key:course === 'sd' ? 'durable-accept' : 'assessment-map', title:'今天的能力診斷', description:'查看已作答的結果與回饋'};
    }
    if (kind === 'resume') {
      const questions = win.CoursePractice?.questions || [], id = element.dataset.dailyQuestion || training.session?.ids?.[training.session.cursor];
      const next = questions.find(q => q.id === id) || win.GrowthPath?.next?.(training)?.question;
      if (next) return {key:next.topic || next.lesson || chapterKey(next.chapter), title:next.skill || next.title, description:next.prompt || next.question, questionId:next.id};
    }
    if (kind === 'goal' || kind === 'resume') {
      const goal = win.GrowthPath?.goalWork?.(training);
      if (goal) {
        const project = (win.EngineeringData?.modules || []).find(row => row.id === goal.project);
        return {key:goal.assessment ? 'problem-contract' : projectCover(goal.project,goal.step), title:goal.label || project?.title, description:goal.reason || project?.brief || project?.goal};
      }
    }
    if (kind === 'resume' && win.TrainingCore) {
      const questions = win.CoursePractice?.questions || [], pool = win.GrowthPath?.practicePool?.(training) || questions;
      const id = win.TrainingCore.select(pool, training, {mode:'daily', track:training.settings?.track}, Date.now())[0];
      const next = questions.find(q => q.id === id);
      if (next) return {key:next.topic || next.lesson || chapterKey(next.chapter), title:next.skill || next.title, description:next.prompt || next.question, questionId:next.id};
    }
    if (kind === 'work') {
      const catalogue = win.LearningPath?.catalogue?.() || [];
      const next = element.dataset.dailyWork ? catalogue.find(row => row.id === element.dataset.dailyWork) : win.TrainingCore?.recommendWork(catalogue, training, win.CoursePractice?.questions || []);
      if (next) return {key:next.scenario || next.id, title:next.title, description:next.prompt || next.brief || next.goal || next.description, workId:next.id, minutes:next.minutes};
      return {key:'professional-evidence', title:'選一個工程方向，交付第一份作品', description:'從具體契約開始，讓實作與測試結果接受逐項評審。'};
    }
    if (kind === 'reflection') return {key:'recall', title:'你會用哪個反例推翻今天的解法？', description:'用今天的條件、反例與測量結果，說明你為何採用這個解法。'};
    return null;
  }
  function dailyCards(root) {
    const sequence = qs('#daily-sequence', root) || (root instanceof Element && root.id === 'daily-sequence' ? root : null);
    if (!sequence) return;
    sequence.classList.add('gallery-grid', 'gallery-daily');
    const actions = qs('.training-actions', sequence.parentElement);
    if (actions && actions.nextElementSibling !== sequence) actions.after(sequence);
    all('.daily-step', sequence).forEach((element, index) => {
      if (element.dataset.galleryDaily) return;
      const original = qs(':scope > .gallery-card-body', element) || element;
      const intent = clean(Array.from(original.childNodes).filter(n => n.nodeType === 3).map(n => n.textContent).join(' ')).replace(/^[✓\d\s]+/, '');
      const duration = clean(qs(':scope > span:not(.gallery-cover)', original)?.textContent), minutes = Number(/\d+/.exec(duration)?.[0]) || 5;
      const preview = dailyPreview(element, minutes);
      if (!preview) { decorate(element, element.dataset.dailyFamily || 'daily', intent); return; }
      element.dataset.galleryDaily = 'true';
      if (preview.family) { element.dataset.galleryFamily = preview.family; element.dataset.gallerySeed = preview.seed; }
      if (preview.workId) element.dataset.galleryWork = preview.workId;
      if (preview.questionId) element.dataset.galleryQuestion = preview.questionId;
      const body = node('span', 'gallery-card-body'), count = element.classList.contains('is-done') ? '✓' : String(index + 1).padStart(2, '0');
      const timing = '本次 ' + minutes + ' 分鐘' + (preview.minutes && preview.minutes !== minutes ? ' · 整題約 ' + preview.minutes + ' 分鐘' : '');
      body.append(node('span', 'gallery-card-meta', count + ' · ' + intent + ' · ' + timing));
      body.append(node('strong', 'gallery-card-title', preview.title || intent));
      const description = preview.description || config.captions?.[keyFor(preview.key, preview.title)];
      if (description) body.append(node('span', 'gallery-card-description', short(description, 190)));
      if (preview.question && !description?.includes(preview.question)) body.append(node('span', 'gallery-daily-question', preview.question));
      element.classList.add('gallery-card'); element.replaceChildren(cover(preview.key, preview.title), body);
    });
  }
  function progressCards(root) {
    const host = qs('#training-chapter-progress', root) || (root instanceof Element && root.id === 'training-chapter-progress' ? root : null);
    if (!host) return;
    host.classList.add('gallery-grid');
    for (const row of all('.training-chapter-row', host)) {
      if (row.classList.contains('gallery-progress-card')) continue;
      const info = row.firstElementChild, link = qs('a[href]', info);
      if (!link) continue;
      row.classList.add('gallery-progress-card'); info.classList.add('gallery-progress-info');
      decorate(link);
      const status = qs(':scope > .training-small', info); if (status) qs('.gallery-card-body', link).append(status);
      const footer = node('div', 'gallery-progress-footer');
      Array.from(row.children).filter(child => child !== info).forEach(child => footer.append(child));
      row.append(footer);
    }
  }
  function compactLearningPath() {
    const host = qs('#learning-path'), heading = host && qs(':scope > .training-heading',host);
    const link = host && qs('#learning-path-content > .professional-route-link',host);
    if (!heading || !link) return;
    qs('.professional-route-link',heading)?.remove();
    heading.append(link);
  }
  function compactProgress() {
    const host = qs('#learning-progress'), heading = host && qs(':scope > .training-heading',host);
    if (!heading) return;
    let tools = qs('.gallery-progress-tools',heading);
    if (!tools) {
      tools = node('details','gallery-progress-tools');
      const summary = node('summary','','紀錄／匯出'); summary.setAttribute('aria-label','學習紀錄、匯出與跨裝置同步');
      const panel = node('div','gallery-progress-panel');
      const records = node('details','gallery-progress-records');
      records.append(node('summary','','週紀錄與實作歷程'),node('div','gallery-progress-records-body'));
      panel.append(records); tools.append(summary,panel); heading.append(tools);
    }
    const panel = qs('.gallery-progress-panel',tools), records = qs('.gallery-progress-records',panel), body = qs('.gallery-progress-records-body',records);
    for (const selector of ['.training-transfer','#training-import-status','#training-import-preview','.training-sync']) {
      const element = qs(selector,host); if (element && element.parentElement !== panel) panel.insertBefore(element,records);
    }
    for (const selector of ['#learning-recall-progress','#learning-engineering-progress','#learning-leadership-progress','#learning-retention','#training-evidence-title','#training-evidence-metrics','.training-evidence-details']) {
      const element = qs(selector,host); if (element && element.parentElement !== body) body.append(element);
    }
    host.classList.add('gallery-progress-layout');
  }
  function compactCatalogueHeading(host) {
    const pane = host.closest('.training-pane'), wrapper = pane && qs(':scope > .training-heading',pane);
    if (!wrapper) return;
    const outer = qs('h2',wrapper), inner = qs(':scope > .gallery-catalog .gallery-catalog-title',host);
    const duplicate = host.classList.contains('gallery-browsing') && outer && inner && clean(outer.textContent) === clean(inner.textContent) && clean(wrapper.textContent) === clean(outer.textContent) && !qs('button,a,input,select',wrapper);
    wrapper.classList.toggle('gallery-heading-replaced',!!duplicate);
    if (duplicate && inner.tagName === 'H3') { const heading = node('h2','gallery-catalog-title',inner.textContent);heading.tabIndex=-1;inner.replaceWith(heading); }
  }
  function decorateCards(root) {
    const selectAll = selector => { const result = all(selector, root); if (root instanceof Element && root.matches(selector)) result.unshift(root); return result; };
    for (const element of selectAll('.chapter-map > li > a, .topic-gallery a')) decorate(element);
    for (const element of selectAll('.category-link')) { decorate(element, element.dataset.category); element.closest('li')?.classList.add('gallery-category'); }
    for (const element of selectAll('.practice-catalogue li > a')) decorate(element);
    for (const element of selectAll('.practice-catalogue ul, .category-grid')) element.classList.add('gallery-grid');
    homeActions(); dailyCards(root); progressCards(root);
    for (const element of selectAll('.growth-curriculum-units > li > a, .growth-tasks > li > a, .path-advanced-list article > a')) decorate(element);
    for (const element of selectAll('.growth-curriculum-units, .growth-tasks, .path-advanced-list')) element.classList.add('gallery-grid');
    for (const element of selectAll('#growth-role-path > details > .growth-links a[href^="#"], #growth-role-path a[data-growth-prerequisite]')) { decorate(element); element.parentElement.classList.add('gallery-grid', 'gallery-prerequisites'); }
    for (const element of selectAll('.path-chapter-head > a')) decorate(element);
    for (const element of selectAll('.path-unit > a, .path-work > button, .arena-variants > button, .arena-variants > a, .pl-methods button, #topic-list a, #search-results a, #bookmark-list a')) decorate(element, '', '', true);
    for (const element of selectAll('#search-results, #bookmark-list, #topic-list')) element.classList.add('gallery-results');
    for (const element of selectAll('.sim-index a, .lab-index a')) decorate(element);
    for (const element of selectAll('.sim-index, .lab-index')) element.classList.add('gallery-grid');
    for (const element of selectAll('.scenario-directory a')) decorate(element);
    for (const element of selectAll('.scenario-directory')) element.classList.add('gallery-grid');
    for (const element of selectAll('.pl-portfolio-list > article, .pl-projects > article, .path-projects > article, #training-growth > section')) {
      element.classList.add('gallery-tile');
      if (!qs(':scope > .gallery-cover', element)) element.prepend(cover(identity(element), clean(qs('h3,h4', element)?.textContent)));
    }
    for (const element of selectAll('.pl-portfolio-list, .pl-projects, .path-projects, #training-growth')) element.classList.add('gallery-grid');
  }
  function labGallery() {
    const host = qs('#system-labs, #algorithm-labs'); if (!host) return;
    const current = doc.getElementById(location.hash.slice(1));
    const inLab = current?.closest('[data-sd-simulation], [data-sd-lab], [data-lab]');
    const studio = qs('[data-exploration-studio]', host), studioWork = studio && modes.get('algorithm-studio') === 'work' && !inLab;
    host.classList.toggle('gallery-lab-working', !!inLab);
    host.classList.toggle('gallery-lab-browsing', !inLab);
    host.classList.toggle('gallery-studio-working', !!studioWork);
    if (studio && qs('.exploration-tabs', studio)) {
      studio.classList.toggle('gallery-studio-browsing', !studioWork);
      let catalog = qs(':scope > .gallery-exploration-catalog', studio);
      if (!catalog) {
        catalog = node('section', 'gallery-exploration-catalog');
        catalog.append(node('h3', 'gallery-studio-title', '演算法工作台'));
        const grid = node('ul', 'gallery-grid');
        const keys = {sort:'merge-sort', path:'chapter-06', search:'binary-search', heap:'heap-top-k', bst:'bst-search', hash:'Hash Table'};
        for (const tab of all('[data-explore-mode]', studio)) {
          const id = tab.dataset.exploreMode;
          grid.append(makeCard({id, key:keys[id], title:clean(qs('span', tab)?.textContent || tab.textContent)}, () => {
            setMode('algorithm-studio','work'); tab.click(); refresh(studio);
            const heading = qs('[data-explore-panel]:not([hidden]) h4', studio); heading?.setAttribute('tabindex','-1'); heading?.focus({preventScroll:true}); heading?.scrollIntoView({block:'nearest'});
          }));
        }
        catalog.append(grid); studio.prepend(catalog);
      }
      catalog.hidden = !!studioWork;
    }
    let b = qs('.gallery-lab-return', host);
    if (!b) { b = node('a', 'gallery-return gallery-lab-return', '實驗圖庫'); b.href = '#' + host.id; b.insertAdjacentHTML('afterbegin', gridIcon); }
    const toolbar = (studioWork ? qs('.exploration-header', studio) : inLab ? qs('.gallery-lessons > h3', host) : null) || qs('.section-heading', host) || host;
    if (b.parentElement !== toolbar) toolbar.append(b);
    b.hidden = !inLab && !studioWork;
  }
  function readingProgress() {
    const back = qs('.reader-location .back-to-map');
    if (back) back.setAttribute('aria-label', back.hash === '#course-home' ? '回到課程圖庫' : '回到本章圖庫');
    let state;
    try { state = JSON.parse(win.localStorage.getItem(course === 'dsa' ? 'dsa-course-state-v1' : 'system-design-textbook-v1') || '{}'); } catch (_) { return; }
    const last = typeof state.last === 'string' ? state.last : state.last?.anchor;
    for (const label of all('.gallery-topic-state')) {
      const anchor = label.closest('a[href]'), id = anchor?.hash.slice(1);
      const status = id && state.unitRead?.[id]?.done ? '已讀完' : id && id === last ? '上次讀到' : '';
      if (label.textContent !== status) label.textContent = status;
    }
  }
  function wrapAPI(owner, method, route, predicate) {
    const original = owner?.[method]; if (typeof original !== 'function' || wrapped.has(original)) return;
    function call() { if (route === 'transfer-lab' && method === 'open') clearTransferAssessment(); if (!predicate || predicate.apply(this, arguments)) work(route); const result = original.apply(this, arguments); schedule(); return result; }
    wrapped.add(call); owner[method] = call;
  }
  function wireAPIs() {
    for (const [name, route, methods] of [
      ['CodeArena','engineering-workshop',['open']], ['DesignStudio','engineering-workshop',['open']],
      ['EngineeringPath','engineering-path',['open']], ['ProfessionalPractice','professional-practice',['open']],
      ['CareerTraining','career-training',['open']], ['RecallPractice','recall-practice',['open']],
      ['TransferLab','transfer-lab',['open','openAssessment']], ['PrincipalLab','principal-lab',['open']],
      ['SkillAssessment','skill-assessment',['open','start']], ['CourseTraining','practice-session',['start','startQuestions']]
    ]) for (const method of methods) wrapAPI(win[name], method, route);
  }
  const observeSelectors = '#workshop-content,#recall-content,#transfer-lab-content,#engineering-path-content,#professional-content,#career-training,#principal-lab-content,#skill-assessment-content,#practice-content,#learning-path-content,#growth-role-path,#daily-sequence,#training-growth,#training-chapter-progress,#search-results,#bookmark-list,#topic-list,[data-exploration-studio],.scenario-directory';
  function observe() {
    for (const host of all(observeSelectors)) {
      if (observed.has(host)) continue; observed.add(host);
      new MutationObserver(records => {
        if (records.some(record => !record.target.closest?.('.gallery-cover,.gallery-catalog,.gallery-exploration-catalog') && Array.from(record.addedNodes).some(n => n.nodeType === 1 && !n.matches('.gallery-cover,.gallery-card-body,.gallery-return,.gallery-stage-return,.gallery-catalog,.gallery-exploration-catalog')))) schedule();
      }).observe(host, {childList:true, subtree:!host.matches('[data-exploration-studio],.scenario-directory')});
    }
  }
  function refresh(root = doc) {
    if (refreshing) return; refreshing = true;
    try {
      wireAPIs(); decorateCards(root); compactLearningPath(); compactProgress(); observe();
      const route = location.hash.slice(1);
      for (const descriptor of descriptors) {
        const host = qs(descriptor.host); if (!host) continue;
        if (route === descriptor.route || root === host || (root instanceof Element && root.contains(host))) { catalogue(descriptor, host); compactCatalogueHeading(host); }
      }
      labGallery(); readingProgress();
    } finally { refreshing = false; }
  }
  function schedule() { if (scheduled) return; scheduled = true; win.requestAnimationFrame(() => { scheduled = false; refresh(); }); }
  doc.addEventListener('click', event => {
    const target = event.target instanceof Element ? event.target : null; if (!target) return;
    const anchor = target.closest('a[href]');
    if (anchor && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey && event.button === 0) {
      let url; try { url = new URL(anchor.getAttribute('href'), location.href); } catch (_) { return; }
      const route = url.hash.slice(1), raw = anchor.getAttribute('href');
      if (url.origin === location.origin && url.pathname === location.pathname && route === 'algorithm-labs') { setMode('algorithm-studio','browse'); schedule(); }
      if (url.origin === location.origin && url.pathname === location.pathname && routeKeys.includes(route)) {
        const targeted = !raw.startsWith('#') && (queryKeys[route] || []).some(key => url.searchParams.has(key));
        setMode(route, targeted ? 'work' : 'browse', '');
        const host = qs(descriptors.find(d => d.route === route).host); if (host) removeCatalogue(host);
        schedule();
      }
    }
    if (target.closest('#training-start,#hero-training-start,.daily-step,#training-paused-list button,#reader-practice-button,#training-chapter-progress .training-chapter-row button,.path-chapter button:not([data-gallery-choice]),.training-weak-row button')) work('practice-session');
    const tab = target.closest('[data-pl-tab]'); if (tab && !tab.closest('.gallery-catalog')) { setMode('principal-lab','browse',''); schedule(); }
    if (target.closest('[data-pl-module],[data-pl-case]')) work('principal-lab');
  }, true);
  doc.addEventListener('click', event => {
    if (event.target instanceof Element && event.target.closest('[data-prof-career]')) {
      setMode('career-training', 'browse', ''); schedule();
    }
  });
  doc.addEventListener('change', event => {
    if (!(event.target instanceof Element)) return;
    if (event.target.matches('#transfer-topic') && !event.target.value.startsWith('_')) clearTransferAssessment();
    for (const descriptor of descriptors) { const host = qs(descriptor.host); if (host?.contains(event.target) && !host.classList.contains('gallery-browsing')) { const selected = event.target.matches('.arena-select,#ds-scenario,#recall-unit,#transfer-topic,[data-prof-track],[data-prof-stage-select],[data-career-role],[data-career-milestone],#pl-module-picker,#pl-case-picker'); if (selected) work(descriptor.route); } }
  }, true);
  win.addEventListener('hashchange', schedule);
  win.addEventListener('popstate', restoreHistory);
  doc.addEventListener('DOMContentLoaded', schedule, {once:true});
  doc.addEventListener('course:route', schedule);
  doc.addEventListener('course:reading-progress', readingProgress);
  win.addEventListener('course:saved', readingProgress);
  win.addEventListener('course:gallery-work', event => { const route = event.detail?.route || location.hash.slice(1); if (routeKeys.includes(route)) work(route); schedule(); });
  win.CourseGallery = {refresh, cover, keyFor, browse, work};
  refresh();
})();

