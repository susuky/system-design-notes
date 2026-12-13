#include HEADER_FILE
#include <deque>
#include <iostream>
#include <random>
#include <stdexcept>
#include <string>

void require(bool condition) { if (!condition) throw std::runtime_error("contract violated"); }
int main() {
  int failed = 0;
  auto check = [&](const std::string& name, auto f) {
    try { f(); std::cout << "PASS " << name << '\n'; }
    catch (const std::exception& e) { ++failed; std::cout << "FAIL " << name << ": " << e.what() << '\n'; }
  };
  check("empty", [] { Ring q(3); require(!q.pop()); require(q.size() == 0); bool rejected=false;try{Ring zero(0);}catch(const std::invalid_argument&){rejected=true;}require(rejected); });
  check("capacity-one", [] { Ring q(1);require(q.push(-5));require(!q.push(99));require(q.size()==1);require(q.pop()==-5);require(!q.pop());require(q.push(7));require(q.pop()==7); });
  check("wraparound", [] { Ring q(3);for(int cycle=0;cycle<50;cycle++){for(int j=0;j<3;j++)require(q.push(cycle*3+j));require(!q.push(999));for(int j=0;j<3;j++)require(q.pop()==cycle*3+j);}});
  check("randomized", [] { std::mt19937 rng(173);for(int cap: {1,2,3,7,64}){Ring q(cap);std::deque<int> oracle;for(int i=0;i<20000;i++){if(rng()%2){int value=static_cast<int>(rng());bool expect=oracle.size()<static_cast<std::size_t>(cap);require(q.push(value)==expect);if(expect)oracle.push_back(value);}else{auto got=q.pop();if(oracle.empty())require(!got);else{require(got&&*got==oracle.front());oracle.pop_front();}}require(q.size()==oracle.size());}}});
  check("bounded-growth", [] { Ring q(17);for(int i=0;i<100000;i++){q.push(i);if(i%3==0)q.pop();require(q.size()<=17);require(q.storage_slots()<=17);} });
  return failed ? 1 : 0;
}
