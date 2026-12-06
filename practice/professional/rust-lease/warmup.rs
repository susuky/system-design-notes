fn inspect(values: &[i32]) -> usize { values.len() }
fn consume(values: Vec<i32>) -> usize { values.len() }
fn increment(value: &mut usize) { *value += 1; }
fn deadline(now: i64, ttl: i64) -> Result<i64, &'static str> {
    now.checked_add(ttl).ok_or("time overflow")
}
fn main() {
    let jobs = vec![7, 9];
    let borrowed = inspect(&jobs);
    let moved = consume(jobs);
    // First exercise: add println!("{}", jobs.len()); here. Explain E0382.
    let mut completed = 0;
    increment(&mut completed);
    let no_owner: Option<u64> = None;
    let valid = deadline(10, 5);
    let overflow = deadline(i64::MAX, 1);
    println!("borrowed={borrowed} moved={moved} completed={completed} no_owner={}", no_owner.is_none());
    let checks = [
        ("borrow", borrowed == 2),
        ("move", moved == 2),
        ("mutable-borrow", completed == 1),
        ("option-result", no_owner.is_none() && valid == Ok(15) && overflow.is_err()),
    ];
    for (name, passed) in checks { println!("{} {name}", if passed {"PASS"} else {"FAIL"}); }
    if checks.iter().any(|(_, passed)| !passed) { std::process::exit(1); }
}
