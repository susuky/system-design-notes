"""Double-click launcher for the two courses and their optional local services."""
from __future__ import annotations

import argparse
import ctypes
from ctypes import wintypes
import json
import ipaddress
import secrets
import socket
import sys
import threading
import webbrowser
from functools import partial
from pathlib import Path
from urllib.parse import quote, urlsplit

import tkinter as tk
from tkinter import filedialog, ttk

from study_server import StudyHandler, StudyServer

COURSES = {
    'dsa': ('data-structures-algorithms-notes', '資料結構與演算法'),
    'sd': ('system-design-notes', '系統設計'),
}
DEFAULT_ENDPOINT = 'https://api.openai.com/v1/chat/completions'
DEFAULT_PORT = 8765


def find_course_root(anchor=None):
    """Resolve beside a bundled exe, or above a source tools/downloads folder."""
    if anchor is None:
        anchor = Path(sys.executable if getattr(sys, 'frozen', False) else __file__).resolve().parent
    anchor = Path(anchor).resolve()
    for candidate in (anchor, *anchor.parents):
        if any((candidate / folder / 'index.html').is_file() for folder, _ in COURSES.values()):
            return candidate
    return None


def lan_addresses():
    """Offer actual IPv4 interfaces without connecting to an external service."""
    try:
        entries = socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET, socket.SOCK_STREAM)
    except OSError:
        return []
    addresses = set()
    for entry in entries:
        address = ipaddress.ip_address(entry[4][0])
        if not (address.is_loopback or address.is_unspecified or address.is_link_local):
            addresses.add(str(address))
    return sorted(addresses, key=lambda value: (not ipaddress.ip_address(value).is_private, value))


class WindowedStudyHandler(StudyHandler):
    def log_message(self, format, *args):
        # A PyInstaller --windowed process has no stderr stream.
        if sys.stderr is not None:
            super().log_message(format, *args)


class ServiceController:
    """Keep server lifetime and credentials in this process; no settings file."""

    def __init__(self, root=None, data_dir=None, port=DEFAULT_PORT):
        self.root = (find_course_root(root) or Path(root).resolve()) if root is not None else find_course_root()
        self.data_dir = Path(data_dir) if data_dir is not None else Path.home() / '.learn-cs-progress'
        self.port = port
        self.server = None
        self.thread = None

    @property
    def running(self):
        return self.server is not None

    @property
    def token(self):
        return self.server.token if self.server is not None else ''

    def available_courses(self):
        return [name for name, (folder, _) in COURSES.items()
                if self.root is not None and (self.root / folder / 'index.html').is_file()]

    def start(self, *, lan=False, use_ai=False, api_key='', model='', endpoint=DEFAULT_ENDPOINT):
        if self.running:
            return
        if not self.available_courses():
            raise ValueError('請選擇解壓後的資料夾，裡面應有兩個課程資料夾。')
        api_key, model, endpoint = api_key.strip(), model.strip(), endpoint.strip()
        if use_ai:
            if not api_key or not model:
                raise ValueError('請填入 API key 與模型名稱，再啟動 AI 導師。')
            parsed = urlsplit(endpoint)
            if parsed.scheme not in ('http', 'https') or not parsed.hostname:
                raise ValueError('API URL 請填入完整的 http:// 或 https:// Chat Completions 網址。')
        else:
            api_key, model, endpoint = '', '', ''
        server = StudyServer(('0.0.0.0' if lan else '127.0.0.1', self.port), self.root, self.data_dir,
                             token=secrets.token_urlsafe(9) if lan else '', api_key=api_key,
                             model=model, endpoint=endpoint)
        server.RequestHandlerClass = partial(WindowedStudyHandler, directory=str(server.root))
        thread = threading.Thread(target=server.serve_forever, kwargs={'poll_interval': 0.1}, daemon=True)
        self.server, self.thread = server, thread
        thread.start()

    def url(self, course='dsa', host='127.0.0.1'):
        if not self.running:
            return ''
        return f'http://{host}:{self.server.server_port}/{COURSES[course][0]}/index.html'

    def paired_url(self, course='dsa', host='127.0.0.1'):
        url = self.url(course, host)
        if not url:
            return ''
        return url + ('#study-connect=' + quote(self.token, safe='') + '&to=learning-hub' if self.token else '#learning-hub')

    def stop(self):
        if self.server is None:
            return
        server, thread = self.server, self.thread
        server.shutdown()
        server.server_close()
        thread.join(timeout=2)
        server.api_key = ''
        server.model = ''
        server.endpoint = ''
        server.token = ''
        self.server, self.thread = None, None



class WindowsCredentialStore:
    """One optional, user-scoped Generic Credential in Windows Credential Manager."""
    available = sys.platform == 'win32'

    def __init__(self, target='LearnCS/StudyService/APIKey'):
        self.target = target

    def _api(self):
        if not self.available:
            raise OSError('這個平台請在每次使用時輸入 API key。')
        class Credential(ctypes.Structure):
            _fields_ = [('Flags', wintypes.DWORD), ('Type', wintypes.DWORD),
                        ('TargetName', wintypes.LPWSTR), ('Comment', wintypes.LPWSTR),
                        ('LastWritten', wintypes.FILETIME), ('CredentialBlobSize', wintypes.DWORD),
                        ('CredentialBlob', ctypes.POINTER(wintypes.BYTE)), ('Persist', wintypes.DWORD),
                        ('AttributeCount', wintypes.DWORD), ('Attributes', wintypes.LPVOID),
                        ('TargetAlias', wintypes.LPWSTR), ('UserName', wintypes.LPWSTR)]
        api = ctypes.WinDLL('Advapi32.dll', use_last_error=True)
        pointer = ctypes.POINTER(Credential)
        api.CredReadW.argtypes = [wintypes.LPCWSTR, wintypes.DWORD, wintypes.DWORD, ctypes.POINTER(pointer)]
        api.CredReadW.restype = wintypes.BOOL
        api.CredWriteW.argtypes = [pointer, wintypes.DWORD]
        api.CredWriteW.restype = wintypes.BOOL
        api.CredDeleteW.argtypes = [wintypes.LPCWSTR, wintypes.DWORD, wintypes.DWORD]
        api.CredDeleteW.restype = wintypes.BOOL
        api.CredFree.argtypes = [wintypes.LPVOID]
        api.CredFree.restype = None
        return api, Credential

    def read(self):
        api, credential_type = self._api()
        pointer = ctypes.POINTER(credential_type)()
        if not api.CredReadW(self.target, 1, 0, ctypes.byref(pointer)):
            if ctypes.get_last_error() == 1168:
                return ''
            raise ctypes.WinError(ctypes.get_last_error())
        try:
            row = pointer.contents
            return ctypes.string_at(row.CredentialBlob, row.CredentialBlobSize).decode('utf-8')
        finally:
            api.CredFree(pointer)

    def write(self, value):
        api, credential_type = self._api()
        raw = value.encode('utf-8')
        blob = (wintypes.BYTE * len(raw)).from_buffer_copy(raw)
        row = credential_type(Type=1, TargetName=self.target, CredentialBlobSize=len(raw),
                              CredentialBlob=ctypes.cast(blob, ctypes.POINTER(wintypes.BYTE)),
                              Persist=2, UserName='StudyService')
        if not api.CredWriteW(ctypes.byref(row), 0):
            raise ctypes.WinError(ctypes.get_last_error())

    def delete(self):
        api, _ = self._api()
        if not api.CredDeleteW(self.target, 1, 0) and ctypes.get_last_error() != 1168:
            raise ctypes.WinError(ctypes.get_last_error())


class LauncherSettings:
    """Only non-secret preferences are written to the progress folder."""
    fields = ('root', 'last_course', 'use_ai', 'use_lan', 'model', 'endpoint', 'remember_key')

    def __init__(self, path):
        self.path = Path(path)

    def load(self):
        try:
            value = json.loads(self.path.read_text(encoding='utf-8'))
            return {key: value[key] for key in self.fields if key in value} if isinstance(value, dict) else {}
        except (OSError, ValueError):
            return {}

    def save(self, value):
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self.path.write_text(json.dumps({key: value[key] for key in self.fields if key in value},
                                        ensure_ascii=False, indent=2), encoding='utf-8')


class LauncherApp:
    def __init__(self, window, controller=None, opener=None, settings=None, credentials=None):
        self.window = window
        self.controller = controller or ServiceController()
        self.opener = opener or self.open_browser
        self.settings = settings or LauncherSettings(self.controller.data_dir / 'launcher-settings.json')
        self.credentials = credentials or WindowsCredentialStore()
        saved = self.settings.load()
        if not self.controller.available_courses() and saved.get('root'):
            self.controller.root = find_course_root(saved['root'])
        self.last_course = saved.get('last_course', 'dsa')
        self.use_ai = tk.BooleanVar(window, bool(saved.get('use_ai')))
        self.use_lan = tk.BooleanVar(window, bool(saved.get('use_lan')))
        self._stored_key = bool(saved.get('remember_key'))
        self.remember_key = tk.BooleanVar(window, self._stored_key and self.credentials.available)
        key, key_status = '', ''
        if self.remember_key.get():
            try:
                key = self.credentials.read()
                if not key:
                    self._stored_key = False
            except OSError:
                key_status = '請重新輸入 API key；Windows 未能讀取已保存的金鑰。'
        self.api_key = tk.StringVar(window, key)
        self.model = tk.StringVar(window, saved.get('model', ''))
        self.endpoint = tk.StringVar(window, saved.get('endpoint') or DEFAULT_ENDPOINT)
        self.status = tk.StringVar(window, '按「啟動學習」開啟教材。')
        self.action = tk.StringVar(window, '啟動學習')
        self.connection_code = tk.StringVar(window)
        self.device_url = tk.StringVar(window)
        self.course_buttons = {}
        self.ai_entries = []
        window.title('學習服務 · DSA × 系統設計')
        window.resizable(True, False)
        window.protocol('WM_DELETE_WINDOW', self.close)
        frame = ttk.Frame(window, padding=18)
        frame.grid(sticky='nsew')
        window.columnconfigure(0, weight=1)
        frame.columnconfigure(0, weight=1)
        ttk.Label(frame, text='DSA × 系統設計', font=('Microsoft JhengHei UI', 15, 'bold')).grid(row=0, sticky='w', pady=(0, 12))

        actions = ttk.Frame(frame)
        actions.grid(row=1, sticky='ew', pady=(0, 12))
        self.start_button = ttk.Button(actions, textvariable=self.action, command=self.toggle_service)
        self.start_button.grid(row=0, column=0, padx=(0, 12), ipady=4)
        for column, (name, (_, label)) in enumerate(COURSES.items(), 1):
            button = ttk.Button(actions, text=label, command=lambda value=name: self.open_course(value), state='disabled')
            button.grid(row=0, column=column, padx=(0, 6), ipady=4)
            self.course_buttons[name] = button

        options = ttk.Frame(frame)
        options.grid(row=2, sticky='ew')
        self.ai_check = ttk.Checkbutton(options, text='連接 AI 導師', variable=self.use_ai, command=self.show_options)
        self.ai_check.grid(row=0, column=0, sticky='w', padx=(0, 18))
        self.lan_check = ttk.Checkbutton(options, text='讓同一網路的裝置連線', variable=self.use_lan, command=self.show_options)
        self.lan_check.grid(row=0, column=1, sticky='w')

        self.ai_frame = ttk.LabelFrame(frame, text='AI 設定', padding=10)
        self.ai_frame.grid(row=3, sticky='ew', pady=(10, 0))
        self.ai_frame.columnconfigure(1, weight=1)
        for row, (label, variable) in enumerate((('API key', self.api_key), ('模型名稱', self.model), ('API URL', self.endpoint))):
            ttk.Label(self.ai_frame, text=label).grid(row=row, column=0, sticky='w', padx=(0, 12), pady=4)
            entry = ttk.Entry(self.ai_frame, textvariable=variable, width=51, show='●' if row == 0 else '')
            entry.grid(row=row, column=1, sticky='ew', pady=4)
            self.ai_entries.append(entry)
        credential_actions = ttk.Frame(self.ai_frame)
        credential_actions.grid(row=3, column=0, columnspan=2, sticky='w', pady=(5, 0))
        self.remember_check = ttk.Checkbutton(credential_actions, text='在 Windows 記住 API key', variable=self.remember_key)
        self.remember_check.grid(row=0, column=0, sticky='w')
        if not self.credentials.available:
            self.remember_check.configure(state='disabled')
        self.forget_button = ttk.Button(credential_actions, text='忘記金鑰', command=self.forget_key)
        self.forget_button.grid(row=0, column=1, padx=(12, 0))

        self.lan_frame = ttk.LabelFrame(frame, text='第二台裝置', padding=10)
        self.lan_frame.grid(row=4, sticky='ew', pady=(10, 0))
        self.lan_frame.columnconfigure(1, weight=1)
        ttk.Label(self.lan_frame, text='開啟網址').grid(row=0, column=0, sticky='w', padx=(0, 12))
        self.url_box = ttk.Combobox(self.lan_frame, textvariable=self.device_url, state='readonly', width=45)
        self.url_box.grid(row=0, column=1, sticky='ew', pady=4)
        self.copy_url = ttk.Button(self.lan_frame, text='複製網址', command=lambda: self.copy(self.device_url.get(), '網址'))
        self.copy_url.grid(row=0, column=2, padx=(7, 0))
        self.copy_code = ttk.Button(self.lan_frame, text='連線碼', command=lambda: self.copy(self.connection_code.get(), '連線碼'))
        self.copy_code.grid(row=0, column=3, padx=(7, 0))
        ttk.Label(self.lan_frame, text='同一網路的裝置開啟完整網址，即可自動配對並同步；連線碼也可手動貼入教材。', wraplength=560).grid(row=1, column=0, columnspan=4, sticky='w', pady=(5, 0))

        self.locate_button = ttk.Button(frame, text='選擇已解壓的教材資料夾', command=self.locate)
        self.locate_button.grid(row=5, sticky='w', pady=(12, 0))
        ttk.Label(frame, textvariable=self.status, wraplength=600, justify='left').grid(row=6, sticky='ew', pady=(12, 0))
        if self.controller.available_courses():
            self.locate_button.grid_remove()
        else:
            self.status.set('選擇包含兩個課程資料夾的位置，再啟動學習。')
        if key_status:
            self.status.set(key_status)
        self.show_options()
        window.update_idletasks()
        window.minsize(window.winfo_reqwidth(), 1)

    def save_preferences(self, save_key=False):
        message = ''
        if save_key:
            try:
                if self.remember_key.get() and self.api_key.get().strip():
                    self.credentials.write(self.api_key.get().strip())
                    self._stored_key = True
                elif not self.remember_key.get() and self._stored_key:
                    self.credentials.delete()
                    self._stored_key = False
            except OSError:
                message = '本次仍可使用；Windows 未能保存金鑰，下次請重新輸入。'
        try:
            self.settings.save({'root': str(self.controller.root or ''), 'last_course': self.last_course,
                                'use_ai': self.use_ai.get(), 'use_lan': self.use_lan.get(),
                                'model': self.model.get().strip(), 'endpoint': self.endpoint.get().strip(),
                                'remember_key': self._stored_key})
        except OSError:
            message = '設定未能保存；下次請重新設定。'
        return message

    def forget_key(self):
        try:
            self.credentials.delete()
        except OSError:
            self.status.set('Windows 未能移除金鑰；可在認證管理員刪除 LearnCS/StudyService/APIKey。')
            return
        self._stored_key = False
        self.remember_key.set(False)
        self.api_key.set('')
        self.save_preferences()
        self.status.set('已移除保存的 API key；模型與 API URL 保留。')

    def show_options(self):
        for enabled, frame in ((self.use_ai.get(), self.ai_frame), (self.use_lan.get(), self.lan_frame)):
            frame.grid() if enabled else frame.grid_remove()
        enabled = self.controller.running and self.use_lan.get()
        self.copy_url.configure(state='normal' if enabled and self.device_url.get() else 'disabled')
        self.copy_code.configure(state='normal' if enabled else 'disabled')

    def locate(self):
        chosen = filedialog.askdirectory(parent=self.window, title='選擇包含兩個課程資料夾的位置')
        if chosen:
            self.controller.root = find_course_root(chosen)
            if self.controller.available_courses():
                self.locate_button.grid_remove()
                self.status.set('教材已就緒；按「啟動學習」。')
            else:
                self.status.set('這個位置沒有課程 index.html；請選擇解壓後的雙課資料夾。')

    def toggle_service(self):
        if self.controller.running:
            self.controller.stop()
            self.action.set('啟動學習')
            self.connection_code.set('')
            self.device_url.set('')
            self.url_box.configure(values=())
            self.status.set('服務已停止；進度保留，下次啟動可接著學。')
        else:
            try:
                self.controller.start(lan=self.use_lan.get(), use_ai=self.use_ai.get(), api_key=self.api_key.get(), model=self.model.get(), endpoint=self.endpoint.get())
            except ValueError as error:
                self.status.set(str(error))
                return
            except OSError:
                self.status.set(f'無法啟動 {self.controller.port} 連接埠。請先停止另一個學習服務，再按「啟動學習」。')
                return
            self.action.set('停止服務')
            self.connection_code.set(self.controller.token)
            course = self.last_course if self.last_course in self.controller.available_courses() else self.controller.available_courses()[0]
            urls = [self.controller.paired_url(course, address) for address in lan_addresses()] if self.use_lan.get() else []
            self.url_box.configure(values=urls)
            self.device_url.set(urls[0] if urls else '')
            self.status.set('已啟動 · ' + ('同網路連線' if self.use_lan.get() else '本機使用') + f' · {self.controller.server.server_port}' + (' · AI 已設定' if self.use_ai.get() else '') + '。保持此視窗開啟即可繼續使用。')
            if self.use_lan.get() and not urls:
                self.status.set('已啟動；請先連上 Wi-Fi 或有線網路，再停止並重新啟動以取得第二裝置網址。')
            self.open_course(course)
            message = self.save_preferences(save_key=True)
            if message:
                self.status.set(self.status.get() + ' ' + message)
        running = self.controller.running
        for checkbox in (self.ai_check, self.lan_check, self.forget_button):
            checkbox.configure(state='disabled' if running else 'normal')
        self.remember_check.configure(state='disabled' if running or not self.credentials.available else 'normal')
        for entry in self.ai_entries:
            entry.configure(state='disabled' if running else 'normal')
        for name, button in self.course_buttons.items():
            button.configure(state='normal' if running and name in self.controller.available_courses() else 'disabled')
        self.show_options()

    def open_course(self, course):
        if self.controller.running:
            self.last_course = course
            self.save_preferences()
            self.opener(self.controller.paired_url(course))

    @staticmethod
    def open_browser(url):
        # Custom browser commands can wait until that browser closes.
        threading.Thread(target=webbrowser.open, args=(url,), daemon=True).start()

    def copy(self, value, label):
        if value:
            self.window.clipboard_clear()
            self.window.clipboard_append(value)
            self.status.set(label + '已複製。')

    def close(self):
        self.save_preferences(save_key=True)
        self.controller.stop()
        self.api_key.set('')
        self.window.destroy()


def parse_args(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port', type=int, default=DEFAULT_PORT, help='HTTP port; 0 chooses an available port')
    parser.add_argument('--data-dir', type=Path, help='Progress folder for this run')
    parser.add_argument('--no-browser', action='store_true', help='Keep the GUI without automatically opening a browser')
    return parser.parse_args(argv)


def main(argv=None):
    args = parse_args(argv)
    window = tk.Tk()
    controller = ServiceController(data_dir=args.data_dir, port=args.port)
    LauncherApp(window, controller, (lambda url: None) if args.no_browser else None)
    window.mainloop()


if __name__ == '__main__':
    main()
