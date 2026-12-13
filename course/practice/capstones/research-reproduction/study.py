"""Run a preregistered 2x2 paired experiment. Test evaluation is in finalize.py."""
import argparse,copy,importlib,json,math,time
from datetime import datetime,timezone
from pathlib import Path
import torch
from data import corpus,validate_splits,tensor
from model import Model
from checks import CHECKS

CONFIGS=[{'id':p+'-'+w,'placement':p,'warmup':w=='warmup'} for p in ['pre','post'] for w in ['constant','warmup']]


def protocol(seeds,steps,learning_rate,depth,scale,data_seed=2026,split_seed=97):
    return {'question':'Does moving LayerNorm before residual branches improve early optimization at a fixed learning rate?',
            'paper':'Xiong et al., ICML 2020, On Layer Normalization in the Transformer Architecture',
            'task':'original 16-token synthetic causal sequence prediction',
            'primary_metric':'mean final validation cross entropy across paired seeds',
            'seeds':list(seeds),'steps':steps,'learning_rate':learning_rate,'depth':depth,'width':16,'batch_size':12,
            'data_seed':data_seed,'split_seed':split_seed,'sampling_seed_offset':10000,'residual_scale':scale,
            'warmup_steps':max(1,steps//4),'configs':copy.deepcopy(CONFIGS),
            'selection_rule':'exclude any configuration with failed or missing seeds; lowest mean final validation loss; lexical id breaks ties',
            'failure_policy':'retain every failed run and report per-configuration failure rates; selected configuration must complete all seeds before held-out confirmation',
            'training_tokens_per_run':steps*12*12,'test_policy':'finalize selected configuration after study selection'}


def loss(model,x,y):
    return torch.nn.functional.cross_entropy(model(x).reshape(-1,16),y.reshape(-1))


def train_one(ops,p,configuration,seed,rows,splits):
    curves=[];started=time.perf_counter();first_gradient=None;first_batch=None
    completed_steps=0;attempted_steps=0;step=0;error=None;model=None
    try:
        torch.manual_seed(seed)
        model=Model(ops,configuration['placement'],p['width'],p['depth'],p['residual_scale'])
        optimizer=torch.optim.AdamW(model.parameters(),lr=p['learning_rate'],weight_decay=.01)
        train_x,train_y=tensor(rows,splits['train']);val_x,val_y=tensor(rows,splits['validation'])
        sampler=torch.Generator().manual_seed(seed+p['sampling_seed_offset'])
        for step in range(p['steps']+1):
            if step==0 or step%max(1,p['steps']//6)==0 or step==p['steps']:
                with torch.no_grad():validation=float(loss(model,val_x,val_y))
                if not math.isfinite(validation):raise FloatingPointError('Nonfinite validation loss')
                curves.append({'step':step,'validation_loss':validation})
            if step==p['steps']:break
            indices=torch.randint(len(train_x),(p['batch_size'],),generator=sampler)
            if first_batch is None:first_batch=indices.tolist()
            multiplier=min(1.,(step+1)/p['warmup_steps']) if configuration['warmup'] else 1.
            for group in optimizer.param_groups:group['lr']=p['learning_rate']*multiplier
            optimizer.zero_grad();attempted_steps+=1
            objective=loss(model,train_x[indices],train_y[indices])
            if not math.isfinite(float(objective)):raise FloatingPointError('Nonfinite training loss')
            objective.backward()
            gradient=math.sqrt(sum(float((parameter.grad**2).sum()) for parameter in model.parameters()))
            if not math.isfinite(gradient):raise FloatingPointError('Nonfinite gradient norm')
            if first_gradient is None:first_gradient=gradient
            optimizer.step();completed_steps+=1
    except Exception as exception:
        error={'failed_step':step,'error_type':type(exception).__name__,'error':str(exception)}
    result={'seed':seed,'config':configuration['id'],'status':'failed' if error else 'completed',
            'validation_loss':None if error else curves[-1]['validation_loss'],
            'initial_validation_loss':curves[0]['validation_loss'] if curves else None,
            'initial_gradient_norm':first_gradient,'elapsed_seconds':time.perf_counter()-started,
            'training_tokens':attempted_steps*p['batch_size']*12,'completed_steps':completed_steps,
            'first_batch_indices':first_batch,'curve':curves}
    if error:result.update(error)
    return (None if error else model),result


def select(results,seeds=None):
    names=sorted({r['config'] for r in results})
    required=set(seeds) if seeds is not None else {r['seed'] for r in results}
    eligible=[]
    for name in names:
        rows=[r for r in results if r['config']==name]
        if len(rows)==len(required) and {r['seed'] for r in rows}==required and all(
                r.get('status','completed')=='completed' and r['validation_loss'] is not None and
                math.isfinite(r['validation_loss']) for r in rows):
            eligible.append((sum(r['validation_loss'] for r in rows)/len(rows),name))
    return min(eligible)[1] if eligible else None


def markdown(report):
    p=report['protocol'];lines=['# LayerNorm 位置與 warmup：實驗結果','',
        '本次任務：'+p['task']+'。配置在訓練前寫入 protocol.json。','',
        '| 配置 | Seed | 狀態 | 初始 validation loss | 最終 validation loss | 初始梯度 L2 | 訓練 tokens |',
        '|---|---:|---|---:|---:|---:|---:|']
    number=lambda value:'—' if value is None else f'{value:.6f}'
    for r in report['results']:
        status='完成' if r['status']=='completed' else '失敗於 step '+str(r['failed_step'])
        lines.append('| '+r['config']+' | '+str(r['seed'])+' | '+status+' | '+
                     ' | '.join(number(r[name]) for name in ['initial_validation_loss','validation_loss','initial_gradient_norm'])+
                     ' | '+str(r['training_tokens'])+' |')
    lines+=['','## 失敗率','']
    for name,rate in report['metrics']['failure_rates'].items():
        lines.append('- '+name+': '+str(rate['failed'])+'/'+str(rate['attempted'])+f"，{rate['rate']:.1%}。")
    for r in report['results']:
        if r['status']=='failed':lines.append('- '+r['config']+' / seed '+str(r['seed'])+' / step '+str(r['failed_step'])+': '+r['error_type']+' — '+r['error'])
    lines+=['','## 配對比較','正差值表示前一個 baseline 的 loss 較高，後一個 candidate 較好。','']
    for name,v in report['comparisons'].items():
        if v.get('available',True):
            lines.append('- '+name+': '+f"mean Δ={v['mean_delta']:.6f}，95% percentile bootstrap [{v['low']:.6f}, {v['high']:.6f}]，{v['pairs']} 個配對 seeds。")
        else:lines.append('- '+name+': '+v['reason']+'；完整配對 '+str(v['pairs'])+'，缺少 seeds '+str(v['missing_seeds'])+'。')
    chosen='**'+report['selected']+'**' if report['selected'] else '沒有完成全部 seeds 的配置'
    lines+=['','依預先指定規則選擇：'+chosen+'。','',
            '## 解讀練習','從四格實驗比較 warmup 的影響是否依 normalization 位置改變。先看個別 seed 與初始梯度，再解釋平均差。',
            '若區間跨過零，增加獨立 seeds 或縮小假說適用條件；若一個方案較慢卻達到較低 loss，按等 tokens 與等牆鐘時間各比較一次。',
            '閱讀 exemplar.md 的完成範例，將你這次產生的數字、反例與下一步實驗填入自己的論證。']
    return '\n'.join(lines)+'\n'


def curve_svg(results):
    colors={'pre-constant':'#1d7a62','pre-warmup':'#498bd4','post-constant':'#be5a42','post-warmup':'#975cb9'}
    points=[point for r in results for point in r['curve']]
    if not points:
        return '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="160"><text x="30" y="70" font-family="sans-serif">No finite validation points. Read report.md for each failed run.</text></svg>'
    max_step=max(1,max(point['step'] for point in points))
    low=min(point['validation_loss'] for point in points);high=max(point['validation_loss'] for point in points)
    span=max(high-low,.01)
    lines=['<svg xmlns="http://www.w3.org/2000/svg" width="800" height="430" viewBox="0 0 800 430">','<rect width="800" height="430" fill="white"/>','<text x="70" y="24" font-family="sans-serif" font-size="18">Validation loss by step; one curve per seed</text>','<path d="M70 45V350H770" fill="none" stroke="#444"/>']
    for r in results:
        points=' '.join(f"{70+700*p['step']/max_step:.2f},{350-290*(p['validation_loss']-low)/span:.2f}" for p in r['curve'])
        lines.append('<polyline points="'+points+'" fill="none" stroke="'+colors[r['config']]+'" opacity="0.65"/>')
    for i,(name,color) in enumerate(colors.items()):
        lines.append(f'<text x="{70+i*180}" y="398" fill="{color}" font-family="sans-serif" font-size="14">{name}</text>')
    lines += [f'<text x="12" y="60" font-family="sans-serif">{high:.2f}</text>',f'<text x="12" y="350" font-family="sans-serif">{low:.2f}</text>',f'<text x="70" y="374" font-family="sans-serif">0</text>',f'<text x="735" y="374" font-family="sans-serif">{max_step}</text>','</svg>']
    return '\n'.join(lines)


def run(module,seeds,steps,output,learning_rate=.008,depth=4,scale=1.,data_seed=2026,split_seed=97):
    if len(seeds)<3 or len(set(seeds))!=len(seeds):raise ValueError('At least three unique paired seeds')
    if steps<4:raise ValueError('At least four steps for a warmup comparison')
    torch.set_num_threads(1);ops=importlib.import_module(module);out=Path(output)
    for _,check in CHECKS:check(ops,seeds[0])
    out.mkdir(parents=True,exist_ok=True)
    if (out/'protocol.json').exists():raise FileExistsError('Use a new output directory for a new study')
    p=protocol(seeds,steps,learning_rate,depth,scale,data_seed,split_seed)
    (out/'protocol.json').write_text(json.dumps(p,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    rows=corpus(p['data_seed']);splits=ops.split_groups(rows,p['split_seed']);validate_splits(rows,splits)
    results=[]
    for seed in seeds:
        for configuration in p['configs']:
            model,result=train_one(ops,p,configuration,seed,rows,splits)
            results.append(result)
            if model is not None:torch.save(model.state_dict(),out/(configuration['id']+'-'+str(seed)+'.pt'))
    comparisons={}
    pairs=[('post-constant','pre-constant'),('post-warmup','pre-warmup'),('post-constant','post-warmup'),('pre-constant','pre-warmup')]
    for base,candidate in pairs:
        left={r['seed']:r['validation_loss'] for r in results if r['config']==base and r['status']=='completed'}
        right={r['seed']:r['validation_loss'] for r in results if r['config']==candidate and r['status']=='completed'}
        complete=[seed for seed in seeds if seed in left and seed in right]
        if len(complete)==len(seeds):
            comparisons[base+' -> '+candidate]=dict(ops.paired_interval([left[s] for s in seeds],[right[s] for s in seeds]),available=True)
        else:
            comparisons[base+' -> '+candidate]={'available':False,'pairs':len(complete),
                'missing_seeds':[seed for seed in seeds if seed not in complete],
                'reason':'保留失敗 seeds 的比較；先比較失敗率，完整配對後再估計 loss 差'}
    failure_rates={configuration['id']:{'failed':sum(r['status']=='failed' for r in results if r['config']==configuration['id']),
                                       'attempted':len(seeds)} for configuration in p['configs']}
    for rate in failure_rates.values():rate['rate']=rate['failed']/rate['attempted']
    failed=sum(r['status']=='failed' for r in results)
    selected=select(results,seeds)
    checks=[{'name':'group-disjoint train/validation/test','passed':True},
            {'name':'matched seed batches and recorded training budgets','passed':all(len({tuple(r['first_batch_indices']) for r in results if r['seed']==s and r['first_batch_indices'] is not None})<=1 for s in seeds) and all(r['training_tokens']==p['training_tokens_per_run'] if r['status']=='completed' else 0<=r['training_tokens']<=p['training_tokens_per_run'] for r in results)},
            {'name':'all four placement/warmup cells executed','passed':len(results)==4*len(seeds)},
            {'name':'test data not evaluated during selection','passed':all('test_loss' not in r for r in results)},
            {'name':'finite measurements and failed pairs retained','passed':all(math.isfinite(r['validation_loss']) if r['status']=='completed' else r['validation_loss'] is None and bool(r['error_type']) for r in results) and all(all(math.isfinite(c[k]) for k in ['mean_delta','low','high']) if c.get('available',True) else bool(c['missing_seeds']) for c in comparisons.values())},
            {'name':'selected configuration completed every paired seed','passed':selected is not None}]
    report={'format':'course-capstone-result','version':1,'course':'sd','project':'research-reproduction','stage':'paired-study',
            'implementation':module,'seed':seeds[0],'generatedAt':datetime.now(timezone.utc).isoformat(),
            'checks':checks,'passed':all(c['passed'] for c in checks),'protocol':p,'results':results,'comparisons':comparisons,
            'selected':selected,'splits':splits,'metrics':{'runs':len(results),'seeds':seeds,
            'completed_runs':len(results)-failed,'failed_runs':failed,'failure_rates':failure_rates,
            'training_tokens':sum(r['training_tokens'] for r in results)}}
    (out/'results.json').write_text(json.dumps(report,ensure_ascii=False,indent=2,allow_nan=False)+'\n',encoding='utf-8')
    (out/'report.md').write_text(markdown(report),encoding='utf-8')
    (out/'curves.svg').write_text(curve_svg(results),encoding='utf-8')
    return report


if __name__=='__main__':
    a=argparse.ArgumentParser();a.add_argument('--module',default='starter');a.add_argument('--seeds',type=int,nargs='+',default=[11,23,37,53,71]);a.add_argument('--steps',type=int,default=60);a.add_argument('--learning-rate',type=float,default=.008);a.add_argument('--depth',type=int,default=4);a.add_argument('--residual-scale',type=float,default=1.);a.add_argument('--data-seed',type=int,default=2026);a.add_argument('--split-seed',type=int,default=97);a.add_argument('--output',required=True);args=a.parse_args()
    r=run(args.module,args.seeds,args.steps,args.output,args.learning_rate,args.depth,args.residual_scale,args.data_seed,args.split_seed)
    print(json.dumps({'passed':r['passed'],'selected':r['selected'],'metrics':r['metrics'],'comparisons':r['comparisons']},ensure_ascii=False,indent=2))
    raise SystemExit(0 if r['passed'] else 1)
