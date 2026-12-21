"""Layer AA foliage, flowers, ribbon and light on a black Pillow canvas."""

from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

from . import settings as s
from .geometry import PETAL_STEPS, disk_points, leaf, petals
from .layout import make_bouquet, stem_curves
from .maths import color_mix, cubic, mix, shade, smoothstep
from .timeline import flower_at, scene_at, wind

FLORETS = disk_points(173)
FLORET_COLOR = smoothstep(0.20, 0.94, np.linalg.norm(FLORETS, axis=1))
RIBBON_U = np.linspace(0.0, 1.0, 42)
STEM_U = np.linspace(0.0, 1.0, 64)
TEXTURE_WIDTH = 256
TEXTURE_HEIGHT = 112
TEXTURE_U_MIN, TEXTURE_U_SPAN = -0.30, 1.58
TEXTURE_V_MIN, TEXTURE_V_SPAN = -1.8, 3.6


@lru_cache(maxsize=320)
def petal_texture(warmth_index, light_index, hue_index):
    """Shade a petal in UV space before projecting it onto the cupped outline."""
    warmth = warmth_index / 64
    light = light_index / 64
    base, middle, tip = (
        np.asarray(color_mix(cool, warm, warmth)) for cool, warm in (
            (s.PETAL_BASE, s.CORAL_BASE), (s.PETAL_MID, s.CORAL_MID), (s.PETAL_TIP, s.CORAL_TIP),
        )
    )
    u = np.linspace(TEXTURE_U_MIN, TEXTURE_U_MIN + TEXTURE_U_SPAN, TEXTURE_WIDTH)[None, :]
    v = np.linspace(TEXTURE_V_MIN, TEXTURE_V_MIN + TEXTURE_V_SPAN, TEXTURE_HEIGHT)[:, None]
    ramp = mix(base, middle, smoothstep(0.01, 0.58, u)[..., None])
    ramp = mix(ramp, tip, smoothstep(0.47, 1.00, u)[..., None])
    ramp += hue_index * np.asarray((0.0, 2.0, 4.8))
    rib = v / (0.45 + 0.65 * np.sin(np.pi * np.clip(u, 0.0, 1.0)))
    fibres = np.cos(22.0 * rib + 0.75 * np.sin(9.0 * u)) ** 10
    fibres *= 0.57 + 0.43 * np.sin(4.3 * u + rib) ** 2
    grain = np.sin(486.0 * u + 59.0 * v) * np.sin(239.0 * u - 71.0 * v)
    lighting = 0.99 + 0.12 * np.exp(-((v + 0.26) / 0.41) ** 2) - 0.12 * smoothstep(-0.12, 1.08, v)
    crease = np.exp(-((v - 0.035 * np.sin(8 * u)) / 0.075) ** 2)
    lighting = lighting + (0.090 * fibres + 0.016 * grain - 0.21 * crease) * (1.0 - smoothstep(0.65, 1.03, u))
    transmission = 0.25 * smoothstep(0.73, 1.02, u) * (0.89 - 0.22 * v)
    pixels = mix(ramp * lighting[..., None] * light, np.array((255, 205, 192)), transmission[..., None])
    pixels = np.clip(np.rint(pixels), 0, 255).astype(np.uint8)
    return Image.fromarray(pixels)


@lru_cache(maxsize=1)
def worker_renderer(seed, duration, width, code_overlay):
    return Renderer(seed, duration, width, code_overlay)


def render_bytes(settings, seconds):
    """Return an RGB frame from the worker's process-local renderer."""
    return worker_renderer(*settings).frame(seconds).tobytes()


class Ink:
    """Draw in the same design coordinates at any raster resolution."""

    def __init__(self, image, scale, origin=(0.0, 0.0)):
        self.image = image
        self.draw = ImageDraw.Draw(image)
        self.scale = scale
        self.origin = np.asarray(origin)

    def coords(self, points):
        return np.rint((np.asarray(points) - self.origin) * self.scale).astype(int)

    def polygon(self, points, fill):
        self.draw.polygon([tuple(p) for p in self.coords(points).tolist()], fill=fill)

    def line(self, points, fill, width=1.0):
        self.draw.line([tuple(p) for p in self.coords(points).tolist()], fill=fill,
                       width=max(1, round(width * self.scale)), joint="curve")

    def ellipse(self, x, y, rx, ry, fill):
        ox, oy = self.origin
        self.draw.ellipse((
            round((x - rx - ox) * self.scale), round((y - ry - oy) * self.scale),
            round((x + rx - ox) * self.scale), round((y + ry - oy) * self.scale),
        ), fill=fill)


class Renderer:
    def __init__(self, seed, duration, width=s.WIDTH, code_overlay=True):
        self.duration = duration
        self.size = (width, round(width * s.HEIGHT / s.WIDTH))
        # Keep a sharper working raster without making a long export memory bound.
        self.scale = max(1.0, width * 1.5 / s.DESIGN_WIDTH)
        self.raster = tuple(round(n * self.scale) for n in (s.DESIGN_WIDTH, s.DESIGN_HEIGHT))
        self.bouquet = make_bouquet(seed)
        self.disks = {}
        for flower in self.bouquet.flowers:
            radius = flower.radius * 0.258
            extent = radius * 1.34 + 4.0
            side = round(extent * 2 * self.scale)
            disks = []
            for warmth in (0.0, 1.0):
                texture = Image.new("RGBA", (side, side))
                self.disk(Ink(texture, self.scale, (-extent, -extent)), radius,
                          mix(0.72, 1.0, flower.depth), flower.florets, warmth)
                disks.append(texture)
            self.disks[flower.phase] = tuple(disks)
        self.code_overlay = code_overlay
        self.font = ImageFont.load_default(size=max(5, round(8 * self.scale)))
        self.source = (
            [line for line in Path(__file__).with_name("geometry.py").read_text(encoding="utf-8").splitlines()
             if line.strip()]
            if code_overlay else []
        )
        y, x = np.mgrid[0:s.DESIGN_HEIGHT:4, 0:s.DESIGN_WIDTH:4]
        halo = np.exp(-0.5 * (((x - 271) / 146) ** 2 + ((y - 333) / 166) ** 2))
        reflection = np.exp(-0.5 * (((x - 269) / 109) ** 2 + ((y - 631) / 118) ** 2))
        aura = sum(
            np.exp(-0.5 * (((x - flower.x) / 43) ** 2 + ((y - flower.y) / 42) ** 2))
            for flower in self.bouquet.flowers
            if flower.depth > 0.7
        )
        self.glow = 0.38 * halo + 0.11 * reflection + 0.17 * aura

    def frame(self, seconds):
        scene = scene_at(seconds, self.duration)
        if scene.light > 0.0:
            glow = np.asarray(s.PINK_GLOW) + np.asarray(s.WARM_GLOW) * scene.warmth * 0.82
            pixels = (self.glow[:, :, None] * glow * scene.light).astype(np.uint8)
            image = Image.fromarray(pixels).resize(self.raster, Image.Resampling.BILINEAR)
        else:
            image = Image.new("RGB", self.raster)

        ink = Ink(image, self.scale)
        self.sparkles(image, scene)
        blooms = []
        for flower in self.bouquet.flowers:
            stem, bud, opening = flower_at(scene, flower)
            if stem <= 0.0:
                continue
            sway = wind(scene.phase, flower.phase, flower.depth, flower.radius)
            center = self.foliage(ink, flower, stem, sway, scene.phase)
            if bud > 0.0:
                blooms.append((center, flower, bud, opening))

        for center, flower, bud, opening in blooms:
            self.bloom(image, ink, center, flower, bud, opening, scene)
        if scene.ribbon > 0.0:
            self.ribbon(ink, scene.ribbon, scene.phase)
        self.loose_petals(image, ink, scene)
        if self.code_overlay and scene.light > 0.0:
            self.overlay(ink, scene)
        return image.resize(self.size, Image.Resampling.LANCZOS)

    def foliage(self, ink, flower, growth, sway, phase):
        bottom, top = stem_curves(flower, sway)
        low_growth = min(1.0, growth / 0.24)
        high_growth = max(0.0, (growth - 0.24) / 0.76)
        points = cubic(bottom, STEM_U * low_growth)
        if high_growth > 0.0:
            points = np.concatenate((points, cubic(top, STEM_U[1:] * high_growth)))

        light = mix(0.64, 1.0, flower.depth)
        for item in flower.leaves:
            unfurl = float(smoothstep(item.position, item.position + 0.26, high_growth))
            if unfurl < 0.01:
                continue
            base = cubic(top, item.position)
            flutter = np.sin(phase * np.pi * 8.0 + flower.phase + item.position * 9.0)
            edges = leaf(base, item.reach * unfurl, item.width * unfurl,
                         (item.lift + 2.8 * flutter) * unfurl,
                         twist=item.twist + 0.09 * flutter, taper=item.taper)
            self.paint_leaf(ink, edges, light * item.tint)

        base_color = shade(s.STEM_GREEN, light)
        width = mix(0.93, 1.64, flower.depth)
        nerves = np.gradient(points, axis=0)
        normals = nerves[:, ::-1] * (1, -1)
        normals /= np.maximum(1e-8, np.linalg.norm(normals, axis=1, keepdims=True))
        progress = np.linspace(0, low_growth * 0.24, len(STEM_U))
        if high_growth > 0.0:
            progress = np.concatenate((progress, 0.24 + high_growth * 0.76 * STEM_U[1:]))
        offset = normals * (width * (1.07 - 0.67 * progress))[:, None]
        lit_side = offset * (1 if np.mean(normals @ s.LIGHT_DIRECTION) > 0 else -1)
        ink.polygon(np.concatenate((points - lit_side, (points + lit_side)[::-1])), shade(base_color, 0.58))
        ink.polygon(np.concatenate((points - 0.29 * lit_side, (points + lit_side)[::-1])), base_color)
        ink.line(points + 0.78 * lit_side, shade(base_color, 1.33), 0.43)
        if flower.depth > 0.65:
            for i in range(7, len(points) - 3, 9):
                side = 1 if i % 2 else -1
                start = points[i] + side * offset[i] * 0.8
                end = start + side * normals[i] * (0.9 + 0.49 * np.sin(i + flower.phase)) + (0, -1.3)
                ink.line((start, end), shade(base_color, 1.13 if side < 0 else 0.67), 0.31)
        return points[-1]

    @staticmethod
    def paint_leaf(ink, edges, light):
        left, spine, right = edges
        green = shade(s.LEAF_GREEN, light)
        middle = len(spine) // 2
        if np.dot(right[middle] - left[middle], s.LIGHT_DIRECTION) > 0:
            left, right = right, left
        ink.polygon(np.concatenate((left, spine[::-1])), shade(green, 1.00))
        ink.polygon(np.concatenate((spine, right[::-1])), shade(green, 0.66))
        ink.polygon(np.concatenate((spine, mix(spine, left, 0.28)[::-1])), shade(green, 1.10))
        ink.line(spine, shade(green, 1.45), 0.62)
        for i in range(4, len(spine) - 5, 3):
            for edge in (left, right):
                ink.line((spine[i], mix(spine[i + 3], edge[i + 3], 0.81)), shade(green, 1.13), 0.39)

    @staticmethod
    def paint_petals(image, ink, mesh, warmth, lights, order, opacity=1.0, hues=None):
        pixels = (mesh - ink.origin) * ink.scale
        middle = PETAL_STEPS // 2
        for index in order:
            ridges = pixels[index]
            outline = np.concatenate((ridges[0], ridges[1:-1, -1], ridges[-1, ::-1]))
            padding = max(2, round(ink.scale * 2.5))
            corner = np.floor(outline.min(axis=0)).astype(int) - padding
            box = tuple(np.ceil(outline.max(axis=0)).astype(int) - corner + 1 + padding)
            ridge = ridges[len(ridges) // 2]
            origin = ridge[0]
            along = ridge[-1] - origin
            across = (ridges[-1, middle] - ridges[0, middle]) * 0.50
            basis = np.column_stack((along, across))
            if abs(np.linalg.det(basis)) < 1e-6:
                continue
            xy_to_uv = np.linalg.inv(basis)
            uv_to_texel = np.asarray(((TEXTURE_WIDTH - 1) / TEXTURE_U_SPAN,
                                      (TEXTURE_HEIGHT - 1) / TEXTURE_V_SPAN))
            coefficients = uv_to_texel[:, None] * xy_to_uv
            offset = coefficients @ (corner - origin) - uv_to_texel * (TEXTURE_U_MIN, TEXTURE_V_MIN)
            mapping = np.column_stack((coefficients, offset)).ravel()
            hue = 0 if hues is None else round(hues[index] * 3)
            texture = petal_texture(round(warmth * 32) * 2, round(lights[index] * 32) * 2, hue)
            patch = texture.transform(box, Image.Transform.AFFINE, mapping, Image.Resampling.BILINEAR,
                                      fillcolor=shade(s.PETAL_BASE, lights[index]))
            mask = Image.new("L", box)
            ImageDraw.Draw(mask).polygon(
                [tuple(p) for p in np.rint(outline - corner).astype(int)], fill=round(opacity * 255),
            )
            if hues is not None:
                shadow = mask.filter(ImageFilter.GaussianBlur(0.71 * ink.scale)).point(lambda p: p * 0.26)
                cast = tuple(corner + round(0.74 * ink.scale))
                color = (43, 3, 23, 255) if image.mode == "RGBA" else (43, 3, 23)
                if image.mode == "RGBA":
                    layer = Image.new("RGBA", box, color)
                    layer.putalpha(shadow)
                    image.alpha_composite(layer, cast)
                else:
                    image.paste(color, cast, shadow)
            image.paste(patch, tuple(corner), mask)

    def bloom(self, image, ink, center, flower, bud, opening, scene):
        x, y = center
        r = flower.radius
        depth = flower.depth
        light = mix(0.72, 1.0, depth)
        if depth < 0.4:
            extent = r * 1.17 + 7
            left, top = np.floor((center - extent) * self.scale).astype(int)
            side = round(extent * 2 * self.scale)
            local = Image.new("RGBA", (side, side))
            ink = Ink(local, self.scale, (left / self.scale, top / self.scale))

        self.sepals(ink, center, r, bud, opening, flower.bank, light)
        if opening < 0.70:
            self.bud(ink, center, r, bud, opening, light)
        if opening > 0.025:
            t = 2.0 * np.pi * scene.phase
            spin = 0.045 * np.sin(3.0 * t + flower.phase)
            flatten = flower.flatten + 0.022 * np.sin(4.0 * t + flower.phase)
            bank = flower.bank + 0.035 * np.sin(3.0 * t + flower.phase)
            wave = 0.038 * np.sin(5.0 * t + flower.angles * 2.0 + flower.phase)
            angles = flower.angles + wave
            count = len(angles) // 2
            delay = 0.07 * np.sin(flower.angles * 5 + flower.phase) + 0.08 * (np.arange(len(angles)) >= count)
            petal_progress = opening / flower.max_opening
            staged = opening + (smoothstep(0.0, 1.0, petal_progress - delay)
                                - smoothstep(0.0, 1.0, petal_progress)) * flower.max_opening
            staged = mix(staged, opening, smoothstep(0.79, 1.0, petal_progress))
            mesh = petals(angles, flower.lengths, flower.widths, flower.twists, np.maximum(0, staged), flatten, spin,
                          curl=flower.curls, droop=flower.droops, notch=flower.notches)
            c, q = np.cos(bank), np.sin(bank)
            mesh = mesh @ np.array(((c, q), (-q, c)))
            facing = np.column_stack((np.cos(angles + spin), np.sin(angles + spin))) @ np.array(((c, q), (-q, c)))
            sunlight = 0.94 + 0.13 * (facing @ np.asarray(s.LIGHT_DIRECTION))
            frontness = facing[:, 1]
            outer = np.argsort(frontness[:count])
            inner = np.argsort(frontness[count:]) + count
            self.paint_petals(local if depth < 0.4 else image, ink, mesh + center, scene.warmth,
                              flower.tints * light * sunlight, np.concatenate((outer, inner)),
                              hues=flower.hues)
            cool, warm = self.disks[flower.phase]
            disc = Image.blend(cool, warm, scene.warmth) if scene.warmth > 0.0 else cool
            unfurl = mix(0.13 / 0.258, 1.0, opening)
            size = (max(1, round(disc.width * unfurl)), max(1, round(disc.height * unfurl * (flatten + 0.045))))
            disc = disc.resize(size, Image.Resampling.BILINEAR).rotate(
                -np.degrees(bank), Image.Resampling.BICUBIC, expand=True,
            )
            left_edge, top_edge = ink.coords((x, y - 1.3)) - np.asarray(disc.size) // 2
            if depth < 0.4:
                local.alpha_composite(disc, (left_edge, top_edge))
            else:
                image.paste(disc, (left_edge, top_edge), disc)

        if depth < 0.4:
            local = local.filter(ImageFilter.GaussianBlur(mix(1.13, 0.58, depth / 0.4) * self.scale))
            image.paste(local, (left, top), local)

    @staticmethod
    def bud(ink, center, radius, growth, opening, light):
        x, y = center
        r = radius * 0.21 * growth * (1.0 - 0.37 * opening)
        ink.ellipse(x, y - r * 0.36, r, r * 0.86, shade((38, 76, 39), light))
        ink.ellipse(x - r * 0.13, y - r * 0.71, r * 0.71, r * 0.70, shade(s.PETAL_BASE, light))
        for j in (-1, 0, 1):
            color = shade((78, 120, 55), light * (1.0 - abs(j) * 0.19))
            a = (x + j * r * 0.19, y + r * 0.44)
            b = (x + j * r * 0.82, y - r * (0.55 + 0.23 * (j == 0)))
            ink.polygon((a, (x + j * r * 0.93 - 0.25 * r, y), b,
                         (x + j * r * 0.50 + 0.14 * r, y + 0.21 * r)), color)

    @staticmethod
    def sepals(ink, center, radius, growth, opening, bank, light):
        root = np.asarray(center) + (0, radius * 0.15 * growth)
        for i, direction in enumerate((-1.0, -0.53, 0.15, 0.73, 1.0)):
            size = radius * growth
            reach = size * (0.22 + 0.18 * opening) * direction + size * bank * 0.15
            lift = -size * (0.20 + 0.18 * (1 - abs(direction)))
            left, spine, right = leaf(root, reach, size * 0.048, lift)
            green = shade((63, 109, 47), light * (1.14 - i * 0.10))
            ink.polygon(np.concatenate((left, right[::-1])), green)
            ink.line(spine, shade(green, 1.24), 0.49)

    @staticmethod
    def disk(ink, radius, light, tints, warmth):
        image = ink.image
        ink.ellipse(0.64, radius * 0.13, radius * 1.10, radius * 1.08, (49, 12, 17, 174))
        ink.ellipse(0.7, radius * 0.16, radius * 1.03, radius * 1.03, shade((104, 52, 21), light))
        edge = color_mix(s.CENTER_EDGE, (255, 188, 63), warmth)
        y, x = np.indices((image.height, image.width))
        x = (x / ink.scale + ink.origin[0]) / radius
        y = (y / ink.scale + ink.origin[1]) / radius
        distance = np.hypot(x, y)
        z = np.sqrt(np.maximum(0.0, 1.0 - distance**2))
        lx, ly = s.LIGHT_DIRECTION
        illumination = (0.53 + 0.43 * np.maximum(0, 0.68 * z + 0.62 * (x * lx + y * ly))) * light
        tones = mix(np.asarray(s.CENTER_CORE), np.asarray(edge), smoothstep(0.08, 0.93, distance)[..., None])
        rgb = np.clip(tones * illumination[..., None], 0, 255).astype(np.uint8)
        dome = Image.fromarray(rgb).convert("RGBA")
        dome.putalpha(Image.fromarray((255 * (1 - smoothstep(0.985, 1.015, distance))).astype(np.uint8)))
        image.alpha_composite(dome)
        for j in range(173):
            px, py = FLORETS[j]
            cx, cy = px * radius * 0.94, py * radius * 0.94
            floret = radius * (0.057 + 0.025 * tints[j])
            gold = color_mix(s.CENTER_CORE, edge, FLORET_COLOR[j])
            z = np.sqrt(max(0.0, 1.0 - px**2 - py**2))
            glow = 0.68 + 0.40 * max(0, 0.74 * z + 0.65 * (px * lx + py * ly))
            hue = shade(gold, light * glow * mix(0.91, 1.29, tints[j]))
            ink.ellipse(cx - lx * floret * 0.38, cy - ly * floret * 0.38,
                        floret * 0.93, floret * 0.76, shade(hue, 0.52))
            ink.ellipse(cx, cy, floret * 0.81, floret * 0.69, hue)
            if tints[j] > 0.43:
                ink.ellipse(cx + lx * floret * 0.39, cy + ly * floret * 0.39,
                            floret * 0.26, floret * 0.23, shade(hue, 1.61))
            if j > 131 and tints[j] > 0.83:
                pollen = floret * 0.26
                ink.ellipse(px * radius * 1.14, py * radius * 1.14, pollen, pollen,
                            shade((255, 196, 83), light * glow))

    def sparkles(self, image, scene):
        color = color_mix((244, 150, 185), (255, 174, 109), scene.warmth)
        ink = Ink(image, self.scale)
        ink.draw = ImageDraw.Draw(image, "RGBA")
        for i, spark in enumerate(self.bouquet.sparkles):
            angle = 2.0 * np.pi * (scene.phase * (2 + i % 3) + spark.phase)
            pulse = (0.5 + 0.5 * np.cos(angle)) ** (2 + i % 3) * scene.light * spark.speed
            if pulse < 0.038:
                continue
            x = spark.x + 7.0 * np.sin(angle / (2 + i % 3) + i)
            y = spark.y + 5.5 * np.cos(angle + i)
            r = spark.size * (0.55 + 0.45 * pulse)
            ink.ellipse(x, y, r * 2.2, r * 2.2, (*color, round(pulse * 12)))
            ink.ellipse(x, y, r, r, (*color, round(pulse * 147)))
            if i % 9 == 0 and pulse > 0.3:
                ink.line(((x - 2.6 * r, y), (x + 2.6 * r, y)), (*color, round(pulse * 112)), 0.46)
                ink.line(((x, y - 3.6 * r), (x, y + 3.6 * r)), (*color, round(pulse * 125)), 0.46)

    def loose_petals(self, image, ink, scene):
        for i, part in enumerate(self.bouquet.loose_petals):
            u = (scene.phase - part.phase) / 0.32
            if not 0.0 < u < 1.0:
                continue
            fade = float(smoothstep(0.0, 0.18, u) * (1.0 - smoothstep(0.72, 1.0, u)))
            direction = -1 if part.x < s.KNOT[0] else 1
            flutter = 15.5 * u + 1.2 * np.sin(5.2 * u + i) + i
            x = part.x + direction * 45 * u + np.sin(flutter * 0.65) * 13 * u
            y = part.y + 163 * (u ** 1.22) * part.speed + 4 * u * np.cos(flutter)
            rotation = 1.4 + i * 1.7 + 3.7 * u + 0.56 * np.sin(flutter)
            tilt = 0.16 + 0.81 * np.cos(flutter * 0.68)**2
            mesh = petals([rotation], [part.size], [part.size * 0.30], [0.12], 1.0, tilt,
                          curl=1.0 + 0.21 * np.sin(flutter), notch=0.90)
            self.paint_petals(image, ink, mesh + (x, y), scene.warmth, np.array([0.87]), [0], fade)

    @staticmethod
    def ribbon(ink, amount, phase):
        """Satin ribbons follow two cubic boundaries with across-width shading."""
        gold = s.RIBBON_GOLD
        flutter = 2.6 * np.sin(phase * np.pi * 6.0)
        ox, oy = s.KNOT
        scale = 0.70 + 0.30 * amount
        k = np.asarray((ox, oy))

        def silk(edge_a, edge_b, light, cut=False):
            a = cubic(edge_a, RIBBON_U) * scale + k
            b = cubic(edge_b, RIBBON_U) * scale + k
            if cut:
                # Bring the middle of the lower edge up to cut the fishtail.
                a[-1] += (0.0, 2.0)
            bands = 17
            for j in range(bands):
                u = j / bands
                v = (j + 1.0) / bands
                left, right = mix(a, b, u), mix(a, b, v)
                if cut:
                    left[-1, 1] -= 9.0 * (1.0 - abs(2.0 * u - 1.0))
                    right[-1, 1] -= 9.0 * (1.0 - abs(2.0 * v - 1.0))
                angle = (u - 0.32) * np.pi
                across = right - left
                length = np.linalg.norm(across, axis=1)
                normal = across / np.maximum(length[:, None], 1e-8)
                facing = normal @ np.asarray(s.LIGHT_DIRECTION)
                lustre = 0.45 + 0.49 * max(0.0, np.cos(angle)) ** 2.3 + 0.13 * np.mean(facing)
                ink.polygon(np.concatenate((left, right[::-1])), shade(gold, amount * light * lustre))
            ink.line(a, shade(gold, amount * light * 0.82), 0.52)

        silk(((-7, 4), (-19, 21), (-17, 49), (-53 + flutter, 70)),
             ((2, 7), (-2, 31), (-14, 61), (-35 + flutter, 75)), 0.83, True)
        silk(((1, 5), (35, 16), (37, 54), (68 - flutter, 66)),
             ((10, 2), (43, 10), (49, 47), (82 - flutter, 54)), 0.96, True)

        for direction, lift, span in ((-1, -5, 66), (1, 1, 63)):
            def bow_points(points):
                return [(direction * x, y + lift * x / span) for x, y in points]

            silk(bow_points(((3, 0), (17, -19), (span - 8, -41), (span, -20))),
                 bow_points(((3, 5), (25, -4), (span - 28, -16), (span, -20))), 1.08)
            silk(bow_points(((span, -20), (span + 10, 4), (28, 24), (3, 5))),
                 bow_points(((span, -20), (span - 14, -4), (24, 1), (3, 0))), 0.79)
            silk(bow_points(((5, 3), (17, 4), (34, 11), (46, 3))),
                 bow_points(((5, 6), (21, 12), (37, 13), (46, 3))), 0.99)

        silk(((-9, -7), (-14, 0), (-11, 9), (-7, 11)),
             ((8, -7), (15, -2), (11, 10), (6, 10)), 1.11)

    def overlay(self, ink, scene):
        rows = 5
        step = 10
        cursor = scene.phase * 18.0
        offset = (cursor % 1.0) * step
        for i in range(rows + 2):
            row_y = 895 + i * step - offset
            alpha = float(smoothstep(894, 911, row_y) * (1.0 - smoothstep(934, 954, row_y)))
            if alpha <= 0.0:
                continue
            index = (int(cursor) + i) % len(self.source)
            fill = shade((174, 119, 144), 0.66 * scene.light * alpha)
            ink.draw.text((32 * self.scale, row_y * self.scale),
                          f"{index + 1:02d}  {self.source[index][:85]}",
                          font=self.font, fill=fill)
