"""Reference implementation of atomic transfer and monotonic projection."""
import json

class Conflict(ValueError):
    pass

def transfer(db,payload):
    operation_id=payload["operation_id"]
    source,target,amount=payload["source"],payload["target"],payload["amount"]
    if not isinstance(operation_id,str) or not operation_id:
        raise ValueError("operation_id required")
    if not isinstance(amount,int) or isinstance(amount,bool) or amount<=0 or source==target:
        raise ValueError("invalid transfer")
    db.execute("BEGIN IMMEDIATE")
    try:
        prior=db.execute("SELECT source,target,amount,result FROM operations WHERE operation_id=?",(operation_id,)).fetchone()
        if prior:
            if (source,target,amount)!=prior[:3]:
                raise Conflict("operation_id already used with different content")
            db.commit()
            return json.loads(prior[3])
        balance=db.execute("SELECT balance FROM accounts WHERE id=?",(source,)).fetchone()
        target_row=db.execute("SELECT balance FROM accounts WHERE id=?",(target,)).fetchone()
        if balance is None or target_row is None or balance[0]<amount:
            raise ValueError("unknown account or insufficient funds")
        db.execute("UPDATE accounts SET balance=balance-?,version=version+1 WHERE id=?",(amount,source))
        db.execute("UPDATE accounts SET balance=balance+?,version=version+1 WHERE id=?",(amount,target))
        result={"operation_id":operation_id,"source":source,"target":target,"amount":amount}
        db.execute("INSERT INTO operations VALUES(?,?,?,?,?)",(operation_id,source,target,amount,json.dumps(result)))
        snapshots=[{"account_id":row[0],"balance":row[1],"version":row[2],"deleted":False} for row in db.execute("SELECT id,balance,version FROM accounts WHERE id IN (?,?) ORDER BY id",(source,target))]
        db.execute("INSERT INTO outbox(operation_id,payload) VALUES(?,?)",(operation_id,json.dumps({"operation_id":operation_id,"accounts":snapshots})))
        db.commit()
        return result
    except BaseException:
        db.rollback()
        raise

def project(state,event):
    account_id=event["account_id"]
    prior=state.get(account_id)
    if prior is None or event["version"]>prior["version"]:
        state[account_id]=dict(event)
    return state
