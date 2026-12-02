import importlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import threading
import time
import urllib.request
import urllib.error
from server import make_server

ROOT=Path(__file__).resolve().parent

def idempotency(api,module,directory):
    queue=api.Queue(Path(directory)/"queue.db")
    assert queue.enqueue("alpha","x",{"values":[1,2]},0) is True
    assert queue.enqueue("alpha","x",{"values":[1,2]},2) is False
    assert queue.enqueue("beta","x",{"values":[1,2]},2) is True
    try:queue.enqueue("alpha","x",{"values":[1,3]},2)
    except api.Conflict:pass
    else:raise AssertionError("conflicting payload must not be accepted")

def fencing(api,module,directory):
    queue=api.Queue(Path(directory)/"queue.db")
    queue.enqueue("a","x",{"values":[1]},0)
    old=queue.claim(0,1)
    new=queue.claim(1,2)
    assert new["generation"]>old["generation"]
    assert not queue.complete(old,{"total":100},1.5),"stale worker committed"
    assert queue.complete(new,{"total":1},1.5)
    assert not queue.complete(new,{"total":1},1.6)
    assert queue.metrics(2)["effects"]==1

def retry_policy(api,module,directory):
    queue=api.Queue(Path(directory)/"queue.db")
    queue.enqueue("a","x",{"values":[1]},0)
    first=queue.claim(0,2);assert queue.fail(first,.1)
    assert queue.claim(1) is None
    second=queue.claim(1.1,3);assert second["attempt"]==2
    assert queue.fail(second,1.2)
    assert queue.claim(3) is None
    third=queue.claim(3.2,1);assert third["attempt"]==3
    assert queue.fail(third,3.3)
    assert queue.get("a","x")["state"]=="dead"
    assert queue.claim(100) is None

def crash_recovery(api,module,directory):
    path=Path(directory)/"queue.db";queue=api.Queue(path)
    queue.enqueue("a","x",{"values":[1,2,3]},time.time())
    failed=subprocess.run([sys.executable,"-B",str(ROOT/"worker.py"),"--db",str(path),"--module",module,
                           "--lease",".15","--crash-after-claim"],capture_output=True,text=True,timeout=30)
    assert failed.returncode==17,failed.stdout+failed.stderr
    time.sleep(.2)
    recovered=subprocess.run([sys.executable,"-B",str(ROOT/"worker.py"),"--db",str(path),"--module",module],
                            capture_output=True,text=True,timeout=30)
    assert recovered.returncode==0,recovered.stdout+recovered.stderr
    row=queue.get("a","x")
    assert row["state"]=="done" and json.loads(row["result"])=={"total":6}
    assert row["attempts"]==2 and queue.metrics(time.time())["effects"]==1

def competing_processes(api,module,directory):
    path=Path(directory)/"queue.db";queue=api.Queue(path)
    for i in range(40):queue.enqueue("a",str(i),{"values":[i,2]},time.time())
    workers=[subprocess.Popen([sys.executable,"-B",str(ROOT/"worker.py"),"--db",str(path),"--module",module],
                              stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True) for _ in range(3)]
    try:
        for worker in workers:
            out,error=worker.communicate(timeout=40)
            assert worker.returncode==0,out+error
    finally:
        for worker in workers:
            if worker.poll() is None:
                worker.kill();worker.wait()
    metrics=queue.metrics(time.time())
    assert metrics["states"].get("done")==40 and metrics["effects"]==40,metrics
    for i in range(40):assert json.loads(queue.get("a",str(i))["result"])=={"total":i+2}

def http_roundtrip(api,module,directory):
    path=Path(directory)/"queue.db"
    server=make_server("127.0.0.1",0,path,module)
    thread=threading.Thread(target=server.serve_forever,kwargs={"poll_interval":.01},daemon=True);thread.start()
    url="http://%s:%d"%server.server_address
    def post(payload):
        request=urllib.request.Request(url+"/jobs",data=json.dumps(payload).encode(),headers={"Content-Type":"application/json"})
        try:
            with urllib.request.urlopen(request,timeout=5) as response:return response.status,json.load(response)
        except urllib.error.HTTPError as error:return error.code,json.load(error)
    try:
        payload={"tenant":"a","id":"order","payload":{"values":[4,5]}}
        assert post(payload)[0]==202
        assert post(payload)[0]==200
        payload["payload"]["values"]=[9]
        assert post(payload)[0]==409
        payload["tenant"]="b"
        assert post(payload)[0]==202
        run=subprocess.run([sys.executable,"-B",str(ROOT/"worker.py"),"--db",str(path),"--module",module],
                           capture_output=True,text=True,timeout=30)
        assert run.returncode==0,run.stderr
        with urllib.request.urlopen(url+"/jobs?tenant=a&id=order",timeout=5) as response:
            row=json.load(response)
        assert row["state"]=="done" and json.loads(row["result"])=={"total":9}
    finally:
        server.shutdown();server.server_close();thread.join()

CHECKS=(("tenant-scoped idempotency",idempotency),("expired lease fencing",fencing),
        ("backoff and dead-letter",retry_policy),("real worker crash and restart",crash_recovery),
        ("three competing processes",competing_processes),("HTTP roundtrip and conflict",http_roundtrip))
