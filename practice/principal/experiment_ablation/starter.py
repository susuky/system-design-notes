"""Repair permission, version, deletion and language handling."""
import re

def retrieve(query,documents):
    terms=set(re.findall(r"[a-z0-9]+",query["text"].lower()))
    best=None
    best_score=0
    for document in documents:
        # BUG: this searches every tenant and every historical version.
        words=set(re.findall(r"[a-z0-9]+",(document["title"]+" "+document["text"]).lower()))
        score=len(terms&words)
        if score>best_score:
            best_score=score
            best={"id":document["id"],"version":document["version"]}
    return best
