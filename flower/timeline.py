"""Map a repeating time to wind, growth, bloom and lighting."""

from dataclasses import dataclass
from math import cos, sin, tau

from .maths import smoothstep
from .settings import BLOOM, BUD_GROW, COOL_DOWN, RETURN, STEM_GROW, WARM_UP


@dataclass(frozen=True)
class Scene:
    phase: float
    growth_clock: float
    warmth: float
    light: float
    ribbon: float


def scene_at(seconds: float, duration: float) -> Scene:
    phase = seconds % duration / duration
    # Run growth backwards with zero speed as the silhouette vanishes.
    rewind = float(smoothstep(*RETURN, phase))
    growth_clock = (1.0 - rewind) * min(phase, RETURN[0])
    light = float(smoothstep(0.10, 0.43, growth_clock))
    warmth = float(smoothstep(*WARM_UP, phase) * (1.0 - smoothstep(*COOL_DOWN, phase)))
    ribbon = float(smoothstep(0.10, 0.235, growth_clock))
    return Scene(phase, growth_clock, warmth, light, ribbon)


def flower_at(scene, flower):
    clock = scene.growth_clock - flower.delay
    stem = float(smoothstep(*STEM_GROW, clock))
    bud = float(smoothstep(*BUD_GROW, clock) * smoothstep(0.88, 1.0, stem))
    opening = float(smoothstep(*BLOOM, clock)) * flower.max_opening
    return stem, bud, opening


def wind(phase: float, offset: float, depth: float, radius: float = 54.0):
    t = tau * phase
    beat = 2 if radius >= 55 else 3 if radius >= 43 else 4
    return (
        (4.4 * sin(beat * t + offset) + 1.6 * sin((beat + 2) * t - offset)) * (0.7 + 0.3 * depth),
        2.45 * cos(beat * t + offset + 0.6),
    )
