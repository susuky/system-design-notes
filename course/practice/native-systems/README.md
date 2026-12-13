# C++ 原生系統：deadline 排程與 IR 最佳化

完成兩個可以編譯、換條件、讀原始輸出的實作。每個 lab 都有可修改的 `learner.hpp`、完整 `reference.hpp`、C++ 輸入驅動程式，以及不讀取 reference 的 Python oracle。只需要 Python 3.10+ 與 C++17 編譯器。

| Lab | 你要寫的程式 | 可交付的證據 |
| --- | --- | --- |
| `deadline` | 可搶占就緒佇列、鎖阻塞、priority inheritance、釋鎖後還原優先權 | 每個 tick 的執行者與有效優先權、release/start/finish/deadline/miss、鎖事件 |
| `ir-pass` | constant folding 與 dead-code elimination | 最佳化前後 IR、每一步可見效果、不同記憶體輸入的語意比對、指令與記憶體操作計數 |

## 先備橋接與第一個可觀察結果

先完成 C++ 有界 ring buffer 的相應教材，或先確認自己能讀懂 `std::vector`、`std::map`、struct、迴圈與函式回傳值。教材目錄內的完整橋接說明位於 `docs/native-language-bridges.md`，ring buffer 原始碼位於 `practice/professional/cpp-ring/`。

先跑兩個 baseline：

```sh
python run.py --lab deadline --implementation learner --cases 0 --output reports/deadline-baseline.json
python run.py --lab ir-pass --implementation learner --cases 0 --output reports/ir-baseline.json
```

第一個會編譯成功，然後明確指出尚未實作排程器。第二個會保留原 IR，因此語意檢查通過、最佳化檢查失敗。兩者的 exit code 都是 **1**。完成任務後，所有必要檢查通過才回傳 **0**；工具鏈或建置錯誤回傳 **2**。

遇到建置錯誤，先看報告的 `build.output`；遇到結果錯誤，先看第一個失敗 check 對應的 `rawCases`。下一步修改各 lab 的 `learner.hpp`。

## 編譯器設定

已有 g++、clang++ 或 `cl` 在 PATH 時可直接執行。Windows 也會自動透過 `vswhere` 尋找已安裝的 Visual Studio C++ Tools，載入 `vcvars64.bat` 的子程序環境；系統的全域 PATH 不變。

第一次安裝 Windows 工具鏈時，使用 [Microsoft 官方 Build Tools 安裝說明](https://learn.microsoft.com/en-us/cpp/overview/acquire-msvc)，選取 **Desktop development with C++** 工作負載與 Windows SDK。安裝完成後重新執行上述命令。命令列環境的細節見 [Microsoft C++ command-line tools](https://learn.microsoft.com/en-us/cpp/build/building-on-the-command-line)。

也可指定現有編譯器。PowerShell：

```powershell
$env:CXX = 'C:\tools\llvm\bin\clang++.exe'
python run.py --lab ir-pass --implementation reference
```

多參數編譯命令使用 JSON argv；含空格的路徑會保留成單一參數：

```powershell
python run.py --lab ir-pass --implementation reference --compiler-argv '["C:/tools/zig/zig.exe", "c++"]'
```

`CXX` 也接受同樣的 JSON 陣列。`zig c++` 的用法見 [Zig 官方 C++ 範例](https://ziglang.org/download/0.11.0/release-notes.html#C-Compiler)。Linux／macOS 可將已安裝的 g++ 或 clang++ 放在 PATH，或設定 `CXX`。程式只使用 C++／Python 標準函式庫。

## Lab 1：priority inversion 是如何形成的？

### 先畫一條可驗算的時間線

固定案例包含三個任務：

| 任務 | Release | Base priority | 操作 | Absolute deadline |
| --- | ---: | ---: | --- | ---: |
| LOW | 0 | 1 | lock 0 → CPU 4 → unlock 0 → CPU 2 | 30 |
| HIGH | 1 | 3 | lock 0 → CPU 1 → unlock 0 | 5 |
| MED | 2 | 2 | CPU 6 | 20 |

數字越大越優先。HIGH 在 t=1 等待 LOW 的鎖；MED 在 t=2 到達。如果 LOW 仍停在 priority 1，MED 會插到 LOW 前面跑完六個 ticks，HIGH 要等到 t=11 才完成。開啟 inheritance 後，LOW 在持鎖且阻塞 HIGH 期間取得 priority 3，HIGH 在 t=5 完成，剛好達到期限。

先用自己的推導寫下 t=0…12 每個 tick 是誰在執行，再跑：

```sh
python run.py --lab deadline --implementation reference --fixture fixtures/priority-inversion.trace --inheritance both --output reports/deadline-reference.json
```

### 精確執行契約

- 單一 CPU，時間以整數 tick 表示；CPU burst 可在每個 tick 邊界被搶占。
- 就緒任務依 **有效優先權降冪 → release 升冪 → ID 字典順序** 選擇。相同優先權採這個固定規則。
- `C n` 使用 n 個 CPU ticks。`S n` 從當下休眠 n ticks，醒來重新就緒。
- `L k` 取得鎖 k；如果已被占有，呼叫者阻塞在這個操作，釋鎖後重新競爭。
- `U k` 釋放自己持有的鎖，喚醒該鎖的等待者。lock、unlock、sleep 設定都不消耗 CPU tick。
- inheritance 開啟時，阻塞者的有效優先權傳給持鎖者；有巢狀等待時會傳遞。每次鎖狀態改變後重新計算，沒有等待者的 donation 隨即消失。
- 當下沒有可執行任務、但有未來 release／wake 時，逐 tick 記錄 `IDLE`。只有互相等待、沒有未來可執行事件時，回報 `status: deadlock`，保留 `stoppedAt`、等待的 lock／owner、部分 timeline 與鎖事件。未完成任務的 `finish`／`miss` 為 null。這是合法 trace 的可比較結果；C++ 結果與 oracle 一致時，runner 評為 PASS 並照常寫出 JSON。
- `start` 是第一次被派送的時間，包含第一次嘗試鎖而阻塞的時刻。`finish` 是全部操作完成的時間。`finish > deadline` 才算 miss。

輸入第一行為 `任務數 inheritance`，後面每個任務一個 header 與指定數量的操作：

```text
3 1
LOW 0 1 30 4
L 0
C 4
U 0
C 2
HIGH 1 3 5 3
L 0
C 1
U 0
MED 2 2 20 1
C 6
```

模型容許 1–20 個任務、release 0–200、priority 1–99、每任務 1–40 個操作、單次 CPU／sleep 1–50 ticks、鎖 ID 0–3。deadline 是不早於 release 的絕對時間。重複 ID、無匹配 unlock、重複取得自己持有的鎖、未釋放的鎖與非正 duration 會被拒絕。

### 把 learner 分四步完成

1. 為每個任務保存目前操作、剩餘 CPU、狀態、wake、start、finish。先讓只有 `C`、`S` 的 `idle-and-wakeup` 與 `same-priority-tie` 通過。
2. 加入鎖 owner、等待者，讓 blocked 任務不進 ready 候選。CPU 用完一個 burst 後繼續處理零成本操作；只有執行 `C` 或 `IDLE` 才推進時鐘。
3. 每次派送前由 base priority 重新算有效優先權。建立「等待者 → owner」關係，把高值傳過去直到不再改變，再選 ready 任務。
4. `U` 之後再次計算。LOW 最後那段 CPU 應回到 priority 1，MED 應能先執行。檢查每個輸出 tick 的優先權，不只看最後 finish。

```sh
python run.py --lab deadline --implementation learner --seed 17 --cases 12 --output reports/deadline-17.json
python run.py --lab deadline --implementation learner --seed 101 --cases 12 --output reports/deadline-101.json
```

`oracle_deadline.py` 用 coroutine 操作流、事件日曆與 donation graph 求結果；C++ reference 使用狀態陣列和逐次 priority 傳遞。驗收逐項比較 task 結果與完整 CPU／idle timeline。

### 改條件，找出原先推論何時失效

複製 `fixtures/priority-inversion.trace` 為 `my-case.trace`，每輪只改一個條件：

| 變更 | 先寫下你的預測 | 重新檢查 |
| --- | --- | --- |
| MED 的 CPU 由 6 改 9 | HIGH 在 inheritance off 時多等多少？ | HIGH finish 與 miss |
| LOW 的持鎖 CPU 由 4 改 7 | inheritance on 是否仍能趕上原 deadline=5？ | 臨界區本身造成的等待 |
| LOW 的 unlock 後 CPU 增加 | HIGH 是否受影響？MED 何時開始？ | priority restoration |
| 所有 release 同時後移 3 | 應增加哪些 IDLE？deadline 是否也要後移？ | 絕對與相對時間 |
| 兩個 CPU 任務同 priority、同 release | 是否依 ID 穩定排序？ | 完整 timeline |

```sh
python run.py --lab deadline --implementation learner --fixture my-case.trace --inheritance both --output reports/deadline-changed.json
```

讀取實際 trace：

```python
import json
report = json.load(open("reports/deadline-changed.json", encoding="utf-8"))
for case in report["rawCases"]:
    print(case["name"])
    print(case["actual"]["tasks"])
    for tick in case["actual"]["timeline"]:
        print(tick["time"], tick["task"], tick["effectivePriority"])
    print(case["actual"]["events"])
```

交付自己的程式、兩個 seed 的報告、一份改條件的輸入，以及一段說明：哪個等待來自 critical section、哪個來自中優先任務、哪個修正改變了派送順序。

## Lab 2：刪掉不用的值，為什麼會改變程式？

### IR 與數值契約

這是一個單一基本區塊、按順序執行的 SSA IR。每個 ID 只定義一次，使用者必須出現在定義之後。記憶體有四個 signed 32-bit slots。

| 指令 | 意義 |
| --- | --- |
| `const d value` | 定義常數 d，value 在 signed 32-bit 範圍 |
| `add d a b`、`sub d a b`、`mul d a b` | 取 a、b 計算，結果以 modulo 2³² wrap，再解讀為 signed 32-bit |
| `div d a b` | 向 0 截斷的 signed division；除數 0 與 `INT_MIN / -1` 會 trap |
| `load d slot` | 讀當下的 memory slot，定義 d |
| `store slot a` | 把 a 寫入 slot，立即產生可見效果 |
| `emit a` | 在輸出串流加入 a 的值 |

trap 會停止後續指令；先前已發生的 store 與 emit 保留。語意等價比較 **emit 序列、最後記憶體、trap 類型**。C++ 折疊時先用較寬整數計算，再顯式 wrap；`model.hpp` 提供 `wrap()`。

輸入第一行是指令數，之後每行一條 IR。記憶體初值不傳給 C++ pass；oracle 會用同一份最佳化結果測試八組不同初值，包括零、負數與整數邊界。

### 需要親手驗算的反例

| 輸入 | 應保留的結果 | 容易出錯的改寫 |
| --- | --- | --- |
| `INT_MAX + 1`，再 emit | `-2147483648` | 用飽和加法或較寬整數結果代替 IR 的 wrap 語意 |
| `7 - 3` 與 `3 - 7` | `4` 與 `-4` | 把減法寫成加法，或交換左右運算元 |
| `INT_MIN - 1` 與 `INT_MAX - (-1)` | `INT_MAX` 與 `INT_MIN` | 漏掉減法 wrap，或誤用加法折疊 |
| load slot 0、slot 1，再相減 | 隨兩個初值與左右順序變化 | 把未知 load 當成常數，或對減法套用交換律 |
| 未被使用的 `7 / 0`，後面有 emit | 先 trap，後面 emit 不執行 | 把所有 unused arithmetic 都刪掉 |
| load slot 0 → store slot 0=9 → 再 load slot 0 | 前後 load 可讀到不同值 | 只因相同 slot 就重用舊 load |

固定輸入位於 `fixtures/wraparound.ir`、`fixtures/unused-trap.ir`、`fixtures/constant-and-alias.ir`。減法另有 `fixtures/sub-basic.ir`、`fixtures/sub-wrap.ir`、`fixtures/sub-memory.ir`；生成案例每筆都包含可觀察的常數減法、load 衍生減法，以及 add／mul／div 的混合鏈。先讀一份，再跑 reference 觀察最佳化後 IR：

```sh
python run.py --lab ir-pass --implementation reference --fixture fixtures/unused-trap.ir --output reports/ir-trap.json
```

### 用 struct 與 map 把一條 IR 讀成資料

`Instruction` 把一行程式拆成有名字的欄位。`sub 2 0 1` 的意思是「定義 ID 2，值為 ID 0 減 ID 1」：

```cpp
Instruction instruction;
instruction.op = "sub";
instruction.dst = 2;
instruction.a = 0;
instruction.b = 1;

std::map<int, std::int32_t> known;
known[0] = 7;
known[1] = 3;
if (known.count(instruction.a) && known.count(instruction.b)) {
    const auto left = known.at(instruction.a);
    const auto right = known.at(instruction.b);
    known[instruction.dst] = wrap(static_cast<std::int64_t>(left) - right);
}
```

這時 `known` 是 `{0:7, 1:3, 2:4}`。map 的 key 是 SSA ID，value 是已證明的常數值；讀取未知 ID 前先用 `count` 檢查。`known[id]` 在 key 不存在時會插入預設值，因此查值時可用 `at` 配合上述存在性檢查。`load 3 0` 會定義 ID 3，但 ID 3 的值要等執行時才從 memory slot 0 取得，這一步不加入 `known`。

### 手走一遍 known 與逆向 live

先用這七行當作自己的練習：

```text
7
const 0 7
const 1 3
sub 2 0 1
load 3 0
sub 4 3 2
emit 4
mul 5 0 1
```

第一輪由上往下走：

| 目前指令 | 判斷 | 處理後 known |
| --- | --- | --- |
| `const 0 7` | 加入 ID 0 的值 | `{0:7}` |
| `const 1 3` | 加入 ID 1 的值 | `{0:7, 1:3}` |
| `sub 2 0 1` | 兩個輸入都已知，改成 `const 2 4` | `{0:7, 1:3, 2:4}` |
| `load 3 0` | 值由執行時記憶體提供，保留 load | 不變 |
| `sub 4 3 2` | ID 3 未知，保留減法 | 不變 |
| `emit 4` | 保留輸出效果 | 不變 |
| `mul 5 0 1` | 改成 `const 5 21` | 加入 `5:21` |

第二輪由最後一行往回走。`std::set<int> live` 保存「後面仍需要哪些 ID」；保留一個定義時，先從 live 移除它定義的 ID，再加入它讀取的 IDs。

| 逆向讀到的指令 | 動作 | 處理後 live |
| --- | --- | --- |
| `const 5 21` | ID 5 沒有使用者，刪掉 | `{}` |
| `emit 4` | 有輸出效果，保留並標記輸入 4 | `{4}` |
| `sub 4 3 2` | 4 正被需要，保留；改追蹤 3、2 | `{2,3}` |
| `load 3 0` | 3 正被需要，保留；slot 是記憶體位置 | `{2}` |
| `const 2 4` | 2 正被需要，保留 | `{}` |
| `const 1 3` | 已經被折疊進 ID 2，刪掉 | `{}` |
| `const 0 7` | 已經被折疊進 ID 2，刪掉 | `{}` |

把保留的指令恢復原順序，得到 `const 2 4 → load 3 0 → sub 4 3 2 → emit 4`。若 memory slot 0 是 13，前後都輸出 9；換成 -5，前後都輸出 -9。這個例子從 7 條靜態 IR 指令降為 4 條，算術指令從 3 條降為 1 條，load 仍是一條。

再把最後一行改成 `div 5 0 3`，使用 memory slot 0 = 0 測試：先 emit -4，接著在除法停止。逆向 walk 要把這條可能 trap 的指令當成根，保留它與輸入，讓輸出前綴與記憶體效果維持相同。

### 實作順序

1. 從前往後維護「已知是常數的 SSA ID」。兩個輸入都是常數的 add/sub/mul 可折疊。div 要先處理兩種 trap 條件；會 trap 的運算留在原位置。
2. 從後往前建立 live IDs。store、emit，以及可能 trap 的 div 都是需要保留的根；保留一條指令時，把它使用的 IDs 加入 live。
3. 只保留 live 所需的純運算、const、load，最後恢復原執行順序。未知 load 的值不要填入 sample memory。
4. 再測整數邊界、store/load alias 與 trap 前已有副作用的案例。最佳化結果可以與 reference 長得不同，通過條件是語意相同且指定可最佳化案例確實減少指令。

```sh
python run.py --lab ir-pass --implementation learner --seed 17 --cases 12 --output reports/ir-17.json
python run.py --lab ir-pass --implementation learner --seed 101 --cases 12 --output reports/ir-101.json
```

查看原始輸入、最佳化 IR、計數和第一個記憶體情境：

```python
import json
report = json.load(open("reports/ir-17.json", encoding="utf-8"))
case = report["rawCases"][0]
print(case["input"])
print(case["optimizedIR"])
print(case["costBefore"], case["costAfter"])
print(case["observations"][0]["before"])
print(case["observations"][0]["after"])
```

`trace` 保存每條指令的值、當時記憶體、emit 前綴或 trap。把一個 unused add 改成 unused div、把除數改成 0、或在兩個 load 之間加入 store；修改第一行的指令數後，以 `--fixture my-program.ir` 重跑。交付至少一個「看似更短、實際改變可見結果」的反例和修正。

## 執行驗收與 mutation testing

```sh
python test_labs.py
```

測試會實際編譯兩個 starter 與 reference，使用不同 seed，並刻意建立錯誤版本：停用 priority donation、隱藏 deadlock 狀態、把 unused div 當純運算刪掉，以及將常數減法折疊誤寫成加法。每種錯誤都要被對應的 timeline、deadlock、trap 或 subtraction 語意檢查拒絕；減法 mutation 另以 seed 503 的 23 份生成 IR 驗證。

報告格式為 `native-systems-result` version 1，包含 `checks`、`metrics`、`rawCases`、編譯器與執行環境。`implementation` 明確保留 learner、reference 或 custom。自訂 header 可用 `--source path/to/header.hpp` 編譯；報告會標為 custom。

## 從模型進入實際硬體

這兩個 lab 的計數單位寫在 `measurement.kind`：排程使用 abstract CPU quantum。IR 的 `costBefore`／`costAfter`／`metrics.modelCost` 統計靜態 IR 指令數、算術指令數及 load／store 指令數，包含 trap 後尚未執行的程式行；彙總時每份 IR 計數一次。實際走到的指令與停止位置記在每組記憶體輸入的 `observations.before.trace`／`after.trace`。`measurement.targetHardware` 初值為 null，等待實測資料。

接到 RTOS、原生服務或編譯後程式時，另填這些欄位：

| 欄位 | 寫入的實測資訊 |
| --- | --- |
| device、operatingSystem | CPU／板子型號、核心數、OS／RTOS 版本 |
| compilerFlags | 編譯器版本、最佳化選項、目標架構 |
| timer、latencyUnit | 使用的 monotonic clock／cycle counter 與單位 |
| samples | 測量次數、warmup、負載與 CPU affinity 設定 |
| latencyP50、latencyP99 | 原始樣本計算出的分位數 |

保留原始 latency samples 與執行命令，再比較「模型預測會變快的部分」與「實測改變最多的部分」。若 IR memory operation 變少、實際時間卻增加，接著看生成機器碼、分支、register pressure 與 cache 行為。

## 接回教材與職務作品

| 接續方向 | 先備講義 | 將這次結果接成作品 |
| --- | --- | --- |
| Embedded／robotics／即時 runtime | [DSA：資料與執行順序](https://susuky.github.io/data-structures-algorithms-notes/#chapter-23)、[SD：資源隔離](https://susuky.github.io/system-design-notes/#chapter-13) | 為控制迴圈與遙測寫出 blocking bound、deadline policy、錯誤 trace 與優先權修正；再接實際平台量測。 |
| Compiler／ML runtime／效能工程 | [DSA：正確性與工作量](https://susuky.github.io/data-structures-algorithms-notes/#chapter-01)、[DSA：AI 演算法](https://susuky.github.io/data-structures-algorithms-notes/#chapter-25)、[SD：推論成本](https://susuky.github.io/system-design-notes/#chapter-19) | 交付一個可重跑 pass、語意反例、前後 IR、成本計數，以及下一個需要在機器碼量測的假說。 |
| Senior／Staff 技術評審 | [SD：端到端設計](https://susuky.github.io/system-design-notes/#chapter-24) | 解釋假設、可觀察效果、測量單位、邊界條件與 rollout 門檻；讓另一位工程師只拿檔案就能重現決策。 |

隔七天換 seed，先不看 reference，重新解釋一條 donation 傳遞和一個 trap 反例，再提交新 trace。把首次推導、修正原因與新條件下的結果放在一起，能看出自己的判斷如何改變。

### 重現兩鎖互等

```sh
python run.py --lab deadline --implementation reference --fixture fixtures/two-lock-deadlock.trace --inheritance both --output reports/deadlock.json
```

A 持有 lock 0，B 持有 lock 1；兩者於 t=4 互相等待：t=0 執行 A，t=1 由較高優先的 B 執行；B 在 t=2 阻塞後，A 才執行 `S 2`，因此 t=2、t=3 都是 IDLE，A 在 t=4 醒來形成循環等待。報告應保留 A → lock 1 → B 與 B → lock 0 → A，以及 A、B、IDLE、IDLE 四個 ticks。把 B 改成先取得 lock 0 再取得 lock 1，重跑並解釋一致鎖順序如何解除循環等待。

