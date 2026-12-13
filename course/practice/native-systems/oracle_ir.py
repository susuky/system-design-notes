"""Executable IR semantics; this module never imports the C++ reference pass."""
from __future__ import annotations

ARITHMETIC = {"add", "sub", "mul", "div"}
ARITY = {"const": 2, "load": 2, "store": 2, "emit": 1, **{op: 3 for op in ARITHMETIC}}
MIN, MAX = -(2**31), 2**31 - 1


def parse(text, allow_empty=False):
    lines = text.strip().splitlines()
    if not lines:
        raise ValueError("empty IR")
    count = int(lines[0])
    if count not in range(0 if allow_empty else 1, 501) or len(lines) != count + 1:
        raise ValueError("instruction count mismatch")
    program, defined = [], set()
    for line in lines[1:]:
        parts = line.split()
        op = parts[0]
        if op not in ARITY or len(parts) != ARITY[op] + 1:
            raise ValueError("unknown opcode/arity")
        args = tuple(int(part) for part in parts[1:])
        uses = args[1:] if op in ARITHMETIC else args[1:] if op == "store" else args if op == "emit" else ()
        if any(value not in defined for value in uses):
            raise ValueError("use before definition")
        if op not in {"store", "emit"}:
            if args[0] < 0 or args[0] in defined:
                raise ValueError("duplicate/negative SSA ID")
            defined.add(args[0])
        if op == "const" and not MIN <= args[1] <= MAX:
            raise ValueError("constant outside signed 32-bit range")
        if op == "load" and args[1] not in range(4) or op == "store" and args[0] not in range(4):
            raise ValueError("invalid memory slot")
        program.append((op, *args))
    return program


def encode(program):
    return str(len(program)) + "\n" + "\n".join(" ".join(map(str, instruction)) for instruction in program) + "\n"


def wrap(value):
    return (value + 2**31) % 2**32 - 2**31


def evaluate(program, memory):
    if len(memory) != 4 or any(not MIN <= value <= MAX for value in memory):
        raise ValueError("four signed 32-bit memory slots required")
    values, memory, emitted, trace = {}, list(memory), [], []
    for index, instruction in enumerate(program):
        op, *args = instruction
        if op == "const":
            values[args[0]] = args[1]
        elif op == "load":
            values[args[0]] = memory[args[1]]
        elif op == "store":
            memory[args[0]] = values[args[1]]
        elif op == "emit":
            emitted.append(values[args[0]])
        else:
            dst, left, right = args
            a, b = values[left], values[right]
            if op == "div" and (b == 0 or a == MIN and b == -1):
                trap = "division-by-zero" if b == 0 else "division-overflow"
                trace.append(dict(index=index, instruction=instruction, trap=trap))
                return dict(memory=memory, emitted=emitted, trap=trap, trace=trace)
            result = a + b if op == "add" else a - b if op == "sub" else a * b if op == "mul" else (abs(a) // abs(b)) * (-1 if (a < 0) != (b < 0) else 1)
            values[dst] = wrap(result)
        trace.append(dict(index=index, instruction=instruction, value=values.get(args[0]) if op not in {"store", "emit"} else None,
                          memory=list(memory), emitted=list(emitted)))
    return dict(memory=memory, emitted=emitted, trap=None, trace=trace)


def observable(result):
    return {key: result[key] for key in ("memory", "emitted", "trap")}


def cost(program):
    return dict(instructions=len(program), arithmeticOperations=sum(i[0] in ARITHMETIC for i in program),
                memoryOperations=sum(i[0] in {"load", "store"} for i in program))
