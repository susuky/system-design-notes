"""Small inspectable edge cases plus reproducible generated variants."""
import random


def task(identifier, release, priority, deadline, *ops):
    return dict(id=identifier, release=release, priority=priority, deadline=deadline, ops=list(ops))


def deadline_cases(seed=0, count=8):
    rng = random.Random(seed)
    cases = [dict(name="priority-inversion", tasks=[
        task("LOW", 0, 1, 30, ("L", 0), ("C", 4), ("U", 0), ("C", 2)),
        task("HIGH", 1, 3, 5, ("L", 0), ("C", 1), ("U", 0)),
        task("MED", 2, 2, 20, ("C", 6))]),
        dict(name="idle-and-wakeup", tasks=[task("A", 3, 2, 9, ("C", 1), ("S", 3), ("C", 1)), task("B", 4, 1, 8, ("C", 1))]),
        dict(name="same-priority-tie", tasks=[task("Z", 2, 4, 15, ("C", 2)), task("A", 2, 4, 15, ("C", 3)), task("EARLY", 1, 4, 15, ("C", 2))]),
        dict(name="transitive-donation", tasks=[task("LOW", 0, 1, 40, ("L", 0), ("C", 4), ("U", 0), ("C", 1)),
            task("MIDLOCK", 1, 2, 40, ("L", 1), ("L", 0), ("C", 1), ("U", 0), ("U", 1)),
            task("HIGH", 2, 4, 8, ("L", 1), ("C", 1), ("U", 1)), task("CPU", 3, 3, 40, ("C", 6))])]
    cases.append(dict(name="two-lock-deadlock", tasks=[
        task("A", 0, 1, 100, ("L", 0), ("C", 1), ("S", 2), ("L", 1), ("U", 1), ("U", 0)),
        task("B", 1, 2, 100, ("L", 1), ("C", 1), ("L", 0), ("U", 0), ("U", 1), ("C", 1))]))
    for index in range(count):
        shift, critical, medium, high = rng.randrange(5), rng.randint(3, 7), rng.randint(3, 9), rng.randint(1, 3)
        cases.append(dict(name=f"generated-{seed}-{index}", tasks=[
            task("LOW", shift, 1, shift + 60, ("L", 0), ("C", critical), ("U", 0), ("C", rng.randint(1, 4))),
            task("HIGH", shift + 1, 3, shift + critical + high, ("L", 0), ("C", high), ("U", 0)),
            task("MED", shift + 2, 2, shift + 60, ("C", medium))]))
    return cases


def invalid_deadline():
    return ["1 1\nA -1 2 9 1\nC 1\n", "1 1\nA 0 2 9 2\nU 0\nC 1\n", "1 1\nA 0 2 9 1\nC 0\n",
            "2 1\nA 0 2 9 1\nC 1\nA 0 2 9 1\nC 1\n", "1 1\nA 0 2 9 3\nL 0\nL 0\nC 1\n", "1 2\nA 0 2 9 1\nC 1\n"]


def ir_cases(seed=0, count=8):
    rng = random.Random(seed)
    cases = [dict(name="wraparound-not-undefined", program=[("const",0,2147483647),("const",1,1),("add",2,0,1),("emit",2),("mul",3,1,1)], optimize=True),
        dict(name="unused-divide-by-zero-still-traps", program=[("const",0,7),("const",1,0),("div",2,0,1),("emit",0)], optimize=False),
        dict(name="signed-division-overflow-still-traps", program=[("const",0,-2147483648),("const",1,-1),("div",2,0,1),("emit",1)], optimize=False),
        dict(name="store-load-alias", program=[("load",0,0),("const",1,9),("store",0,1),("load",2,0),("emit",0),("emit",2),("load",3,3)], optimize=True),
        dict(name="preserve-effects-before-trap", program=[("const",0,21),("store",2,0),("emit",0),("load",1,0),("const",2,0),("div",3,1,2),("store",2,2)], optimize=False),
        dict(name="truncation-toward-zero", program=[("const",0,-7),("const",1,3),("div",2,0,1),("emit",2),("add",3,0,1)], optimize=True),
        dict(name="unused-memory-division", program=[("load",0,0),("load",1,1),("div",2,0,1),("const",3,17),("emit",3)], optimize=False)]
    cases.extend([
        dict(name="sub-order-forward", program=[("const",0,7),("const",1,3),("sub",2,0,1),("emit",2)], optimize=True),
        dict(name="sub-order-reverse", program=[("const",0,3),("const",1,7),("sub",2,0,1),("emit",2)], optimize=True),
        dict(name="sub-wrap-min", program=[("const",0,-2147483648),("const",1,1),("sub",2,0,1),("emit",2)], optimize=True),
        dict(name="sub-wrap-max", program=[("const",0,2147483647),("const",1,-1),("sub",2,0,1),("emit",2)], optimize=True),
        dict(name="sub-memory-derived", program=[("load",0,0),("load",1,1),("sub",2,0,1),("sub",3,1,0),("emit",2),("emit",3),("const",4,9)], optimize=True),
    ])
    for index in range(count):
        a,b=(rng.choice((-1,1))*rng.randint(1,50000) for _ in range(2))
        left,right=(0,1) if index%2==0 else (1,0)
        program=[("const",0,a),("const",1,b),("sub",2,left,right),("emit",2),
                 ("add",3,2,right),("mul",4,3,1),("const",5,rng.choice([-3,-1,1,3])),
                 ("div",6,4,5),("load",7,0),("sub",8,7,6),("store",1,8),
                 ("load",9,1),("emit",9),("mul",10,0,0),("load",11,3)]
        cases.append(dict(name=f"generated-{seed}-{index}",program=program,optimize=True))
    memories=[[0,0,0,0],[2147483647,-1,-2147483648,7],[-2147483648,-1,3,9],[13,2,-5,7]]
    memories.extend([[rng.randint(-2**31,2**31-1) for _ in range(4)] for _ in range(4)])
    return cases,memories


def invalid_ir():
    return ["1\nemit 5\n", "2\nconst 0 1\nconst 0 2\n", "1\nload 0 4\n", "1\nconst 0 2147483648\n", "1\nmystery 0 1\n"]

