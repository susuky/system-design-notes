# 維護兩課教材

共用程式統一在 `system-design-notes` 編輯，並由 `shared-files.json` 列出兩課共用的來源檔案；演算法 repo 內的對應檔案則透過同步指令更新。至於章節、題庫、各課導覽與專題內容，則留在各自的 repo 裡。

## 修改一次，同步兩課

在 `system-design-notes` 執行：

```sh
python tools/sync_shared.py
python tools/sync_shared.py --check
```

如果另一課放在其他目錄，可以用 `--target PATH` 指定路徑。同步指令只會更新清單裡的檔案，不會自動執行 commit 或 push；加上 `--check` 則會直接比對檔案內容，若發現差異就列出檔名並回傳非零結束碼。

目前共用的來源涵蓋學習路徑、工程作品、跨課進度、回想練習、圖解元件、課程打包工具與進階課綱。之後要新增共用檔案時，只要把路徑加進 `shared-files.json`，再執行同一個同步指令即可。

## 建置與開啟

在任一課的 repo 執行：

```sh
python build.py
```

會同時產生兩個入口：

| 檔案 | 使用方式 |
| --- | --- |
| `index.html` | 日常閱讀；需與 `assets/`、`downloads/` 放在一起，可在本機直接開啟，也能部署到靜態網站。 |
| `offline.html` | 單檔離線版；只要把這一個檔案複製到其他目錄，就能離線閱讀、操作圖解、執行評測並下載專題。 |

輕量版（`index.html`）會把樣式與腳本拆出來放在 `assets/`，專題 ZIP 則放在 `downloads/projects/`。Python 執行環境會等到第一次執行 Python 程式時才載入，寫 JavaScript 題目或一般閱讀都不需要等待它；兩種版本的章節、推導與作答流程都來自同一份原始內容。

只需要單檔版時：

```sh
python build.py --standalone --output my-course.html
```

測試程式仍可透過 `build(root, output, standalone=True)` 的 Python 介面產生獨立頁面。下載後的專題 `lesson.html` 也會直接內嵌工作簿圖解所需的 CSS 與 JavaScript。

## 測試與提交

修改完成後，請先同步共用檔案，再到兩個 repo 各自建置，接著跑過新功能的對應測試，以及首頁、單檔版與輕量版的回歸測試。若測試是用 HTTP mock 只回傳單一 HTML 檔案，應該讀取 `offline.html`；若要測試輕量版，就必須提供完整的輸出目錄。

每完成一個階段就先獨立 commit，等整輪測試都通過後再一起推送兩個 repo，避免每個 repo 在同一輪裡反覆觸發 push 工作流程。

教材原始碼 ZIP 會收錄重新建置所需的原始檔與 `vendor/` 目錄，但會排除可由建置產生的 `index.html`、`offline.html`、`assets/`、`downloads/`，以及原始碼 ZIP 本身。審查截圖、臨時報告及測試輸出不應納入教材或來源壓縮包，測試預設輸出至系統暫存目錄。

## 發布前打包

先提交來源修改，接著在各課執行：

```sh
python build.py
python tools/package_source.py
python tests/test_source_package.py
```

原始碼 ZIP 是依照 Git 已追蹤的檔案清單來打包，因此新增的來源檔必須先加進 Git。所有文字檔都統一使用 LF 換行，確保在 Windows 與 CI 環境產生的壓縮包內容一致；驗收時則會把 ZIP 解壓縮到另一個不同名稱的獨立目錄，實際建出兩種閱讀入口來確認沒有相依漏掉。

打包後請將 `index.html`、`offline.html`、`assets/`、`downloads/` 與原始碼 ZIP 一併提交。GitHub Actions 會重新執行建置與測試，核對已提交的輸出檔是否一致，工作流程本身不會再自動追加 commit 或 push。
