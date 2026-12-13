/* Evidence derives from actual attempts, current artifacts and imported runs. */
(function (root, factory) {
  const api = factory(typeof module === 'object' && module.exports ? require('./engineering-path.js') : root.EngineeringReview);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.TrainingEvidence = api;
})(typeof globalThis === 'undefined' ? null : globalThis, function (review) {
  'use strict';
  const DAY = 86400000;
  function retention(training, now = Date.now()) {
    const questions = new Map();
    for (const event of training?.history || []) {
      if (!event.id || !Number.isFinite(event.when) || event.when > now) continue;
      if (!questions.has(event.id)) questions.set(event.id, []);
      questions.get(event.id).push(event);
    }
    function window(days) {
      const result = {days, eligible: 0, tested: 0, passed: 0, due: []};
      for (const [id, events] of questions) {
        const ordered = events.slice().sort((a, b) => a.when - b.when);
        const first = ordered.find(e => e.correct && !e.assisted);
        if (!first || now - first.when < days * DAY) continue;
        result.eligible++;
        let previous = first, measured = null;
        for (const event of ordered.filter(e => e.when > first.when)) {
          if (event.when - previous.when >= days * DAY) measured = event;
          previous = event;
        }
        if (measured) {
          result.tested++;
          if (measured.correct && !measured.assisted) result.passed++;
        }
        if (now - previous.when >= days * DAY) result.due.push(id);
      }
      return result;
    }
    const skills = new Map();
    for (const [id, events] of questions) {
      const last = events.slice().sort((a, b) => a.when - b.when).at(-1);
      if (!last?.correct || last.assisted || !last.skill) continue;
      if (!skills.has(last.skill)) skills.set(last.skill, new Set());
      skills.get(last.skill).add(id);
    }
    return {week: window(7), month: window(28), transferredSkills: [...skills.values()].filter(ids => ids.size >= 2).length};
  }
  const reportStages = {
    'mixed-systems': ['evaluation'],
    'autograd-engine': ['gradients', 'training'],
    'research-stack': ['primitives', 'training', 'distributed', 'kernel'],
    'inference-engine': ['serving'],
    'parallel-training': ['distributed', 'training-recovery'],
    'reliable-worker': ['evaluation'],
    'principal-strategy': ['decision-models'],
    'research-reproduction': ['protocol-implementation', 'paired-study', 'heldout-test'],
    'post-training': ['implementation', 'paired-study']
  };
  // Required names follow each project's report-producing evaluator.
  const requiredChecks = {
    "mixed-systems": {
      "evaluation": [
        "budget_route",
        "reservation_profit",
        "admit_events",
        "dynamic_connections"
      ]
    },
    "autograd-engine": {
      "gradients": [
        "shared-DAG and accumulation",
        "broadcast finite differences",
        "vector/matrix/batch matmul VJP",
        "reshape and reduction finite differences",
        "large-logit stable loss",
        "power/division/ReLU finite differences",
        "PyTorch end-to-end gradient parity",
        "deep graph, constants and VJP contract"
      ],
      "training": [
        "runner-owned nonlinear task and independent loss oracle",
        "held-out loss decreased",
        "held-out accuracy >= 0.80"
      ]
    },
    "research-stack": {
      "primitives": [
        "source groups and leakage",
        "BPE and UTF-8",
        "LayerNorm values and gradients",
        "causal attention and gradients",
        "masked token mean",
        "AdamW multi-step parity",
        "uneven DDP weighting",
        "cached decoder parity"
      ],
      "training": [
        "held-out validation improves"
      ],
      "distributed": [
        "DDP gradients equal global token mean"
      ],
      "kernel": [
        "strided row 1, scale 0.0",
        "strided row 1, scale 1.0",
        "strided row 1, scale 100.0",
        "strided row 31, scale 0.0",
        "strided row 31, scale 1.0",
        "strided row 31, scale 100.0",
        "strided row 129, scale 0.0",
        "strided row 129, scale 1.0",
        "strided row 129, scale 100.0",
        "strided row 1003, scale 0.0",
        "strided row 1003, scale 1.0",
        "strided row 1003, scale 100.0"
      ]
    },
    "inference-engine": {
      "serving": [
        "logical pages and tenant isolation",
        "ragged cache attention equals full causal model",
        "continuous arrivals and output parity",
        "EOS cancellation admission and block recovery",
        "allocation failure preserves live request"
      ]
    },
    "parallel-training": {
      "distributed": [
        "tensor-parallel forward and backward",
        "pipeline uneven microbatch gradients",
        "expert forward backward and optimizer",
        "uneven-token data-parallel gradients",
        "topology communication memory and bubbles"
      ],
      "training-recovery": [
        "all ranks have identical updated parameters",
        "parameters match independent full-batch optimizer",
        "momentum matches independent full-batch optimizer"
      ]
    },
    "reliable-worker": {
      "evaluation": [
        "tenant-scoped idempotency",
        "expired lease fencing",
        "backoff and dead-letter",
        "real worker crash and restart",
        "three competing processes",
        "HTTP roundtrip and conflict"
      ]
    },
    "principal-strategy": {
      "decision-models": [
        "discounted quarterly value",
        "budget/capacity/dependency portfolio",
        "unordered CDC and tombstones",
        "all cutover gate combinations",
        "rollback versus roll-forward",
        "paired-window error-budget action",
        "process crash and durable CDC cursor"
      ]
    },
    "research-reproduction": {
      "protocol-implementation": [
        "source-group split and leakage rejection",
        "normalization placement forward and backward",
        "paired uncertainty and mismatched-pair control",
        "causal model excludes future tokens"
      ],
      "paired-study": [
        "group-disjoint train/validation/test",
        "matched seed batches and recorded training budgets",
        "all four placement/warmup cells executed",
        "test data not evaluated during selection",
        "finite measurements and failed pairs retained",
        "selected configuration completed every paired seed"
      ],
      "heldout-test": [
        "frozen validation selection retained",
        "reserved test evaluated for selected configuration"
      ]
    },
    "post-training": {
      "implementation": [
        "stable logits against decimal oracle",
        "response-only summed log probability",
        "DPO objective and finite-difference derivatives",
        "source-group split and leakage rejection",
        "paired group bootstrap and duplicate-source control",
        "quality/slice/latency/cost release decisions",
        "actual parameter update and frozen reference",
        "reward-hacking counterexample"
      ],
      "paired-study": [
        "stable logits against decimal oracle",
        "response-only summed log probability",
        "DPO objective and finite-difference derivatives",
        "source-group split and leakage rejection",
        "paired group bootstrap and duplicate-source control",
        "quality/slice/latency/cost release decisions",
        "actual parameter update and frozen reference",
        "reward-hacking counterexample"
      ]
    }
  };
  const stageLabels = {evaluation:'實作驗收',gradients:'梯度',training:'訓練與續跑',primitives:'核心實作',distributed:'多程序訓練',kernel:'GPU 實測',serving:'推論生命週期','training-recovery':'訓練復原','decision-models':'投資決策模型','protocol-implementation':'研究協定','paired-study':'配對實驗','heldout-test':'保留集驗收',implementation:'實作驗收'};
  const stepStages = {
    'autograd-engine': {graph:['gradients'],gradients:['gradients'],training:['training']},
    'research-stack': {primitives:['primitives'],training:['training'],distribution:['distributed'],gpu:['kernel']},
    'research-reproduction': {hypothesis:[],protocol:['protocol-implementation'],'paired-study':['paired-study'],ablation:['paired-study']},
    'principal-strategy': {strategy:[],investment:['decision-models'],migration:['decision-models'],governance:[],incident:[],adoption:[]},
    'parallel-training': {tensor:['distributed'],pipeline:['distributed'],experts:['distributed'],topology:['distributed'],recovery:['training-recovery']}
  };
  function reportStatus(project, reports, required = reportStages[project] || [], now = Date.now()) {
    return required.map(stage => {
      const candidates = (reports || []).filter(r => r.project === project && (r.stage || 'evaluation') === stage && !['starter','reference','eager'].includes(r.implementation));
      // Exported report order is retained for old files without generatedAt.
      const valid = candidates.filter(r => !(Date.parse(r.generatedAt) > now));
      const latest = valid.map((r, index) => ({r, index})).sort((a,b) => (Date.parse(a.r.generatedAt)||0)-(Date.parse(b.r.generatedAt)||0) || a.index-b.index).at(-1)?.r;
      let passed = !!latest?.passed && !!latest.checks?.length && latest.checks.every(c => c.passed);
      let named = requiredChecks[project]?.[stage] || [];
      // Earlier GPU exports used four large-logit strided cases before scale labels were added.
      if (project === 'research-stack' && stage === 'kernel' && latest && !latest.metrics?.device_type && latest.checks.every(c => /^strided row (1|31|129|1003)$/.test(c.name))) named = [1,31,129,1003].map(n => 'strided row '+n);
      const missing = named.filter(name => !latest?.checks?.some(c => c.name === name && c.passed));
      passed = passed && missing.length === 0;
      if (stage === 'kernel' && latest) {
        const m = latest.metrics || {};
        passed = passed && (m.device_type === 'cuda' || (typeof m.device === 'string' && !/cpu/i.test(m.device) && ['kernel_learner','kernel_cuda_learner'].includes(m.backend))) && Number(m.custom_ms) > 0 && Number(m.native_ms) > 0;
      }
      return {stage, label:stageLabels[stage] || stage, passed, missing, attempted:!!latest, future:!latest && candidates.some(r => Date.parse(r.generatedAt) > now), report:latest};
    });
  }
  function stageEvidence(goal, data, lookup, classify, reports, now = Date.now()) {
    const stage = data.stages(goal.role)[goal.level], units = [], seen = new Set();
    for (const task of stage.tasks) {
      const steps = task.step ? [{id:task.step,title:task.label}] : data.projectSteps[task.course]?.[task.project] || [];
      for (const step of steps) {
        const key = task.course+'/'+task.project+'/'+step.id;
        if (seen.has(key)) continue;
        seen.add(key);
        const unit = {...task,step:step.id,label:step.title}, row = lookup(unit), classified = classify(row,unit), assessment = review.reviewEvidence(row);
        const status = classified.kind==='reviewed'&&!assessment.ready?{...classified,kind:'submitted',label:'待補逐項評審',needsRubric:true}:classified;
        const revisited = !!row?.completedAt && (row.revisits || []).some(r => r.at >= row.completedAt + 7*DAY && r.at <= now && r.text?.trim());
        units.push({...unit,status,revisited});
      }
    }
    const projects = [...new Map(stage.tasks.filter(t => t.project.startsWith('capstone-')).map(t => [t.course+'/'+t.project,t])).values()];
    const tests = projects.flatMap(task => {
      const project = task.project.slice(9), related = stage.tasks.filter(t => t.course === task.course && t.project === task.project);
      const required = [...new Set(related.flatMap(t => t.step && stepStages[project]?.[t.step] !== undefined ? stepStages[project][t.step] : reportStages[project] || []))];
      return reportStatus(project, reports[task.course], required, now).map(result => ({...result,course:task.course,project:task.project}));
    });
    const reviewed = units.filter(u => u.status.kind === 'reviewed').length;
    const submitted = units.filter(u => ['submitted','reviewed','revise'].includes(u.status.kind)).length;
    const revisited=units.filter(u => u.revisited).length,ready=units.length > 0 && reviewed === units.length && tests.every(t => t.passed);
    return {units,tests,total:units.length,submitted,reviewed,revisited,testsPassed:tests.filter(t => t.passed).length,ready,retainedReady:ready&&revisited===units.length};
  }
  function brief(goal, data, evidence) {
    const stage = data.stages(goal.role)[goal.level];
    const lines = ['# '+data.levels[goal.level]+' 階段任務', '', stage.title, '', stage.scope, '', '## 交付', ''];
    for (const unit of evidence.units) lines.push('- '+unit.label+'（'+unit.course+'/'+unit.project+'/'+unit.step+'）：'+unit.status.label);
    lines.push('', '## 評審問題', '');
    for (const criterion of stage.criteria) lines.push('- '+criterion);
    if (evidence.tests.length) {
      lines.push('', '## 實作測試', '', '用自己的實作執行專案的 --report 命令，將 JSON 匯入「我的進展」。', '');
      for (const test of evidence.tests) {
        lines.push('- '+test.project+' / '+test.label+'：'+(test.passed?'通過':test.future?'檢查報告日期':test.attempted?'需修正':'待執行'));
        const missing = (test.missing || []).filter(name => !(test.report?.checks || []).some(check => check.name === name));
        if (test.attempted && missing.length) lines.push('', '  缺少 '+missing.length+' 項測試：', '', ...missing.map(name => '  - '+name), '');
      }
    }
    lines.push('', '## 隔週重做', '', '七天後換一組輸入或需求，閉卷解釋失敗條件與取捨，再更新作品的「隔週回顧」。', '');
    return lines.join('\n');
  }
  return {DAY,retention,reportStages,requiredChecks,reportStatus,stageEvidence,brief};
});
