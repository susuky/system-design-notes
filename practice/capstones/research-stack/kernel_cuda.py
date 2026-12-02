"""Load the existing CUDA NVRTC library and launch the learner's CUDA C on a torch stream."""
import ctypes as C
import ctypes.util
import os
from pathlib import Path
import torch

_CACHE={}

def _check(code,operation):
    if code:
        raise RuntimeError(operation+" returned CUDA/NVRTC error "+str(code))

def _function(library,name,argtypes):
    call=getattr(library,name)
    call.argtypes=argtypes
    call.restype=C.c_int
    return call

def _compile(path,device):
    torch.cuda.init()
    if os.name=="nt":
        candidates=list((Path(torch.__file__).parent/"lib").glob("nvrtc64*.dll"))
        cuda=os.environ.get("CUDA_PATH")
        if cuda:candidates+=list((Path(cuda)/"bin").glob("nvrtc64*.dll"))
        if not candidates:raise RuntimeError("NVRTC DLL is required from PyTorch CUDA or CUDA Toolkit.")
        rtc=C.CDLL(str(candidates[0]))
        driver=C.WinDLL("nvcuda.dll")
    else:
        rtc=C.CDLL(ctypes.util.find_library("nvrtc") or "libnvrtc.so")
        driver=C.CDLL("libcuda.so.1")
    ptr=C.c_void_p
    create=_function(rtc,"nvrtcCreateProgram",[C.POINTER(ptr),C.c_char_p,C.c_char_p,C.c_int,C.POINTER(C.c_char_p),C.POINTER(C.c_char_p)])
    compile_program=_function(rtc,"nvrtcCompileProgram",[ptr,C.c_int,C.POINTER(C.c_char_p)])
    log_size=_function(rtc,"nvrtcGetProgramLogSize",[ptr,C.POINTER(C.c_size_t)])
    get_log=_function(rtc,"nvrtcGetProgramLog",[ptr,C.c_void_p])
    ptx_size=_function(rtc,"nvrtcGetPTXSize",[ptr,C.POINTER(C.c_size_t)])
    get_ptx=_function(rtc,"nvrtcGetPTX",[ptr,C.c_void_p])
    destroy=_function(rtc,"nvrtcDestroyProgram",[C.POINTER(ptr)])
    program=ptr()
    _check(create(C.byref(program),path.read_bytes(),path.name.encode(),0,None,None),"nvrtcCreateProgram")
    try:
        major,minor=torch.cuda.get_device_capability(device)
        options=(C.c_char_p*2)(("--gpu-architecture=compute_%d%d"%(major,minor)).encode(),b"--std=c++11")
        code=compile_program(program,2,options)
        if code:
            size=C.c_size_t();_check(log_size(program,C.byref(size)),"nvrtcGetProgramLogSize")
            log=C.create_string_buffer(size.value);_check(get_log(program,log),"nvrtcGetProgramLog")
            raise RuntimeError(log.value.decode(errors="replace"))
        size=C.c_size_t();_check(ptx_size(program,C.byref(size)),"nvrtcGetPTXSize")
        ptx=C.create_string_buffer(size.value);_check(get_ptx(program,ptx),"nvrtcGetPTX")
    finally:
        _check(destroy(C.byref(program)),"nvrtcDestroyProgram")
    load=_function(driver,"cuModuleLoadData",[C.POINTER(ptr),ptr])
    get=_function(driver,"cuModuleGetFunction",[C.POINTER(ptr),ptr,C.c_char_p])
    launch=_function(driver,"cuLaunchKernel",[ptr,C.c_uint,C.c_uint,C.c_uint,C.c_uint,C.c_uint,C.c_uint,
                                            C.c_uint,ptr,C.POINTER(ptr),C.POINTER(ptr)])
    module,entry=ptr(),ptr()
    _check(load(C.byref(module),C.cast(ptx,ptr)),"cuModuleLoadData")
    _check(get(C.byref(entry),module,b"row_softmax"),"cuModuleGetFunction")
    return driver,module,entry,launch

def run_kernel(x,source):
    if x.device.type!="cuda" or x.dtype!=torch.float32 or x.ndim!=2 or not 1<=x.shape[1]<=4096:
        raise ValueError("CUDA kernel expects float32 [rows,columns] with 1..4096 columns.")
    path=Path(__file__).with_name(source)
    key=(str(path),x.device.index)
    with torch.cuda.device(x.device):
        if key not in _CACHE:_CACHE[key]=_compile(path,x.device)
        driver,module,entry,launch=_CACHE[key]
        out=torch.empty(x.shape,device=x.device,dtype=x.dtype)
        if x.shape[0]==0:return out
        values=[C.c_void_p(x.data_ptr()),C.c_void_p(out.data_ptr()),C.c_int(x.shape[1]),
                C.c_longlong(x.stride(0)),C.c_longlong(x.stride(1))]
        arguments=(C.c_void_p*len(values))(*[C.cast(C.byref(value),C.c_void_p) for value in values])
        _check(launch(entry,x.shape[0],1,1,256,1,1,1024,C.c_void_p(torch.cuda.current_stream().cuda_stream),
                      arguments,None),"cuLaunchKernel")
        return out

def softmax(x):
    return run_kernel(x,"softmax_reference.cu")
