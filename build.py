#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Build the standalone Traditional Chinese system-design reader (stdlib only)."""
from __future__ import annotations
import argparse
import html
import json
import os
import re
import stat
import tempfile
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent
HIGHLIGHT_COMPONENTS = ('core', 'python', 'sql', 'json', 'http', 'promql')
CHAPTERS = [('系統與需求', 'Introduction', '先把問題說清楚，再讓架構回應問題。', '基礎'), ('容量與服務目標', 'Requirements', '將流量、延遲、可用性與成長假設化成具體數字。', '基礎'), ('硬體與效能', 'Hardware', '從 CPU、記憶體、磁碟與網路抓出效能數量級的直覺。', '基礎'), ('協定與通訊', 'Communication', '從傳輸協定、API 談到分散式呼叫失敗時的處理原則。', '基礎'), ('快取', 'Caching', '在命中率、資料新鮮度與一致性之間做取捨。', '擴充'), ('佇列與非同步', 'Queues', '掌握非同步處理、重試、訊息順序與交付保證。', '擴充'), ('儲存引擎', 'Storage', '從讀寫存取模式與資料模型，反推出合適的儲存引擎。', '擴充'), ('網路與傳輸', 'Efficient communication', '減少網路等待、傳輸開銷與大量扇出的成本。', '擴充'), ('重試與交付', 'Reliability', '用複寫、隔離與復原機制，接住隨時可能發生的故障。', '可靠'), ('批次與壓縮', 'Batching and compression', '分攤每次傳輸的成本，同時守住延遲與資源上限。', '可靠'), ('分區與熱點', 'Partitioning', '處理資料熱點、請求路由、重新平衡與跨分區查詢成本。', '可靠'), ('限流與背壓', 'Server protection', '透過限流、背壓與服務降級，幫系統擋住過載流量。', '可靠'), ('逾時與隔離', 'Client protection', '設定逾時、退避重試與故障隔離，避免把小故障放大。', '可靠'), ('設計與驗證', 'Epilogue', '用可驗證的權衡依據，講完一套端到端的架構設計。', '實戰'), ('短網址服務', 'URL shortener', '從短碼編碼、唯一性一路談到高併發擴充與防濫用機制。', '實戰'), ('安全與可觀測性', 'Fraud, auth and monitoring', '把身分驗證、防詐與可觀測性一起納進完整架構。', '實戰')]
CHAPTERS += [('大型 AI 系統', 'ML Lifecycle', '串起資料、特徵、訓練、部署與線上回饋流程。', 'AI 系統設計'), ('大型模型訓練', 'Distributed Training', '掌握 GPU 記憶體配置、DP／TP／PP／FSDP 與訓練復原。', 'AI 系統設計'), ('LLM 推論服務', 'LLM Serving', '拆解 Prefill、Decode、KV Cache、動態批次與請求路由。', 'AI 系統設計'), ('RAG 與向量搜尋', 'RAG and Retrieval', '從索引、混合檢索、重排序做到權限控管與來源引用。', 'AI 系統設計'), ('AI Agent 平台', 'Agent Systems', '管理多步狀態、工具呼叫、模型路由、成本與權限邊界。', 'AI 系統設計'), ('LLMOps 與評估', 'LLMOps', '把關輸出品質、可觀測性、漸進發布、成本與資料隱私。', 'AI 系統設計'), ('推薦與多模態', 'Recommendation and Multimodal', '涵蓋候選召回、排序模型與影像、語音多模態推論。', 'AI 系統設計'), ('大型 LLM 系統實戰', 'LLM System Design', '面對百萬日活規模，處理容量估算、架構拆解、故障演練與驗收。', 'AI 系統設計')]


def validate_outline(outline):
    chapters = outline.get('chapters') if isinstance(outline, dict) else None
    if not isinstance(chapters, list) or len(chapters) != len(CHAPTERS):
        raise ValueError(f'outline.json 的 chapters 必須是含 {len(CHAPTERS)} 章的陣列')
    for i, chapter in enumerate(chapters, 1):
        if not isinstance(chapter, dict) or chapter.get('id') != f'{i:02}':
            raise ValueError(f'outline.json 第 {i} 章的 id 必須為 {i:02}，並依序排列')
        if not isinstance(chapter.get('title'), str) or not chapter['title'].strip():
            raise ValueError(f'outline.json 第 {i} 章的 title 必須是非空字串')
        topics = chapter.get('topics')
        if not isinstance(topics, list) or not topics or any(
            not isinstance(topic, str) or not topic.strip() for topic in topics
        ):
            raise ValueError(f'outline.json 第 {i} 章的 topics 必須是非空字串陣列')


def embedded_url(value):
    value = value.strip()
    return not value or value.startswith('#') or value.lower().startswith('data:')


def srcset_urls(value):
    """Read candidate URLs without treating a data URL's comma as a separator."""
    position = 0
    while position < len(value):
        while position < len(value) and value[position] in ' \t\r\n\f,':
            position += 1
        start = position
        while position < len(value) and value[position] not in ' \t\r\n\f':
            position += 1
        url = value[start:position]
        if not url:
            break
        yield url.rstrip(',')
        if url.endswith(','):
            continue
        # Skip density/width descriptors until the next candidate.
        parentheses = 0
        while position < len(value):
            char = value[position]
            position += 1
            if char == '(':
                parentheses += 1
            elif char == ')':
                parentheses = max(0, parentheses - 1)
            elif char == ',' and not parentheses:
                break


CSS_ESCAPE = r'\\(?:[0-9a-fA-F]{1,6}(?:\r\n|[ \t\r\n\f])?|[^\r\n\f])'
CSS_IDENT = rf'(?:[-_a-zA-Z]|{CSS_ESCAPE})(?:[-_a-zA-Z0-9]|{CSS_ESCAPE})*'
CSS_TOKEN = re.compile(
    rf'(?P<comment>/\*.*?\*/)|(?P<string>"(?:\\.|[^"\\])*"|\'(?:\\.|[^\'\\])*\')'
    rf'|(?P<ident>{CSS_IDENT})|(?P<char>.)', re.S
)
CSS_URL = re.compile(r'\s*\(\s*(?:"((?:\\.|[^"\\])*)"|\'((?:\\.|[^\'\\])*)\'|((?:\\.|[^)\\])*))\s*\)', re.S)


def css_unescape(value):
    def replace(match):
        hexadecimal, literal = match.groups()
        if hexadecimal:
            codepoint = int(hexadecimal, 16)
            return chr(codepoint) if 0 < codepoint <= 0x10ffff and not 0xd800 <= codepoint <= 0xdfff else '\ufffd'
        return '' if literal in ('\n', '\r', '\r\n', '\f') else literal
    return re.sub(r'\\(?:([0-9a-fA-F]{1,6})(?:\r\n|[ \t\r\n\f])?|(\r\n|.))', replace, value, flags=re.S)


def css_references(css):
    """Inspect resource-bearing CSS tokens, leaving comments and content strings alone."""
    urls, functions = [], []
    previous, skip_until = '', 0
    for token in CSS_TOKEN.finditer(css):
        if token.start() < skip_until or token.lastgroup == 'comment':
            continue
        if token.lastgroup == 'string':
            if functions and functions[-1] in ('image-set', '-webkit-image-set', 'image'):
                urls.append(css_unescape(token.group()[1:-1]))
        elif token.lastgroup == 'ident':
            name = css_unescape(token.group()).lower()
            if previous == '@' and name == 'import':
                urls.append('@import')
            opening = re.match(r'\s*\(', css[token.end():])
            if opening:
                if name in ('url', 'src'):
                    argument = CSS_URL.match(css, token.end())
                    if not argument:
                        urls.append('無法解析的 url()')
                    else:
                        urls.append(css_unescape(next(group for group in argument.groups() if group is not None)).strip())
                        skip_until = argument.end()
                else:
                    functions.append(name)
                    skip_until = token.end() + opening.end()
        elif token.group() == '(':
            functions.append('')
        elif token.group() == ')' and functions:
            functions.pop()
        if not token.group().isspace():
            previous = token.group()
    return urls


def write_atomic(output, content):
    temporary = None
    try:
        with tempfile.NamedTemporaryFile(mode='w', encoding='utf-8', newline='\n',
                                         dir=output.parent, prefix=f'.{output.name}.',
                                         suffix='.tmp', delete=False) as stream:
            temporary = Path(stream.name)
            stream.write(content)
            stream.flush()
            os.fsync(stream.fileno())
        mode = stat.S_IMODE(output.stat().st_mode) if output.exists() else 0o644
        temporary.chmod(mode)
        os.replace(temporary, output)
    finally:
        if temporary is not None:
            temporary.unlink(missing_ok=True)


class ChapterParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.articles, self.headings, self.ids, self.refs = [], [], [], []
        self.forbidden, self.resources = [], []
        self.current = None
        self.title = ''
        self.in_title = False
        self.css = []
        self.in_style = False
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if attrs.get('id'):
            self.ids.append(attrs['id'])
        for key in ('href', 'xlink:href'):
            if attrs.get(key, '').strip().startswith('#'):
                self.refs.append(attrs[key].strip()[1:])
        if tag == 'article':
            self.articles.append(attrs)
        if tag == 'h2':
            self.in_title = True
        if tag == 'style':
            self.in_style = True
        if tag == 'h3':
            self.current = {'id': attrs.get('id'), 'text': ''}
        if tag in ('script', 'style', 'iframe', 'html', 'head', 'body', 'object', 'embed', 'base'):
            self.forbidden.append(tag)
        if any(k.lower().startswith('on') for k in attrs):
            self.forbidden.append('inline event handler')
        for key in ('src', 'poster'):
            if attrs.get(key) and not embedded_url(attrs[key]):
                self.resources.append(attrs[key])
        for url in srcset_urls(attrs.get('srcset', '')):
            if not embedded_url(url):
                self.resources.append(url)
        if tag in ('image', 'use', 'feimage'):
            for key in ('href', 'xlink:href'):
                if attrs.get(key) and not embedded_url(attrs[key]):
                    self.resources.append(attrs[key])
        for key in ('style', 'fill', 'stroke', 'filter', 'clip-path', 'mask', 'marker',
                    'marker-start', 'marker-mid', 'marker-end', 'cursor'):
            if attrs.get(key):
                self.css.append(attrs[key])
        if tag == 'link' and attrs.get('href'):
            self.resources.append(attrs['href'])
    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
    def handle_data(self, data):
        if self.current is not None:
            self.current['text'] += data
        if self.in_title:
            self.title += data
        if self.in_style:
            self.css.append(data)
    def handle_endtag(self, tag):
        if tag == 'h3' and self.current is not None:
            self.current['text'] = ' '.join(self.current['text'].split())
            self.headings.append(self.current)
            self.current = None
        if tag == 'h2':
            self.in_title = False
        if tag == 'style':
            self.in_style = False


def standalone_lesson(title, fragment):
    """Keep exported lessons readable when opened directly outside the reader."""
    title = html.escape(title)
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
        '</style></head><body><main><h1>' + title + '</h1>\n'
        + fragment + '\n</main></body></html>\n'
    )


def engineering_assets(root, course):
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
        prefix = 'eng-content-' + identifier + '-'
        lesson = re.sub(r'\bid="([^"]+)"', lambda m: 'id="' + prefix + m.group(1) + '"', lesson)
        lesson = re.sub(r'href="#([^"]+)"', lambda m: 'href="#' + prefix + m.group(1) + '"', lesson)
        archive = io.BytesIO()
        with zipfile.ZipFile(archive, 'w', compression=zipfile.ZIP_DEFLATED) as bundle:
            for file in sorted(path.parent.rglob('*')):
                if not file.is_file() or any(part in ('__pycache__', '.venv', 'outputs', 'runs', 'logs') for part in file.relative_to(path.parent).parts):
                    continue
                if file.suffix.lower() not in ('.py', '.md', '.json', '.html', '.toml', '.yaml', '.yml', '.txt', '.sh', '.ps1', '.csv', '.cu', '.cuh') and file.name not in ('Dockerfile', 'Makefile'):
                    continue
                info = zipfile.ZipInfo(str(Path(identifier) / file.relative_to(path.parent)).replace('\\', '/'), (2026, 1, 1, 0, 0, 0))
                info.compress_type = zipfile.ZIP_DEFLATED
                content = (standalone_lesson(item['title'], file.read_text(encoding='utf-8')).encode('utf-8')
                           if file == path.parent / 'lesson.html' else file.read_bytes())
                bundle.writestr(info, content)
        encoded = base64.b64encode(archive.getvalue()).decode('ascii')
        title = html.escape(item['title'])
        links.append('<li><a href="#eng-reading-' + identifier + '">' + title + '</a></li>')
        sections.append('<section class="eng-reading-unit" id="eng-reading-' + identifier + '"><h2>' + title + '</h2>'
            '<div class="eng-reading-actions"><a href="#engineering-path" class="js-only">回工程實戰</a>'
            '<a id="eng-download-' + identifier + '" href="data:application/zip;base64,' + encoded + '" download="' + identifier + '.zip">下載專案 ZIP</a></div>'
            '<div class="eng-lesson" id="eng-lesson-' + identifier + '">' + lesson + '</div></section>')
        modules.append(item)
    reading = '<section id="engineering-reading" class="engineering-reading"><h2>工程實戰教學</h2><nav aria-label="工程實戰教材"><ul>' + ''.join(links) + '</ul></nav>' + ''.join(sections) + '</section>'
    data = json.dumps({'course': course, 'modules': modules}, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c').replace('\u2028', '\\u2028').replace('\u2029', '\\u2029')
    return reading, 'window.EngineeringData=' + data + ';\n'

def build(root: Path = ROOT, output: Path | None = None):
    root = Path(root)
    output = Path(output) if output else root / 'index.html'
    required = ['outline.json'] + [f'chapters/{i:02}.html' for i in range(1, len(CHAPTERS) + 1)] + [f'source/{name}' for name in ['shell.html', 'styles.css', 'app.js', 'labs.html', 'labs.css', 'labs.js', 'visuals.js', 'legacy-visuals.css', 'highlight.css', 'highlight.js', 'reader.css', 'reader.js', 'scenes.css', 'scenes.js', 'simulations.css', 'simulations.js', 'ai-labs.css', 'ai-labs.js']]
    required += [f'source/vendor/prism/prism-{name}.min.js' for name in HIGHLIGHT_COMPONENTS]
    required.append('source/vendor/prism/LICENSE')
    missing = [name for name in required if not (root / name).is_file()]
    if missing:
        raise ValueError('無法建置：缺少 ' + ', '.join(missing))
    outline = json.loads((root / 'outline.json').read_text(encoding='utf-8'))
    validate_outline(outline)
    all_ids = set()
    contents, meta, sidebar, cards = [], [], [], []
    previous_group = None
    for i, (short, english, description, group) in enumerate(CHAPTERS, 1):
        path = root / 'chapters' / f'{i:02}.html'
        content = path.read_text(encoding='utf-8')
        parser = ChapterParser()
        parser.feed(content)
        chapter_id = f'chapter-{i:02}'
        if len(parser.articles) != 1 or parser.articles[0].get('id') != chapter_id:
            raise ValueError(f'{path.name}: 必須恰有一個 article，id 為 {chapter_id}')
        if parser.forbidden:
            raise ValueError(f'{path.name}: 不可包含 {parser.forbidden}')
        if parser.resources:
            raise ValueError(f'{path.name}: 不可依賴外部資源 {parser.resources}')
        if not parser.title.strip() or not parser.headings:
            raise ValueError(f'{path.name}: 缺少 h2 章標題或 h3 小節')
        if any(not heading['id'] for heading in parser.headings):
            raise ValueError(f'{path.name}: 每個 h3 都需要穩定的 id')
        for identifier in parser.ids:
            if identifier in all_ids:
                raise ValueError(f'重複 id: {identifier}')
            all_ids.add(identifier)
        title = parser.articles[0].get('data-title', parser.title.strip())
        public = outline['chapters'][i - 1]
        meta.append({'id': chapter_id, 'number': f'{i:02}', 'title': title, 'short': short, 'keywords': ' '.join([english, public['title'], *public['topics']]), 'topics': parser.headings, 'syllabusTopics': public['topics']})
        # Keep the entire source body, including every SVG, story and exercise.
        contents.append(content)
        if group != previous_group:
            sidebar.append(f'<li class="nav-group">{group}</li>')
            previous_group = group
        sidebar.append(f'<li><a class="chapter-link" data-chapter="{chapter_id}" href="#{chapter_id}"><span class="chapter-number">{i:02}</span><span>{html.escape(short)}</span><span class="nav-done" aria-hidden="true"></span></a></li>')
        cards.append(f'<li><a href="#{chapter_id}"><span class="map-number">{i:02}</span><span class="map-content"><strong>{html.escape(short)}</strong><span class="map-summary">{html.escape(description)}</span></span><span class="map-arrow" aria-hidden="true">↗</span></a></li>')
    source = root / 'source'
    prism = source / 'vendor' / 'prism'
    highlight_js = '\n'.join([
        '/* Prism 1.30.0 — https://prismjs.com/\n' + (prism / 'LICENSE').read_text(encoding='utf-8') + '\n*/',
        'var Prism = {manual: true};',
        *((prism / f'prism-{name}.min.js').read_text(encoding='utf-8') for name in HIGHLIGHT_COMPONENTS),
        (source / 'highlight.js').read_text(encoding='utf-8'),
    ])
    topic_count = sum(len(ch['topics']) for ch in meta)
    replacements = {
        'STYLES': '\n'.join((source / name).read_text(encoding='utf-8') for name in ['styles.css', 'legacy-visuals.css', 'labs.css', 'highlight.css', 'scenes.css', 'reader.css', 'simulations.css', 'ai-labs.css']),
        'HIGHLIGHT_JS': highlight_js,
        'APP_JS': (source / 'app.js').read_text(encoding='utf-8'),
        'READER_JS': (source / 'reader.js').read_text(encoding='utf-8'),
        'LABS_JS': '\n'.join((source / name).read_text(encoding='utf-8') for name in ['labs.js', 'scenes.js', 'simulations.js', 'ai-labs.js']),
        'VISUALS_JS': (source / 'visuals.js').read_text(encoding='utf-8'),
        'CHAPTERS': '\n'.join(contents),
        'CHAPTER_META': json.dumps(meta, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c').replace('\u2028', '\\u2028').replace('\u2029', '\\u2029'),
        'SIDEBAR': '\n'.join(sidebar),
        'CHAPTER_MAP': '\n'.join(cards),
        'LABS': (source / 'labs.html').read_text(encoding='utf-8'),
        'TOPIC_COUNT': str(topic_count),
        'CHAPTER_COUNT': str(len(CHAPTERS)),
    }
    replacements.update({
        'PRINCIPAL_READING': (source / 'principal-reading.html').read_text(encoding='utf-8'),
        'TRAINING_HTML': (source / 'training.html').read_text(encoding='utf-8').replace('<!-- ADVANCED_PANE -->', (source / 'principal-lab.html').read_text(encoding='utf-8')),
        'TRAINING_JS': chr(10).join((source / name).read_text(encoding='utf-8') for name in ['training-core.js', 'practice-data.js', 'recall-practice.js', 'progress-transfer.js', 'learning-path.js', 'course-sync.js', 'design-scenarios.js', 'architecture-workbench.js', 'design-studio.js', 'principal-data.js', 'principal-lab.js', 'leadership-data.js', 'leadership-studio.js', 'engineering-path.js', 'growth-data.js', 'growth-path.js', 'learning-extensions.js', 'training-ui.js']),
    })
    replacements['STYLES'] += chr(10) + chr(10).join((source / name).read_text(encoding='utf-8') for name in ['training.css', 'home-navigation.css', 'growth-path.css', 'engineering-path.css', 'recall-practice.css', 'principal-lab.css', 'leadership-studio.css', 'learning-path.css', 'architecture-workbench.css', 'design-studio.css'])
    engineering_reading, engineering_data = engineering_assets(root, 'sd')
    replacements['ENGINEERING_READING'] = engineering_reading
    replacements['TRAINING_JS'] = engineering_data + replacements['TRAINING_JS']
    rendered = (source / 'shell.html').read_text(encoding='utf-8')
    for key, value in replacements.items():
        rendered = rendered.replace('{{' + key + '}}', value)
    if re.search(r'\{\{[A-Z_]+\}\}', rendered):
        raise ValueError('有未替換的建置變數')
    final = ChapterParser()
    final.feed(rendered)
    for css in final.css:
        for url in css_references(css):
            if url.startswith('#'):
                final.refs.append(url[1:])
            elif not embedded_url(url):
                final.resources.append(url)
    ids = set()
    for identifier in final.ids:
        if identifier in ids:
            raise ValueError(f'整合後 id 重複: {identifier}')
        ids.add(identifier)
    broken = sorted({ref for ref in final.refs if ref and ref not in ids})
    if broken:
        raise ValueError('無效的內部連結: ' + ', '.join(broken))
    if final.resources:
        raise ValueError('必須完整離線，不可載入外部檔案')
    write_atomic(output, rendered)
    return {'chapters': len(meta), 'topics': topic_count, 'headings': sum(len(ch['topics']) for ch in meta), 'bytes': output.stat().st_size, 'path': str(output)}

if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--root', type=Path, default=ROOT)
    cli.add_argument('--output', type=Path)
    args = cli.parse_args()
    try:
        result = build(args.root.resolve(), args.output)
    except (ValueError, OSError, KeyError) as error:
        cli.exit(1, str(error) + '\n')
    print(json.dumps(result, ensure_ascii=False))
