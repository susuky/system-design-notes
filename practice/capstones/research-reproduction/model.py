import math
import torch
from torch import nn


class Attention(nn.Module):
    def __init__(self,width):
        super().__init__();self.qkv=nn.Linear(width,3*width);self.output=nn.Linear(width,width)

    def forward(self,x):
        q,k,v=self.qkv(x).chunk(3,-1)
        scores=q@k.transpose(-1,-2)/math.sqrt(q.shape[-1])
        mask=torch.ones(x.shape[1],x.shape[1],device=x.device,dtype=torch.bool).triu(1)
        return self.output(scores.masked_fill(mask,-torch.inf).softmax(-1)@v)


class Block(nn.Module):
    def __init__(self,width,ops,placement,scale):
        super().__init__();self.ops=ops;self.placement=placement;self.scale=scale
        self.attention=Attention(width);self.ff=nn.Sequential(nn.Linear(width,2*width),nn.GELU(),nn.Linear(2*width,width))
        self.norm1=nn.LayerNorm(width);self.norm2=nn.LayerNorm(width)

    def forward(self,x):
        return self.ops.norm_block(x,self.attention,self.ff,self.norm1,self.norm2,self.placement,self.scale)


class Model(nn.Module):
    def __init__(self,ops,placement,width=16,depth=4,scale=1.):
        super().__init__();self.token=nn.Embedding(16,width);self.position=nn.Embedding(12,width)
        self.blocks=nn.ModuleList([Block(width,ops,placement,scale) for _ in range(depth)])
        self.final_norm=nn.LayerNorm(width);self.output=nn.Linear(width,16)

    def forward(self,x):
        h=self.token(x)+self.position(torch.arange(x.shape[1],device=x.device))
        for block in self.blocks:h=block(h)
        return self.output(self.final_norm(h))
