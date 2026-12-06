#pragma once
#include <cuda_runtime.h>
// One block reference: correctness first, then replace with multi-block reduction.
__global__ void reduce_kernel(const float* input, float* output, size_t n) {
  __shared__ float partial[256];
  float sum = 0;
  for (size_t i=threadIdx.x; i<n; i+=blockDim.x) sum += input[i];
  partial[threadIdx.x] = sum;
  __syncthreads();
  for (unsigned stride=blockDim.x/2; stride; stride/=2) {
    if (threadIdx.x < stride) partial[threadIdx.x] += partial[threadIdx.x+stride];
    __syncthreads();
  }
  if (threadIdx.x==0) *output=partial[0];
}
