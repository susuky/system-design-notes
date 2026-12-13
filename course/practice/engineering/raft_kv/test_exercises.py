import unittest
import sys
import exercises
if "--reference" in sys.argv:
    import reference_exercises as exercises
    sys.argv.remove("--reference")


class LearnerRules(unittest.TestCase):
    def test_vote_rejects_longer_but_older_term(self):
        self.assertFalse(exercises.can_vote(None, "2", 2, 100, 3, 2))
        self.assertTrue(exercises.can_vote(None, "2", 4, 1, 3, 20))
        self.assertFalse(exercises.can_vote("1", "2", 4, 10, 3, 2))
        self.assertTrue(exercises.can_vote("2", "2", 4, 10, 3, 2))

    def test_current_term_majority(self):
        self.assertFalse(exercises.commit_candidate(4, 3, 3, 3))
        self.assertFalse(exercises.commit_candidate(4, 4, 1, 3))
        self.assertTrue(exercises.commit_candidate(4, 4, 2, 3))
        self.assertFalse(exercises.commit_candidate(4, 4, 2, 4))
        self.assertTrue(exercises.commit_candidate(4, 4, 3, 4))

    def test_backtracking_stops_at_sentinel(self):
        self.assertEqual(exercises.next_backtrack(7), 6)
        self.assertEqual(exercises.next_backtrack(1), 1)


if __name__ == "__main__":
    unittest.main(verbosity=2)
