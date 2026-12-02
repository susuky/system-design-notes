"""One GPU program per row, strided reads, FP32 reduction, masked non-power-of-two tails."""
import torch
import triton
import triton.language as tl

@triton.jit
def _row_kernel(source,target,columns:tl.constexpr,row_stride:tl.constexpr,col_stride:tl.constexpr,BLOCK:tl.constexpr):
    row=tl.program_id(0)
    col=tl.arange(0,BLOCK)
    values=tl.load(source+row*row_stride+col*col_stride,col<columns,other=-float("inf")).to(tl.float32)
    shifted=values-tl.max(values,axis=0)
    numerator=tl.exp(shifted)
    probabilities=numerator/tl.sum(numerator,axis=0)
    tl.store(target+row*columns+col,probabilities,col<columns)

def softmax(x):
    rows,columns=x.shape
    out=torch.empty((rows,columns),device=x.device,dtype=x.dtype)
    _row_kernel[(rows,)](x,out,columns,x.stride(0),x.stride(1),triton.next_power_of_2(columns),num_warps=4)
    return out
