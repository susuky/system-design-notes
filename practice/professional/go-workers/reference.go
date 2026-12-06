package workers

import (
 "context"
 "errors"
 "sync"
)

// Run preserves input order. work must observe ctx for prompt cancellation.
func Run(parent context.Context, input []int, limit int, work func(context.Context,int)(int,error)) ([]int,error) {
 if limit < 1 { return nil, errors.New("limit must be positive") }
 ctx, cancel := context.WithCancel(parent); defer cancel()
 output := make([]int,len(input))
 jobs := make(chan int)
 var wg sync.WaitGroup
 var once sync.Once
 var first error
 fail := func(err error) { once.Do(func(){first=err;cancel()}) }
 if limit > len(input) {limit=len(input)}
 for w:=0;w<limit;w++ {wg.Add(1);go func(){defer wg.Done();for {select {case <-ctx.Done():return;case i,ok:=<-jobs:if !ok{return};if ctx.Err()!=nil{return};value,err:=work(ctx,input[i]);if err!=nil{fail(err);return};output[i]=value}}}()}
 sendLoop: for i:=range input {select {case <-ctx.Done():break sendLoop;case jobs<-i:}}
 close(jobs);wg.Wait()
 if first!=nil {return nil,first}
 if err:=parent.Err();err!=nil{return nil,err}
 return output,nil
}
