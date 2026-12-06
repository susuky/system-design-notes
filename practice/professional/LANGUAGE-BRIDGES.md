# Python 起步的原生語言橋接

先下載原生實作並解壓縮。以下指令都在有 `warmup.py` 與 `run.py` 的目錄執行；保留四個 lab 子資料夾。暖身輸出留在終端機，正式作品的通過狀態由 learner lab 報告與評審決定。

每個原生階段的主入口也內建同一份橋接，手機與單檔離線版可直接閱讀。

## 從 Python list 到 C++ 值、參照與 optional

能用 Python 寫函式、操作 list，並追蹤函式是否改到呼叫端資料，就可以從這裡開始。

下載並解壓原生實作，在有 warmup.py 與 run.py 的資料夾開終端機。需要 Python 3.10+ 與 C++17 編譯器。Windows 先開 Visual Studio 的 x64 Native Tools Command Prompt，再切到這個資料夾；Linux/macOS 可使用 g++ 或 clang++。

### 語法與生命週期對照

| Python 起點 | 原生語法 | 這次要看懂的行為 |
|---|---|---|
| b = a 通常仍指向同一個 list | std::vector<int> b = a | vector 會複製元素；b.push_back() 不會改到 a。 |
| 函式可原地修改傳入的 list | std::vector<int>& values | & 是參照，函式改到呼叫端容器；去掉 & 會收到一份複本。 |
| 可能回傳 None | std::optional<int> / std::nullopt | 先測有沒有值，再以 *value 取出；空佇列有明確表示。 |
| list 的生命週期由物件參照管理 | 區域 vector 在作用域結束時析構 | 容器負責自己的配置；不要回傳已離開作用域的區域變數參照。 |

### 走讀並預測

```cpp
std::vector<int> jobs{7, 9};
auto copied = jobs;
copied.push_back(11);
auto taken = take_front(jobs); // 參數是 vector<int>&
```

taken、jobs.size()、copied.size() 各是多少？若 take_front 的參數去掉 &，哪個結果會改變？

對照：目前依序是 7、1、3。去掉 & 後，take_front 只刪除複本的第一個元素，jobs.size() 會留在 2。

從 `cpp-ring/warmup.cpp` 開始。

```sh
python warmup.py --lab cpp-ring
```

預期輸出：

```text
taken=7 remaining=1 copied=3 missing=1
PASS vector-copy
PASS reference-mutation
PASS optional-empty
```

### 做一個改動，再檢查

1. 先寫下預測，再開 cpp-ring/warmup.cpp，找出 take_front 的參數與 erase 那一行。執行暖身，對照三項輸出。

2. 把 std::vector<int>& values 改成 std::vector<int> values，再跑同一指令。預期 remaining=2，FAIL reference-mutation，退出碼 1。

3. 補回 &，確認三項 PASS。接著指出 erase(begin()) 為何要搬移後續元素，這會成為正式 ring buffer 要改掉的成本。

### 進入正式 lab

你能在執行前判斷複本與參照的差異、正確處理空 optional，並指出 erase 的線性成本時，開始正式實作。

編輯 `cpp-ring/learner.hpp`：

```sh
python run.py --lab cpp-ring --implementation learner --output reports/cpp.json
```

起始版會在 capacity-one、wraparound、randomized、bounded-growth 失敗；先修「滿了仍接受寫入」，再改為固定容量的 head/size 索引。

[一手文件：C++ 值與參照](https://learn.microsoft.com/cpp/cpp/references-cpp)

## 從 Python 物件參照到 Rust ownership、借用與 Result

先能追蹤一個函式的輸入、回傳值與狀態修改。這個暖身只使用 Vec、借用、Option 和 Result。

在有 warmup.py 與 run.py 的資料夾執行。需要 Python 3.10+、rustc（edition 2021）及對應平台 linker。Windows 的 MSVC target 使用 Visual Studio C++ Build Tools；開 x64 Native Tools Command Prompt 後執行。

### 語法與生命週期對照

| Python 起點 | 原生語法 | 這次要看懂的行為 |
|---|---|---|
| 函式拿到物件參照，呼叫後仍可使用變數 | consume(values: Vec<i32>) | Vec 的 ownership 移入函式；呼叫端之後再用原變數會編譯失敗。 |
| 只讀取 list | inspect(values: &[i32]) | & 借用資料，不接走 ownership；函式結束後呼叫端繼續使用。 |
| 直接改變可變物件 | &mut usize / let mut | mut 宣告可修改；&mut 借用修改權，*value 操作被借用的數值。 |
| None 或拋出例外 | Option<T> / Result<T, E> | Option 表示可能沒有持有者；Result 區分合法結果與輸入錯誤。正式 acquire 回傳 Result<Option<u64>, ...>。 |

### 走讀並預測

```rust
let jobs = vec![7, 9];
let borrowed = inspect(&jobs); // 借用
let moved = consume(jobs);    // 移交 ownership
// println!("{}", jobs.len()); // 這行會發生什麼事？
```

inspect 之後還能使用 jobs 嗎？consume 之後呢？deadline(i64::MAX, 1) 應回傳數字還是錯誤？

對照：inspect 借用，所以之後能繼續用 jobs；consume 接走 Vec，之後再用會得到 E0382。checked_add 遇到溢位回傳 None，暖身把它轉成 Err。

從 `rust-lease/warmup.rs` 開始。

```sh
python warmup.py --lab rust-lease
```

預期輸出：

```text
borrowed=2 moved=2 completed=1 no_owner=true
PASS borrow
PASS move
PASS mutable-borrow
PASS option-result
```

### 做一個改動，再檢查

1. 先預測，再開 rust-lease/warmup.rs。沿著 inspect、consume、increment、deadline 走讀一次，執行暖身對照輸出。

2. 在 consume(jobs) 後加入 println!("{}", jobs.len());。重跑應在編譯階段得到 E0382，而不是執行到一半才出錯。

3. 若函式只需要讀長度，把 consume 的參數改為 &[i32]、呼叫改為 consume(&jobs)。保留新增的 println!，重跑應能編譯且四項 PASS。

### 進入正式 lab

你能選擇移交或借用，說明 None 與 Err 的差異，並從測試追出一次狀態變更時，開始 lease 實作。

編輯 `rust-lease/learner.rs`：

```sh
python run.py --lab rust-lease --implementation learner --output reports/rust.json
```

先讓 exclusive 拒絕尚未到期的第二個持有者；再依 expiry、fencing、idempotent-ack、invalid-time 的失敗順序補狀態與邊界。

[一手文件：Rust ownership 與借用](https://doc.rust-lang.org/book/ch04-02-references-and-borrowing.html)

## 從 Python list 與工作取消到 Go slice、goroutine、channel

先能讀懂 Python 函式回傳值、list 別名與一個等待中的工作。暖身先做一次取消，再擴展成有限 worker。

在有 warmup.py 與 run.py 的資料夾執行。暖身需要 Python 3.10+ 與 Go 1.20+。正式 lab 使用 go test -race；Windows 另需啟用 cgo 及相容的 MinGW-w64 GCC（含 mingw-w64 runtime v8+）。Visual Studio 的 cl 不能充當 Go 的 GCC。

### 語法與生命週期對照

| Python 起點 | 原生語法 | 這次要看懂的行為 |
|---|---|---|
| alias = jobs 共用 list | alias := jobs（[]int slice） | slice 保存底層陣列的位置、長度與容量；這裡修改 alias[0] 會改到 jobs[0]。 |
| copied = jobs.copy() | append([]int(nil), jobs...) | 建立另一份元素；暖身用修改一邊來檢查是否真正分離。 |
| 啟動背景工作並等待結果 | go func() / chan / <-done | go 啟動 goroutine；channel 傳遞事件，接收端可等待它被關閉。 |
| 取消訊號與 finally 清理 | ctx.Done() / cancel() / defer | cancel 關閉取消訊號；工作自己觀察訊號並結束，defer 在函式退出時執行。 |

### 走讀並預測

```go
jobs := []int{7, 9}
alias := jobs
copied := append([]int(nil), jobs...)
alias[0] = 8
// 背景 goroutine 等待 <-ctx.Done()
cancel()
<-done // 等待它真正結束
```

jobs[0] 和 copied[0] 各是多少？若少了 cancel()，等待 ctx.Done() 的 goroutine 何時結束？

對照：jobs[0] 是 8，copied[0] 是 7。沒有取消或其他結束條件時，goroutine 會繼續等；暖身一秒後會報 FAIL cancellation。

從 `go-workers/warmup.go` 開始。

```sh
python warmup.py --lab go-workers
```

預期輸出：

```text
original=8 copy=7 finished=true
PASS slice-alias
PASS slice-copy
PASS cancellation
```

### 做一個改動，再檢查

1. 先預測，再開 go-workers/warmup.go，沿著 slice 別名、啟動 goroutine、cancel、關閉 done 的順序走讀，執行暖身。

2. 移除帶有 First exercise 註解的 cancel() 那一行，保留 defer cancel()。重跑預期 finished=false、FAIL cancellation，退出碼 1。

3. 補回 cancel()，確認三項 PASS。解釋為什麼 Run 必須等待 worker 結束後才回傳，而不是送出取消訊號就立刻返回。

### 進入正式 lab

你能分辨 slice 別名與複本，畫出取消訊號到 goroutine 結束的順序，並辨認函式回傳的 error 時，開始 worker pool。

編輯 `go-workers/learner.go`：

```sh
python run.py --lab go-workers --implementation learner --output reports/go.json
```

先讓有限 worker 真正並行且不超過 limit，再修錯誤與取消傳遞。正式驗收會跑 -race；工具鏈未就緒時先完成 C 編譯器設定，報告不會標示通過。

[一手文件：Go race detector 先備](https://go.dev/doc/articles/race_detector)

## 從 Python 陣列迴圈到 CUDA thread 索引與記憶體搬移

先完成 C++ 的值與參照暖身，並能手算一維陣列索引。這裡先讓每個元素加一，再進入 reduction。

在有 warmup.py 與 run.py 的資料夾執行。需要 Python 3.10+、NVIDIA GPU、驅動、CUDA nvcc 與相容 C++ host compiler。Windows 從 Visual Studio 的 x64 Native Tools Command Prompt 開始，確認 nvcc 在 PATH。

### 語法與生命週期對照

| Python 起點 | 原生語法 | 這次要看懂的行為 |
|---|---|---|
| for i in range(n) | blockIdx.x * blockDim.x + threadIdx.x | 每個 GPU thread 算自己的索引；啟動多少 thread 決定覆蓋範圍。 |
| 一般函式呼叫 | kernel<<<blocks, threads>>>(...) | 指定 grid 與 block，再由 GPU 執行 __global__ 函式。 |
| 在 CPU 直接讀寫陣列 | cudaMalloc / cudaMemcpy / cudaFree | 暖身分開配置 host 與 device 資料；明確搬入、搬回，再釋放 device 配置。 |
| 迴圈自然停在 n | if (i < n) + 同步 | 多餘 thread 先檢查界限；cudaDeviceSynchronize 後才檢查這次 kernel 的完成結果。 |

### 走讀並預測

```cpp
__global__ void increment(float* values, int n) {
  int i = blockIdx.x * blockDim.x + threadIdx.x;
  if (i < n) values[i] += 1.0f;
}
increment<<<1, 32>>>(device, n);
```

n=5 時會更新幾個值？把輸入改成 n=37、仍啟動一個 32-thread block，最後五個元素會怎樣？

對照：n=5 時全部更新，其餘 thread 被 i<n 擋下。n=37 時只更新前 32 個；最後五個沒有對應 thread，檢查會顯示 updated=32/37。

從 `cuda-reduction/warmup.cu` 開始。

```sh
python warmup.py --lab cuda-reduction
```

預期輸出：

```text
updated=5/5 first=1 last=5
PASS launch-coverage
```

### 做一個改動，再檢查

1. 先預測，再開 cuda-reduction/warmup.cu，依序找到 host 初始化、H2D 複製、kernel、同步、D2H 複製。執行預設暖身。

2. 執行 python warmup.py --lab cuda-reduction --size 37。預期 updated=32/37、FAIL launch-coverage，退出碼 1。

3. 把 increment<<<1, 32>>> 改成 increment<<<(n + 31) / 32, 32>>>。重跑預設與 --size 37，兩者都應 PASS，後者為 updated=37/37 first=1 last=37。

### 進入正式 lab

你能推算 thread 覆蓋、說出 i<n 的用途，並追蹤 host/device 資料何時一致時，開始正式 reduction；正式 harness 的一個 block 必須以迴圈處理多個元素。

編輯 `cuda-reduction/learner.cuh`：

```sh
python run.py --lab cuda-reduction --implementation learner --output reports/cuda.json
```

起始版只讀第一個元素。先通過 odd-length、negative、mixed-scale 與 repeatability，再用相同輸入測量效能。

[一手文件：CUDA Programming Guide](https://docs.nvidia.com/cuda/cuda-programming-guide/)
