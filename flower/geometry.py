"""Sample the petals and leaves as projected surfaces."""

import numpy as np

from .maths import cubic, smoothstep
from .settings import PETAL_CUP

PETAL_STEPS = 22
GOLDEN_ANGLE = np.pi * (3.0 - np.sqrt(5.0))


def petal_cup(u, side, opening, cup=PETAL_CUP):
    """Lift the petal tip and edges, with extra lift while the bud opens."""
    return (
        cup * (0.54 * np.sin(np.pi * u) + 0.66 * u**2 + 0.46 * side**2 * np.sin(np.pi * u))
        + (1.0 - opening) * 0.78 * u
    )


def petals(angles, lengths, widths, twists, opening, flatten, spin=0.0,
           *, curl=1.0, droop=0.0, notch=0.0):
    """Return a (petal, ridge/edge, sample, xy) mesh in local flower coordinates.

    Cross sections run from left edge through ridge to right edge.
    Angles run around the flower in its own plane.
    """
    u = np.linspace(0.0, 1.0, PETAL_STEPS + 1)[None, None, :]
    side = np.linspace(-1.0, 1.0, 9)[None, :, None]
    length = np.asarray(lengths)[:, None, None]
    width = np.asarray(widths)[:, None, None]
    twist = np.asarray(twists)[:, None, None]
    angle = (np.asarray(angles) + spin)[:, None, None]
    opening = np.asarray(opening)[..., None, None]
    curl = np.asarray(curl)[..., None, None]
    droop = np.asarray(droop)[..., None, None]
    notch = np.asarray(notch)[..., None, None]
    spread = 0.20 + 0.80 * opening
    # Leave more width in the shoulder so the tips read as soft lobes.
    profile = np.sin(np.pi * u) ** 0.51 * (0.54 + 0.46 * u) + 0.041 * (1.0 - u)
    profile = profile + (0.20 * notch) * smoothstep(0.58, 1.0, u)
    tip = np.exp(-((side - 1.7 * twist) / 0.31) ** 2) + 0.24 * np.sin(8.1 * side + 9 * twist)
    radial = length * (0.12 + 0.88 * u * spread
                       - (0.012 * side**2 + 0.039 * notch * tip) * smoothstep(0.70, 1.0, u))
    lateral = width * side * profile * (0.54 + 0.46 * opening) + length * twist * np.sin(np.pi * u)
    height = length * (petal_cup(u, side, opening, PETAL_CUP * curl) * spread
                       - droop * u**3 * opening)
    x = radial * np.cos(angle) - lateral * np.sin(angle)
    y = (radial * np.sin(angle) + lateral * np.cos(angle)) * flatten - height * 0.68
    return np.stack((x, y), axis=-1)


def leaf(origin, reach, width, lift, samples=25, *, twist=0.0, taper=0.85):
    """Return two edges and a curved midrib for a lance-shaped leaf."""
    u = np.linspace(0.0, 1.0, samples)
    x, y = origin
    midrib = cubic(
        ((x, y), (x + 0.25 * reach, y + 0.11 * lift),
         (x + 0.68 * reach, y + 0.74 * lift), (x + reach, y + lift)),
        u,
    )
    tangent = np.gradient(midrib, axis=0)
    normal = tangent[:, ::-1] * (-1.0, 1.0)
    normal /= np.maximum(np.linalg.norm(normal, axis=1, keepdims=True), 1e-9)
    profile = (np.sin(np.pi * u) ** taper) * (1.0 + 0.05 * np.sin(20.0 * np.pi * u))
    offset = normal * (width * profile)[:, None]
    fold = twist * np.sin(np.pi * (u - 0.13))
    return midrib - offset * (0.72 - fold[:, None]), midrib, midrib + offset * (1.0 + fold[:, None])


def disk_points(count):
    """Distribute florets at nearly constant density on a Vogel spiral."""
    i = np.arange(count, dtype=float)
    radius = np.sqrt((i + 0.45) / count)
    angle = GOLDEN_ANGLE * i
    return np.column_stack((radius * np.cos(angle), radius * np.sin(angle)))
