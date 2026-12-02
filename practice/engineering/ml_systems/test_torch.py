"""Real PyTorch checks; optional CUDA gate runs when available."""
import tempfile
import unittest
from pathlib import Path
import torch
from tiny_transformer import Attention, TinyTransformer, batch_for, split_pairs, train, seed_everything


class TransformerTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        torch.set_num_threads(1)

    def test_group_split_prevents_reversed_pair_leakage(self):
        pairs = split_pairs()
        groups = [{tuple(sorted(pair)) for pair in rows} for rows in pairs.values()]
        self.assertFalse(groups[0] & groups[1] or groups[0] & groups[2] or groups[1] & groups[2])

    def test_future_tokens_do_not_change_prefix(self):
        seed_everything(7)
        model = TinyTransformer().eval()
        a = torch.tensor([[1, 2, 3, 4, 5]])
        b = torch.tensor([[1, 2, 3, 14, 15]])
        with torch.no_grad():
            self.assertTrue(torch.equal(model(a)[:, :3], model(b)[:, :3]))

    def test_future_gradient_is_zero(self):
        seed_everything(9)
        attention = Attention().double()
        inputs = torch.randn(1, 5, 32, dtype=torch.double, requires_grad=True)
        attention(inputs)[:, 1].sum().backward()
        self.assertTrue(torch.equal(inputs.grad[:, 2:], torch.zeros_like(inputs.grad[:, 2:])))

    def test_manual_and_sdpa_match(self):
        seed_everything(3)
        manual = Attention().eval()
        sdpa = Attention(backend="sdpa").eval()
        sdpa.load_state_dict(manual.state_dict())
        x = torch.randn(2, 7, 32)
        self.assertTrue(torch.allclose(manual(x), sdpa(x), atol=1e-6, rtol=1e-5))

    def test_checkpoint_restores_predictions(self):
        model = TinyTransformer().eval()
        inputs, _ = batch_for([(1, 2), (3, 4)])
        with tempfile.TemporaryDirectory() as directory:
            target = Path(directory) / "model.pt"
            torch.save({"config": model.config, "state_dict": model.state_dict()}, target)
            loaded = torch.load(target, map_location="cpu")
            restored = TinyTransformer(**loaded["config"]).eval()
            restored.load_state_dict(loaded["state_dict"])
            with torch.no_grad():
                self.assertTrue(torch.equal(model(inputs), restored(inputs)))

    def test_cpu_training_learns_held_out_pairs(self):
        _, result = train(seed=7, steps=120)
        self.assertLess(result["validation"]["loss"], result["initial_validation"]["loss"] * 0.65)
        self.assertGreater(result["validation"]["accuracy"], 0.65)

    @unittest.skipUnless(torch.cuda.is_available(), "CUDA device required")
    def test_cuda_attention_forward_backward_matches_cpu(self):
        seed_everything(5)
        cpu = Attention().double()
        gpu = Attention().double().cuda()
        gpu.load_state_dict(cpu.state_dict())
        x = torch.randn(2, 7, 32, dtype=torch.double, requires_grad=True)
        y = x.detach().cuda().requires_grad_()
        a, b = cpu(x), gpu(y)
        a.square().mean().backward()
        b.square().mean().backward()
        self.assertTrue(torch.allclose(a, b.cpu(), atol=1e-8, rtol=1e-6))
        self.assertTrue(torch.allclose(x.grad, y.grad.cpu(), atol=1e-8, rtol=1e-6))


if __name__ == "__main__":
    unittest.main(verbosity=2)
