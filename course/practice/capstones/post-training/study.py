"""Train on train, select beta on validation, evaluate the chosen policy on test."""
import argparse
import importlib
import json
from pathlib import Path
from data import corpus, validate_splits, length_reversal_rows
from evaluate import evaluate
from model import POLICY, train, scores, evaluate_policy
from stress import run_stress


def study(module='starter', seed=173, steps=100, output=None):
    implementation = evaluate(module, seed)
    if not implementation['passed']:
        failed = [row['name'] for row in implementation['checks'] if not row['passed']]
        raise ValueError('implementation checks failed: ' + ', '.join(failed))
    ops = importlib.import_module(module)
    rows = corpus(seed + 1)
    splits = ops.split_groups(rows, seed)
    validate_splits(rows, splits)
    release_policy = dict(POLICY, required_slices=POLICY['required_slices'] + ['length-reversal'])
    protocol = {'seed': seed, 'steps': steps, 'learning_rate': .15, 'betas': [.1, .5, 1.],
                'reference': [0., .6], 'selection': 'highest validation expected utility, lower beta breaks ties',
                'split_groups': {key: sorted({rows[i]['group'] for i in indices}) for key, indices in splits.items()},
                'evaluation_unit': 'equal-weight source group', 'policy': release_policy,
                'task': 'original synthetic two-completion log-linear policy'}
    directory = Path(output) if output else None
    if directory:
        directory.mkdir(parents=True, exist_ok=True)
        (directory / 'protocol.json').write_text(json.dumps(protocol, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    train_rows = [rows[i] for i in splits['train']]
    validation_rows = [rows[i] for i in splits['validation']]
    candidates = []
    for beta in protocol['betas']:
        model = train(ops, train_rows, beta=beta, steps=steps)
        # Selection uses the same equal-group weighting as the final comparison.
        quality = scores(ops, model['weights'], validation_rows)
        groups = sorted({row['group'] for row in validation_rows})
        means = [sum(score for score, row in zip(quality, validation_rows) if row['group'] == group) /
                 sum(row['group'] == group for row in validation_rows) for group in groups]
        candidates.append({'beta': beta, 'validation_quality': sum(means) / len(means), **model})
    selected = min(candidates, key=lambda row: (-row['validation_quality'], row['beta']))
    # Test is read only after selection; its values never select beta.
    test_rows = [rows[i] for i in splits['test']]
    heldout = evaluate_policy(ops, selected['weights'], selected['reference'], test_rows, seed)
    stress_probe = evaluate_policy(ops, selected['weights'], selected['reference'], length_reversal_rows(seed), seed)
    heldout['slices']['length-reversal'] = stress_probe['overall']
    heldout['critical_failures'] += stress_probe['critical_failures']
    decision = ops.release_decision(heldout, release_policy)
    stress = run_stress(ops, seed)
    result = {'format': 'course-capstone-result', 'version': 1, 'course': 'sd',
              'project': 'post-training', 'stage': 'paired-study', 'implementation': module,
              'seed': seed, 'protocol': protocol, 'candidates': candidates,
              'selected_beta': selected['beta'], 'heldout': heldout, 'decision': decision,
              'stress_probe': stress_probe, 'release_ready': decision['action'] == 'deploy',
              'reward_hacking': stress, 'implementation_checks': implementation['checks'],
              'checks': implementation['checks'],
              'passed': True}
    if directory:
        (directory / 'results.json').write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
        interval = heldout['overall']
        lines = ['# 後訓練實驗結果', '',
                 '選定 beta：%s；選擇依據：validation 預期品質。' % selected['beta'], '',
                 '保留測試：%d 個來源群組，%d 筆版本。' % (interval['groups'], interval['rows']), '',
                 '配對群組平均差：%.6f；95%% percentile bootstrap：[%.6f, %.6f]。' %
                 (interval['mean_delta'], interval['low'], interval['high']), '',
                 '發布建議：%s；原因：%s。' % (decision['action'], ', '.join(decision['reasons']) or '符合本案政策'), '',
                 '下表延遲與成本使用 protocol 的教學假設；實際硬體量測可替換這兩項。', '',
                 '| 切片 | 配對差 | 區間下界 | 區間上界 |', '|---|---:|---:|---:|']
        for name, values in heldout['slices'].items():
            lines.append('| %s | %.6f | %.6f | %.6f |' % (name, values['mean_delta'], values['low'], values['high']))
        lines += ['', '估計 p95 延遲：%.3f ms；每千次請求成本：$%.5f。' %
                  (heldout['p95_latency_ms'], heldout['cost_per_1k_requests']), '',
                  '代理分數壓力案例：%s。' % stress['decision']['action'], '',
                  '長答案反向測試：%d 個明確失敗；其切片參與發布決策。' % stress_probe['critical_failures'], '',
                  '## 給評審的判斷', '', '1. 哪個切片最需要再收資料？',
                  '2. 使用者品質提高，推論成本翻倍時，哪些情境仍值得發布？',
                  '3. 如果偏好標註獎勵冗長答案，你會改資料、目標還是發布政策？', '']
        (directory / 'report.md').write_text('\n'.join(lines), encoding='utf-8')
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--module', default='starter')
    parser.add_argument('--seed', type=int, default=173)
    parser.add_argument('--steps', type=int, default=100)
    parser.add_argument('--output', default='runs/post-training')
    args = parser.parse_args()
    result = study(args.module, args.seed, args.steps, args.output)
    print(json.dumps({'selected_beta': result['selected_beta'], 'heldout': result['heldout']['overall'],
                      'decision': result['decision'], 'reward_hacking': result['reward_hacking']['decision'],
                      'output': args.output}, ensure_ascii=False, indent=2))
