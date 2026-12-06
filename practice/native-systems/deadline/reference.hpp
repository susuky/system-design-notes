#pragma once
#include "model.hpp"
namespace deadline_lab {
inline Result simulate(const std::vector<Task>& tasks, bool inheritance) {
    enum State { waiting, ready, blocked, sleeping, done };
    const int n=static_cast<int>(tasks.size());
    std::vector<State> state(n,waiting);
    std::vector<int> pc(n), remaining(n), wake(n), waiting_lock(n,-1), start(n,-1), finish(n,-1), effective(n);
    std::map<int,int> owner;
    Result result; int t=0, completed=0;
    auto priorities=[&] {
        for(int i=0;i<n;i++) effective[i]=tasks[i].priority;
        if (inheritance) {
            for(int pass=0;pass<n;pass++) {
                bool changed=false;
                for(int i=0;i<n;i++) if(state[i]==blocked) {
                    auto found=owner.find(waiting_lock[i]);
                    if(found!=owner.end() && effective[found->second]<effective[i]) {
                        effective[found->second]=effective[i]; changed=true;
                    }
                }
                if(!changed) break;
            }
        }
    };
    while(completed<n) {
        for(int i=0;i<n;i++) {
            if(state[i]==waiting && tasks[i].release<=t) { state[i]=ready; result.events.push_back({t,tasks[i].id,"release",0}); }
            if(state[i]==sleeping && wake[i]<=t) { state[i]=ready; result.events.push_back({t,tasks[i].id,"wake",0}); }
            if(state[i]==ready && pc[i]==static_cast<int>(tasks[i].operations.size())) {
                state[i]=done; finish[i]=t; completed++; result.events.push_back({t,tasks[i].id,"finish",0});
            }
        }
        if(completed==n) break;
        priorities();
        int selected=-1;
        for(int i=0;i<n;i++) if(state[i]==ready && (selected<0 ||
            std::make_tuple(-effective[i],tasks[i].release,tasks[i].id)<
            std::make_tuple(-effective[selected],tasks[selected].release,tasks[selected].id))) selected=i;
        if(selected<0) {
            bool future=false; for(int i=0;i<n;i++) future=future||state[i]==waiting||state[i]==sleeping;
            if(!future) { result.status="deadlock"; break; }
            result.timeline.push_back({t++,"IDLE",0}); continue;
        }
        const int i=selected;
        if(start[i]<0) start[i]=t;
        auto op=tasks[i].operations[pc[i]];
        if(op.kind=='L') {
            if(!owner.count(op.argument)) {
                owner[op.argument]=i; pc[i]++; result.events.push_back({t,tasks[i].id,"lock",op.argument});
            } else {
                state[i]=blocked; waiting_lock[i]=op.argument; result.events.push_back({t,tasks[i].id,"block",op.argument});
            }
        } else if(op.kind=='U') {
            if(!owner.count(op.argument)||owner[op.argument]!=i) throw std::runtime_error("unlock by non-owner");
            owner.erase(op.argument); pc[i]++; result.events.push_back({t,tasks[i].id,"unlock",op.argument});
            for(int j=0;j<n;j++) if(state[j]==blocked&&waiting_lock[j]==op.argument) {state[j]=ready;waiting_lock[j]=-1;}
        } else if(op.kind=='S') {
            wake[i]=t+op.argument; state[i]=sleeping; pc[i]++; result.events.push_back({t,tasks[i].id,"sleep",op.argument});
        } else {
            if(!remaining[i]) remaining[i]=op.argument;
            result.timeline.push_back({t,tasks[i].id,effective[i]});
            remaining[i]--; t++; if(!remaining[i]) pc[i]++;
        }
    }
    result.stoppedAt=t;
    for(int i=0;i<n;i++) if(state[i]==blocked)
        result.blocked.push_back({tasks[i].id,waiting_lock[i],tasks[owner.at(waiting_lock[i])].id});
    std::sort(result.blocked.begin(),result.blocked.end(),[](const Blocking& a,const Blocking& b){return a.id<b.id;});
    for(int i=0;i<n;i++) result.tasks.push_back({tasks[i].id,tasks[i].release,start[i],finish[i],tasks[i].deadline,finish[i]>tasks[i].deadline});
    std::sort(result.tasks.begin(),result.tasks.end(),[](const Completion& a,const Completion& b){return a.id<b.id;});
    return result;
}
} // namespace deadline_lab
