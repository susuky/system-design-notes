#pragma once
#include "model.hpp"
namespace ir_lab {
inline Program optimize(const Program& input) {
    Program folded; std::map<int,std::int32_t> known;
    for(auto i:input){
        if(i.op=="const")known[i.dst]=i.immediate;
        else if((i.op=="add"||i.op=="sub"||i.op=="mul"||i.op=="div")&&known.count(i.a)&&known.count(i.b)){
            const auto a=known[i.a],b=known[i.b];
            const bool trap=i.op=="div"&&(b==0||(a==std::numeric_limits<std::int32_t>::min()&&b==-1));
            if(!trap){
                std::int32_t value=0;
                if(i.op=="add")value=wrap(static_cast<std::int64_t>(a)+b);
                if(i.op=="sub")value=wrap(static_cast<std::int64_t>(a)-b);
                if(i.op=="mul")value=wrap(static_cast<std::int64_t>(a)*b);
                if(i.op=="div")value=a/b;
                i.op="const";i.immediate=value;i.a=i.b=-1;known[i.dst]=value;
            }
        }
        folded.push_back(i);
    }
    std::set<int> live; Program kept;
    for(auto at=folded.rbegin();at!=folded.rend();++at){
        const auto& i=*at;
        // An unused division can still trap. Stores and emits are externally observable.
        const bool observable=i.op=="store"||i.op=="emit"||i.op=="div";
        if(observable||(defines(i)&&live.count(i.dst))){
            if(defines(i))live.erase(i.dst);
            for(int operand:uses(i))live.insert(operand);
            kept.push_back(i);
        }
    }
    std::reverse(kept.begin(),kept.end());
    return kept;
}
}
