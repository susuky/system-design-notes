"""Fixed-membership Raft KV: real HTTP RPCs, durable logs, majority commits.

Run cluster.py for a three-process experiment; test_raft.py drives failures.
The implementation follows Figure 2 of https://raft.github.io/raft.pdf.
"""
import argparse
from concurrent.futures import ThreadPoolExecutor
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import random
import threading
import time
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen


def request(url, body=None, timeout=0.4):
    payload = None if body is None else json.dumps(body).encode("utf-8")
    req = Request(url, data=payload, headers={"Content-Type": "application/json"})
    try:
        with urlopen(req, timeout=timeout) as response:
            return response.status, json.loads(response.read().decode("utf-8"))
    except HTTPError as error:
        return error.code, json.loads(error.read().decode("utf-8"))


def up_to_date(candidate_term, candidate_index, local_term, local_index):
    return (candidate_term, candidate_index) >= (local_term, local_index)


class Node:
    def __init__(self, node_id, peers, directory):
        self.id = str(node_id)
        self.peers = {str(k): v for k, v in peers.items() if str(k) != self.id}
        self.majority = (len(self.peers) + 1) // 2 + 1
        self.directory = Path(directory)
        self.directory.mkdir(parents=True, exist_ok=True)
        self.state_path = self.directory / "state.json"
        self.lock = threading.RLock()
        self.changed = threading.Condition(self.lock)
        self.term, self.voted_for, self.commit = 0, None, 0
        self.log = [{"term": 0, "command": {"op": "noop"}}]
        if self.state_path.exists():
            saved = json.loads(self.state_path.read_text(encoding="utf-8"))
            self.term, self.voted_for = saved["term"], saved["voted_for"]
            self.log, self.commit = saved["log"], saved["commit"]
        self.role, self.leader = "follower", None
        self.applied, self.kv, self.results = 0, {}, {}
        self.blocked, self.next_index, self.match_index = set(), {}, {}
        self.peer_locks = {peer: threading.Lock() for peer in self.peers}
        self.random = random.Random()
        self.stopped = threading.Event()
        self.reset_deadline()
        self.apply_committed()

    def reset_deadline(self):
        self.deadline = time.monotonic() + self.random.uniform(0.65, 1.15)

    def persist(self):
        # Persist before replying to a vote/append; replace prevents torn JSON.
        temp = self.state_path.with_suffix(".tmp")
        with temp.open("w", encoding="utf-8") as stream:
            json.dump({"term": self.term, "voted_for": self.voted_for,
                       "log": self.log, "commit": self.commit}, stream)
            stream.flush()
            os.fsync(stream.fileno())
        os.replace(str(temp), str(self.state_path))

    def become_follower(self, term, leader=None):
        if term > self.term:
            self.term, self.voted_for = term, None
            self.persist()
        self.role, self.leader = "follower", leader
        self.reset_deadline()
        self.changed.notify_all()

    def apply_committed(self):
        while self.applied < self.commit:
            self.applied += 1
            command = self.log[self.applied]["command"]
            operation, rid = command["op"], command.get("request_id")
            if rid in self.results:
                continue
            if operation == "put":
                self.kv[command["key"]] = command["value"]
                result = {"value": command["value"]}
            elif operation == "read":
                result = {"value": self.kv.get(command["key"])}
            else:
                result = {}
            if rid:
                self.results[rid] = {"index": self.applied, **result}

    def vote(self, body):
        with self.lock:
            if body["term"] > self.term:
                self.become_follower(body["term"])
            granted = (body["term"] == self.term and
                       self.voted_for in (None, body["candidate"]) and
                       up_to_date(body["last_term"], body["last_index"],
                                  self.log[-1]["term"], len(self.log) - 1))
            if granted:
                self.voted_for = body["candidate"]
                self.reset_deadline()
                self.persist()
            return {"term": self.term, "granted": granted}

    def append(self, body):
        with self.lock:
            if body["term"] < self.term:
                return {"term": self.term, "success": False}
            self.become_follower(body["term"], body["leader"])
            previous = body["prev_index"]
            if previous >= len(self.log) or self.log[previous]["term"] != body["prev_term"]:
                return {"term": self.term, "success": False}
            index = previous + 1
            for entry in body["entries"]:
                if index < len(self.log) and self.log[index]["term"] != entry["term"]:
                    if index <= self.commit:
                        raise AssertionError("attempt to replace committed entry")
                    self.log = self.log[:index]
                if index == len(self.log):
                    self.log.append(entry)
                index += 1
            # Only commit through entries demonstrated by this RPC, not an
            # unverified suffix already present on this follower.
            self.commit = max(self.commit, min(body["leader_commit"], index - 1))
            self.persist()
            self.apply_committed()
            self.changed.notify_all()
            return {"term": self.term, "success": True, "match": index - 1}

    def rpc(self, peer, endpoint, body):
        with self.lock:
            if peer in self.blocked:
                return None
        try:
            code, result = request(self.peers[peer] + endpoint,
                                   dict(body, sender=self.id), timeout=0.25)
            return result if code == 200 else None
        except (URLError, TimeoutError, OSError, ValueError):
            return None

    def election(self):
        with self.lock:
            if self.role == "leader" or time.monotonic() < self.deadline:
                return
            self.term += 1
            term = self.term
            self.role, self.leader, self.voted_for = "candidate", None, self.id
            self.reset_deadline()
            self.persist()
            body = {"term": term, "candidate": self.id,
                    "last_index": len(self.log) - 1, "last_term": self.log[-1]["term"]}
        with ThreadPoolExecutor(max_workers=max(1, len(self.peers))) as pool:
            responses = list(pool.map(lambda p: self.rpc(p, "/vote", body), self.peers))
        with self.lock:
            highest = max([r["term"] for r in responses if r] + [self.term])
            if highest > self.term:
                self.become_follower(highest)
            if self.term != term or self.role != "candidate":
                return
            votes = 1 + sum(bool(r and r["granted"]) for r in responses)
            if votes >= self.majority:
                self.role, self.leader = "leader", self.id
                self.next_index = {p: len(self.log) for p in self.peers}
                self.match_index = {p: 0 for p in self.peers}
                # Commit a current-term no-op to establish the new term.
                self.log.append({"term": self.term, "command": {"op": "noop"}})
                self.persist()

    def replicate_peer(self, peer):
        with self.peer_locks[peer]:
            with self.lock:
                if self.role != "leader":
                    return
                term, start = self.term, self.next_index[peer]
                body = {"term": term, "leader": self.id, "prev_index": start - 1,
                        "prev_term": self.log[start - 1]["term"],
                        "entries": self.log[start:], "leader_commit": self.commit}
            result = self.rpc(peer, "/append", body)
            if not result:
                return
            with self.lock:
                if result["term"] > self.term:
                    self.become_follower(result["term"])
                if self.role != "leader" or self.term != term:
                    return
                if result["success"]:
                    self.match_index[peer] = result["match"]
                    self.next_index[peer] = result["match"] + 1
                else:
                    self.next_index[peer] = max(1, start - 1)

    def replicate(self):
        with ThreadPoolExecutor(max_workers=max(1, len(self.peers))) as pool:
            list(pool.map(self.replicate_peer, self.peers))
        with self.lock:
            if self.role != "leader":
                return
            for index in range(len(self.log) - 1, self.commit, -1):
                replicated = 1 + sum(match >= index for match in self.match_index.values())
                if replicated >= self.majority and self.log[index]["term"] == self.term:
                    self.commit = index
                    self.persist()
                    self.apply_committed()
                    self.changed.notify_all()
                    break

    def command(self, body):
        if body.get("op") not in ("put", "read") or not isinstance(body.get("key"), str):
            return 400, {"error": "op must be put/read and key must be a string"}
        if not isinstance(body.get("request_id"), str) or not body["request_id"]:
            return 400, {"error": "request_id required; reuse it after timeout"}
        if body["op"] == "put" and "value" not in body:
            return 400, {"error": "value required"}
        with self.lock:
            if self.role != "leader":
                return 409, {"error": "not leader", "leader": self.leader}
            term = self.term
            # Reads also use a quorum log barrier, including retries. A cached
            # read on an isolated former leader would be stale.
            self.log.append({"term": term, "command": body})
            index = len(self.log) - 1
            self.persist()
            deadline = time.monotonic() + 2.5
            while self.commit < index and self.role == "leader" and self.term == term:
                remaining = deadline - time.monotonic()
                if remaining <= 0:
                    return 504, {"error": "quorum timeout; outcome unknown", "request_id": body["request_id"]}
                self.changed.wait(remaining)
            if self.commit < index or body["request_id"] not in self.results:
                return 409, {"error": "leadership changed; retry same request_id", "leader": self.leader}
            return 200, dict(self.results[body["request_id"]], term=term)

    def status(self):
        with self.lock:
            return {"id": self.id, "role": self.role, "term": self.term,
                    "leader": self.leader, "commit": self.commit, "applied": self.applied,
                    "log": list(self.log), "kv": dict(self.kv), "blocked": sorted(self.blocked)}

    def run(self):
        while not self.stopped.wait(0.06):
            with self.lock:
                leader = self.role == "leader"
            if leader:
                self.replicate()
            else:
                self.election()


def serve(node, port):
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def send_json(self, code, body):
            data = json.dumps(body).encode("utf-8")
            self.send_response(code)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            try:
                self.wfile.write(data)
            except (BrokenPipeError, ConnectionResetError):
                pass

        def do_GET(self):
            self.send_json(200, node.status()) if self.path == "/status" else self.send_json(404, {})

        def do_POST(self):
            try:
                body = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))))
                if self.path in ("/vote", "/append"):
                    with node.lock:
                        if body.get("sender") in node.blocked:
                            self.send_json(503, {"error": "partition"})
                            return
                    self.send_json(200, node.vote(body) if self.path == "/vote" else node.append(body))
                elif self.path == "/command":
                    self.send_json(*node.command(body))
                elif self.path == "/fault":
                    with node.lock:
                        node.blocked = set(str(p) for p in body.get("block", []))
                    self.send_json(200, {"blocked": sorted(node.blocked)})
                else:
                    self.send_json(404, {})
            except (ValueError, KeyError, TypeError) as error:
                self.send_json(400, {"error": str(error)})

    server = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    worker = threading.Thread(target=node.run, daemon=True)
    worker.start()
    try:
        server.serve_forever(poll_interval=0.1)
    finally:
        node.stopped.set()
        server.server_close()
        worker.join(timeout=2)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--id", required=True)
    parser.add_argument("--peers", required=True, help='JSON object: {"1":"http://127.0.0.1:8201",...}')
    parser.add_argument("--directory", required=True)
    args = parser.parse_args()
    peer_map = json.loads(args.peers)
    port = int(peer_map[args.id].rsplit(":", 1)[1])
    serve(Node(args.id, peer_map, args.directory), port)
