"""Repository gate for the downloadable native-systems exercise."""
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
if __name__ == "__main__":
    lab = ROOT / "practice/native-systems"
    raise SystemExit(subprocess.call([sys.executable, str(lab / "test_labs.py")], cwd=lab))
