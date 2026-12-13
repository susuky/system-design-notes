"""Fill the transaction boundaries. Keep the reference schema so tools can inspect both versions."""
from reference import Queue as Schema, Conflict

class Queue(Schema):
    def enqueue(self,tenant,identifier,payload,now):
        raise NotImplementedError("Atomically distinguish new, replayed and conflicting requests.")

    def claim(self,now,lease_seconds=1):
        raise NotImplementedError("Claim pending/expired work once and increase the fencing generation.")

    def complete(self,lease,result,now):
        raise NotImplementedError("Validate the lease and commit the effect with completion in one transaction.")

    def fail(self,lease,now):
        raise NotImplementedError("Release with exponential backoff, then dead-letter the final attempt.")
