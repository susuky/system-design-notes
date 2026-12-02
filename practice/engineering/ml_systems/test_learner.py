"""Run the documented successful-learner path without changing the shipped starter."""
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest


class LearnerWorkflowTests(unittest.TestCase):
    def test_core_stays_green_after_learner_repairs_starter(self):
        source = Path(__file__).resolve().parent
        with tempfile.TemporaryDirectory(prefix="ml-learner-") as temporary:
            project = Path(temporary)
            for name in ("test_core.py", "autograd.py", "collectives.py", "experiment.py",
                         "check_exercises.py", "reference.py"):
                shutil.copy2(source / name, project / name)
            shutil.copy2(source / "reference.py", project / "starter.py")
            for command in (["test_core.py"], ["check_exercises.py", "--solution", "starter"],
                            ["check_exercises.py", "--solution", "reference"]):
                result = subprocess.run([sys.executable, "-X", "utf8"] + command,
                                        cwd=project, capture_output=True, text=True, timeout=30)
                self.assertEqual(result.returncode, 0, result.stdout + result.stderr)


if __name__ == "__main__":
    unittest.main(verbosity=2)
