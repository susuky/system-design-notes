"""Four explicit ablations share one retrieval and scoring contract."""
import re

ALIASES={"reimbursement":"refund","reattempt":"retry","退款":"refund","重試":"retry","權限":"permission"}

def tokens(text,expand=False):
    values=set(re.findall(r"[a-z0-9]+|[\u4e00-\u9fff]+",text.lower()))
    if expand:
        values.update(ALIASES.get(value,value) for value in list(values))
    return values

def retrieve(query,documents,mode="full"):
    if mode not in {"raw","permissions","temporal","full"}:
        raise ValueError(mode)
    candidates=list(documents)
    if mode!="raw":
        candidates=[doc for doc in candidates if doc["tenant"] in {"public",query["tenant"]}]
    if mode in {"temporal","full"}:
        latest={}
        for doc in candidates:
            if doc["effective"]>query["day"]:
                continue
            prior=latest.get(doc["id"])
            if prior is None or (doc["effective"],doc["version"])>(prior["effective"],prior["version"]):
                latest[doc["id"]]=doc
        candidates=[doc for doc in latest.values() if not doc["deleted"]]
    terms=tokens(query["text"],expand=mode=="full")
    ranked=[]
    for doc in candidates:
        score=len(terms&tokens(doc["title"]+" "+doc["text"]))
        if score:
            ranked.append((-score,doc["id"],-doc["version"],doc))
    if not ranked:
        return None
    doc=min(ranked,key=lambda item:item[:3])[3]
    return {"id":doc["id"],"version":doc["version"]}
