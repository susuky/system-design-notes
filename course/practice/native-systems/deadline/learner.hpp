#pragma once
#include "model.hpp"
namespace deadline_lab {
inline Result simulate(const std::vector<Task>& tasks, bool inheritance) {
    (void)tasks; (void)inheritance;
    // TODO 1: track releases, ready tasks, CPU remaining time, sleeping and blocked tasks.
    // TODO 2: choose (-effective priority, release, ID); locks/sleep/unlocks take zero CPU ticks.
    // TODO 3: donate blocked waiters' effective priority to owners; recompute after unlock.
    // TODO 4: return every CPU/idle tick plus each task's dispatch start and completion.
    throw std::runtime_error("TODO: implement the preemptive scheduler in deadline/learner.hpp");
}
}
