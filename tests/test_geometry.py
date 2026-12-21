import unittest

import numpy as np

from flower.geometry import PETAL_STEPS, disk_points, leaf, petal_cup, petals
from flower.layout import make_bouquet, stem_curves
from flower.settings import STEM_COUNT


class GeometryTests(unittest.TestCase):
    def test_cup_lifts_edges_and_closed_tip(self):
        self.assertGreater(petal_cup(0.5, 1.0, 1.0), petal_cup(0.5, 0.0, 1.0))
        self.assertGreater(petal_cup(1.0, 0.0, 0.0), petal_cup(1.0, 0.0, 1.0))
        self.assertEqual(petal_cup(0.0, 0.0, 0.0), 0.0)

    def test_mesh_opens_and_projects_to_the_right(self):
        inputs = ([0.0], [60.0], [10.0], [0.0])
        closed = petals(*inputs, 0.0, 0.8)
        full = petals(*inputs, 1.0, 0.8)
        self.assertEqual(full.shape, (1, 9, PETAL_STEPS + 1, 2))
        self.assertGreater(full[0, 4, -1, 0], closed[0, 4, -1, 0])
        self.assertAlmostEqual(full[0, 4, -1, 0], 60.0)
        self.assertLess(full[0, 0, 10, 1], full[0, -1, 10, 1])

    def test_leaf_edges_join_at_both_ends(self):
        left, mid, right = leaf((25, 50), -20, 6, -15)
        for edge in (left, mid, right):
            np.testing.assert_allclose(edge[[0, -1]], [[25, 50], [5, 35]])
        self.assertGreater(np.linalg.norm(left[12] - right[12]), 8)

    def test_mesh_has_a_soft_indented_tip(self):
        mesh = petals([0], [60], [10], [0], 1.0, 0.8, notch=1.0)
        tip = mesh[0, :, -1]
        self.assertLess(tip[4, 0], tip[1, 0])
        self.assertLess(tip[4, 0], tip[-2, 0])

    def test_disk_florets_stay_inside_disc(self):
        samples = disk_points(173)
        self.assertEqual(samples.shape, (173, 2))
        radii = np.linalg.norm(samples, axis=1)
        self.assertTrue(np.all(radii < 1.0))
        self.assertTrue(np.all(np.diff(radii) > 0.0))

    def test_seed_controls_layout_and_stems_meet_at_the_tie(self):
        a, b, c = (make_bouquet(seed) for seed in (73, 73, 5))
        self.assertEqual(len(a.flowers), STEM_COUNT)
        self.assertNotEqual(a.flowers[0].x, c.flowers[0].x)
        for first, second in zip(a.flowers, b.flowers):
            self.assertEqual((first.x, first.y), (second.x, second.y))
            np.testing.assert_array_equal(first.angles, second.angles)
            outside, inside = np.split(first.lengths, 2)
            self.assertTrue(np.all((inside / outside >= 0.75) & (inside / outside <= 0.80)))
            bottom, top = stem_curves(first, (2, 3))
            self.assertEqual(bottom[-1], top[0])
            self.assertEqual(top[-1], (first.x + 2, first.y + 3))
