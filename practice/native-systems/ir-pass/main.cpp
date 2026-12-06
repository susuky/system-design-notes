#include "implementation.hpp"
using namespace ir_lab;
int main(){
    Program program;
    try{
        int count;if(!(std::cin>>count)||count<1||count>500)throw std::invalid_argument("expected instruction count");
        for(int n=0;n<count;n++){
            Instruction i;if(!(std::cin>>i.op))throw std::invalid_argument("missing instruction");
            if(i.op=="const"){std::int64_t value;if(!(std::cin>>i.dst>>value)||value<-2147483648LL||value>2147483647LL)throw std::invalid_argument("invalid signed 32-bit constant");i.immediate=static_cast<std::int32_t>(value);}
            else if(i.op=="load"){if(!(std::cin>>i.dst>>i.slot))throw std::invalid_argument("invalid load");}
            else if(i.op=="store"){if(!(std::cin>>i.slot>>i.a))throw std::invalid_argument("invalid store");}
            else if(i.op=="emit"){if(!(std::cin>>i.a))throw std::invalid_argument("invalid emit");}
            else if(i.op=="add"||i.op=="sub"||i.op=="mul"||i.op=="div"){if(!(std::cin>>i.dst>>i.a>>i.b))throw std::invalid_argument("invalid arithmetic");}
            else throw std::invalid_argument("unknown opcode");
            program.push_back(i);
        }
        std::string extra;if(std::cin>>extra)throw std::invalid_argument("unexpected trailing token");validate(program);
    }catch(const std::exception& error){std::cerr<<"INVALID_IR: "<<error.what()<<"\n";return 2;}
    try{
        const auto output=optimize(program);validate(output,true);
        std::cout<<output.size()<<'\n';
        for(const auto& i:output){
            std::cout<<i.op;
            if(i.op=="const")std::cout<<' '<<i.dst<<' '<<i.immediate;
            else if(i.op=="load")std::cout<<' '<<i.dst<<' '<<i.slot;
            else if(i.op=="store")std::cout<<' '<<i.slot<<' '<<i.a;
            else if(i.op=="emit")std::cout<<' '<<i.a;
            else std::cout<<' '<<i.dst<<' '<<i.a<<' '<<i.b;
            std::cout<<'\n';
        }
    }catch(const std::exception& error){std::cerr<<"PASS_FAILED: "<<error.what()<<"\n";return 1;}
}
