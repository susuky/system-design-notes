#pragma once
#include <cuda_runtime.h>
// Repair boundary handling and reduction before tuning performance.
__global__ void reduce_kernel(const float* input, float* output, size_t n) {
  if (threadIdx.x==0) *output=n?input[0]:0;
}
