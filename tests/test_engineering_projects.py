"""Exercise the engineering projects learners download from the built course."""
import base64
from contextlib import contextmanager
from html.parser import HTMLParser
import io
import json
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import unittest
import zipfile

ROOT = Path(__file__).resolve().parents[1]
ZIP_PREFIX = "data:application/zip;base64,"
COMMON_FILES = {"README.md", "lesson.html", "metadata.json"}
CAREER_FILES = COMMON_FILES | {
    "interview-prompts.json", "project-brief.md", "review-rubric.md", "weekly-review.md",
}


REQUIRED_FILES = {
    "raft-kv": COMMON_FILES | {
        "node.py", "cluster.py", "test_raft.py", "exercises.py",
        "reference_exercises.py", "test_exercises.py",
    },
    "production-service": COMMON_FILES | {
        "service.py", "load.py", "drill.py", "export_traces.py", "test_service.py",
        "exercises.py", "reference_exercises.py", "test_exercises.py", "Dockerfile",
        "collector.yaml",
    },
    "ml-systems": COMMON_FILES | {
        "autograd.py", "collectives.py", "experiment.py", "reference.py", "starter.py",
        "check_exercises.py", "test_core.py", "test_learner.py", "sample_corpus.txt",
        "tiny_transformer.py", "train_text.py", "generate_text.py", "test_text.py",
        "test_torch.py", "profile_model.py", "ddp_lab.py", "report.md",
    },
    "career": CAREER_FILES,
}

class DownloadLinks(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = {}

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        identifier = attributes.get("id", "")
        if tag == "a" and identifier.startswith("eng-download-"):
            self.links.setdefault(identifier.removeprefix("eng-download-"), []).append(
                attributes.get("href", "")
            )


class EngineeringDownloadsTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        parser = DownloadLinks()
        parser.feed((ROOT / "index.html").read_text(encoding="utf-8"))
        cls.downloads = parser.links

    @contextmanager
    def downloaded(self, identifier):
        """Run only files extracted from the actual anchor, never source-tree imports."""
        links = self.downloads.get(identifier, [])
        self.assertEqual(len(links), 1, "Expected one download for " + identifier)
        self.assertTrue(links[0].startswith(ZIP_PREFIX), identifier)
        data = base64.b64decode(links[0][len(ZIP_PREFIX):])
        with tempfile.TemporaryDirectory(prefix="engineering-download-") as temporary:
            with zipfile.ZipFile(io.BytesIO(data)) as archive:
                archive.extractall(temporary)
            project = Path(temporary) / identifier
            for relative in REQUIRED_FILES[identifier]:
                self.assertTrue((project / relative).is_file(), identifier + "/" + relative)
            metadata = json.loads((project / "metadata.json").read_text(encoding="utf-8"))
            self.assertEqual(metadata["id"], identifier)
            yield project

    def run_project(self, project, *arguments, expected=0, minimum_tests=None):
        result = subprocess.run(
            [sys.executable, "-B", "-X", "utf8"] + list(arguments),
            cwd=project, capture_output=True, text=True, encoding="utf-8", timeout=120,
        )
        output = result.stdout + result.stderr
        self.assertEqual(result.returncode, expected, " ".join(arguments) + "\n" + output)
        if minimum_tests is not None:
            match = re.search(r"Ran (\d+) tests? in ", output)
            self.assertIsNotNone(match, output)
            self.assertGreaterEqual(int(match.group(1)), minimum_tests, output)
            self.assertRegex(output, r"(?m)^OK\s*$")
        return output

    def test_downloads_contain_the_complete_projects(self):
        for identifier in REQUIRED_FILES:
            with self.subTest(project=identifier), self.downloaded(identifier) as project:
                self.assertTrue((project / "README.md").read_text(encoding="utf-8").strip())
                self.assertTrue((project / "lesson.html").read_text(encoding="utf-8").strip())

    def test_career_download_contains_worked_interview_prompts(self):
        with self.downloaded("career") as project:
            prompts = json.loads((project / "interview-prompts.json").read_text(encoding="utf-8"))
            self.assertTrue(prompts)
            for prompt in prompts:
                with self.subTest(question=prompt.get("id")):
                    for key in ("id", "title", "prompt", "hint", "answer"):
                        self.assertTrue(prompt[key].strip(), key)
                    self.assertGreater(prompt["minutes"], 0)
                    self.assertTrue(prompt["followups"])
                    self.assertTrue(all(question.strip() for question in prompt["followups"]))
            for name in ("project-brief.md", "review-rubric.md", "weekly-review.md"):
                self.assertTrue((project / name).read_text(encoding="utf-8").strip(), name)

    def test_raft_download_runs_real_process_and_reference_exercise_suites(self):
        with self.downloaded("raft-kv") as project:
            self.run_project(project, "test_raft.py", minimum_tests=8)
            self.run_project(project, "test_exercises.py", "--reference", minimum_tests=3)

    def test_raft_original_exercises_require_learner_implementation(self):
        with self.downloaded("raft-kv") as project:
            output = self.run_project(project, "test_exercises.py", expected=1)
            self.assertIn("NotImplementedError", output)
            self.assertIn("ERROR: test_vote_rejects_longer_but_older_term", output)
            self.assertIn("FAILED (errors=3)", output)

    def test_production_download_runs_service_and_reference_exercise_suites(self):
        with self.downloaded("production-service") as project:
            self.run_project(project, "test_service.py", minimum_tests=7)
            self.run_project(project, "test_exercises.py", "--reference", minimum_tests=3)

    def test_production_original_exercises_require_learner_implementation(self):
        with self.downloaded("production-service") as project:
            output = self.run_project(project, "test_exercises.py", expected=1)
            self.assertIn("NotImplementedError", output)
            self.assertIn("ERROR: test_burn_rate", output)
            self.assertIn("FAILED (errors=3)", output)

    def test_ml_download_runs_stdlib_core_and_reference_checks(self):
        with self.downloaded("ml-systems") as project:
            self.run_project(project, "test_core.py", minimum_tests=14)
            output = self.run_project(project, "check_exercises.py", "--solution", "reference")
            self.assertEqual(sum(line.startswith("PASS ") for line in output.splitlines()), 6, output)
            self.assertNotIn("FAIL ", output)

    def test_ml_download_keeps_the_successful_learner_workflow_green(self):
        with self.downloaded("ml-systems") as project:
            self.run_project(project, "test_learner.py", minimum_tests=1)

    def test_ml_original_starter_exposes_gradient_attention_and_collective_bugs(self):
        with self.downloaded("ml-systems") as project:
            output = self.run_project(project, "check_exercises.py", "--solution", "starter", expected=1)
            self.assertEqual(sum(line.startswith("FAIL ") for line in output.splitlines()), 6, output)
            self.assertIn("FAIL chain rule: negative input and upstream", output)
            self.assertIn("FAIL causal attention: future must not leak", output)
            self.assertIn("FAIL ring: four ranks, 400 MiB", output)


if __name__ == "__main__":
    unittest.main(verbosity=2)
