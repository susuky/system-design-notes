#pragma once
#include <cstddef>
#include <optional>
#include <stdexcept>
#include <vector>

// Single-threaded queue: callers provide any synchronization.
class Ring {
  std::vector<int> slots_;
  std::size_t head_ = 0, size_ = 0;
 public:
  explicit Ring(std::size_t capacity) : slots_(capacity) {
    if (!capacity) throw std::invalid_argument("capacity must be positive");
  }
  bool push(int value) {
    if (size_ == slots_.size()) return false;
    slots_[(head_ + size_) % slots_.size()] = value;
    ++size_;
    return true;
  }
  std::optional<int> pop() {
    if (!size_) return std::nullopt;
    int value = slots_[head_];
    head_ = (head_ + 1) % slots_.size();
    --size_;
    return value;
  }
  std::size_t size() const { return size_; }
  std::size_t storage_slots() const { return slots_.size(); }
};
