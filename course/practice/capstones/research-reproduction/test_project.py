import copy,json,tempfile,unittest,types
from unittest.mock import patch
from pathlib import Path
import numpy as np
import torch
import reference
from data import corpus,validate_splits
from evaluate import evaluate
from study import run,protocol,train_one,select,CONFIGS
from finalize import finalize


class ResearchTests(unittest.TestCase):
    def test_reference_and_starter(self):
        for seed in [17,71]:
            r=evaluate('reference',seed);self.assertTrue(r['passed'],r)
        failed=evaluate('starter',17)
        self.assertFalse(failed['passed'])
        self.assertEqual(sum(not c['passed'] for c in failed['checks']),3)

    def test_learner_boundary_really_changes_training(self):
        class WrongPlacement:
            norm_block=staticmethod(lambda x,a,f,n1,n2,placement,residual_scale=1.:x+0*a(x)+0*f(x))
        from checks import placement_check
        with self.assertRaises(AssertionError):placement_check(WrongPlacement,17)

    def test_real_paired_study_and_frozen_test(self):
        with tempfile.TemporaryDirectory() as tmp:
            r=run('reference',[11,23,37],8,tmp,data_seed=2027,split_seed=103)
            self.assertTrue(r['passed'],r['checks']);self.assertEqual(len(r['results']),12)
            self.assertEqual(r['protocol']['data_seed'],2027);self.assertEqual(r['protocol']['split_seed'],103)
            self.assertTrue(all('test_loss' not in row for row in r['results']))
            for seed in r['protocol']['seeds']:
                same=[row for row in r['results'] if row['seed']==seed]
                self.assertEqual(len({tuple(row['first_batch_indices']) for row in same}),1)
                for placement in ['pre','post']:
                    pair=[row for row in same if row['config'].startswith(placement+'-')]
                    self.assertEqual(pair[0]['initial_validation_loss'],pair[1]['initial_validation_loss'])
            final=finalize(tmp);self.assertTrue(final['passed']);self.assertEqual(len(final['metrics']['test_scores']),3)
            path=Path(tmp)/'protocol.json';p=json.loads(path.read_text());p['learning_rate']*=2;path.write_text(json.dumps(p))
            with self.assertRaisesRegex(ValueError,'Protocol changed'):finalize(tmp)

    def test_raw_differences_are_not_a_bootstrap_of_means(self):
        from checks import interval_check
        def wrong_interval(base,candidate,seed=7,samples=4000):
            delta=np.asarray(base)-np.asarray(candidate)
            if len(delta)<3:raise ValueError('too few pairs')
            low,high=np.quantile(delta,[.025,.975])
            return {'mean_delta':float(delta.mean()),'low':float(low),'high':float(high),
                    'pairs':len(delta),'probability_improvement':float((delta>0).mean()),'bootstrap_samples':samples}
        with self.assertRaises(AssertionError):
            interval_check(types.SimpleNamespace(paired_interval=wrong_interval),7)

    def test_layer_norm_affine_parameters_are_exercised(self):
        from checks import placement_check
        def wrong_norm(x,attention,ff,n1,n2,placement,residual_scale=1.):
            normalize=lambda z,n:torch.nn.functional.layer_norm(z,n.normalized_shape,eps=n.eps)
            if placement=='pre':
                x=x+residual_scale*attention(normalize(x,n1))
                return x+residual_scale*ff(normalize(x,n2))
            x=normalize(x+residual_scale*attention(x),n1)
            return normalize(x+residual_scale*ff(x),n2)
        with self.assertRaises(AssertionError):
            placement_check(types.SimpleNamespace(norm_block=wrong_norm),17)

    def test_failed_runs_remain_and_do_not_abort_other_cells(self):
        with tempfile.TemporaryDirectory() as tmp:
            r=run('reference',[11,23,37],4,tmp,learning_rate=1e12)
            self.assertFalse(r['passed']);self.assertEqual(len(r['results']),12)
            self.assertEqual({(row['seed'],row['config']) for row in r['results']},
                             {(seed,c['id']) for seed in [11,23,37] for c in CONFIGS})
            failed=[row for row in r['results'] if row['status']=='failed']
            self.assertGreater(len(failed),0)
            self.assertEqual(r['metrics']['failed_runs'],len(failed))
            for row in failed:
                self.assertIsNone(row['validation_loss']);self.assertIn('failed_step',row)
                self.assertTrue(row['error_type']);self.assertTrue(row['error'])
                self.assertFalse((Path(tmp)/(row['config']+'-'+str(row['seed'])+'.pt')).exists())
            persisted=json.loads((Path(tmp)/'results.json').read_text(encoding='utf-8'))
            self.assertEqual(persisted['metrics']['failed_runs'],len(failed))
            self.assertTrue((Path(tmp)/'report.md').is_file());self.assertTrue((Path(tmp)/'curves.svg').is_file())
            with self.assertRaisesRegex(ValueError,'No configuration|Record every'):finalize(tmp)

    def test_failed_controls_keep_complete_candidate_eligible_for_test(self):
        def mixed_failure(ops,p,configuration,seed,rows,splits):
            changed=copy.deepcopy(p)
            if configuration['placement']=='post':changed['learning_rate']=1e12
            return train_one(ops,changed,configuration,seed,rows,splits)
        with tempfile.TemporaryDirectory() as tmp,patch('study.train_one',side_effect=mixed_failure):
            r=run('reference',[11,23,37],4,tmp)
            self.assertTrue(r['passed'],r['checks']);self.assertTrue(r['selected'].startswith('pre-'))
            self.assertEqual(r['metrics']['failed_runs'],6)
            self.assertEqual(r['metrics']['failure_rates']['post-constant']['rate'],1.)
            self.assertFalse(r['comparisons']['post-constant -> pre-constant']['available'])
            heldout=finalize(tmp);self.assertTrue(heldout['passed'])
            self.assertEqual(len(heldout['metrics']['test_scores']),3)

    def test_selection_excludes_configuration_with_a_failed_pair(self):
        rows=[{'config':'stable','seed':seed,'status':'completed','validation_loss':2.} for seed in [11,23,37]]
        rows+=[{'config':'unstable','seed':seed,'status':'completed','validation_loss':.1} for seed in [11,23]]
        rows.append({'config':'unstable','seed':37,'status':'failed','validation_loss':None})
        self.assertEqual(select(rows,[11,23,37]),'stable')

    def test_duplicate_rows_and_missing_rows_fail(self):
        rows=corpus();splits=reference.split_groups(rows,97)
        dup=copy.deepcopy(splits);dup['test'].append(dup['train'][0])
        with self.assertRaises(ValueError):validate_splits(rows,dup)
        missing=copy.deepcopy(splits);missing['train'].pop()
        with self.assertRaises(ValueError):validate_splits(rows,missing)

    def test_extension_scaling_changes_actual_run(self):
        torch.set_num_threads(1);rows=corpus();splits=reference.split_groups(rows,97)
        base=protocol([11,23,37],4,.008,4,1.)
        extended=copy.deepcopy(base);extended['residual_scale']=.5
        _,a=train_one(reference,base,CONFIGS[0],11,rows,splits)
        _,b=train_one(reference,extended,CONFIGS[0],11,rows,splits)
        self.assertNotEqual(a['initial_gradient_norm'],b['initial_gradient_norm'])
        self.assertNotEqual(a['validation_loss'],b['validation_loss'])


if __name__=='__main__':unittest.main(verbosity=2)
