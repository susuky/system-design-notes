extern "C" __global__
void row_softmax(const float* input, float* output, int columns,
                 long long row_stride, long long col_stride) {
    const int lane = threadIdx.x;
    const int row = blockIdx.x;
    extern __shared__ float reduction[];
    float values[16];
    float maximum = -1.0f / 0.0f;
    #pragma unroll
    for (int i = 0; i < 16; ++i) {
        int column = lane + i * 256;
        values[i] = column < columns ? input[row * row_stride + column * col_stride] : -1.0f / 0.0f;
        maximum = fmaxf(maximum, values[i]);
    }
    reduction[lane] = maximum;
    __syncthreads();
    for (int stride = 128; stride > 0; stride /= 2) {
        if (lane < stride) reduction[lane] = fmaxf(reduction[lane], reduction[lane + stride]);
        __syncthreads();
    }
    maximum = reduction[0];
    __syncthreads();
    float total = 0.0f;
    #pragma unroll
    for (int i = 0; i < 16; ++i) {
        values[i] = expf(values[i] - maximum);
        total += values[i];
    }
    reduction[lane] = total;
    __syncthreads();
    for (int stride = 128; stride > 0; stride /= 2) {
        if (lane < stride) reduction[lane] += reduction[lane + stride];
        __syncthreads();
    }
    float denominator = reduction[0];
    #pragma unroll
    for (int i = 0; i < 16; ++i) {
        int column = lane + i * 256;
        if (column < columns) output[row * columns + column] = values[i] / denominator;
    }
}
