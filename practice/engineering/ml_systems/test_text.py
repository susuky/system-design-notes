import tempfile
import unittest
from pathlib import Path
import torch
from train_text import load_splits, run
from generate_text import generate


class TextTrainingTests(unittest.TestCase):
    def test_document_split_is_disjoint(self):
        splits, groups = load_splits(Path(__file__).with_name("sample_corpus.txt"))
        self.assertFalse(set(groups["train"]) & set(groups["validation"]))
        self.assertFalse(set(groups["train"]) & set(groups["test"]))
        self.assertFalse(set(splits["train"]) & set(splits["test"]))

    def test_resume_matches_uninterrupted_training(self):
        corpus = Path(__file__).with_name("sample_corpus.txt")
        with tempfile.TemporaryDirectory() as directory:
            full, full_result, _ = run(corpus, steps=30, output=Path(directory) / "full")
            _, part, _ = run(corpus, steps=15, output=Path(directory) / "split")
            resumed, resumed_result, _ = run(corpus, steps=30, output=Path(directory) / "resumed", resume=part["checkpoint"])
            for a, b in zip(full.parameters(), resumed.parameters()):
                self.assertTrue(torch.equal(a, b))
            self.assertEqual(full_result["validation"], resumed_result["validation"])
            generated = generate(part["checkpoint"], "A model", length=20, seed=7)
            self.assertEqual(generated, generate(part["checkpoint"], "A model", length=20, seed=7))
            self.assertTrue(generated.startswith(b"A model"))
            self.assertEqual(len(generated), len(b"A model") + 20)
            self.assertEqual(generate(part["checkpoint"], "A model", length=20, temperature=0, seed=7),
                             generate(part["checkpoint"], "A model", length=20, temperature=0, seed=99))
            self.assertLess(full_result["validation"]["loss_nats_per_byte"],
                            full_result["initial_validation"]["loss_nats_per_byte"])


if __name__ == "__main__":
    unittest.main(verbosity=2)
