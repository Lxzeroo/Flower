"use strict";

const TULIP_POSITIONS = [
  [201, 180], [253, 154], [303, 166], [355, 188],
  [149, 224], [193, 232], [248, 211], [307, 217], [384, 227],
  [127, 281], [170, 268], [231, 267], [280, 254], [338, 265], [408, 280],
  [146, 328], [205, 316], [258, 314], [312, 313], [371, 322], [401, 338],
  [181, 371], [236, 367], [295, 362], [345, 372],
];
const TULIP_KNOT = [270, 526];

function makeTulips(seed) {
  const random = seededRandom(seed);
  const tulips = TULIP_POSITIONS.map(([x, y], index) => {
    const depth = lerp(.52, 1, index / (TULIP_POSITIONS.length - 1));
    return {
      x: x + lerp(-9, 9, random()), y: y + lerp(-9, 9, random()),
      height: lerp(49, 65, random()) * lerp(.84, 1.08, depth),
      width: lerp(.68, .97, random()), tilt: (x - 270) * .0019 + lerp(-.34, .34, random()),
      depth, hue: random(), shade: lerp(.86, 1.14, random()),
      root: [270 + (index - 12) * 2.0 + lerp(-7, 7, random()), lerp(688, 711, random())],
      knot: [TULIP_KNOT[0] + lerp(-5, 5, random()), TULIP_KNOT[1]],
      bend: lerp(-28, 28, random()), phase: random() * TAU,
      delay: lerp(0, .104, random()), bloom: lerp(.66, 1.0, random()),
      leaf: {at: lerp(.28, .72, random()), length: lerp(61, 122, random()), twist: lerp(.7, 1.32, random())},
    };
  });
  const dust = Array.from({length: 41}, () => ({
    x: lerp(80, 465, random()), y: lerp(115, 565, random()),
    phase: random(), size: lerp(.45, 1.7, random()), speed: 1 + Math.floor(random() * 3),
  }));
  return {tulips, dust};
}

function tulipColours(hexes, heat, variation, brightness) {
  const normal = hexes.map(rgb);
  const warm = [[159, 29, 21], [253, 108, 58], [255, 208, 139]];
  const cool = [[112, 20, 76], [233, 71, 134], [255, 181, 200]];
  const tone = variation > .51 ? warm : cool;
  return normal.map((colour, i) => blend(
    blend(colour, tone[i], .28 * Math.abs(2 * variation - 1)), warm[i], heat * .44
  ).map(channel => Math.min(255, channel * brightness)));
}

function tulipPetal(ctx, base, middle, tip, points, lighting, vein) {
  const gradient = ctx.createLinearGradient(-.33, -.87, .20, -.05);
  gradient.addColorStop(0, colour(tip, lighting));
  gradient.addColorStop(.41, colour(middle, lighting));
  gradient.addColorStop(1, colour(base, lighting * .73));
  const path = new Path2D();
  path.moveTo(0, 0);
  points.forEach(segment => path.bezierCurveTo(...segment));
  path.closePath();
  ctx.fillStyle = gradient;
  ctx.fill(path);
  ctx.strokeStyle = colour(tip, lighting * .92);
  ctx.lineWidth = .007;
  ctx.stroke(path);
  ctx.save();
  ctx.clip(path);
  for (let i = -2; i <= 2; i++) {
    const shift = i * .041;
    ctx.strokeStyle = i === 0 ? "#fff5cd52" : "#fff0be29";
    ctx.lineWidth = i === 0 ? .011 : .006;
    ctx.beginPath();
    ctx.moveTo(vein * .03 + shift * .35, -.11);
    ctx.bezierCurveTo(vein * .095 + shift, -.30, vein * .39 + shift, -.63, vein * .43 + shift * 1.4, -.93);
    ctx.stroke();
  }
  ctx.restore();
}

function tulipHead(ctx, flower, x, y, progress, openness, t, wind, tones) {
  if (progress <= .01) return;
  const [base, middle, tip] = tones;
  const size = flower.height * lerp(.36, 1, progress);
  const spread = lerp(.52, 1, openness);
  ctx.save();
  ctx.translate(x, y + 2);
  ctx.rotate(flower.tilt + wind * .071 * Math.sin(t * 3 + flower.phase));
  ctx.scale(size * flower.width * spread, size);
  ctx.globalAlpha = smoothstep(0, .21, progress);
  // The back petals make the dark inside of the cup visible above the front rim.
  tulipPetal(ctx, base, middle, tip, [
    [-.40, -.22, -.56, -.67, -.39, -.85],
    [-.36, -.95, -.13, -.98, .04, -.89],
    [.24, -.79, .29, -.21, 0, 0],
  ], .71, -.50);
  tulipPetal(ctx, base, middle, tip, [
    [-.15, -.26, -.11, -.65, .03, -.85],
    [.17, -1.03, .39, -.95, .48, -.81],
    [.51, -.52, .29, -.06, 0, 0],
  ], .81, .66);
  tulipPetal(ctx, base, middle, tip, [
    [-.21, -.15, -.31, -.48, -.21, -.85],
    [-.11, -.98, .09, -.99, .20, -.88],
    [.31, -.66, .18, -.12, 0, 0],
  ], .96, .04);
  const mouth = .70 + .16 * openness;
  tulipPetal(ctx, base, middle, tip, [
    [-.38, -.12, -.57, -.45, -.55 * spread, -mouth],
    [-.44, -.86, -.23, -.76, -.12, -.60],
    [.02, -.40, .12, -.15, 0, 0],
  ], 1.09, -.68);
  tulipPetal(ctx, base, middle, tip, [
    [.18, -.09, .46, -.23, .54 * spread, -mouth],
    [.43, -.82, .25, -.78, .12, -.56],
    [-.01, -.39, -.08, -.13, 0, 0],
  ], .88, .69);
  tulipPetal(ctx, base, middle, tip, [
    [-.29, -.09, -.39, -.49, -.29, -.67],
    [-.25, -.79, -.15, -.80, -.04, -.73],
    [.07, -.81, .19, -.76, .26, -.66],
    [.36, -.41, .27, -.11, 0, 0],
  ], 1.09, -.06);
  ctx.restore();
}

function tulipRibbon(ctx, amount) {
  if (amount <= .005) return;
  ctx.save();
  ctx.translate(...TULIP_KNOT);
  ctx.globalAlpha = amount;
  ctx.scale(lerp(.78, 1, amount), lerp(.78, 1, amount));
  const satin = ctx.createLinearGradient(-30, -50, 38, 130);
  satin.addColorStop(0, "#fff0bb");
  satin.addColorStop(.22, "#e3b674");
  satin.addColorStop(.36, "#997045");
  satin.addColorStop(.58, "#f5ce89");
  satin.addColorStop(1, "#9c683a");
  ctx.fillStyle = satin;
  ctx.strokeStyle = "#f1ca8cbc";
  ctx.lineWidth = .8;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.beginPath();
    ctx.moveTo(5, 3);
    ctx.bezierCurveTo(37, 23, 38, 92, 71, 121);
    ctx.lineTo(52, 116);
    ctx.lineTo(45, 134);
    ctx.bezierCurveTo(23, 98, 25, 38, -2, 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(2, -1);
    ctx.bezierCurveTo(18, -8, 42, -42, 67, -36);
    ctx.bezierCurveTo(76, -32, 86, -10, 71, -1);
    ctx.bezierCurveTo(51, 12, 17, 13, 2, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "#77492e95";
    ctx.beginPath();
    ctx.moveTo(7, 2);
    ctx.quadraticCurveTo(40, -1, 68, -24);
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = "#e1b577";
  ctx.beginPath();
  ctx.ellipse(0, 3, 10, 8, -.14, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function glyphPattern(ctx, detail) {
  const tile = document.createElement("canvas");
  tile.width = 78 * detail;
  tile.height = 81 * detail;
  const ink = tile.getContext("2d");
  const random = seededRandom(193);
  ink.scale(detail, detail);
  ink.font = "4.8px monospace";
  for (let y = 4; y <= 81; y += 4.5) {
    for (let x = 0; x < 78; x += 3.9) {
      ink.fillStyle = random() < .76 ? "#0f090dad" : "#fff1bc9c";
      ink.fillText("·.:+=*xo"[Math.floor(random() * 8)], x, y);
    }
  }
  return ctx.createPattern(tile, "repeat");
}

function tulipCode(ctx, seconds, visibility) {
  const lines = TULIP_SOURCE;
  const cursor = seconds * 4.2;
  ctx.save();
  ctx.beginPath();
  ctx.rect(72, 729, 397, 219);
  ctx.clip();
  ctx.font = "7.8px monospace";
  const glyph = ctx.measureText("M").width;
  const sourceIndex = Math.floor(cursor);
  for (let i = 0; i < 25; i++) {
    const y = 738 + i * 9.3 - cursor % 1 * 9.3;
    const index = (sourceIndex + i) % lines.length;
    ctx.globalAlpha = .73 * visibility * smoothstep(729, 751, y) * (1 - smoothstep(917, 949, y));
    ctx.fillStyle = "#817078";
    ctx.fillText(String(index + 1).padStart(3, " "), 76, y);
    let x = 101;
    for (const token of lines[index].slice(0, 84).split(/(\b(?:const|let|function|return|if|for)\b|\b\d+(?:\.\d+)?\b)/)) {
      ctx.fillStyle = /^\d/.test(token) ? "#e5ad86" : /^(const|let|function|return|if|for)$/.test(token) ? "#df89a6" : "#d5beb1";
      ctx.fillText(token, x, y);
      x += token.length * glyph;
    }
  }
  ctx.restore();
}

function renderTulips(ctx, seconds, scene, colours, wind, overlay, cache) {
  const {width, height} = ctx.canvas;
  const phase = (seconds % DURATION) / DURATION;
  const t = phase * TAU;
  const clock = Math.min(phase, .82) * (1 - smoothstep(.845, 1, phase));
  const warmth = smoothstep(.46, .64, phase) * (1 - smoothstep(.73, .83, phase));
  const scale = Math.min(width / 540, height / 960);
  const detail = Math.max(1, Math.ceil(scale));
  if (cache.detail !== detail) {
    const layer = document.createElement("canvas");
    layer.width = 540 * detail;
    layer.height = 725 * detail;
    const ink = layer.getContext("2d");
    Object.assign(cache, {detail, layer, ink, glyphs: glyphPattern(ink, detail)});
  }
  const {layer, ink, glyphs} = cache;
  ink.clearRect(0, 0, layer.width, layer.height);
  ink.save();
  ink.scale(detail, detail);
  const heads = [];
  const light = smoothstep(.08, .28, clock);
  for (const bloom of scene.tulips) {
    const growth = smoothstep(.015, .30, clock - bloom.delay);
    const tipGrowth = smoothstep(.17, .36, clock - bloom.delay);
    const openness = smoothstep(.25, .48, clock - bloom.delay) * bloom.bloom;
    const sway = (bloom.height > 57 ? 4.2 : 6.2) * wind * Math.sin(t * (bloom.height > 57 ? 2 : 3) + bloom.phase);
    const head = [bloom.x + sway, bloom.y + 2.3 * Math.cos(t * 3 + bloom.phase) * wind];
    const bottom = [bloom.root, [bloom.root[0], 644], [bloom.knot[0] + bloom.bend * .1, 563], bloom.knot];
    const top = [bloom.knot, [266 + (bloom.x - 270) * .22 - bloom.bend, 444],
      [head[0] + bloom.bend * .66, head[1] + 90], head];
    const growTop = Math.max(0, (growth - .28) / .72);
    strokeCurve(ink, bottom, Math.min(1, growth / .28), .59 + bloom.depth * .33, 2.1);
    strokeCurve(ink, top, growTop, .52 + bloom.depth * .38, lerp(1.1, 2.1, bloom.depth));
    const leafGrowth = smoothstep(bloom.leaf.at, bloom.leaf.at + .25, growTop);
    if (leafGrowth > .01) {
      leaf(ink, ...cubic(top, bloom.leaf.at), bloom.leaf.length * leafGrowth,
        .12 * bloom.leaf.twist, (bloom.x < 270 ? -2.07 : -1.08) + sway * .014, bloom.depth);
    }
    if (tipGrowth > .01) heads.push([bloom, ...cubic(top, growTop), tipGrowth, openness]);
  }
  for (const head of heads) {
    const bloom = head[0];
    const tones = tulipColours(colours, warmth, bloom.hue, bloom.shade * lerp(.70, 1, bloom.depth));
    tulipHead(ink, ...head, t, wind, tones);
  }
  tulipRibbon(ink, smoothstep(.10, .255, clock));
  ink.restore();
  ink.globalCompositeOperation = "source-atop";
  ink.globalAlpha = .43;
  ink.fillStyle = glyphs;
  ink.fillRect(0, 0, layer.width, layer.height);
  ink.globalAlpha = 1;
  ink.globalCompositeOperation = "source-over";

  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  ctx.translate((width - 540 * scale) / 2, (height - 960 * scale) / 2);
  ctx.scale(scale, scale);
  const halo = ctx.createRadialGradient(270, 295, 4, 270, 327, 214);
  halo.addColorStop(0, `rgba(123,40,57,${light * (.14 + warmth * .07)})`);
  halo.addColorStop(1, "#00000000");
  ctx.fillStyle = halo;
  ctx.fillRect(55, 85, 430, 480);
  for (const mote of scene.dust) {
    const angle = (phase * mote.speed + mote.phase) * TAU;
    const twinkle = (.5 + .5 * Math.sin(angle)) ** 6 * light;
    ctx.fillStyle = `rgba(251,223,173,${twinkle * .72})`;
    const x = mote.x + wind * Math.cos(angle) * 11;
    const y = mote.y + Math.sin(angle * 2) * 7;
    ctx.fillRect(x, y, mote.size, mote.size);
  }
  ctx.drawImage(layer, 0, 0, 540, 725);
  const sprites = textures(warmth, detail, colours, cache);
  for (let i = 0; i < 12; i += 1) {
    const u = (phase * (i % 3 + 1) + scene.dust[i].phase) % 1;
    const opacity = smoothstep(0, .17, u) * (1 - smoothstep(.67, 1, u)) * light;
    ctx.save();
    ctx.globalAlpha = opacity * .59;
    ctx.translate(105 + i * 30 + (12 + 10 * wind) * Math.sin(TAU * u + i), 142 + 524 * u);
    ctx.rotate(u * TAU * 2 + .5 * Math.sin(11 * u + i));
    ctx.drawImage(sprites.sharp[i % 3], -5, -2, 10 + 5 * (i % 3), 2.1 + Math.abs(Math.sin(u * TAU)) * 3.5);
    ctx.restore();
  }
  if (overlay) {
    const visibility = smoothstep(.01, .06, phase) * (1 - smoothstep(.94, .985, phase));
    if (visibility > 0) tulipCode(ctx, seconds % DURATION, visibility);
  }
  ctx.restore();
}

const TULIP_SOURCE = [makeTulips, tulipHead, renderTulips].flatMap(fn => fn.toString().split("\n"));
