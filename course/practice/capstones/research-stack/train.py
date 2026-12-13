"""Train with the learner's full stack, resume exactly, and export validation evidence."""
import argparse
import importlib
import json
from pathlib import Path
import random
import time
from datetime import datetime, timezone
import torch
from model import TinyLM
from corpus import documents

def prepare(ops,seed,corpus=None):
    rows=documents() if corpus is None else [json.loads(line) for line in Path(corpus).read_text(encoding="utf-8").splitlines() if line.strip()]
    splits=ops.group_split(rows,seed)
    merges=ops.train_bpe([rows[i]["text"] for i in splits["train"]],48)
    encoded={name:[ops.encode(rows[i]["text"],merges) for i in ids] for name,ids in splits.items()}
    for name,group in encoded.items():
        encoded[name]=[row for row in group if len(row)>1]
        if not encoded[name]:
            raise ValueError(name+" needs documents with at least two encoded tokens.")
    return merges,encoded

def batch(rows,generator,device,batch_size=8,length=24):
    xs,ys=[],[]
    for _ in range(batch_size):
        row=rows[generator.randrange(len(rows))]
        size=min(length,len(row)-1)
        start=generator.randrange(len(row)-size)
        xs.append(row[start:start+size])
        ys.append(row[start+1:start+size+1])
    width=max(map(len,xs))
    mask=[[i<len(row) for i in range(width)] for row in xs]
    x=[row+[0]*(width-len(row)) for row in xs]
    y=[row+[0]*(width-len(row)) for row in ys]
    return torch.tensor(x,device=device),torch.tensor(y,device=device),torch.tensor(mask,device=device)

@torch.no_grad()
def evaluate(model,rows,ops,device):
    model.eval()
    losses,valid,bytes_count=0.,0,0
    for row in rows:
        for start in range(0,len(row)-1,24):
            tokens=row[start:start+25]
            if len(tokens)<2:
                continue
            x=torch.tensor([tokens[:-1]],device=device)
            y=torch.tensor([tokens[1:]],device=device)
            loss=ops.masked_loss(model(x),y,torch.ones_like(y,dtype=torch.bool))
            losses+=loss.item()*y.numel()
            valid+=y.numel()
    return losses/valid

def run(module="starter",seed=17,steps=30,device="cpu",resume=None,output=None,evaluate_test=False,corpus=None):
    ops=importlib.import_module(module)
    torch.set_num_threads(1)
    torch.manual_seed(seed)
    checkpoint=torch.load(resume,map_location=device) if resume else None
    merges,rows=(checkpoint["merges"],checkpoint["rows"]) if checkpoint else prepare(ops,seed,corpus)
    generator=random.Random(seed+1)
    model=TinyLM(256+len(merges),ops).to(device)
    state={}
    completed=0
    if checkpoint:
        if checkpoint["seed"]!=seed:
            raise ValueError("Use the checkpoint seed to continue this experiment.")
        model.load_state_dict(checkpoint["model"])
        state=checkpoint["optimizer"]
        generator.setstate(checkpoint["sampling"])
        rows=checkpoint["rows"]
        merges=checkpoint["merges"]
        completed=checkpoint["steps"]
    initial=evaluate(model,rows["validation"],ops,device)
    started=time.perf_counter()
    for step in range(completed,steps):
        model.train()
        x,y,mask=batch(rows["train"],generator,device)
        for parameter in model.parameters():
            parameter.grad=None
        loss=ops.masked_loss(model(x),y,mask)
        loss.backward()
        torch.nn.utils.clip_grad_norm_(model.parameters(),1.0)
        ops.adamw_step(list(model.parameters()),state,lr=.003)
    if device.startswith("cuda"):
        torch.cuda.synchronize()
    elapsed=time.perf_counter()-started
    final=evaluate(model,rows["validation"],ops,device)
    report={"format":"course-capstone-result","version":1,"course":"sd","project":"research-stack","stage":"training",
            "implementation":module,"seed":seed,"generatedAt":datetime.now(timezone.utc).isoformat(),
            "checks":[{"name":"held-out validation improves","passed":final<initial,
                       "detail":str(initial)+" -> "+str(final)}],
            "passed":final<initial,"metrics":{"initial_validation_loss":initial,"validation_loss":final,
             "steps":steps,"resumed_from":completed,"training_seconds":elapsed,"device":device,
             "train_documents":len(rows["train"]),"validation_documents":len(rows["validation"]),
             "test_documents":len(rows["test"]),"vocabulary":256+len(merges)}}
    if evaluate_test:
        report["metrics"]["test_loss"]=evaluate(model,rows["test"],ops,device)
    if output:
        target=Path(output);target.mkdir(parents=True,exist_ok=True)
        torch.save({"model":model.state_dict(),"optimizer":state,"sampling":generator.getstate(),
                    "seed":seed,"steps":max(steps,completed),"rows":rows,"merges":merges},target/"checkpoint.pt")
        (target/"result.json").write_text(json.dumps(report,indent=2)+"\n",encoding="utf-8")
    return model,report

if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--module",default="starter")
    parser.add_argument("--seed",type=int,default=17)
    parser.add_argument("--steps",type=int,default=30)
    parser.add_argument("--device",default="cpu")
    parser.add_argument("--resume")
    parser.add_argument("--corpus",help="JSONL rows with group and text; split groups before fitting BPE")
    parser.add_argument("--output",default="runs/train")
    parser.add_argument("--report")
    parser.add_argument("--evaluate-test",action="store_true")
    args=parser.parse_args()
    model,result=run(args.module,args.seed,args.steps,args.device,args.resume,args.output,args.evaluate_test,args.corpus)
    payload=json.dumps(result,indent=2)
    print(payload)
    if args.report:Path(args.report).write_text(payload+"\n",encoding="utf-8")
    raise SystemExit(0 if result["passed"] else 1)
