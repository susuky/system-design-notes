/* Six deterministic teaching models. No network, randomness, clock or external dependency. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SystemDesignLabs = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const clone = value => JSON.parse(JSON.stringify(value));
  const escape = value => String(value).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  function integer(raw, name, min, max) {
    const text = String(raw == null ? '' : raw).trim();
    if (!/^-?\d+$/.test(text)) throw new Error(`${name}請填寫整數。`);
    const value = Number(text);
    if (!Number.isSafeInteger(value) || value < min || value > max) throw new Error(`${name}必須介於 ${min} 到 ${max} 之間。`);
    return value;
  }
  function numbers(raw, name, min, max, minLength = 1, maxLength = 8) {
    let parts;
    if (Array.isArray(raw)) parts = raw;
    else {
      const text = String(raw == null ? '' : raw).trim();
      if (!text || /^[,，]|[,，]$|[,，]\s*[,，]/.test(text)) throw new Error(`${name}請用逗號或空白分隔整數。`);
      parts = text.split(/[,，\s]+/);
    }
    if (parts.length < minLength || parts.length > maxLength) throw new Error(`${name}請輸入 ${minLength} 到 ${maxLength} 個數字。`);
    return parts.map(value => integer(value, name, min, max));
  }
  function choice(raw, name, allowed) {
    if (!allowed.includes(raw)) throw new Error(`${name}請從清單中選擇選項。`);
    return raw;
  }
  const cell = (label, status = '') => ({label: String(label), status});
  const lane = (label, cells, empty = '空') => ({label, cells: cells.length ? cells : [cell(empty, 'empty')]});
  const check = (label, ok) => ({label, ok: !!ok});
  const versionText = item => item ? `${item.value} · v${item.version}` : '空';
  function trace(kind, state, inspect) {
    const frames = [];
    return {
      frames,
      push(phase, explanation, done = false, result = null) {
        const detail = inspect();
        if (detail.checks.some(item => !item.ok)) throw new Error('模型的不變量檢查沒通過，請重設實驗再試。');
        frames.push(clone({kind, phase, state, ...detail, explanation, done, result}));
      }
    };
  }

  function cache(input) {
    const initial = integer(input.initial, '原值', -99, 999);
    const updated = integer(input.updated, '更新值', -99, 999);
    const mode = choice(input.invalidation, '更新與回填順序', ['delayed', 'immediate', 'none', 'race']);
    const s = {db: {value: initial, version: 1}, cache: null, pendingRead: null, invalidation: false, reads: [], hits: 0, misses: 0, mode};
    const t = trace('cache', s, () => ({
      lanes: [lane('資料庫', [cell(versionText(s.db), 'active')]), lane('快取', s.cache ? [cell(versionText(s.cache), s.cache.version < s.db.version ? 'warning' : 'active')] : []), lane('傳遞中', [...(s.pendingRead ? [cell('讀取 ' + versionText(s.pendingRead))] : []), ...(s.invalidation ? [cell('刪除快取訊息', 'warning')] : [])]), lane('已回覆', s.reads.map(r => cell(`${r.id}: ${r.value} · v${r.version}${r.stale ? '（舊版）' : ''}`, r.stale ? 'warning' : '')))],
      vars: {'資料庫版本': s.db.version, '快取版本': s.cache ? s.cache.version : '空', '命中 / 未命中': `${s.hits} / ${s.misses}`, '讀到舊版': s.reads.filter(r => r.stale).length},
      checks: [check('快取中的版本不超過資料庫版本', !s.cache || s.cache.version <= s.db.version), check('每個回覆都來自已提交的版本', s.reads.every(r => r.version <= r.dbVersion))]
    }));
    function read(id) {
      const hit = s.cache !== null;
      if (hit) s.hits++; else s.misses++;
      t.push('查快取', `${id} 查詢同一個 key。${hit ? `快取命中 ${versionText(s.cache)}，這一步直接回傳，不會再去資料庫確認有沒有更新。` : '快取沒有資料，只好回資料庫讀取。'}`);
      let value;
      if (hit) value = clone(s.cache);
      else {
        s.pendingRead = clone(s.db);
        t.push('讀資料庫', `${id} 從資料庫讀到 ${versionText(s.pendingRead)}，先暫存在這個請求的區域記憶體裡。`);
        s.cache = clone(s.pendingRead); s.pendingRead = null; value = clone(s.cache);
        t.push('回填快取', `把剛讀到的 ${versionText(s.cache)} 回填進快取。`);
      }
      s.reads.push({id, ...value, dbVersion: s.db.version, stale: value.version < s.db.version});
      t.push('回覆讀取', `${id} 回覆 ${value.value}（v${value.version}）。${value.version < s.db.version ? `此時資料庫已經升到 v${s.db.version} 了；就算快取命中，拿到的還是舊版本。` : '這時快取與資料庫的版本一致。'}`);
    }
    t.push('初始化', `一開始資料庫存著 ${initial}（v1），快取是空的。先讀一次，接著更新資料庫，再觀察後面兩次讀取會拿到什麼。`);
    read('R1');
    if (mode === 'race') {
      s.cache = null; s.misses++;
      t.push('R2 快取未命中', '先清掉 R1 留下的快取，讓 R2 發生 miss 並回資料庫讀取。');
      s.pendingRead = clone(s.db);
      t.push('R2 取得舊版', `R2 已經從資料庫讀到 ${versionText(s.pendingRead)}，我們讓它在寫回快取前先暫停，讓 W 先去更新資料庫。`);
    }
    s.db = {value: updated, version: 2};
    t.push('提交寫入', `W 把資料庫更新成 ${updated}（v2）。${mode === 'race' ? '注意這時 R2 手上還握著寫入前讀到的 v1。' : '這時快取裡還留著 v1，接著看快取失效怎麼處理。'}`);
    if (mode === 'immediate' || mode === 'race') {
      s.cache = null;
      t.push('刪除快取', mode === 'race' ? 'W 提交 v2 後把快取刪掉了，但 R2 手上的舊讀取結果正準備回填。' : 'W 提交後順手刪掉快取，然後才讓 R2 進來讀取。');
    } else if (mode === 'delayed') {
      s.invalidation = true;
      t.push('失效訊息在途', '已經送出刪除快取的訊息，但還在路上還沒送達，R2 就剛好在這段空窗期進來讀取。');
    } else t.push('略過失效', '這次刻意不刪快取，也沒設 TTL，所以後續只要命中就會一直拿到 v1。');
    if (mode === 'race') {
      s.cache = clone(s.pendingRead); s.pendingRead = null;
      t.push('舊值回填', 'R2 恢復執行，把剛才讀到的 v1 寫進剛被清空的快取。明明已經刪除過快取，舊值卻又被塞回來了。');
      s.reads.push({id: 'R2', ...s.cache, dbVersion: s.db.version, stale: true});
      t.push('回覆 R2', `R2 回覆 ${initial}（v1）。接著換在 W 完成後才開始的 R3 來查快取。`);
    } else read('R2');
    if (s.invalidation) {
      s.cache = null; s.invalidation = false;
      t.push('失效訊息送達', '刪除快取的訊息終於送達，v1 被清掉；不過 R2 剛剛已經回覆給使用者的舊值無法撤回。');
    }
    read('R3');
    const stale = s.reads.filter(r => r.stale).length;
    t.push('停止', `三次讀取都回覆完畢，共有 ${stale} 次拿到了落後資料庫的舊版本。${mode === 'race' ? '連在 W 完成後才發起的 R3，也命中了 R2 塞回去的 v1。實務上得靠版本柵欄擋掉舊回填，或設 TTL 限制殘留時間。' : mode === 'none' ? '快取會一直卡在 v1，直到有人主動失效它或被淘汰替換。' : '最後快取與資料庫都對齊到 v2。'}`, true, {reads: s.reads, stale, version: s.cache.version});
    return t.frames;
  }

  function queue(input) {
    const arrivals = numbers(input.arrivals, '每拍新工作數', 0, 6, 1, 8);
    const capacity = integer(input.capacity, '佇列容量', 1, 6);
    const service = integer(input.service, '每拍處理量', 0, 4);
    const mode = choice(input.policy, '滿載策略', ['pause', 'reject']);
    const s = {tick: 0, capacity, service, mode, offered: [], pending: [], queue: [], completed: [], rejected: [], backpressured: false};
    const t = trace('queue', s, () => {
      const partition = [...s.pending, ...s.queue, ...s.completed, ...s.rejected];
      return {
        lanes: [lane('來源尚未送入', s.pending.map(id => cell(id, s.backpressured ? 'warning' : ''))), lane(`佇列 ${s.queue.length} / ${capacity} · 左端先出`, Array.from({length: capacity}, (_, i) => s.queue[i] ? cell(s.queue[i], i === 0 ? 'active' : '') : cell('空位', 'empty'))), lane('已完成', s.completed.map(id => cell(id))), lane('已拒絕', s.rejected.map(id => cell(id, 'warning')))],
        vars: {'邏輯拍': s.tick, '已提出': s.offered.length, '來源待送': s.pending.length, '佇列長度': s.queue.length, '完成 / 拒絕': `${s.completed.length} / ${s.rejected.length}`},
        checks: [check(`佇列長度介於 0 與 ${capacity}`, s.queue.length <= capacity), check('每份工作只在一個位置，總數守恆', partition.length === s.offered.length && new Set(partition).size === partition.length && partition.every(id => s.offered.includes(id))), check('完成工作仍依 FIFO 順序', s.completed.every((id, i, list) => i === 0 || Number(id.slice(1)) > Number(list[i - 1].slice(1))))]
      };
    });
    function tick(count, draining = false) {
      s.tick++; s.backpressured = false;
      for (let i = 0; i < count; i++) {const id = 'J' + (s.offered.length + 1); s.offered.push(id); s.pending.push(id);}
      t.push(draining ? '排空階段' : '新工作到達', `第 ${s.tick} 拍：${draining ? '不再有新工作進來，專心消化剩下的積壓。' : `來源送進 ${count} 份新工作。先試著塞進佇列，再由 worker 接手處理。`}`);
      while (s.pending.length && s.queue.length < capacity) {
        const id = s.pending.shift(); s.queue.push(id);
        t.push('工作入列', `${id} 進到佇列，目前排了 ${s.queue.length} / ${capacity} 格；後面的工作只能乖乖排在後面，不能插隊。`);
      }
      if (s.pending.length) {
        if (mode === 'pause') {
          s.backpressured = true;
          t.push('回傳背壓', `佇列已經滿了，來源只好先把 ${s.pending.length} 份還沒送出的工作扣在自己那邊，這拍先暫停送入。工作沒有丟失，只是積壓轉移到了上游來源。`);
        } else {
          const rejected = s.pending.splice(0); s.rejected.push(...rejected);
          t.push('拒絕新工作', `佇列已經滿了，系統直接拒絕 ${rejected.join('、')}。被拒的工作不會自動重試，也不會算進完成數。`);
        }
      }
      const countToServe = Math.min(service, s.queue.length);
      for (let i = 0; i < countToServe; i++) {
        const id = s.queue.shift(); s.completed.push(id);
        t.push('worker 完成', `worker 處理完排在最前面的 ${id}，清出一個空位；這一拍還剩 ${service - i - 1} 份的處理額度。`);
      }
      if (!countToServe) t.push(service ? 'worker 閒置' : 'worker 停住', service ? '佇列是空的，這一拍沒有工作可做。' : '每拍處理量設成 0，worker 不會動手消化積壓；就算把佇列設得再有限，工作也不會自己消失。');
    }
    t.push('初始化', `這是一個容量 ${capacity} 格的 FIFO 佇列，worker 每拍最多處理 ${service} 份。還沒進到佇列的來源需求會另外計算。`);
    arrivals.forEach(value => tick(value));
    if (service > 0) while (s.pending.length || s.queue.length) tick(0, true);
    const backlog = s.pending.length + s.queue.length;
    t.push('停止', backlog ? `輸入的 ${arrivals.length} 拍走完了，但因為 worker 處理量是 0，外面和佇列裡還卡著 ${backlog} 份積壓。停下來的只是觀察視窗，工作其實還沒做完。` : `所有工作不是順利完成，就是明確被拒絕了。總共完成 ${s.completed.length} 份、拒絕 ${s.rejected.length} 份，來源與佇列都已清空。`, true, {completed: s.completed.length, rejected: s.rejected.length, backlog});
    return t.frames;
  }

  function retry(input) {
    const amount = integer(input.amount, '每筆增加量', 1, 100);
    const lostAcks = integer(input.lostAcks, 'M1 遺失 ACK 次數', 0, 3);
    const dedupe = choice(input.dedupe, '冪等處理', ['on', 'off']) === 'on';
    const s = {amount, dedupe, balance: 0, attempt: 0, current: null, wire: '尚未傳送', records: [], commits: [], acked: [], deliveries: 0};
    const t = trace('retry', s, () => ({
      lanes: [lane('傳送端 / 通道', [cell(s.current ? `${s.current} · 第 ${s.attempt} 次` : '等待訊息'), cell(s.wire, /遺失/.test(s.wire) ? 'warning' : '')]), lane('業務狀態', [cell(`累計值 ${s.balance}`, 'active')]), lane('去重紀錄', s.records.map(id => cell(id)), dedupe ? '尚無紀錄' : '已停用'), lane('已提交的效果', s.commits.map((id, i) => cell(`${i + 1}: ${id} +${amount}`, s.commits.indexOf(id) < i ? 'warning' : ''))), lane('傳送端已收 ACK', s.acked.map(id => cell(id)))],
      vars: {'投遞次數': s.deliveries, '提交次數': s.commits.length, '累計值': s.balance, '不同業務操作': new Set(s.commits).size},
      checks: [check('累計值 = 實際提交次數 × 每筆增加量', s.balance === s.commits.length * amount), check('收到 ACK 的操作都曾提交', s.acked.every(id => s.commits.includes(id))), check(dedupe ? '同一 ID 的業務效果最多提交一次' : '已關閉去重：不保證同一 ID 只提交一次', !dedupe || new Set(s.commits).size === s.commits.length), check('去重紀錄與業務效果在同一交易保存', !dedupe || s.records.length === s.commits.length && s.records.every(id => s.commits.includes(id)))]
    }));
    function deliver(id, attempt, loseAck) {
      s.current = id; s.attempt = attempt; s.wire = '訊息在途';
      t.push('傳送訊息', `${id} 第 ${attempt} 次送出（增加 ${amount}）。${attempt > 1 ? '重試時沿用同一個業務 ID，沒有重新建立新操作。' : '這是一個全新的業務操作 ID。'}`);
      s.deliveries++; s.wire = '消費者已收到';
      const duplicate = dedupe && s.records.includes(id);
      t.push('查詢去重紀錄', dedupe ? `${id} ${duplicate ? '之前已經提交過了，直接沿用當時的成功結果就好。' : '還沒處理過，準備寫入業務效果並記下這筆去重紀錄。'}` : '去重機制已經關閉，消費者光看內容一樣，沒辦法分辨這是不是重送的請求。');
      if (!duplicate) {
        s.balance += amount; s.commits.push(id); if (dedupe) s.records.push(id);
        t.push('原子提交', `累計值加上 ${amount}，變成 ${s.balance}。${dedupe ? `同一筆資料庫交易同時寫入 ${id} 的去重紀錄，確保兩件事要嘛一起成功、要嘛一起失敗。` : '因為沒有存去重紀錄，下次重送進來還是會再執行一次。'}`);
      } else t.push('略過重複效果', `${id} 的效果早就提交過了，這次不再重複增加累計值，直接回傳先前的成功結果。`);
      s.wire = 'ACK 在途';
      t.push('送出 ACK', `消費者已經提交完成，這才送出 ${id} 的 ACK。注意，送出去不代表傳送端已經收到。`);
      if (loseAck) {
        s.wire = 'ACK 遺失，等待逾時';
        t.push('ACK 遺失', 'ACK 在半路上遺失了。傳送端只知道自己等不到回應而逾時，無法判斷這筆操作到底有沒有成功，只能稍後拿著同一個 ID 再重送一次。');
      } else {
        s.acked.push(id); s.wire = 'ACK 已收到';
        t.push('確認成功', `傳送端終於收到 ${id} 的 ACK，確認完成，不會再重送這筆操作。`);
      }
    }
    t.push('初始化', `累計值從 0 開始。我們設定 M1 的前 ${lostAcks} 次 ACK 會弄丟；M2 內容跟 M1 一模一樣，但掛了不同的 ID，應該當成另一筆獨立操作來執行。`);
    for (let attempt = 1; attempt <= lostAcks + 1; attempt++) deliver('M1', attempt, attempt <= lostAcks);
    deliver('M2', 1, false);
    t.push('停止', `M1 和 M2 都收到 ACK 了。總共投遞了 ${s.deliveries} 次，實際提交業務效果 ${s.commits.length} 次，累計值 ${s.balance}。${dedupe ? '因為去重紀錄跟業務更新綁在同一個原子交易裡，重送並沒有造成重複計算。' : `原本兩筆操作加起來只要增加 ${amount * 2}；但遺失 ACK 引發的重試多算了好幾次。`}`, true, {balance: s.balance, commits: s.commits.length, deliveries: s.deliveries, expected: amount * 2});
    return t.frames;
  }

  function replication(input) {
    const writes = numbers(input.writes, '依序寫入的值', -99, 999, 1, 4);
    const lag = integer(input.lag, '複寫延遲（拍）', 0, 3);
    const mode = choice(input.readMode, '讀取策略', ['replica', 'leader', 'session']);
    const s = {clock: 0, lag, mode, primary: {value: 0, version: 0}, replica: {value: 0, version: 0}, token: 0, log: [], pending: [], reads: []};
    const t = trace('replication', s, () => ({
      lanes: [lane('主節點', [cell(versionText(s.primary), 'active')]), lane('副本', [cell(versionText(s.replica), s.replica.version < s.primary.version ? 'warning' : 'active')]), lane('待套用的日誌', s.pending.map(entry => cell(`v${entry.version}=${entry.value} · t${entry.due} 到達`))), lane('讀取回覆', s.reads.map(r => cell(`R${r.id}: ${r.value} · v${r.version} / ${r.source}${r.stale ? '（落後）' : ''}`, r.stale ? 'warning' : '')))],
      vars: {'邏輯時間': s.clock, '主節點 / 副本版本': `${s.primary.version} / ${s.replica.version}`, '工作階段 token': s.token, '待套用筆數': s.pending.length},
      checks: [check('副本只套用主節點日誌的連續前綴', s.replica.version <= s.primary.version && (s.replica.version === 0 ? s.replica.value === 0 : s.replica.value === s.log[s.replica.version - 1].value)), check('尚未套用的版本連續且沒有遺失', s.pending.length === s.primary.version - s.replica.version && s.pending.every((e, i) => e.version === s.replica.version + i + 1)), check(mode === 'session' ? '帶 token 的讀取至少看見自己已確認的寫入' : mode === 'leader' ? '主節點讀取看見本模型當時最新版本' : '副本回覆來自已套用的版本，允許落後', s.reads.every(r => mode === 'session' ? r.version >= r.token : mode === 'leader' ? r.version === r.primaryVersion : r.version <= r.primaryVersion))]
    }));
    function deliverDue() {
      while (s.pending.length && s.pending[0].due <= s.clock) {
        const entry = s.pending.shift(); s.replica = {value: entry.value, version: entry.version};
        t.push('套用複寫日誌', `副本依序套用 v${entry.version}，值更新成 ${entry.value}。複寫日誌必須嚴格按順序套用，不能跳過前面的版本。`);
      }
    }
    function read() {
      s.clock++; deliverDue();
      t.push('送出讀取', `t=${s.clock}，讀取請求帶著用戶端最後確認過的 token=${s.token}。${mode === 'replica' ? '這次策略直接讀副本，完全不比對 token。' : mode === 'leader' ? '這次策略一律回頭讀主節點。' : '這次會先檢查副本的進度有沒有追上 token。'}`);
      let source = '副本';
      if (mode === 'leader' || mode === 'session' && s.replica.version < s.token) source = '主節點';
      if (mode === 'session' && source === '主節點') t.push('改讀主節點', `副本目前只追到 v${s.replica.version}，還落後於 token ${s.token}。這個模型選擇改讀主節點；換成其他系統，也可能會選擇等副本追上，或直接回報暫時無法滿足。`);
      const value = source === '主節點' ? s.primary : s.replica;
      s.reads.push({id: s.reads.length + 1, source, ...value, token: s.token, primaryVersion: s.primary.version, stale: value.version < s.primary.version});
      t.push('回覆讀取', `${source} 回覆 ${versionText(value)}。${value.version < s.token ? `這比自己剛剛才確認寫入的 v${s.token} 還要舊，沒有滿足 read-your-writes。` : '這筆讀取有看見自己剛確認的寫入。'}`);
    }
    t.push('初始化', '一開始主節點和副本都是 0（v0）。只有單一寫入者依序提交，每筆日誌都會在指定的邏輯拍數後送達副本。');
    writes.forEach(value => {
      s.clock++; deliverDue();
      const version = s.primary.version + 1;
      s.primary = {value, version}; s.log.push({value, version}); s.pending.push({value, version, due: s.clock + lag});
      t.push('主節點提交', `t=${s.clock}，主節點先提交 ${value}（v${version}），這筆日誌預計在 t=${s.clock + lag} 送到副本。寫入本身不等副本確認就先回傳。`);
      s.token = version;
      t.push('確認寫入', `用戶端拿到 v${version} 的成功回覆，順手記下 token=${version}。請注意，這張 ACK 只保證主節點已經寫入，副本還沒跟上。`);
      deliverDue(); read();
    });
    while (s.pending.length) {
      s.clock = Math.max(s.clock, s.pending[0].due);
      t.push('等待複寫', `沒有新的寫入進來，時間直接推進到 t=${s.clock}，等下一筆日誌送達。這裡的延遲是這組實驗參數固定的假設。`);
      deliverDue();
    }
    read();
    t.push('停止', `全部 ${writes.length} 筆日誌都套用完了，現在主節點與副本都來到 v${s.primary.version}，最後一次讀取也已回覆。不過前面不小心讀到的舊版本，依然會留在歷史紀錄裡。`, true, {reads: s.reads, version: s.primary.version, stale: s.reads.filter(r => r.stale).length});
    return t.frames;
  }

  function tokenBucket(input) {
    const capacity = integer(input.capacity, '桶容量', 1, 8);
    const rate = integer(input.rate, '每拍補充量', 0, 4);
    const cost = integer(input.cost, '每次請求成本', 1, 8);
    const arrivals = numbers(input.arrivals, '每拍請求數', 0, 6, 1, 8);
    const s = {tick: 0, capacity, rate, cost, tokens: capacity, added: 0, spilled: 0, consumed: 0, offered: 0, granted: [], rejected: [], current: null};
    const t = trace('token-bucket', s, () => ({
      lanes: [lane(`權杖桶 ${s.tokens} / ${capacity}`, Array.from({length: capacity}, (_, i) => cell(i < s.tokens ? '●' : '空', i < s.tokens ? 'active' : 'empty'))), lane('本次請求', s.current ? [cell(`${s.current} · 成本 ${cost}`)] : []), lane('已放行', s.granted.map(id => cell(id))), lane('已拒絕（429）', s.rejected.map(id => cell(id, 'warning')))],
      vars: {'邏輯拍 t': s.tick, '剩餘 token': s.tokens, '有效補入 / 滿桶丟棄': `${s.added} / ${s.spilled}`, '放行 / 拒絕': `${s.granted.length} / ${s.rejected.length}`, '已消耗權杖': s.consumed},
      checks: [check(`權杖數介於 0 與 ${capacity}`, s.tokens >= 0 && s.tokens <= capacity), check('剩餘 = 初始容量 + 有效補入 − 已消耗', s.tokens === capacity + s.added - s.consumed), check('消耗權杖不超過初始容量 + 已發生的補充', s.consumed <= capacity + s.tick * rate), check('每次請求都恰好放行或拒絕一次', s.granted.length + s.rejected.length === s.offered)]
    }));
    t.push('初始化', `t=0 一開始桶子裡裝滿 ${capacity} 個權杖。每次請求會扣 ${cost} 個，之後每拍開頭會補進 ${rate} 個；超過桶子容量的部分就直接溢出丟棄。`);
    arrivals.forEach((count, tick) => {
      s.tick = tick; s.current = null;
      if (tick > 0) {
        t.push('推進一拍', `時間走到 t=${tick}。先補進這一拍的權杖，再依序檢查這 ${count} 次請求能不能通過。`);
        const added = Math.min(rate, capacity - s.tokens), spilled = rate - added;
        s.tokens += added; s.added += added; s.spilled += spilled;
        t.push('補充權杖', `這拍實際補進了 ${added} 個權杖，有 ${spilled} 個因為桶子滿了而溢出丟棄。現在桶裡有 ${s.tokens} / ${capacity} 個。`);
      } else t.push('第一批請求', `t=0 一開始已經是滿桶狀態，不會再額外補充；直接處理這 ${count} 次請求。`);
      if (!count) t.push('沒有新請求', '這一拍沒有新請求，剩餘的權杖就先留在桶裡。不過桶子就算閒置也最多只能存到容量上限，沒辦法無限累積。');
      for (let i = 0; i < count; i++) {
        const id = 'R' + (s.offered + 1); s.current = id; s.offered++;
        if (s.tokens >= cost) {
          s.tokens -= cost; s.consumed += cost; s.granted.push(id);
          t.push('放行', `${id} 需要 ${cost} 個權杖，餘額夠用，一次扣掉後還剩 ${s.tokens} 個，請求直接放行。`);
        } else {
          s.rejected.push(id);
          t.push('拒絕', `${id} 需要 ${cost} 個權杖，但桶裡只剩 ${s.tokens} 個。系統直接回傳 429 拒絕，既不會扣成負數，也不會幫它排進等待佇列。`);
        }
      }
    });
    s.current = null;
    t.push('停止', `${arrivals.length} 拍裡的 ${s.offered} 次請求都判斷完了：共放行 ${s.granted.length} 次、拒絕 ${s.rejected.length} 次。${cost > capacity ? '單次請求的成本就比整個桶子還大，就算等再久也永遠不可能通過。' : `桶裡還剩 ${s.tokens} 個權杖可以給後面用，不過這次觀測就到這裡為止。`}`, true, {granted: s.granted.length, rejected: s.rejected.length, tokens: s.tokens, consumed: s.consumed});
    return t.frames;
  }

  function owner(nodes, key) {return (nodes.find(node => node.position >= key) || nodes[0]).id;}
  function hashing(input) {
    const positions = numbers(input.nodes, '既有節點位置', 0, 99, 2, 5).sort((a, b) => a - b);
    if (new Set(positions).size !== positions.length) throw new Error('既有節點位置不能重複。');
    const added = integer(input.added, '新增節點 N 的位置', 0, 99);
    if (positions.includes(added)) throw new Error('新節點 N 不能與既有節點放在同一個位置。');
    const keys = numbers(input.keys, 'key 的雜湊位置', 0, 99, 1, 10).map((position, i) => ({id: 'K' + (i + 1), position}));
    const oldNodes = positions.map((position, i) => ({id: String.fromCharCode(65 + i), position}));
    const newNodes = [...oldNodes, {id: 'N', position: added}].sort((a, b) => a.position - b.position);
    const predecessor = newNodes[(newNodes.findIndex(node => node.id === 'N') - 1 + newNodes.length) % newNodes.length];
    const s = {oldNodes, newNodes, nodes: clone(oldNodes), keys, before: {}, after: {}, moved: [], current: null, added: false};
    const t = trace('hashing', s, () => ({
      ring: {nodes: s.nodes, current: s.current, predecessor, added},
      lanes: [lane('順時針節點順序', s.nodes.map(node => cell(`${node.id} @ ${node.position}`, node.id === 'N' ? 'active' : ''))), lane('各 key 的路由', keys.map(key => cell(`${key.id} @ ${key.position}: ${s.before[key.id] || '待查'} → ${s.after[key.id] || '待查'}`, s.moved.includes(key.id) ? 'warning' : s.current && s.current.id === key.id ? 'active' : '')))],
      vars: {'原有 / 目前節點數': `${oldNodes.length} / ${s.nodes.length}`, '已重算 key': Object.keys(s.after).length, '路由改變': `${s.moved.length} / ${keys.length}`, '新增節點接手區間': `(${predecessor.position}, ${added}]${predecessor.position > added ? '（跨越 99 → 0）' : ''}`},
      checks: [check('原路由使用順時針第一個節點（含相等位置）', keys.every(key => !s.before[key.id] || s.before[key.id] === owner(oldNodes, key.position))), check('新路由使用加入 N 後的相同規則', keys.every(key => !s.after[key.id] || s.after[key.id] === owner(newNodes, key.position))), check('加入一個節點後，改變的 key 只會移向 N', keys.every(key => !s.after[key.id] || s.after[key.id] === s.before[key.id] || s.after[key.id] === 'N'))]
    }));
    t.push('初始化', '我們用 0 到 99 的環來示範，99 的下一格就是 0。每個 key 會歸給順時針方向第一個位置大於或等於它的節點；如果一路到 99 都找不到，就繞回起點找第一個節點。');
    keys.forEach(key => {
      s.current = key;
      t.push('查詢原路由', `${key.id} 的雜湊位置落在 ${key.position}，從這裡順時針往下找第一個既有節點。`);
      s.before[key.id] = owner(oldNodes, key.position);
      const node = oldNodes.find(node => node.id === s.before[key.id]);
      t.push('記錄原路由', `${key.id} → ${node.id} @ ${node.position}。${node.position < key.position ? '因為後半段沒有節點，這次跨過 99 → 0 繞回環的前半段。' : node.position === key.position ? 'key 剛好壓在節點位置上，直接歸給這個節點。' : '遇到這個節點就停下來，完成查詢。'}`);
    });
    s.current = null; s.nodes = clone(newNodes); s.added = true;
    t.push('加入新節點', `在位置 ${added} 塞進新節點 N。它會從前一個節點 ${predecessor.id} @ ${predecessor.position} 手上，接管到 ${added}（含）為止的這一段區間。畫面先算出新的路由表，實際的資料搬移還沒開始。`);
    keys.forEach(key => {
      s.current = key; s.after[key.id] = owner(newNodes, key.position);
      const moved = s.after[key.id] !== s.before[key.id]; if (moved) s.moved.push(key.id);
      t.push(moved ? '路由需要改變' : '路由維持原樣', `${key.id} @ ${key.position}：${s.before[key.id]} → ${s.after[key.id]}。${moved ? '它正好落在 N 接手的區間裡，之後得另外安排把資料搬過去。' : '不在新節點接手的區間內，原本由誰負責就繼續由誰負責。'}`);
    });
    s.current = null;
    t.push('停止', `${keys.length} 個 key 的新路由都算完了，只有 ${s.moved.length} 個改指到 N。不過這只是這組位置下的結果；如果節點間距太不平均，或 key 本身分布偏斜，搬移比例未必會剛好接近 1 / 節點數。`, true, {before: s.before, after: s.after, moved: s.moved});
    return t.frames;
  }

  const algorithms = {cache, queue, retry, replication, 'token-bucket': tokenBucket, hashing};

  function ringHTML(ring) {
    const point = (position, radius) => {const angle = position / 100 * Math.PI * 2 - Math.PI / 2; return [160 + Math.cos(angle) * radius, 148 + Math.sin(angle) * radius];};
    let result = '<div class="sd-lab-ring"><svg viewBox="0 0 320 300" role="img" aria-label="0 到 99 的順時針雜湊環；節點位置與各 key 路由也列於下方"><circle class="sd-lab-ring-track" cx="160" cy="148" r="100"/><text class="sd-lab-ring-caption" x="160" y="140" text-anchor="middle">0 → 99</text><text class="sd-lab-ring-caption" x="160" y="161" text-anchor="middle">順時針，含相等位置</text>';
    for (const node of ring.nodes) {
      const [x, y] = point(node.position, 100);
      result += `<g class="sd-lab-ring-node${node.id === 'N' ? ' sd-lab-ring-new' : ''}"><circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="18"/><text x="${x.toFixed(2)}" y="${(y + 4).toFixed(2)}" text-anchor="middle">${node.id}</text></g>`;
    }
    if (ring.current) {
      const [x, y] = point(ring.current.position, 75);
      result += `<circle class="sd-lab-ring-key" cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="7"/><text class="sd-lab-ring-key-label" x="160" y="283" text-anchor="middle">目前 ${ring.current.id} @ ${ring.current.position}</text>`;
    }
    return result + '</svg></div>';
  }
  function visualHTML(frame) {
    return (frame.ring ? ringHTML(frame.ring) : '') + '<div class="sd-lab-lanes">' + frame.lanes.map(row => `<div class="sd-lab-lane"><strong>${escape(row.label)}</strong><div class="sd-lab-cells">${row.cells.map(item => `<span class="sd-lab-cell${item.status ? ' sd-lab-cell-' + escape(item.status) : ''}">${escape(item.label)}</span>`).join('')}</div></div>`).join('') + '</div>';
  }
  function render(container, frame, index, total) {
    container.querySelector('.sd-lab-visual').innerHTML = visualHTML(frame);
    container.querySelector('.sd-lab-vars').innerHTML = Object.entries(frame.vars).map(([key, value]) => `<div><dt>${escape(key)}</dt><dd>${escape(value)}</dd></div>`).join('');
    container.querySelector('.sd-lab-checks').innerHTML = frame.checks.map(item => `<li><span aria-hidden="true">✓</span> ${escape(item.label)}</li>`).join('');
    container.querySelector('.sd-lab-explanation').textContent = frame.explanation;
    container.querySelector('.sd-lab-phase').textContent = frame.phase;
    container.querySelector('.sd-lab-step').textContent = `步驟 ${index + 1} / ${total}${frame.done ? ' · 已停止' : ''}`;
    container.querySelector('[data-sd-action="prev"]').disabled = index === 0;
    container.querySelector('[data-sd-action="next"]').disabled = index === total - 1;
    container.querySelector('[data-sd-action="last"]').disabled = index === total - 1;
    container.dataset.step = String(index); container.dataset.done = String(!!frame.done);
  }
  const mounted = new WeakMap();
  function mount(container) {
    if (mounted.has(container)) return mounted.get(container);
    const key = container.dataset.sdLab;
    if (!Object.prototype.hasOwnProperty.call(algorithms, key)) throw new Error('未知的系統設計實驗。');
    let frames = [], position = 0;
    const form = container.querySelector('form');
    const error = container.querySelector('.sd-lab-error');
    const fields = () => Array.from(form.querySelectorAll('input, select'));
    function apply() {
      const input = Object.fromEntries(fields().map(field => [field.name, field.value]));
      try {
        const candidate = algorithms[key](input);
        frames = candidate; position = 0;
        error.hidden = true; error.textContent = '';
        fields().forEach(field => field.removeAttribute('aria-invalid'));
        render(container, frames[0], 0, frames.length);
        return true;
      } catch (reason) {
        error.textContent = reason.message + ' 畫面先保留上一組有效的輸入。'; error.hidden = false;
        fields().forEach(field => field.setAttribute('aria-invalid', 'true'));
        return false;
      }
    }
    form.addEventListener('submit', event => {event.preventDefault(); apply();});
    container.querySelectorAll('[data-sd-action]').forEach(button => button.addEventListener('click', () => {
      if (!frames.length) return;
      const action = button.dataset.sdAction;
      if (action === 'prev') position = Math.max(0, position - 1);
      if (action === 'next') position = Math.min(frames.length - 1, position + 1);
      if (action === 'reset') position = 0;
      if (action === 'last') position = frames.length - 1;
      render(container, frames[position], position, frames.length);
    }));
    const controller = {get frames() {return clone(frames);}, get position() {return position;}, apply};
    mounted.set(container, controller); apply();
    return controller;
  }
  function init(document) {return Array.from(document.querySelectorAll('[data-sd-lab]')).map(mount);}
  return {algorithms, integer, numbers, owner, escape, visualHTML, init, mount, render};
});

/* Interactive system-design scenarios: all numbers are deterministic teaching inputs. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else {
    root.SystemDesignScenes = api;
    if (typeof document !== 'undefined') {
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => api.init(document), {once: true});
      else api.init(document);
    }
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const copy = value => JSON.parse(JSON.stringify(value));
  const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const round = (x, digits = 2) => Number(x.toFixed(digits));
  const node = (name, value, kind = '') => ({name, value: String(value), kind});
  const frame = (title, why, nodes, metrics, focus = 0) => ({title, why, nodes, metrics, focus});
  const definitions = {
    capacity: {title:'每天一百萬份文件，需要多少核心？', label:'每日文件（百萬份）', min:1,max:5,value:1,unit:'百萬份',options:['每份 2 CPU-seconds','最佳化為 1 CPU-second']},
    slo: {title:'讓每一份到期工作進入分母',label:'五分鐘內失敗或逾時',min:0,max:30,value:10,unit:'份／1000份',options:['99% 目標','99.9% 目標']},
    zones: {title:'拿掉一個 AZ，流量會去哪裡？',label:'每區平時使用率',min:20,max:90,value:60,unit:'%',options:['三個副本分在三區','兩個副本放同一區']},
    ack: {title:'從接受任務走到可取用的結果',label:'OCR 處理時間',min:1,max:60,value:30,unit:'秒',options:['先保存任務再接受','提交後回覆遺失']},
    cache: {title:'讀到 v1 的請求，比 v2 晚回來',label:'舊讀取延遲',min:1,max:5,value:3,unit:'拍',options:['舊值直接回填','回填前檢查版本']},
    queue: {title:'流量相同，完成量改一點會怎樣？',label:'每秒到達工作',min:20,max:100,value:70,unit:'份',options:['每秒完成 40 份','每秒完成 80 份']},
    storage: {title:'在三個時間點切斷電源',label:'崩潰時間點',min:1,max:3,value:2,unit:'階段',options:['WAL 同步後才回 ACK','進記憶體就先回 ACK']},
    delivery: {title:'從事件 41 斷線，接著補哪幾筆？',label:'離線期間新增事件',min:1,max:6,value:3,unit:'筆',options:['保留事件可補播','舊游標超出保留範圍']},
    retries: {title:'三層都重試，底層收到幾次？',label:'每層總嘗試次數',min:1,max:4,value:3,unit:'次',options:['每層各自重試','只在最外層重試']},
    batching: {title:'湊一批，第一筆等多久？',label:'每批最多筆數',min:1,max:6,value:4,unit:'筆',options:['等待上限 25ms','等待上限 5ms']},
    sharding: {title:'熱租戶占住一個分區',label:'熱租戶每秒工作',min:0,max:300,value:180,unit:'份',options:['同租戶集中一區','按文件拆熱租戶']},
    autoscale: {title:'新 worker 還沒就緒，積壓繼續增加',label:'新容量啟動延遲',min:0,max:180,value:120,unit:'秒',options:['新容量 120 份／秒','新容量 160 份／秒']},
    breaker: {title:'故障、斷路、試探、恢復',label:'連續失敗門檻',min:2,max:5,value:3,unit:'次',options:['探測成功','探測再失敗']},
    fanout: {title:'一個慢請求拖住全部扇出',label:'同時等待的下游數',min:1,max:100,value:20,unit:'個',options:['每個 1% 機率逾時','每個 0.1% 機率逾時']},
    shortener: {title:'短網址停用了，舊回填還能導向嗎？',label:'快取 TTL',min:5,max:60,value:30,unit:'秒',options:['只靠 TTL','撤銷版本擋舊回填']},
    auth: {title:'知道文件 ID 的人，能讀取它嗎？',label:'權杖剩餘有效期',min:0,max:60,value:30,unit:'分鐘',options:['讀自己的文件','換成另一租戶的文件']}
  };
  const models = {
    capacity(n, mode) {
      const day=n*1e6, avg=day/86400, peak=avg*10, cost=mode?1:2, demand=peak*cost, cores=Math.ceil(demand/.7);
      return [
        frame('先看輸入','每天的文件數決定平均負載；檔案大小與每份的處理成本另外帶入計算。',[node('客戶',day.toLocaleString()+'份／日'),node('API','接受任務'),node('worker','尚未估算'),node('儲存',n*5+' TB／日')],{'每日文件':day,'每份原件':'5 MB'},0),
        frame('換成每秒','一天有 86,400 秒。把每日總量除以秒數，就能換算出平均到達率。',[node('客戶',round(avg)+'份／秒'),node('API','日均流量'),node('worker','等待容量估算'),node('儲存',n*5+' TB／日')],{'日均到達率':round(avg)+'／秒','尖峰倍率':'10倍'},1),
        frame('把尖峰帶進來','短時間的尖峰通常會衝到日均十倍；接收、網路頻寬和運算資源都要按這個尖峰負載檢查。',[node('客戶',round(peak)+'份／秒','warning'),node('API','尖峰輸入'),node('worker',cost+' CPU-s／份'),node('儲存',round(peak*5)+' MB／秒')],{'尖峰到達率':round(peak)+'／秒','原件流入':round(peak*5)+' MB／秒'},1),
        frame('用工作成本換容量','尖峰速率乘上每份所需的 CPU-seconds，就知道每秒總共需要多少運算量。',[node('客戶',round(peak)+'份／秒'),node('API','已排程'),node('worker',round(demand)+' CPU-s／秒','active'),node('儲存','保存產物')],{'等效滿載核心':round(demand),'每份計算成本':cost+' CPU-s'},2),
        frame('留出 70% 使用率的空間','把計算需求除以 0.7 的目標使用率再向上取整，留出緩衝餘裕。試著調動每日量或每份成本，重新走一次推導。',[node('客戶',round(peak)+'份／秒'),node('API','依需求接收'),node('worker',cores+'等效核心','active'),node('儲存',n*150+' TB／30日')],{'規劃核心':cores,'目標使用率':'70%','30日原件':n*150+' TB'},2)
      ];
    },
    slo(n,mode) {
      const target=mode?.999:.99, allowed=1000*(1-target), good=1000-n;
      return [
        frame('固定分母','這個視窗裡一共有 1,000 份工作到達各自的五分鐘截止時間。',[node('已接受','1000份'),node('截止時間','已全部到期'),node('成功完成','準備計算'),node('SLO',target*100+'%')],{'到期工作':1000,'目標':target*100+'%'},1),
        frame('把未達標工作算進來','不管是失敗、還在排隊，還是逾時才完成，只要五分鐘內沒成功，全部都算未達標。',[node('已接受','1000份'),node('到期未成功',n+'份',n?'warning':''),node('準時成功',good+'份','active'),node('SLO',target*100+'%')],{'成功分子':good,'完整分母':1000},2),
        frame('算成功比例','用準時成功的分子除以完整分母，算出這個視窗實際的服務結果。',[node('準時成功',good+'份'),node('全部到期','1000份'),node('本次結果',round(good/10)+'%',good/1000>=target?'active':'warning'),node('SLO',target*100+'%')],{'本次成功率':round(good/10)+'%','未達標預算':round(allowed)+'份'},2),
        frame('看還剩多少預算',n<=allowed?'這個視窗還在目標內；剩下的錯誤預算，就是允許上限減掉已經發生的未達標量。':'未達標數量已經超過這個視窗的預算了，回頭檢查排隊、失敗和逾時來源，找出最值得先壓低的項目。',[node('準時成功',good+'份'),node('未達標',n+'份'),node('預算差額',round(allowed-n)+'份',n<=allowed?'active':'warning'),node('下一步','定位等待與失敗')],{'預算差額':round(allowed-n),'是否達標':n<=allowed?'是':'否'},2)
      ];
    },
    zones(n,mode) {
      const share=n*1.5, votes=mode?1:2;
      return [
        frame('正常分配','三個 AZ 平均分擔同一批流量，每區平時的使用率都相同。',[node('流量','分成三份'),node('AZ A',n+'% / '+(mode?'2副本':'1副本')),node('AZ B',n+'% / 1副本'),node('AZ C',n+'% / '+(mode?'0副本':'1副本'))],{'每區使用率':n+'%','多數門檻':'2／3'},0),
        frame('AZ A 失效','拿掉 AZ A 的容量與它上面的副本，觀察場上還剩幾票能參與表決。',[node('流量','全部轉到B、C'),node('AZ A','離線','warning'),node('AZ B','存活'),node('AZ C','存活')],{'存活副本':votes,'所需票數':2},1),
        frame('剩下兩區接流量','原本三分之一的流量全擠進剩下兩區，每區立刻變成 1.5 倍負載；平時跑得越滿，故障後越容易超出容量。',[node('流量','總量不變'),node('AZ A','離線','warning'),node('AZ B',share+'%',share>100?'warning':'active'),node('AZ C',share+'%',share>100?'warning':'active')],{'故障後每區使用率':share+'%','額外負載':'50%'},2),
        frame('一起看票數和容量',votes>=2?'存活副本還湊得出多數票；至於吞吐量撐不撐得住，就看剩下兩區的容量夠不夠。':'AZ A 一次帶走兩個副本，場上只剩一票，需要多數確認的寫入必須立刻停下來。',[node('副本確認',votes+'/3票',votes>=2?'active':'warning'),node('AZ A','離線','warning'),node('AZ B',share+'%',share>100?'warning':'active'),node('AZ C',share+'%',share>100?'warning':'active')],{'可形成多數':votes>=2?'是':'否','容量足夠':share<=100?'是':'否'},0)
      ];
    },
    ack(n,mode) {
      return [
        frame('提交','客戶端帶上穩定的操作 ID J1 送出請求。',[node('客戶','J1等待'),node('API','接收'),node('任務庫','無J1'),node('worker','尚未開始')],{'經過時間':'0秒','狀態':'尚未接受'},1),
        frame('保存任務','把任務本體和 outbox 發送意圖在同一個交易裡提交。從這一刻起，就算前面斷線，服務也能接手恢復處理。',[node('客戶','J1等待'),node('API','交易已提交'),node('任務庫','J1 queued','active'),node('worker','待領取')],{'已保存任務':1,'已完成':0},2),
        frame(mode?'回覆在路上遺失':'回傳 202',mode?'客戶端沒收到任務 ID 就斷線了，不過拿著同一個操作 ID 重試，API 就能找回原本那筆任務。':'客戶端拿到 job_id 了；畫面上可以先顯示「已提交」，接著用這個 ID 輪詢進度。',[node('客戶',mode?'逾時，重試J1':'已提交',mode?'warning':'active'),node('API',mode?'找回既有J1':'202 + J1'),node('任務庫','J1 queued'),node('worker','開始領取')],{'任務總數':1,'已完成':0},0),
        frame('背景執行','OCR 在背景慢慢消耗自己的處理時間，同時狀態查詢依然能隨時回應目前進度。',[node('客戶','查J1進度'),node('API','GET狀態'),node('任務庫','J1 running'),node('worker','OCR '+n+'秒','active')],{'處理時間':n+'秒','狀態':'running'},3),
        frame('結果可取用','處理結果已經寫好並提交成 succeeded，現在查詢狀態會直接回傳結果位置與版本。',[node('客戶','取得結果','active'),node('API','200 succeeded'),node('任務庫','J1 succeeded'),node('worker','結果v1已保存')],{'任務總數':1,'已完成':1,'狀態':'succeeded'},0)
      ];
    },
    cache(n,mode) {
      return [
        frame('舊讀取先開始','讀者 A 在 t=0 從資料庫讀到 v1，但在寫回快取前被延遲卡住了。',[node('讀者A','持有v1'),node('資料庫','v1'),node('快取','空'),node('寫者B','等待更新')],{'A回填時間':'t='+n,'已知版本':1},0),
        frame('B 提交 v2','寫者 B 先把資料庫提交成 v2，再刪掉舊快取；如果開啟版本檢查，快取路徑還會記下「最低可接受版本為 2」。',[node('讀者A','v1在途'),node('資料庫','v2','active'),node('快取',mode?'空，最低v2':'空'),node('寫者B','提交完成')],{'資料庫版本':2,'快取版本':'空'},1),
        frame('A 終於回填',mode?'讀者 A 遲遲趕到，想把 v1 寫回快取，但因為低於最低版本 2，原子版本比較直接擋掉了這次舊回填。':'讀者 A 把早先讀到的 v1 寫進快取，結果下一位讀者就會讀到舊值。',[node('讀者A','t='+n+'回填v1'),node('資料庫','v2'),node('快取',mode?'拒絕v1':'v1',mode?'active':'warning'),node('寫者B','已完成')],{'資料庫版本':2,'快取版本':mode?'空':1},2),
        frame('下一次讀取',mode?'新讀者查快取 miss 後回資料庫讀出 v2 並正確回填，拿到最新資料。':'新讀者直接命中被塞進去的 v1；明明剛剛做過快取失效，遲來的舊回填還是汙染了後續讀取。',[node('新讀者',mode?'取得v2':'取得v1',mode?'active':'warning'),node('資料庫','v2'),node('快取',mode?'v2':'v1'),node('版本政策',mode?'只向前':'直接覆寫')],{'讀者版本':mode?2:1,'資料庫版本':2,'是否落後':mode?'否':'是'},0)
      ];
    },
    queue(n,mode) {
      const service=mode?80:40,frames=[];let backlog=0,done=0,offered=0;
      frames.push(frame('空佇列開始','每一拍代表一秒。前三拍先灌入你設定的尖峰流量，後三拍降回每秒 30 份。',[node('來源',n+'份／秒'),node('佇列','0份'),node('worker',service+'份／秒'),node('已完成','0份')],{'時間':'0秒','積壓':0,'完成':0},0));
      for(let t=1;t<=6;t++){
        const arrival=t<=3?n:30;offered+=arrival;const completed=Math.min(backlog+arrival,service);backlog+=arrival-completed;done+=completed;
        frames.push(frame('第'+t+'秒',arrival>service?'新進來的工作比處理完的還多，多出來的差額就開始堆在佇列裡。':backlog?'這拍進來的比較少，多出來的處理能力正好拿去清前面的積壓。':'把這一拍進來的工作都做完後，多出來的處理容量就閒置下來。',
        [node('來源',arrival+'份'),node('佇列',backlog+'份',backlog?'warning':''),node('worker','本拍完成'+completed),node('已完成',done+'份','active')],{'時間':t+'秒','總到達':offered,'積壓':backlog,'總完成':done},1));
      }return frames;
    },
    storage(n,mode) {
      const frames=[frame('原本保存 v1','客戶端準備把 D 從 v1 更新成 v2，目前安全落在磁碟上的狀態還是 v1。',[node('客戶','準備更新'),node('記憶體','尚無v2'),node('WAL','尚無v2'),node('資料頁','D=v1')],{'階段':0,'已確認':'否','可重播v2':'否'},0)];
      frames.push(frame('進入程序記憶體',mode?'變更剛寫進程序記憶體就先回 ACK 了；如果現在立刻斷電，這筆已經確認的更新就會憑空消失。':'變更先寫進記憶體，但服務先忍住不回 ACK，等寫入日誌再說。',[node('客戶',mode?'已收到ACK':'等待'),node('記憶體','D=v2'),node('WAL','尚未同步'),node('資料頁','D=v1')],{'階段':1,'已確認':mode?'是':'否','可重播v2':'否'},1));
      if(n>=2)frames.push(frame('WAL 同步完成','復原需要的紀錄已經安全寫進 WAL 並同步到穩定儲存；等 WAL 才回 ACK 的模式，現在才回覆成功。',[node('客戶','已收到ACK'),node('記憶體','D=v2'),node('WAL','v2已同步','active'),node('資料頁','D=v1')],{'階段':2,'已確認':'是','可重播v2':'是'},2));
      if(n>=3)frames.push(frame('更新資料頁','資料頁本身也追上 v2 了；此時 WAL 和資料頁一起完整描述了可恢復的狀態。',[node('客戶','已收到ACK'),node('記憶體','D=v2'),node('WAL','v2已同步'),node('資料頁','D=v2','active')],{'階段':3,'已確認':'是','可重播v2':'是'},3));
      const recovered=n>=2;
      frames.push(frame('斷電重啟',recovered?'斷電重啟後，WAL 裡有紀錄 v2，就算資料頁落後也能重播補齊，讀出來的就是 v2。':mode?'斷電後記憶體資料全沒了，WAL 也還沒同步，重啟只能讀回 v1——偏偏客戶端早就以為寫入成功拿過 ACK 了。':'斷電後記憶體資料全沒了，重啟讀回 v1；不過因為客戶端還沒收到成功回覆，可以用原本的操作 ID 安全重試。',[node('客戶',mode||recovered?'先前有ACK':'先前未ACK'),node('記憶體','重新建立'),node('WAL',recovered?'可重播v2':'沒有v2'),node('恢復結果',recovered?'D=v2':'D=v1',recovered?'active':'warning')],{'恢復版本':recovered?2:1,'已確認更新遺失':mode&&!recovered?'是':'否'},3));return frames;
    },
    delivery(n,mode) {
      const newest=41+n;
      return [
        frame('已處理 41','客戶端畫面上顯示著 event 41 的狀態，並把最後處理完的位置記下來。',[node('事件庫','最後41'),node('gateway','連線中'),node('客戶','已處理41'),node('游標','41')],{'客戶游標':41,'伺服器最新':41},2),
        frame('客戶離線','雖然這條連線斷了，服務端還是繼續產生新事件；持久化的事件位置不會因為連線中斷就消失。',[node('事件庫','42到'+newest),node('gateway','斷線','warning'),node('客戶','離線'),node('游標','41')],{'客戶游標':41,'伺服器最新':newest,'待補':n},1),
        frame('帶游標重連',mode?'游標 41 已經超出保留範圍被清掉了，只好先拉一份最新快照蓋過去，再從後面接著收新事件。':'伺服器從 42 開始把漏掉的事件補送回來；就算 41 不小心又送了一次，客戶端也能認出自己已經處理過。',[node('事件庫',mode?'快照v'+newest:'補送42到'+newest),node('gateway','重新路由'),node('客戶','恢復狀態','active'),node('游標','41')],{'恢復方式':mode?'快照':'重播','目標版本':newest},2),
        frame('接上最新進度','客戶端一定要等自己真正套用完事件，才把游標往前推。下次萬一又斷線，就從這個新位置接續。',[node('事件庫','最新'+newest),node('gateway','持續送新事件'),node('客戶','已處理'+newest,'active'),node('游標',newest)],{'客戶游標':newest,'伺服器最新':newest,'待補':0},3)
      ];
    },
    retries(n,mode) {
      const calls=mode?[1,n,n,n]:[1,n,n*n,n*n*n];
      return [
        frame('一次使用者操作','服務 A、服務 B 跟資料庫驅動各有一層自己的重試設定，整個過程沿用同一個原始操作 ID。',[node('使用者','1次操作'),node('服務A','外層重試'),node('服務B','中間重試'),node('資料庫驅動','最內層重試'),node('資料庫','等待查詢')],{'總層數':3,'每層總嘗試':n},0),
        frame('A 向 B 發出嘗試',mode?'由最外層的 A 統一掌握重試預算，底下的 B 跟資料庫驅動每次收到請求都只送一次。':'A 最多會呼叫 B '+n+' 次；而每一次打進 B，B 又會再動用它自己的重試預算。',[node('使用者','1次操作'),node('服務A','送出'+calls[1]+'次','active'),node('服務B','收到'+calls[1]+'次'),node('資料庫驅動','等待'),node('資料庫','等待')],{'A呼叫下游':calls[1]},1),
        frame('B 呼叫資料庫驅動',mode?'B 每次只呼叫驅動一次，所以驅動總共也就只收到 '+n+' 次。':'B 每輪最多又呼叫驅動 '+n+' 次；結果驅動總共收到了 '+n+' × '+n+' = '+calls[2]+' 次請求。',[node('使用者','1次操作'),node('服務A','送出'+calls[1]+'次'),node('服務B','送出'+calls[2]+'次','active'),node('資料庫驅動','收到'+calls[2]+'次'),node('資料庫','等待')],{'B呼叫量':calls[2]},2),
        frame('驅動把查詢送到資料庫',mode?'驅動也只查詢一次，底層資料庫最多承受 '+n+' 次請求；總期限與退避節奏由 A 統一控制。':'驅動收到的每一次呼叫，又最多再打資料庫 '+n+' 次，最後資料庫一共承受了高達 '+calls[3]+' 次的試探流量。',[node('使用者','1次操作'),node('服務A','送出'+calls[1]+'次'),node('服務B','送出'+calls[2]+'次'),node('資料庫驅動','送出'+calls[3]+'次'),node('資料庫',calls[3]+'次查詢',mode?'active':'warning')],{'底層最大呼叫':calls[3],'相對原始流量':calls[3]+'倍'},4)
      ];
    },
    batching(n,mode) {
      const wait=mode?5:25,arrivals=[0,10,20,30,40,50],batches=[],frames=[];let pending=[],start=null;
      function flush(time){if(!pending.length)return;const ids=pending.slice();batches.push({ids,time});pending=[];start=null;frames.push(frame('送出第'+batches.length+'批','只要湊滿筆數或等到時間上限就整批送出，這批一共 '+ids.length+' 筆；每送一批的固定成本設為 2 ms。',[node('來源','6筆，每10ms到一筆'),node('緩衝區','空'),node('本批',ids.join('、'),'active'),node('接收端',batches.length+'次批次')],{'送出時間':time+'ms','本批筆數':ids.length,'本批最久等待':time-arrivals[ids[0]-1]+'ms','累計固定成本':batches.length*2+'ms'},2));}
      frames.push(frame('開始收集','同一個交易流的工作每隔 10 ms 來一筆，只要湊滿數量或等超過上限，任一個條件達成就立刻送出。',[node('來源','6筆'),node('緩衝區','空'),node('門檻',n+'筆／'+wait+'ms'),node('接收端','等待')],{'每批上限':n,'最大等待':wait+'ms'},0));
      arrivals.forEach((time,i)=>{if(start!==null&&start+wait<=time)flush(start+wait);if(start===null)start=time;pending.push(i+1);if(pending.length>=n)flush(time);});if(pending.length)flush(start+wait);
      frames.push(frame('計算攤薄效果','六筆都順利送達了。把批次湊大一點能攤薄固定開銷，但等待上限決定了流量低時第一筆最多要等幾毫秒。',[node('來源','6筆全部送達'),node('緩衝區','空'),node('批次總數',batches.length,'active'),node('固定開銷',batches.length*2+'ms')],{'總筆數':6,'批次數':batches.length,'固定成本／筆':round(batches.length*2/6)+'ms'},3));
      return frames;
    },
    sharding(n,mode) {
      const other=120,loads=Array.from({length:4},(_,i)=>other/4+(mode?n/4:i===0?n:0));
      return [
        frame('普通租戶平均分配','普通租戶加起來每秒 120 份，平均分到四個分區各 30 份；每個分區的上限是每秒 100 份。',[node('普通租戶','120／秒'),node('分區0','30'),node('分區1','30'),node('分區2','30'),node('分區3','30')],{'每區容量':'100／秒','普通流量':'120／秒'},0),
        frame('熱租戶進來',mode?'熱租戶的工作改按文件拆開，分散到四個分區；同一份文件依然會固定落在同一個分區。':'如果直接用租戶當 key，熱租戶的所有流量就會全部擠進分區 0。',[node('熱租戶',n+'／秒'),...loads.map((v,i)=>node('分區'+i,v+'／秒',v>100?'warning':'active'))],{'總流量':n+other,'最熱分區':Math.max(...loads)},0),
        frame('看局部容量','就算其他三個分區還有很多空位，被灌爆的熱區一樣會開始排隊。不過拆細 key 也會改變你能維持單一順序跟做局部聚合的位置。',[node('路由方式',mode?'按文件':'按租戶'),...loads.map((v,i)=>node('分區'+i,v+'／秒',v>100?'warning':'active'))],{'最熱區超量':Math.max(0,Math.max(...loads)-100),'總容量':400,'總流量':n+other},loads.indexOf(Math.max(...loads))+1)
      ];
    },
    autoscale(n,mode) {
      const incoming=100,old=60,newCap=mode?160:120,frames=[];let q=0;
      frames.push(frame('發現過載','目前每秒進來 100 份，舊的處理容量只有每秒 60 份，每秒鐘都會多出 40 份積壓。',[node('來源','100／秒'),node('舊worker','60／秒'),node('新worker','準備啟動'),node('積壓','0份')],{'經過時間':0,'積壓':0},1));
      for(const fraction of [.5,1]) {const time=n*fraction;q=(incoming-old)*time;frames.push(frame(fraction===1?'新容量就緒':'等待啟動','新的 worker 還沒啟動完成前，流量還是得靠舊容量硬撐，這段時間新容量一口也還沒幫上忙。',[node('來源','100／秒'),node('舊worker','60／秒'),node('新worker',fraction===1?'總容量升到'+newCap:'載入中'),node('積壓',q+'份',q?'warning':'')],{'經過時間':time+'秒','積壓':q,'舊容量':old},2));}
      const drain=q/(newCap-incoming);
      frames.push(frame('計算清空時間','等新總容量上線後，扣掉持續進來的新工作，剩下的淨餘裕才拿得出來消化前面累積的積壓。',[node('來源','100／秒'),node('總worker',newCap+'／秒','active'),node('淨消化',newCap-incoming+'／秒'),node('積壓',q+'份')],{'淨消化速度':newCap-incoming,'還要清空':round(drain)+'秒','從開始到清空':round(n+drain)+'秒'},2));
      frames.push(frame('追上進度','積壓全部歸零後，系統就只需要應付持續進來的新流量了。',[node('來源','100／秒'),node('總worker',newCap+'／秒'),node('閒餘容量',newCap-incoming+'／秒'),node('積壓','0份','active')],{'經過時間':round(n+drain)+'秒','積壓':0},3));return frames;
    },
    breaker(n,mode) {
      const frames=[frame('Closed 正常放行','先用「連續失敗次數」示範斷路器狀態切換，這次設定的跳開門檻是 '+n+' 次。',[node('客戶','新請求'),node('斷路器','Closed'),node('下游','正在故障'),node('結果','準備觀察')],{'連續失敗':0,'門檻':n},1)];
      for(let k=1;k<=n;k++)frames.push(frame('第'+k+'次失敗',k===n?'連續失敗次數已經踩到門檻，斷路器直接跳開成 Open。':'呼叫又失敗了，失敗計數繼續往上加。',[node('客戶','收到失敗'),node('斷路器',k===n?'Open':'Closed',k===n?'warning':''),node('下游','失敗'),node('計數',k+'/'+n)],{'連續失敗':k,'狀態':k===n?'Open':'Closed'},1));
      frames.push(frame('Open 直接回覆','在冷卻期間根本不會去打下游，客戶端會立刻收到「依賴暫時不可用」的失敗回應。',[node('客戶','立即取得失敗'),node('斷路器','Open','warning'),node('下游','冷卻中'),node('下游新增呼叫','0')],{'狀態':'Open','本次下游呼叫':0},1));
      frames.push(frame('Half-open 少量探測','冷卻時間一到，斷路器先放行一個探測請求過去試試水溫。',[node('客戶','一個探測'),node('斷路器','Half-open','active'),node('下游','測試中'),node('其他請求','維持拒絕')],{'狀態':'Half-open','探測數':1},2));
      frames.push(frame(mode?'探測失敗，再次冷卻':'探測成功，恢復放行',mode?'探測還是失敗，立刻退回 Open 重新冷卻，避免才剛喘口氣的下游瞬間被大流量壓垮。':'這個教學模型只要一次探測成功就切回 Closed；實務上生產環境通常會要求連續成功更多樣本才放行。',[node('客戶',mode?'暫時失敗':'重新放行'),node('斷路器',mode?'Open':'Closed',mode?'warning':'active'),node('下游',mode?'仍失敗':'已恢復'),node('計數',mode?n:0)],{'狀態':mode?'Open':'Closed','連續失敗':mode?n:0},1));return frames;
    },
    fanout(n,mode) {
      const p=mode?.001:.01,prob=1-(1-p)**n;
      return [
        frame('一個下游','假設每個下游超過門檻的機率固定，而且每個請求之間彼此獨立。',[node('主請求','等待'),node('下游1',p*100+'%逾時'),node('整體結果','等待此結果')],{'下游數':1,'至少一個超時':p*100+'%'},1),
        frame('同時扇出到 '+n+' 個','主請求必須等所有下游都回來才能往下走，所以只要有任何一個拖慢，整體等待時間就會被拉長。',[node('主請求','等待全部'),node('下游群組',n+'個並行'),node('整體結果','由最慢者決定')],{'下游數':n,'全部及時機率':round((1-p)**n*100)+'%'},1),
        frame('補集計算','至少一個逾時＝1 − 全部及時＝1 − (1 − p)^n。把扇出數拉大，就能直接看出尾延遲怎麼被指數放大。',[node('每個及時',(1-p)*100+'%'),node('全部及時',round((1-p)**n*100)+'%'),node('至少一個超時',round(prob*100)+'%',prob>.1?'warning':'active')],{'至少一個超時':round(prob*100)+'%','公式':'1 − (1 − p)^n'},2),
        frame('回到產品需要的結果','如果畫面可以先秀出部分結果，就改成只等必要子集；要是真的缺一不可，就得優先壓低最慢依賴的延遲，或減少扇出數量。',[node('需求','全部／必要子集'),node('依賴數',n),node('可觀測訊號','端到端延遲')],{'獨立假設下逾時率':round(prob*100)+'%','判斷依據':'完整請求分布'},0)
      ];
    },
    shortener(n,mode) {
      return [
        frame('短鏈仍有效','權威資料目前是 v7 有效，舊讀者 A 讀到目標網址後先被暫停在半路。',[node('訪客A','持有v7'),node('權威資料','v7有效'),node('快取','空'),node('管理者','準備停用')],{'快取TTL':n+'秒','權威版本':7},0),
        frame('管理者停用','管理者把資料更新成 v8 撤銷；如果啟用版本模式，快取路徑上還會記下這筆撤銷下限。',[node('訪客A','v7仍在途'),node('權威資料','v8撤銷','warning'),node('快取',mode?'最低版本8':'已刪除'),node('管理者','停用成功')],{'權威版本':8,'狀態':'撤銷'},1),
        frame('v7 晚一步回填',mode?'比撤銷版本 8 還舊的回填請求，一進來就被原子版本比較擋掉了。':'舊讀者 A 把先前讀到的 v7 寫回快取，TTL 從這次回填的時刻重新起算。',[node('訪客A','回填v7'),node('權威資料','v8撤銷'),node('快取',mode?'拒絕v7':'v7可導向',mode?'active':'warning'),node('TTL',mode?'無舊快取':n+'秒')],{'舊回填結果':mode?'拒絕':'保存','可能舊回應期間':mode?0:n},2),
        frame('下一位訪客',mode?'快取 miss 後從資料庫讀到撤銷狀態，直接告訴訪客這條短網址已經停用。':'在只靠 TTL 的模型裡，到期前還是可能導向舊網址；得等 TTL 過期回源，才會讀到最新的撤銷狀態。',[node('新訪客',mode?'短鏈停用':'可能被導向',mode?'active':'warning'),node('權威資料','v8撤銷'),node('快取',mode?'撤銷狀態':'v7等TTL'),node('治理條件','選撤銷傳播上限')],{'是否立即停用':mode?'是':'否','TTL':n+'秒'},0)
      ];
    },
    auth(n,mode) {
      const expired=n===0,allowed=!expired&&!mode;
      return [
        frame('請求進來','客戶端帶著權杖來讀文件 D。這張權杖屬於租戶 A，而文件 D 可能屬於 A 或 B。',[node('客戶','tenant A'),node('權杖',n+'分鐘'),node('文件D',mode?'tenant B':'tenant A'),node('API','準備驗證')],{'剩餘效期':n+'分鐘','文件租戶':mode?'B':'A'},0),
        frame('驗證權杖','先用服務允許的演算法與金鑰驗簽，接著依序檢查 issuer、audience 與到期時間。',[node('客戶','tenant A'),node('權杖',expired?'已到期':'驗證通過',expired?'warning':'active'),node('文件D',mode?'tenant B':'tenant A'),node('API',expired?'回401':'接著檢查物件權限')],{'身份驗證':expired?'失敗':'通過'},1),
        frame(expired?'停止於身份邊界':'檢查這份文件的權限',expired?'權杖已經過期了，請先更新身份憑證再重新發出讀取。':mode?'這張權杖雖然有效，但它屬於租戶 A，而文件 D 屬於 B，跨租戶邊界會直接擋掉這次讀取。':'查詢條件同時鎖定文件 ID 與 tenant A，確認身分與資源所屬相符，允許存取。',[node('客戶','tenant A'),node('權杖',expired?'失效':'有效'),node('文件D',mode?'tenant B':'tenant A'),node('API',expired?'401':mode?'403／隱藏存在性':'200',allowed?'active':'warning')],{'結果':expired?'身份失效':mode?'物件權限拒絕':'允許','文件是否回傳':allowed?'是':'否'},3)
      ];
    }
  };

  const mounted = new WeakMap();
  const active = new Set();
  let boundDocument = null;
  function graphHTML(current, key, compact = false) {
    const count = current.nodes.length;
    const branches = key === 'zones' || key === 'sharding';
    const viewWidth = compact ? 320 : 744;
    const nodeWidth = compact ? 140 : branches && count === 5 ? 163 : 190;
    const nodeHeight = compact ? 68 : 76;
    const layouts = compact ? {
      3: [[12, 18], [168, 18], [168, 116]],
      4: [[12, 18], [168, 18], [168, 116], [12, 116]],
      5: [[12, 18], [168, 18], [168, 116], [12, 116], [12, 214]]
    } : {
      3: [[26, 68], [277, 68], [528, 68]],
      4: [[70, 21], [484, 21], [484, 139], [70, 139]],
      5: [[26, 21], [277, 21], [528, 21], [528, 139], [277, 139]]
    };
    let positions = layouts[count];
    if (branches) {
      const span = (viewWidth - 36 - nodeWidth) / (count - 2);
      positions = compact
        ? [[12, 18], ...Array.from({length: count - 1}, (_, index) => [168, 18 + index * 88])]
        : [[(viewWidth - nodeWidth) / 2, 12], ...Array.from({length: count - 1}, (_, index) => [18 + span * index, 141])];
    }
    const viewHeight = Math.max(...positions.map(position => position[1])) + nodeHeight + (compact ? 18 : 23);
    const relations = branches ? Array.from({length: count - 1}, (_, index) => [0, index + 1])
      : key === 'cache' || key === 'shortener' ? [[0, 1], [3, 1], [0, 2]]
      : key === 'auth' ? [[0, 3], [1, 3], [2, 3]]
      : Array.from({length: count - 1}, (_, index) => [index, index + 1]);
    const arrows = relations.map(([from, to]) => {
      const [x1, y1] = positions[from];
      const [x2, y2] = positions[to];
      const startMidY = y1 + nodeHeight / 2;
      const endMidY = y2 + nodeHeight / 2;
      let path;
      if (branches && compact) {
        path = `M${x1 + nodeWidth} ${startMidY} H160 V${endMidY} H${x2 - 3}`;
      } else if (y1 === y2) {
        path = x1 < x2 ? `M${x1 + nodeWidth} ${startMidY} H${x2 - 3}` : `M${x1} ${startMidY} H${x2 + nodeWidth + 3}`;
      } else {
        const sx = x1 + nodeWidth / 2;
        const ex = x2 + nodeWidth / 2;
        const forward = y1 < y2;
        const sy = forward ? y1 + nodeHeight : y1;
        const ey = forward ? y2 - 3 : y2 + nodeHeight + 3;
        const mid = branches ? 113 : (sy + ey) / 2 + (from === 0 ? -3 : 3);
        path = `M${sx} ${sy} V${mid} H${ex} V${ey}`;
      }
      const isActive = from === current.focus || to === current.focus;
      const tone = isActive ? current.nodes[to].kind === 'warning' ? 'warning' : 'active' : 'idle';
      return `<path class="scene-edge scene-edge-${tone}" d="${path}" marker-end="url(#scene-arrow-${key}-${tone})"/>`;
    }).join('');
    const glyphs = [
      [/快取|回填/, 'cache'],
      [/WAL|資料庫|資料頁|資料|儲存|存放|副本|日誌|事件庫/, 'db'],
      [/佇列|隊列|積壓|緩衝|排隊/, 'queue'],
      [/客戶|用戶|使用者|訪客|來源|上傳|讀者/, 'client'],
      [/下游|AZ|分區|worker|核心|硬體|主機|容量/i, 'server'],
      [/API|gateway|路由|斷路|寫入|驅動/i, 'router'],
      [/完成|結果|成功|判準|計算/, 'check'],
    ];
    function textLine(value, className, x, y, maxWidth, fontSize) {
      const width = [...String(value)].reduce((sum, char) => sum + (char.charCodeAt(0) < 256 ? fontSize * .57 : fontSize), 0);
      const fit = width > maxWidth ? ` textLength="${maxWidth}" lengthAdjust="spacingAndGlyphs"` : '';
      return `<text class="${className}" x="${x}" y="${y}"${fit}>${esc(value)}</text>`;
    }
    const nodes = current.nodes.map((item, index) => {
      const [x, y] = positions[index];
      const glyph = glyphs.find(([pattern]) => pattern.test(item.name))?.[1] || 'activity';
      const focused = index === current.focus ? ' is-active' : '';
      const iconSize = compact ? 23 : 34;
      const valueX = compact ? 10 : 58;
      const nameX = compact ? 39 : 58;
      return `<g class="scene-node ${esc(item.kind)}${focused}" transform="translate(${x} ${y})">
        <rect class="scene-box" width="${nodeWidth}" height="${nodeHeight}" rx="10"/>
        <rect class="scene-glyph-bg" x="10" y="${compact ? 10 : 21}" width="${iconSize}" height="${iconSize}" rx="5"/>
        <use class="scene-glyph" href="#sd-icon-${glyph}" x="${compact ? 14 : 17}" y="${compact ? 14 : 28}" width="${compact ? 15 : 20}" height="${compact ? 15 : 20}"/>
        ${textLine(item.name, 'scene-node-name', nameX, compact ? 26 : 29, nodeWidth - nameX - 8, compact ? 13 : 15)}
        ${textLine(item.value, 'scene-node-value', valueX, compact ? 54 : 54, nodeWidth - valueX - 10, compact ? 15 : 17)}
      </g>`;
    }).join('');
    const alt = current.title + '：' + current.nodes.map(item => item.name + ' ' + item.value).join('，');
    return `<svg viewBox="0 0 ${viewWidth} ${viewHeight}" class="${compact ? 'scene-graph-compact' : 'scene-graph-wide'}" role="img" aria-labelledby="scene-graph-title-${key}">
      <title id="scene-graph-title-${key}">${esc(alt)}</title>
      <defs>${['idle', 'active', 'warning'].map(tone => `<marker id="scene-arrow-${key}-${tone}" markerWidth="6" markerHeight="6" refX="5.5" refY="3" orient="auto"><path class="scene-arrow-${tone}" d="M0 0 6 3 0 6Z"/></marker>`).join('')}</defs>
      ${arrows}${nodes}</svg>`;
  }
  function mount(container) {
    if(mounted.has(container))return mounted.get(container);
    const key=container.dataset.sdScene,definition=definitions[key];
    if(!definition || !models[key])return null;
    let frames=[],index=0,timer=null,playing=false;
    const id='sd-scene-'+key;
    container.innerHTML='<div class="scene-heading"><h4 id="'+id+'-title">'+esc(definition.title)+'</h4></div>'+
      '<div class="scene-stage"><div class="scene-visual"></div><div class="scene-narrative"><p class="scene-position"></p><h5 class="scene-phase"></h5><p class="scene-why" aria-live="polite" aria-atomic="true"></p></div></div>'+
      '<div class="scene-controls" role="group" aria-label="'+esc(definition.title)+'操作"><button type="button" data-scene-action="prev" aria-label="上一步：'+esc(definition.title)+'">上一步</button><button type="button" data-scene-action="next" aria-label="下一步：'+esc(definition.title)+'">下一步</button><button type="button" data-scene-action="play" aria-label="播放：'+esc(definition.title)+'">播放</button><button type="button" data-scene-action="reset" aria-label="重來：'+esc(definition.title)+'">重來</button></div>'+
      '<div class="scene-timeline" role="group" aria-label="'+esc(definition.title)+'步驟"></div><dl class="scene-metrics"></dl>'+
      '<div class="scene-inputs"><div><div class="scene-label"><label for="'+id+'-range">'+esc(definition.label)+'</label><output for="'+id+'-range" class="scene-value" aria-live="off"></output></div>'+
      '<input id="'+id+'-range" name="value" type="range" min="'+definition.min+'" max="'+definition.max+'" step="1" value="'+definition.value+'"></div>'+
      '<div><label for="'+id+'-mode">比較條件</label><select id="'+id+'-mode" name="mode">'+definition.options.map((text,i)=>'<option value="'+i+'">'+esc(text)+'</option>').join('')+'</select></div></div>';
    const $=selector=>container.querySelector(selector);
    const visual = $('.scene-visual');
    let compactGraph;
    const range=$('input'),select=$('select'),action=name=>$('[data-scene-action="'+name+'"]');
    function stop(){if(timer!==null)clearTimeout(timer);timer=null;playing=false;action('play').textContent='播放';action('play').setAttribute('aria-label','播放：'+definition.title);$('.scene-why').setAttribute('aria-live','polite');container.dataset.playing='false';}
    function updateDiagram(force = false) {
      const compact = visual.clientWidth > 0 && visual.clientWidth < 510;
      if (force || compact !== compactGraph) {
        compactGraph = compact;
        visual.innerHTML = graphHTML(frames[index], key, compact);
      }
    }
    function render(){
      const current=frames[index];
      updateDiagram(true);
      $('.scene-position').textContent=String(index+1).padStart(2,'0')+' / '+String(frames.length).padStart(2,'0');
      $('.scene-phase').textContent=current.title;
      $('.scene-why').textContent=current.why;
      $('.scene-metrics').innerHTML=Object.entries(current.metrics).map(([name,value])=>'<div><dt>'+esc(name)+'</dt><dd>'+esc(value)+'</dd></div>').join('');
      action('prev').disabled=index===0;action('next').disabled=index===frames.length-1;
      container.dataset.sceneStep=String(index);container.dataset.sceneTotal=String(frames.length);
      container.querySelectorAll('[data-scene-step]').forEach(button=>{
        const selected=Number(button.dataset.sceneStep)===index;
        button.setAttribute('aria-current',selected?'step':'false');
        button.classList.toggle('is-current',selected);
      });
    }
    function apply(keepPosition = false){
      stop();const n=Number(range.value),mode=Number(select.value);
      $('.scene-value').value=n+' '+definition.unit;
      $('.scene-value').textContent=n+' '+definition.unit;
      range.setAttribute('aria-valuetext',n+' '+definition.unit);
      frames=models[key](n,mode);index=keepPosition ? Math.min(index, frames.length-1) : 0;
      $('.scene-timeline').innerHTML=frames.map((item,i)=>'<button type="button" data-scene-step="'+i+'" aria-label="第'+(i+1)+'步：'+esc(item.title)+'">'+(i+1)+'</button>').join('');
      $('.scene-timeline').querySelectorAll('button').forEach(button=>button.addEventListener('click',()=>{stop();index=Number(button.dataset.sceneStep);render();}));
      render();
    }
    function step(delta){stop();index=Math.max(0,Math.min(frames.length-1,index+delta));render();}
    function tick(){
      if(!playing)return;
      if(container.closest('[hidden]') || container.ownerDocument.visibilityState==='hidden'){stop();return;}
      if(index>=frames.length-1){stop();return;}
      index++;render();
      if(index>=frames.length-1)stop();else timer=setTimeout(tick,2600);
    }
    action('prev').addEventListener('click',()=>step(-1));
    action('next').addEventListener('click',()=>step(1));
    action('reset').addEventListener('click',()=>{stop();index=0;render();});
    action('play').addEventListener('click',()=>{
      if(playing){stop();return;}
      if(index===frames.length-1){index=0;render();}
      playing=true;action('play').textContent='暫停';action('play').setAttribute('aria-label','暫停：'+definition.title);$('.scene-why').setAttribute('aria-live','off');container.dataset.playing='true';timer=setTimeout(tick,2600);
    });
    range.addEventListener('input',()=>apply(true));select.addEventListener('change',()=>apply(true));
    const controller={stop,apply,step,reveal:updateDiagram,get index(){return index;},get frames(){return copy(frames);}};
    mounted.set(container,controller);active.add(controller);apply();return controller;
  }
  function init(doc) {
    const controllers=Array.from(doc.querySelectorAll('[data-sd-scene]')).map(mount).filter(Boolean);
    if(boundDocument!==doc){
      boundDocument=doc;
      const stopAll=()=>active.forEach(controller=>controller.stop());
      const revealAll=()=>active.forEach(controller=>controller.reveal());
      doc.addEventListener('course:route',()=>{stopAll();revealAll();});
      doc.addEventListener('visibilitychange',()=>{if(doc.visibilityState==='hidden')stopAll();});
      if(doc.defaultView){doc.defaultView.addEventListener('hashchange',stopAll);doc.defaultView.addEventListener('beforeprint',stopAll);doc.defaultView.addEventListener('resize',revealAll);}
    }
    return controllers;
  }
  return {definitions,models,graphHTML,mount,init};
});

(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SystemDesignSimulation = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const workerCapacity = [3, 1, 3];
  const nodeNames = ['A', 'B', 'C'];
  const shardNames = ['A', 'B', 'C', 'D'];
  const hashRingKeys = [17, 43, 68, 95, 124, 151, 188, 214, 249, 276, 307, 341];
  const queueCapacity = 8;
  const workerQueueLimit = 8;
  const icon = name => `<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#sd-icon-${name}"></use></svg>`;
  const slots = (filled, total) => `<span class="sim-slots">${Array.from({length: total}, (_, index) =>
    `<i${index < filled ? ' class="is-filled"' : ''}></i>`).join('')}</span>`;

  function node(id, label, glyph, action = '') {
    const tag = action ? 'button' : 'div';
    const attrs = action ? ` type="button" data-sim-node-action="${action}"` : '';
    const marks = '<span class="sim-node-marks" aria-hidden="true"></span>';
    const art = glyph === 'queue' ? marks : `<svg viewBox="0 0 80 60" focusable="false"><use href="#sd-art-${glyph}"></use></svg>`;
    return `<${tag} class="sim-node sim-node-${glyph} sd-art-${glyph}" data-sim-node="${id}" style="grid-area:${id}"${attrs}>
      <span class="sim-node-art" aria-hidden="true">${art}</span>
      <strong class="sim-node-label">${label}</strong>
      <span class="sim-node-value"></span><span class="sim-node-detail"></span>${glyph === 'queue' ? '' : marks}
    </${tag}>`;
  }

  function diagram(id, kind, nodes, links) {
    return `<div class="sim-map sim-map-${kind}">
      <svg class="sim-connections" aria-hidden="true" focusable="false">
        <defs>${['idle', 'flow', 'warn'].map(tone => `<marker id="${id}-${tone}" markerUnits="userSpaceOnUse"
          markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto-start-reverse">
          <path class="sim-arrow-${tone}" d="M1 1 6 4 1 7z"/></marker>`).join('')}</defs>
        ${links.map(([from, to, shape, compact, label], index) => `<path class="sim-wire${index === 0 ? ' sim-entry-wire' : ''}"
          ${index ? `data-sim-wire="${index - 1}"` : ''} data-from="${from}" data-to="${to}"
          data-shape="${shape}"${compact ? ` data-compact="${compact}"` : ''}/>${label ? `<text class="sim-wire-note">${label}</text>` : ''}`).join('')}
      </svg>${nodes.join('')}</div>`;
  }

  // The wires use the rendered picture and label bounds, including wrapped lines.
  function drawWires(map, nodes) {
    const frame = map.getBoundingClientRect();
    if (!frame.width) return;
    const compact = getComputedStyle(map).getPropertyValue('--compact-links').trim() === '1';
    const ports = new Map();
    nodes.forEach((node, key) => {
      const art = node.querySelector('.sim-node-art').getBoundingClientRect();
      const edge = node.getBoundingClientRect();
      ports.set(key, {
        x: art.left + art.width / 2 - frame.left, y: art.top + art.height / 2 - frame.top,
        left: art.left - frame.left, right: art.right - frame.left, top: art.top - frame.top,
        bottom: edge.bottom - frame.top
      });
    });
    map.querySelectorAll('.sim-wire').forEach(wire => {
      const a = ports.get(wire.dataset.from), b = ports.get(wire.dataset.to);
      const shape = compact && wire.dataset.compact || wire.dataset.shape;
      let d;
      if (shape === 'down') {
        const middle = (a.bottom + b.top) / 2;
        d = `M${a.x} ${a.bottom + 2}V${middle}H${b.x}V${b.top - 2}`;
      } else if (shape === 'up') {
        d = `M${a.x} ${a.top - 1}V${b.bottom + 3}`;
      } else if (shape === 'under') {
        d = `M${a.x} ${a.bottom + 2}V${b.y}H${b.left - 2}`;
      } else if (shape === 'return') {
        d = `M${a.left - 1} ${a.y}H${b.x}V${b.bottom + 3}`;
      } else {
        const middle = (a.right + b.left) / 2;
        d = `M${a.right} ${a.y}H${middle}V${b.y}H${b.left - 2}`;
      }
      wire.setAttribute('d', d);
      const note = wire.nextElementSibling;
      if (note?.classList.contains('sim-wire-note')) {
        const up = shape === 'up';
        note.setAttribute('x', up ? a.x + 7 : (a.x + b.left) / 2);
        note.setAttribute('y', up ? (a.top + b.bottom) / 2 + 4 : b.y - 6);
        note.setAttribute('text-anchor', up ? 'start' : 'middle');
      }
    });
  }

  function routingStart(config, previous) {
    return {
      tick: 0, turn: 0, sent: 0, completed: 0, failed: 0, elapsed: 0,
      workers: workerCapacity.map((capacity, index) => ({
        capacity, online: previous?.workers[index].online ?? true, queue: [], routed: 0
      })),
      message: 'B 每拍只能消化 1 件，比 A 和 C 慢很多。用「輪詢」送幾批試試看，觀察哪一台最先開始排隊。'
    };
  }

  function routeBatch(state, config) {
    state.tick++;
    state.sent += config.arrivals;
    state.workers.forEach(worker => { worker.routed = 0; });
    const ready = state.workers.filter(worker => worker.online);
    let refused = 0;
    for (let i = 0; i < config.arrivals; i++) {
      if (!ready.length) { refused += config.arrivals - i; break; }
      const candidates = config.strategy === 'round' ? ready : ready.filter(worker => worker.queue.length < workerQueueLimit);
      if (!candidates.length) { refused++; continue; }
      const worker = config.strategy === 'round'
        ? candidates[state.turn++ % candidates.length]
        : candidates.reduce((best, item) => (item.queue.length + 1) / item.capacity < (best.queue.length + 1) / best.capacity ? item : best);
      if (worker.queue.length === workerQueueLimit) { refused++; continue; }
      worker.queue.push(state.tick);
      worker.routed++;
    }
    let completed = 0;
    for (const worker of ready) {
      const served = worker.queue.splice(0, worker.capacity);
      completed += served.length;
      state.elapsed += served.reduce((total, start) => total + state.tick - start + 1, 0);
    }
    state.completed += completed;
    state.failed += refused;
    const pending = state.workers.reduce((total, worker) => total + worker.queue.length, 0);
    const split = state.workers.map(worker => worker.routed).join('／');
    state.message = `A／B／C 分到 ${split} 件，這拍完成 ${completed} 件，還有 ${pending} 件在等。${refused ? `另有 ${refused} 件因為離線或佇列滿了而被拒絕。` : ''}`;
  }

  function toggleWorker(state, index) {
    const worker = state.workers[index];
    worker.online = !worker.online;
    const lost = worker.queue.splice(0).length;
    state.failed += lost;
    state.workers.forEach(item => { item.routed = 0; });
    state.message = worker.online
      ? `${nodeNames[index]} 重新上線了，下一批請求就會納入分派。`
      : `${nodeNames[index]} 已經離線。${lost ? `原本排在裡面的 ${lost} 件只好算作失敗。` : ''}接下來新請求只會派給還在線上的伺服器。`;
  }

  function cacheStart(config) {
    return {
      time: 0, version: 1, cached: 1, expires: config.ttl, cachedAt: 0, hits: 0, misses: 0, stale: 0,
      returned: null, latency: null, action: '',
      message: '先點「寫入新版本」升到 v2，再按「發送讀取」，看看快取裡的 v1 什麼時候才會被換掉。'
    };
  }

  function cacheAction(state, config, action) {
    state.action = action;
    if (action === 'read') {
      if (state.cached !== null) {
        state.returned = state.cached;
        state.latency = 5;
        state.hits++;
        const stale = state.cached !== state.version;
        if (stale) state.stale++;
        state.message = `命中快取，花 5 ms 讀回 v${state.cached}。${stale ? `其實資料庫已經是 v${state.version} 了，所以這次讀到了舊版。` : ''}`;
      } else {
        state.action = 'miss';
        state.misses++;
        state.cached = state.version;
        state.returned = state.version;
        state.cachedAt = state.time;
        state.expires = state.time + config.ttl;
        state.latency = 70;
        state.message = `快取未命中，回資料庫讀出 v${state.version} 並回填。這次花了 70 ms，新快取可以撐 ${config.ttl} 秒。`;
      }
    } else if (action === 'write') {
      state.version++;
      if (config.policy === 'invalidate') state.cached = null;
      state.message = `資料庫已經寫入 v${state.version}。${config.policy === 'invalidate' ? '快取同步清除，下次讀取就會直接回源。' : '原本的快取不會馬上清掉，會留到 TTL 到期為止。'}`;
    } else if (action === 'time') {
      state.time++;
      if (state.cached !== null && state.time >= state.expires) {
        state.cached = null;
        state.message = `時間來到第 ${state.time} 秒，快取已經過期了。下一次讀取會回資料庫抓新版。`;
      } else {
        state.message = `時間來到第 ${state.time} 秒。${state.cached === null ? '目前快取是空的。' : `v${state.cached} 還可以撐 ${state.expires - state.time} 秒。`}`;
      }
    } else if (action === 'clear') {
      state.cached = null;
      state.message = '快取已經清空，下一次讀取會直接回資料庫拿最新版本。';
    }
  }

  function queueStart() {
    return {
      tick: 0, depth: 0, pending: 0, done: 0, refused: 0,
      admitted: 0, processed: 0, blocked: 0,
      message: '每拍都是先塞進佇列，再由 worker 消化。連按幾拍，看看佇列塞滿之後多出來的工作會停在哪裡。'
    };
  }

  function queueBatch(state, config) {
    state.tick++;
    const offered = state.pending + config.arrivals;
    state.admitted = Math.min(offered, queueCapacity - state.depth);
    state.blocked = offered - state.admitted;
    state.lastPolicy = config.policy;
    state.pending = config.policy === 'pause' ? state.blocked : 0;
    if (config.policy === 'reject') state.refused += state.blocked;
    state.depth += state.admitted;
    state.processed = Math.min(state.depth, config.service);
    state.depth -= state.processed;
    state.done += state.processed;
    state.message = `這拍有 ${state.admitted} 件進到佇列，處理完 ${state.processed} 件，目前還有 ${state.depth} 件排在裡面。`;
    if (state.blocked) {
      state.message += config.policy === 'pause'
        ? `另外有 ${state.blocked} 件塞不進去，先留在來源等下一拍再重送。`
        : `另外有 ${state.blocked} 件因為塞不下而直接被拒絕。`;
    }
  }

  function quorumStart(config, previous) {
    return {
      confirmed: 1, versions: [1, 1, 1], online: previous?.online.slice() || [true, true, true],
      contacted: [], result: '—', elapsed: '—', stale: 0, failed: 0, status: '',
      message: '先把 W 和 R 都調成 1，寫入後馬上讀取，看看這兩次操作各自找上了哪一個副本。'
    };
  }

  function quorumAction(state, config, action) {
    state.operation = action;
    const isWrite = action === 'write';
    const order = isWrite ? [0, 1, 2] : [2, 1, 0];
    const target = isWrite ? config.writes : config.reads;
    const available = order.filter(index => state.online[index]);
    if (action === 'sync') {
      state.contacted = available;
      for (const index of available) state.versions[index] = state.confirmed;
      state.result = available.length ? '同步完成' : '無上線副本';
      state.status = available.length ? 'flow' : 'warn';
      state.elapsed = '—';
      state.message = `把已確認的 v${state.confirmed} 同步給 ${available.length} 個上線副本；離線的副本暫時保留舊版本。`;
      return;
    }
    state.contacted = available.slice(0, target);
    if (available.length < target) {
      state.failed++;
      state.result = '仲裁失敗';
      state.elapsed = '—';
      state.status = 'warn';
      state.message = `${isWrite ? '寫入' : '讀取'}需要湊齊 ${target} 個回應，但現在只有 ${available.length} 個副本在線上。`;
      return;
    }

    const responseTimes = [14, 37, 68];
    state.elapsed = Math.max(...state.contacted.map(index => responseTimes[order.indexOf(index)])) + ' ms';
    const names = state.contacted.map(index => nodeNames[index]).join('、');
    if (isWrite) {
      state.confirmed++;
      for (const index of state.contacted) state.versions[index] = state.confirmed;
      state.result = '已確認 v' + state.confirmed;
      state.status = 'flow';
      state.message = `${names} 回應確認後，v${state.confirmed} 正式寫入完成。其他沒參與的副本得等同步才會追上。`;
    } else {
      const version = Math.max(...state.contacted.map(index => state.versions[index]));
      if (version < state.confirmed) state.stale++;
      state.result = '讀到 v' + version;
      state.status = version < state.confirmed ? 'warn' : 'flow';
      state.message = `從 ${names} 拿回來的最高版本是 v${version}。${version < state.confirmed ? `不過最新已確認的版本其實已經是 v${state.confirmed} 了。` : '這就是目前最新的已確認版本。'}`;
    }
  }

  const range = (key, name, min, max, value, unit) => ({key, name, min, max, value, unit});
  const select = (key, name, value, choices) => ({key, name, value, choices});

  function breakerStart(config, previous) {
    return {
      tick: 0, status: 'Closed', healthy: previous?.healthy ?? false,
      failures: 0, cooldown: 0, downstreamHits: 0, fastFailed: 0, succeeded: 0, failed: 0,
      lastHits: 0, lastFastFailed: 0,
      message: '下游現在正在故障。先用預設斷路器或切到「無保護重試」送幾批請求看看，再點下游讓它恢復。'
    };
  }

  function breakerAction(state, config, action) {
    if (action === 'toggle-downstream') {
      state.healthy = !state.healthy;
      state.lastHits = 0;
      state.lastFastFailed = 0;
      state.message = state.healthy
        ? '下游服務恢復正常了。如果斷路器還卡在 Open，可以先推進冷卻再讓它探測。'
        : '下游服務現在開始故障，打過去的請求都會失敗。';
      return;
    }
    if (action === 'cool') {
      state.tick++;
      state.lastHits = 0;
      state.lastFastFailed = 0;
      if (state.status === 'Open') {
        state.cooldown = Math.max(0, state.cooldown - 1);
        if (state.cooldown === 0) {
          state.status = 'Half-Open';
          state.message = '冷卻時間到了，斷路器切進 Half-Open，下一批只放 1 件探測請求過去試試。';
        } else {
          state.message = `冷卻中，還要再等 ${state.cooldown} 拍才會進到 Half-Open。`;
        }
      } else {
        state.message = state.status === 'Half-Open'
          ? '已經是 Half-Open 狀態了，按「送一批請求」就能送出單筆探測。'
          : '目前本來就是 Closed 狀態，不需要冷卻。';
      }
      return;
    }
    state.tick++;
    state.lastHits = 0;
    state.lastFastFailed = 0;
    if (config.mode === 'storm') {
      if (state.healthy) {
        state.downstreamHits += config.arrivals;
        state.lastHits = config.arrivals;
        state.succeeded += config.arrivals;
        state.message = `無保護模式：${config.arrivals} 件直接穿過，下游承受了 ${config.arrivals} 次呼叫。`;
      } else {
        const hits = config.arrivals * 3;
        state.downstreamHits += hits;
        state.lastHits = hits;
        state.failed += config.arrivals;
        state.message = `無保護＋重試 3 次：${config.arrivals} 件最後全數失敗，卻對已經故障的下游轟出了 ${hits} 次呼叫！`;
      }
      return;
    }
    if (state.status === 'Open') {
      state.fastFailed += config.arrivals;
      state.lastFastFailed = config.arrivals;
      state.message = `斷路器 Open：這 ${config.arrivals} 件直接快速失敗，下游完全沒收到請求（冷卻剩 ${state.cooldown} 拍）。`;
      return;
    }
    if (state.status === 'Half-Open') {
      state.downstreamHits += 1;
      state.lastHits = 1;
      const rest = config.arrivals - 1;
      if (state.healthy) {
        state.status = 'Closed';
        state.failures = 0;
        state.cooldown = 0;
        state.downstreamHits += rest;
        state.lastHits += rest;
        state.succeeded += config.arrivals;
        state.message = `探測成功！斷路器切回 Closed，這一批 ${config.arrivals} 件全數順利完成。`;
      } else {
        state.status = 'Open';
        state.cooldown = 2;
        state.failed += 1;
        state.fastFailed += rest;
        state.lastFastFailed = rest;
        state.message = `探測失敗，立刻退回 Open 重新冷卻 2 拍；同批剩下的 ${rest} 件直接快速失敗。`;
      }
      return;
    }
    let batchFailed = 0;
    for (let i = 0; i < config.arrivals; i++) {
      if (state.status === 'Open') {
        state.fastFailed++;
        state.lastFastFailed++;
        continue;
      }
      state.downstreamHits++;
      state.lastHits++;
      if (state.healthy) {
        state.succeeded++;
        state.failures = 0;
      } else {
        state.failed++;
        batchFailed++;
        state.failures++;
        if (state.failures >= 3) {
          state.status = 'Open';
          state.cooldown = 2;
        }
      }
    }
    state.message = state.status === 'Open'
      ? `連續失敗滿 3 次，斷路器跳開成 Open！這一拍剩下的 ${state.lastFastFailed} 件直接擋下。`
      : state.healthy
        ? `斷路器 Closed：${config.arrivals} 件全部順利通過。`
        : `下游失敗了 ${batchFailed} 次（目前連敗 ${state.failures}／3），再失敗 ${3 - state.failures} 次就會跳開。`;
  }

  function assignHashOwners(online, config) {
    const active = shardNames.map((_, index) => index).filter(index => online[index]);
    if (config.strategy === 'modulo') {
      return hashRingKeys.map(key => active[key % active.length]);
    }
    const ring = [];
    for (const shard of active) {
      for (let v = 0; v < config.vnodes; v++) {
        ring.push({ pos: (shard * 97 + v * 139 + 29) % 360, shard });
      }
    }
    ring.sort((a, b) => a.pos - b.pos || a.shard - b.shard);
    return hashRingKeys.map(key => {
      const hit = ring.find(node => node.pos >= key) || ring[0];
      return hit.shard;
    });
  }

  function hashingStart(config) {
    const online = [true, true, true, false];
    return {
      online,
      owners: assignHashOwners(online, config),
      moved: 0,
      changes: 0,
      lastStrategy: config.strategy,
      lastVnodes: config.vnodes,
      message: '現在由 A、B、C 三個分片一起承接 12 筆鍵。點一下「切換分片 D」讓它上線，比較看看取模跟一致性雜湊環各自要搬多少筆資料。'
    };
  }

  function hashingAction(state, config, action) {
    const index = action === 'toggle-d' ? 3 : Number(action.slice(-1));
    if (state.online[index] && state.online.filter(Boolean).length <= 1) {
      state.message = '至少得保留 1 個上線的分片，不然資料就沒地方放了。';
      return;
    }
    state.online[index] = !state.online[index];
    const nextOwners = assignHashOwners(state.online, config);
    const moved = nextOwners.filter((owner, i) => owner !== state.owners[i]).length;
    state.owners = nextOwners;
    state.moved = moved;
    state.changes++;
    const label = shardNames[index];
    const verb = state.online[index] ? '上線擴容' : '下線縮容';
    const pct = Math.round(moved * 100 / hashRingKeys.length);
    state.message = `分片 ${label} ${verb}（${config.strategy === 'modulo' ? '取模 hash % N' : `雜湊環・每節點 ${config.vnodes} 虛擬點`}）：12 筆鍵裡共有 ${moved} 筆需要搬移（${pct}%）。`;
  }

  const definitions = {
    routing: {
      title: '負載平衡', chapter: 'chapter-03', chapterTitle: '硬體與效能',
      hint: '直接點圖上的伺服器就能切換上線／離線。試著用相同流量比較「輪詢」跟「預估最早完成」差在哪裡。',
      controls: [
        range('arrivals', '每批請求', 1, 12, 6, '件'),
        select('strategy', '分派策略', 'round', [['round', '輪詢'], ['work', '預估最早完成']])
      ],
      actions: [['step', '送一批請求'], ['reset', '重設']],
      metrics: ['累計完成', '目前排隊', '累計失敗', '平均完成時間'],
      map: id => diagram(id, 'routing', [
        node('client', '請求來源', 'client'), node('router', '負載平衡器', 'router'),
        ...nodeNames.map((name, i) => node('server' + i, '伺服器 ' + name, 'server', 'worker-' + i))
      ], [['client', 'router', 'across'], ...nodeNames.map((_, i) => ['router', 'server' + i, 'across', 'down'])]),
      start: routingStart,
      action(state, config, action) {
        if (action === 'step') routeBatch(state, config);
        else toggleWorker(state, Number(action.slice(-1)));
      },
      render(state, config, update) {
        const {values, wire, metrics, clock, entry} = update;
        values('client', config.arrivals + ' 件／批', '');
        values('router', config.strategy === 'round' ? '輪詢' : '預估最早完成', state.tick ? `已送 ${state.sent} 件` : '等待請求');
        let pending = 0;
        state.workers.forEach((worker, index) => {
          pending += worker.queue.length;
          values('server' + index, worker.online ? `排隊 ${worker.queue.length}` : '已離線',
            `${worker.capacity} 件／拍${worker.routed ? ` · 本批 ${worker.routed} 件` : ''} `, !worker.online ? 'warn' : worker.routed ? 'flow' : '',
            slots(worker.queue.length, workerQueueLimit), worker.online);
          wire(index, !worker.online ? 'warn' : worker.routed ? 'flow' : 'idle', false, !worker.online);
        });
        entry(state.workers.some(worker => worker.routed) ? 'flow' : '');
        metrics([state.completed + ' 件', pending + ' 件', state.failed + ' 件',
          state.completed ? (state.elapsed / state.completed).toFixed(1) + ' 拍' : '—']);
        clock(`第 ${state.tick} 拍`);
      }
    },
    cache: {
      title: '快取 TTL', chapter: 'c05-metadata-cache', chapterTitle: '快取',
      hint: '點一下快取節點就能清空內容。「推進 1 秒」會讓時間流逝並消耗 TTL；調整滑桿則會從下一次回填才開始生效。',
      controls: [
        range('ttl', '下次回填的 TTL', 1, 12, 4, '秒'),
        select('policy', '資料庫更新後', 'ttl', [['ttl', '等 TTL 到期'], ['invalidate', '立即刪除快取']])
      ],
      actions: [['read', '發送讀取'], ['write', '寫入新版本'], ['time', '推進 1 秒'], ['reset', '重設']],
      metrics: ['快取命中率', '讀到舊版', '讀回版本', '讀取耗時'],
      map: id => diagram(id, 'cache', [
        node('client', '應用程式', 'client'), node('cache', '快取', 'cache', 'clear'),
        node('result', '回應', 'check'), node('db', '資料庫', 'db')
      ], [['client', 'cache', 'across'], ['cache', 'result', 'across'], ['db', 'cache', 'up', null, '回填'], ['client', 'db', 'under', null, '寫入／回源']]),
      start: cacheStart, action: cacheAction,
      render(state, config, update) {
        const {values, wire, metrics, clock, entry} = update;
        const cached = state.cached !== null;
        const isStale = cached && state.cached !== state.version;
        const reading = state.action === 'read' || state.action === 'miss';
        const remaining = cached ? state.expires - state.time : 0;
        const life = cached ? 100 * remaining / (state.expires - state.cachedAt) : 0;
        values('client', '同一筆資料', '');
        values('cache', cached ? 'v' + state.cached : '空', cached ? `剩 ${remaining} 秒${isStale ? ' · 舊版' : ''}` : '等待回填',
          isStale ? 'warn' : reading && cached ? 'flow' : '', `<span class="sim-life"><i style="inline-size:${life}%"></i></span>`);
        values('result', state.returned === null ? '等待讀取' : `v${state.returned} · ${state.latency} ms`,
          state.returned === null ? '' : state.latency === 5 ? '上次命中' : '上次未命中', reading && isStale ? 'warn' : reading ? 'flow' : '');
        values('db', 'v' + state.version, '最新版本', state.action === 'write' || state.action === 'miss' ? 'flow' : '');
        wire(0, reading ? 'flow' : 'idle');
        wire(1, state.action === 'miss' ? 'flow' : 'idle');
        wire(2, state.action === 'write' || state.action === 'miss' ? 'flow' : 'idle');
        entry(reading ? 'flow' : '');
        const total = state.hits + state.misses;
        metrics([total ? Math.round(100 * state.hits / total) + '%' : '—', state.stale + ' 次',
          state.returned === null ? '—' : 'v' + state.returned, state.latency === null ? '—' : state.latency + ' ms']);
        clock(`第 ${state.time} 秒`);
      }
    },
    queue: {
      title: '佇列背壓', chapter: 'c06-full-empty', chapterTitle: '佇列與非同步',
      hint: '佇列一共 8 格。試著先把到達速率降到 0，再連推幾拍，看看要花多久才能把積壓消化完。',
      controls: [
        range('arrivals', '每拍新工作', 0, 12, 7, '件'),
        range('service', '每拍處理上限', 0, 8, 3, '件'),
        select('policy', '佇列滿載時', 'pause', [['pause', '來源保留待送工作'], ['reject', '拒絕多出的工作']])
      ],
      actions: [['step', '推進 1 拍'], ['five', '推進 5 拍'], ['reset', '重設']],
      metrics: ['佇列積壓', '來源待送', '累計完成', '累計拒絕'],
      map: id => diagram(id, 'queue', [
        node('source', '工作來源', 'client'), node('queue', '佇列', 'queue'),
        node('worker', 'Worker', 'server'), node('overflow', '回壓訊號', 'pause')
      ], [['source', 'queue', 'across'], ['queue', 'overflow', 'down'], ['queue', 'worker', 'across'], ['overflow', 'source', 'return']]),
      start: queueStart,
      action(state, config, action) {
        const turns = action === 'five' ? 5 : 1;
        for (let index = 0; index < turns; index++) queueBatch(state, config);
      },
      render(state, config, update) {
        const {values, wire, metrics, clock, entry} = update;
        const policy = state.lastPolicy || config.policy;
        update.overflow(policy);
        values('source', config.arrivals + ' 件／拍', state.pending ? `${state.pending} 件待送` : '目前無待送', state.pending ? 'warn' : '');
        values('queue', `${state.depth}／${queueCapacity} 格`, `本拍入列 ${state.admitted} 件`,
          state.depth >= queueCapacity - 2 ? 'warn' : state.admitted ? 'flow' : '',
          slots(state.depth, queueCapacity));
        values('overflow', state.blocked ? state.blocked + ' 件' : '—',
          policy === 'pause' ? '留在來源' : '當拍拒絕', state.blocked ? 'warn' : '');
        values('worker', `完成 ${state.processed} 件`, `上限 ${config.service} 件／拍`, state.processed ? 'flow' : '');
        wire(0, state.blocked ? 'warn' : 'idle');
        wire(1, state.processed ? 'flow' : 'idle');
        wire(2, state.blocked && policy === 'pause' ? 'warn' : 'idle');
        entry(state.admitted ? 'flow' : '');
        metrics([state.depth + ' 件', state.pending + ' 件', state.done + ' 件', state.refused + ' 件']);
        clock(`第 ${state.tick} 拍`);
      }
    },
    quorum: {
      title: '複本仲裁', chapter: 'ch03-regions-zones-datacenters-racks-servers', chapterTitle: '跨區與多數票',
      hint: '寫入固定先找 A，讀取固定先找 C。點任一個副本切換故障狀態，再試試讀寫會發生什麼事。',
      controls: [
        range('writes', '寫入回應數 W', 1, 3, 2, '個'),
        range('reads', '讀取回應數 R', 1, 3, 1, '個')
      ],
      actions: [['write', '寫入新版本'], ['read', '讀取版本'], ['sync', '同步副本'], ['reset', '重設']],
      metrics: ['上線副本', '最近結果', '仲裁耗時', '累計失敗'],
      map: id => diagram(id, 'quorum', [
        node('client', '客戶端', 'client'), node('hub', '協調器', 'router'),
        ...nodeNames.map((name, i) => node('replica' + i, '副本 ' + name, 'db', 'replica-' + i))
      ], [['client', 'hub', 'across'], ...nodeNames.map((_, i) => ['hub', 'replica' + i, 'down'])]),
      start: quorumStart,
      action(state, config, action) {
        if (!action.startsWith('replica-')) { quorumAction(state, config, action); return; }
        const index = Number(action.slice(-1));
        state.online[index] = !state.online[index];
        state.contacted = [];
        state.message = `${nodeNames[index]} ${state.online[index] ? '已重新上線' : '已離線'}，保存的版本是 v${state.versions[index]}。`;
      },
      render(state, config, update) {
        const {values, wire, metrics, clock, entry} = update;
        values('client', `已確認 v${state.confirmed}`, `讀到舊版 ${state.stale} 次`);
        values('hub', `W=${config.writes} · R=${config.reads}`, config.writes + config.reads > 3 ? '讀寫必有交集' : '讀寫可能分開');
        const returning = state.operation === 'read';
        state.online.forEach((online, index) => {
          const contacted = state.contacted.includes(index);
          const lag = state.confirmed - state.versions[index];
          const condition = !online ? '已離線' : contacted ? '已回應' : '上線';
          values('replica' + index, 'v' + state.versions[index], condition + (online && lag ? ` · 落後 ${lag} 版` : ''),
            !online || lag ? 'warn' : contacted ? 'flow' : '', '', online);
          wire(index, !online ? 'warn' : contacted ? state.status : 'idle', contacted && returning, !online);
        });
        entry(state.contacted.length ? state.status : '', state.contacted.length && returning);
        metrics([state.online.filter(Boolean).length + '／3', state.result, state.elapsed, state.failed + ' 次']);
        clock('固定 3 個副本');
      }
    },
    breaker: {
      title: '斷路器與重試風暴', chapter: 'c13-circuit-breaker', chapterTitle: '斷路器',
      hint: '點「下游服務」就能切換正常或故障。可以先切到無保護重試感受重試風暴，再切回斷路器看看怎麼止血。',
      controls: [
        range('arrivals', '每批請求', 1, 10, 4, '件'),
        select('mode', '防護策略', 'breaker', [['breaker', '斷路器（連敗 3 次開路）'], ['storm', '無保護＋每件重試 3 次']])
      ],
      actions: [['step', '送一批請求'], ['cool', '推進冷卻 1 拍'], ['reset', '重設']],
      metrics: ['斷路器狀態', '下游累計承受', '快速失敗', '成功完成'],
      map: id => diagram(id, 'breaker', [
        node('client', '客戶端', 'client'), node('breaker', '斷路器', 'router'),
        node('downstream', '下游服務', 'server', 'toggle-downstream'), node('result', '回應', 'check')
      ], [['client', 'breaker', 'across'], ['breaker', 'downstream', 'across'], ['breaker', 'result', 'down']]),
      start: breakerStart,
      action: breakerAction,
      render(state, config, update) {
        const {values, wire, metrics, clock, entry} = update;
        const storm = config.mode === 'storm';
        values('client', `${config.arrivals} 件／批`, '');
        values('breaker', storm ? '未啟用' : state.status,
          storm ? '每件重試 3 次' : state.status === 'Open' ? `冷卻剩 ${state.cooldown} 拍` : state.status === 'Half-Open' ? '放行 1 筆探測' : `連敗 ${state.failures}／3`,
          storm ? 'warn' : state.status === 'Open' ? 'warn' : state.status === 'Half-Open' ? 'flow' : '');
        values('downstream', state.healthy ? '正常回應' : '故障中', `本拍承受 ${state.lastHits} 次`,
          state.healthy ? (state.lastHits ? 'flow' : '') : 'warn', '', state.healthy);
        values('result', state.lastFastFailed ? `快速失敗 ${state.lastFastFailed}` : state.lastHits ? `送出 ${state.lastHits} 次` : '待命',
          `累計成功 ${state.succeeded} 件`, state.lastFastFailed ? 'warn' : state.healthy && state.lastHits ? 'flow' : '');
        entry(state.tick ? 'flow' : '');
        wire(0, state.lastHits ? (state.healthy ? 'flow' : 'warn') : 'idle', false, !storm && state.status === 'Open');
        wire(1, state.lastFastFailed ? 'warn' : state.lastHits && state.healthy ? 'flow' : 'idle');
        metrics([storm ? '無保護' : state.status, `${state.downstreamHits} 次`, `${state.fastFailed} 件`, `${state.succeeded} 件`]);
        clock(`第 ${state.tick} 拍`);
      }
    },
    hashing: {
      title: '一致性雜湊與搬移量', chapter: 'ch11-consistent-hashing', chapterTitle: '一致性雜湊',
      hint: '直接點分片 A–D 就能切換上線或離線，觀察擴容或掉節點時，12 筆鍵到底有幾筆得重新搬家。',
      controls: [
        select('strategy', '路由方式', 'modulo', [['modulo', '取模 hash % N'], ['ring', '一致性雜湊環']]),
        range('vnodes', '每節點虛擬點數', 1, 8, 3, '個')
      ],
      actions: [['toggle-d', '切換分片 D'], ['reset', '重設']],
      metrics: ['上線分片', '本次搬移鍵數', '搬移比例', '最熱分片負載'],
      map: id => diagram(id, 'hashing', [
        node('client', '鍵空間', 'client'), node('router', '分片路由器', 'router'),
        ...shardNames.map((name, i) => node('shard' + i, '分片 ' + name, 'db', 'shard-' + i))
      ], [['client', 'router', 'across'], ...shardNames.map((_, i) => ['router', 'shard' + i, 'down'])]),
      start: hashingStart,
      action: hashingAction,
      render(state, config, update) {
        const {values, wire, metrics, clock, entry} = update;
        if (state.lastStrategy !== config.strategy || state.lastVnodes !== config.vnodes) {
          state.owners = assignHashOwners(state.online, config);
          state.moved = 0;
          state.lastStrategy = config.strategy;
          state.lastVnodes = config.vnodes;
          state.message = config.strategy === 'modulo'
            ? '已經切換成「取模 hash % N」。現在讓分片 D 上線或離線，看看會一口氣搬動多少比例的鍵。'
            : `已經切換成「一致性雜湊環（每節點 ${config.vnodes} 虛擬點）」。試著切換分片 D，看看需要搬移的鍵是不是只剩下新節點接手的那一小段。`;
        }
        const counts = [0, 0, 0, 0];
        state.owners.forEach(owner => { counts[owner]++; });
        const onlineCount = state.online.filter(Boolean).length;
        const hottest = Math.max(...counts);
        values('client', `${hashRingKeys.length} 筆鍵`, 'K0–K11');
        values('router', config.strategy === 'modulo' ? `hash % ${onlineCount}` : `${onlineCount * config.vnodes} 虛擬點`,
          state.changes ? `已切換 ${state.changes} 次` : '尚未擴縮容');
        state.online.forEach((online, index) => {
          values('shard' + index, online ? `${counts[index]} 鍵` : '離線',
            online ? `${Math.round(counts[index] * 100 / hashRingKeys.length)}% 負載` : '點此上線',
            !online ? 'warn' : counts[index] >= 6 ? 'warn' : 'flow', '', online);
          wire(index, !online ? 'warn' : counts[index] ? 'flow' : 'idle', false, !online);
        });
        entry('flow');
        metrics([`${onlineCount}／4`, `${state.moved} 筆`, `${Math.round(state.moved * 100 / hashRingKeys.length)}%`, `${hottest} 鍵`]);
        clock(config.strategy === 'modulo' ? '取模路由' : `雜湊環 · ${config.vnodes} vnodes`);
      }
    }
  };

  function controlHTML(control, id) {
    const key = id + '-' + control.key;
    const label = `<label for="${key}">${control.name}</label>`;
    if (control.choices) {
      return `<div class="sim-control">${label}<select id="${key}" name="${control.key}">
        ${control.choices.map(([value, text]) => `<option value="${value}"${value === control.value ? ' selected' : ''}>${text}</option>`).join('')}
      </select></div>`;
    }
    return `<div class="sim-control"><div class="sim-range-label">${label}<output for="${key}" aria-live="off"></output></div>
      <input id="${key}" type="range" name="${control.key}" min="${control.min}" max="${control.max}" value="${control.value}" step="1">
    </div>`;
  }

  function mount(panel) {
    const definition = definitions[panel.dataset.sdSimulation];
    const id = panel.id;
    const config = Object.fromEntries(definition.controls.map(control => [control.key, control.value]));
    let state = definition.start(config);
    panel.innerHTML = `
      <header class="sim-head">
        <h3 id="${id}-title">${definition.title}</h3>
        <a href="#${definition.chapter}">${definition.chapterTitle} ${icon('arrow')}</a>
      </header>
      <div class="sim-workspace">
        <div class="sim-main">
          <figure class="sim-stage">
            <div class="sim-canvas"><div class="sim-clock"></div>${definition.map(id)}</div>
            <figcaption class="sim-message" role="status"></figcaption>
          </figure>
          <div class="sim-actions" role="group" aria-label="${definition.title}操作">
            ${definition.actions.map(([action, label], index) =>
              `<button type="button" data-sim-action="${action}"${index === 0 ? ' class="sim-primary"' : ''}>
                ${index === 0 ? icon('play') : action === 'reset' ? icon('reset') : ''}<span>${label}</span></button>`).join('')}
          </div>
        </div>
        <div class="sim-sidebar">
          <div class="sim-settings" role="group" aria-label="${definition.title}參數">${definition.controls.map(control => controlHTML(control, id)).join('')}</div>
          <p class="sim-hint">${definition.hint}</p>
        </div>
      </div>
      <dl class="sim-metrics" aria-label="${definition.title}量測">
        ${definition.metrics.map(label => `<div><dt>${label}</dt><dd></dd></div>`).join('')}
      </dl>`;

    const find = selector => panel.querySelector(selector);
    const graphs = new Map([...panel.querySelectorAll('[data-sim-node]')].map(element => [element.dataset.simNode, element]));
    for (const [key, element] of graphs) {
      if (element.tagName !== 'BUTTON') continue;
      const details = element.querySelector('.sim-node-detail');
      const value = element.querySelector('.sim-node-value');
      details.id = `${id}-${key}-detail`;
      value.id = `${id}-${key}-value`;
      const label = element.querySelector('strong').textContent;
      element.setAttribute('aria-label', element.dataset.simNodeAction === 'clear' ? '清除快取' : `切換${label}`);
      element.setAttribute('aria-describedby', `${value.id} ${details.id}`);
    }
    const map = find('.sim-map');
    const paths = [...panel.querySelectorAll('[data-sim-wire]')];
    const fields = [...panel.querySelectorAll('.sim-metrics dd')];
    const status = find('.sim-message');
    const entry = find('.sim-entry-wire');
    const clock = find('.sim-clock');
    // Each route appears on demand, so its first measurable size can arrive after mount.
    const redraw = () => drawWires(map, graphs);
    new ResizeObserver(redraw).observe(map);
    const signal = (path, tone, reverse = false, cut = false) => {
      path.dataset.tone = tone;
      path.toggleAttribute('data-cut', cut);
      path.removeAttribute(reverse ? 'marker-end' : 'marker-start');
      path.setAttribute(reverse ? 'marker-start' : 'marker-end', `url(#${id}-${tone || 'idle'})`);
    };
    const view = {
      values(key, value, detail, tone = '', marks = '', pressed) {
        const element = graphs.get(key);
        element.dataset.tone = tone;
        element.querySelector('.sim-node-value').textContent = value;
        element.querySelector('.sim-node-detail').textContent = detail;
        element.querySelector('.sim-node-marks').innerHTML = marks;
        if (pressed !== undefined) element.setAttribute('aria-pressed', String(pressed));
      },
      overflow(policy) {
        const element = graphs.get('overflow');
        const rejecting = policy === 'reject';
        element.querySelector('.sim-node-label').textContent = rejecting ? '拒絕工作' : '回壓訊號';
        element.querySelector('use').setAttribute('href', rejecting ? '#sd-art-reject' : '#sd-art-pause');
        map.dataset.policy = policy;
      },
      wire(index, tone, reverse, cut) { signal(paths[index], tone, reverse, cut); },
      metrics(values) { values.forEach((value, index) => { fields[index].textContent = value; }); },
      clock(value) { clock.textContent = value; },
      entry(tone, reverse) { signal(entry, tone, reverse); }
    };
    function render() {
      definition.render(state, config, view);
      redraw();
      if (status.textContent !== state.message) status.textContent = state.message;
    }
    for (const control of definition.controls) {
      const field = find('#' + id + '-' + control.key);
      const numeric = !control.choices;
      const output = numeric ? find(`output[for="${field.id}"]`) : null;
      function apply() {
        config[control.key] = numeric ? Number(field.value) : field.value;
        if (output) {
          output.textContent = `${field.value} ${control.unit}`;
          field.setAttribute('aria-valuetext', output.textContent);
        }
        render();
      }
      field.addEventListener(numeric ? 'input' : 'change', apply);
      apply();
    }
    panel.addEventListener('click', event => {
      const button = event.target.closest('[data-sim-action], [data-sim-node-action]');
      if (!button) return;
      const action = button.dataset.simAction || button.dataset.simNodeAction;
      if (action === 'reset') state = definition.start(config, state);
      else definition.action(state, config, action);
      render();
      if (window.matchMedia('(prefers-reduced-motion: no-preference)').matches) {
        panel.querySelectorAll('svg path[data-tone="flow"], .sim-entry-wire[data-tone="flow"]').forEach(path => {
          path.animate([{opacity: .28}, {opacity: 1}], {duration: 420, easing: 'ease-out'});
        });
      }
    });
  }

  return {
    init(doc) { doc.querySelectorAll('[data-sd-simulation]').forEach(mount); },
    definitions
  };
});

/* Offline, deterministic AI system design workbenches. Values are teaching models, not hardware benchmarks. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports) module.exports=api;
  else {root.AIDesignLabs=api;api.mount(root.document);}
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const f=(key,label,value,min,max,step=1)=>({key,label,value,min,max,step});
  const fmt=(x,d=2)=>Number(x.toFixed(d)).toLocaleString('en-US',{maximumFractionDigits:d});
  const out=(key,value)=>[key,value];
  const pct=x=>fmt(100*x,1)+'%';
  const defs={
    features:{
      title:'線上特徵的讀取預算',
      prompt:'先猜一下：快取命中率提高 10 個百分點能少掉多少遠端讀取？想完再調參數驗證。',
      fields:[f('rps','請求／秒',2000,1,100000),f('features','每次請求特徵數',5,1,100),f('hit','命中率 (%)',90,0,100),f('events','事件／秒',20000,0,1000000),f('bytes','每筆事件 (bytes)',500,1,100000)],
      run({rps,features,hit,events,bytes}){
        const lookups=rps*features,miss=lookups*(100-hit)/100,gb=events*bytes*86400/1e9;
        return {metrics:[out('特徵讀取／秒',fmt(lookups,0)),out('遠端讀取／秒',fmt(miss,0)),out('每日原始事件量',fmt(gb)+' GB')],note:'這裡算出的遠端讀取指的是邏輯上的特徵查詢次數；實際發出的 RPC 數量還會受批次合併與資料配置方式影響。除了盯緊命中率，也要量測特徵的新鮮度（freshness）。',ratio:hit/100,ratioLabel:'快取命中率'};
      }
    },
    training:{
      title:'分散式訓練資源估算',
      prompt:'先試試看 70B 模型的訓練狀態能不能塞進單張 GPU，再慢慢加上 GPU，觀察理想分片下能省下多少記憶體、又要跑幾天。',
      fields:[f('params','參數量（十億）',70,1,1000),f('tokens','訓練 tokens（十億）',1000,1,20000),f('state','訓練狀態 (bytes/param)',16,2,32),f('gpus','GPU 數量',64,1,32768),f('peak','每張 GPU 峰值 (TFLOP/s)',300,10,5000),f('mfu','MFU (%)',40,1,100),f('vram','單卡可用 VRAM (GB)',80,1,300)],
      run({params,tokens,state,gpus,peak,mfu,vram}){
        const total=params*state,shard=total/gpus,flops=6*params*1e9*tokens*1e9,days=flops/(gpus*peak*1e12*mfu/100)/86400;
        return {metrics:[out('總訓練狀態',fmt(total)+' GB'),out('完全分片／GPU',fmt(shard)+' GB'),out('粗估訓練天數',fmt(days)),out('單卡剩餘狀態預算',fmt(vram-shard)+' GB')],note:shard>vram?'光訓練狀態就已經超過單卡記憶體容量，得再增加分片數或降低狀態精度。':'這裡只算了理想全分片下的訓練狀態記憶體。實務上還要把 activations、暫存的 all-gather 緩衝、通訊與 I/O 開銷、checkpoint，以及實際硬體拓撲一起算進去。',ratio:Math.min(1,shard/vram),ratioLabel:'訓練狀態占單卡預算'};
      }
    },
    kv:{
      title:'KV cache 與序列容量',
      prompt:'調整 context 長度、KV heads 數量或資料精度（dtype），看看同一張 Replica 最多能同時容納幾條完整序列。',
      fields:[f('layers','Layers',32,1,256),f('heads','KV heads',8,1,128),f('dim','Head dimension',128,1,512),f('bytes','KV bytes/element',2,1,4),f('context','每條序列 tokens',8192,128,262144,128),f('vram','Replica GPU 記憶體 (GiB)',80,1,2048),f('weights','模型權重 (GiB)',40,0,2048),f('reserve','其他保留空間 (GiB)',8,0,2048)],
      run({layers,heads,dim,bytes,context,vram,weights,reserve}){
        const per=2*layers*heads*dim*bytes,seq=per*context/2**30,free=Math.max(0,vram-weights-reserve),count=Math.floor(free/seq);
        return {metrics:[out('KV / token',fmt(per/1024)+' KiB'),out('KV / 序列',fmt(seq)+' GiB'),out('KV 可用預算',fmt(free)+' GiB'),out('理想序列上限',fmt(count,0))],note:weights+reserve>=vram?'權重與保留空間已經把記憶體吃滿，沒有預算留給 KV cache 了；先調低權重、保留量或換更大的 GPU 配置。':'這裡先假設每條序列都達到所選長度來估算；實際可用容量還會受分頁管理、共享 prefix、張量平行（TP）分片、記憶體碎片與排程策略影響。',ratio:Math.min(1,(weights+reserve+count*seq)/vram),ratioLabel:'預估 GPU 記憶體占用'};
      }
    },
    retrieval:{
      title:'檢索深度 vs. Context 預算',
      prompt:'假設相關資料分別排在第 1、3、6 名。試著找出能把這三份證據完整塞進去的最低 context 預算。',
      fields:[f('k','取回候選數 k',3,1,6),f('chunk','每份 chunk tokens',300,50,2000,50),f('budget','可用 context tokens',1000,100,12000,50),f('price','輸入價格 ($/百萬 tokens)',2,0,100,.1)],
      run({k,chunk,budget,price}){
        const relevant=[1,3,6],selected=Math.min(k,Math.floor(budget/chunk)),retrieved=relevant.filter(x=>x<=k).length,used=relevant.filter(x=>x<=selected).length,tokens=selected*chunk;
        return {metrics:[out('召回 Recall@k',pct(retrieved/3)),out('實際進入 context',selected+' 份'),out('Context evidence recall',pct(used/3)),out('Context 輸入成本','$'+fmt(tokens*price/1e6,5))],note:'預設候選排序為：1 相關、2 無關、3 相關、4 與 5 無關、6 相關，並以完整 chunk 計算再按上限截斷。實務上可用重排（rerank）、去重或摘要壓縮來提升有效召回。',ratio:used/3,ratioLabel:'已送入模型的相關資料比例'};
      }
    },
    agent:{
      title:'多步任務成功率與重試成本',
      prompt:'單步成功率 95% 看起來很高，但流程一拉長就會掉得很快。試著拉長步驟數或增加重試次數，觀察端到端成功率的變化。',
      fields:[f('p','單步成功率 (%)',95,1,100),f('steps','必要步驟數',8,1,40),f('retries','每步最多重試次數',0,0,5),f('cost','每次嘗試費用 ($)',.02,0,10,.01)],
      run({p,steps,retries,cost}){
        const chance=p/100,q=1-(1-chance)**(retries+1),success=q**steps;
        const per=Array.from({length:retries+1},(_,i)=>(1-chance)**i).reduce((a,b)=>a+b,0);
        const total=per*Array.from({length:steps},(_,i)=>q**i).reduce((a,b)=>a+b,0);
        return {metrics:[out('每步最終成功率',pct(q)),out('任務成功率',pct(success)),out('平均總嘗試次數',fmt(total)),out('每成功任務期望成本','$'+fmt(cost*total/success,4))],note:'這裡假設各步驟彼此獨立、失敗機率相同，且只要有一步失敗就立刻終止。實際上同一家供應商出事時往往會連續一起掛掉；如果步驟會帶來副作用，重試時務必沿用同一個操作意圖來確保冪等。',ratio:success,ratioLabel:'任務成功率'};
      }
    },
    eval:{
      title:'比較兩個模型的成功率',
      prompt:'把兩組的樣本數從 100 調高到 1,000，同時維持相近的成功率，觀察信賴區間怎麼跟著收窄。',
      fields:[f('n1','Baseline 樣本數',100,1,100000),f('s1','Baseline 成功數',80,0,100000),f('n2','Candidate 樣本數',100,1,100000),f('s2','Candidate 成功數',85,0,100000)],
      run({n1,s1,n2,s2}){
        if(s1>n1||s2>n2)throw new Error('成功數必須小於或等於樣本數。');
        function wilson(s,n){const p=s/n,z=1.96,d=1+z*z/n,c=(p+z*z/(2*n))/d,r=z*Math.sqrt(p*(1-p)/n+z*z/(4*n*n))/d;return [Math.max(0,c-r),Math.min(1,c+r)];}
        const a=wilson(s1,n1),b=wilson(s2,n2),delta=s2/n2-s1/n1;
        return {metrics:[out('Baseline 95% Wilson CI',pct(a[0])+'–'+pct(a[1])),out('Candidate 95% Wilson CI',pct(b[0])+'–'+pct(b[1])),out('成功率差',fmt(delta*100,1)+' pp')],note:'這裡算的是各組自己的信賴區間，還不算兩組差異的正式統計檢定。如果是同一批樣本比較兩個模型，實務上會用 paired bootstrap 或 McNemar 檢定；若是線上隨機 A/B 測試，記得先訂好檢定方法與防護指標（guardrail）。',ratio:s2/n2,ratioLabel:'Candidate 成功比例'};
      }
    },
    ranking:{
      title:'候選精排的延遲預算',
      prompt:'固定端到端的延遲上限，試著一步步增加候選數量，找出精排階段不超標的最大上限。',
      fields:[f('candidates','候選數',500,1,10000),f('per','每候選處理時間 (ms)',.2,.01,100,.01),f('parallel','並行路數',10,1,128),f('other','其他階段 (ms)',100,0,2000),f('slo','目標延遲 (ms)',150,1,2000)],
      run({candidates,per,parallel,other,slo}){
        const rank=Math.ceil(candidates/parallel)*per,total=other+rank;
        return {metrics:[out('精排估算',fmt(rank)+' ms'),out('端到端估算',fmt(total)+' ms'),out('剩餘延遲預算',fmt(slo-total)+' ms'),out('判定',total<=slo?'在預算內':'超出預算')],note:'這裡先把每個候選的工作量與並行速度簡化成固定值，還沒計入 GPU padding、網路傳輸與排隊等待；上線前仍需拿實測延遲分布來校準。',ratio:Math.min(1,total/slo),ratioLabel:'目標延遲使用比例'};
      }
    },
    capacity:{
      title:'百萬使用者容量與故障演練',
      prompt:'先算出尖峰時段需要的 replica 數，再調調看故障比例或已部署數量，觀察還剩多少可用容量。',
      fields:[f('users','日活躍用戶（千人）',1000,1,100000),f('requests','每人每日請求數',10,1,1000),f('peak','尖峰倍率',5,1,20,.5),f('input','平均輸入 tokens',1200,1,100000),f('output','平均輸出 tokens',300,1,100000),f('prefill','每 replica prefill tokens/s',30000,1,1000000),f('decode','每 replica decode tokens/s',6000,1,1000000),f('reserve','預留緩衝容量 (%)',30,0,90),f('deployed','已部署 replicas',42,1,100000),f('lost','故障 replicas (%)',0,0,100)],
      run({users,requests,peak,input,output,prefill,decode,reserve,deployed,lost}){
        const daily=users*1000*requests,rps=daily/86400*peak,pi=rps*input,de=rps*output,available=deployed-Math.ceil(deployed*lost/100),head=1-reserve/100;
        const needed=Math.max(Math.ceil(pi/(prefill*head)),Math.ceil(de/(decode*head)));
        const budget=Math.min(available*prefill*head/input,available*decode*head/output);
        return {metrics:[out('尖峰 RPS',fmt(rps)),out('Prefill / Decode tokens/s',fmt(pi,0)+' / '+fmt(de,0)),out('需要 replicas',fmt(needed,0)),out('可用 replicas',fmt(available,0)),out('估計可服務 RPS',fmt(budget)),out('需削減或轉移的 RPS',fmt(Math.max(0,rps-budget)))],note:'這是把 prefill 與 decode 拆成獨立資源的粗略估算，假設每台 replica 吞吐量相同且路由均勻。如果共用 GPU，務必要用混合 workload 實測驗證；計算可用空間時，預留容量也不能跟已經故障的 replica 重複扣抵。',ratio:Math.min(1,budget/rps),ratioLabel:'尖峰可服務比例'};
      }
    }
  };
  function evaluate(key,values){
    const def=defs[key];if(!def)throw new Error('找不到對應的實驗。');
    const input={};
    for(const field of def.fields){
      const raw=values[field.key],n=Number(raw);
      if(raw===''||raw==null||!Number.isFinite(n)||n<field.min||n>field.max||Math.abs((n-field.min)/field.step-Math.round((n-field.min)/field.step))>1e-7)throw new Error(field.label+'請輸入 '+field.min+' 到 '+field.max+' 之間的數值（步進值 '+field.step+'）。');
      input[field.key]=n;
    }
    return def.run(input);
  }
  function mount(doc){
    const el=(tag,cls,text)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
    for(const panel of doc.querySelectorAll('.ai-design-lab[data-ai-lab]')){
      const key=panel.dataset.aiLab,def=defs[key];if(!def)continue;
      const form=el('form','ai-lab-form'),fields=el('div','ai-lab-fields'),controls=el('div','ai-lab-actions'),results=el('div','ai-lab-results');
      const heading=el('h4','',def.title),prompt=el('p','ai-lab-prompt',def.prompt);
      const inputs={};
      for(const field of def.fields){
        const label=el('label','ai-lab-field'),name=el('span','',field.label),input=el('input');
        input.type='number';input.name=field.key;input.min=field.min;input.max=field.max;input.step=field.step;input.value=field.value;input.required=true;
        inputs[field.key]=input;label.append(name,input);fields.append(label);
      }
      const reset=el('button','ai-lab-reset','重設'),submit=el('button','ai-lab-submit','計算');
      reset.type='button';submit.type='submit';controls.append(submit,reset);
      const error=el('p','ai-lab-error');error.setAttribute('role','alert');error.hidden=true;
      results.setAttribute('aria-live','polite');
      form.append(fields,controls,error,results);
      panel.replaceChildren(heading,prompt,form);
      function update(){
        try{
          const values=Object.fromEntries(Object.entries(inputs).map(([k,node])=>[k,node.value]));
          const r=evaluate(key,values),grid=el('dl','ai-lab-metrics');
          for(const [label,value] of r.metrics){
            const item=el('div','ai-lab-metric');item.append(el('dt','',label),el('dd','',value));grid.append(item);
          }
          const bar=el('progress','ai-lab-meter');bar.max=1;bar.value=r.ratio;bar.setAttribute('aria-label',r.ratioLabel);
          const meterLabel=el('p','ai-lab-meter-label',r.ratioLabel+' · '+pct(r.ratio));
          results.replaceChildren(grid,meterLabel,bar,el('p','ai-lab-note',r.note));
          error.hidden=true;error.textContent='';
        }catch(e){error.textContent=e.message;error.hidden=false;results.replaceChildren();}
      }
      form.addEventListener('submit',e=>{e.preventDefault();update();});
      form.addEventListener('input',update);
      reset.addEventListener('click',()=>{for(const field of def.fields)inputs[field.key].value=field.value;update();});
      update();
    }
  }
  return {defs,evaluate,mount};
});
