#include HEADER_FILE
#include <algorithm>
#include <cmath>
#include <iostream>
#include <random>
#include <stdexcept>
#include <vector>
void cuda_ok(cudaError_t result) { if(result!=cudaSuccess) throw std::runtime_error(cudaGetErrorString(result)); }
float run(const std::vector<float>& x, bool measure=false) {
  if(x.empty()) return 0;
  float *d=nullptr,*out=nullptr,result=0;
  cuda_ok(cudaMalloc(&d,x.size()*sizeof(float)));cuda_ok(cudaMalloc(&out,sizeof(float)));
  cuda_ok(cudaMemcpy(d,x.data(),x.size()*sizeof(float),cudaMemcpyHostToDevice));
  for(int i=0;i<5;i++)reduce_kernel<<<1,256>>>(d,out,x.size());
  cuda_ok(cudaGetLastError());cuda_ok(cudaDeviceSynchronize());
  cudaEvent_t start,end;cuda_ok(cudaEventCreate(&start));cuda_ok(cudaEventCreate(&end));
  cuda_ok(cudaEventRecord(start));
  for(int i=0;i<25;i++)reduce_kernel<<<1,256>>>(d,out,x.size());
  cuda_ok(cudaEventRecord(end));cuda_ok(cudaEventSynchronize(end));float ms=0;cuda_ok(cudaEventElapsedTime(&ms,start,end));
  cuda_ok(cudaMemcpy(&result,out,sizeof(float),cudaMemcpyDeviceToHost));
  if(measure){std::cout<<"METRIC kernel_ms="<<ms/25<<"\nMETRIC effective_GBps="<<(x.size()*sizeof(float)/(ms/25)/1e6)<<'\n';}
  cuda_ok(cudaEventDestroy(start));cuda_ok(cudaEventDestroy(end));cuda_ok(cudaFree(d));cuda_ok(cudaFree(out));return result;
}
void compare(const std::vector<float>& x) {double expected=0,magnitude=0;for(float v:x){expected+=v;magnitude+=std::abs(v);}float got=run(x);if(!std::isfinite(got)||std::abs(got-expected)>1e-4+2e-5*magnitude)throw std::runtime_error("numeric oracle mismatch");}
int main(){
 try{int count=0;cuda_ok(cudaGetDeviceCount(&count));if(!count)throw std::runtime_error("no CUDA device");cudaDeviceProp p;cuda_ok(cudaGetDeviceProperties(&p,0));std::cout<<"ENV GPU="<<p.name<<'\n';}catch(const std::exception&e){std::cerr<<e.what()<<'\n';return 2;}
 int failures=0;auto check=[&](const char* name,auto f){try{f();std::cout<<"PASS "<<name<<'\n';}catch(const std::exception&e){failures++;std::cout<<"FAIL "<<name<<": "<<e.what()<<'\n';}};
 check("empty",[]{compare({});});
 check("odd-length",[]{std::mt19937 g(173);for(size_t n: {1,3,255,257,4099,100003}){std::vector<float>x(n);for(float&v:x)v=static_cast<float>(g()%1000)/1000;compare(x);}});
 check("negative",[]{compare(std::vector<float>(4097,-.25f));});
 check("mixed-scale",[]{std::vector<float>x(10001);for(size_t i=0;i<x.size();i++)x[i]=i%3==0?1000.f:i%3==1?-1000.f:.125f;compare(x);});
 check("repeatability",[]{std::vector<float>x(1<<20,.25f);float a=run(x,true),b=run(x);if(a!=b)throw std::runtime_error("nondeterministic reduction");compare(x);});
 return failures?1:0;
}
