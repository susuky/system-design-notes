#[derive(Default)]
pub struct LeaseManager { next: u64, active: Option<(u64, i64)>, acknowledged: Option<u64> }
impl LeaseManager {
    pub fn new() -> Self { Self::default() }
    pub fn acquire(&mut self, now: i64, ttl: i64) -> Result<Option<u64>, &'static str> {
        if now < 0 || ttl <= 0 { return Err("invalid time"); }
        let expires = now.checked_add(ttl).ok_or("time overflow")?;
        if self.acknowledged.is_some() { return Ok(None); }
        if self.active.map_or(false, |(_, until)| now < until) { return Ok(None); }
        self.next = self.next.checked_add(1).ok_or("token overflow")?;
        self.active = Some((self.next, expires));
        Ok(Some(self.next))
    }
    pub fn ack(&mut self, token: u64, now: i64) -> Result<bool, &'static str> {
        if now < 0 { return Err("invalid time"); }
        if let Some(done) = self.acknowledged { return Ok(done == token); }
        if self.active.map_or(false, |(held, until)| held == token && now < until) {
            self.acknowledged = Some(token); self.active = None; return Ok(true);
        }
        Ok(false)
    }
}
