"""Compile the teaching examples and prove each documented small change matters.

Run in the compiler environment: --labs cpp-ring cuda-reduction, for example.
All modifications happen in a temporary copy, leaving learners' files untouched.
"""
import argparse
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

ROOT=Path(__file__).resolve().parents[1]/'practice/professional'

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--labs',nargs='+',choices=['cpp-ring','rust-lease','go-workers','cuda-reduction'],required=True)
    args=parser.parse_args()
    with tempfile.TemporaryDirectory(prefix='native-bridge-check-') as folder:
        work=Path(folder)/'professional';shutil.copytree(ROOT,work,ignore=shutil.ignore_patterns('__pycache__','reports'))
        def run(lab,expected,needle,*extra):
            p=subprocess.run([sys.executable,'warmup.py','--lab',lab,*extra],cwd=work,capture_output=True,text=True,encoding='utf-8',errors='replace')
            output=p.stdout+p.stderr
            assert p.returncode==expected,(lab,extra,p.returncode,output)
            assert needle in output,(lab,extra,output)
            print('PASS warmup exercise',lab,list(extra),'expected exit',expected,flush=True)
        if 'cpp-ring' in args.labs:
            path=work/'cpp-ring/warmup.cpp';original=path.read_text(encoding='utf-8')
            run('cpp-ring',0,'PASS reference-mutation')
            path.write_text(original.replace('std::vector<int>& values','std::vector<int> values'),encoding='utf-8')
            run('cpp-ring',1,'FAIL reference-mutation')
            path.write_text(original,encoding='utf-8');run('cpp-ring',0,'remaining=1')
        if 'rust-lease' in args.labs:
            path=work/'rust-lease/warmup.rs';original=path.read_text(encoding='utf-8')
            run('rust-lease',0,'PASS option-result')
            moved=original.replace('let moved = consume(jobs);','let moved = consume(jobs);\n    println!("{}", jobs.len());')
            path.write_text(moved,encoding='utf-8');run('rust-lease',2,'E0382')
            fixed=moved.replace('fn consume(values: Vec<i32>)','fn consume(values: &[i32])').replace('consume(jobs);','consume(&jobs);')
            path.write_text(fixed,encoding='utf-8');run('rust-lease',0,'PASS option-result')
        if 'go-workers' in args.labs:
            path=work/'go-workers/warmup.go';original=path.read_text(encoding='utf-8')
            run('go-workers',0,'PASS cancellation')
            changed=original.replace('    cancel() // First exercise:', '    // cancel removed; First exercise:')
            path.write_text(changed,encoding='utf-8');run('go-workers',1,'FAIL cancellation')
            path.write_text(original,encoding='utf-8');run('go-workers',0,'finished=true')
        if 'cuda-reduction' in args.labs:
            path=work/'cuda-reduction/warmup.cu';original=path.read_text(encoding='utf-8')
            run('cuda-reduction',0,'updated=5/5')
            run('cuda-reduction',1,'updated=32/37','--size','37')
            path.write_text(original.replace('increment<<<1, 32>>>','increment<<<(n + 31) / 32, 32>>>'),encoding='utf-8')
            run('cuda-reduction',0,'updated=37/37','--size','37')
            run('cuda-reduction',0,'updated=5/5')

if __name__=='__main__':main()
