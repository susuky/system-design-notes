import argparse
import importlib
import json
import os
import time

def run(database,module="starter",limit=1000,lease_seconds=1,crash=False):
    queue=importlib.import_module(module).Queue(database)
    done=0
    while done<limit:
        lease=queue.claim(time.time(),lease_seconds)
        if lease is None:
            break
        if crash:
            print(json.dumps({"claimed":lease}),flush=True)
            os._exit(17)
        payload=lease["payload"]
        result={"total":sum(payload["values"])}
        if queue.complete(lease,result,time.time()):
            done+=1
    return done

if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--db",required=True)
    parser.add_argument("--module",default="starter")
    parser.add_argument("--limit",type=int,default=1000)
    parser.add_argument("--lease",type=float,default=1)
    parser.add_argument("--crash-after-claim",action="store_true")
    parser.add_argument("--watch",action="store_true")
    args=parser.parse_args()
    while True:
        print(json.dumps({"completed":run(args.db,args.module,args.limit,args.lease,args.crash_after_claim)}),flush=True)
        if not args.watch:break
        time.sleep(.1)
