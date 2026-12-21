"use strict";

const TULIP_POSITIONS = [
  [174, 162], [217, 143], [264, 142], [310, 143], [354, 166],
  [129, 211], [171, 201], [217, 191], [263, 186], [308, 190], [359, 199], [408, 219],
  [108, 257], [153, 241], [201, 238], [246, 235], [293, 235], [342, 237], [389, 248], [433, 263],
  [97, 304], [142, 290], [182, 282], [226, 282], [272, 278], [318, 283], [366, 286], [406, 295], [450, 311],
  [105, 346], [151, 337], [193, 324], [232, 323], [278, 323], [322, 325], [369, 327], [411, 341], [447, 348],
  [133, 378], [173, 371], [219, 366], [261, 373], [306, 360], [348, 370], [392, 368], [431, 381],
  [181, 413], [230, 416], [276, 407], [325, 417], [371, 405],
];
const DAFFODIL_POSITIONS = [
  [191, 157], [251, 139], [313, 148], [369, 169],
  [137, 210], [195, 204], [253, 196], [312, 203], [370, 211], [424, 222],
  [111, 266], [167, 251], [220, 246], [277, 252], [335, 247], [390, 260], [440, 272],
  [104, 323], [159, 312], [215, 305], [273, 310], [330, 300], [387, 311], [441, 327],
  [140, 373], [196, 368], [251, 363], [307, 365], [363, 361], [415, 374],
  [221, 414], [286, 418], [352, 409],
];
const TULIP_KNOT = [270, 521];
const PALETTES = [
  [[113, 19, 65], [239, 70, 139], [255, 176, 209]],
  [[114, 8, 63], [206, 28, 109], [255, 126, 183]],
  [[133, 51, 89], [244, 117, 164], [255, 205, 222]],
  [[126, 28, 71], [241, 89, 144], [255, 156, 191]],
];
const BASE_SWATCHES = ["#8c003e", "#f02376", "#ff91c4"];
const FIRST_OPEN = 2.32;
const LAST_OPEN = 9.71;

function makeReelBouquet(seed, species) {
  const random = seededRandom(seed);
  const daffodil = species === "daffodils";
  const positions = daffodil ? DAFFODIL_POSITIONS : TULIP_POSITIONS;
  const flowers = positions.map(([x, y], index) => {
    const depth = lerp(.56, 1, index / (positions.length - 1));
    return {
      x: x + lerp(-9, 9, random()), y: y + lerp(-10, 10, random()),
      height: lerp(daffodil ? 49 : 55, daffodil ? 68 : 70, random()) * lerp(.89, 1.10, depth),
      width: lerp(.86, 1.05, random()), tilt: (x - 270) * .0019 + lerp(-.29, .29, random()),
      view: lerp(.24, .64, random()), spin: random() * TAU, depth,
      variety: (index + Math.floor(index / 5) + (seed & 3)) % PALETTES.length,
      shade: lerp(.89, 1.10, random()),
      root: [270 + (index / (positions.length - 1) - .5) * 75 + lerp(-4, 4, random()), lerp(683, 707, random())],
      knot: [TULIP_KNOT[0] + lerp(-5, 5, random()), TULIP_KNOT[1]],
      bend: lerp(-31, 31, random()), phase: random() * TAU,
      delay: lerp(0, .064, random()), bloom: lerp(.76, 1.0, random()),
      order: .66 * random() + .34 * (y - 130) / 288,
      leaf: {at: lerp(.21, .63, random()), length: lerp(64, 126, random()), twist: lerp(.72, 1.36, random())},
    };
  });
  const spacing = (LAST_OPEN - FIRST_OPEN) / (flowers.length - 1);
  [...flowers].sort((a, b) => a.order - b.order).forEach((flower, index) => {
    flower.startsAt = FIRST_OPEN + index * spacing;
  });
  const dust = Array.from({length: 41}, () => ({
    x: lerp(80, 465, random()), y: lerp(115, 565, random()),
    phase: random(), size: lerp(.45, 1.7, random()), speed: 1 + Math.floor(random() * 3),
  }));
  return {species, flowers, dust, openDuration: spacing * .92};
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
  const reach = lerp(.54, 1, open) * (inner ? .89 : 1);
  function point(u, side) {
    const radial = .053 + .338 * Math.sin(u * Math.PI * .72)
      + (.012 + .171 * open + curl * .038) * u ** 3;
    const lateral = side * (.021 + .22 * Math.sin(Math.PI * u) ** .64
      + .162 * u ** 2) * lerp(.64, 1, open);
    const z = length * (u + .044 * Math.sin(Math.PI * u) - .129 * open * u ** 3
      - .093 * side ** 2 * u ** 3);
    return [(radial * cosine - lateral * sine) * reach,
      -z * rising + (radial * sine + lateral * cosine) * foreshorten];
  }
  const edge = PETAL_SAMPLES.map(u => point(u, -1));
  const rim = [-.5, 0, .5].map(side => point(1, side));
  const other = PETAL_SAMPLES.map(u => point(u, 1)).reverse();
  const [base, middle, tip] = tones;
  const light = .86 + .13 * Math.cos(angle + 2.15) + (inner ? .021 : 0);
  const silk = ctx.createLinearGradient(...point(0, 0), ...point(1, 0));
  silk.addColorStop(0, colour(base, .72 * light));
  silk.addColorStop(.39, colour(middle, .85 * light));
  silk.addColorStop(.76, colour(middle, 1.21 * light));
  silk.addColorStop(1, colour(tip, light));
  contour(ctx, [...edge, ...rim, ...other]);
  ctx.fillStyle = silk;
  ctx.fill();
  ctx.strokeStyle = colour(tip, .96 * light);
  ctx.lineWidth = .009;
  ctx.stroke();
  ctx.save();
  ctx.clip();
  const fold = ctx.createLinearGradient(...point(.62, -1), ...point(.62, 1));
  fold.addColorStop(0, "#5b173f56");
  fold.addColorStop(.26, "#ffe7ae25");
  fold.addColorStop(.53, "#fff9ec44");
  fold.addColorStop(.76, "#fff6e600");
  fold.addColorStop(1, "#65113e46");
  ctx.fillStyle = fold;
  ctx.fillRect(-1, -1.3, 2, 2);
  for (const vein of [-.68, -.36, -.13, .16, .44, .72]) {
    ctx.beginPath();
    ctx.moveTo(...point(.16, vein * .54));
    for (const u of PETAL_SAMPLES.slice(3, 14)) ctx.lineTo(...point(u, vein * (.52 + .44 * u)));
    ctx.strokeStyle = Math.abs(vein) < .2 ? "#fff3dc27" : "#66304023";
    ctx.lineWidth = .006;
    ctx.stroke();
  }
  ctx.restore();
}

function tulipHead(ctx, flower, open, tones) {
  const view = flower.view + .10 * open;
  const petals = Array.from({length: 6}, (_, i) => {
    const angle = flower.spin + i * TAU / 6 + .09 * Math.sin(flower.phase + i * 2.8);
    return {angle, inner: i % 2 === 0, curl: Math.sin(flower.phase + i * 3.8),
      length: 1 + .058 * Math.cos(flower.phase + i * 1.8)};
  }).sort((a, b) => Math.sin(a.angle) - Math.sin(b.angle));
  function paint(petal) {
    tulipPetal(ctx, tones, petal.angle, open, view, petal.curl, petal.length, petal.inner);
  }
  const front = petals.findIndex(petal => Math.sin(petal.angle) >= 0);
  petals.slice(0, front).forEach(paint);
  if (open > .47 && view > .58) {
    ctx.save();
    ctx.globalAlpha = smoothstep(.47, .78, open) * smoothstep(.58, .72, view);
    for (let i = 0; i < 5; i++) {
      const angle = flower.spin + i * TAU / 5;
      const x = .20 * Math.cos(angle) * open;
      const y = -.46 + .105 * Math.sin(angle);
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

function daffodilHead(ctx, flower, open, changes) {
  ctx.translate(0, -.42);
  ctx.rotate(flower.spin);
  ctx.scale(1, lerp(.61, 1, flower.view));
  const cream = flower.variety % 2 === 0;
  const reach = lerp(.16, .53, open);
  const tones = tulipColours(cream ? [[161, 100, 20], [244, 221, 153], [255, 250, 223]]
    : [[157, 100, 13], [243, 180, 37], [255, 241, 138]], changes, flower.shade);
  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate(i * TAU / 6 + .06 * Math.sin(i * 2 + flower.phase));
    const silk = ctx.createLinearGradient(0, 0, 0, -reach);
    silk.addColorStop(0, colour(tones[0]));
    silk.addColorStop(.43, colour(tones[1]));
    silk.addColorStop(1, colour(tones[2]));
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
  const length = .17 * open;
  const pipe = ctx.createLinearGradient(-mouth, 0, mouth, length);
  pipe.addColorStop(0, "#a55414");
  pipe.addColorStop(.41, "#e8a13b");
  pipe.addColorStop(1, "#ffd876");
  ctx.fillStyle = pipe;
  ctx.beginPath();
  ctx.moveTo(-mouth * .93, -.027);
  ctx.quadraticCurveTo(-mouth * .78, length, -mouth * .46, length + mouth * .57);
  ctx.quadraticCurveTo(0, length + mouth * .76, mouth * .47, length + mouth * .53);
  ctx.quadraticCurveTo(mouth * .81, length * .65, mouth * .92, -.014);
  ctx.closePath();
  ctx.fill();
  ctx.translate(.012, -.052 * open);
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

function flowerSprite(flower, openness, detail, changes, cache, daffodils) {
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
  if (daffodils) daffodilHead(ctx, flower, step / 30, changes);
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

function reelCode(ctx, seconds, visibility, lines) {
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

function renderReelBouquet(ctx, seconds, scene, colours, wind, overlay, cache) {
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
  const daffodils = scene.species === "daffodils";
  for (const bloom of scene.flowers) {
    const growth = smoothstep(.012, .162, clock - bloom.delay * .51);
    const tipGrowth = smoothstep(.089, .170, clock - bloom.delay * .51);
    const openness = smoothstep(bloom.startsAt, bloom.startsAt + scene.openDuration, phase * DURATION) * bloom.bloom;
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
        (daffodils ? .053 : .119) * bloom.leaf.twist,
        (bloom.x < 270 ? -2.07 : -1.08) + sway * .014, bloom.depth * .88);
    }
    if (tipGrowth > .01) heads.push([bloom, ...cubic(top, growTop), tipGrowth, openness]);
  }
  for (const [bloom, x, y, progress, openness] of heads) {
    const sprite = flowerSprite(bloom, openness, detail, cache.changes, cache, daffodils);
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
  ink.globalAlpha = .17;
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
  const glow = daffodils ? "134,85,14" : "132,33,77";
  halo.addColorStop(0, `rgba(${glow},${light * (.14 + warmth * .07)})`);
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
  const looseColours = daffodils ? ["#995514", "#e9a62c", "#fff0a6"] : colours;
  const sprites = textures(warmth, detail, looseColours, cache);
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
    if (visibility > 0) reelCode(ctx, seconds % DURATION, visibility, REEL_SOURCES[daffodils ? 1 : 0]);
  }
  ctx.restore();
}

const REEL_SOURCES = [tulipPetal, daffodilHead].map(head => [makeReelBouquet, head, renderReelBouquet]
  .flatMap(fn => fn.toString().split("\n")));
