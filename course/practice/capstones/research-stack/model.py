"""A pre-norm decoder with learner-written normalization, attention and cached decoding."""
import torch
from torch import nn


class Block(nn.Module):
    def __init__(self, width, heads, ops):
        super().__init__()
        self.width, self.heads, self.ops = width, heads, ops
        self.norm1_weight = nn.Parameter(torch.ones(width))
        self.norm1_bias = nn.Parameter(torch.zeros(width))
        self.norm2_weight = nn.Parameter(torch.ones(width))
        self.norm2_bias = nn.Parameter(torch.zeros(width))
        self.qkv = nn.Linear(width, width*3, bias=False)
        self.projection = nn.Linear(width,width,bias=False)
        self.ffn = nn.Sequential(nn.Linear(width,4*width),nn.GELU(),nn.Linear(4*width,width))

    def forward(self, x, cache=None):
        batch, length, width = x.shape
        h = self.ops.layer_norm(x, self.norm1_weight, self.norm1_bias)
        q,k,v = self.qkv(h).chunk(3,dim=-1)
        def heads(t):
            return t.reshape(batch,length,self.heads,width//self.heads).transpose(1,2)
        q,k,v = map(heads,(q,k,v))
        offset = 0
        if cache is not None:
            offset = cache[0].shape[-2]
            k, v = torch.cat((cache[0],k),dim=-2), torch.cat((cache[1],v),dim=-2)
        result = self.ops.causal_attention(q,k,v,offset=offset)
        x = x + self.projection(result.transpose(1,2).contiguous().reshape(batch,length,width))
        x = x + self.ffn(self.ops.layer_norm(x,self.norm2_weight,self.norm2_bias))
        return x, (k,v)


class TinyLM(nn.Module):
    def __init__(self, vocab, ops, width=32, heads=4, layers=2, context=64):
        super().__init__()
        self.ops = ops
        self.config = dict(vocab=vocab,width=width,heads=heads,layers=layers,context=context)
        self.embedding, self.position = nn.Embedding(vocab,width),nn.Embedding(context,width)
        self.blocks = nn.ModuleList([Block(width,heads,ops) for _ in range(layers)])
        self.norm_weight,self.norm_bias = nn.Parameter(torch.ones(width)),nn.Parameter(torch.zeros(width))
        self.output=nn.Linear(width,vocab,bias=False)

    def forward(self,tokens,cache=None,return_cache=False):
        offset=cache[0][0].shape[-2] if cache else 0
        positions=torch.arange(offset,offset+tokens.shape[1],device=tokens.device)
        x=self.embedding(tokens)+self.position(positions)
        updated=[]
        for i,block in enumerate(self.blocks):
            x,new=block(x,cache[i] if cache else None)
            updated.append(new)
        logits=self.output(self.ops.layer_norm(x,self.norm_weight,self.norm_bias))
        return (logits,updated) if return_cache else logits
