"""Durable local job queue: tenant-scoped IDs, lease fencing and atomic effects."""
import json
import sqlite3
from contextlib import contextmanager, closing

class Conflict(ValueError):
    pass

class Queue:
    def __init__(self,path,max_attempts=3):
        self.path=str(path);self.max_attempts=max_attempts
        with closing(self.connect()) as db:
            db.executescript("""
            CREATE TABLE IF NOT EXISTS jobs(
              tenant TEXT NOT NULL, id TEXT NOT NULL, payload TEXT NOT NULL,
              state TEXT NOT NULL DEFAULT 'pending', available REAL NOT NULL,
              lease_until REAL NOT NULL DEFAULT 0, generation INTEGER NOT NULL DEFAULT 0,
              attempts INTEGER NOT NULL DEFAULT 0, result TEXT,
              PRIMARY KEY(tenant,id));
            CREATE TABLE IF NOT EXISTS effects(
              tenant TEXT NOT NULL,id TEXT NOT NULL,result TEXT NOT NULL,
              PRIMARY KEY(tenant,id));
            CREATE INDEX IF NOT EXISTS ready ON jobs(state,available);
            """)

    def connect(self):
        db=sqlite3.connect(self.path,timeout=10)
        db.row_factory=sqlite3.Row
        return db

    @contextmanager
    def transaction(self):
        db=self.connect()
        try:
            db.execute("BEGIN IMMEDIATE")
            yield db
            db.commit()
        except BaseException:
            db.rollback()
            raise
        finally:
            db.close()

    def enqueue(self,tenant,identifier,payload,now):
        encoded=json.dumps(payload,sort_keys=True,separators=(",",":"))
        with self.transaction() as db:
            previous=db.execute("SELECT payload FROM jobs WHERE tenant=? AND id=?",(tenant,identifier)).fetchone()
            if previous:
                if previous["payload"]!=encoded:
                    raise Conflict("same tenant and ID have a different payload")
                return False
            db.execute("INSERT INTO jobs(tenant,id,payload,available) VALUES(?,?,?,?)",(tenant,identifier,encoded,now))
            return True

    def claim(self,now,lease_seconds=1):
        with self.transaction() as db:
            db.execute("UPDATE jobs SET state='dead' WHERE state='leased' AND lease_until<=? AND attempts>=?",
                       (now,self.max_attempts))
            row=db.execute("""SELECT * FROM jobs WHERE attempts<? AND
                ((state='pending' AND available<=?) OR (state='leased' AND lease_until<=?))
                ORDER BY available,tenant,id LIMIT 1""",(self.max_attempts,now,now)).fetchone()
            if not row:
                return None
            generation=row["generation"]+1
            db.execute("""UPDATE jobs SET state='leased',generation=?,attempts=attempts+1,lease_until=?
                          WHERE tenant=? AND id=?""",(generation,now+lease_seconds,row["tenant"],row["id"]))
            return {"tenant":row["tenant"],"id":row["id"],"payload":json.loads(row["payload"]),
                    "generation":generation,"attempt":row["attempts"]+1,"lease_until":now+lease_seconds}

    def complete(self,lease,result,now):
        with self.transaction() as db:
            row=db.execute("""SELECT state,generation,lease_until FROM jobs WHERE tenant=? AND id=?""",
                           (lease["tenant"],lease["id"])).fetchone()
            if not row or row["state"]!="leased" or row["generation"]!=lease["generation"] or row["lease_until"]<=now:
                return False
            encoded=json.dumps(result,sort_keys=True)
            db.execute("INSERT INTO effects(tenant,id,result) VALUES(?,?,?)",
                       (lease["tenant"],lease["id"],encoded))
            db.execute("UPDATE jobs SET state='done',result=? WHERE tenant=? AND id=?",
                       (encoded,lease["tenant"],lease["id"]))
            return True

    def fail(self,lease,now):
        with self.transaction() as db:
            row=db.execute("""SELECT * FROM jobs WHERE tenant=? AND id=?""",(lease["tenant"],lease["id"])).fetchone()
            if not row or row["state"]!="leased" or row["generation"]!=lease["generation"] or row["lease_until"]<=now:
                return False
            state="dead" if row["attempts"]>=self.max_attempts else "pending"
            delay=min(8,2**(row["attempts"]-1))
            db.execute("UPDATE jobs SET state=?,available=?,lease_until=0 WHERE tenant=? AND id=?",
                       (state,now+delay,lease["tenant"],lease["id"]))
            return True

    def get(self,tenant,identifier):
        with closing(self.connect()) as db:
            row=db.execute("SELECT * FROM jobs WHERE tenant=? AND id=?",(tenant,identifier)).fetchone()
            return dict(row) if row else None

    def metrics(self,now):
        with closing(self.connect()) as db:
            counts={row[0]:row[1] for row in db.execute("SELECT state,count(*) FROM jobs GROUP BY state")}
            oldest=db.execute("SELECT min(available) FROM jobs WHERE state='pending'").fetchone()[0]
            effects=db.execute("SELECT count(*) FROM effects").fetchone()[0]
            attempts=db.execute("SELECT coalesce(sum(attempts),0) FROM jobs").fetchone()[0]
        return {"states":counts,"effects":effects,"attempts":attempts,
                "oldest_pending_seconds":max(0,now-oldest) if oldest is not None else 0}
