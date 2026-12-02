"""Priority, then earliest deadline, with stable arrival/id ties."""
def order(request):
    return (request["priority"],request["deadline"],request["arrival"],request["id"])

def admit(queue,request,limit,now):
    candidates=sorted(list(queue)+[request],key=order)
    return candidates[:limit],candidates[limit:]

def schedule(queue,capacity,now):
    ordered=sorted(queue,key=order)
    return ordered[:capacity],ordered[capacity:]
