"""Build and execute the professional labs, then export a browser-importable report.

No third-party Python dependencies. Missing tools and hardware are reported as
unavailable and never produce passing reports.
"""
from __future__ import annotations
import argparse
import datetime as dt
import json
import os
from pathlib import Path
import platform
import re
import shutil
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parent
CHECKS = {
    "cpp-ring": ["empty", "capacity-one", "wraparound", "randomized", "bounded-growth"],
    "rust-lease": ["exclusive", "expiry", "fencing", "idempotent-ack", "invalid-time"],
    "go-workers": ["bounded-concurrency", "exactly-once-input", "cancellation", "worker-error", "race-detector"],
    "cuda-reduction": ["empty", "odd-length", "negative", "mixed-scale", "repeatability"],
}
GO_TESTS = {"TestBoundedConcurrency":"bounded-concurrency", "TestExactlyOnceInput":"exactly-once-input", "TestCancellation":"cancellation", "TestWorkerError":"worker-error"}

def invoke(args, cwd, timeout=90):
    try:
        p = subprocess.run(args, cwd=cwd, capture_output=True, timeout=timeout)
        def decode(value):
            try: return value.decode("utf-8")
            except UnicodeDecodeError: return value.decode("mbcs" if os.name == "nt" else "utf-8", errors="replace")
        return p.returncode, decode(p.stdout) + decode(p.stderr)
    except subprocess.TimeoutExpired as e:
        return 124, f"Execution exceeded {timeout}s.\n{e.stdout or ''}\n{e.stderr or ''}"

def find_compiler(lab):
    choices = {"cpp-ring":["g++", "clang++", "cl"], "rust-lease":["rustc"], "go-workers":["go"], "cuda-reduction":["nvcc"]}
    return next((shutil.which(c) for c in choices[lab] if shutil.which(c)), None)

def execute(lab, implementation):
    compiler = find_compiler(lab)
    report = {"format":"professional-lab-result", "version":1, "lab":lab, "implementation":implementation,
              "passed":False, "status":"unavailable", "command":f"python run.py --lab {lab} --implementation {implementation}",
              "environment":f"{platform.system()} {platform.machine()}; Python {platform.python_version()}",
              "recordedAt":dt.datetime.now(dt.timezone.utc).isoformat(), "checks":[], "metrics":{}, "output":""}
    if not compiler:
        report["output"] = f"Required compiler is not on PATH for {lab}. See README.md."
        return report, 2
    if lab == "go-workers":
        version_code, version_output = invoke([compiler, "version"], ROOT)
        if version_code or not version_output.startswith("go version go"):
            report["output"] = f"The executable at {compiler} is not a Go compiler.\n{version_output}"
            return report, 2
    report["environment"] += f"; {compiler}"
    version_args = [compiler, "version"] if lab == "go-workers" else [compiler] if Path(compiler).stem.lower() == "cl" else [compiler, "--version"]
    _, compiler_version = invoke(version_args, ROOT)
    report["compilerVersion"] = compiler_version.strip()[:1000] if compiler_version.strip() else "not reported"
    source = ROOT / lab
    with tempfile.TemporaryDirectory(prefix="professional-lab-") as tmp:
        work = Path(tmp)
        executable = work / ("lab.exe" if os.name == "nt" else "lab")
        if lab == "cpp-ring":
            header = source / f"{implementation}.hpp"
            if Path(compiler).stem.lower() == "cl":
                compile_args = [compiler, "/nologo", "/std:c++17", "/EHsc", "/O2", f'/DHEADER_FILE="{header.as_posix()}"', str(source/"test.cpp"), f"/Fe:{executable}"]
            else:
                compile_args = [compiler, "-std=c++17", "-O2", "-Wall", "-Wextra", f'-DHEADER_FILE="{header.as_posix()}"', str(source/"test.cpp"), "-o", str(executable)]
            run_args = [str(executable)]
        elif lab == "rust-lease":
            shutil.copy2(source/f"{implementation}.rs", work/"implementation.rs")
            shutil.copy2(source/"test.rs", work/"test.rs")
            compile_args = [compiler, "--edition=2021", "-O", str(work/"test.rs"), "-o", str(executable)]
            run_args = [str(executable)]
        elif lab == "cuda-reduction":
            header = source/f"{implementation}.cuh"
            compile_args = [compiler, "-std=c++17", "-O2", f'-DHEADER_FILE="{header.as_posix()}"', str(source/"test.cu"), "-o", str(executable)]
            run_args = [str(executable)]
        else:
            shutil.copy2(source/f"{implementation}.go", work/"workers.go")
            shutil.copy2(source/"workers_test.go", work/"workers_test.go")
            (work/"go.mod").write_text("module course/professional/workers\n\ngo 1.20\n", encoding="utf-8")
            compile_args = None
            run_args = [compiler, "test", "-race", "-count=1", "-timeout=15s", "-json", "."]
        if compile_args:
            code, output = invoke(compile_args, work)
            report["output"] = output
            if code:
                report["status"] = "build-failed"
                return report, 2
        code, output = invoke(run_args, work)
        report["output"] += output
        results = {}
        if lab == "go-workers":
            for line in output.splitlines():
                try: event=json.loads(line)
                except json.JSONDecodeError: continue
                if event.get("Test") in GO_TESTS and event.get("Action") in ("pass","fail"):
                    results[GO_TESTS[event["Test"]]] = event["Action"] == "pass"
            results["race-detector"] = code == 0 and all(results.get(name) for name in GO_TESTS.values())
        else:
            for kind, name in re.findall(r"^(PASS|FAIL) ([a-z-]+)", output, flags=re.M): results[name] = kind == "PASS"
            report["metrics"] = {k:float(v) for k,v in re.findall(r"^METRIC ([A-Za-z_]+)=([0-9.eE+-]+)", output, flags=re.M)}
            gpu = re.search(r"^ENV (.+)$", output, flags=re.M)
            if gpu: report["environment"] += "; " + gpu.group(1)
        report["checks"] = [{"name":name,"passed":bool(results.get(name)),"observed":"passed" if results.get(name) else "failed or did not complete"} for name in CHECKS[lab]]
        report["passed"] = code == 0 and all(c["passed"] for c in report["checks"])
        report["status"] = "passed" if report["passed"] else "failed"
        return report, 0 if report["passed"] else 1

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--lab", choices=CHECKS, required=True)
    parser.add_argument("--implementation", choices=["learner","reference"], default="learner")
    parser.add_argument("--output", type=Path)
    args=parser.parse_args()
    report,code=execute(args.lab,args.implementation)
    print(report["output"])
    print(f"{args.lab}: {report['status']} ({args.implementation})")
    if args.output:
        args.output.parent.mkdir(parents=True,exist_ok=True)
        args.output.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
        print(f"Report: {args.output}")
    return code

if __name__ == "__main__":
    raise SystemExit(main())
