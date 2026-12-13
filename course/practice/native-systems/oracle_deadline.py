"""Independent coroutine/event-calendar specification for the scheduling lab."""
from __future__ import annotations
import heapq
import re


def validate(tasks):
    if not 1 <= len(tasks) <= 20:
        raise ValueError("task count must be 1..20")
    seen = set()
    for task in tasks:
        if not re.fullmatch(r"[A-Za-z0-9_-]{1,24}", task["id"]) or task["id"] in seen:
            raise ValueError("invalid or duplicate ID")
        seen.add(task["id"])
        if not 0 <= task["release"] <= 200 or not 1 <= task["priority"] <= 99 or task["deadline"] < task["release"]:
            raise ValueError("invalid task timing/priority")
        held = set()
        if not 1 <= len(task["ops"]) <= 40:
            raise ValueError("invalid operation count")
        for kind, value in task["ops"]:
            if kind in ("C", "S"):
                if not 1 <= value <= 50:
                    raise ValueError("invalid duration")
            elif kind == "L":
                if value not in range(4) or value in held:
                    raise ValueError("invalid/recursive lock")
                held.add(value)
            elif kind == "U":
                if value not in held:
                    raise ValueError("unmatched unlock")
                held.remove(value)
            else:
                raise ValueError("unknown operation")
        if held or not any(kind == "C" for kind, _ in task["ops"]):
            raise ValueError("unreleased lock or no CPU work")


def encode(tasks, inheritance):
    lines = [f"{len(tasks)} {int(inheritance)}"]
    for task in tasks:
        lines.append(f"{task['id']} {task['release']} {task['priority']} {task['deadline']} {len(task['ops'])}")
        lines.extend(f"{kind} {value}" for kind, value in task["ops"])
    return "\n".join(lines) + "\n"


def decode(text):
    values = iter(text.split())
    try:
        count, inheritance = int(next(values)), int(next(values))
        if count not in range(1, 21) or inheritance not in (0, 1):
            raise ValueError("invalid header")
        tasks = []
        for _ in range(count):
            identifier = next(values)
            release, priority, deadline, length = [int(next(values)) for _ in range(4)]
            if length not in range(1, 41):
                raise ValueError("invalid operation count")
            ops = [(next(values), int(next(values))) for _ in range(length)]
            tasks.append(dict(id=identifier, release=release, priority=priority, deadline=deadline, ops=ops))
        if next(values, None) is not None:
            raise ValueError("trailing data")
    except (StopIteration, TypeError) as error:
        raise ValueError("incomplete trace") from error
    validate(tasks)
    return tasks, bool(inheritance)


def simulate(tasks, inheritance):
    validate(tasks)
    specs = {task["id"]: task for task in tasks}
    streams = {key: iter(task["ops"]) for key, task in specs.items()}
    operation = {key: next(stream) for key, stream in streams.items()}
    events = [(task["release"], key) for key, task in specs.items()]
    heapq.heapify(events)
    ready, owner, waiting_for, remaining, started, finished = set(), {}, {}, {}, {}, {}
    timeline = []
    now = 0
    status = "completed"

    def effective(key, ancestry=frozenset()):
        if key in ancestry:
            raise ValueError("deadlock in donation graph")
        base = specs[key]["priority"]
        if inheritance:
            donors = [other for other, lock in waiting_for.items() if owner.get(lock) == key]
            return max([base] + [effective(other, ancestry | {key}) for other in donors])
        return base

    def advance(key):
        operation[key] = next(streams[key], None)

    while len(finished) < len(tasks):
        while events and events[0][0] <= now:
            _, key = heapq.heappop(events)
            ready.add(key)
        for key in list(ready):
            if operation[key] is None:
                finished[key] = now
                ready.remove(key)
        if len(finished) == len(tasks):
            break
        if not ready:
            if not events:
                status = "deadlock"
                break
            while now < events[0][0]:
                timeline.append(dict(time=now, task="IDLE", effectivePriority=0))
                now += 1
            continue
        key = min(ready, key=lambda item: (-effective(item), specs[item]["release"], item))
        priority = effective(key)
        started.setdefault(key, now)
        kind, value = operation[key]
        if kind == "C":
            remaining.setdefault(key, value)
            timeline.append(dict(time=now, task=key, effectivePriority=priority))
            remaining[key] -= 1
            now += 1
            if remaining[key] == 0:
                del remaining[key]
                advance(key)
        elif kind == "L":
            if value not in owner:
                owner[value] = key
                advance(key)
            else:
                waiting_for[key] = value
                ready.remove(key)
        elif kind == "U":
            if owner.get(value) != key:
                raise ValueError("unlock by non-owner")
            del owner[value]
            for other in [task for task, lock in waiting_for.items() if lock == value]:
                del waiting_for[other]
                ready.add(other)
            advance(key)
        elif kind == "S":
            heapq.heappush(events, (now + value, key))
            ready.remove(key)
            advance(key)
    completions = [dict(id=key, release=specs[key]["release"], start=started.get(key), finish=finished.get(key),
                        deadline=specs[key]["deadline"],
                        miss=finished[key] > specs[key]["deadline"] if key in finished else None)
                   for key in sorted(specs)]
    blocked = [dict(id=key, lock=waiting_for[key], owner=owner[waiting_for[key]]) for key in sorted(waiting_for)]
    return dict(status=status, stoppedAt=now, blocked=blocked, tasks=completions, timeline=timeline)
