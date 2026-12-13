// Fix the expiry/fencing/idempotency bugs. All time is injected, not wall-clock.
#[derive(Default)]
pub struct LeaseManager { token: u64 }
impl LeaseManager {
    pub fn new() -> Self { Self::default() }
    pub fn acquire(&mut self, _now: i64, _ttl: i64) -> Result<Option<u64>, &'static str> {
        self.token += 1; Ok(Some(self.token))
    }
    pub fn ack(&mut self, token: u64, _now: i64) -> Result<bool, &'static str> { Ok(token == self.token) }
}
