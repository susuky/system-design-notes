import math
import io
from contextlib import redirect_stdout
from types import SimpleNamespace
import random
import unittest
from autograd import Value, binary_cross_entropy, gradcheck
from collectives import ring_allreduce, ring_cost
from experiment import dataset, train, evaluate, run
import reference
import check_exercises


class AutogradTests(unittest.TestCase):
    def test_shared_leaf_and_intermediate(self):
        x = Value(3)
        t = x * x
        loss = t * t + t
        loss.backward()
        self.assertEqual(x.grad, 114)
        loss.backward()
        self.assertEqual(x.grad, 114)

    def test_all_primitives_against_finite_difference(self):
        rng = random.Random(73)
        for _ in range(25):
            x, y = rng.uniform(0.2, 2), rng.uniform(0.2, 2)
            rows = gradcheck(lambda a, b: ((a * b + a / b).tanh() +
                                          (a ** 2 + 1).log() + b.exp() +
                                          (a - 3).relu() + a.softplus()), [x, y])
            self.assertTrue(all(row["passed"] for row in rows), rows)

    def test_deep_graph_avoids_recursion_failure(self):
        x = Value(1)
        y = x
        for _ in range(3000):
            y = y + 1
        y.backward()
        self.assertEqual(x.grad, 1)

    def test_stable_extreme_logits(self):
        for z, label, expected in [(1000, 1, 0), (-1000, 0, 0), (1000, 0, 1000), (-1000, 1, 1000)]:
            logit = Value(z)
            loss = binary_cross_entropy(logit, label)
            loss.backward()
            self.assertEqual(loss.data, expected)
            self.assertTrue(math.isfinite(logit.grad))

    def test_saved_forward_values(self):
        x, y = Value(2), Value(3)
        result = x * y
        x.data = 9
        result.backward()
        self.assertEqual(y.grad, 2)

    def test_zero_power_derivative(self):
        x = Value(0)
        (x ** 0).backward()
        self.assertEqual(x.grad, 0)


class ExperimentTests(unittest.TestCase):
    def test_split_disjoint_and_reproducible(self):
        splits = dataset()
        self.assertEqual(splits, dataset())
        ids = [{r["id"] for r in splits[name]} for name in ("train", "validation", "test")]
        self.assertEqual(len(set.union(*ids)), 320)
        self.assertFalse(ids[0] & ids[1] or ids[1] & ids[2] or ids[0] & ids[2])

    def test_seed_reproduces_actual_training(self):
        splits = dataset()
        self.assertEqual(train(splits["train"], seed=17, steps=15), train(splits["train"], seed=17, steps=15))

    def test_paired_variants_receive_the_same_batches(self):
        records = dataset()["train"]
        _, interaction = train(records, seed=17, interaction=True, steps=35)
        _, linear = train(records, seed=17, interaction=False, steps=35)
        self.assertEqual([row["batch_ids"] for row in interaction],
                         [row["batch_ids"] for row in linear])

    def test_ablation_changes_held_out_behavior(self):
        result = run((7, 11), 90)
        self.assertEqual(result["selected_by_validation"], "interaction")
        self.assertGreater(result["paired_loss_improvement"]["mean"], 0.2)
        self.assertGreater(result["selected_test"]["accuracy_mean"], 0.85)


class CollectiveTests(unittest.TestCase):
    def test_ring_matches_central_sum(self):
        rng = random.Random(13)
        for world in (1, 2, 3, 4, 8):
            vectors = [[rng.randrange(-20, 21) for _ in range(world * 3)] for _ in range(world)]
            actual, events = ring_allreduce(vectors)
            expected = [sum(items) for items in zip(*vectors)]
            self.assertEqual(actual, [expected] * world)
            self.assertEqual(len(events), 2 * (world - 1) * world)

    def test_bandwidth_cost_and_one_rank(self):
        cost = ring_cost(400 * 1024 ** 2, 4, 100, 5)
        self.assertEqual(cost["sent_bytes_per_rank"], 600 * 1024 ** 2)
        self.assertAlmostEqual(cost["communication_ms"], 50.361648)
        self.assertEqual(ring_cost(400, 1, 100, 5)["communication_ms"], 0)

    def test_invalid_ring_shapes(self):
        for inputs in ([], [[1], [1, 2]], [[1, 2, 3], [1, 2, 3]]):
            with self.assertRaises(ValueError):
                ring_allreduce(inputs)

    def test_exercises_detect_real_mutations(self):
        # Learners edit starter.py. Fixed mutants keep grader regressions stable.
        def unmasked_attention(scores, values):
            result = []
            for row in scores:
                maximum = max(row)
                weights = [math.exp(score - maximum) for score in row]
                result.append(sum(w * v for w, v in zip(weights, values)) / sum(weights))
            return result

        def unstable_attention(scores, values):
            result = []
            for i, row in enumerate(scores):
                weights = [math.exp(score) for score in row[:i + 1]]
                result.append(sum(w * v for w, v in zip(weights, values)) / sum(weights))
            return result

        with redirect_stdout(io.StringIO()):
            self.assertEqual(check_exercises.check(reference), [])
        mutants = [
            ("multiply_gradients", lambda left, right, upstream: (upstream, upstream)),
            ("causal_attention", unmasked_attention),
            ("causal_attention", unstable_attention),
            ("causal_attention", lambda scores, values: []),
            ("ring_bytes", lambda gradient_bytes, world: gradient_bytes / world),
        ]
        for name, broken in mutants:
            with self.subTest(operation=name, mutant=broken.__name__):
                candidate = SimpleNamespace(
                    multiply_gradients=reference.multiply_gradients,
                    causal_attention=reference.causal_attention,
                    ring_bytes=reference.ring_bytes)
                setattr(candidate, name, broken)
                with redirect_stdout(io.StringIO()):
                    failures = check_exercises.check(candidate)
                self.assertTrue(failures, "The checker must reject the fixed mutant.")


if __name__ == "__main__":
    unittest.main(verbosity=2)
