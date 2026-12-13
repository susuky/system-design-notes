"""Run on an actual CUDA device; the intentionally wrong starter must fail numerically."""
import unittest
import torch
from kernel_cuda import run_kernel

class CudaKernelTests(unittest.TestCase):
    def test_reference_shapes_strides_and_values(self):
        torch.manual_seed(23)
        for columns in (1,31,129,1003,4096):
            for scale in (0.,1.,100.):
                x=torch.randn(7,columns*2,device="cuda").mul_(scale)[:,::2]
                self.assertEqual(x.stride(-1),2)
                self.assertFalse(x.is_contiguous())
                actual=run_kernel(x,"softmax_reference.cu")
                torch.testing.assert_close(actual,x.softmax(dim=-1),atol=3e-6,rtol=2e-5)
                torch.testing.assert_close(actual.sum(-1),torch.ones(7,device="cuda"),atol=3e-6,rtol=2e-5)

    def test_nondefault_stream_and_transpose(self):
        stream=torch.cuda.Stream()
        with torch.cuda.stream(stream):
            x=torch.randn(129,17,device="cuda").t()
            actual=run_kernel(x,"softmax_reference.cu")
            expected=x.softmax(-1)
        stream.synchronize()
        torch.testing.assert_close(actual,expected,atol=3e-6,rtol=2e-5)

    def test_starter_kernel_is_rejected(self):
        x=torch.tensor([[1.,2.,3.]],device="cuda")
        actual=run_kernel(x,"softmax_starter.cu")
        self.assertFalse(torch.allclose(actual,x.softmax(-1)))

if __name__=="__main__":
    if not torch.cuda.is_available():raise SystemExit("test_cuda.py requires a CUDA GPU")
    unittest.main(verbosity=2)
