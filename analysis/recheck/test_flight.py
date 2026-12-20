import unittest
import numpy as np
from flight import camera, fit, flight, project, clock
from correct import estimate


class Flights(unittest.TestCase):
    def test_duplicates(self):
        self.assertEqual(clock(40759, False), clock(40760, False))
        self.assertAlmostEqual(clock(40761, False) - clock(40759, False), 0.04)
        self.assertAlmostEqual(clock(6311, True) - clock(6302, True), 0.3)

    def test_missing(self):
        self.assertIsNone(
            estimate(camera(True), {i: [300, 220, 2] for i in range(16)}, 0, 15, True)
        )

    def test_roundtrip(self):
        for sh in (True, False):
            c = camera(sh)
            t = np.linspace(0, 0.4, 11)
            q = np.array([0.6, 5, 2.85, -6.0, -67.0, -12.0])
            obs = project(c, flight(q, t, 4.6))
            path = flight(q, np.linspace(0, 0.30, 61), 4.6)
            target = np.linalg.norm(np.diff(path, axis=0), axis=1).sum() * 12
            v, err, *_ = fit(c, t, obs)
            self.assertLess(err, 2)
            self.assertAlmostEqual(v, target, delta=target * 0.12)

    def test_start_and_mean_are_distinct(self):
        q = np.array([0.0, 5.0, 2.85, 0.0, -100.0, -20.0])
        t = np.array([0.0, 0.000001, 0.30])
        path = flight(q, t, 4.6)
        start = np.linalg.norm(path[1] - path[0]) * 3.6 / t[1]
        self.assertAlmostEqual(start, np.linalg.norm(q[3:]) * 3.6, delta=0.01)
        self.assertGreater(start, 2 * np.linalg.norm(path[2] - path[0]) * 3.6 / 0.30)

    def test_point_three(self):
        from correct import EDITS

        self.assertIn(20451, EDITS["old"]["Net kill"])
        self.assertIn(20457, EDITS["old"]["Defend"])
