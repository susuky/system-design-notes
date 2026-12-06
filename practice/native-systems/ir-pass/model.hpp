#pragma once
#include <algorithm>
#include <cstdint>
#include <iostream>
#include <limits>
#include <map>
#include <set>
#include <stdexcept>
#include <string>
#include <vector>
namespace ir_lab {
struct Instruction { std::string op; int dst=-1,a=-1,b=-1,slot=-1; std::int32_t immediate=0; };
using Program=std::vector<Instruction>;
inline bool defines(const Instruction& i){return i.op=="const"||i.op=="load"||i.op=="add"||i.op=="sub"||i.op=="mul"||i.op=="div";}
inline std::vector<int> uses(const Instruction& i){if(i.op=="store"||i.op=="emit")return{i.a};if(i.op=="add"||i.op=="sub"||i.op=="mul"||i.op=="div")return{i.a,i.b};return{};}
inline void validate(const Program& program, bool allow_empty=false) {
    if((program.empty()&&!allow_empty)||program.size()>500)throw std::invalid_argument("instruction count must be 1..500");
    std::set<int> defined;
    for(const auto& i:program){
        if(i.op!="const"&&i.op!="load"&&i.op!="store"&&i.op!="emit"&&i.op!="add"&&i.op!="sub"&&i.op!="mul"&&i.op!="div")throw std::invalid_argument("unknown opcode");
        for(int input:uses(i))if(!defined.count(input))throw std::invalid_argument("use before definition");
        if(defines(i)&&(i.dst<0||!defined.insert(i.dst).second))throw std::invalid_argument("duplicate or negative SSA definition");
        if((i.op=="load"||i.op=="store")&&(i.slot<0||i.slot>3))throw std::invalid_argument("memory slot must be 0..3");
    }
}
inline std::int32_t wrap(std::int64_t value){
    const std::uint64_t bits=static_cast<std::uint64_t>(value)&0xffffffffULL;
    return bits>=0x80000000ULL?static_cast<std::int32_t>(static_cast<std::int64_t>(bits)-4294967296LL):static_cast<std::int32_t>(bits);
}
}
