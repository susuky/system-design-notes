# 讓兩台裝置接著學，並連接 AI 導師

## Windows：一次設定，每天接續

1. 下載「兩課離線包」並完整解壓縮，保留最外層 `study-launcher.exe` 與兩個課程資料夾。
2. 雙擊啟動器，按「啟動學習」。教材開啟今天的下一步，並自動連上本機進度服務。
3. 要用 AI，啟動前勾選「連接 AI 導師」，填入自己的 API key、模型與完整 Chat Completions URL。

啟動器會記住模型、URL、同網路選項與上次課程。勾選「在 Windows 記住 API key」會將 key 存入目前帳戶的 Windows Credential Manager；「忘記金鑰」可移除。完整操作見 [啟動器說明](windows-launcher.md)。

另一台裝置在同一網路時，勾選啟動器的「讓同一網路的裝置連線」，在第二台開啟「複製網址」取得的完整網址，就會自動配對。每次儲存會合併兩邊的新進度。重開服務後，使用新的配對網址即可。

## 免費離線學習

直接開啟課程 `index.html` 即可閱讀、做新題診斷、執行實作、保存作品與自問練習。每天的下一步會接續未完成的題目、草稿與作品；「我的進展」按實際新題作答與作品版本顯示本週變化。

需要跨裝置時，可使用自己的本機服務，或在「我的進展」匯出與匯入 JSON。AI 模式的用量計入設定的 API 帳戶。

## 其他平台與命令列

兩套教材並排放在 `learn_cs` 目錄，在該目錄執行：

```powershell
python data-structures-algorithms-notes/tools/study_server.py
```

開啟 `http://127.0.0.1:8765/data-structures-algorithms-notes/index.html#learning-hub` 或 `http://127.0.0.1:8765/system-design-notes/index.html#learning-hub`。頁面偵測到服務會自動同步。取消「自動同步」會保存暫停選擇；可按「立即同步」手動合併。

已有離線或不同網址的進度時，在原頁「我的進展」匯出 JSON，再在服務頁匯入並選「合併兩份進度」。不同網址各有瀏覽器儲存，這一步把原有練習、作品與草稿帶過來。

進度預設保存在服務電腦使用者目錄 `.learn-cs-progress`，可用 `--data-dir` 指定資料夾。能力診斷、推理對話、專業作品及每次修訂會隨各課進度同步。

## 同一網路的命令列設定

```powershell
$env:STUDY_ACCESS_TOKEN = '自行設定的連線碼'
python data-structures-algorithms-notes/tools/study_server.py --host 0.0.0.0
```

使用服務電腦的實際位址開啟完整課程網址，例如 `http://192.168.1.20:8765/data-structures-algorithms-notes/index.html`。在「我的進展 → 在另一台裝置接著學 → 連線設定」貼上連線碼，再按「連接學習服務」。連線碼留在分頁的 sessionStorage。

跨網路部署由反向代理提供 HTTPS；教材頁面與 `/api/` 使用相同來源。

## AI 導師與作品評審

命令列啟動前設定：

```powershell
$env:STUDY_AI_API_KEY = '你的 API key'
$env:STUDY_AI_MODEL = '你的服務可用的模型名稱'
$env:STUDY_AI_ENDPOINT = 'https://api.openai.com/v1/chat/completions'
python data-structures-algorithms-notes/tools/study_server.py
```

「技術推理」選擇「AI 導師」，帶入題目或背景並寫下自己的推理。導師會根據不變量、反例、單位、故障模式與量測追問。請求包含本次背景與最近的對話；API key 由服務端持有。

作品送出後按「請 AI 導師評審」，先檢視本版作品與規準，再送出。依回饋修訂，重跑測試並驗證改變後的條件；作品版本與評審對話會留在歷程中。作品位置若是本機路徑，在送審內容補上要評審的程式與實際執行輸出。

自問模式提供離線的推理框架與英文答辯。能力保留依新情境的獨立作答與間隔複驗記錄；作品週報明確列出提交版本與實際檢查結果。

## 同步與復原

- 自動同步可隨時暫停；重新整理會保留選擇。
- 兩裝置同時修改時，服務會要求較舊的一方讀取並合併，再儲存。
- 斷線時繼續保存在瀏覽器，恢復連線後合併。
- 正在編輯時，另一台更新會先保存；返回今天頁面後載入，也可手動「載入另一台的更新」。
- JSON 匯入先顯示內容，再選合併；整份取代有獨立按鈕。

技術來源：[OpenAI Chat Completions API](https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create)、[Windows Credential Manager API](https://learn.microsoft.com/windows/win32/api/wincred/)。
