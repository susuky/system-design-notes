# 原生系統中間實作：從資料結構走到 deadline 與 compiler pass

[下載練習包](../downloads/native-systems.zip) · [完整操作講義](../practice/native-systems/README.md)

兩個 C++17 lab 接在原生語言橋接之後，先把可觀察的執行語意做對，再比較成本。每份練習都包含 learner、reference、可修改輸入，以及獨立 Python oracle。

| Lab | 實作 | 看得見的結果 |
| --- | --- | --- |
| Deadline／priority inversion | 就緒選擇、鎖阻塞、priority donation、unlock 後還原 | 每 task 的 release/start/finish/deadline/miss；每 tick 的執行者與有效優先權；lock/unlock 事件 |
| Compiler／runtime pass | constant folding、保留副作用與 trap 的 DCE | 最佳化前後 IR；多組初始記憶體的等價性；指令、算術與記憶體操作數 |

## 開始

解壓縮後進入 `native-systems/`，執行：

```sh
python run.py --lab deadline --implementation learner --output deadline.json
python run.py --lab ir-pass --implementation learner --output ir-pass.json
```

排程 starter 會指出尚未實作的功能；IR starter 會通過語意、在最佳化門檻失敗。依 README 的四步實作修改對應的 `learner.hpp`，再用 `--seed 17` 與 `--seed 101` 重跑。使用 `--implementation reference` 可比較參考結果。

需要 Python 3.10+ 與 C++17 編譯器；Windows 可自動使用已安裝的 Visual Studio C++ Tools。`CXX` 和 `--compiler-argv` 支援指定編譯器與多參數命令。沒有額外 Python 套件。

## 交付與驗收

交付 learner 程式、兩個 seed 的 JSON 報告、一份自行改條件的 fixture，以及第一個錯誤如何被修正的說明。`python test_labs.py` 會另外編譯兩個刻意錯誤的版本，確認評測能拒絕停用 donation 和刪除 unused trapping division。

排程的每個 tick 與 IR 操作數屬於報告明列的模型單位。接實際平台時，在 `measurement.targetHardware` 填寫硬體、OS、編譯選項、clock、樣本與延遲分位數，並附原始量測資料。

這份作品接向 embedded／robotics／即時 runtime、compiler／ML runtime／效能工程；技術評審時要能帶另一位工程師重現同一個錯誤與修正。
