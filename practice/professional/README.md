# 跨語言系統實作

把這四個小實作當成同一個任務服務的元件。先以固定輸入守住契約，再加入負載、取消與故障。`learner` 是可以執行、刻意含有錯誤的起始實作；`reference` 供做完後對照。每次執行都會保留實際逐項結果；只有 learner 報告能附到課程的作品版本。

## 從 Python 起步：先做語言橋接

課程的四個原生 stage 都有可離線閱讀的橋接：必要語法與生命週期、走讀、預測、改一行後重跑。從各目錄的 `warmup.cpp`、`warmup.rs`、`warmup.go` 或 `warmup.cu` 開始，在本目錄執行：

```sh
python warmup.py --lab cpp-ring
python warmup.py --lab rust-lease
python warmup.py --lab go-workers
python warmup.py --lab cuda-reduction
```

完整任務與預期輸出見 [原生語言橋接](LANGUAGE-BRIDGES.md)，或課程「專業實戰」相應階段的「從語言橋接開始」。暖身只在終端機輸出結果；正式作品使用 `run.py --implementation learner` 報告。

Windows 的 C++ / CUDA / Rust MSVC target 從 Visual Studio 的 x64 Native Tools Command Prompt 啟動。Go 暖身只需要 Go；正式 `go test -race` 另需啟用 cgo 與相容 MinGW-w64 GCC（含 mingw-w64 runtime v8+），Visual Studio 的 cl 不適用。可用 `gcc --print-file-name libsynchronization.a` 檢查：應印出檔案完整路徑。[Go 官方先備](https://go.dev/doc/articles/race_detector#Requirements)

## 執行

需要 Python 3.10+ 與所選語言的編譯器。在本目錄執行：

```sh
python run.py --lab cpp-ring --implementation learner --output reports/cpp.json
python run.py --lab rust-lease --implementation learner --output reports/rust.json
python run.py --lab go-workers --implementation learner --output reports/go.json
python run.py --lab cuda-reduction --implementation learner --output reports/cuda.json
```

退出碼 `0` 表示所有檢查完成並通過；`1` 表示測試失敗；`2` 表示編譯器、建置或硬體條件尚未滿足。報告會列出實際執行指令、環境、逐項結果與原始輸出。CUDA 裝置錯誤會留下執行失敗。課程中的「專業實戰」先送出本版作品，再附上相符的報告。

| 實作 | 編輯 | 工具鏈 | 對應階段 |
|---|---|---|---|
| C++ ring buffer | `cpp-ring/learner.hpp` | g++ / clang++（C++17），或 Visual Studio Developer Command Prompt 中的 cl | 軟體工程 → 有界佇列 |
| Rust lease | `rust-lease/learner.rs` | rustc，edition 2021 | 軟體工程 → 租約與過期持有者 |
| Go worker pool | `go-workers/learner.go` | Go 1.20+；race detector 需要支援的 C toolchain | 軟體工程 → 取消、重試與並行 |
| CUDA reduction | `cuda-reduction/learner.cuh` | CUDA nvcc、相容 host compiler 與 NVIDIA GPU | ML 系統 → CUDA |

編譯器安裝文件：[C++ / Visual Studio](https://learn.microsoft.com/cpp/build/building-on-the-command-line)、[Rust](https://www.rust-lang.org/tools/install)、[Go](https://go.dev/doc/install)、[CUDA](https://docs.nvidia.com/cuda/cuda-installation-guide-microsoft-windows/)。Windows 使用 Visual Studio 的 Developer Command Prompt 可載入 MSVC 所需的 PATH、INCLUDE 與 LIB。

要查看 reference 的行為，把指令中的 `learner` 改成 `reference`。瀏覽器保留兩者不同的執行來源，reference 結果供對照使用。

## 1. C++：固定容量與 FIFO

`Ring(capacity)` 的容量必須為正。`push(value)` 在佇列已滿時回傳 false，且原有內容不變；`pop()` 在空佇列回傳 `std::nullopt`。`size()` 是目前元素數，`storage_slots()` 是實際配置的槽位數。每個操作應為 O(1)，配置的槽位維持在 capacity 以內；本練習由呼叫端提供同步。

測試包含容量 1、繞回、固定 seed 的 100,000 次 oracle 比對與 100,000 次容量檢查。先畫出 head、size 與下一個寫入位置，再修起始版本的「滿了仍寫入」與「每次出列搬動全部元素」。完成後自行將 capacity 拉高 10 倍，對照每操作耗時並附原始測量。評審再換一個未見容量與序列。

英文答辯：**What invariant lets a failed push leave the queue unchanged?**

## 2. Rust：lease 到期、fencing 與冪等確認

`acquire(now, ttl)` 回傳有效且單調增加的 token。當 `now < expires`，同一工作仍被持有；在 `now == expires` 就能重新取得。`ack(token, now)` 只接受目前有效持有者；同一個已成功確認的 token 再次確認仍回傳 true。工作完成後不再發新 token。負時間、非正 TTL 與時間加法溢位回傳錯誤。

時間由呼叫端注入，測試可直接走到到期邊界。挑戰交錯：worker A 取得 token → A 暫停 → lease 到期 → B 取得新 token → A 回來 ack → B ack。將這條時間線逐步寫入報告。若服務還有外部副作用，接著為接收副作用的儲存端設計 fencing 契約，連到既有 reliable-worker 專題完成交易原子性。

英文答辯：**Where must fencing be enforced if the work writes to another service?**

## 3. Go：有限並行與取消

`Run(ctx, input, limit, work)` 使用最多 limit 個 worker，保留輸入順序，每個輸入只執行一次。錯誤會取消其他 worker，且 Run 回傳前 worker 全部結束。`work` 應觀察傳入的 context；`limit < 1` 回傳錯誤。

測試以 barrier 驗證三個可用 worker 真正並行，不用毫秒吞吐量猜測；1000 筆輸入檢查次序與執行次數；取消測試確保工作回收；錯誤測試保留原始失敗；整份測試以 `go test -race` 執行。自訂的 work 若永遠阻塞且不觀察 context，請在作品中指出呼叫端的期限與中止策略。

英文答辯：**Who closes the channel, and how do you know no goroutine can still send to it?**

## 4. CUDA：正確性先行的 reduction

目前 host harness 固定以一個 256-thread block 呼叫 `reduce_kernel`。每個 thread 可用 grid-stride 方式讀取多個元素，再以共享記憶體歸約。輸入含空陣列、非二次方長度、負值與混合量級；oracle 用 CPU double 加總，容許誤差為 `1e-4 + 2e-5 × sum(abs(x))`。

報告中的 `kernel_ms` 是 5 次 warm-up 後，25 次 kernel 的平均 GPU event 耗時；`effective_GBps` 以輸入位元組數除以 kernel 耗時計算，未含 host/device transfer。這兩個數字是實測值，並未宣告某個 GPU 上的速度門檻。

完成數值測試後，把工作擴展到多 block、第二階段歸約或 CUB 對照；同步修改 host harness，保留相同輸入與容許誤差，至少跑五輪，回報中位數與範圍。用 Nsight 指出 memory access、occupancy 或 launch overhead 的哪一項限制你的程式。參考 [NVIDIA CUDA Best Practices](https://docs.nvidia.com/cuda/cuda-c-best-practices-guide/) 的有效頻寬、coalescing 與量測方法。

英文答辯：**What changes when the input grows beyond one block's useful parallelism?**

## 延伸到同一個服務

把 ring buffer 當入站容量界限，lease 當工作所有權，worker pool 當執行資源，CUDA 當一種工作負載。沿用課內 reliable-worker 與 production-service 的持久化、故障與觀測工具。每週只選一個改變：流量上升、租戶偏斜、取消、故障或成本限制。每次保留前版作品，寫出新要求如何改變你的設計與驗收結果。

同儕審查要改變一個未見條件，再觀察作者能否預測結果、修正與重跑。最後把最小重現或改善提交到實際使用的開源專案，保留 issue/PR 討論與採用情況。
