"""Independent small-case oracles, intentionally not imported from reference.py."""
import itertools
import math
import random


def portfolio_oracle(projects, budget, capacity, rate):
    valid=[]
    for bits in itertools.product((False,True), repeat=len(projects)):
        chosen=[p for p,b in zip(projects,bits) if b]
        ids=sorted(p['id'] for p in chosen)
        if sum(p['cost'] for p in chosen)>budget:continue
        if any(sum(p['effort'][q] for p in chosen)>capacity[q] for q in range(len(capacity))):continue
        if any(set(p.get('depends',[]))-set(ids) for p in chosen):continue
        groups=[p['exclusive'] for p in chosen if p.get('exclusive')]
        if len(set(groups))!=len(groups):continue
        value=0.0
        for p in chosen:
            value-=p['cost']
            discount=1.0
            for b in p['benefits']:
                discount*=1+rate
                value+=b/discount
        valid.append((value,ids))
    value=max(v for v,_ in valid)
    return min(ids for v,ids in valid if math.isclose(v,value,abs_tol=1e-9))


def check_npv(api,rng):
    for _ in range(120):
        cost=rng.randrange(100);flows=[rng.randrange(-30,80) for _ in range(8)];rate=rng.choice([0,0.025,0.08])
        pv=-cost;factor=1
        for x in flows:factor*=1+rate;pv+=x/factor
        assert math.isclose(api.npv(cost,flows,rate),pv,abs_tol=1e-8)
    assert api.npv(10,[],.1)==-10


def check_portfolios(api,rng):
    for trial in range(140):
        n=rng.randrange(3,9);projects=[]
        for i in range(n):
            projects.append({'id':str(i),'cost':rng.randrange(1,30),'benefits':[rng.randrange(-3,25) for _ in range(4)],'effort':[rng.randrange(3) for _ in range(4)],'depends':[str(i-1)] if i and rng.random()<.3 else [],'exclusive':'choice' if i in (1,2) else ''})
        cap=[rng.randrange(2,7) for _ in range(4)];budget=rng.randrange(10,65);rate=.025
        got=api.select_portfolio(projects,budget,cap,rate)
        assert got==portfolio_oracle(projects,budget,cap,rate),(trial,got)
    p=[{'id':'loss','cost':10,'benefits':[0],'effort':[0],'depends':[]}]
    assert api.select_portfolio(p,100,[1],0)==[]


def check_cdc(api,rng):
    for trial in range(100):
        events=[]
        for tenant in ['a','b']:
            for order in range(8):
                for version in range(1,4):
                    events.append({'tenant':tenant,'id':order,'version':version,'amount':rng.randrange(1,100),'deleted':version==3 and order%3==0})
        expected={}
        for e in events:
            k=(e['tenant'],e['id'])
            if k not in expected or e['version']>expected[k]['version']:expected[k]=dict(e)
        shuffled=events+[dict(e) for e in events[:12]];rng.shuffle(shuffled);target={}
        for e in shuffled:api.apply_change(target,e)
        assert target==expected,(trial,target)
    e={'tenant':'a','id':1,'version':2,'amount':9,'deleted':False};target={}
    assert api.apply_change(target,e)=='applied'
    assert api.apply_change(target,dict(e))=='duplicate'
    assert api.apply_change(target,{**e,'version':1})=='stale'
    try:api.apply_change(target,{**e,'amount':11})
    except ValueError:pass
    else:raise AssertionError('conflicting same-version payload was accepted')


def check_gates(api,rng):
    keys=['cdc_lag','mismatches','pending_outbox','unowned_consumers','source_fenced','remaining_budget']
    for flags in itertools.product((False,True),repeat=6):
        metrics={keys[i]:(int(flags[i]) if i<4 else (not flags[i] if i==4 else 0 if flags[i] else 100)) for i in range(6)}
        assert api.cutover_blockers(metrics)==[key for key,bad in zip(keys,flags) if bad]


def check_rollback(api,rng):
    for writes,lag,accepts in itertools.product([False,True],[0,1,15],[False,True]):
        expected='roll-forward' if not accepts else 'replay-first' if writes and lag else 'route-back'
        assert api.rollback_mode(writes,lag,accepts)==expected


def check_burn(api,rng):
    for slo in [.99,.999]:
        total=1_000_000;allowed=total*(1-slo)
        for burns in itertools.product([0,5.9,6,14.3,14.4,20],repeat=2):
            w={key:{'total':total,'bad':0} for key in ['30d','1h','5m','6h','30m']}
            for key,b in zip(['1h','5m'],burns):w[key]['bad']=b*allowed
            expected='page-and-halt' if min(burns)>=14.4 else 'proceed'
            assert api.release_action(slo,w)==expected
        w={key:{'total':total,'bad':6*allowed} for key in ['1h','5m','6h','30m']};w['30d']={'total':total,'bad':0}
        assert api.release_action(slo,w)=='ticket-and-slow'
        w['30d']['bad']=allowed
        assert api.release_action(slo,w)=='freeze-features'
    w={key:{'total':0,'bad':0} for key in ['30d','1h','5m','6h','30m']}
    assert api.release_action(.999,w)=='proceed'

CHECKS=[('discounted quarterly value',check_npv),('budget/capacity/dependency portfolio',check_portfolios),('unordered CDC and tombstones',check_cdc),('all cutover gate combinations',check_gates),('rollback versus roll-forward',check_rollback),('paired-window error-budget action',check_burn)]


def check_durable_replay(api,rng):
    import tempfile
    from migration_drill import run_drill
    with tempfile.TemporaryDirectory() as directory:
        result=run_drill(api.__name__,directory)
    assert len(result)==2

CHECKS.append(('process crash and durable CDC cursor',check_durable_replay))
