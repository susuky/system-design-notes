#pragma once
#include <algorithm>
#include <cctype>
#include <climits>
#include <iostream>
#include <map>
#include <set>
#include <stdexcept>
#include <string>
#include <tuple>
#include <vector>

namespace deadline_lab {
struct Operation { char kind; int argument; };
struct Task { std::string id; int release, priority, deadline; std::vector<Operation> operations; };
struct Tick { int time; std::string task; int priority; };
struct Event { int time; std::string task, action; int argument; };
struct Completion { std::string id; int release, start, finish, deadline; bool miss; };
struct Blocking { std::string id; int lock; std::string owner; };
struct Result {
    std::vector<Tick> timeline; std::vector<Event> events; std::vector<Completion> tasks;
    std::string status="completed"; int stoppedAt=0; std::vector<Blocking> blocked;
};

inline void validate(const std::vector<Task>& tasks) {
    if (tasks.empty() || tasks.size() > 20) throw std::invalid_argument("task count must be 1..20");
    std::set<std::string> ids;
    for (const auto& task : tasks) {
        if (task.id.empty() || !ids.insert(task.id).second || task.id.size()>24 ||
            !std::all_of(task.id.begin(), task.id.end(), [](unsigned char c){return std::isalnum(c)||c=='_'||c=='-';}))
            throw std::invalid_argument("task ids must be unique alphanumeric identifiers");
        if (task.release<0 || task.release>200 || task.priority<1 || task.priority>99 || task.deadline<task.release)
            throw std::invalid_argument("invalid release, priority or absolute deadline");
        if (task.operations.empty() || task.operations.size()>40) throw std::invalid_argument("operation count must be 1..40");
        std::set<int> held; bool cpu=false;
        for (auto op:task.operations) {
            if (op.kind=='C' || op.kind=='S') {
                if (op.argument<1 || op.argument>50) throw std::invalid_argument("CPU/sleep duration must be 1..50");
                cpu=cpu||op.kind=='C';
            } else if (op.kind=='L') {
                if(op.argument<0||op.argument>3||!held.insert(op.argument).second) throw std::invalid_argument("invalid or recursive lock");
            } else if (op.kind=='U') {
                if(!held.erase(op.argument)) throw std::invalid_argument("unlock without matching lock");
            } else throw std::invalid_argument("unknown operation");
        }
        if (!held.empty() || !cpu) throw std::invalid_argument("task must release all locks and perform CPU work");
    }
}
} // namespace deadline_lab
