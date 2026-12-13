"""Implement a row-wise GPU softmax. gpu_benchmark.py checks strided and tail shapes."""
def softmax(x):
    raise NotImplementedError("Write a fused row kernel with masked loads/stores and stable FP32 reduction.")
