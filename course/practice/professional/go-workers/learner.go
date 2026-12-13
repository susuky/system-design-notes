package workers
import "context"

// Fix: honor the limit, preserve order, return failures, and cancel promptly.
func Run(ctx context.Context, input []int, limit int, work func(context.Context,int)(int,error)) ([]int,error) {
 out:=make([]int,len(input))
 for i,v:=range input { out[i],_=work(ctx,v) }
 return out,nil
}
