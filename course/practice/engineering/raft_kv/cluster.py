"""Launch real child processes and drive a reproducible failure experiment."""
import argparse
import json
from pathlib import Path
import socket
import subprocess
import sys
import tempfile
import time
from node import request


def wait_until(predicate, timeout=12):
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        result = predicate()
        if result:
            return result
        time.sleep(0.08)
    raise AssertionError("condition did not become true within %.1fs" % timeout)


class Cluster:
    def __init__(self, directory=None):
        self.temp = tempfile.TemporaryDirectory(prefix="raft-kv-") if directory is None else None
        self.directory = Path(self.temp.name if self.temp else directory)
        self.directory.mkdir(parents=True, exist_ok=True)
        sockets = []
        for _ in range(3):
            sock = socket.socket()
            sock.bind(("127.0.0.1", 0))
            sockets.append(sock)
        self.peers = {str(i + 1): "http://127.0.0.1:%d" % sock.getsockname()[1]
                      for i, sock in enumerate(sockets)}
        for sock in sockets:
            sock.close()
        (self.directory / "peers.json").write_text(json.dumps(self.peers, indent=2), encoding="utf-8")
        self.processes, self.logs = {}, {}

    def start(self, node_id):
        node_id = str(node_id)
        stream = (self.directory / (node_id + ".log")).open("a", encoding="utf-8")
        process = subprocess.Popen([sys.executable, "-u", str(Path(__file__).with_name("node.py")),
                                    "--id", node_id, "--peers", json.dumps(self.peers),
                                    "--directory", str(self.directory / node_id)],
                                   stdout=stream, stderr=stream)
        self.processes[node_id], self.logs[node_id] = process, stream
        wait_until(lambda: self.status(node_id), timeout=8)

    def start_all(self):
        for node_id in self.peers:
            self.start(node_id)
        self.leader()
        return self

    def stop(self, node_id):
        node_id = str(node_id)
        process = self.processes.pop(node_id, None)
        if process:
            process.kill()
            process.wait(timeout=5)
            self.logs.pop(node_id).close()

    def close(self):
        for node_id in list(self.processes):
            self.stop(node_id)
        if self.temp:
            self.temp.cleanup()

    def __enter__(self):
        try:
            return self.start_all()
        except BaseException:
            self.close()
            raise

    def __exit__(self, *args):
        self.close()

    def status(self, node_id):
        try:
            code, result = request(self.peers[str(node_id)] + "/status", timeout=0.35)
            return result if code == 200 else None
        except (OSError, ValueError):
            return None

    def leader(self, exclude=()):
        def find():
            states = [self.status(n) for n in self.processes if n not in exclude]
            leaders = [s for s in states if s and s["role"] == "leader"]
            if len(leaders) == 1:
                return leaders[0]["id"]
            return None
        return wait_until(find)

    def command(self, body, node_id=None):
        return request(self.peers[node_id or self.leader()] + "/command", body, timeout=4)

    def partition(self, isolated):
        for node_id in self.processes:
            blocked = [n for n in self.peers if n != node_id] if node_id == isolated else [isolated]
            request(self.peers[node_id] + "/fault", {"block": blocked})

    def heal(self):
        for node_id in self.processes:
            request(self.peers[node_id] + "/fault", {"block": []})

    def converged(self, key, value):
        states = [self.status(n) for n in self.processes]
        return all(s and s["kv"].get(key) == value for s in states)

    def assert_committed_prefix(self):
        states = [self.status(n) for n in self.processes]
        states = [s for s in states if s]
        for left in states:
            for right in states:
                common = min(left["commit"], right["commit"])
                assert left["log"][:common + 1] == right["log"][:common + 1], "committed prefixes differ"
                assert left["applied"] == left["commit"]


def demo(directory):
    with Cluster(directory) as cluster:
        run_id = str(time.time_ns())
        leader = cluster.leader()
        print("1. elected leader", leader, flush=True)
        print("2. committed write", cluster.command({"op": "put", "key": "stock", "value": 7,
                                                       "request_id": run_id + "-order-1"}), flush=True)
        cluster.partition(leader)
        print("3. isolated former leader", leader, flush=True)
        print("4. minority write", cluster.command({"op": "put", "key": "stock", "value": -99,
                                                     "request_id": run_id + "-orphan"}, leader), flush=True)
        replacement = cluster.leader(exclude=[leader])
        print("5. majority leader", replacement, flush=True)
        print("6. majority write", cluster.command({"op": "put", "key": "stock", "value": 6,
                                                     "request_id": run_id + "-order-2"}, replacement), flush=True)
        cluster.heal()
        wait_until(lambda: cluster.converged("stock", 6))
        cluster.assert_committed_prefix()
        print("7. partition healed; all committed states agree: stock=6", flush=True)
        current = cluster.leader()
        cluster.stop(current)
        print("8. killed leader", current, "; new leader", cluster.leader(), flush=True)
        print("9. linearizable read", cluster.command({"op": "read", "key": "stock",
                                                       "request_id": run_id + "-read-after-failure"}), flush=True)
        cluster.start(current)
        wait_until(lambda: cluster.converged("stock", 6))
        cluster.assert_committed_prefix()
        print("10. restarted process and checked committed-prefix safety", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=["demo", "serve"], nargs="?", default="demo")
    parser.add_argument("--directory", default=None, help="keep node state/logs in this folder")
    args = parser.parse_args()
    if args.action == "demo":
        demo(args.directory)
    else:
        with Cluster(args.directory) as cluster:
            print(json.dumps(cluster.peers, indent=2), flush=True)
            print("POST /command, POST /fault, GET /status. Ctrl+C stops these three processes.", flush=True)
            try:
                while True:
                    time.sleep(1)
            except KeyboardInterrupt:
                pass
