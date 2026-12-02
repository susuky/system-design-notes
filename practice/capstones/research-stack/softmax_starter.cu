// Replace this deliberately incorrect copy kernel with stable, row-wise softmax.
// Launch contract: 256 threads; 1024 shared bytes; float32; 1..4096 columns.
extern "C" __global__
void row_softmax(const float* input, float* output, int columns,
                 long long row_stride, long long col_stride) {
    int row = blockIdx.x;
    for (int column = threadIdx.x; column < columns; column += blockDim.x)
        output[row * columns + column] = input[row * row_stride + column * col_stride];
}
