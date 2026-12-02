import unittest
import sys
import exercises
if "--reference" in sys.argv:
    import reference_exercises as exercises
    sys.argv.remove("--reference")


class OperationalRules(unittest.TestCase):
    def test_burn_rate(self):
        self.assertIsNone(exercises.burn_rate(0, 0, 0.99))
        self.assertAlmostEqual(exercises.burn_rate(980, 1000, 0.99), 2)
        self.assertEqual(exercises.burn_rate(1000, 1000, 0.99), 0)

    def test_recovery_silences_page(self):
        self.assertFalse(exercises.should_page(20, 1))
        self.assertTrue(exercises.should_page(20, 15))

    def test_canary_needs_traffic_and_quality(self):
        self.assertFalse(exercises.can_promote(100, 100, 2, 2))
        self.assertFalse(exercises.can_promote(999, 1000, 990, 1000))
        self.assertTrue(exercises.can_promote(995, 1000, 998, 1000))


if __name__ == "__main__":
    unittest.main(verbosity=2)
