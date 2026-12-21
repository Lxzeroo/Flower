"""Interpolation and curve primitives shared by the geometry and timeline."""

import numpy as np
from numpy.typing import ArrayLike


def smoothstep(start: float, end: float, value: ArrayLike):
    """Ease through an interval with zero velocity at both ends."""
    if end <= start:
        raise ValueError("smoothstep requires start < end")
    u = np.clip((np.asarray(value) - start) / (end - start), 0.0, 1.0)
    return u * u * (3.0 - 2.0 * u)


def mix(first, second, amount):
    return first + (second - first) * amount


def cubic(points: ArrayLike, samples: ArrayLike):
    """Evaluate a cubic Bézier for a scalar or 1-D sequence of parameters."""
    a, b, c, d = np.asarray(points, dtype=float)
    u = np.asarray(samples, dtype=float)[..., None]
    v = 1.0 - u
    return v**3 * a + 3.0 * v**2 * u * b + 3.0 * v * u**2 * c + u**3 * d


def color_mix(first, second, amount: float) -> tuple[int, int, int]:
    return tuple(round(mix(a, b, amount)) for a, b in zip(first, second))


def shade(color, light: float) -> tuple[int, int, int]:
    return tuple(max(0, min(255, round(channel * light))) for channel in color)
