"""Copy softmax_starter.cu to softmax_learner.cu, then edit the CUDA C implementation."""
from kernel_cuda import run_kernel

def softmax(x):
    return run_kernel(x,"softmax_learner.cu")
