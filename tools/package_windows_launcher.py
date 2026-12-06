"""Build a standalone Windows GUI executable in an isolated temporary venv."""
from __future__ import annotations

import argparse
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import venv

ROOT = Path(__file__).resolve().parents[1]


def package(output=None):
    if sys.platform != 'win32':
        raise RuntimeError('請在 Windows 建置 Windows 啟動器。')
    output = Path(output) if output else ROOT / 'downloads' / 'study-launcher.exe'
    source = ROOT / 'tools' / 'start_study.pyw'
    with tempfile.TemporaryDirectory(prefix='learn-cs-launcher-build-') as temporary:
        work = Path(temporary)
        environment = work / 'venv'
        venv.EnvBuilder(with_pip=True).create(environment)
        python = environment / 'Scripts' / 'python.exe'
        child_env = dict(os.environ)
        child_env.pop('PYTHONPATH', None)
        child_env['PYINSTALLER_CONFIG_DIR'] = str(work / 'pyinstaller-cache')
        subprocess.run([str(python), '-m', 'pip', 'install', '--disable-pip-version-check', '--no-input', 'PyInstaller>=6,<7'], check=True, env=child_env, cwd=work)
        subprocess.run([str(python), '-m', 'PyInstaller', '--clean', '--noconfirm', '--onefile', '--windowed', '--name', 'study-launcher', '--distpath', str(work / 'dist'), '--workpath', str(work / 'work'), '--specpath', str(work), '--paths', str(source.parent), str(source)], check=True, env=child_env, cwd=work)
        output.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(work / 'dist' / 'study-launcher.exe', output)
    return output.resolve()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path)
    args = parser.parse_args()
    print(package(args.output))
