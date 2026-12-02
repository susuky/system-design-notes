"""Behavior tests use real requests and process restarts, with isolated temp files."""
import concurrent.futures
import http.client
import importlib
import itertools
import json
import subprocess
import sys
import tempfile
import time
import unittest
import urllib.error
import urllib.request
from pathlib import Path

IMPLEMENTATION="reference" if "--reference" in sys.argv else "starter"
if "--reference" in sys.argv:
    sys.argv.remove("--reference")
ROOT=Path(__file__).resolve().parent

class LedgerTests(unittest.TestCase):
    def setUp(self):
        self.directory=tempfile.TemporaryDirectory()
        self.folder=Path(self.directory.name)
        self.process=None
        self.start()
    def tearDown(self):
        self.stop()
        self.directory.cleanup()
    def start(self):
        ready=self.folder/"ready.txt"
        if ready.exists():
            ready.unlink()
        self.process=subprocess.Popen([sys.executable,str(ROOT/"server.py"),"--implementation",IMPLEMENTATION,"--db",str(self.folder/"ledger.sqlite"),"--port","0","--ready-file",str(ready)],stdout=subprocess.DEVNULL,stderr=subprocess.PIPE)
        deadline=time.monotonic()+5
        while time.monotonic()<deadline:
            if ready.exists():
                self.url=ready.read_text(encoding="utf-8")
                return
            if self.process.poll() is not None:
                raise RuntimeError(self.process.stderr.read().decode())
            time.sleep(.025)
        raise TimeoutError("local service did not start")
    def stop(self):
        if self.process and self.process.poll() is None:
            self.process.terminate()
            try:
                self.process.wait(timeout=5)
            except subprocess.TimeoutExpired:
                self.process.kill()
                self.process.wait(timeout=5)
        if self.process and self.process.stderr:
            self.process.stderr.close()
    def request(self,payload=None):
        data=None if payload is None else json.dumps(payload).encode()
        request=urllib.request.Request(self.url+("/state" if payload is None else "/transfer"),data=data,headers={"Content-Type":"application/json"})
        with urllib.request.urlopen(request,timeout=3) as response:
            return json.load(response)
    def transfer(self,operation_id="one",amount=75,**extra):
        return self.request({"operation_id":operation_id,"source":"a","target":"b","amount":amount,**extra})
    def assert_state(self,amount,count=1):
        state=self.request()
        self.assertEqual(state["accounts"]["a"]["balance"],1000-amount)
        self.assertEqual(state["accounts"]["b"]["balance"],1000+amount)
        self.assertEqual(sum(a["balance"] for a in state["accounts"].values()),2000)
        self.assertEqual(state["operations"],count)
        self.assertEqual(len(state["outbox"]),count)
        return state
    def test_transfer_and_outbox(self):
        self.transfer()
        self.assert_state(75)
    def test_retry_same_operation(self):
        first=self.transfer()
        self.assertEqual(self.transfer(),first)
        self.assert_state(75)
    def test_ack_loss_then_restart_and_retry(self):
        with self.assertRaises((http.client.RemoteDisconnected,urllib.error.URLError,ConnectionError)):
            self.transfer(drop_ack=True)
        self.stop()
        self.start()
        self.assert_state(75)
        self.transfer()
        self.assert_state(75)
    def test_conflicting_retry_is_rejected(self):
        self.transfer(amount=75)
        with self.assertRaises(urllib.error.HTTPError) as caught:
            self.transfer(amount=76)
        self.assertEqual(caught.exception.code,409)
        self.assert_state(75)
    def test_insufficient_funds_is_atomic(self):
        with self.assertRaises(urllib.error.HTTPError) as caught:
            self.transfer(amount=1001)
        self.assertEqual(caught.exception.code,400)
        self.assert_state(0,0)
    def test_parallel_duplicate_requests(self):
        with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
            results=list(pool.map(lambda _:self.transfer(amount=10),range(18)))
        self.assertTrue(all(item==results[0] for item in results))
        self.assert_state(10)
    def test_restart_retains_multiple_operations(self):
        self.transfer("first",10)
        self.transfer("second",20)
        self.stop()
        self.start()
        self.assert_state(30,2)
    def test_projection_all_arrival_orders_and_deletion(self):
        project=importlib.import_module(IMPLEMENTATION).project
        events=[
            {"account_id":"a","version":1,"balance":100,"deleted":False},
            {"account_id":"a","version":2,"balance":80,"deleted":False},
            {"account_id":"a","version":3,"balance":None,"deleted":True},
            {"account_id":"a","version":2,"balance":80,"deleted":False}
        ]
        for order in itertools.permutations(events):
            state={}
            for event in order:
                project(state,event)
            self.assertEqual(state["a"],events[2])

if __name__=="__main__":
    unittest.main(verbosity=2)
