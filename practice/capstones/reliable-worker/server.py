"""Local HTTP ingress; worker.py consumes the same durable queue in another process."""
import argparse
import importlib
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
import json
import time
from urllib.parse import urlsplit,parse_qs

def make_server(host,port,database,module):
    api=importlib.import_module(module)
    queue=api.Queue(database)
    class Handler(BaseHTTPRequestHandler):
        def log_message(self,*args):pass
        def send(self,status,body):
            data=json.dumps(body).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type","application/json")
            self.send_header("Content-Length",str(len(data)))
            self.end_headers();self.wfile.write(data)
        def do_POST(self):
            if self.path!="/jobs":
                self.send(404,{"error":"route not found"});return
            try:
                data=json.loads(self.rfile.read(int(self.headers.get("Content-Length",0))))
                tenant,identifier,payload=data["tenant"],data["id"],data["payload"]
                if not isinstance(tenant,str) or not tenant or not isinstance(identifier,str) or not identifier:
                    raise ValueError("tenant and id must be nonempty strings")
                if not isinstance(payload,dict) or not isinstance(payload.get("values"),list) or any(
                    type(value) not in (int,float) for value in payload["values"]):
                    raise ValueError("payload.values must be numbers")
                created=queue.enqueue(tenant,identifier,payload,time.time())
                self.send(202 if created else 200,{"id":identifier,"created":created})
            except api.Conflict as error:self.send(409,{"error":str(error)})
            except NotImplementedError as error:self.send(501,{"error":str(error)})
            except (KeyError,ValueError,TypeError) as error:self.send(400,{"error":str(error)})
        def do_GET(self):
            parsed=urlsplit(self.path)
            if parsed.path=="/healthz":
                self.send(200,{"ready":True});return
            if parsed.path=="/metrics":
                self.send(200,queue.metrics(time.time()));return
            query=parse_qs(parsed.query)
            if parsed.path=="/jobs" and query.get("tenant") and query.get("id"):
                row=queue.get(query["tenant"][0],query["id"][0])
                self.send(200 if row else 404,row or {"error":"not found"});return
            self.send(404,{"error":"route not found"})
    return ThreadingHTTPServer((host,port),Handler)

if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--db",default="queue.db")
    parser.add_argument("--module",default="starter")
    parser.add_argument("--port",type=int,default=8091)
    parser.add_argument("--host",default="127.0.0.1")
    args=parser.parse_args()
    server=make_server(args.host,args.port,args.db,args.module)
    print(json.dumps({"url":"http://%s:%s"%server.server_address}),flush=True)
    try:server.serve_forever(poll_interval=.1)
    finally:server.server_close()
