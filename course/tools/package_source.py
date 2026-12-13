"""Package tracked and new course sources without generated reading editions."""
from __future__ import annotations
import argparse
import subprocess
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[1]
TEXT_SUFFIXES = {'.py', '.js', '.mjs', '.css', '.html', '.md', '.json', '.yml', '.yaml',
                 '.svg', '.txt', '.sh', '.ps1', '.toml', '.csv', '.cu', '.cuh', '.xml', '.log'}
TEXT_NAMES = {'Dockerfile', 'Makefile', 'LICENSE', '.gitignore', '.gitattributes', '.nojekyll'}

def source_name(root):
    return ('data-structures-algorithms-source.zip' if (root / 'vendor' / 'pyodide').is_dir()
            else 'system-design-notes-source.zip')

def package(root, output):
    tracked = subprocess.check_output(['git', 'ls-files', '--cached', '--others', '--exclude-standard', '-z'], cwd=root).decode('utf-8').split('\0')
    excluded = {'index.html', 'offline.html', source_name(root)}
    count = 0
    with ZipFile(output, 'w') as archive:
        for name in sorted(filter(None, tracked)):
            if name in excluded or name.startswith(('assets/', 'downloads/', 'docs/review/')):
                continue
            path = root / name
            if not path.is_file():
                continue
            content = (path.read_text(encoding='utf-8').encode('utf-8')
                       if path.suffix.lower() in TEXT_SUFFIXES or path.name in TEXT_NAMES
                       else path.read_bytes())
            info = ZipInfo(name, (2020, 1, 1, 0, 0, 0))
            info.create_system = 3
            info.compress_type = ZIP_DEFLATED
            info.external_attr = 0o644 << 16
            archive.writestr(info, content)
            count += 1
    return count

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path)
    args = parser.parse_args()
    output = args.output or ROOT / source_name(ROOT)
    count = package(ROOT, output)
    print(f'Packed {count} source files: {output.name}')
