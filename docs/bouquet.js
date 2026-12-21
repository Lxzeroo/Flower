"use strict";

const TAU = 2 * Math.PI;
const DURATION = 14;
const FLOWERS = [
  [169, 258, 49, .17], [369, 248, 46, .26], [311, 307, 44, .08],
  [99, 389, 35, .30], [443, 397, 34, .33], [274, 205, 61, .86],
  [124, 313, 57, .71], [396, 326, 61, .77], [242, 353, 76, 1],
  [152, 446, 50, .91], [333, 449, 58, .94],
];
const byId = id => document.getElementById(id);
const art = byId("art");
const stage = byId("stage");
const ctx = art.getContext("2d", {alpha: false});
const lerp = (a, b, t) => a + (b - a) * t;

function smoothstep(start, end, value) {
  const u = Math.max(0, Math.min(1, (value - start) / (end - start)));
  return u * u * (3 - 2 * u);
}

function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = Math.imul(state ^ state >>> 15, 1 | state);
    value ^= value + Math.imul(value ^ value >>> 7, 61 | value);
    return ((value ^ value >>> 14) >>> 0) / 4294967296;
  };
}

function makeBouquet(seed, species = "daisies") {
  if (species === "tulips") return makeTulips(seed);
  const random = seededRandom(seed);
  const flowers = FLOWERS.map(([x, y, radius, depth], index) => {
    const count = 13 + Math.floor(random() * 4);
    const turn = TAU * random();
    const petals = [0, 1].flatMap(ring => Array.from({length: count}, (_, i) => ({
      angle: turn + TAU * (i + ring * .5) / count + .17 * (random() - .5),
      length: radius * lerp(.79, 1.12, random()) * (ring ? .77 : 1),
      width: lerp(.83, 1.3, random()), curl: random() - .45,
      delay: .09 * random() + .08 * ring,
      tone: Math.floor(random() * 3),
    })).sort((a, b) => Math.sin(a.angle) - Math.sin(b.angle)));
    return {
      x: x + 13 * (random() - .5), y: y + 11 * (random() - .5), radius, depth, petals,
      phase: TAU * random(), delay: .05 * random() + .045 * (1 - depth),
      bend: lerp(-53, 53, random()), bank: lerp(-.44, .44, random()),
      tilt: [ .79, .46, .67, .63, .43, .90, .57, .74, .93, .82, .69 ][index],
      maxBloom: index === 4 ? .39 : index === 3 ? .60 : 1,
      foot: 270 + .22 * (270 - x) + lerp(-8, 8, random()), end: lerp(840, 872, random()),
      leaves: Array.from({length: index % 3 ? 3 : 2}, (_, i) => ({
        at: .27 + i * .16 + .085 * random(),
        side: (i % 2 ? -1 : 1) * (x < 270 ? -1 : 1),
        size: lerp(28, 84, random()) * (i === 2 ? .62 : 1),
        width: lerp(.10, .20, random()),
      })),
      florets: Array.from({length: 109}, (_, j) => {
        const r = Math.sqrt((j + .5) / 109);
        const angle = Math.PI * (3 - Math.sqrt(5)) * j;
        return [r * Math.cos(angle), r * Math.sin(angle), r, random()];
      }),
      disk: null,
    };
  }).sort((a, b) => a.depth - b.depth);
  const drifts = Array.from({length: 40}, () => ({
    x: random(), y: random(), radius: lerp(3, 16, random()),
    phase: TAU * random(), turn: random() > .55 ? 2 : 1, light: lerp(.15, .40, random()),
  }));
  return {flowers, drifts};
}

function rgb(hex) {
  return [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16));
}

function blend(a, b, amount) {
  return a.map((channel, index) => Math.round(lerp(channel, b[index], amount)));
}

function colour(rgbValue, light = 1) {
  return `rgb(${rgbValue.map(channel => Math.min(255, Math.round(channel * light))).join(",")})`;
}

function textures(warmth, detail, values, cache) {
  const bin = Math.round(warmth * 24);
  const key = `${values.join()}:${bin}:${detail}`;
  if (cache.key === key) return cache.sprites;
  const coral = [[180, 18, 34], [255, 68, 72], [255, 165, 135]];
  const tones = values.map((hex, i) => blend(rgb(hex), coral[i], bin * .62 / 24));
  const sharp = [.74, .91, 1.08].map(light => {
    const sprite = document.createElement("canvas");
    sprite.width = 172 * detail;
    sprite.height = 84 * detail;
    const paint = sprite.getContext("2d");
    paint.scale(1.6 * detail, 1.6 * detail);
    const ramp = paint.createLinearGradient(7, 38, 96, 16);
    ramp.addColorStop(0, colour(tones[0], light * .49));
    ramp.addColorStop(.38, colour(tones[0], light));
    ramp.addColorStop(.68, colour(tones[1], light));
    ramp.addColorStop(1, colour(tones[2], light));
    paint.beginPath();
    paint.moveTo(5, 28);
    paint.bezierCurveTo(29, 18, 49, 4, 79, 7);
    paint.bezierCurveTo(97, 8, 105, 14, 100, 20);
    paint.bezierCurveTo(104, 25, 98, 33, 84, 35);
    paint.bezierCurveTo(59, 42, 32, 34, 5, 31);
    paint.closePath();
    paint.fillStyle = ramp;
    paint.fill();
    paint.save();
    paint.clip();
    const folds = paint.createLinearGradient(0, 6, 0, 40);
    folds.addColorStop(0, "#fff4d54d");
    folds.addColorStop(.42, "#ffffff00");
    folds.addColorStop(.54, "#2e0a3064");
    folds.addColorStop(.68, "#ffffff11");
    folds.addColorStop(1, "#1b071269");
    paint.fillStyle = folds;
    paint.fillRect(0, 0, 106, 43);
    for (let i = 0; i < 7; i += 1) {
      paint.strokeStyle = i === 3 ? "#3c142944" : "#ffe7ec2c";
      paint.lineWidth = .37;
      paint.beginPath();
      paint.moveTo(21, 26 + i * .61);
      paint.quadraticCurveTo(56, 16 + i * 3, 90 + i % 3, 10 + i * 3.4);
      paint.stroke();
    }
    paint.restore();
    return sprite;
  });
  const soft = sharp.map(sprite => {
    const blurred = document.createElement("canvas");
    blurred.width = sprite.width;
    blurred.height = sprite.height;
    const paint = blurred.getContext("2d");
    paint.filter = `blur(${1.8 * detail}px)`;
    paint.drawImage(sprite, 0, 0);
    return blurred;
  });
  cache.key = key;
  cache.sprites = {sharp, soft};
  return cache.sprites;
}

function cubic(points, t) {
  const v = 1 - t;
  const weights = [v ** 3, 3 * v ** 2 * t, 3 * v * t ** 2, t ** 3];
  return [0, 1].map(axis => points.reduce((sum, point, i) => sum + point[axis] * weights[i], 0));
}

function strokeCurve(ctx, points, growth, light, width) {
  if (growth <= 0) return;
  ctx.lineCap = "round";
  ctx.lineWidth = width;
  ctx.strokeStyle = colour([83, 136, 72], light);
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (let i = 1; i <= 26; i += 1) ctx.lineTo(...cubic(points, growth * i / 26));
  ctx.stroke();
}

function leaf(ctx, x, y, length, width, rotation, light) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.scale(length, length);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(.42, -width * 1.15, 1, -.08);
  ctx.quadraticCurveTo(.47, width, 0, 0);
  const green = ctx.createLinearGradient(0, -.15, 0, .13);
  green.addColorStop(0, colour([87, 139, 89], light));
  green.addColorStop(.58, colour([47, 93, 59], light));
  green.addColorStop(1, colour([29, 65, 47], light));
  ctx.fillStyle = green;
  ctx.fill();
  ctx.lineWidth = .009;
  ctx.strokeStyle = colour([117, 155, 101], light * .86);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(.51, .021, .93, -.071);
  ctx.stroke();
  ctx.restore();
}

function disk(florets, soft, detail) {
  const sprite = document.createElement("canvas");
  const r = 48;
  sprite.width = sprite.height = (r * 2 + 4) * detail;
  const draw = sprite.getContext("2d");
  draw.scale(detail, detail);
  draw.translate(r + 2, r + 2);
  if (soft) draw.filter = `blur(${1.1 * detail}px)`;
  const dome = draw.createRadialGradient(-r * .30, -r * .34, 0, 0, 0, r);
  dome.addColorStop(0, "#d68d36");
  dome.addColorStop(.60, "#d88e2c");
  dome.addColorStop(.84, "#e5ad46");
  dome.addColorStop(1, "#6f3a18");
  draw.fillStyle = dome;
  draw.beginPath();
  draw.arc(0, 0, r, 0, TAU);
  draw.fill();
  for (const [x, y, distance, noise] of florets) {
    const light = .75 - .20 * (x + y) + noise * .24;
    draw.fillStyle = colour(blend([125, 58, 28], [254, 193, 70], distance), light);
    draw.beginPath();
    draw.arc(x * r * .94, y * r * .94, r * (.032 + .034 * noise), 0, TAU);
    draw.fill();
    if (noise > .57) {
      draw.fillStyle = "#ffda7dba";
      draw.fillRect((x * .94 - .02) * r, (y * .94 - .028) * r, r * .032, r * .029);
    }
  }
  return sprite;
}

function bloom(ctx, flower, x, y, opening, bud, phase, sprites, wind, detail) {
  if (bud <= .01) return;
  const r = flower.radius;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(flower.bank + .033 * wind * Math.sin(TAU * phase * 3 + flower.phase));
  ctx.globalAlpha = lerp(.60, 1, flower.depth) * bud;
  const rear = flower.depth < .4;
  const petals = rear ? sprites.soft : sprites.sharp;
  for (let i = -2; i <= 2; i += 1) {
    leaf(ctx, 0, r * .09, r * (.33 + opening * .11), .16, -Math.PI / 2 + i * .51, .81);
  }
  if (opening < .22) {
    ctx.fillStyle = "#84234e";
    ctx.beginPath();
    ctx.ellipse(0, -r * .054, r * .14 * bud, r * .17 * bud, 0, 0, TAU);
    ctx.fill();
  }
  if (opening > .025) {
    ctx.scale(1, flower.tilt + .15 * (1 - opening));
    for (const petal of flower.petals) {
      const spread = opening * smoothstep(0, .32, opening - petal.delay + .08);
      const length = petal.length * lerp(.24, 1, spread) * bud;
      ctx.save();
      ctx.rotate(petal.angle + wind * .055 * Math.sin(TAU * phase * 4 + petal.angle * 2 + flower.phase));
      ctx.transform(1, petal.curl * .13 + (1 - spread) * .21, 0, 1, 0, 0);
      const light = Math.cos(petal.angle + 2.2);
      const tone = Math.max(0, Math.min(2, Math.round(1 + light * .72 + (petal.tone - 1) * .38)));
      ctx.drawImage(petals[tone], -length * .08, -length * .26, length, length * .48 * petal.width);
      ctx.restore();
    }
    if (flower.disk?.detail !== detail) {
      flower.disk = {detail, sprite: disk(flower.florets, rear, detail)};
    }
    const size = r * lerp(.126, .254, opening);
    ctx.drawImage(flower.disk.sprite, -size, -size, size * 2, size * 2);
  }
  ctx.restore();
}

function bow(ctx, amount) {
  if (amount <= 0) return;
  ctx.save();
  ctx.translate(270, 715);
  ctx.globalAlpha = amount;
  ctx.scale(.80 + amount * .20, .80 + amount * .20);
  const satin = ctx.createLinearGradient(-14, -26, 21, 38);
  satin.addColorStop(0, "#f8dc98");
  satin.addColorStop(.26, "#9d7140");
  satin.addColorStop(.51, "#e9bd71");
  satin.addColorStop(1, "#927047");
  ctx.strokeStyle = satin;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-76, -57, -91, 30, 0, 0);
  ctx.bezierCurveTo(72, -52, 86, 30, 0, 0);
  ctx.stroke();
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(-3, 4);
  ctx.bezierCurveTo(-15, 23, -24, 55, -48, 63);
  ctx.moveTo(4, 4);
  ctx.bezierCurveTo(21, 24, 26, 52, 65, 60);
  ctx.stroke();
  ctx.fillStyle = satin;
  ctx.beginPath();
  ctx.roundRect(-10, -9, 21, 20, 5);
  ctx.fill();
  ctx.restore();
}

function driftingPetals(ctx, scene, width, height, phase, wind, sprites) {
  for (const petal of scene.drifts) {
    const elapsed = (petal.y + phase * petal.turn) % 1;
    const angle = TAU * phase * petal.turn + petal.phase;
    const x = petal.x * width + Math.sin(angle * 2) * (12 + 9 * wind);
    const y = elapsed * height;
    const fade = smoothstep(0, .12, elapsed) * (1 - smoothstep(.82, 1, elapsed));
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle + .48 * Math.sin(3 * angle));
    ctx.globalAlpha = petal.light * fade;
    const textures = petal.radius > 11 ? sprites.soft : sprites.sharp;
    const size = petal.radius * Math.max(.71, Math.min(1.35, height / 600));
    ctx.drawImage(textures[petal.turn - 1], -size, -size * .30, size * 2.1,
      size * (.52 + .38 * Math.cos(angle) ** 2));
    ctx.restore();
  }
}

function previewSettings() {
  return {
    seed: seed.validity.valid ? seed.valueAsNumber : currentSeed,
    species: byId("species").value,
    colours: ["base", "mid", "tip"].map(id => byId(id).value),
    wind: byId("wind").valueAsNumber,
    overlay: byId("overlay").checked,
  };
}

const previewTextures = {};
function paint(seconds) {
  renderFrame(ctx, seconds, scene, previewSettings(), previewTextures);
}

function renderFrame(ctx, seconds, scene, {wind, overlay, colours}, cache) {
  if (scene.tulips) {
    renderTulips(ctx, seconds, scene, colours, wind, overlay, cache);
    return;
  }
  const phase = (seconds % DURATION) / DURATION;
  const warmth = smoothstep(.45, .61, phase) * (1 - smoothstep(.69, .83, phase));
  const clock = Math.min(phase, .837) * (1 - smoothstep(.837, 1, phase));
  const {width, height} = ctx.canvas;
  const scale = Math.min(height / 785, width / 580);
  const detail = Math.max(1, Math.ceil(scale));
  const sprites = textures(warmth, detail, colours, cache);
  const halo = ctx.createRadialGradient(width * .51, height * .38, 0, width * .51, height * .44, Math.max(width, height) * .61);
  halo.addColorStop(0, colour(blend([51, 16, 34], [64, 23, 25], warmth)));
  halo.addColorStop(.61, "#1c0d17");
  halo.addColorStop(1, "#10080e");
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, width, height);
  driftingPetals(ctx, scene, width, height, phase, wind, sprites);
  ctx.save();
  ctx.translate((width - 540 * scale) / 2, (height - 811 * scale) / 2 - 83 * scale);
  ctx.scale(scale, scale);
  const heads = [];
  for (const flower of scene.flowers) {
    const beat = flower.radius > 54 ? 2 : 3;
    const gust = Math.sin(TAU * phase * beat + flower.phase);
    const x = flower.x + 7 * wind * gust;
    const y = flower.y + 2.6 * wind * Math.cos(TAU * phase * beat + flower.phase);
    const growth = smoothstep(.02, .28, clock - flower.delay);
    const bottom = [[flower.foot, flower.end], [flower.foot + 8, 807], [274, 763], [270, 715]];
    const top = [[270, 715], [270 - flower.bend, 580], [x + flower.bend, y + 121], [x, y]];
    const growTop = Math.max(0, (growth - .23) / .77);
    const light = lerp(.55, 1, flower.depth);
    strokeCurve(ctx, bottom, Math.min(1, growth / .23), light, 2.9 * light);
    strokeCurve(ctx, top, growTop, light, 2.1 * light);
    for (const item of flower.leaves) {
      const leafGrowth = smoothstep(item.at, item.at + .21, growTop);
      if (leafGrowth < .015) continue;
      const angle = item.side < 0 ? -2.43 : -.66;
      leaf(ctx, ...cubic(top, item.at), item.size * leafGrowth, item.width, angle + .08 * wind * gust, light);
    }
    const bud = smoothstep(.16, .34, clock - flower.delay) * smoothstep(.84, 1, growth);
    const opening = smoothstep(.24, .44, clock - flower.delay) * flower.maxBloom;
    heads.push([flower, ...cubic(top, growTop), opening, bud]);
  }
  for (const head of heads) bloom(ctx, ...head, phase, sprites, wind, detail);
  bow(ctx, smoothstep(.10, .24, clock));
  if (overlay) drawCode(ctx, seconds, clock);
  ctx.restore();
}

function drawCode(ctx, seconds, clock) {
  const lines = [
    "const u = (value - start) / (end - start);",
    "return u * u * (3 - 2 * u);",
    "const beat = flower.radius > 54 ? 2 : 3;",
    "const spread = opening * smoothstep(0, .32,",
    "    opening - petal.delay + .08);",
  ];
  const cursor = seconds * 1.6;
  ctx.save();
  ctx.beginPath();
  ctx.rect(35, 830, 470, 39);
  ctx.clip();
  ctx.font = "10px monospace";
  for (let i = -1; i < 5; i += 1) {
    const y = 840 + i * 10 - (cursor % 1) * 10;
    ctx.globalAlpha = smoothstep(829, 842, y) * (1 - smoothstep(858, 871, y)) * smoothstep(.09, .26, clock);
    ctx.fillStyle = "#dcabc1";
    ctx.fillText(lines[(Math.floor(cursor) + i + lines.length) % lines.length], 36, y);
  }
  ctx.restore();
}

const controls = byId("controls");
const seed = byId("seed");
const play = byId("play");
const fullscreen = byId("fullscreen");
const timeline = byId("time");
let currentSeed = seed.valueAsNumber;
let scene = makeBouquet(currentSeed, byId("species").value);
let playing = !matchMedia("(prefers-reduced-motion: reduce)").matches;
let seconds = playing ? timeline.valueAsNumber : 10.3;
let previous;
let dirty = true;

function refreshSeed() {
  if (seed.validity.valid) currentSeed = seed.valueAsNumber;
  const species = byId("species").value;
  scene = makeBouquet(currentSeed, species);
  const flowers = species === "tulips" ? "tulips and daffodils" : "daisies";
  art.setAttribute("aria-label", `Animated bouquet of ${flowers} tied with a gold ribbon`);
  dirty = true;
}

function updatePlayback() {
  play.textContent = playing ? "Pause" : "Play";
}

seed.addEventListener("input", refreshSeed);
byId("species").addEventListener("change", refreshSeed);
byId("random").addEventListener("click", () => {
  seed.value = Math.floor(Math.random() * 4294967296);
  refreshSeed();
});
controls.addEventListener("submit", event => event.preventDefault());
controls.addEventListener("input", () => {
  byId("windValue").value = Number(byId("wind").value).toFixed(1) + "×";
  dirty = true;
});
controls.addEventListener("reset", () => requestAnimationFrame(() => {
  byId("windValue").value = "1.0×";
  refreshSeed();
}));
play.addEventListener("click", () => {
  playing = !playing;
  updatePlayback();
});
timeline.addEventListener("input", () => {
  seconds = timeline.valueAsNumber;
  playing = false;
  updatePlayback();
  dirty = true;
});
function resizeCanvas() {
  const ratio = window.devicePixelRatio || 1;
  const rect = art.getBoundingClientRect();
  const width = Math.max(1, Math.round(rect.width * ratio));
  const height = Math.max(1, Math.round(rect.height * ratio));
  if (art.width === width && art.height === height) return;
  art.width = width;
  art.height = height;
  dirty = true;
}

new ResizeObserver(resizeCanvas).observe(art);
window.addEventListener("resize", resizeCanvas);

let expanded = false;
let wasNativeFullscreen = false;
const nativeFullscreen = () => document.fullscreenElement || document.webkitFullscreenElement;

function setExpanded(active) {
  expanded = active;
  stage.classList.toggle("is-expanded", expanded);
  document.body.classList.toggle("preview-expanded", expanded);
  document.querySelector(".masthead").inert = expanded;
  document.querySelector(".studio").inert = expanded;
  fullscreen.textContent = active ? "Exit fullscreen" : "Fullscreen";
  fullscreen.setAttribute("aria-pressed", String(active));
  resizeCanvas();
}

fullscreen.addEventListener("click", async () => {
  if (expanded) {
    if (nativeFullscreen()) {
      const exit = document.exitFullscreen || document.webkitExitFullscreen;
      await exit?.call(document);
    }
    setExpanded(false);
  } else {
    setExpanded(true);
    const root = document.documentElement;
    const request = root.requestFullscreen || root.webkitRequestFullscreen;
    try {
      await request?.call(root);
    } catch {
      // Browser extensions and embedded previews can restrict native fullscreen.
      // The fixed stage already fills the available viewport in that case.
    }
  }
});

function syncNativeFullscreen() {
  const native = Boolean(nativeFullscreen());
  if (wasNativeFullscreen && !native) setExpanded(false);
  wasNativeFullscreen = native;
}

document.addEventListener("fullscreenchange", syncNativeFullscreen);
document.addEventListener("webkitfullscreenchange", syncNativeFullscreen);
document.addEventListener("keydown", event => {
  if (event.key !== "Escape" || !expanded || nativeFullscreen()) return;
  setExpanded(false);
  fullscreen.focus();
});

function frame(now) {
  if (playing && previous !== undefined) seconds = (seconds + Math.min((now - previous) / 1000, .05)) % DURATION;
  if (playing || dirty) {
    paint(seconds);
    timeline.value = seconds;
    byId("timeValue").value = seconds.toFixed(1) + " / 14s";
    dirty = false;
  }
  previous = now;
  requestAnimationFrame(frame);
}

updatePlayback();
requestAnimationFrame(frame);
