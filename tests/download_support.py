"""Read the downloads linked by either shipped course edition."""
import base64
import os
from pathlib import Path
from urllib.parse import unquote
ROOT = Path(__file__).resolve().parents[1]
def course_path(root=ROOT):
    return root / os.environ.get("COURSE_HTML", "index.html")
def download_bytes(href):
    prefix="data:application/zip;base64,"
    if href.startswith(prefix):
        return base64.b64decode(href[len(prefix):])
    return (course_path().parent / unquote(href)).read_bytes()
