import tempfile
import unittest
import threading
from concurrent.futures import ThreadPoolExecutor
from cluster import Cluster, wait_until
from node import Node, up_to_date


class ProtocolRules(unittest.TestCase):
    def test_replaced_waiting_command_returns_retry(self):
        with tempfile.TemporaryDirectory() as directory:
            node = Node("1", {}, directory)
            node.role, node.term = "leader", 1
            results, errors = [], []
            def call():
                try:
                    results.append(node.command({"op": "put", "key": "x", "value": 1, "request_id": "waiting"}))
                except Exception as error:
                    errors.append(error)
            worker = threading.Thread(target=call)
            worker.start()
            wait_until(lambda: len(node.log) == 2)
            with node.lock:
                node.term, node.role = 2, "follower"
                node.log[1] = {"term": 2, "command": {"op": "put", "key": "x", "value": 2, "request_id": "replacement"}}
                node.commit = 1
                node.apply_committed()
                node.changed.notify_all()
            worker.join(timeout=3)
            self.assertFalse(worker.is_alive())
            self.assertFalse(errors)
            self.assertEqual(results[0][0], 409)

    def test_log_freshness_orders_term_before_length(self):
        self.assertFalse(up_to_date(2, 100, 3, 2))
        self.assertTrue(up_to_date(4, 1, 3, 20))
        self.assertTrue(up_to_date(3, 20, 3, 20))
        self.assertFalse(up_to_date(3, 19, 3, 20))

    def test_vote_survives_process_state_recreation(self):
        with tempfile.TemporaryDirectory() as directory:
            node = Node("1", {}, directory)
            self.assertTrue(node.vote({"term": 2, "candidate": "2", "last_index": 0, "last_term": 0})["granted"])
            restarted = Node("1", {}, directory)
            self.assertFalse(restarted.vote({"term": 2, "candidate": "3", "last_index": 0, "last_term": 0})["granted"])
            self.assertTrue(restarted.vote({"term": 3, "candidate": "3", "last_index": 0, "last_term": 0})["granted"])

    def test_append_rejects_bad_prefix_and_keeps_unmentioned_suffix(self):
        with tempfile.TemporaryDirectory() as directory:
            node = Node("1", {}, directory)
            entry = {"term": 1, "command": {"op": "put", "key": "x", "value": 3, "request_id": "x"}}
            rpc = {"term": 1, "leader": "2", "prev_index": 0, "prev_term": 0,
                   "entries": [entry], "leader_commit": 0}
            self.assertTrue(node.append(rpc)["success"])
            self.assertFalse(node.append(dict(rpc, prev_index=1, prev_term=9, entries=[]))["success"])
            node.append(dict(rpc, entries=[], leader_commit=1))
            self.assertEqual(len(node.log), 2)
            self.assertEqual(node.commit, 0)  # empty RPC established only prefix index 0
            node.append(dict(rpc, prev_index=1, prev_term=1, entries=[], leader_commit=1))
            self.assertEqual(node.kv["x"], 3)

    def test_leader_does_not_count_old_term_to_advance_commit(self):
        with tempfile.TemporaryDirectory() as directory:
            node = Node("1", {}, directory)
            node.term, node.role = 2, "leader"
            node.log.append({"term": 1, "command": {"op": "noop"}})
            node.replicate()
            self.assertEqual(node.commit, 0)
            node.log.append({"term": 2, "command": {"op": "noop"}})
            node.replicate()
            self.assertEqual(node.commit, 2)


class RealProcesses(unittest.TestCase):
    def test_concurrent_writes_have_one_committed_order(self):
        with Cluster() as cluster:
            leader = cluster.leader()
            def write(value):
                code, result = cluster.command({"op": "put", "key": "shared", "value": value,
                                                "request_id": "parallel-%d" % value}, leader)
                self.assertEqual(code, 200)
                return result["index"], value
            with ThreadPoolExecutor(max_workers=6) as pool:
                results = list(pool.map(write, range(24)))
            self.assertEqual(len(set(index for index, _ in results)), 24)
            expected = max(results)[1]
            self.assertEqual(cluster.command({"op": "read", "key": "shared", "request_id": "parallel-read"})[1]["value"], expected)
            wait_until(lambda: cluster.converged("shared", expected))
            cluster.assert_committed_prefix()

    def test_minority_cannot_commit_and_uncommitted_suffix_is_repaired(self):
        with Cluster() as cluster:
            old = cluster.leader()
            self.assertEqual(cluster.command({"op": "put", "key": "x", "value": 1, "request_id": "one"})[0], 200)
            wait_until(lambda: cluster.converged("x", 1))
            cluster.partition(old)
            code, _ = cluster.command({"op": "put", "key": "x", "value": 99, "request_id": "minority"}, old)
            self.assertEqual(code, 504)
            self.assertEqual(cluster.status(old)["kv"]["x"], 1)
            # A stale leader must also fail a read rather than return old state.
            self.assertEqual(cluster.command({"op": "read", "key": "x", "request_id": "isolated-read"}, old)[0], 504)
            new = cluster.leader(exclude=[old])
            self.assertEqual(cluster.command({"op": "put", "key": "x", "value": 2, "request_id": "two"}, new)[0], 200)
            cluster.assert_committed_prefix()
            cluster.heal()
            wait_until(lambda: cluster.converged("x", 2))
            cluster.assert_committed_prefix()
            self.assertNotIn("minority", [e["command"].get("request_id") for e in cluster.status(old)["log"]])

    def test_leader_crash_retry_and_complete_cluster_restart(self):
        with Cluster() as cluster:
            body = {"op": "put", "key": "stock", "value": 7, "request_id": "same-operation"}
            code, first = cluster.command(body)
            self.assertEqual(code, 200)
            wait_until(lambda: cluster.converged("stock", 7))
            old = cluster.leader()
            cluster.stop(old)
            code, retry = cluster.command(body)
            self.assertEqual(code, 200)
            self.assertEqual(retry["index"], first["index"])
            self.assertEqual(cluster.command({"op": "read", "key": "stock", "request_id": "read-1"})[1]["value"], 7)
            cluster.start(old)
            wait_until(lambda: cluster.converged("stock", 7))
            cluster.assert_committed_prefix()
            for node_id in list(cluster.processes):
                cluster.stop(node_id)
            cluster.start_all()
            self.assertEqual(cluster.command({"op": "read", "key": "stock", "request_id": "read-2"})[1]["value"], 7)
            cluster.assert_committed_prefix()


if __name__ == "__main__":
    unittest.main(verbosity=2)
