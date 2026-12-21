import unittest

from flower.render import Renderer
from flower.timeline import scene_at, wind


class TimelineTests(unittest.TestCase):
    def test_warmth_returns_to_rose(self):
        self.assertEqual(scene_at(0.44 * 14, 14).warmth, 0)
        self.assertEqual(scene_at(0.62 * 14, 14).warmth, 1)
        self.assertEqual(scene_at(0.83 * 14, 14).warmth, 0)

    def test_periodic_wind(self):
        for a, b in zip(wind(0.26, 2.1, 0.8), wind(1.26, 2.1, 0.8)):
            self.assertAlmostEqual(a, b)

    def test_same_seed_and_time_produce_the_same_pixels(self):
        a = Renderer(73, 14, 180)
        b = Renderer(73, 14, 180)
        self.assertEqual(a.frame(7).tobytes(), b.frame(7).tobytes())
        self.assertEqual(a.frame(0).tobytes(), a.frame(14).tobytes())
        self.assertIsNone(a.frame(14 - 1 / 60).getbbox())
