"""Tests use PyTorch implementations or mathematical properties as independent oracles."""
import math
import torch
from torch.nn import functional as F
from model import TinyLM

def group_split(ops,seed):
    rows=[{"group":str(i),"text":"unique "+str(i)} for i in range(12)]
    rows += [{"group":"0","text":"duplicate"},{"group":"11","text":"duplicate"},
             {"group":"0","text":"another source version"}]
    split=ops.group_split(rows,seed)
    assert sorted(i for values in split.values() for i in values)==list(range(len(rows)))
    location={i:name for name,values in split.items() for i in values}
    assert all(split.values())
    for i,left in enumerate(rows):
        for j,right in enumerate(rows):
            if left["group"]==right["group"] or left["text"]==right["text"]:
                assert location[i]==location[j],"source or duplicate crosses split"
    assert ops.group_split(rows,seed)==split

def tokenizer(ops,seed):
    merges=ops.train_bpe(["ab","ab"],8)
    assert merges==[(97,98)],"pairs must not cross document boundaries"
    merges=ops.train_bpe(["bbb aaa","aaa bbb"],12)
    for text in ("","aaaaa","工程師 🚀 café","new symbols \n\t","aaa bbb"):
        assert ops.decode(ops.encode(text,merges),merges)==text
    assert len(ops.encode("aaa bbb",merges))<len("aaa bbb")
    assert ops.train_bpe(["ab","ac"],1)==[(97,98)],"deterministic tie"
    assert ops.encode("ab",[(97,98)])==[256]

def normalization(ops,seed):
    torch.manual_seed(seed)
    x=torch.randn(2,3,7,dtype=torch.double,requires_grad=True)
    weight=torch.randn(7,dtype=torch.double,requires_grad=True)
    bias=torch.randn(7,dtype=torch.double,requires_grad=True)
    actual=ops.layer_norm(x,weight,bias)
    expected=F.layer_norm(x,(7,),weight,bias,1e-5)
    torch.testing.assert_close(actual,expected)
    gradient=torch.randn_like(actual)
    a=torch.autograd.grad(actual,(x,weight,bias),gradient,retain_graph=True)
    b=torch.autograd.grad(expected,(x,weight,bias),gradient)
    for left,right in zip(a,b):torch.testing.assert_close(left,right)
    assert torch.autograd.gradcheck(lambda t:ops.layer_norm(t,weight,bias), (x,),fast_mode=True)

def attention(ops,seed):
    torch.manual_seed(seed)
    q,k,v=[torch.randn(2,2,5,4,dtype=torch.double,requires_grad=True) for _ in range(3)]
    expected=F.scaled_dot_product_attention(q,k,v,is_causal=True)
    actual=ops.causal_attention(q,k,v)
    torch.testing.assert_close(actual,expected)
    gradient=torch.autograd.grad(actual[:,:,:3].sum(),v)[0]
    assert torch.count_nonzero(gradient[:,:,3:])==0,"future gradient leaked"
    changed=v.detach().clone();changed[:,:,3:]+=1000
    torch.testing.assert_close(ops.causal_attention(q,k,changed)[:,:,:3],actual[:,:,:3])
    for i in range(5):
        torch.testing.assert_close(ops.causal_attention(q[:,:,i:i+1],k[:,:,:i+1],v[:,:,:i+1],offset=i),
                                   actual[:,:,i:i+1])

def loss(ops,seed):
    torch.manual_seed(seed)
    x=torch.randn(2,5,11,dtype=torch.double,requires_grad=True)
    targets=torch.randint(11,(2,5))
    mask=torch.tensor([[True,True,False,False,False],[True]*5])
    actual=ops.masked_loss(x,targets,mask)
    expected=F.cross_entropy(x[mask],targets[mask])
    torch.testing.assert_close(actual,expected)
    torch.testing.assert_close(torch.autograd.grad(actual,x,retain_graph=True)[0],
                               torch.autograd.grad(expected,x)[0])
    empty=ops.masked_loss(x,targets,torch.zeros_like(mask))
    assert empty.item()==0 and torch.count_nonzero(torch.autograd.grad(empty,x)[0])==0

def optimizer(ops,seed):
    torch.manual_seed(seed)
    left=torch.nn.Parameter(torch.randn(4,3,dtype=torch.double))
    right=torch.nn.Parameter(left.detach().clone())
    oracle=torch.optim.AdamW([right],lr=.007,betas=(.8,.95),eps=1e-7,weight_decay=.03,foreach=False)
    state={}
    for _ in range(8):
        grad=torch.randn_like(left)
        left.grad=grad.clone();right.grad=grad.clone()
        ops.adamw_step([left],state,lr=.007,betas=(.8,.95),epsilon=1e-7,decay=.03)
        oracle.step()
        torch.testing.assert_close(left,right,rtol=1e-10,atol=1e-10)

def distributed_weight(ops,seed):
    means=[1.7,-.2,4.9];counts=[3,7,2];world=3
    actual=sum(mean*ops.ddp_loss_scale(count,sum(counts),world)
               for mean,count in zip(means,counts))/world
    expected=sum(mean*count for mean,count in zip(means,counts))/sum(counts)
    assert abs(actual-expected)<1e-12
    assert ops.ddp_loss_scale(0,12,world)==0

def cached_decoding(ops,seed):
    torch.manual_seed(seed)
    model=TinyLM(31,ops,width=16,heads=2,layers=2).double().eval()
    tokens=torch.randint(31,(2,12))
    expected=model(tokens)
    cache=None
    actual=[]
    for i in range(tokens.shape[1]):
        logits,cache=model(tokens[:,i:i+1],cache=cache,return_cache=True)
        actual.append(logits)
    torch.testing.assert_close(torch.cat(actual,dim=1),expected,atol=1e-10,rtol=1e-10)

CHECKS=(("source groups and leakage",group_split),("BPE and UTF-8",tokenizer),
        ("LayerNorm values and gradients",normalization),("causal attention and gradients",attention),
        ("masked token mean",loss),("AdamW multi-step parity",optimizer),
        ("uneven DDP weighting",distributed_weight),("cached decoder parity",cached_decoding))
