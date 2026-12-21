"""Canvas, composition, timing and lighting controls."""

WIDTH = 1080
HEIGHT = 1920
DESIGN_WIDTH = 540
DESIGN_HEIGHT = 960
DEFAULT_SEED = 73
DEFAULT_DURATION = 14.0
DEFAULT_FPS = 60

# One (x, y, radius, depth) spec per stem. Depth orders the bloom and grades its light.
FLOWER_LAYOUT = (
    (169, 258, 49, 0.17),
    (369, 248, 46, 0.26),
    (311, 307, 44, 0.08),
    (99, 389, 35, 0.30),
    (443, 397, 34, 0.33),
    (274, 205, 61, 0.86),
    (124, 313, 57, 0.71),
    (396, 326, 61, 0.77),
    (242, 353, 76, 1.00),
    (152, 446, 50, 0.91),
    (333, 449, 58, 0.94),
)
STEM_COUNT = len(FLOWER_LAYOUT)
KNOT = (271, 715)
STEM_FOOT = 856
PETAL_COUNT = 15
PETAL_CUP = 0.21
PETAL_BASE = (140, 0, 62)
PETAL_MID = (240, 35, 118)
PETAL_TIP = (255, 145, 196)
CORAL_BASE = (180, 18, 34)
CORAL_MID = (255, 68, 72)
CORAL_TIP = (255, 165, 135)
CENTER_EDGE = (245, 170, 47)
CENTER_CORE = (135, 64, 25)
STEM_GREEN = (64, 112, 61)
LEAF_GREEN = (48, 100, 67)
RIBBON_GOLD = (230, 189, 108)
PINK_GLOW = (68, 13, 40)
WARM_GLOW = (67, 21, 13)
LIGHT_DIRECTION = (-0.59, -0.81)

STEM_GROW = (0.018, 0.275)
BUD_GROW = (0.152, 0.284)
BLOOM = (0.247, 0.438)
WARM_UP = (0.455, 0.595)
COOL_DOWN = (0.685, 0.826)
RETURN = (0.837, 1.0)
