package main

import (
    "context"
    "fmt"
    "os"
    "time"
)

func exercise() bool {
    jobs := []int{7, 9}
    alias := jobs
    copied := append([]int(nil), jobs...)
    alias[0] = 8
    ctx, cancel := context.WithCancel(context.Background())
    defer cancel()
    done := make(chan struct{})
    go func() {
        defer close(done)
        <-ctx.Done()
    }()
    cancel() // First exercise: remove this line, predict cancellation check failure, then restore it.
    finished := false
    select {
    case <-done:
        finished = true
    case <-time.After(time.Second):
    }
    fmt.Printf("original=%d copy=%d finished=%t\n", jobs[0], copied[0], finished)
    checks := []struct{name string; passed bool}{
        {"slice-alias", jobs[0] == 8},
        {"slice-copy", copied[0] == 7},
        {"cancellation", finished},
    }
    all := true
    for _, check := range checks {
        label := "PASS"
        if !check.passed { label = "FAIL"; all = false }
        fmt.Println(label, check.name)
    }
    return all
}
func main() { if !exercise() { os.Exit(1) } }
