import unittest

import numpy as np

from flower.maths import color_mix, cubic, smoothstep


class MathTests(unittest.TestCase):
    def test_smoothstep_clamps_and_eases(self):
        values = smoothstep(2.0, 6.0, np.array([0, 2, 3, 4, 5, 6, 8]))
        np.testing.assert_allclose(values, [0, 0, 0.15625, 0.5, 0.84375, 1, 1])
        self.assertLess(smoothstep(0.0, 1.0, 1e-4), 1e-7)
        self.assertLess(1.0 - smoothstep(0.0, 1.0, 1.0 - 1e-4), 1e-7)

    def test_smoothstep_requires_a_positive_interval(self):
        with self.assertRaises(ValueError):
            smoothstep(0.5, 0.5, 0.3)

    def test_cubic_endpoints_and_middle(self):
        points = [(0, 0), (0, 4), (4, 4), (4, 0)]
        np.testing.assert_allclose(cubic(points, [0, 0.5, 1]), [[0, 0], [2, 3], [4, 0]])
        np.testing.assert_allclose(cubic(points, 0.5), [2, 3])

    def test_color_interpolation(self):
        self.assertEqual(color_mix((200, 40, 80), (250, 100, 120), 0.5), (225, 70, 100))
