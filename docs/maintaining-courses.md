# 維護兩課教材

共用程式的編輯位置是 `system-design-notes`。`shared-files.json` 列出兩課共用的來源；演算法 repo 中對應檔案由同步指令更新。章節、題庫、各課的導覽與專題內容保留在自己的 repo。

## 修改一次，同步兩課

在 `system-design-notes` 執行：

```sh
python tools/sync_shared.py
python tools/sync_shared.py --check
```

若另一課放在不同目錄，指定 `--target PATH`。同步只更新清單中的檔案，不執行 commit 或 push。`--check` 直接比較檔案內容，有差異時列出檔名並回傳非零。

共用來源包括學習路徑、工程作品、跨課進度、回想練習、圖解元件、課程打包及進階課綱。新增共用檔案時，把路徑加進清單後執行同一個指令。

## 建置與開啟

在任一課的 repo 執行：

```sh
python build.py
```

會同時產生兩個入口：

| 檔案 | 使用方式 |
| --- | --- |
| `index.html` | 日常閱讀；與 `assets/`、`downloads/` 放在一起，可直接開啟，也可放到靜態網站。 |
| `offline.html` | 單檔離線版；把這一個檔案複製到其他目錄即可閱讀、操作圖解、執行評測及下載專題。 |

輕量版把樣式與程式放在 `assets/`，專題 ZIP 放在 `downloads/projects/`。Python 執行環境在第一次執行 Python 時才載入；JavaScript 題目及一般閱讀都不需要載入它。兩種版本的章節、推導與作答流程使用相同來源。

只需要單檔版時：

```sh
python build.py --standalone --output my-course.html
```

`build(root, output, standalone=True)` 的 Python 介面仍可供測試產生獨立頁面。下載的專題 lesson.html 會直接包含工作簿圖解所需的 CSS 與 JavaScript。

## 測試與提交

修改後先同步共用檔，再於兩課建置。執行新增功能對應的測試，以及首頁、單檔與輕量版回歸。HTTP mock 只回傳一份 HTML 的測試應讀取 `offline.html`；測試輕量版時，必須使用完整的輸出目錄。

每個完成的段落各自 commit。整輪測試完成後再推送兩個 repo，讓每個 repo 只觸發一次這輪的 push 工作流程。

教材原始碼 ZIP 包含可重新建置的來源與 vendor，排除可重建的 `index.html`、`offline.html`、`assets/`、`downloads/` 及原始碼 ZIP 本身。

## 發佈前打包

先提交來源修改，接著在各課執行：

```sh
python build.py
python tools/package_source.py
python tests/test_source_package.py
```

原始碼 ZIP 使用 Git 已追蹤的檔案清單；新增來源檔須先加入 Git。文字檔統一使用 LF，讓 Windows 與 CI 的打包結果一致。原始碼驗收會把 ZIP 解開到另一個名稱的獨立目錄，再實際建出兩種閱讀入口。

把 `index.html`、`offline.html`、`assets/`、`downloads/` 和原始碼 ZIP 一起提交。GitHub Actions 會重新建置與測試，並檢查已提交的輸出；工作流程不再自行追加 commit 或 push。
