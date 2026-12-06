package workers
import (
 "context"
 "errors"
 "sync/atomic"
 "testing"
 "time"
)
func TestBoundedConcurrency(t *testing.T) {
 var active,peak atomic.Int32
 start:=make(chan struct{})
 done:=make(chan error,1)
 go func(){_,e:=Run(context.Background(),[]int{1,2,3,4,5,6,7,8},3,func(ctx context.Context,v int)(int,error){n:=active.Add(1);defer active.Add(-1);for old:=peak.Load();n>old&&!peak.CompareAndSwap(old,n);old=peak.Load(){};select{case <-start:return v,nil;case <-ctx.Done():return 0,ctx.Err()}});done<-e}()
 deadline:=time.After(2*time.Second)
 for peak.Load()<3 {select{case <-deadline:close(start);<-done;t.Fatal("did not use three available workers");default:time.Sleep(time.Millisecond)}}
 close(start);if e:=<-done;e!=nil{t.Fatal(e)};if peak.Load()>3||active.Load()!=0{t.Fatal("worker bound or cleanup violated",peak.Load(),active.Load())}
}
func TestExactlyOnceInput(t *testing.T){counts:=make([]atomic.Int32,1000);input:=make([]int,1000);for i:=range input{input[i]=i};out,e:=Run(context.Background(),input,7,func(_ context.Context,v int)(int,error){counts[v].Add(1);return v*v,nil});if e!=nil{t.Fatal(e)};for i:=range input{if counts[i].Load()!=1||out[i]!=i*i{t.Fatal(i)}};if _,e=Run(context.Background(),nil,0,func(context.Context,int)(int,error){return 0,nil});e==nil{t.Fatal("invalid limit accepted")}}
func TestCancellation(t *testing.T){ctx,cancel:=context.WithCancel(context.Background());started:=make(chan struct{},3);done:=make(chan error,1);var active atomic.Int32;go func(){_,e:=Run(ctx,[]int{1,2,3,4,5,6},3,func(c context.Context,v int)(int,error){active.Add(1);defer active.Add(-1);select{case started<-struct{}{}:default:};<-c.Done();return 0,c.Err()});done<-e}();select{case <-started:case <-time.After(2*time.Second):t.Fatal("no worker started")};cancel();select{case e:=<-done:if !errors.Is(e,context.Canceled){t.Fatal(e)};if active.Load()!=0{t.Fatal("leaked worker")};case <-time.After(2*time.Second):t.Fatal("cancellation stalled")}}
func TestWorkerError(t *testing.T){sentinel:=errors.New("worker failed");_,e:=Run(context.Background(),[]int{1,2,3,4},2,func(c context.Context,v int)(int,error){if v==1{return 0,sentinel};select{case <-c.Done():return 0,c.Err();case <-time.After(10*time.Millisecond):return v,nil}});if !errors.Is(e,sentinel){t.Fatal("original failure not returned",e)}}
