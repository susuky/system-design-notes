"""Repair the retry and replay bugs, then run python test_project.py."""
import json

class Conflict(ValueError):
    pass

def transfer(db,payload):
    operation_id=payload["operation_id"]
    source,target,amount=payload["source"],payload["target"],payload["amount"]
    if not isinstance(amount,int) or isinstance(amount,bool) or amount<=0 or source==target:
        raise ValueError("invalid transfer")
    db.execute("BEGIN IMMEDIATE")
    try:
        balance=db.execute("SELECT balance FROM accounts WHERE id=?",(source,)).fetchone()
        target_row=db.execute("SELECT balance FROM accounts WHERE id=?",(target,)).fetchone()
        if balance is None or target_row is None or balance[0]<amount:
            raise ValueError("unknown account or insufficient funds")
        # BUG: a retried operation reaches these updates again.
        db.execute("UPDATE accounts SET balance=balance-?,version=version+1 WHERE id=?",(amount,source))
        db.execute("UPDATE accounts SET balance=balance+?,version=version+1 WHERE id=?",(amount,target))
        result={"operation_id":operation_id,"source":source,"target":target,"amount":amount}
        db.execute("INSERT OR REPLACE INTO operations VALUES(?,?,?,?,?)",(operation_id,source,target,amount,json.dumps(result)))
        db.execute("INSERT INTO outbox(operation_id,payload) VALUES(?,?)",(operation_id,json.dumps(result)))
        db.commit()
        return result
    except BaseException:
        db.rollback()
        raise

def project(state,event):
    # BUG: arrival order may differ from source version order.
    state[event["account_id"]]=dict(event)
    return state
