"""Isolated preferences and Windows credentials; never uses the learner's credential target."""
from pathlib import Path
import sys
import tempfile
import tkinter as tk
import unittest
from urllib.parse import parse_qs, urlsplit
from test_study_launcher import launcher, ROOT


class MemoryCredentials:
    available = True
    def __init__(self):
        self.value = ''
        self.reads = 0
    def read(self):
        self.reads += 1
        return self.value
    def write(self, value):
        self.value = value
    def delete(self):
        self.value = ''


class PreferencesTest(unittest.TestCase):
    def test_settings_only_store_nonsecret_fields(self):
        with tempfile.TemporaryDirectory() as temporary:
            settings = launcher.LauncherSettings(Path(temporary) / 'settings.json')
            settings.save({'model': 'local-model', 'endpoint': 'http://127.0.0.1:9/chat/completions',
                           'api_key': 'test-secret-never-written', 'token': 'test-token'})
            self.assertEqual(set(settings.load()), {'model', 'endpoint'})
            self.assertNotIn('test-secret', settings.path.read_text())
            self.assertNotIn('test-token', settings.path.read_text())

    def test_restart_remembers_choices_and_last_course_with_opt_in_key(self):
        with tempfile.TemporaryDirectory() as temporary:
            data = Path(temporary) / 'progress'
            credentials = MemoryCredentials()
            def create():
                controller = launcher.ServiceController(ROOT.parent, data, port=0)
                window = tk.Tk()
                window.withdraw()
                opened = []
                app = launcher.LauncherApp(window, controller, opened.append, credentials=credentials)
                return app, window, opened
            app, window, opened = create()
            self.assertEqual(credentials.reads, 0)
            app.use_ai.set(True)
            app.use_lan.set(True)
            app.remember_key.set(True)
            app.api_key.set('fake-vault-test-value')
            app.model.set('configured-model')
            app.endpoint.set('http://127.0.0.1:9/chat/completions')
            app.toggle_service()
            self.assertTrue(app.controller.running)
            token = app.controller.token
            paired = urlsplit(opened[-1])
            self.assertEqual(parse_qs(paired.fragment)['study-connect'], [token])
            self.assertEqual(paired.query, '')
            app.open_course('sd')
            self.assertIn('system-design-notes', opened[-1])
            app.close()
            self.assertNotIn('fake-vault-test-value', (data / 'launcher-settings.json').read_text())
            self.assertNotIn(token, (data / 'launcher-settings.json').read_text())
            app, window, opened = create()
            self.assertTrue(app.use_ai.get() and app.use_lan.get() and app.remember_key.get())
            self.assertEqual(app.api_key.get(), 'fake-vault-test-value')
            self.assertEqual(app.model.get(), 'configured-model')
            self.assertEqual(app.last_course, 'sd')
            app.toggle_service()
            self.assertIn('system-design-notes', opened[-1])
            app.toggle_service()
            app.forget_button.invoke()
            self.assertEqual(credentials.value, '')
            self.assertEqual(app.api_key.get(), '')
            app.close()
            app, window, _ = create()
            self.assertFalse(app.remember_key.get())
            self.assertEqual(app.api_key.get(), '')
            self.assertEqual(app.model.get(), 'configured-model')
            app.close()

    @unittest.skipUnless(sys.platform == 'win32', 'Windows Credential Manager')
    def test_real_windows_vault_uses_only_an_isolated_test_target(self):
        with tempfile.TemporaryDirectory() as temporary:
            vault = launcher.WindowsCredentialStore('LearnCS/Test/' + Path(temporary).name)
            try:
                vault.write('isolated-credential-test')
                self.assertEqual(vault.read(), 'isolated-credential-test')
                vault.delete()
                self.assertEqual(vault.read(), '')
            finally:
                vault.delete()


if __name__ == '__main__':
    unittest.main()
