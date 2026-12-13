"""Original procedural maintenance documents; every source stays in one split."""
def documents():
    services=("index","ledger","search","queue","cache","router","catalog","trainer",
              "gateway","billing","metrics","recommender","ingest","ranking","archive",
              "scheduler","notifier","parser","encoder","replica","worker","checkout",
              "feature","tokenizer","sampler","exporter","retriever","monitor","session","planner")
    rows=[]
    for i,name in enumerate(services):
        for version in range(3):
            text=("The "+name+" service checks its queue before accepting work. "
                  "When a request repeats, return the saved result. "
                  "If the lease expires, another worker may retry the task. "
                  "Measure successful requests and latency together. "
                  "During incident "+str(i)+" version "+str(version)+", inspect the oldest pending item. "
                  "Change one condition, compare the result, and explain the failure.")
            rows.append({"group":name,"text":text})
    return rows
