"""Local HTTP + SQLite lab. Bind only to loopback; port 0 allocates a free port."""
import argparse
import importlib
import json
import socket
import sqlite3
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

def initialize(path):
    with sqlite3.connect(path) as db:
        db.executescript("""
        CREATE TABLE IF NOT EXISTS accounts(id TEXT PRIMARY KEY,balance INTEGER NOT NULL,version INTEGER NOT NULL DEFAULT 0);
        CREATE TABLE IF NOT EXISTS operations(operation_id TEXT PRIMARY KEY,source TEXT,target TEXT,amount INTEGER,result TEXT);
        CREATE TABLE IF NOT EXISTS outbox(seq INTEGER PRIMARY KEY AUTOINCREMENT,operation_id TEXT,payload TEXT);
        """)
        db.executemany("INSERT OR IGNORE INTO accounts(id,balance) VALUES(?,?)",[("a",1000),("b",1000)])

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--db",default="ledger.sqlite")
    parser.add_argument("--port",type=int,default=0)
    parser.add_argument("--implementation",choices=["starter","reference"],default="starter")
    parser.add_argument("--ready-file")
    args=parser.parse_args()
    implementation=importlib.import_module(args.implementation)
    initialize(args.db)
    class Handler(BaseHTTPRequestHandler):
        def log_message(self,*args):
            pass
        def respond(self,status,payload):
            body=json.dumps(payload,ensure_ascii=False).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type","application/json")
            self.send_header("Content-Length",str(len(body)))
            self.end_headers()
            self.wfile.write(body)
        def do_GET(self):
            if self.path!="/state":
                return self.respond(404,{"error":"not found"})
            with sqlite3.connect(args.db,timeout=5) as db:
                accounts={row[0]:{"balance":row[1],"version":row[2]} for row in db.execute("SELECT id,balance,version FROM accounts")}
                operations=db.execute("SELECT COUNT(*) FROM operations").fetchone()[0]
                outbox=[{"seq":row[0],"operation_id":row[1],"payload":json.loads(row[2])} for row in db.execute("SELECT seq,operation_id,payload FROM outbox ORDER BY seq")]
            self.respond(200,{"accounts":accounts,"operations":operations,"outbox":outbox})
        def do_POST(self):
            if self.path!="/transfer":
                return self.respond(404,{"error":"not found"})
            try:
                length=int(self.headers.get("Content-Length","0"))
                payload=json.loads(self.rfile.read(length))
                with sqlite3.connect(args.db,timeout=5,isolation_level=None) as db:
                    result=implementation.transfer(db,payload)
                if payload.get("drop_ack"):
                    self.close_connection=True
                    self.connection.shutdown(socket.SHUT_RDWR)
                    self.connection.close()
                    return
                self.respond(200,result)
            except implementation.Conflict as error:
                self.respond(409,{"error":str(error)})
            except (ValueError,KeyError,TypeError) as error:
                self.respond(400,{"error":str(error)})
    server=ThreadingHTTPServer(("127.0.0.1",args.port),Handler)
    server.daemon_threads=True
    address="http://127.0.0.1:"+str(server.server_port)
    if args.ready_file:
        Path(args.ready_file).write_text(address,encoding="utf-8")
    print(json.dumps({"url":address}),flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()

if __name__=="__main__":
    main()
