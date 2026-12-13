#include "implementation.hpp"
using namespace deadline_lab;
int main() {
    std::vector<Task> tasks; int count=0, enabled=0;
    try {
        if(!(std::cin>>count>>enabled)||count<1||count>20||(enabled!=0&&enabled!=1)) throw std::invalid_argument("expected task-count and inheritance 0/1");
        for(int i=0;i<count;i++) {
            Task task; int operations;
            if(!(std::cin>>task.id>>task.release>>task.priority>>task.deadline>>operations)||operations<1||operations>40) throw std::invalid_argument("invalid task header");
            for(int j=0;j<operations;j++) {Operation op;if(!(std::cin>>op.kind>>op.argument))throw std::invalid_argument("invalid operation");task.operations.push_back(op);}
            tasks.push_back(task);
        }
        std::string extra;if(std::cin>>extra)throw std::invalid_argument("unexpected trailing token");
        validate(tasks);
    } catch(const std::exception& error) {std::cerr<<"INVALID_TRACE: "<<error.what()<<"\n";return 2;}
    try {
        auto result=simulate(tasks,enabled==1);
        std::cout<<"{\"status\":\""<<result.status<<"\",\"stoppedAt\":"<<result.stoppedAt<<",\"blocked\":[";
        for(std::size_t i=0;i<result.blocked.size();i++){
            const auto& x=result.blocked[i];if(i)std::cout<<',';
            std::cout<<"{\"id\":\""<<x.id<<"\",\"lock\":"<<x.lock<<",\"owner\":\""<<x.owner<<"\"}";
        }
        std::cout<<"],\"tasks\":[";
        for(std::size_t i=0;i<result.tasks.size();i++){
            const auto& x=result.tasks[i];if(i)std::cout<<',';
            std::cout<<"{\"id\":\""<<x.id<<"\",\"release\":"<<x.release<<",\"start\":";
            if(x.start<0)std::cout<<"null";else std::cout<<x.start;
            std::cout<<",\"finish\":";if(x.finish<0)std::cout<<"null";else std::cout<<x.finish;
            std::cout<<",\"deadline\":"<<x.deadline<<",\"miss\":";
            if(x.finish<0)std::cout<<"null";else std::cout<<(x.miss?"true":"false");
            std::cout<<'}';
        }
        std::cout<<"],\"timeline\":[";
        for(std::size_t i=0;i<result.timeline.size();i++){const auto& x=result.timeline[i];if(i)std::cout<<',';std::cout<<"{\"time\":"<<x.time<<",\"task\":\""<<x.task<<"\",\"effectivePriority\":"<<x.priority<<'}';}
        std::cout<<"],\"events\":[";
        for(std::size_t i=0;i<result.events.size();i++){const auto& x=result.events[i];if(i)std::cout<<',';std::cout<<"{\"time\":"<<x.time<<",\"task\":\""<<x.task<<"\",\"action\":\""<<x.action<<"\",\"argument\":"<<x.argument<<'}';}
        std::cout<<"]}\n";
    } catch(const std::exception& error) {std::cerr<<"EXECUTION_FAILED: "<<error.what()<<"\n";return 1;}
}
