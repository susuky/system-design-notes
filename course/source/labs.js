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
