"""Generate text from a train_text.py checkpoint with explicit sampling controls."""
import argparse
import torch
from tiny_transformer import TinyTransformer


@torch.no_grad()
def generate(checkpoint, prompt="A model", length=120, temperature=0.8, top_k=20, seed=7):
    if length < 0 or temperature < 0 or top_k < 0:
        raise ValueError("length, temperature and top_k must be nonnegative.")
    torch.set_num_threads(1)
    state = torch.load(checkpoint, map_location="cpu")
    model = TinyTransformer(**state["config"]).eval()
    model.load_state_dict(state["model"])
    context = state["config"]["context"]
    tokens = list(prompt.encode("utf-8")) or [10]
    generator = torch.Generator().manual_seed(seed)
    for _ in range(length):
        x = torch.tensor([tokens[-context:]], dtype=torch.long)
        logits = model(x)[0, -1]
        if temperature == 0:
            token = int(logits.argmax())
        else:
            logits = logits / temperature
            if top_k:
                threshold = logits.topk(min(top_k, len(logits))).values[-1]
                logits = logits.masked_fill(logits < threshold, float("-inf"))
            token = int(torch.multinomial(logits.softmax(-1), 1, generator=generator))
        tokens.append(token)
    return bytes(tokens)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--checkpoint", default="runs/text/checkpoint.pt")
    parser.add_argument("--prompt", default="A model")
    parser.add_argument("--length", type=int, default=120)
    parser.add_argument("--temperature", type=float, default=0.8)
    parser.add_argument("--top-k", type=int, default=20)
    parser.add_argument("--seed", type=int, default=7)
    args = parser.parse_args()
    output = generate(args.checkpoint, args.prompt, args.length, args.temperature, args.top_k, args.seed)
    print(output.decode("utf-8", errors="replace"))
