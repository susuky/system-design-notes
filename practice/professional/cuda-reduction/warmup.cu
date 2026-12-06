#include <cuda_runtime.h>
#include <cstdlib>
#include <iostream>
#include <stdexcept>
#include <vector>

void check(cudaError_t code) {
    if (code != cudaSuccess) throw std::runtime_error(cudaGetErrorString(code));
}
__global__ void increment(float* values, int n) {
    const int i = blockIdx.x * blockDim.x + threadIdx.x;
    if (i < n) values[i] += 1.0f;
}
int main(int argc, char** argv) {
    const int n = argc > 1 ? std::atoi(argv[1]) : 5;
    if (n < 1 || n > 4096) { std::cerr << "size must be 1..4096\n"; return 2; }
    try {
        std::vector<float> host(n);
        for (int i=0; i<n; ++i) host[i] = static_cast<float>(i);
        float* device = nullptr;
        check(cudaMalloc(&device, n * sizeof(float)));
        check(cudaMemcpy(device, host.data(), n * sizeof(float), cudaMemcpyHostToDevice));
        // First exercise: run --size 37, then change 1 to (n + 31) / 32.
        increment<<<1, 32>>>(device, n);
        check(cudaGetLastError());
        check(cudaDeviceSynchronize());
        check(cudaMemcpy(host.data(), device, n * sizeof(float), cudaMemcpyDeviceToHost));
        check(cudaFree(device));
        int correct = 0;
        for (int i=0; i<n; ++i) if (host[i] == static_cast<float>(i+1)) ++correct;
        std::cout << "updated=" << correct << '/' << n << " first=" << host[0] << " last=" << host.back() << '\n';
        std::cout << (correct == n ? "PASS" : "FAIL") << " launch-coverage\n";
        return correct == n ? 0 : 1;
    } catch (const std::exception& error) {
        std::cerr << error.what() << '\n';
        return 2;
    }
}
