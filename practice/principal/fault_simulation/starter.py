"""FIFO policy: fix admission and ordering without changing the event engine."""
def admit(queue,request,limit,now):
    if len(queue)>=limit:
        return list(queue),[request]
    return list(queue)+[request],[]

def schedule(queue,capacity,now):
    return list(queue[:capacity]),list(queue[capacity:])
