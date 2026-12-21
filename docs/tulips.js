"use strict";

const TULIP_POSITIONS = [
  [173, 174], [226, 147], [276, 150], [320, 154], [368, 174],
  [125, 214], [171, 219], [215, 204], [262, 199], [311, 207], [357, 213], [407, 216],
  [95, 262], [144, 260], [191, 253], [238, 252], [285, 247], [333, 250], [381, 255], [434, 262],
  [84, 311], [128, 315], [175, 302], [222, 301], [274, 294], [324, 302], [370, 300], [417, 304], [457, 314],
  [108, 356], [152, 351], [198, 348], [247, 350], [298, 346], [348, 348], [395, 351], [436, 359],
  [168, 397], [215, 401], [266, 394], [310, 400], [359, 393], [400, 389],
];
const DAFFODIL_POSITIONS = new Set([2, 5, 10, 14, 19, 24, 29, 34, 39]);
const TULIP_KNOT = [270, 526];
const PALETTES = [
  [[117, 24, 63], [237, 87, 142], [255, 205, 222]],
  [[89, 10, 23], [203, 30, 50], [255, 88, 77]],
  [[141, 82, 17], [249, 178, 30], [255, 236, 153]],
  [[127, 128, 111], [235, 229, 212], [255, 252, 235]],
];
const BASE_SWATCHES = ["#8c003e", "#f02376", "#ff91c4"];
const FIRST_OPEN = 2.40;
const OPEN_SPACING = .166;
const OPEN_DURATION = .155;

function makeTulips(seed) {
  const random = seededRandom(seed);
  const flowers = TULIP_POSITIONS.map(([x, y], index) => {
    const depth = lerp(.58, 1, index / (TULIP_POSITIONS.length - 1));
    const daffodil = DAFFODIL_POSITIONS.has(index);
    return {
      daffodil, x: x + lerp(-7, 7, random()), y: y + lerp(-8, 8, random()),
      height: lerp(44, 61, random()) * lerp(.88, 1.08, depth),
      width: lerp(.82, 1.03, random()), tilt: (x - 270) * .002 + lerp(-.32, .32, random()),
      view: lerp(.26, .87, random()), spin: random() * TAU, depth,
      variety: (index + Math.floor(index / 5) + (seed & 3)) % PALETTES.length,
      shade: lerp(.89, 1.10, random()),
      root: [270 + (index / 42 - .5) * 71 + lerp(-4, 4, random()), lerp(688, 711, random())],
      knot: [TULIP_KNOT[0] + lerp(-5, 5, random()), TULIP_KNOT[1]],
      bend: lerp(-31, 31, random()), phase: random() * TAU,
      delay: lerp(0, .067, random()), bloom: lerp(.71, 1.0, random()),
      order: random(),
      leaf: {at: lerp(.22, .64, random()), length: lerp(62, 121, random()), twist: lerp(.7, 1.32, random())},
    };
  });
  [...flowers].sort((a, b) => a.order - b.order).forEach((flower, index) => {
    flower.startsAt = FIRST_OPEN + index * OPEN_SPACING;
  });
  const dust = Array.from({length: 41}, () => ({
    x: lerp(80, 465, random()), y: lerp(115, 565, random()),
    phase: random(), size: lerp(.45, 1.7, random()), speed: 1 + Math.floor(random() * 3),
  }));
  return {tulips: flowers.filter(flower => !flower.daffodil),
    daffodils: flowers.filter(flower => flower.daffodil), flowers, dust};
}

function tulipColours(palette, changes, variation) {
  return palette.map((tone, i) => tone.map((channel, j) => Math.max(0, Math.min(255,
    channel * variation + changes[i][j] * .57
  ))));
}

function contour(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i];
    const [nx, ny] = points[(i + 1) % points.length];
    ctx.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
  }
  ctx.closePath();
}

const PETAL_SAMPLES = Array.from({length: 15}, (_, i) => i / 14);

function tulipPetal(ctx, tones, angle, open, view, curl, length, inner) {
  const cosine = Math.cos(angle);
  const sine = Math.sin(angle);
  const rising = Math.cos(view);
  const foreshorten = Math.sin(view);
  const reach = lerp(.55, 1, open) * (inner ? .91 : 1);
  function point(u, side) {
    const radial = .047 + .29 * Math.sin(u * Math.PI * .73)
      + (.03 + .33 * open + curl * .046) * u ** 3;
    const lateral = side * (.016 + .226 * Math.sin(Math.PI * u) ** .63
      + .112 * u ** 2) * lerp(.65, 1, open);
    const z = length * (u + .035 * Math.sin(Math.PI * u) - .27 * open * u ** 3
      - .099 * side ** 2 * u ** 3);
    return [(radial * cosine - lateral * sine) * reach,
      -z * rising + (radial * sine + lateral * cosine) * foreshorten];
  }
  const edge = PETAL_SAMPLES.map(u => point(u, -1));
  const rim = [-.5, 0, .5].map(side => point(1, side));
  const other = PETAL_SAMPLES.map(u => point(u, 1)).reverse();
  const [base, middle, tip] = tones;
  const light = .86 + .17 * Math.cos(angle + 2.15) + (inner ? .025 : 0);
  const silk = ctx.createLinearGradient(...point(0, 0), ...point(1, 0));
  silk.addColorStop(0, colour(base, .72 * light));
  silk.addColorStop(.39, colour(middle, .86 * light));
  silk.addColorStop(.77, colour(middle, 1.16 * light));
  silk.addColorStop(1, colour(tip, light));
  contour(ctx, [...edge, ...rim, ...other]);
  ctx.fillStyle = silk;
  ctx.fill();
  ctx.strokeStyle = colour(tip, .72 * light);
  ctx.lineWidth = .006;
  ctx.stroke();
  ctx.save();
  ctx.clip();
  const fold = ctx.createLinearGradient(...point(.62, -1), ...point(.62, 1));
  fold.addColorStop(0, "#36152d61");
  fold.addColorStop(.26, "#ffe7ae25");
  fold.addColorStop(.53, "#fff9ec58");
  fold.addColorStop(.76, "#fff6e600");
  fold.addColorStop(1, "#41162b54");
  ctx.fillStyle = fold;
  ctx.fillRect(-1, -1.3, 2, 2);
  for (const vein of [-.68, -.36, -.13, .16, .44, .72]) {
    ctx.beginPath();
    ctx.moveTo(...point(.16, vein * .54));
    for (const u of PETAL_SAMPLES.slice(3, 14)) ctx.lineTo(...point(u, vein * (.52 + .44 * u)));
    ctx.strokeStyle = Math.abs(vein) < .2 ? "#fff3dc30" : "#6630402f";
    ctx.lineWidth = .006;
    ctx.stroke();
  }
  ctx.restore();
}

function tulipHead(ctx, flower, open, tones) {
  const view = flower.view + .14 * open;
  const petals = Array.from({length: 6}, (_, i) => {
    const angle = flower.spin + i * TAU / 6 + .09 * Math.sin(flower.phase + i * 2.8);
    return {angle, inner: i % 2 === 0, curl: Math.sin(flower.phase + i * 3.8),
      length: 1 + .074 * Math.cos(flower.phase + i * 1.8)};
  }).sort((a, b) => Math.sin(a.angle) - Math.sin(b.angle));
  function paint(petal) {
    tulipPetal(ctx, tones, petal.angle, open, view, petal.curl, petal.length, petal.inner);
  }
  const front = petals.findIndex(petal => Math.sin(petal.angle) >= 0);
  petals.slice(0, front).forEach(paint);
  if (open > .34) {
    ctx.save();
    ctx.globalAlpha = smoothstep(.34, .66, open);
    for (let i = 0; i < 5; i++) {
      const angle = flower.spin + i * TAU / 5;
      const x = .20 * Math.cos(angle) * open;
      const y = -.51 + .12 * Math.sin(angle);
      ctx.strokeStyle = "#88682c";
      ctx.lineWidth = .018;
      ctx.beginPath();
      ctx.moveTo(x * .3, -.29);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.fillStyle = i === 0 ? "#f7ce62" : "#442537";
      ctx.beginPath();
      ctx.ellipse(x, y, .038, .017, angle, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
  petals.slice(front).forEach(paint);
}

function daffodilHead(ctx, flower, open) {
  ctx.translate(0, -.42);
  ctx.rotate(flower.spin);
  ctx.scale(1, lerp(.61, 1, flower.view));
  const cream = flower.variety % 2 === 0;
  const reach = lerp(.16, .53, open);
  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate(i * TAU / 6 + .06 * Math.sin(i * 2 + flower.phase));
    const silk = ctx.createLinearGradient(0, 0, 0, -reach);
    silk.addColorStop(0, "#9d6214");
    silk.addColorStop(.43, cream ? "#e7d5a0" : "#eeb037");
    silk.addColorStop(1, cream ? "#fff8dc" : "#fff0a1");
    ctx.fillStyle = silk;
    ctx.beginPath();
    ctx.moveTo(0, .047);
    ctx.bezierCurveTo(-.13, -.08, -.29 * open, -reach * .74, -.028, -reach);
    ctx.bezierCurveTo(.04, -reach * 1.07, .24 * open, -reach * .65, .114, -reach * .28);
    ctx.quadraticCurveTo(.065, -.04, 0, .047);
    ctx.fill();
    ctx.strokeStyle = "#fdffd04b";
    ctx.lineWidth = .009;
    ctx.beginPath();
    ctx.moveTo(0, -.075);
    ctx.quadraticCurveTo(-.04, -reach * .57, -.01, -reach * .90);
    ctx.stroke();
    ctx.restore();
  }
  const mouth = lerp(.041, .221, open);
  const cup = ctx.createRadialGradient(-mouth * .3, -mouth * .25, .001, 0, 0, mouth);
  cup.addColorStop(0, "#52200a");
  cup.addColorStop(.46, "#94501b");
  cup.addColorStop(.82, cream ? "#ed8a29" : "#eeb239");
  cup.addColorStop(1, cream ? "#ffb749" : "#ffe98b");
  const rim = Array.from({length: 48}, (_, i) => {
    const angle = TAU * i / 48;
    const r = mouth * (1 + .084 * Math.cos(angle * 12) + .034 * Math.sin(angle * 5));
    return [Math.cos(angle) * r, Math.sin(angle) * r * .92];
  });
  contour(ctx, rim);
  ctx.fillStyle = cup;
  ctx.fill();
  ctx.strokeStyle = cream ? "#ffca63" : "#fff4ac";
  ctx.lineWidth = .014;
  ctx.stroke();
  for (let i = 0; i < 6; i++) {
    const angle = TAU * i / 6;
    ctx.fillStyle = "#fff0a0";
    ctx.beginPath();
    ctx.ellipse(Math.cos(angle) * mouth * .51, Math.sin(angle) * mouth * .49,
      .024 * open, .010 * open, angle, 0, TAU);
    ctx.fill();
  }
}

function flowerSprite(flower, openness, detail, changes, cache) {
  const step = Math.round(openness * 30);
  const saved = cache.heads.get(flower);
  if (saved?.step === step) return saved.canvas;
  const canvas = saved?.canvas || document.createElement("canvas");
  const unit = Math.ceil(flower.height * detail);
  if (!saved) {
    canvas.width = unit * 2;
    canvas.height = Math.ceil(unit * 1.65);
  }
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.translate(unit, unit * 1.23);
  ctx.scale(unit * flower.width, unit);
  if (flower.daffodil) daffodilHead(ctx, flower, step / 30);
  else {
    const tones = tulipColours(PALETTES[flower.variety], changes, flower.shade * lerp(.79, 1, flower.depth));
    tulipHead(ctx, flower, step / 30, tones);
  }
  ctx.restore();
  cache.heads.set(flower, {step, canvas});
  return canvas;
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
    Object.assign(cache, {detail, layer, ink, glyphs: glyphPattern(ink, detail), heads: new WeakMap()});
  }
  const swatches = colours.join(",");
  if (cache.swatches !== swatches) {
    cache.swatches = swatches;
    cache.changes = colours.map((hex, i) => rgb(hex).map((channel, j) => channel - rgb(BASE_SWATCHES[i])[j]));
    cache.heads = new WeakMap();
  }
  const {layer, ink, glyphs} = cache;
  ink.clearRect(0, 0, layer.width, layer.height);
  ink.save();
  ink.scale(detail, detail);
  const heads = [];
  const light = smoothstep(.08, .28, clock);
  for (const bloom of scene.flowers) {
    const growth = smoothstep(.012, .162, clock - bloom.delay * .51);
    const tipGrowth = smoothstep(.089, .170, clock - bloom.delay * .51);
    const openness = smoothstep(bloom.startsAt, bloom.startsAt + OPEN_DURATION, phase * DURATION) * bloom.bloom;
    const sway = (bloom.height > 57 ? 4.2 : 6.2) * wind * Math.sin(t * (bloom.height > 57 ? 2 : 3) + bloom.phase);
    const head = [bloom.x + sway, bloom.y + 2.3 * Math.cos(t * 3 + bloom.phase) * wind];
    const bottom = [bloom.root, [bloom.root[0], 644], [bloom.knot[0] + bloom.bend * .1, 563], bloom.knot];
    const top = [bloom.knot, [266 + (bloom.x - 270) * .22 - bloom.bend, 444],
      [head[0] + bloom.bend * .66, head[1] + 90], head];
    const growTop = Math.max(0, (growth - .28) / .72);
    strokeCurve(ink, bottom, Math.min(1, growth / .28), .51 + bloom.depth * .31, 1.95);
    strokeCurve(ink, top, growTop, .49 + bloom.depth * .38, lerp(.88, 1.76, bloom.depth));
    const leafGrowth = smoothstep(bloom.leaf.at, bloom.leaf.at + .25, growTop);
    if (leafGrowth > .01) {
      leaf(ink, ...cubic(top, bloom.leaf.at), bloom.leaf.length * leafGrowth,
        (bloom.daffodil ? .053 : .105) * bloom.leaf.twist,
        (bloom.x < 270 ? -2.07 : -1.08) + sway * .014, bloom.depth * .88);
    }
    if (tipGrowth > .01) heads.push([bloom, ...cubic(top, growTop), tipGrowth, openness]);
  }
  for (const [bloom, x, y, progress, openness] of heads) {
    const sprite = flowerSprite(bloom, openness, detail, cache.changes, cache);
    const unit = sprite.width / 2;
    const size = lerp(.24, 1, progress) / detail;
    ink.save();
    ink.translate(x, y + 1);
    ink.rotate(bloom.tilt + .068 * wind * Math.sin(t * 3 + bloom.phase));
    ink.scale(size, size);
    ink.globalAlpha = smoothstep(0, .25, progress);
    ink.drawImage(sprite, -unit, -1.23 * unit);
    ink.restore();
  }
  tulipRibbon(ink, smoothstep(.10, .255, clock));
  ink.restore();
  ink.globalCompositeOperation = "source-atop";
  ink.globalAlpha = .23;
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

const TULIP_SOURCE = [makeTulips, tulipPetal, daffodilHead, renderTulips]
  .flatMap(fn => fn.toString().split("\n"));
