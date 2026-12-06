#include <iostream>
#include <optional>
#include <vector>

// Warm-up: change '& values' to 'values', predict the failed check, then restore it.
std::optional<int> take_front(std::vector<int>& values) {
    if (values.empty()) return std::nullopt;
    const int first = values.front();
    values.erase(values.begin());
    return first;
}

int main() {
    std::vector<int> jobs{7, 9};
    std::vector<int> copied = jobs;
    copied.push_back(11);
    const auto taken = take_front(jobs);
    std::vector<int> empty;
    const auto missing = take_front(empty);
    std::cout << "taken=" << (taken ? *taken : -1)
              << " remaining=" << jobs.size()
              << " copied=" << copied.size()
              << " missing=" << !missing << '\n';
    const bool copy_ok = copied.size() == 3 && copied[0] == 7;
    const bool reference_ok = taken == 7 && jobs.size() == 1 && jobs[0] == 9;
    const bool optional_ok = !missing;
    std::cout << (copy_ok ? "PASS" : "FAIL") << " vector-copy\n";
    std::cout << (reference_ok ? "PASS" : "FAIL") << " reference-mutation\n";
    std::cout << (optional_ok ? "PASS" : "FAIL") << " optional-empty\n";
    return copy_ok && reference_ok && optional_ok ? 0 : 1;
}
