"""Package both complete offline courses with working cross-course paths."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import argparse

ROOT = Path(__file__).resolve().parents[1]
NAMES = ('data-structures-algorithms-notes', 'system-design-notes')


def edition(project):
    return project / "course" if (project / "course" / "offline.html").is_file() else project


def package(workspace, output):
    for name in NAMES:
        if not (edition(workspace / name) / 'offline.html').is_file():
            raise ValueError(f'先建置 {name}/offline.html')
    output.parent.mkdir(parents=True, exist_ok=True)
    with ZipFile(output, 'w', ZIP_DEFLATED) as bundle:
        launcher = edition(workspace / NAMES[0]) / 'downloads' / 'study-launcher.exe'
        if not launcher.is_file():
            raise ValueError('先在 Windows 執行 tools/package_windows_launcher.py 建立啟動器')
        bundle.write(launcher, 'study-launcher.exe')
        bundle.writestr('README.txt', '兩課離線學習包\n\n完整解壓縮，保留啟動器與兩個課程資料夾並排。\nWindows：雙擊 study-launcher.exe，再按「啟動學習」。視窗可設定 AI 導師與第二台裝置連線。\n直接離線閱讀：開啟 data-structures-algorithms-notes/index.html 或 system-design-notes/index.html。\n各課的閱讀、評量、Python/JavaScript 實作、原生語言橋接及跨課職涯連結都已包含。\n完整設定見各課 docs/study-service.md 與 docs/windows-launcher.md。\n')
        for name in NAMES:
            root = edition(workspace / name)
            bundle.write(root / 'offline.html', name + '/index.html')
            for folder in ('docs', 'tools'):
                files = [root / folder / file for file in (('study-service.md','professional-practice.md','career-training.md','native-systems.md','native-language-bridges.md','windows-launcher.md') if folder == 'docs' else ('study_server.py','start_study.pyw'))]
                for file in files:
                    if file.is_file():
                        bundle.write(file, name + '/' + file.relative_to(root).as_posix())
            for project in ('professional-practice.zip', 'career-training.zip', 'native-systems.zip'):
                with ZipFile(root / 'downloads' / project) as archive:
                    for entry in archive.infolist():
                        if not entry.is_dir():
                            bundle.writestr(name + '/practice/' + entry.filename, archive.read(entry))
    return output


if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--workspace', type=Path, default=ROOT.parent.parent if ROOT.name == "course" else ROOT.parent)
    parser.add_argument('--output', type=Path, default=ROOT/'downloads'/'learning-bundle.zip')
    args=parser.parse_args()
    print(package(args.workspace.resolve(), args.output.resolve()))

