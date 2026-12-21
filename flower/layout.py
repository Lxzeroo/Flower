"""Build an immutable, seeded bouquet with flower, leaf and particle parameters."""

from dataclasses import dataclass

import numpy as np

from .settings import FLOWER_LAYOUT, KNOT, PETAL_COUNT, STEM_COUNT, STEM_FOOT


@dataclass(frozen=True)
class Leaf:
    position: float
    reach: float
    width: float
    lift: float


@dataclass(frozen=True)
class Flower:
    x: float
    y: float
    radius: float
    depth: float
    foot_x: float
    foot_y: float
    knot_x: float
    curve: float
    phase: float
    delay: float
    flatten: float
    angles: np.ndarray
    lengths: np.ndarray
    widths: np.ndarray
    twists: np.ndarray
    tints: np.ndarray
    florets: np.ndarray
    leaves: tuple[Leaf, ...]


@dataclass(frozen=True)
class Particle:
    x: float
    y: float
    phase: float
    size: float
    speed: float


@dataclass(frozen=True)
class Bouquet:
    flowers: tuple[Flower, ...]
    sparkles: tuple[Particle, ...]
    loose_petals: tuple[Particle, ...]


def make_bouquet(seed: int) -> Bouquet:
    rng = np.random.default_rng(seed)
    flowers = []
    for i, (x, y, radius, depth) in enumerate(FLOWER_LAYOUT[:STEM_COUNT]):
        x += rng.uniform(-5, 5)
        y += rng.uniform(-5, 5)
        radius *= rng.uniform(0.94, 1.06)
        n = PETAL_COUNT + int(rng.integers(-2, 3))
        angles = np.arange(n) * (2.0 * np.pi / n)
        angles += rng.uniform(0.0, 2.0 * np.pi) + rng.uniform(-0.11, 0.11, n)
        direction = -1 if x < KNOT[0] else 1
        leaves = (
            Leaf(rng.uniform(0.31, 0.49), direction * rng.uniform(36, 87),
                 rng.uniform(5.5, 10.5), rng.uniform(-75, -38)),
            Leaf(rng.uniform(0.58, 0.75), -direction * rng.uniform(22, 52),
                 rng.uniform(4, 8), rng.uniform(-69, -34)),
        )
        foot_x = KNOT[0] + 0.23 * (KNOT[0] - x) + rng.uniform(-13, 13)
        flowers.append(Flower(
            x=x, y=y, radius=radius, depth=depth,
            foot_x=foot_x, foot_y=STEM_FOOT + 12 * np.sin(i * 1.61) - 0.11 * abs(foot_x - KNOT[0]),
            knot_x=KNOT[0] + rng.uniform(-6, 6), curve=rng.uniform(-52, 52),
            phase=rng.uniform(0.0, 2.0 * np.pi),
            delay=0.041 * (1.0 - depth) + rng.uniform(0.0, 0.040),
            flatten=rng.uniform(0.68, 0.92), angles=angles,
            lengths=radius * rng.uniform(0.83, 1.07, n),
            widths=radius * (15.0 / n) * rng.uniform(0.15, 0.21, n),
            twists=rng.uniform(-0.095, 0.095, n), tints=rng.uniform(0.87, 1.10, n),
            florets=rng.uniform(0.0, 1.0, 173), leaves=leaves if i % 3 else leaves[:1],
        ))

    sparkles = tuple(
        Particle(rng.uniform(68, 474), rng.uniform(143, 607), rng.random(),
                 rng.uniform(0.45, 2.0), rng.uniform(0.4, 1.0))
        for _ in range(50)
    )
    loose_petals = tuple(
        Particle(x, y, phase, size, rng.uniform(0.8, 1.15))
        for x, y, phase, size in (
            (91, 319, 0.36, 11), (431, 285, 0.40, 10),
            (449, 405, 0.51, 12), (146, 456, 0.56, 10),
            (386, 381, 0.62, 12),
        )
    )
    return Bouquet(tuple(sorted(flowers, key=lambda f: f.depth)), sparkles, loose_petals)


def stem_curves(flower, sway):
    """Join the cut end, tie point and moving flower with two Béziers."""
    dx, dy = sway
    kx, ky = flower.knot_x, KNOT[1]
    x, y = flower.x + dx, flower.y + dy
    return (
        ((flower.foot_x, flower.foot_y),
         (flower.foot_x - 0.16 * flower.curve, 807),
         (kx + 0.19 * flower.curve, 759), (kx, ky)),
        ((kx, ky), (kx - 0.53 * flower.curve, 597),
         (x + flower.curve, y + 130), (x, y)),
    )
