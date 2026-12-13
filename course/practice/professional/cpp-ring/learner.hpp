#pragma once
#include <cstddef>
#include <optional>
#include <stdexcept>
#include <vector>

// Repair this implementation while retaining this public interface.
// Contract: fixed capacity, FIFO, failed push leaves the queue unchanged.
class Ring {
  std::vector<int> values_;
  std::size_t capacity_;
 public:
  explicit Ring(std::size_t capacity) : capacity_(capacity) {
    if (!capacity) throw std::invalid_argument("capacity must be positive");
  }
  bool push(int value) { values_.push_back(value); return true; }
  std::optional<int> pop() {
    if (values_.empty()) return std::nullopt;
    const int value = values_.front(); values_.erase(values_.begin()); return value;
  }
  std::size_t size() const { return values_.size(); }
  std::size_t storage_slots() const { return values_.capacity(); }
};
