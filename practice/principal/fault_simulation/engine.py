"""Deterministic event engine; policy functions are the learner's extension point."""
import math

def run(arrivals,policy,capacity=2,steps=16,outages=(),queue_limit=4):
    queue=[]
    seen=set()
    completed=[]
    rejected=[]
    expired=[]
    history=[]
    for now in range(steps):
        remaining=[]
        for request in queue:
            if request["deadline"]<now:
                expired.append(request["id"])
            else:
                remaining.append(request)
        queue=remaining
        for request in arrivals:
            if request["arrival"]!=now or request["id"] in seen:
                continue
            seen.add(request["id"])
            if request["deadline"]<now:
                expired.append(request["id"])
                continue
            queue,dropped=policy.admit(queue,dict(request),queue_limit,now)
            rejected.extend(item["id"] for item in dropped)
        slots=0 if any(start<=now<end for start,end in outages) else capacity
        selected,queue=policy.schedule(queue,slots,now)
        for request in selected:
            completed.append({"id":request["id"],"priority":request["priority"],"latency":now-request["arrival"],"at":now})
        history.append({"at":now,"capacity":slots,"queued":len(queue),"completed":[r["id"] for r in selected]})
    expired.extend(request["id"] for request in queue)
    latencies=sorted(item["latency"] for item in completed)
    p95=latencies[max(0,math.ceil(.95*len(latencies))-1)] if latencies else None
    return {"completed":completed,"rejected":rejected,"expired":expired,"max_queue":max((h["queued"] for h in history),default=0),"p95":p95,"history":history}
