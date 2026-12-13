import tempfile
import json
import random
import reference
from pathlib import Path
import unittest
import torch
from evaluate import evaluate
from train import run, batch, prepare

class ResearchTests(unittest.TestCase):
    def test_reference_primitives_against_independent_oracles(self):
        for seed in (7,91,2026):
            result=evaluate("reference",seed)
            self.assertTrue(result["passed"],result["checks"])

    def test_every_starter_boundary_is_exercised(self):
        result=evaluate("starter",17)
        self.assertFalse(result["passed"])
        self.assertTrue(all(not item["passed"] for item in result["checks"]))

    def test_external_corpus_and_variable_length_padding(self):
        x,y,mask=batch([[1,2],[3,4,5,6,7,8,9]],random.Random(3),"cpu",batch_size=8)
        self.assertLess(mask.sum().item(),mask.numel())
        self.assertTrue(torch.all(x[~mask]==0))
        self.assertTrue(torch.all(y[~mask]==0))
        with tempfile.TemporaryDirectory() as directory:
            path=Path(directory)/"documents.jsonl"
            rows=[{"group":str(i),"text":("Source "+str(i)+" has a queue and repeated requests. ")*6} for i in range(9)]
            path.write_text("\n".join(json.dumps(row) for row in rows),encoding="utf-8")
            merges,splits=prepare(reference,17,str(path))
            self.assertEqual(sum(map(len,splits.values())),9)
            self.assertTrue(all(splits.values()))
            self.assertTrue(merges)

    def test_real_training_improves_heldout_and_resumes_exactly(self):
        with tempfile.TemporaryDirectory() as directory:
            full,report=run("reference",17,12,output=str(Path(directory)/"full"))
            self.assertTrue(report["passed"],report)
            run("reference",17,5,output=str(Path(directory)/"part"))
            resumed,after=run("reference",17,12,resume=str(Path(directory)/"part"/"checkpoint.pt"))
            for left,right in zip(full.parameters(),resumed.parameters()):
                self.assertTrue(torch.equal(left,right))
            self.assertEqual(report["metrics"]["validation_loss"],after["metrics"]["validation_loss"])

if __name__=="__main__":
    unittest.main(verbosity=2)
