def task(name,arrival,deadline,priority):
    return {"id":name,"arrival":arrival,"deadline":deadline,"priority":priority}

def scenario(name):
    if name=="outage":
        arrivals=[task("report-"+str(i),0,12,1) for i in range(6)]
        arrivals += [task("payment-"+str(i),1,3,0) for i in range(2)]
        return dict(arrivals=arrivals,capacity=2,steps=10,outages=[(0,2)],queue_limit=4)
    if name=="deadline":
        arrivals=[task("batch-"+str(i),0,10,0) for i in range(3)]
        arrivals.append(task("urgent",0,0,0))
        return dict(arrivals=arrivals,capacity=1,steps=12,queue_limit=6)
    if name=="fairness":
        arrivals=[task("report-"+str(i),0,8,1) for i in range(4)]
        arrivals += [task("payment-"+str(t)+"-"+str(i),t,t+2,0) for t in range(10) for i in range(2)]
        return dict(arrivals=arrivals,capacity=2,steps=14,queue_limit=6)
    raise ValueError(name)
