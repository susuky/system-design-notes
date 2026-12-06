#pragma once
#include "model.hpp"
namespace ir_lab {
inline Program optimize(const Program& input) {
    // Baseline: semantics are preserved, but no optimization has been implemented.
    // TODO 1: forward constant folding under defined 32-bit wrapping arithmetic.
    // TODO 2: backward liveness; retain store, emit, and potentially trapping div.
    // TODO 3: load is not a constant merely because a sample memory value was observed.
    return input;
}
}
