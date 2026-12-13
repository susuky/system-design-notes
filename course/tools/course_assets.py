"""Shared course packaging. Maintained in system-design-notes; synced to DSA."""
from __future__ import annotations
import html
import json
import re
from html.parser import HTMLParser
from pathlib import Path

def prefix_lesson_ids(fragment, prefix):
    ids = set(re.findall(r'\bid="([^"]+)"', fragment))
    fragment = re.sub(r'\bid="([^"]+)"', lambda m: 'id="' + prefix + m[1] + '"', fragment)
    fragment = re.sub(r'\b(href|xlink:href)="#([^"]+)"', lambda m: m[1] + '="#' + (prefix if m[2] in ids else '') + m[2] + '"', fragment)
    fragment = re.sub(r'\b(aria-labelledby|aria-describedby|for)="([^"]+)"', lambda m: m[1] + '="' + ' '.join(prefix + value if value in ids else value for value in m[2].split()) + '"', fragment)
    return re.sub(r'url\(#([^)]+)\)', lambda m: 'url(#' + (prefix if m[1] in ids else '') + m[1] + ')', fragment)

def career_guide_template(root):
    """Embed this course's complete guide with links relative to the reader."""
    document = (root / 'docs' / 'career-specializations.html').read_text(encoding='utf-8')
    main = re.search(r'<main\b[^>]*>(.*?)</main>', document, re.S)
    if not main:
        raise ValueError('career-specializations.html 缺少 main 正文')
    fragment = prefix_lesson_ids(main[1], 'career-guide-')
    fragment = re.sub(r'<(/?)h([12])(?=[\s>])', lambda m: '<' + m[1] + 'h' + str(int(m[2]) + 2), fragment)
    fragment = fragment.replace('href="../index.html', 'href="').replace('href="../../', 'href="../')
    return '<template id="career-specializations-template">' + fragment + '</template>'


def externalize_page(rendered, output):
    """Move executable bundles out of the reader; keep metadata in the document."""
    class Assets(HTMLParser):
        def __init__(self):
            super().__init__(convert_charrefs=False)
            self.offsets = [0]
            for line in rendered.splitlines(keepends=True):
                self.offsets.append(self.offsets[-1] + len(line))
            self.current = None
            self.nodes = []
        def position_offset(self):
            line, column = self.getpos()
            return self.offsets[line - 1] + column
        def handle_starttag(self, tag, attrs):
            if tag not in ('script', 'style'):
                return
            attributes = dict(attrs)
            if tag == 'script' and (attributes.get('src') or attributes.get('type') == 'application/json'):
                return
            start = self.position_offset()
            self.current = (tag, start, start + len(self.get_starttag_text()))
        def handle_endtag(self, tag):
            if self.current and self.current[0] == tag:
                self.nodes.append((*self.current, self.position_offset(), rendered.index('>', self.position_offset()) + 1))
                self.current = None
    parser = Assets()
    parser.feed(rendered)
    folder = output.parent / 'assets'
    folder.mkdir(parents=True, exist_ok=True)
    replacements = []
    counts = {'script': 0, 'style': 0}
    for tag, start, body, end, stop in parser.nodes:
        counts[tag] += 1
        filename = ('course-' + str(counts[tag]) + '.js') if tag == 'script' else ('course' + (str(counts[tag]) if counts[tag] > 1 else '') + '.css')
        with (folder / filename).open('w', encoding='utf-8', newline='\n') as stream:
            stream.write(rendered[body:end])
        replacement = '<script defer src="assets/' + filename + '"></script>' if tag == 'script' else '<link rel="stylesheet" href="assets/' + filename + '">'
        replacements.append((start, stop, replacement))
    for start, stop, replacement in reversed(replacements):
        rendered = rendered[:start] + replacement + rendered[stop:]
    return rendered.replace("script-src 'unsafe-inline'", "script-src 'self' 'unsafe-inline'").replace("style-src 'unsafe-inline'", "style-src 'self' 'unsafe-inline'")

def standalone_lesson(title, fragment, root=None):
    """Keep exported lessons readable when opened directly outside the reader."""
    title = html.escape(title)
    style = (root / "source/capstone-visuals.css").read_text(encoding="utf-8") if root and (root / "source/capstone-visuals.css").is_file() else ""
    script = (root / "source/capstone-visuals.js").read_text(encoding="utf-8") if root and (root / "source/capstone-visuals.js").is_file() else ""
    return (
        '<!doctype html>\n<html lang="zh-Hant"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width,initial-scale=1">'
        '<title>' + title + '</title><style>\n'
        ':root{color-scheme:light dark;--paper:#fbfaf7;--ink:#24322f;--muted:#53655f;'
        '--line:#d7dfd8;--tint:#edf2ed;--link:#17685d;'
        'font-family:system-ui,"Noto Sans TC","Microsoft JhengHei",sans-serif}\n'
        '*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);'
        'font-size:18px;line-height:1.85;overflow-wrap:anywhere}'
        'main{max-width:900px;margin:0 auto;padding:48px 28px 80px}'
        'h1,h2,h3,h4{line-height:1.45;color:var(--ink);scroll-margin-top:24px}'
        'h1{font-size:clamp(1.9rem,5vw,2.6rem);margin:0 0 32px}'
        'h2{margin:48px 0 22px;font-size:1.6rem}h3{margin-top:38px;font-size:1.3rem}'
        'h4{margin-top:28px;font-size:1.08rem}p,ul,ol{margin:0 0 22px}'
        'li{margin:10px 0}a{color:var(--link);text-underline-offset:3px}'
        'a:focus-visible,summary:focus-visible{outline:3px solid var(--link);outline-offset:4px}'
        'code{font:0.9em/1.7 Consolas,monospace;background:var(--tint);padding:2px 5px;'
        'border-radius:4px;overflow-wrap:anywhere}'
        'pre{max-width:100%;overflow:auto;padding:18px;background:var(--tint);'
        'border:1px solid var(--line);border-radius:6px;line-height:1.65}'
        'pre code{padding:0;background:none;overflow-wrap:normal;word-break:normal}'
        'table{display:block;max-width:100%;overflow-x:auto;border-collapse:collapse;'
        'margin:26px 0;font-size:0.93rem}'
        'th,td{min-width:8rem;padding:12px 16px;text-align:left;vertical-align:top;'
        'border:1px solid var(--line)}th{background:var(--tint)}'
        'details{margin:24px 0;padding:16px 20px;border:1px solid var(--line);border-radius:6px}'
        'summary{cursor:pointer;font-weight:600}details[open]>summary{margin-bottom:16px}'
        'blockquote{margin:24px 0;padding:12px 20px;border-left:3px solid var(--link);'
        'color:var(--muted)}img,svg,video{max-width:100%;height:auto}'
        '@media(max-width:600px){body{font-size:17px}main{padding:28px 20px 56px}'
        'h2{font-size:1.4rem}th,td{min-width:6rem;padding:10px 12px}'
        'ul,ol{padding-left:24px}pre{padding:14px}}'
        '@media(prefers-color-scheme:dark){:root{--paper:#17211e;--ink:#e4eee7;'
        '--muted:#b5c6bd;--line:#3b5046;--tint:#223229;--link:#91d6bb}}'
        '@media print{body{background:white;color:black;font-size:11pt}'
        'main{max-width:none;padding:0}pre,table{overflow:visible}a{color:inherit}}\n'
        + style + '</style></head><body><main><h1>' + title + '</h1>\n'
        + fragment + '\n</main><script>' + script + '</script></body></html>\n'
    )


def engineering_assets(root, course, assets_dir=None):
    """Embed project lessons and source downloads in the offline reader."""
    import base64
    import io
    import zipfile
    base = root / 'practice' / 'engineering'
    order = {'runtime': 0, 'codebase': 1, 'raft_kv': 0, 'production_service': 1, 'ml_systems': 2, 'career': 10}
    paths = sorted([*base.glob('*/metadata.json'), *(root / 'practice' / 'capstones').glob('*/metadata.json')], key=lambda p: (order.get(p.parent.name, 9), p.parent.name))
    modules, sections, links = [], [], []
    for path in paths:
        item = json.loads(path.read_text(encoding='utf-8'))
        identifier = item['id']
        if any(m['id'] == identifier for m in modules):
            raise ValueError('工程專題 id 重複: ' + identifier)
        lesson = (path.parent / 'lesson.html').read_text(encoding='utf-8')
        lesson = prefix_lesson_ids(lesson, 'eng-content-' + identifier + '-')
        archive = io.BytesIO()
        with zipfile.ZipFile(archive, 'w', compression=zipfile.ZIP_DEFLATED) as bundle:
            for file in sorted(path.parent.rglob('*'), key=lambda item: item.relative_to(path.parent).as_posix()):
                if not file.is_file() or any(part in ('__pycache__', '.venv', 'outputs', 'runs', 'logs') for part in file.relative_to(path.parent).parts):
                    continue
                if file.suffix.lower() not in ('.py', '.md', '.json', '.html', '.toml', '.yaml', '.yml', '.txt', '.sh', '.ps1', '.csv', '.cu', '.cuh') and file.name not in ('Dockerfile', 'Makefile'):
                    continue
                info = zipfile.ZipInfo(str(Path(identifier) / file.relative_to(path.parent)).replace('\\', '/'), (2026, 1, 1, 0, 0, 0))
                info.create_system = 3
                info.compress_type = zipfile.ZIP_DEFLATED
                content = (standalone_lesson(item['title'], file.read_text(encoding='utf-8'), root).encode('utf-8')
                           if file == path.parent / 'lesson.html' else file.read_text(encoding='utf-8').encode('utf-8'))
                bundle.writestr(info, content)
        if assets_dir is None:
            download = 'data:application/zip;base64,' + base64.b64encode(archive.getvalue()).decode('ascii')
        else:
            assets_dir.mkdir(parents=True, exist_ok=True)
            (assets_dir / (identifier + '.zip')).write_bytes(archive.getvalue())
            download = 'downloads/projects/' + identifier + '.zip'
        title = html.escape(item['title'])
        links.append('<li><a href="#eng-reading-' + identifier + '">' + title + '</a></li>')
        sections.append('<section class="eng-reading-unit" id="eng-reading-' + identifier + '"><h2>' + title + '</h2>'
            '<div class="eng-reading-actions"><a href="#engineering-path" class="js-only">回工程實戰</a>'
            '<a id="eng-download-' + identifier + '" href="' + download + '" download="' + identifier + '.zip">下載專案 ZIP</a></div>'
            '<div class="eng-lesson" id="eng-lesson-' + identifier + '">' + lesson + '</div></section>')
        modules.append(item)
    reading = '<section id="engineering-reading" class="engineering-reading"><h2>工程實戰教學</h2><nav aria-label="工程實戰教材"><ul>' + ''.join(links) + '</ul></nav>' + ''.join(sections) + '</section>'
    data = json.dumps({'course': course, 'modules': modules}, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c').replace('\u2028', '\\u2028').replace('\u2029', '\\u2029')
    return reading, 'window.EngineeringData=' + data + ';\n'


def professional_asset(root, folder=None, kind="professional"):
    """Include the complete professional lab package in online and offline readers."""
    import base64
    import io
    import zipfile
    content = io.BytesIO()
    base = root / 'practice' / kind
    with zipfile.ZipFile(content, 'w', zipfile.ZIP_DEFLATED) as package:
        for file in sorted(base.rglob('*'), key=lambda item: item.relative_to(base).as_posix()):
            if not file.is_file() or any(part in ('__pycache__', 'target', 'build', 'reports') for part in file.relative_to(base).parts) or file.suffix in ('.pyc', '.exe', '.obj', '.o'):
                continue
            info = zipfile.ZipInfo(kind + '/' + file.relative_to(base).as_posix(), (2026, 1, 1, 0, 0, 0))
            info.create_system = 3
            info.compress_type = zipfile.ZIP_DEFLATED
            payload = file.read_bytes()
            try:
                payload = payload.decode('utf-8').replace('\r\n', '\n').encode('utf-8')
            except UnicodeDecodeError:
                pass
            package.writestr(info, payload)
    if folder is None:
        return 'data:application/zip;base64,' + base64.b64encode(content.getvalue()).decode()
    folder.mkdir(parents=True, exist_ok=True)
    filename = 'professional-practice.zip' if kind == 'professional' else kind + '.zip'
    (folder / filename).write_bytes(content.getvalue())
    return 'downloads/' + filename
