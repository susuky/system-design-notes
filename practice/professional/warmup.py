"""Compile and run the short language bridges. This prints practice output only."""
from __future__ import annotations
import argparse
from pathlib import Path
import sys
import tempfile
from run import ROOT, CHECKS, find_compiler, invoke

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--lab', choices=CHECKS, required=True)
    parser.add_argument('--size', type=int, default=5, help='CUDA warm-up input length; use 37 for the first change')
    args = parser.parse_args()
    compiler = find_compiler(args.lab)
    if not compiler:
        print(f'UNAVAILABLE {args.lab}: compiler not on PATH. Follow the language bridge setup.')
        return 2
    extension = {'cpp-ring':'.cpp','rust-lease':'.rs','go-workers':'.go','cuda-reduction':'.cu'}[args.lab]
    source = ROOT / args.lab / ('warmup' + extension)
    with tempfile.TemporaryDirectory(prefix='course-warmup-') as folder:
        work = Path(folder)
        exe = work / ('warmup.exe' if sys.platform == 'win32' else 'warmup')
        if args.lab == 'go-workers':
            code, version = invoke([compiler, 'version'], work)
            if code or not version.startswith('go version go'):
                print('UNAVAILABLE: PATH does not point to a Go compiler.')
                return 2
            build = [compiler, 'build', '-o', str(exe), str(source)]
        elif args.lab == 'rust-lease':
            build = [compiler, '--edition=2021', str(source), '-o', str(exe)]
        elif Path(compiler).stem.lower() == 'cl':
            build = [compiler, '/nologo', '/EHsc', '/std:c++17', str(source), f'/Fe:{exe}']
        else:
            build = [compiler, '-std=c++17', str(source), '-o', str(exe)]
        code, output = invoke(build, work)
        if output.strip(): print(output)
        if code: return 2
        command = [str(exe)] + ([str(args.size)] if args.lab == 'cuda-reduction' else [])
        code, output = invoke(command, work)
        print(output, end='')
        return code

if __name__ == '__main__':
    raise SystemExit(main())
