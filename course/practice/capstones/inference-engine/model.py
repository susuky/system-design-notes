"""Small causal attention model. No downloaded weights or network access."""
import math
import torch


class TinyCausalModel:
    def __init__(self, seed=17, dim=16, vocab=31):
        generator = torch.Generator().manual_seed(seed)
        self.dim, self.vocab = dim, vocab
        self.embedding = torch.randn(vocab, dim, generator=generator, dtype=torch.float64)
        self.wq, self.wk, self.wv = [torch.randn(dim, dim, generator=generator, dtype=torch.float64) / math.sqrt(dim) for _ in range(3)]
        self.head = torch.randn(dim, vocab, generator=generator, dtype=torch.float64) / math.sqrt(dim)

    def project(self, tokens):
        x = self.embedding[torch.tensor(tokens, dtype=torch.long)]
        return x @ self.wq, x @ self.wk, x @ self.wv

    def full_logits(self, tokens):
        q, k, v = self.project(tokens)
        scores = q @ k.T / math.sqrt(self.dim)
        scores.masked_fill_(torch.ones(len(tokens), len(tokens), dtype=torch.bool).triu(1), -torch.inf)
        return (scores.softmax(-1) @ v) @ self.head

    def generate(self, prompt, maximum, eos=None):
        context, generated = list(prompt), []
        for _ in range(maximum):
            token = int(self.full_logits(context)[-1].argmax())
            generated.append(token)
            context.append(token)
            if token == eos:
                break
        return generated
