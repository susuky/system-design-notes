"""Build the visual course and unit directories from the actual lesson content."""
from __future__ import annotations

import html
import re
from html.parser import HTMLParser


class LessonPreviews(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.sections = 0
        self.unit_depth = 0
        self.unit = None
        self.paragraph = False
        self.parts = []
        self.previews = {}

    def handle_starttag(self, tag, attrs):
        data = dict(attrs)
        if tag == 'section':
            self.sections += 1
            if 'lesson-unit' in data.get('class', '').split():
                self.unit = data.get('data-lesson')
                self.unit_depth = self.sections
        if tag == 'p' and self.unit and self.unit not in self.previews:
            self.paragraph = True
            self.parts = []

    def handle_data(self, data):
        if self.paragraph:
            self.parts.append(data)

    def handle_endtag(self, tag):
        if tag == 'p' and self.paragraph:
            self.paragraph = False
            value = re.sub(r'\s+', ' ', ''.join(self.parts)).strip()
            if value and self.unit:
                self.previews[self.unit] = value
        if tag == 'section':
            if self.sections == self.unit_depth:
                self.unit = None
                self.unit_depth = 0
            self.sections -= 1


def short_preview(text, limit=82):
    text = re.sub(r'\s+', ' ', text).strip()
    if len(text) <= limit:
        return text
    boundary = max(text.rfind(mark, 20, limit) for mark in ('。', '？', '！', '；'))
    return text[:boundary + 1] if boundary >= 20 else text[:limit].rstrip('，、； ') + '…'


def chapter_card(course, chapter, description, cover_svg):
    key = chapter['id']
    return (
        '<li><a class="gallery-card" data-gallery-key="' + key + '" href="#' + key + '">'
        '<span class="gallery-cover" aria-hidden="true">' + cover_svg(course, key, chapter['short']) + '</span>'
        '<span class="gallery-card-body map-content"><span class="gallery-card-meta">'
        '<span class="map-number">' + chapter['number'] + '</span>'
        '<span>' + str(len(chapter['topics'])) + ' 個單元</span></span>'
        '<strong>' + html.escape(chapter['short']) + '</strong>'
        '<span class="map-summary">' + html.escape(description) + '</span></span>'
        '</a></li>'
    )


def chapter_gallery(content, course, chapter, description, cover_svg):
    previews = LessonPreviews()
    previews.feed(content)
    cards = []
    for index, topic in enumerate(chapter['topics'], 1):
        key = topic['id']
        title = re.sub(r'^\d+(?:[.．](?!\d)|、)\s*', '', topic['text'])
        preview = short_preview(previews.previews.get(key, ''))
        cards.append(
            '<li><a class="gallery-card" data-gallery-key="' + html.escape(key) + '" '
            'data-gallery-topic="' + html.escape(key) + '" href="#' + html.escape(key) + '">'
            '<span class="gallery-cover" aria-hidden="true">' + cover_svg(course, key, title) + '</span>'
            '<span class="gallery-card-body"><span class="gallery-card-meta">'
            '<span>' + f'{index:02}' + '</span><span class="gallery-topic-state"></span></span>'
            '<strong>' + html.escape(title) + '</strong>'
            + ('<span class="gallery-card-description">' + html.escape(preview) + '</span>' if preview else '')
            + '</span></a></li>'
        )
    first = chapter['topics'][0]['id']
    block = (
        '<section class="chapter-gallery" data-chapter-gallery hidden aria-labelledby="' + chapter['id'] + '-gallery-title">'
        '<div class="gallery-chapter-heading"><div><h2 id="' + chapter['id'] + '-gallery-title">'
        + html.escape(chapter['short']) + '</h2><p>' + html.escape(description) + '</p></div>'
        '<a class="button secondary" data-gallery-start href="#' + html.escape(first) + '">開始本章 <span aria-hidden="true">→</span></a></div>'
        '<ol class="topic-gallery gallery-grid">' + ''.join(cards) + '</ol></section>'
    )
    return re.sub(r'(<article\b[^>]*>)', lambda match: match[1] + '\n' + block, content, count=1)
