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
    twist: float = 0.0
    tint: float = 1.0
    taper: float = 0.85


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
    bank: float
    max_opening: float
    angles: np.ndarray
    lengths: np.ndarray
    widths: np.ndarray
    twists: np.ndarray
    tints: np.ndarray
    curls: np.ndarray
    droops: np.ndarray
    notches: np.ndarray
    hues: np.ndarray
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
    foliage_rng = np.random.default_rng(np.random.SeedSequence([seed, 352]))
    for i, (x, y, radius, depth) in enumerate(FLOWER_LAYOUT[:STEM_COUNT]):
        x += rng.uniform(-5, 5)
        y += rng.uniform(-5, 5)
        radius *= rng.uniform(0.94, 1.06)
        n = PETAL_COUNT + int(rng.integers(-2, 3))
        angles = np.arange(n) * (2.0 * np.pi / n)
        angles += rng.uniform(0.0, 2.0 * np.pi) + rng.uniform(-0.11, 0.11, n)
        inner_angles = angles + np.pi / n + rng.uniform(-0.07, 0.07, n)
        lengths = radius * rng.uniform(0.78, 1.09, n)
        widths = radius * (15.0 / n) * rng.uniform(0.124, 0.193, n)
        curls = rng.uniform(0.76, 1.25, n * 2)
        curls[n:] *= 1.26
        hue = rng.uniform(-0.58, 0.58)
        direction = -1 if x < KNOT[0] else 1
        leaves = (
            Leaf(rng.uniform(0.31, 0.49), direction * rng.uniform(36, 87),
                 rng.uniform(5.5, 10.5), rng.uniform(-75, -38)),
            Leaf(rng.uniform(0.58, 0.75), -direction * rng.uniform(22, 52),
                 rng.uniform(4, 8), rng.uniform(-69, -34)),
        )
        leaves = tuple(Leaf(item.position, item.reach, item.width, item.lift,
                            foliage_rng.uniform(-0.43, 0.43), foliage_rng.uniform(0.82, 1.28),
                            foliage_rng.uniform(0.61, 1.16)) for item in (leaves if i % 3 else leaves[:1]))
        if i % 2 == 0:
            leaves += (Leaf(foliage_rng.uniform(0.48, 0.79), direction * foliage_rng.uniform(12, 31),
                            foliage_rng.uniform(2.8, 4.6), foliage_rng.uniform(-39, -23),
                            0.24, 1.23, 0.71),)
        foot_x = KNOT[0] + 0.23 * (KNOT[0] - x) + rng.uniform(-13, 13)
        knot_x = KNOT[0] + rng.uniform(-6, 6)
        curve = rng.uniform(-52, 52)
        phase = rng.uniform(0.0, 2.0 * np.pi)
        delay = 0.041 * (1.0 - depth) + rng.uniform(0.0, 0.040)
        natural_flatten = rng.uniform(0.68, 0.92)
        flowers.append(Flower(
            x=x, y=y, radius=radius, depth=depth,
            foot_x=foot_x, foot_y=STEM_FOOT + 12 * np.sin(i * 1.61) - 0.11 * abs(foot_x - KNOT[0]),
            knot_x=knot_x, curve=curve,
            phase=phase, delay=delay,
            flatten={1: 0.54, 3: 0.48, 4: 0.37, 6: 0.55, 10: 0.67}.get(i, natural_flatten),
            bank=(-1 if i % 2 else 1) * (0.10 + 0.48 * ((x + y) % 101) / 101),
            max_opening={3: 0.59, 4: 0.38}.get(i, 1.0),
            angles=np.concatenate((angles, inner_angles)),
            lengths=np.concatenate((lengths, lengths * rng.uniform(0.75, 0.80, n))),
            widths=np.concatenate((widths, widths * rng.uniform(0.66, 0.87, n))),
            twists=rng.uniform(-0.13, 0.13, n * 2), tints=rng.uniform(0.88, 1.11, n * 2),
            curls=curls, droops=rng.uniform(-0.047, 0.126, n * 2),
            notches=rng.uniform(0.45, 1.45, n * 2),
            hues=np.clip(hue + rng.uniform(-0.42, 0.42, n * 2), -1, 1),
            florets=rng.uniform(0.0, 1.0, 173), leaves=leaves,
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
         (flower.foot_x - 0.29 * flower.curve, 807),
         (kx + 0.19 * flower.curve, 759), (kx, ky)),
        ((kx, ky), (kx - 0.68 * flower.curve, 597),
         (x + 1.16 * flower.curve, y + 130), (x, y)),
    )
