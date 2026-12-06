"""Compile a C++17 implementation and compare it with independent Python semantics."""
from __future__ import annotations
import argparse
import datetime as dt
import json
import os
from pathlib import Path
import platform
import shlex
import shutil
import subprocess
import sys
import tempfile

import fixtures
import oracle_deadline
import oracle_ir

ROOT = Path(__file__).resolve().parent


def invoke(argv, cwd, env=None, input_text=None, timeout=90):
    try:
        process = subprocess.run(argv, cwd=cwd, env=env, input=None if input_text is None else input_text.encode("utf-8"),
                                 capture_output=True, timeout=timeout)
        def decode(data):
            try:
                return data.decode("utf-8")
            except UnicodeDecodeError:
                return data.decode("mbcs" if os.name == "nt" else "utf-8", errors="replace")
        return process.returncode, decode(process.stdout), decode(process.stderr)
    except subprocess.TimeoutExpired:
        return 124, "", f"Execution exceeded {timeout}s"
    except OSError as error:
        return 127, "", str(error)


def compiler_arguments(value):
    if isinstance(value, list):
        return value
    if Path(value).is_file():
        return [value]
    if value.lstrip().startswith("["):
        result = json.loads(value)
        if not isinstance(result, list) or not result or any(not isinstance(x, str) for x in result):
            raise ValueError("compiler argv must be a nonempty JSON string array")
        return result
    return [part.strip('"') for part in shlex.split(value, posix=os.name != "nt")]


def toolchain(explicit=None):
    env = dict(os.environ)
    if explicit or os.environ.get("CXX"):
        return compiler_arguments(explicit or os.environ["CXX"]), env
    for name in ("g++", "clang++", "cl"):
        found = shutil.which(name)
        if found:
            return [found], env
    if os.name == "nt":
        for raw in (r"C:\Program Files\LLVM\bin\clang++.exe", r"C:\msys64\ucrt64\bin\g++.exe", r"C:\msys64\mingw64\bin\g++.exe"):
            if Path(raw).is_file():
                env["PATH"] = str(Path(raw).parent) + os.pathsep + env.get("PATH", "")
                return [raw], env
        vswhere = Path(os.environ.get("ProgramFiles(x86)", r"C:\Program Files (x86)")) / "Microsoft Visual Studio/Installer/vswhere.exe"
        if vswhere.is_file():
            code, output, _ = invoke([str(vswhere), "-latest", "-products", "*", "-requires", "Microsoft.VisualStudio.Component.VC.Tools.x86.x64", "-property", "installationPath"], ROOT)
            if code == 0 and output.strip():
                setup = Path(output.strip()) / "VC/Auxiliary/Build/vcvars64.bat"
                if setup.is_file():
                    command = f'cmd.exe /d /s /c ""{setup}" >nul && set"'
                    code, output, _ = invoke(command, ROOT)
                    if code == 0:
                        env = {key.upper(): value for key, value in env.items()}
                        for line in output.splitlines():
                            key, separator, value = line.partition("=")
                            if separator and key:
                                env[key.upper()] = value
                        found = shutil.which("cl.exe", path=env.get("PATH"))
                        if found:
                            return [found], env
    return None, env


def compile_lab(lab, implementation, work, compiler=None, source=None):
    argv, env = toolchain(compiler)
    if not argv:
        return None, env, dict(status="unavailable", output="C++17 compiler unavailable. Set CXX or --compiler-argv; see README.md.")
    folder = ROOT / lab
    for name in ("model.hpp", "main.cpp"):
        shutil.copyfile(folder / name, work / name)
    shutil.copyfile(Path(source) if source else folder / f"{implementation}.hpp", work / "implementation.hpp")
    executable = work / ("lab.exe" if os.name == "nt" else "lab")
    msvc = Path(argv[0]).stem.lower() == "cl"
    flags = ["/nologo", "/std:c++17", "/EHsc", "/O2", "/W4", "/utf-8", "/MT", "main.cpp", f"/Fe:{executable}"] if msvc else ["-std=c++17", "-O2", "-Wall", "-Wextra", "main.cpp", "-o", str(executable)]
    command = argv + flags
    code, stdout, stderr = invoke(command, work, env)
    _, version, version_error = invoke(argv if msvc else argv + ["--version"], work, env)
    info = dict(status="built" if code == 0 else "build-failed", command=command, compiler=argv,
                compilerVersion=(version + version_error).strip()[:1200], output=stdout + stderr)
    return executable if code == 0 else None, env, info


def check(report, name, passed, observed):
    report["checks"].append(dict(name=name, passed=bool(passed), observed=observed))


def grade_deadline(executable, env, report, seed, count, fixture=None, inheritance=None):
    if fixture:
        tasks, selected = oracle_deadline.decode(Path(fixture).read_text(encoding="utf-8"))
        cases = [dict(name=Path(fixture).name, tasks=tasks)]
        modes = [selected] if inheritance is None else [False, True] if inheritance == "both" else [inheritance == "on"]
    else:
        cases = fixtures.deadline_cases(seed, count)
        modes = [False, True] if inheritance in (None, "both") else [inheritance == "on"]
    by_mode = {}
    for case in cases:
        for mode in modes:
            label = case["name"] + (":inheritance-on" if mode else ":inheritance-off")
            expected = oracle_deadline.simulate(case["tasks"], mode)
            raw = oracle_deadline.encode(case["tasks"], mode)
            code, stdout, stderr = invoke([str(executable)], executable.parent, env, raw, timeout=10)
            try:
                actual = json.loads(stdout) if code == 0 else None
            except json.JSONDecodeError:
                actual = None
            passed = isinstance(actual, dict) and all(actual.get(key) == expected[key]
                                                     for key in ("status", "stoppedAt", "blocked", "tasks", "timeline"))
            observed = "execution status, wait graph, task completion, deadlines and scheduling ticks match the independent event model" if passed else stderr.strip() or "completion/timeline mismatch; inspect rawCases"
            check(report, label, passed, observed)
            report["rawCases"].append(dict(name=label, input=raw, expected=expected, actual=actual, exitCode=code, stdout=stdout, stderr=stderr))
            if case["name"] == "priority-inversion" and actual:
                by_mode[mode] = actual
    if False in by_mode and True in by_mode:
        high_off = next(task for task in by_mode[False]["tasks"] if task["id"] == "HIGH")
        high_on = next(task for task in by_mode[True]["tasks"] if task["id"] == "HIGH")
        check(report, "inversion-deadline-difference", high_off["miss"] and not high_on["miss"], f"HIGH finish: off={high_off['finish']}, on={high_on['finish']}; deadline={high_on['deadline']}")
        low_ticks = [tick for tick in by_mode[True]["timeline"] if tick["task"] == "LOW"]
        check(report, "priority-restored-after-unlock", any(tick["effectivePriority"] == 3 for tick in low_ticks) and low_ticks[-1]["effectivePriority"] == 1, "LOW must inherit while blocking HIGH and return to base priority for its final CPU burst")
        report["metrics"]["highTaskModelTicks"] = dict(withoutInheritance=high_off["finish"]-high_off["release"], withInheritance=high_on["finish"]-high_on["release"])
    for index, raw in enumerate(fixtures.invalid_deadline()):
        code, _, stderr = invoke([str(executable)], executable.parent, env, raw, timeout=10)
        check(report, f"invalid-trace-{index}", code == 2 and "INVALID_TRACE" in stderr, stderr.strip())
    report["metrics"]["modelCases"] = len(cases) * len(modes)


def grade_ir(executable, env, report, seed, count, fixture=None):
    cases, memories = fixtures.ir_cases(seed, count)
    if fixture:
        cases = [dict(name=Path(fixture).name, program=oracle_ir.parse(Path(fixture).read_text(encoding="utf-8")), optimize=False)]
    totals = {"before": dict(instructions=0, arithmeticOperations=0, memoryOperations=0), "after": dict(instructions=0, arithmeticOperations=0, memoryOperations=0)}
    for case in cases:
        raw = oracle_ir.encode(case["program"])
        code, stdout, stderr = invoke([str(executable)], executable.parent, env, raw, timeout=10)
        try:
            optimized = oracle_ir.parse(stdout, allow_empty=True) if code == 0 else None
        except (ValueError, IndexError) as error:
            optimized = None
            stderr += "\nInvalid optimized IR: " + str(error)
        observations = []
        passed = optimized is not None
        if optimized is not None:
            for memory in memories:
                before, after = oracle_ir.evaluate(case["program"], memory), oracle_ir.evaluate(optimized, memory)
                equivalent = oracle_ir.observable(before) == oracle_ir.observable(after)
                passed = passed and equivalent
                observations.append(dict(initialMemory=memory, equivalent=equivalent, before=before, after=after))
        check(report, case["name"] + ":semantics", passed, f"same emitted values, memory and traps across {len(memories)} initial memories" if passed else stderr.strip() or "semantic counterexample in rawCases")
        before_cost = oracle_ir.cost(case["program"])
        after_cost = oracle_ir.cost(optimized) if optimized is not None else None
        if case["optimize"]:
            improved = after_cost is not None and after_cost["instructions"] < before_cost["instructions"] and after_cost["arithmeticOperations"] <= before_cost["arithmeticOperations"] and after_cost["memoryOperations"] <= before_cost["memoryOperations"]
            check(report, case["name"] + ":optimization", improved, f"model cost before={before_cost}; after={after_cost}")
        for metric in totals["before"]:
            totals["before"][metric] += before_cost[metric]
            if after_cost is not None:
                totals["after"][metric] += after_cost[metric]
        report["rawCases"].append(dict(name=case["name"], input=raw, optimizedIR=stdout, costBefore=before_cost, costAfter=after_cost,
                                       observations=observations, exitCode=code, stderr=stderr))
    for index, raw in enumerate(fixtures.invalid_ir()):
        code, _, stderr = invoke([str(executable)], executable.parent, env, raw, timeout=10)
        check(report, f"invalid-ir-{index}", code == 2 and "INVALID_IR" in stderr, stderr.strip())
    report["metrics"].update(modelCost=totals, modelCases=len(cases), semanticExecutions=len(cases)*len(memories))


def execute(lab, implementation="learner", seed=0, count=8, compiler=None, source=None, fixture=None, inheritance=None):
    report = dict(format="native-systems-result", version=1, lab=lab, implementation="custom" if source else implementation,
                  passed=False, status="unavailable", recordedAt=dt.datetime.now(dt.timezone.utc).isoformat(), seed=seed,
                  environment=dict(system=platform.system(), machine=platform.machine(), python=platform.python_version()),
                  measurement=dict(kind="discrete-scheduling-model" if lab=="deadline" else "IR-semantic-operation-model", tickUnit="abstract CPU quantum" if lab=="deadline" else None,
                                   targetHardware=dict(device=None, operatingSystem=None, compilerFlags=None, timer=None, samples=None, latencyUnit=None, latencyP50=None, latencyP99=None)),
                  checks=[], metrics={}, rawCases=[])
    with tempfile.TemporaryDirectory(prefix="native-systems-") as temp:
        executable, env, build = compile_lab(lab, implementation, Path(temp), compiler, source)
        report["build"] = build
        if executable is None:
            report["status"] = build["status"]
            return report, 2
        if lab == "deadline":
            grade_deadline(executable, env, report, seed, count, fixture, inheritance)
        else:
            grade_ir(executable, env, report, seed, count, fixture)
    report["passed"] = bool(report["checks"]) and all(item["passed"] for item in report["checks"])
    report["status"] = "passed" if report["passed"] else "failed"
    return report, 0 if report["passed"] else 1


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--lab", choices=("deadline", "ir-pass"), required=True)
    parser.add_argument("--implementation", choices=("learner", "reference"), default="learner")
    parser.add_argument("--seed", type=int, default=0)
    parser.add_argument("--cases", type=int, default=8)
    parser.add_argument("--compiler-argv", help='JSON array, e.g. ["C:/tools/zig.exe", "c++"]')
    parser.add_argument("--source", type=Path, help="compile this custom C++ header")
    parser.add_argument("--fixture", type=Path, help="evaluate a local .trace or .ir input")
    parser.add_argument("--inheritance", choices=("on", "off", "both"))
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    if not 0 <= args.cases <= 100:
        parser.error("--cases must be 0..100")
    try:
        report, code = execute(args.lab, args.implementation, args.seed, args.cases, args.compiler_argv, args.source, args.fixture, args.inheritance)
    except (ValueError, OSError) as error:
        parser.error(str(error))
    for item in report["checks"]:
        print(("PASS " if item["passed"] else "FAIL ") + item["name"] + ": " + item["observed"])
    print(f"{args.lab}: {report['status']} ({report['implementation']}); measurements={report['measurement']['kind']}")
    if code == 2:
        print(report["build"]["output"])
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"Report: {args.output}")
    return code


if __name__ == "__main__":
    raise SystemExit(main())
