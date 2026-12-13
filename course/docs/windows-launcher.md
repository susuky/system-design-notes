# 雙擊開啟 Windows 學習服務

## 每天使用

1. 完整解壓縮雙課學習包，保留最外層 `study-launcher.exe` 與兩個課程資料夾。
2. 雙擊啟動器，按「啟動學習」。瀏覽器開啟上次選的課程與今天的下一步，進度自動同步。
3. 保持啟動器開啟。視窗中的兩個課程按鈕可切換教材；按「停止服務」或關閉視窗會停止本次服務。

執行檔包含 Python 與 Tk，使用時不用安裝 Python 或輸入命令。啟動器會記住教材位置、AI 與同網路選項、模型、API URL，以及上次開啟的課程。若程式與教材分開，使用「選擇已解壓的教材資料夾」。

本機網址使用 `http://127.0.0.1:8765/`。先前在離線 HTML 或其他網址學習時，於原頁「我的進展」匯出 JSON，在服務頁匯入並選「合併兩份進度」，即可接續筆記、練習與作品。

## AI 導師

啟動前勾選「連接 AI 導師」，填入 API key、模型名稱與完整 Chat Completions URL。預設 URL 為 `https://api.openai.com/v1/chat/completions`。其他相容服務填自己的完整端點。

模型與 URL 會保存。API key 有兩種使用方式：

- 保持「在 Windows 記住 API key」未勾選：金鑰留在本次程式記憶體。
- 勾選「在 Windows 記住 API key」：啟動或關閉時保存至目前 Windows 使用者的 Credential Manager，下次啟動自動帶入。停止服務後按「忘記金鑰」可移除已存的 key；模型與 URL 保留。

啟動器的「AI 已設定」表示服務已取得設定。進入「技術推理」或作品的 AI 評審，送出自己的內容後會取得實際回覆。用量計入設定的 API 帳戶。

非機密偏好寫入進度資料夾的 `launcher-settings.json`。API key 保存在 Windows Generic Credential `LearnCS/StudyService/APIKey`；也可以在 Windows「認證管理員 → Windows 認證」移除。瀏覽器、教材進度 JSON、配對網址均不會包含 API key。

## 同一網路的第二台裝置

1. 啟動前勾選「讓同一網路的裝置連線」，按「啟動學習」。
2. 第二台裝置連上同一 Wi-Fi 或有線網路。
3. 按「複製網址」，在第二台裝置開啟完整網址。網頁會自動配對、合併進度並開啟今天頁面。

網址下拉選單可選擇與第二台裝置同網段的介面。若 Windows 顯示防火牆提示，在正在使用的私人網路允許這個程式。

配對碼放在網址 fragment；頁面取得後立即清除網址中的碼，並留在該分頁的 sessionStorage。每次啟動服務會產生新碼。服務重啟後，使用啟動器的新配對網址即可重新連接。

需要手動連線時，按啟動器的「連線碼」複製，在教材「我的進展 → 在另一台裝置接著學 → 連線設定」貼上，再按「連接學習服務」。只用本機時由啟動器開啟即可。

取消教材內的「自動同步」會記住暫停選擇；重新整理也維持暫停。可按「立即同步」手動合併。斷線時繼續保存在瀏覽器，重連後合併；正在編輯的頁面會保留草稿，另一台的新進度在返回今天頁面後載入。

## 維護與測試

已有含 Tk 的 Python 時，可雙擊 `tools/start_study.pyw`。它會從 `tools` 上方尋找並排的兩個課程資料夾。

```powershell
python tools/package_windows_launcher.py
```

建置工具使用暫存 venv 安裝 PyInstaller，輸出 `downloads/study-launcher.exe`。雙課 ZIP 把它放在根目錄。

驗收可用 `--port 0 --data-dir <暫存進度資料夾> --no-browser`，由系統分配連接埠、使用隔離進度與設定，保留原生視窗但停用自動開啟瀏覽器。

```powershell
python tests/test_study_launcher.py
python tests/test_study_launcher_preferences.py
python tests/test_study_launcher_ui.py
python tests/test_service_continuity_browser.py
```

測試使用隔離進度、本機 HTTP provider stub 與兩個獨立瀏覽器。Credential Manager 測試只建立並移除獨立測試 target；偏好重開測試注入記憶體 vault。

技術來源：[Python Tkinter](https://docs.python.org/3/library/tkinter.html)、[PyInstaller](https://pyinstaller.org/en/stable/usage.html)、[Microsoft CREDENTIALW](https://learn.microsoft.com/windows/win32/api/wincred/ns-wincred-credentialw)、[CredWriteW](https://learn.microsoft.com/windows/win32/api/wincred/nf-wincred-credwritew)、[CredReadW](https://learn.microsoft.com/windows/win32/api/wincred/nf-wincred-credreadw)。
