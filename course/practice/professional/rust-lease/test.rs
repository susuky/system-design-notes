mod implementation;
use implementation::LeaseManager;
fn check(name: &str, f: fn()) -> bool {
    let ok = std::panic::catch_unwind(f).is_ok();
    println!("{} {}", if ok {"PASS"} else {"FAIL"}, name); ok
}
fn main() {
    let results = [
        check("exclusive", || { let mut m=LeaseManager::new();assert!(m.acquire(0,10).unwrap().is_some());assert_eq!(m.acquire(1,10).unwrap(),None); }),
        check("expiry", || { let mut m=LeaseManager::new();let a=m.acquire(0,10).unwrap().unwrap();assert!(!m.ack(a,10).unwrap());let b=m.acquire(10,10).unwrap().unwrap();assert!(b>a);assert!(m.ack(b,11).unwrap()); }),
        check("fencing", || { for ttl in 1..100 {let mut m=LeaseManager::new();let a=m.acquire(0,ttl).unwrap().unwrap();let b=m.acquire(ttl,ttl).unwrap().unwrap();assert!(!m.ack(a,ttl).unwrap());assert!(m.ack(b,ttl).unwrap());} }),
        check("idempotent-ack", || { let mut m=LeaseManager::new();let a=m.acquire(0,10).unwrap().unwrap();assert!(m.ack(a,5).unwrap());assert!(m.ack(a,500).unwrap());assert!(!m.ack(a+1,500).unwrap());assert_eq!(m.acquire(500,10).unwrap(),None); }),
        check("invalid-time", || { let mut m=LeaseManager::new();assert!(m.acquire(-1,10).is_err());assert!(m.acquire(0,0).is_err());assert!(m.acquire(i64::MAX,1).is_err());assert!(m.ack(1,-1).is_err()); })
    ];
    if results.iter().any(|x| !x) { std::process::exit(1); }
}
