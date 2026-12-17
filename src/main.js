// Twig Blade: a 2D side-view exploration and mining game.
// Rendered with three.js (sky, lit tile map, sprite and effect layers)
// plus pixel art effects from PixelFX (MIT, see vendor/pixelfx/LICENSE and NOTICE.md).
import * as THREE from "three";
import { createFrame, clearFrame, createFx, composite, textWidth } from "../vendor/pixelfx/core/index.js";
import { rasterText } from "../vendor/pixelfx/core/font.js";
import * as fxSlash from "../vendor/pixelfx/fx/melee/sword-slash.js";
import * as fxDouble from "../vendor/pixelfx/fx/melee/double-slash.js";
import * as fxThrust from "../vendor/pixelfx/fx/melee/thrust.js";
import * as fxSpark from "../vendor/pixelfx/fx/impacts/hit-spark.js";
import * as fxPoof from "../vendor/pixelfx/fx/spawn/poof.js";
import * as fxBurst from "../vendor/pixelfx/fx/pickups/collect-burst.js";
import * as fxLevel from "../vendor/pixelfx/fx/ui/level-up.js";
import * as fxQuest from "../vendor/pixelfx/fx/ui/quest-complete.js";
import * as fxBrazier from "../vendor/pixelfx/fx/fire/brazier.js";
import * as fxSpin from "../vendor/pixelfx/fx/melee/spin-slash.js";
import * as fxCleave from "../vendor/pixelfx/fx/melee/heavy-cleave.js";
import { poseAt } from "../vendor/pixelfx/core/act.js";
import { bake, HERO as HERO_LOOK, SMITH as SMITH_LOOK, idlePose, runPose, airPose, climbPose, minePose, hurtPose, dashPose, smithPose, landPose, skidPose } from "./samurai.js";
import { initAudio, SFX, setMusic, musicIsOn, setMood, audioReady, setRain } from "./audio.js";

// ---------------------------------------------------------------- world
const T = 12, W = 240, H = 96;
const AIR = 0, GRASS = 1, DIRT = 2, STONE = 3, LOG = 4, LEAF = 5, PLANK = 6, ROOF = 7, IRON = 8, COAL = 9, BEDROCK = 10, SAKURA = 11;
const SOLID = [0, 1, 1, 1, 0, 0, 1, 1, 1, 1, 1, 0];
const HARD = [0, 0.35, 0.35, 1.0, 0.6, 0.12, 0.5, 0.5, 1.5, 1.15, Infinity, 0.12];
const NEED = [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 99, 0];
const DROP = [null, "terra", "terra", "pedra", "madeira", null, "madeira", "terra", "ferro", "carvao", null, null];
const DUST = [null, ["#2c1a10", "#5e3820", "#7a4a2a", "#4f8a3a", "#94603a", "#c8a070", "#fff"], ["#2c1a10", "#5e3820", "#7a4a2a", "#94603a", "#b07a4a", "#d8b088", "#fff"],
  ["#2a2630", "#4a4652", "#6e6a78", "#8a8696", "#aaa6b4", "#d0ccd8", "#fff"], ["#24140a", "#4e301a", "#6b4426", "#8a5a30", "#b07a48", "#d8b088", "#fff"],
  ["#1c3a1c", "#2c5a2e", "#3e7a3a", "#57a04a", "#8ac86a", "#c8f0a0", "#fff"], ["#3a2410", "#6a4420", "#8a5a30", "#a0703e", "#c8965a", "#ecc88e", "#fff"],
  ["#1a1e2a", "#2a3044", "#3a4258", "#56607a", "#7a86a0", "#b0b8d0", "#fff"], ["#3a1e14", "#6e4030", "#b87a5a", "#d8a07a", "#e8c0a0", "#f6e0d0", "#fff"],
  ["#100c14", "#1e1a22", "#3a3440", "#6e6a78", "#8a8696", "#c0bcc8", "#fff"], null,
  ["#5a1c34", "#a83c64", "#d8648c", "#e88aa8", "#f4b8c8", "#ffe0ea", "#fff"]];

const tiles = new Uint8Array(W * H), walls = new Uint8Array(W * H), surf = new Int16Array(W);
const at = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? BEDROCK : tiles[y * W + x]);
const solidAt = (x, y) => SOLID[at(x, y)] === 1;

function hash2(x, y, s) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 982451653);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
function noise2(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const fbm = (x, y, s) => noise2(x, y, s) * 0.6 + noise2(x * 2.1, y * 2.1, s + 7) * 0.3 + noise2(x * 4.3, y * 4.3, s + 13) * 0.1;
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const VX0 = 30, VX1 = 66; // village
let VY = 30, SPAWN = { x: 0, y: 0 }, FORGE = { x: 0, y: 0 }, ANVIL = { x: 0, y: 0 }, SMITH = { x: 0, y: 0 };

function generate() {
  tiles.fill(0);
  walls.fill(0);
  const R = rng(20261217);
  for (let x = 0; x < W; x++) surf[x] = Math.round(30 + (fbm(x * 0.035, 0.5, 1) - 0.5) * 22 + (noise2(x * 0.13, 3.5, 2) - 0.5) * 4);
  VY = surf[(VX0 + VX1) >> 1];
  for (let x = VX0 - 8; x <= VX1 + 8; x++) {
    const k = x < VX0 ? (VX0 - x) / 8 : x > VX1 ? (x - VX1) / 8 : 0;
    surf[x] = Math.round(VY * (1 - k) + surf[x] * k);
  }
  for (let x = 0; x < W; x++) {
    const s = surf[x], dd = 4 + Math.floor(noise2(x * 0.2, 9, 3) * 4);
    for (let y = 0; y < H; y++) {
      const i = y * W + x;
      if (y < s) continue;
      if (y === s) tiles[i] = GRASS;
      else if (y < s + dd) { tiles[i] = DIRT; walls[i] = 1; }
      else { tiles[i] = STONE; walls[i] = 2; }
      if (y >= H - 3 || x < 2 || x >= W - 2) tiles[i] = BEDROCK;
    }
    for (let y = 0; y < s; y++) if (x < 2 || x >= W - 2) tiles[y * W + x] = BEDROCK;
  }
  // caves
  for (let x = 2; x < W - 2; x++)
    for (let y = surf[x] + 8; y < H - 4; y++) {
      const depth = y - surf[x];
      const n = fbm(x * 0.06, y * 0.085, 5);
      if (n > 0.63 - Math.min(0.06, depth * 0.002) && !(x > VX0 - 4 && x < VX1 + 4 && depth < 14)) tiles[y * W + x] = AIR;
    }
  // tunnels going down from the surface
  for (const sx of [86, 128, 170, 205, 18]) {
    let x = sx, y = surf[sx] - 1, ang = Math.PI / 2 + (R() - 0.5) * 0.6;
    for (let n = 0; n < 140; n++) {
      const r = 1.2 + R() * 1.1;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        const tx = Math.round(x + dx), ty = Math.round(y + dy);
        if (dx * dx + dy * dy <= r * r && tx > 2 && tx < W - 3 && ty > 0 && ty < H - 4) tiles[ty * W + tx] = AIR;
      }
      ang += (R() - 0.5) * 0.7;
      ang = Math.max(0.35, Math.min(Math.PI - 0.35, ang));
      x += Math.cos(ang) * 1.2;
      y += Math.sin(ang) * 0.9;
      if (y > H - 8) break;
    }
  }
  // ores
  for (let x = 2; x < W - 2; x++)
    for (let y = 0; y < H - 3; y++) {
      const i = y * W + x;
      if (tiles[i] !== STONE) continue;
      const d = y - surf[x];
      if (d > 7 && noise2(x * 0.25, y * 0.25, 7) > 0.8) tiles[i] = COAL;
      else if (d > 18 && noise2(x * 0.28, y * 0.28, 9) > 0.79) tiles[i] = IRON;
    }
  // trees
  for (let x = 6; x < W - 6; x += 5 + Math.floor(R() * 6)) {
    if (x > VX0 - 3 && x < VX1 + 3) continue;
    const s = surf[x];
    if (tiles[s * W + x] !== GRASS || surf[x - 1] < s - 1 || surf[x + 1] < s - 1) continue;
    const h = 5 + Math.floor(R() * 4), leaf = R() < 0.35 ? SAKURA : LEAF, top = s - h;
    for (let y = s - 1; y >= top; y--) tiles[y * W + x] = LOG;
    for (let dy = -3; dy <= 1; dy++) for (let dx = -3; dx <= 3; dx++) {
      const tx = x + dx, ty = top + dy;
      if ((dx * dx) / 9 + (dy * dy) / 5 <= 1.05 && at(tx, ty) === AIR) tiles[ty * W + tx] = leaf;
    }
  }
  // village: the smith's pavilion
  const p0 = VX0 + 6, p1 = VX0 + 20, fy = VY;
  for (let x = p0 + 1; x < p1; x++) for (let y = fy - 5; y < fy; y++) walls[y * W + x] = 3;
  for (let y = fy - 5; y < fy; y++) { tiles[y * W + p0] = LOG; tiles[y * W + p1] = LOG; }
  for (let x = p0 - 2; x <= p1 + 2; x++) tiles[(fy - 6) * W + x] = ROOF;
  for (let x = p0; x <= p1; x++) tiles[(fy - 7) * W + x] = ROOF;
  for (let x = p0 + 3; x <= p1 - 3; x++) tiles[(fy - 8) * W + x] = ROOF;
  // sakura trees around the village
  for (const x of [VX0 + 1, VX1 - 2]) {
    for (let y = fy - 1; y >= fy - 6; y--) tiles[y * W + x] = LOG;
    for (let dy = -3; dy <= 1; dy++) for (let dx = -3; dx <= 3; dx++)
      if ((dx * dx) / 9 + (dy * dy) / 5 <= 1.05 && at(x + dx, fy - 6 + dy) === AIR) tiles[(fy - 6 + dy) * W + x + dx] = SAKURA;
  }
  FORGE = { x: (p1 - 3) * T + 6, y: fy * T };
  ANVIL = { x: (p1 - 7) * T + 6, y: fy * T };
  SMITH = { x: (p1 - 9) * T + 6, y: fy * T };
  SPAWN = { x: (VX1 - 8) * T, y: fy * T };
}

// ---------------------------------------------------------------- tile art (atlas)
const ATL = document.createElement("canvas");
ATL.width = 16 * T;
ATL.height = 8 * T;
function paintAtlas() {
  const g = ATL.getContext("2d");
  const px = (x, y, c) => { g.fillStyle = c; g.fillRect(x, y, 1, 1); };
  const pick = (a, r) => a[Math.min(a.length - 1, Math.floor(r * a.length))];
  for (let v = 0; v < 4; v++) {
    const R = rng(100 + v);
    const oy = v * T;
    for (let id = 1; id < 12; id++) {
      const ox = id * T;
      for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
        const r = R(), X = ox + x, Y = oy + y;
        switch (id) {
          case GRASS: {
            const edge = 3 + (hash2(x, v, 3) < 0.5 ? 1 : 0);
            if (y < edge) px(X, Y, y === 0 ? "#8ad05a" : pick(["#4f8a3a", "#5fa044", "#3e7a34"], r));
            else if (y === edge && hash2(x, v, 4) < 0.5) px(X, Y, "#3e7a34");
            else px(X, Y, pick(["#7a4a2a", "#7a4a2a", "#6a3e22", "#86532e", "#5e3820"], r));
            break;
          }
          case DIRT: px(X, Y, pick(["#7a4a2a", "#7a4a2a", "#6a3e22", "#86532e", "#5e3820", "#94603a"], r)); break;
          case STONE: {
            const crack = (x + y * 3 + v * 5) % 11 === 0 || (y === 5 && x > 3 + v && x < 9);
            px(X, Y, crack ? "#4e4a58" : pick(["#6e6a78", "#6e6a78", "#76727f", "#625e6c", "#827e8c"], r));
            break;
          }
          case BEDROCK: px(X, Y, pick(["#25212c", "#2e2a36", "#38343f", "#1e1a24"], r)); break;
          case LOG: {
            if (x < 2 || x > 9) break;
            const c = x === 2 || x === 9 ? "#3e2614" : (x + (y >> 1) + v) % 4 === 0 ? "#4e301a" : x < 5 ? "#6b4426" : "#7d5230";
            px(X, Y, c);
            break;
          }
          case LEAF: case SAKURA: {
            const holes = hash2(x + id * 3, y + v * 17, 11);
            if (holes < 0.12) break;
            const pal = id === LEAF ? ["#2c5a2e", "#3e7a3a", "#3e7a3a", "#57a04a", "#6fb855"] : ["#c86484", "#e88aa8", "#e88aa8", "#f4b8c8", "#ffd8e4"];
            px(X, Y, pick(pal, (r + (y < 4 ? 0.25 : 0)) % 1));
            break;
          }
          case PLANK: {
            const c = y % 4 === 3 ? "#6a4420" : (x + v * 3 + (y >> 2) * 5) % 12 === 0 ? "#7a5230" : pick(["#a0703e", "#a8783f", "#946634"], r);
            px(X, Y, c);
            break;
          }
          case ROOF: {
            const row = y % 4, c = row === 3 ? "#1e2232" : row === 0 ? "#56607a" : (x + (y >> 2) * 2) % 4 === 0 ? "#2a3044" : "#3a4258";
            px(X, Y, c);
            break;
          }
          case IRON: case COAL: {
            const crack = (x + y * 3 + v * 5) % 11 === 0;
            let c = crack ? "#4e4a58" : pick(["#6e6a78", "#76727f", "#625e6c"], r);
            const ore = hash2(x >> 1, y >> 1, id * 31 + v) < 0.32;
            if (ore) c = id === IRON ? pick(["#d8a07a", "#b87a5a", "#e8c0a0", "#9a5a40"], hash2(x, y, v)) : pick(["#1e1a22", "#2a2530", "#141018"], hash2(x, y, v));
            px(X, Y, c);
            break;
          }
        }
      }
    }
    // background walls
    for (let w = 1; w <= 3; w++) {
      const ox = w * T, wy = (4 + v) * T;
      for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
        const r = R();
        let c;
        if (w === 1) c = pick(["#4a2e1c", "#432a1a", "#52341f"], r);
        else if (w === 2) c = (x + y * 2 + v) % 9 === 0 ? "#2e2a36" : pick(["#3e3a46", "#433e4c", "#38343f"], r);
        else c = y % 4 === 3 ? "#4a3018" : x % 6 === 0 ? "#5a3a1e" : "#6a4a2c";
        px(ox + x, wy + y, c);
      }
    }
  }
}

// ---------------------------------------------------------------- sprites
function spriteFrom(rows, pal, outline) {
  const h = rows.length, w = rows[0].length, c = document.createElement("canvas");
  c.width = w + 2;
  c.height = h + 2;
  const g = c.getContext("2d");
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const ch = rows[y][x];
    if (ch === "." || !pal[ch]) continue;
    g.fillStyle = pal[ch];
    g.fillRect(x + 1, y + 1, 1, 1);
  }
  if (outline) outlineCanvas(c, outline);
  return c;
}
function outlineCanvas(c, col) {
  const g = c.getContext("2d"), d = g.getImageData(0, 0, c.width, c.height), a = d.data, w = c.width, h = c.height;
  const op = (x, y) => x >= 0 && y >= 0 && x < w && y < h && a[(y * w + x) * 4 + 3] > 0;
  const mark = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!op(x, y) && (op(x + 1, y) || op(x - 1, y) || op(x, y + 1) || op(x, y - 1))) mark.push(x, y);
  g.fillStyle = col;
  for (let i = 0; i < mark.length; i += 2) g.fillRect(mark[i], mark[i + 1], 1, 1);
}

const P = { k: "#1a1420", h: "#24202c", s: "#eab88c", S: "#c88a62", r: "#c8323a", R: "#8e1e28", b: "#3a5a9a", B: "#283e70", l: "#6f8fd0", w: "#ece6d6", o: "#d8a040", O: "#a8742a", p: "#3a3450", q: "#262038", f: "#6b4a32", e: "#1a1420" };
const heroCache = new Map();
// samurai body, facing right, feet at (12, 37)
function heroBody(key, legA, legB, liftA, liftB, bob, tail) {
  const id = key + "|" + legA + legB + liftA + liftB + bob + tail;
  if (heroCache.has(id)) return heroCache.get(id);
  const c = document.createElement("canvas");
  c.width = 26;
  c.height = 40;
  const g = c.getContext("2d"), O = { x: 12, y: 37 };
  const r = (x, y, w, h, col) => { g.fillStyle = P[col]; g.fillRect(O.x + x, O.y + y, w, h); };
  // legs
  r(-4 + legB, -5 - liftB, 3, 4, "q"); r(-4 + legB, -1 - liftB, 4, 1, "f");
  r(1 + legA, -5 - liftA, 3, 4, "p"); r(1 + legA, -1 - liftA, 4, 1, "f");
  const u = bob;
  r(-5, -12 + u, 10, 7, "p"); r(-2, -11 + u, 1, 6, "q"); r(2, -11 + u, 1, 6, "q");
  r(-5, -14 + u, 10, 2, "o"); r(-5, -13 + u, 10, 1, "O");
  // torso
  r(-5, -21 + u, 2, 7, "B");
  r(-4, -21 + u, 8, 7, "b"); r(-4, -21 + u, 2, 7, "B"); r(2, -21 + u, 2, 1, "l");
  r(0, -21 + u, 1, 1, "w"); r(1, -20 + u, 1, 1, "w"); r(2, -19 + u, 1, 1, "w"); r(-1, -20 + u, 1, 1, "w");
  // head
  r(-2, -27 + u, 6, 6, "s"); r(-2, -22 + u, 5, 1, "S"); r(3, -24 + u, 1, 1, "e");
  r(-3, -29 + u, 7, 3, "h"); r(-4, -28 + u, 2, 6, "h"); r(-3, -31 + u, 3, 2, "h");
  r(-4, -26 + u, 8, 1, "r"); r(-6, -26 + u, 2, 1, "R"); r(-8, -25 + u + tail, 2, 1, "R");
  outlineCanvas(c, P.k);
  heroCache.set(id, c);
  return c;
}

function blobMask(w, h) {
  const out = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (x + 0.5 - w / 2) / (w / 2), dy = (y + 0.5 - h) / h;
    if (dx * dx + dy * dy <= 1) out.push(x, y);
  }
  return out;
}

const ICON_ROWS = {
  madeira: ["..aaaa..", ".abbbba.", "abccccba", "abcddcba", "abcddcba", "abccccba", ".abbbba.", "..aaaa.."],
  pedra: ["........", "..aaa...", ".abbba..", "abbcbbaa", "abbbbcba", "abcbbbba", ".abbbba.", "..aaaa.."],
  terra: ["........", "...aa...", "..abba..", ".abbcba.", "abcbbbba", "abbbcbba", ".abbbba.", "..aaaa.."],
  ferro: ["........", "..aaaa..", ".abccba.", "abcddcba", "abdccdba", "abccccba", ".abbbba.", "..aaaa.."],
  carvao: ["........", "...aaa..", "..abbba.", ".abcbbba", "abbbbcba", "abcbbbba", ".abbba..", "..aaa..."],
  lodo: ["...a....", "...a....", "..aba...", ".abcba..", "abcdcba.", "abccbba.", ".abbba..", "..aaa..."],
};
const ICON_PAL = {
  madeira: { a: "#3e2614", b: "#8a5a30", c: "#c8965a", d: "#a0703e" },
  pedra: { a: "#3a3640", b: "#76727f", c: "#a8a4b0" },
  terra: { a: "#3e2614", b: "#7a4a2a", c: "#a87048" },
  ferro: { a: "#4a2a1c", b: "#9a6a50", c: "#d8a07a", d: "#f0d0b8" },
  carvao: { a: "#0c0a10", b: "#2a2530", c: "#56506a" },
  lodo: { a: "#2a3a30", b: "#6a8a72", c: "#9ec0a4", d: "#e0f0e4" },
};
const ITEM_NAME = { madeira: "Wood", pedra: "Stone", terra: "Dirt", ferro: "Iron", carvao: "Coal", lodo: "Slime" };
const ICONS = {};
for (const k in ICON_ROWS) ICONS[k] = spriteFrom(ICON_ROWS[k], ICON_PAL[k], null);

function pixelHeart(full) {
  const rows = [".aa.aa.", "abbabba", "abbbbba", ".abbba.", "..aba..", "...a..."];
  return spriteFrom(rows, full ? { a: "#5a0e18", b: "#e83a4a" } : { a: "#3a2a30", b: "#6a5058" }, null);
}

// ---------------------------------------------------------------- weapons and progress
const WEAPONS = [
  { name: "Twig", kind: "stick", dmg: 1, cd: 0.42, reach: 36, mine: 1, len: 11, radius: 26, pal: ["#2a1a10", "#4e3420", "#7a5434", "#a8794a", "#d6ae7c", "#f2e0c0", "#ffffff"] },
  { name: "Bokken", kind: "bokken", dmg: 2, cd: 0.36, reach: 42, mine: 1.5, len: 14, radius: 30, pal: ["#3a2410", "#6a4420", "#9a6a34", "#c8965a", "#ecc88e", "#fff0d0", "#ffffff"] },
  { name: "Iron Katana", kind: "katana", dmg: 4, cd: 0.3, reach: 48, mine: 2.2, len: 17, radius: 34, pal: fxSlash.meta.options.palette },
];
const QUESTS = [
  null,
  { need: { madeira: 8, pedra: 6 }, text: "Bring Gorō 8 wood and 6 stone" },
  { text: "Talk to Gorō at the forge" },
  { need: { ferro: 10, carvao: 5 }, text: "Find 10 iron and 5 coal in the caves" },
  { text: "Iron Katana forged. The moon crystal grottoes open in the next chapter" },
];

const S = {
  inv: { madeira: 0, pedra: 0, terra: 0, ferro: 0, carvao: 0, lodo: 0 },
  weapon: 0, q: 0, time: 0.3, lvl: 1, xp: 0, hp: 5, maxHp: 5, mode: "quebrar", place: "terra",
};
const xpNeed = () => 8 + S.lvl * 6;

// ---------------------------------------------------------------- material of each tile, for sound
const MAT = [0, 0, 0, 1, 2, 0, 2, 2, 1, 1, 1, 0];
const matUnder = () => MAT[at(Math.floor((player.x + player.w / 2) / T), Math.floor((player.y + player.h + 2) / T))] ?? 0;

// ---------------------------------------------------------------- three.js
const canvas = document.getElementById("game");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: "high-performance" });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.setPixelRatio(1);
const scene = new THREE.Scene();
let VW = 400, VH = 225;
const camera = new THREE.OrthographicCamera(0, VW, 0, -VH, -100, 100);
scene.add(camera);

const mapData = new Uint8Array(W * H * 4), lightData = new Uint8Array(W * H * 4);
const mapTex = new THREE.DataTexture(mapData, W, H, THREE.RGBAFormat);
mapTex.magFilter = mapTex.minFilter = THREE.NearestFilter;
const lightTex = new THREE.DataTexture(lightData, W, H, THREE.RGBAFormat);
lightTex.magFilter = lightTex.minFilter = THREE.LinearFilter;
const atlasTex = new THREE.CanvasTexture(ATL);
atlasTex.magFilter = atlasTex.minFilter = THREE.NearestFilter;
atlasTex.flipY = false;
atlasTex.generateMipmaps = false;

const LIGHT_GLSL = `
uniform sampler2D uLight; uniform vec2 uWorld; uniform vec3 uPlayer; uniform vec3 uForge; uniform vec3 uSunCol; uniform vec3 uFlash; uniform float uTime;
vec3 lightAt(vec2 wp){
  // sky light (changes with the day), the samurai's lantern and the forge fire, each with its own color
  // each light is stepped by strength, not per channel, so it never draws colored rings
  float S = texture2D(uLight, wp / (uWorld * 12.0)).r;
  float Sq = floor(S * 12.0 + 0.5) / 12.0;
  vec3 L = uSunCol * Sq;
  float d = clamp(1.0 - distance(wp, uPlayer.xy) / 130.0, 0.0, 1.0) * uPlayer.z;
  L = max(L, vec3(1.0, 0.88, 0.7) * floor(d * 12.0 + 0.5) / 12.0);
  float f = clamp(1.0 - distance(wp, uForge.xy) / 125.0, 0.0, 1.0) * uForge.z;
  L = max(L, vec3(1.0, 0.64, 0.34) * floor(f * 12.0 + 0.5) / 12.0);
  L += uFlash * Sq;
  return max(L, vec3(0.07, 0.08, 0.13));
}`;
const shared = {
  uLight: { value: lightTex }, uWorld: { value: new THREE.Vector2(W, H) },
  uPlayer: { value: new THREE.Vector3(0, 0, 0.6) }, uForge: { value: new THREE.Vector3(0, 0, 0.9) },
  uSunCol: { value: new THREE.Vector3(1, 1, 1) }, uFlash: { value: new THREE.Vector3(0, 0, 0) }, uTime: { value: 0 },
};

const tileMat = new THREE.ShaderMaterial({
  uniforms: { ...shared, uMap: { value: mapTex }, uAtlas: { value: atlasTex }, uAtlasSize: { value: new THREE.Vector2(ATL.width, ATL.height) } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `
  varying vec2 vUv; uniform sampler2D uMap; uniform sampler2D uAtlas; uniform vec2 uAtlasSize;
  ${LIGHT_GLSL}
  float hsh(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
  float vnz(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
    return mix(mix(hsh(i), hsh(i+vec2(1.0,0.0)), f.x), mix(hsh(i+vec2(0.0,1.0)), hsh(i+vec2(1.0,1.0)), f.x), f.y); }
  float fbm(vec2 p){ return vnz(p)*0.55 + vnz(p*2.07+7.1)*0.3 + vnz(p*4.13+3.3)*0.15; }
  vec4 cell(vec2 t){ return texture2D(uMap, (t + 0.5) / uWorld); }
  float idAt(vec2 t){ return floor(cell(t).r * 255.0 + 0.5); }
  float surfDepth(vec2 t){ return floor(cell(t).b * 255.0 + 0.5) * 12.0; }
  bool solidId(float id){ return id > 0.5 && id != 4.0 && id != 5.0 && id != 11.0; }
  bool leafId(float id){ return id == 5.0 || id == 11.0; }
  bool earthId(float id){ return id == 1.0 || id == 2.0 || id == 3.0 || id == 8.0 || id == 9.0 || id == 10.0; }
  vec3 hx(float r, float g, float b){ return vec3(r, g, b) / 255.0; }
  // a 5 step color ramp, picked by t (0 dark .. 1 light), so shading stays in clean pixel art bands
  vec3 ramp(vec3 a, vec3 b, vec3 c, vec3 d, vec3 e, float t){
    float s = floor(clamp(t, 0.0, 0.999) * 5.0);
    return s < 1.0 ? a : s < 2.0 ? b : s < 3.0 ? c : s < 4.0 ? d : e;
  }
  // broken rock plates: distance to the nearest crack, a value for the plate, and where its middle is
  vec4 plates(vec2 p, float sz){
    p /= sz; vec2 i = floor(p), f = fract(p);
    float d1 = 9.0, d2 = 9.0, id = 0.0; vec2 cc = vec2(0.0);
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y));
      vec2 o = vec2(hsh(i + g), hsh(i + g + 17.3)) * 0.8 + 0.1;
      vec2 r = g + o - f; float d = dot(r, r);
      if (d < d1) { d2 = d1; d1 = d; id = hsh(i + g + 3.7); cc = r; } else if (d < d2) d2 = d;
    }
    return vec4((sqrt(d2) - sqrt(d1)) * sz, id, cc);
  }
  vec3 rockCol(vec2 wp, float cool){
    vec4 pl = plates(wp, 9.0);
    float t = 0.5 + (pl.y - 0.5) * 0.35 + (fbm(wp * 0.22) - 0.5) * 0.5;
    // each plate is lit from the upper left, so its lower right rim falls into shade
    float rim = clamp(-dot(normalize(pl.zw + 0.0001), vec2(-0.6, -0.8)), -1.0, 1.0);
    if (pl.x < 2.2) t += rim * 0.28;
    vec3 c = ramp(hx(40.0,40.0,48.0), hx(62.0,61.0,70.0), hx(84.0,82.0,91.0), hx(106.0,103.0,110.0), hx(134.0,130.0,134.0), t);
    c = mix(c, c * vec3(1.05, 0.98, 0.9), (1.0 - cool) * step(0.6, pl.y));
    if (pl.x < 0.9) c = hx(28.0, 27.0, 34.0);
    return c;
  }
  vec3 soilCol(vec2 wp, float depthPx){
    float n = fbm(wp * vec2(0.16, 0.24)) + (hsh(floor(wp / 2.0)) - 0.5) * 0.22;
    // layers of clay and loam that run along the slope
    float band = vnz(vec2(wp.x * 0.02, (wp.y + vnz(vec2(wp.x * 0.03, 0.0)) * 14.0) * 0.11));
    float t = n * 0.85 + band * 0.25 - 0.05 - clamp(depthPx / 90.0, 0.0, 0.18);
    vec3 c = ramp(hx(46.0,31.0,22.0), hx(66.0,44.0,29.0), hx(88.0,59.0,38.0), hx(110.0,76.0,50.0), hx(134.0,96.0,64.0), t);
    // pebbles: small rounded stones with a lit top and a shadow under them
    vec2 pc = floor(wp / 6.0), pr = fract(wp / 6.0) * 6.0;
    if (hsh(pc + 2.0) > 0.78) {
      vec2 o = vec2(1.5 + hsh(pc) * 2.0, 1.5 + hsh(pc + 9.0) * 2.0);
      vec2 q = (pr - o) / vec2(1.6 + hsh(pc + 4.0), 1.1 + hsh(pc + 5.0) * 0.6);
      float d = dot(q, q);
      if (d < 1.0) c = q.y < -0.25 ? hx(150.0,140.0,128.0) : q.y < 0.35 ? hx(116.0,108.0,100.0) : hx(78.0,70.0,64.0);
      else if (d < 1.9 && q.y > 0.4) c *= 0.78;
    }
    // thin roots near the top
    if (depthPx < 22.0 && hsh(vec2(floor(wp.x), floor(wp.y / 3.0))) > 0.965) c = hx(120.0, 92.0, 62.0);
    return c;
  }
  // tree crowns: round clumps of leaves around every leaf tile, shaded like small spheres lit from above
  vec4 foliage(vec2 wp, vec2 tc){
    float best = -99.0, second = -99.0, bid = 0.0; vec2 bv = vec2(0.0); vec2 bc = vec2(0.0);
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 c = tc + vec2(float(x), float(y));
      float id = idAt(c);
      if (!leafId(id)) continue;
      float sw = sin(uTime * 1.5 + c.x * 0.7 + c.y * 0.35) * 1.1 + sin(uTime * 3.3 + c.y) * 0.4;
      vec2 ctr = c * 12.0 + 6.0 + (vec2(hsh(c), hsh(c + 5.1)) - 0.5) * 6.0 + vec2(sw, 0.0);
      float r = 7.2 + hsh(c + 9.2) * 2.6;
      vec2 v = wp - ctr;
      float s = r - length(v * vec2(0.95, 1.12)) + (vnz(wp * 0.5 + c) - 0.5) * 3.2;
      if (s > best) { second = best; best = s; bv = v / r; bid = id; bc = c; } else if (s > second) second = s;
    }
    if (best < 0.0) return vec4(0.0);
    float leafy = hsh(floor(wp / 2.0) + bc);
    if (best < 2.5 && leafy > 0.9) return vec4(0.0);
    float lit = clamp(dot(bv, vec2(-0.55, -0.83)), -1.0, 1.0);
    float t = 0.5 + lit * 0.42 + (leafy - 0.5) * 0.28;
    if (leafId(idAt(bc + vec2(0.0, -1.0)))) t -= 0.16;   // shade from the leaves above
    if (!leafId(idAt(bc + vec2(0.0, 1.0)))) t -= 0.06 * step(0.2, bv.y);
    if (second > -1.0 && best - second < 1.3) t -= 0.3;   // dark gap between two clumps
    if (best < 1.0 && bv.y > 0.0) t -= 0.15;
    vec3 c = bid == 5.0
      ? ramp(hx(24.0,44.0,34.0), hx(38.0,68.0,44.0), hx(58.0,96.0,54.0), hx(86.0,128.0,66.0), hx(128.0,162.0,86.0), t)
      : ramp(hx(110.0,52.0,78.0), hx(156.0,82.0,108.0), hx(204.0,120.0,146.0), hx(234.0,164.0,182.0), hx(252.0,214.0,222.0), t);
    return vec4(c, 1.0);
  }
  vec3 bark(vec2 wp, vec2 lc, out float a){
    float below = idAt(floor(wp / 12.0) + vec2(0.0, 1.0));
    float hw = 3.0 + (solidId(below) ? max(0.0, lc.y - 5.0) * 0.55 : 0.0);
    float cx = 6.0 + floor(sin(wp.y * 0.09 + floor(wp.x / 12.0)) * 0.7 + 0.5);
    float dx = lc.x + 0.5 - cx;
    a = abs(dx) <= hw ? 1.0 : 0.0;
    float t = 0.55 - dx / (hw * 2.4) + (hsh(vec2(floor(wp.x), floor(wp.y / 4.0))) - 0.5) * 0.35;
    if (hsh(vec2(floor(wp.x), floor(wp.y / 6.0) + 3.0)) > 0.72) t -= 0.35;
    if (abs(dx) > hw - 1.0) t -= 0.3;
    return ramp(hx(34.0,24.0,20.0), hx(52.0,37.0,28.0), hx(74.0,53.0,39.0), hx(98.0,72.0,52.0), hx(124.0,96.0,72.0), t);
  }
  void main(){
    vec2 wp = floor(vec2(vUv.x, 1.0 - vUv.y) * uWorld * 12.0) + 0.5;
    vec2 tc = floor(wp / 12.0);
    vec2 lc = wp - tc * 12.0;
    vec4 m = cell(tc);
    float id = floor(m.r * 255.0 + 0.5), wall = floor(m.g * 255.0 + 0.5);
    float vr = floor(hsh(tc) * 4.0);
    vec4 col = vec4(0.0);
    if (earthId(id)) {
      float up = idAt(tc + vec2(0.0,-1.0)), dn = idAt(tc + vec2(0.0,1.0)), lf = idAt(tc + vec2(-1.0,0.0)), rt = idAt(tc + vec2(1.0,0.0));
      bool U = !solidId(up), D = !solidId(dn), L = !solidId(lf), R = !solidId(rt);
      float sky = surfDepth(tc);
      col.a = 1.0;
      // rounded corners and a slightly rough outline, so the ground does not read as a grid of squares
      vec2 q = lc - 0.5;
      float rc = 4.5;
      if (U && L && q.x < rc && q.y < rc && length(vec2(rc) - q) > rc) col.a = 0.0;
      if (U && R && q.x > 11.0 - rc && q.y < rc && length(vec2(11.0 - rc, rc) - q) > rc) col.a = 0.0;
      if (D && L && q.x < 3.0 && q.y > 8.0 && length(vec2(3.0, 8.0) - q) > 3.0) col.a = 0.0;
      if (D && R && q.x > 8.0 && q.y > 8.0 && length(vec2(8.0, 8.0) - q) > 3.0) col.a = 0.0;
      float j = floor(vnz(wp * 0.45) * 2.2);
      if ((L && lc.x < j) || (R && lc.x > 12.0 - j) || (D && lc.y > 12.0 - j)) col.a = 0.0;
      if (id != 1.0 && U && lc.y < floor(vnz(vec2(wp.x * 0.5, tc.y)) * 2.0)) col.a = 0.0;
      if (col.a > 0.5) {
        if (id == 2.0) col.rgb = soilCol(wp, sky);
        else if (id == 1.0) {
          float gt = 3.0 + floor(vnz(vec2(wp.x * 0.35, tc.y)) * 3.0);
          float side = (L && lc.x < 2.0 + hsh(vec2(wp.y, 1.0)) * 2.0) || (R && lc.x > 10.0 - hsh(vec2(wp.y, 2.0)) * 2.0) ? 1.0 : 0.0;
          if ((U && lc.y < gt) || (side > 0.5 && lc.y < gt + 3.0 + hsh(vec2(wp.x, 3.0)) * 3.0)) {
            float t = 0.62 - lc.y / (gt + 3.0) * 0.55 + (hsh(floor(wp / vec2(1.0, 2.0))) - 0.5) * 0.4;
            if (U && lc.y < 1.0) t += 0.3;
            col.rgb = ramp(hx(36.0,58.0,32.0), hx(50.0,80.0,40.0), hx(70.0,106.0,50.0), hx(96.0,134.0,62.0), hx(138.0,168.0,84.0), t);
          } else {
            col.rgb = soilCol(wp, sky);
            if (U && lc.y < gt + 2.0) col.rgb *= 0.72;   // dark humus under the turf
            if (U && lc.y < gt + 4.0 && hsh(vec2(floor(wp.x), 7.0)) > 0.82) col.rgb = hx(56.0, 84.0, 44.0);   // grass roots hanging down
          }
        } else if (id == 3.0) col.rgb = rockCol(wp, 0.5);
        else if (id == 10.0) col.rgb = rockCol(wp * 1.3, 1.0) * vec3(0.5, 0.5, 0.58);
        else {
          col.rgb = rockCol(wp, 0.5);
          vec2 oc = floor(wp / 3.0);
          float vein = vnz(wp * 0.35 + tc * 3.1);
          if (vein > 0.62 && hsh(oc + id) > 0.25) {
            float g = hsh(floor(wp));
            if (id == 8.0) col.rgb = g > 0.7 ? hx(222.0,164.0,112.0) : g > 0.3 ? hx(170.0,104.0,64.0) : hx(112.0,62.0,42.0);
            else col.rgb = g > 0.88 ? hx(122.0,120.0,134.0) : g > 0.4 ? hx(30.0,27.0,34.0) : hx(16.0,14.0,19.0);
          }
        }
        // light on edges that face open air, and soft shade under overhangs
        if (U && lc.y < 1.0 && id != 1.0) col.rgb *= 1.25;
        if (L && lc.x < 1.0) col.rgb *= 0.86;
        if (R && lc.x > 11.0) col.rgb *= 0.72;
        if (D) col.rgb *= lc.y > 10.0 ? 0.62 : lc.y > 8.0 ? 0.82 : 1.0;
      }
    } else if (id == 4.0) {
      float a;
      vec3 b = bark(wp, lc, a);
      if (a > 0.5) col = vec4(b, 1.0);
    } else if (id > 0.5 && !leafId(id)) {
      col = texture2D(uAtlas, (vec2(id * 12.0, vr * 12.0) + lc) / uAtlasSize);
      if (col.a > 0.5) {
        float up = idAt(tc + vec2(0.0,-1.0)), dn = idAt(tc + vec2(0.0,1.0));
        if (!solidId(dn) && lc.y > 11.0) col.rgb *= 0.55;
        else if (!solidId(up) && lc.y < 1.0) col.rgb *= 1.15;
      }
    }
    // leaves are drawn as one living crown over empty space and trunks
    if (!solidId(id)) {
      vec4 f = foliage(wp, tc);
      if (f.a > 0.5 && (id != 4.0 || col.a < 0.5 || hsh(floor(wp / 2.0)) > 0.3)) col = f;
    }
    if (col.a < 0.5) {
      if (wall > 0.5) {
        vec3 wc = wall == 1.0 ? soilCol(wp * 0.8 + 31.0, 40.0) : wall == 2.0 ? rockCol(wp * 0.75 + 57.0, 1.0)
          : texture2D(uAtlas, (vec2(wall * 12.0, (4.0 + vr) * 12.0) + lc) / uAtlasSize).rgb;
        // walls sit far back: darker, cooler and softer than the rock in front
        wc = mix(wc, vec3(dot(wc, vec3(0.3, 0.5, 0.2))) * vec3(0.8, 0.85, 1.0), wall < 2.5 ? 0.45 : 0.0) * 0.5;
        float up = idAt(tc + vec2(0.0,-1.0)), lf = idAt(tc + vec2(-1.0,0.0)), rt = idAt(tc + vec2(1.0,0.0));
        if (solidId(up)) wc *= lc.y < 2.0 ? 0.55 : lc.y < 4.0 ? 0.72 : lc.y < 6.0 ? 0.88 : 1.0;
        if (solidId(lf) && lc.x < 3.0) wc *= 0.78;
        if (solidId(rt) && lc.x > 9.0) wc *= 0.78;
        col = vec4(wc, 1.0);
      } else discard;
    }
    gl_FragColor = vec4(col.rgb * lightAt(wp), 1.0);
  }`,
  depthTest: false, depthWrite: false,
});
const tileMesh = new THREE.Mesh(new THREE.PlaneGeometry(W * T, H * T), tileMat);
tileMesh.position.set((W * T) / 2, -(H * T) / 2, 0);
tileMesh.renderOrder = 1;
scene.add(tileMesh);

const V3 = () => new THREE.Vector3();
const skyMat = new THREE.ShaderMaterial({
  uniforms: {
    uCam: { value: new THREE.Vector2() }, uView: { value: new THREE.Vector2(VW, VH) }, uHorizon: { value: 360 }, uTime: { value: 0 },
    uTop: { value: V3() }, uMid: { value: V3() }, uLow: { value: V3() }, uSunCol: { value: V3() }, uHaze: { value: V3() },
    uNight: { value: 0 }, uRain: { value: 0 }, uSun: { value: new THREE.Vector3() }, uMoon: { value: new THREE.Vector3() }, uFlashK: { value: 0 },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `
  varying vec2 vUv; uniform vec2 uCam; uniform vec2 uView; uniform float uHorizon; uniform float uTime;
  uniform vec3 uTop, uMid, uLow, uSunCol, uHaze, uSun, uMoon; uniform float uNight, uRain, uFlashK;
  float hsh(float x){ return fract(sin(x * 127.1) * 43758.5453); }
  float hsh2(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
  float vn(float x){ float i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f); return mix(hsh(i), hsh(i+1.0), f); }
  float vn2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
    return mix(mix(hsh2(i), hsh2(i+vec2(1.0,0.0)), f.x), mix(hsh2(i+vec2(0.0,1.0)), hsh2(i+vec2(1.0,1.0)), f.x), f.y); }
  float fbm2(vec2 p){ return vn2(p)*0.5 + vn2(p*2.1+5.3)*0.3 + vn2(p*4.3+1.7)*0.2; }
  float rid(float x){ return 1.0 - abs(vn(x) * 2.0 - 1.0); }
  float farPeak(float x, float G){ return G - 92.0 - rid(x * 0.0045) * 92.0 - vn(x * 0.02) * 22.0 - vn(x * 0.09) * 5.0; }
  float midRidge(float x, float G){ return G - 52.0 - rid(x * 0.008 + 3.0) * 62.0 - vn(x * 0.04) * 12.0 - vn(x * 0.17) * 3.0; }
  void main(){
    vec2 p = floor(vec2(vUv.x, 1.0 - vUv.y) * uView);
    float wy = uCam.y + p.y;
    float k = clamp((wy - (uHorizon - 420.0)) / 470.0, 0.0, 1.0);
    vec3 c = k < 0.6 ? mix(uTop, uMid, k / 0.6) : mix(uMid, uLow, (k - 0.6) / 0.4);
    // twinkling stars, only at night and without rain
    float h = hsh2(vec2(p.x + floor(uCam.x * 0.03), p.y + floor(uCam.y * 0.03)));
    if (h > 0.9965) c = mix(c, vec3(1.0, 0.96, 0.88), uNight * (1.0 - uRain) * (0.55 + 0.45 * sin(uTime * 2.5 + h * 900.0)));
    // faint sun rays
    vec2 sv = vec2(p.x, wy) - uSun.xy;
    float sa = atan(sv.y, sv.x), sdist = length(sv);
    float ray = vn(sa * 14.0 + uTime * 0.04) * vn(sa * 31.0 - uTime * 0.03);
    if (ray > 0.38 && sdist < 340.0) c = mix(c, uSunCol, 0.09 * (1.0 - sdist / 340.0) * uSun.z * (1.0 - uRain));
    // glow around the sun, and its disc
    if (uSun.z > 0.01) {
      if (sdist < 70.0) c = mix(c, uSunCol, 0.22 * (1.0 - sdist / 70.0) * uSun.z * (1.0 - uRain * 0.8));
      if (sdist < 11.0) c = mix(c, mix(vec3(1.0, 0.97, 0.82), vec3(1.0, 0.6, 0.35), 1.0 - clamp(uSun.z * 2.0, 0.0, 1.0)), uSun.z * (1.0 - uRain * 0.7));
    }
    // crescent moon with craters
    vec2 mv = vec2(p.x, wy) - uMoon.xy;
    float md = length(mv);
    if (uMoon.z > 0.01) {
      if (md < 40.0) c = mix(c, vec3(0.6, 0.66, 0.9), 0.12 * (1.0 - md / 40.0) * uMoon.z);
      if (md < 8.0 && length(mv - vec2(3.0, -2.0)) > 7.0) {
        vec3 mc = vec3(0.92, 0.93, 1.0);
        if (hsh2(floor(mv)) > 0.82) mc = vec3(0.74, 0.76, 0.86);
        c = mix(c, mc, uMoon.z * (1.0 - uRain * 0.8));
      }
    }
    // ---- far scenery: each layer slides at its own speed (parallax) and fades into the haze with distance
    float G = uHorizon - 40.0, ref = G - uView.y * 0.5;
    vec3 lit = uSunCol * 0.6 + 0.4;
    float sunSide = uSun.z > 0.01 ? sign(uSun.x - p.x) : sign(uMoon.x - p.x);
    // soft rolling clouds, lit on top and grey underneath
    {
      float k = 0.03;
      vec2 l = vec2(p.x + uCam.x * k + uTime * (2.5 + uRain * 9.0), p.y + uCam.y * k + (1.0 - k) * ref);
      float gc = G - 235.0, env = abs(l.y - gc) / (46.0 + uRain * 60.0);
      float d0 = fbm2(vec2(l.x * 0.009, l.y * 0.03)) - 0.5 - env * env * 0.35 + uRain * 0.32;
      if (d0 > 0.0) {
        float du = fbm2(vec2(l.x * 0.009, (l.y - 5.0) * 0.03)) - 0.5 - pow(abs(l.y - 5.0 - gc) / (46.0 + uRain * 60.0), 2.0) * 0.35 + uRain * 0.32;
        float t = clamp(0.55 + (d0 - du) * 6.0, 0.0, 1.0);
        vec3 hi = mix(vec3(1.0, 0.98, 0.94), uSunCol, 0.45), lo = mix(uHaze, uMid, 0.5) * 0.82;
        vec3 cc = t > 0.66 ? hi : t > 0.33 ? mix(hi, lo, 0.5) : lo;
        cc = mix(cc, uHaze * 0.7, uNight * 0.55) * mix(1.0, 0.62, uRain);
        c = mix(c, cc, clamp(d0 * 7.0, 0.0, 0.92));
      }
    }
    // 1: far snowy peaks
    {
      float k = 0.06; vec2 l = vec2(p.x + uCam.x * k, p.y + uCam.y * k + (1.0 - k) * ref);
      float h = farPeak(l.x, G);
      if (l.y > h) {
        float s = farPeak(l.x + 2.0, G) - farPeak(l.x - 2.0, G);
        float face = clamp(s * 0.3, -1.0, 1.0) * sunSide;
        vec3 mc = vec3(0.47, 0.53, 0.68) * (0.9 + face * 0.14);
        if (l.y < G - 158.0 + vn(l.x * 0.05) * 22.0 + vn(l.x * 0.3) * 4.0) mc = mix(vec3(0.86, 0.9, 1.0), vec3(0.62, 0.68, 0.84), step(0.0, -face));
        mc = mix(mc * lit, uHaze, 0.42 + uNight * 0.18);
        c = mix(mc, uHaze, clamp((l.y - h) / 140.0, 0.0, 0.45));
      }
    }
    // 2: forested ridges with an old pagoda on the crest
    {
      float k = 0.16; vec2 l = vec2(p.x + uCam.x * k, p.y + uCam.y * k + (1.0 - k) * ref);
      float h = midRidge(l.x, G);
      // pagoda, five roofs with upturned eaves
      float px0 = floor(l.x / 760.0) * 760.0 + 380.0;
      float pd = l.x - px0, base = midRidge(px0, G) + 3.0, up = base - l.y;
      bool pag = false;
      if (vn(px0 * 0.37) > 0.35 && abs(pd) < 16.0 && up > 0.0) {
        float tier = floor(up / 8.0), w = mod(up, 8.0);
        if (tier < 5.0) {
          float rw = 14.0 - tier * 2.0;
          pag = w >= 5.0 ? abs(pd) < rw - (w - 5.0) * 2.5 + (w < 6.0 ? 1.0 : 0.0) : abs(pd) < rw - 5.0;
        } else pag = up < 52.0 && abs(pd) < (mod(up, 3.0) < 1.0 ? 1.5 : 0.6);
      }
      if (l.y > h || pag) {
        float s = midRidge(l.x + 2.0, G) - midRidge(l.x - 2.0, G);
        float face = clamp(s * 0.25, -1.0, 1.0) * sunSide;
        float spk = hsh2(floor(l / 2.0)) * 0.08;
        vec3 mc = vec3(0.27, 0.36, 0.42) * (0.92 + face * 0.12 + spk);
        if (pag) mc = vec3(0.2, 0.2, 0.26);
        mc = mix(mc * lit, uHaze, 0.32 + uNight * 0.16);
        c = pag ? mc : mix(mc, uHaze, clamp((l.y - h) / 110.0, 0.0, 0.4));
      }
    }
    // mist rising from the valley floor
    {
      float k = 0.24; vec2 l = vec2(p.x + uCam.x * k, p.y + uCam.y * k + (1.0 - k) * ref);
      float my = G - 48.0 - vn(l.x * 0.012 + uTime * 0.03) * 22.0;
      if (l.y > my) c = mix(c, uHaze, clamp((l.y - my) / 30.0, 0.0, 0.55) * (0.7 + uRain * 0.4));
    }
    // 3: tall cedar woods
    {
      float k = 0.32; vec2 l = vec2(p.x + uCam.x * k, p.y + uCam.y * k + (1.0 - k) * ref);
      float hb = G - 32.0 - vn(l.x * 0.011 + 5.0) * 40.0 - vn(l.x * 0.05) * 6.0;
      bool tree = l.y > hb + 4.0;
      float tlit = 0.0;
      for (int i = -1; i <= 1; i++) {
        float cl = floor(l.x / 7.0) + float(i);
        float cx = cl * 7.0 + 3.5 + (hsh(cl) - 0.5) * 3.0;
        float top = G - 32.0 - vn(cx * 0.011 + 5.0) * 40.0 - vn(cx * 0.05) * 6.0 - 8.0 - hsh(cl + 3.0) * 16.0;
        float dy = l.y - top, wdt = dy * 0.34 * (0.72 + 0.28 * fract(dy / 4.0)) + 0.5;
        if (dy > 0.0 && abs(l.x - cx) < wdt) { tree = true; tlit = (l.x - cx) * sunSide < 0.0 ? 0.0 : 1.0; }
      }
      if (tree) {
        vec3 mc = mix(vec3(0.15, 0.24, 0.25), vec3(0.22, 0.33, 0.31), tlit) * lit;
        c = mix(mc, uHaze, 0.2 + uNight * 0.14 + clamp((l.y - hb) / 90.0, 0.0, 0.3));
      }
    }
    // 4: near woodland of round crowns, a few in bloom
    {
      float k = 0.55; vec2 l = vec2(p.x + uCam.x * k, p.y + uCam.y * k + (1.0 - k) * ref);
      float hb = G - 10.0 - vn(l.x * 0.02 + 11.0) * 22.0;
      bool tree = l.y > hb + 6.0; float tt = l.y > hb + 6.0 ? (hsh(floor(l.x / 2.0)) > 0.72 ? 0.05 : 0.3) : 0.4; float pink = 0.0;
      for (int i = -1; i <= 1; i++) {
        float cl = floor(l.x / 11.0) + float(i);
        float cx = cl * 11.0 + 5.5 + (hsh(cl + 7.0) - 0.5) * 5.0;
        float r = 6.0 + hsh(cl + 1.0) * 5.0;
        float cy = G - 10.0 - vn(cx * 0.02 + 11.0) * 22.0 - r * 0.2 - hsh(cl + 2.0) * 5.0;
        vec2 v = (l - vec2(cx, cy)) / r;
        float dd = length(v) + (vn(l.x * 0.7 + l.y * 0.3) - 0.5) * 0.25;
        if (dd < 1.0) { tree = true; tt = 0.5 - dot(v, vec2(0.55 * sunSide, 0.83) * vec2(-1.0, -1.0)) * -0.45 + hsh2(floor(l / 2.0)) * 0.12; pink = step(0.93, hsh(cl + 4.0)); }
      }
      if (tree) {
        vec3 a = mix(vec3(0.11, 0.18, 0.15), vec3(0.42, 0.26, 0.32), pink), b = mix(vec3(0.2, 0.3, 0.2), vec3(0.62, 0.42, 0.48), pink);
        vec3 mc = (tt > 0.55 ? b : tt < 0.1 ? a * 0.72 : a) * lit;
        c = mix(mc, uHaze, 0.1 + uNight * 0.12 + clamp((l.y - hb) / 70.0, 0.0, 0.25));
      }
    }
    c += vec3(uFlashK);
    // ordered dithering between color steps, for smooth pixel art gradients
    vec2 bq = floor(p);
    float bd = fract(bq.x * 0.5 + bq.y * bq.y * 0.75) + fract(floor(bq.x * 0.5) * 0.5 + floor(bq.y * 0.5) * floor(bq.y * 0.5) * 0.75) * 0.25;
    c = floor(c * 26.0 + bd * 0.8) / 26.0;
    gl_FragColor = vec4(c, 1.0);
  }`,
  depthTest: false, depthWrite: false,
});
const skyMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), skyMat);
skyMesh.renderOrder = 0;
camera.add(skyMesh);

const sprCanvas = document.createElement("canvas"), fxCanvas = document.createElement("canvas"), backCanvas = document.createElement("canvas");
const sprTex = new THREE.CanvasTexture(sprCanvas), fxTex = new THREE.CanvasTexture(fxCanvas);
for (const t of [sprTex, fxTex]) { t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; }
const sprMat = new THREE.ShaderMaterial({
  uniforms: { ...shared, uTex: { value: sprTex }, uCam: { value: new THREE.Vector2() }, uView: { value: new THREE.Vector2(VW, VH) } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `varying vec2 vUv; uniform sampler2D uTex; uniform vec2 uCam; uniform vec2 uView;
  ${LIGHT_GLSL}
  void main(){
    vec4 c = texture2D(uTex, vUv);
    if (c.a < 0.01) discard;
    vec2 wp = uCam + floor(vec2(vUv.x, 1.0 - vUv.y) * uView) + 0.5;
    vec3 L = c.a > 0.99 && c.r + c.g + c.b > 2.95 ? vec3(1.0) : max(lightAt(wp), vec3(0.16, 0.17, 0.22));
    gl_FragColor = vec4(c.rgb * L, c.a);
  }`,
  transparent: true, depthTest: false, depthWrite: false,
});
const fxMat = new THREE.ShaderMaterial({
  uniforms: { uTex: { value: fxTex } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `varying vec2 vUv; uniform sampler2D uTex; void main(){ vec4 c = texture2D(uTex, vUv); if (c.a < 0.01) discard; gl_FragColor = c; }`,
  transparent: true, depthTest: false, depthWrite: false,
});
const sprMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), sprMat), fxMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), fxMat);
sprMesh.renderOrder = 2;
fxMesh.renderOrder = 3;
camera.add(sprMesh);
camera.add(fxMesh);

let sg = null, fxFrame = null, fxImg = null, fxg = null, backFrame = null, backImg = null, bg2 = null;
function resize() {
  const iw = innerWidth, ih = innerHeight;
  const scale = Math.max(1, Math.floor(Math.min(iw, ih) / 205));
  VW = Math.ceil(iw / scale);
  VH = Math.ceil(ih / scale);
  renderer.setSize(VW, VH, false);
  camera.right = VW;
  camera.bottom = -VH;
  camera.updateProjectionMatrix();
  for (const [m, z] of [[skyMesh, -3], [sprMesh, -2], [fxMesh, -1]]) {
    m.scale.set(VW, VH, 1);
    m.position.set(VW / 2, -VH / 2, z);
  }
  skyMat.uniforms.uView.value.set(VW, VH);
  sprMat.uniforms.uView.value.set(VW, VH);
  sprCanvas.width = fxCanvas.width = VW;
  sprCanvas.height = fxCanvas.height = VH;
  sg = sprCanvas.getContext("2d");
  sg.imageSmoothingEnabled = false;
  fxg = fxCanvas.getContext("2d");
  fxFrame = createFrame(VW, VH);
  fxImg = fxg.createImageData(VW, VH);
  backCanvas.width = VW;
  backCanvas.height = VH;
  bg2 = backCanvas.getContext("2d");
  backFrame = createFrame(VW, VH);
  backImg = bg2.createImageData(VW, VH);
  sprTex.dispose();
  fxTex.dispose();
  sprTex.needsUpdate = fxTex.needsUpdate = true;
  document.getElementById("rotate").hidden = !(ih > iw * 1.15);
}

// ---------------------------------------------------------------- light and map
const lightF = new Float32Array(W * H);
let lightDirty = true, mapDirty = true;
function computeLight() {
  lightF.fill(0);
  for (let x = 0; x < W; x++)
    for (let y = 0; y < H; y++) {
      const t = tiles[y * W + x];
      if (SOLID[t]) break;
      if (walls[y * W + x]) break;
      lightF[y * W + x] = 1;
    }
  const dec = (i) => (SOLID[tiles[i]] ? 0.24 : walls[i] ? 0.075 : 0.04);
  for (let pass = 0; pass < 3; pass++) {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, d = dec(i);
      let v = lightF[i];
      if (x > 0) v = Math.max(v, lightF[i - 1] - d);
      if (y > 0) v = Math.max(v, lightF[i - W] - d);
      lightF[i] = v;
    }
    for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) {
      const i = y * W + x, d = dec(i);
      let v = lightF[i];
      if (x < W - 1) v = Math.max(v, lightF[i + 1] - d);
      if (y < H - 1) v = Math.max(v, lightF[i + W] - d);
      lightF[i] = v;
    }
  }
  for (let i = 0; i < W * H; i++) lightData[i * 4] = Math.round(lightF[i] * 255);
  lightTex.needsUpdate = true;
}
function uploadMap() {
  for (let i = 0; i < W * H; i++) {
    mapData[i * 4] = tiles[i];
    mapData[i * 4 + 1] = walls[i];
    mapData[i * 4 + 2] = Math.max(0, Math.min(255, Math.floor(i / W) - surf[i % W]));
  }
  mapTex.needsUpdate = true;
}
function setTile(x, y, t) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = y * W + x;
  tiles[i] = t;
  mapData[i * 4] = t;
  mapTex.needsUpdate = true;
  lightDirty = true;
  dirtyWorld = true;
}

// ---------------------------------------------------------------- effects
const effects = [];
function fx(mod, o) {
  const e = createFx(mod, o);
  effects.push(e);
  return e;
}
let shakeT = 0, shakeA = 0, hitStop = 0;
function shake(a, t) { shakeA = Math.max(shakeA, a); shakeT = Math.max(shakeT, t); }
const floaters = [];
function floatText(x, y, str, col) { floaters.push({ x, y, str: String(str), col, t: 0 }); }
const ambient = [];

// ---------------------------------------------------------------- entities
const player = { x: 0, y: 0, w: 10, h: 34, skidT: 0, landT: 0, scarf: null, airJumps: 1, climb: false, wasClimb: false, act: null, ghosts: [], stepPh: 0, vx: 0, vy: 0, dir: 1, ground: false, coyote: 0, jumpBuf: 0, atk: 0, atkCd: 0, combo: 0, lastAtk: -9, hurtT: 0, inv: 0, dashT: 0, dashCd: 0, dead: 0, runT: 0, mineT: 0, hitList: null };
const enemies = [], drops = [];
let mining = null, dirtyWorld = false;

function collideBox(e, dx, dy) {
  // move along x, then y, against solid tiles
  e.x += dx;
  let x0 = Math.floor(e.x / T), x1 = Math.floor((e.x + e.w - 0.01) / T), y0 = Math.floor(e.y / T), y1 = Math.floor((e.y + e.h - 0.01) / T);
  let hitX = false;
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (solidAt(tx, ty)) {
    if (dx > 0) e.x = tx * T - e.w; else if (dx < 0) e.x = (tx + 1) * T;
    hitX = true;
  }
  e.y += dy;
  x0 = Math.floor(e.x / T); x1 = Math.floor((e.x + e.w - 0.01) / T); y0 = Math.floor(e.y / T); y1 = Math.floor((e.y + e.h - 0.01) / T);
  let ground = false, ceil = false;
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (solidAt(tx, ty)) {
    if (dy > 0) { e.y = ty * T - e.h; ground = true; } else if (dy < 0) { e.y = (ty + 1) * T; ceil = true; }
  }
  return { hitX, ground, ceil };
}
function boxFree(x, y, w, h) {
  for (let ty = Math.floor(y / T); ty <= Math.floor((y + h - 0.01) / T); ty++)
    for (let tx = Math.floor(x / T); tx <= Math.floor((x + w - 0.01) / T); tx++) if (solidAt(tx, ty)) return false;
  return true;
}
const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

function spawnDrop(kind, x, y, n = 1) {
  for (let i = 0; i < n; i++) drops.push({ kind, x: x - 4, y: y - 4, w: 8, h: 8, vx: (Math.random() - 0.5) * 60, vy: -80 - Math.random() * 60, t: 0 });
}

function spawnEnemy() {
  if (enemies.length >= 6 || player.dead) return;
  const side = Math.random() < 0.5 ? -1 : 1;
  const x = Math.floor((player.x + side * (VW / 2 + 30 + Math.random() * 80)) / T);
  if (x < 3 || x > W - 4 || (x > VX0 - 2 && x < VX1 + 2)) return;
  const py = Math.floor(player.y / T);
  for (let k = 0; k < 40; k++) {
    const y = py + ((k & 1) ? -1 : 1) * (k >> 1);
    if (!solidAt(x, y) && !solidAt(x, y - 1) && solidAt(x, y + 1)) {
      const deep = y - surf[x] > 18, tier = deep ? 2 : 1;
      enemies.push({ x: x * T, y: (y + 1) * T - 10, w: 14, h: 10, vx: 0, vy: 0, hp: tier === 2 ? 7 : 3, max: tier === 2 ? 7 : 3, tier, ground: false, hop: 0.5 + Math.random(), hurt: 0, squash: 0, dir: -side, kb: 0 });
      return;
    }
  }
}

// ---------------------------------------------------------------- player actions
const pc = () => ({ x: player.x + player.w / 2, y: player.y + player.h });
// chained strikes: each one uses the poses and timing of its own PixelFX effect
const MOVES = {
  slash: { mod: fxSlash, t0: -0.12, end: 0.44, dmg: 1, opts: (w) => ({ radius: w.radius + 8, palette: w.pal }) },
  double: { mod: fxDouble, t0: -0.1, end: 0.5, dmg: 0.8, opts: (w) => ({ palette: w.pal }) },
  spin: { mod: fxSpin, t0: -0.12, end: 0.56, dmg: 1.5, around: true, fin: true, opts: (w) => ({ palette: w.pal, radius: 46 }) },
  cleave: { mod: fxCleave, t0: -0.16, end: 0.8, dmg: 2.4, extra: 14, fin: true, opts: () => ({}) },
};
const COMBOS = [["slash", "double"], ["slash", "double", "spin"], ["slash", "double", "cleave"]];
let cine = 0, cineZoom = 0, flashT = 0;
function startMove(step) {
  const name = COMBOS[S.weapon][step], m = MOVES[name];
  player.act = { step, name, t: m.t0, queued: false };
  player.combo = step + 1;
  if (m.fin) { cine = 1.1; $("cine").classList.add("on"); }
}
function attack() {
  if (player.dead > 0 || dialogOpen || forging > 0) return;
  if (player.act) { player.act.queued = true; return; }
  if (player.atkCd > 0) return;
  startMove(0);
}
function moveHit(m, h, last) {
  const wpn = WEAPONS[S.weapon], f = pc(), d = player.dir, reach = wpn.reach + (m.extra || 0);
  const box = m.around ? { x: f.x - reach, y: player.y - 14, w: reach * 2, h: player.h + 16 }
    : { x: d > 0 ? f.x - 8 : f.x - reach, y: player.y - 14, w: reach + 8, h: player.h + 16 };
  const dmg = Math.round(wpn.dmg * m.dmg * (1 + (S.lvl - 1) * 0.15) * 10) / 10;
  let any = false;
  for (const e of enemies.slice()) if (overlap(box, e)) { any = true; damageEnemy(e, dmg, m.around ? Math.sign(e.x + e.w / 2 - f.x) || d : d, (h.push ?? 2.8) * (m.fin && last ? 1 : 0.5), S.weapon === 2 ? "metal" : "wood", ++hitSeq); }
  if (any) { hitStop = Math.max(hitStop, (h.stop ?? 0.1) * (m.fin ? 1.4 : 0.9)); shake(h.amp ?? 2, h.shake ?? 0.15); }
  if (m.fin && last) {
    SFX.finisher();
    flashT = 0.16;
    cineZoom = 0.14;
    shake(3, 0.3);
    for (let i = 0; i < 14; i++) dust(f.x + d * (10 + Math.random() * 30), f.y - 1, (Math.random() - 0.3) * 90 * d, -40 - Math.random() * 80, ["#d8c8b0", "#a89a88", "#fff4bc"][i % 3]);
  }
  if (player.ground) player.vx = d * (m.fin ? 70 : 45);
}
function updateAct(dt, moving) {
  const A = player.act, m = MOVES[A.name], act = m.mod.act, prev = A.t;
  A.t += dt;
  if (prev < 0 && A.t >= 0) {
    const f = pc(), w = WEAPONS[S.weapon];
    fx(m.mod, { x: f.x, y: f.y, flip: player.dir < 0, seed: (Math.random() * 99) | 0, ...m.opts(w) });
    SFX.swing(A.step, S.weapon === 2);
  }
  act.hits.forEach((h, i) => { if (prev < h.t && A.t >= h.t) moveHit(m, h, i === act.hits.length - 1); });
  for (const d0 of act.dust ?? []) if (prev < d0.t && A.t >= d0.t) {
    const f = pc();
    for (let i = 0; i < Math.min(5, d0.n); i++) dust(f.x + player.dir * d0.x, f.y - 1, (d0.dir ?? 0) * player.dir * (20 + Math.random() * 50), -20 - Math.random() * 40, "#c8b8a0");
  }
  const lastHit = act.hits[act.hits.length - 1].t, chain = COMBOS[S.weapon];
  if (A.queued && A.t >= lastHit + 0.04 && A.step < chain.length - 1) startMove(A.step + 1);
  else if (A.t >= m.end || (moving && A.t > lastHit + 0.12)) {
    player.act = null;
    player.atkCd = A.step === chain.length - 1 ? 0.22 : 0.05;
  }
}
// small dust and sparks, drawn pixel by pixel
const dusts = [];
function dust(x, y, vx, vy, col) { if (dusts.length < 160) dusts.push({ x, y, vx, vy, col, t: 0, life: 0.35 + Math.random() * 0.3 }); }
function technique() {
  if (S.weapon < 2 || player.dashCd > 0 || player.dead || dialogOpen) return;
  player.act = null;
  player.dashT = 0.22;
  player.dashCd = 1.6;
  player.inv = Math.max(player.inv, 0.3);
  player.hitList = new Set();
  const f = pc();
  fx(fxThrust, { x: f.x - player.dir * 8, y: f.y, flip: player.dir < 0 });
  shake(1.5, 0.15);
  SFX.dash();
}
let hitSeq = 0;
function damageEnemy(e, dmg, kdir, push = 2.8, kind = "wood", hid = 0) {
  if (hid) { if (e.hid === hid) return; e.hid = hid; } else if (e.hurt > 0.08) return;
  e.hp -= dmg;
  e.hurt = 0.2;
  e.vx = kdir * 30 * push;
  e.vy = -30 * push - 15;
  e.kb = 0.25;
  e.squash = 1;
  const ex = e.x + e.w / 2, ey = e.y + e.h;
  fx(fxSpark, { x: ex - kdir * 10, y: ey - 2, flip: kdir < 0, height: 8, seed: (Math.random() * 99) | 0 });
  floatText(ex, e.y - 4, dmg, "#ffe26b");
  hitStop = Math.max(hitStop, 0.06);
  shake(1.5, 0.12);
  SFX.impact(kind);
  for (let i = 0; i < 6; i++) dust(ex, ey - 5, kdir * (30 + Math.random() * 70), -30 - Math.random() * 70, e.tier === 2 ? "#c88a62" : "#9ec0a4");
  if (e.hp <= 0) {
    fx(fxPoof, { x: ex, y: ey, palette: e.tier === 2 ? ["#3a1e14", "#6e4030", "#b87a5a", "#d8a07a", "#f6e0d0", "#ffffff"] : ["#1e2a24", "#3e5a48", "#6a8a72", "#9ec0a4", "#e0f0e4", "#ffffff"] });
    SFX.kill();
    for (let i = 0; i < 12; i++) bit(ex + (Math.random() - 0.5) * 8, ey - 4, (Math.random() - 0.5) * 160 + kdir * 40, -60 - Math.random() * 130, e.tier === 2 ? ["#b87a5a", "#d8a07a", "#6e4030"][i % 3] : ["#6a8a72", "#9ec0a4", "#3e5a48"][i % 3], { size: i % 3 ? 1 : 2, bounce: 0.12, life: 1.6 + Math.random() });
    spawnDrop("lodo", ex, e.y, e.tier === 2 ? 2 : 1);
    if (e.tier === 2 && Math.random() < 0.5) spawnDrop("ferro", ex, e.y);
    gainXp(e.tier === 2 ? 9 : 4);
    enemies.splice(enemies.indexOf(e), 1);
  }
}
function gainXp(n) {
  S.xp += n;
  while (S.xp >= xpNeed()) {
    S.xp -= xpNeed();
    S.lvl++;
    S.maxHp++;
    S.hp = S.maxHp;
    const f = pc();
    fx(fxLevel, { x: f.x, y: f.y, text: "LEVEL UP!" });
    SFX.level();
    toast(`Level ${S.lvl}! Max health ${S.maxHp} and stronger strikes`);
  }
  hud();
}
function hurtPlayer(dmg, from) {
  if (player.inv > 0 || player.dead) return;
  S.hp -= dmg;
  player.inv = 0.9;
  player.hurtT = 0.2;
  player.vx = (player.x + player.w / 2 < from ? -1 : 1) * 150;
  player.vy = -150;
  shake(2.5, 0.2);
  SFX.hurt();
  const f = pc();
  floatText(f.x, player.y - 4, "-" + dmg, "#ff6a6a");
  if (S.hp <= 0) {
    S.hp = 0;
    player.dead = 1.6;
    fx(fxPoof, { x: f.x, y: f.y });
    toast("Takeru fell. He wakes up back in the village.");
  }
  hud();
}

// ---------------------------------------------------------------- input
const keys = new Set(), touch = { left: false, right: false, jump: false };
addEventListener("keydown", (e) => {
  if (e.repeat) return;
  const k = e.key.toLowerCase();
  keys.add(k);
  if (k === " " || k === "w" || k === "arrowup") { player.jumpBuf = 0.12; e.preventDefault(); }
  if (k === "j" || k === "x") attack();
  if (k === "k" || k === "c") technique();
  if (k === "e") talk();
  if (k === "q") toggleMode();
  if (dialogOpen && (k === "enter" || k === " ")) dialogNext();
});
addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
const pointer = { down: false, sx: 0, sy: 0, tapped: false };
function toScreen(e) {
  const r = canvas.getBoundingClientRect();
  pointer.sx = ((e.clientX - r.left) / r.width) * VW;
  pointer.sy = ((e.clientY - r.top) / r.height) * VH;
}
canvas.addEventListener("pointerdown", (e) => {
  if (!started) return;
  toScreen(e);
  // clicking or tapping on Gorō talks to him, as long as Takeru is close enough to be heard
  const wx = camX + pointer.sx, wy = camY + pointer.sy;
  if (Math.abs(wx - SMITH.x) < 14 && wy > SMITH.y - 44 && wy < SMITH.y + 4) {
    if (nearSmith(220)) talk(220);
    else toast("Walk closer to Gorō to talk to him.");
    return;
  }
  pointer.down = true;
  pointer.tapped = true;
  canvas.setPointerCapture?.(e.pointerId);
});
canvas.addEventListener("pointermove", (e) => { if (pointer.down) toScreen(e); });
for (const ev of ["pointerup", "pointercancel"]) canvas.addEventListener(ev, () => { pointer.down = false; mining = null; });
canvas.addEventListener("contextmenu", (e) => e.preventDefault());
function holdBtn(id, prop) {
  const b = document.getElementById(id);
  const on = (e) => { e.preventDefault(); touch[prop] = true; b.classList.add("on"); if (prop === "jump") player.jumpBuf = 0.12; };
  const off = (e) => { e.preventDefault(); touch[prop] = false; b.classList.remove("on"); };
  b.addEventListener("pointerdown", on);
  for (const ev of ["pointerup", "pointercancel", "pointerleave"]) b.addEventListener(ev, off);
}
function tapBtn(id, fn) {
  const b = document.getElementById(id);
  b.addEventListener("pointerdown", (e) => { e.preventDefault(); b.classList.add("on"); fn(); });
  for (const ev of ["pointerup", "pointercancel", "pointerleave"]) b.addEventListener(ev, () => b.classList.remove("on"));
}

// ---------------------------------------------------------------- interface
const $ = (id) => document.getElementById(id);
let toastT = 0;
function toast(msg) {
  const t = $("toast");
  t.textContent = msg;
  t.classList.add("show");
  toastT = 3.2;
}
const iconURL = {};
for (const k in ICONS) iconURL[k] = ICONS[k].toDataURL();
const heartFull = pixelHeart(true).toDataURL(), heartEmpty = pixelHeart(false).toDataURL();
function hud() {
  let h = "";
  for (let i = 0; i < S.maxHp; i++) h += `<img src="${i < S.hp ? heartFull : heartEmpty}" alt="">`;
  $("hearts").innerHTML = h;
  $("lvl").textContent = `Level ${S.lvl}`;
  $("xpbar").style.width = `${Math.min(100, (S.xp / xpNeed()) * 100)}%`;
  $("weapon").textContent = WEAPONS[S.weapon].name;
  const q = QUESTS[S.q];
  let qt = S.q === 0 ? "Talk to Gorō the smith in the village" : q.text;
  if (q?.need) qt += " (" + Object.entries(q.need).map(([k, n]) => `${Math.min(S.inv[k], n)}/${n}`).join(", ") + ")";
  $("quest").textContent = qt;
  $("inv").innerHTML = Object.keys(S.inv)
    .map((k) => `<button class="slot${S.mode === "colocar" && S.place === k ? " sel" : ""}" data-k="${k}" aria-label="${ITEM_NAME[k]}"><img src="${iconURL[k]}" alt=""><span>${S.inv[k]}</span></button>`)
    .join("");
  $("skill").hidden = S.weapon < 2;
  $("mode").textContent = S.mode === "quebrar" ? "Mode: break" : "Mode: build";
}
$("inv").addEventListener("click", (e) => {
  const b = e.target.closest(".slot");
  if (!b) return;
  const k = b.dataset.k;
  if (!PLACE[k]) { toast(`${ITEM_NAME[k]} can't be placed in the world`); return; }
  S.place = k;
  S.mode = "colocar";
  hud();
});
const PLACE = { terra: DIRT, pedra: STONE, madeira: PLANK };
function toggleMode() {
  S.mode = S.mode === "quebrar" ? "colocar" : "quebrar";
  toast(S.mode === "quebrar" ? "Hold your finger on a block near Takeru to break it" : `Tap near Takeru to place ${ITEM_NAME[S.place].toLowerCase()}`);
  hud();
}

// dialog with the smith
let dialogOpen = false, dialogPages = [], dialogDone = null;
function openDialog(pages, done) {
  dialogOpen = true;
  dialogPages = pages.slice();
  dialogDone = done;
  $("dialog").hidden = false;
  dialogNext();
}
function dialogNext() {
  SFX.talk();
  const p = dialogPages.shift();
  if (!p) {
    $("dialog").hidden = true;
    dialogOpen = false;
    const d = dialogDone;
    dialogDone = null;
    d?.();
    return;
  }
  $("dname").textContent = p[0];
  $("dtext").textContent = p[1];
  $("dnext").textContent = p[2] ?? (dialogPages.length ? "Next" : "Close");
}
$("dnext").addEventListener("click", dialogNext);
const has = (need) => Object.entries(need).every(([k, n]) => S.inv[k] >= n);
function nearSmith(range = 64) {
  const f = pc();
  return Math.abs(f.x - SMITH.x) < range && Math.abs(f.y - SMITH.y) < 40;
}
function talk(range) {
  if (!nearSmith(range) || dialogOpen || player.dead || forging > 0) return;
  const G = "Gorō the smith";
  if (S.q === 0) {
    openDialog([
      [G, "Hm. A ronin holding a twig? Ever since the Ash Oni stole the Eternal Ember, my forge barely gets warm."],
      [G, "Still, I can carve a bokken and hone it on stone. Bring me 8 wood and 6 stone."],
      [G, "Wood comes from trees, and stone from digging into the ground. Hold your finger on a block near you to break it."],
    ], () => { S.q = 1; hud(); save(); });
  } else if (S.q === 1) {
    if (has(QUESTS[1].need)) openDialog([[G, "Good wood, solid stone. Watch closely.", "Forge the Bokken"]], () => forge(1));
    else openDialog([[G, `Not enough yet. I need 8 wood and 6 stone, and you have ${S.inv.madeira} and ${S.inv.pedra}.`]]);
  } else if (S.q === 2) {
    openDialog([
      [G, "A bokken won't cut an oni. For a real katana I need iron."],
      [G, "Go down into the caves. Bring 10 iron ore and 5 coal. Your bokken can break iron now, the twig could not."],
      [G, "Down there the slimes grow tougher and rusty. Be careful, kid."],
    ], () => { S.q = 3; hud(); save(); });
  } else if (S.q === 3) {
    if (has(QUESTS[3].need)) openDialog([[G, "Good iron, and coal that still holds its heat. This one will keep an edge.", "Forge the Katana"]], () => forge(2));
    else openDialog([[G, `I need 10 iron and 5 coal. You have ${S.inv.ferro} and ${S.inv.carvao}. Iron is the stone with rust colored spots.`]]);
  } else {
    openDialog([
      [G, "That katana makes even the wind think twice. Use the Dash Strike on the technique button."],
      [G, "Moon crystal lies in the sealed grottoes far below. When the seal breaks, I'll call you."],
    ]);
  }
}
let forging = 0, forgeKind = 0;
function forge(kind) {
  const need = QUESTS[kind === 1 ? 1 : 3].need;
  for (const [k, n] of Object.entries(need)) S.inv[k] -= n;
  forging = 1.4;
  forgeKind = kind;
  hud();
}
function finishForge() {
  S.weapon = forgeKind;
  S.q = forgeKind === 1 ? 2 : 4;
  const f = pc();
  fx(fxBurst, { x: f.x, y: f.y, palette: ["#2a1405", "#5c3008", "#9a5a0e", "#d48e18", "#f5b92c", "#ffde5e", "#fff4bc", "#ffffff"] });
  fx(fxQuest, { x: ANVIL.x, y: ANVIL.y - 46, text: forgeKind === 1 ? "BOKKEN FORGED" : "KATANA FORGED" });
  SFX.quest();
  if (forgeKind === 1) toast("New 3 hit combo: press attack three times in a row. The last one spins the bokken.");
  else toast("Katana combo: press attack three times, the third is a cinematic cut. Plus the Dash Strike on the technique button.");
  hud();
  save();
}

// ---------------------------------------------------------------- saving
const SAVE_KEY = "twig-blade-v1", OLD_SAVE_KEY = "lamina-de-graveto-v1";
function rle(a) {
  const out = [];
  for (let i = 0; i < a.length; ) {
    let j = i;
    while (j < a.length && a[j] === a[i] && j - i < 65535) j++;
    out.push(a[i], j - i);
    i = j;
  }
  return out.join(",");
}
function unrle(s, a) {
  const v = s.split(",").map(Number);
  let k = 0;
  for (let i = 0; i < v.length; i += 2) for (let n = 0; n < v[i + 1]; n++) a[k++] = v[i];
}
function snapshot() {
  return { v: 1, S: JSON.parse(JSON.stringify(S)), px: player.x, py: player.y, tiles: rle(tiles) };
}
function save() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(snapshot())); } catch {}
}
function loadSave(d) {
  if (!d || d.v !== 1) return false;
  Object.assign(S, d.S);
  S.inv = { madeira: 0, pedra: 0, terra: 0, ferro: 0, carvao: 0, lodo: 0, ...d.S.inv };
  unrle(d.tiles, tiles);
  player.x = d.px;
  player.y = d.py;
  return true;
}
function readSave() {
  try { return JSON.parse(localStorage.getItem(SAVE_KEY) || localStorage.getItem(OLD_SAVE_KEY) || "null"); } catch { return null; }
}

// ---------------------------------------------------------------- loop
let clock = 0, started = false, camX = 0, camY = 0, saveT = 0, spawnT = 0, lightT = 0, brazierFx = null, smithT = 0, climbHint = false;
// ---------------------------------------------------------------- environment: day and night, wind, rain and particle physics
const DAY_LEN = 480; // seconds for a full day
let flashTwice = false, wind = 12, rain = 0, rainTarget = 0, weatherT = 70, boltT = 20, flash2 = 0, thunderT = -1, emberT = 0, dripT = 0, frameDt = 0;
const env = { e: 1, night: 0 };
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const SKY = {
  night: { top: [0.03, 0.04, 0.11], mid: [0.07, 0.09, 0.2], low: [0.13, 0.13, 0.26], sun: [0.3, 0.36, 0.6], haze: [0.1, 0.12, 0.22] },
  dusk: { top: [0.24, 0.26, 0.52], mid: [0.74, 0.47, 0.52], low: [1.0, 0.62, 0.38], sun: [1.0, 0.74, 0.54], haze: [0.6, 0.45, 0.52] },
  day: { top: [0.3, 0.52, 0.86], mid: [0.62, 0.78, 0.95], low: [0.98, 0.88, 0.74], sun: [1.0, 0.98, 0.94], haze: [0.66, 0.76, 0.9] },
};
function skyAt(e) {
  const k = (a, b, t) => { const o = {}; for (const n in a) o[n] = mixc(a[n], b[n], Math.max(0, Math.min(1, t))); return o; };
  if (e < -0.2) return SKY.night;
  if (e < 0.05) return k(SKY.night, SKY.dusk, (e + 0.2) / 0.25);
  if (e < 0.35) return k(SKY.dusk, SKY.day, (e - 0.05) / 0.3);
  return SKY.day;
}
function updateSky() {
  const t = S.time, e = -Math.cos(t * Math.PI * 2);
  env.e = e;
  env.night = Math.max(0, Math.min(1, (0.05 - e) / 0.25));
  let c = skyAt(e);
  if (rain > 0) {
    const grey = (v, b) => mixc(v, [b, b * 1.04, b * 1.12], rain * 0.6);
    const lv = 0.25 + (1 - env.night) * 0.3;
    c = { top: grey(c.top, lv * 0.8), mid: grey(c.mid, lv), low: grey(c.low, lv * 1.1), sun: mixc(c.sun, [c.sun[0] * 0.7, c.sun[1] * 0.72, c.sun[2] * 0.8], rain), haze: grey(c.haze, lv) };
  }
  const U = skyMat.uniforms;
  U.uTop.value.set(...c.top); U.uMid.value.set(...c.mid); U.uLow.value.set(...c.low); U.uHaze.value.set(...c.haze);
  U.uSunCol.value.set(...c.sun);
  shared.uSunCol.value.set(...c.sun);
  U.uNight.value = env.night;
  U.uRain.value = rain;
  const hz = U.uHorizon.value;
  // the sun crosses the sky by day, the moon by night
  const sp = (t - 0.25) / 0.5, mp = (((t - 0.75) % 1) + 1) % 1 / 0.5;
  U.uSun.value.set(VW * (0.08 + 0.84 * sp), hz - 90 - e * 230, sp > -0.05 && sp < 1.05 ? Math.max(0, Math.min(1, (e + 0.12) * 4)) : 0);
  U.uMoon.value.set(VW * (0.08 + 0.84 * mp), hz - 90 + e * 230, mp < 1.05 ? Math.max(0, Math.min(1, (-e + 0.05) * 4)) : 0);
  U.uFlashK.value = flash2 * 0.5;
  shared.uFlash.value.setScalar(flash2 * 0.9);
}
// small bits with gravity that bounce on the ground (broken blocks, goo, drops, leaves)
const bits = [];
const solidPx = (x, y) => SOLID[at(Math.floor(x / T), Math.floor(y / T))] === 1;
function bit(x, y, vx, vy, col, o = {}) {
  if (bits.length < 320) bits.push({ x, y, vx, vy, col, t: 0, life: o.life ?? 1.8 + Math.random() * 0.8, bounce: o.bounce ?? 0.35, size: o.size ?? 1, g: o.g ?? 1, leaf: o.leaf, onHit: o.onHit, rest: false, ph: Math.random() * 6 });
}
function updateBits(dt) {
  for (let i = bits.length - 1; i >= 0; i--) {
    const b = bits[i];
    b.t += dt;
    if (b.t > b.life) { bits.splice(i, 1); continue; }
    if (b.rest) { if (solidPx(b.x, b.y + 1)) continue; b.rest = false; }
    if (b.leaf) {
      // leaf: falls slowly, sways and drifts with the wind
      b.ph += dt * 4;
      b.vx += ((wind - b.vx) * 1.5 + Math.sin(b.ph) * 40) * dt;
      b.vy = Math.min(b.vy + 120 * dt, 26 + Math.cos(b.ph) * 10);
    } else {
      b.vy = Math.min(b.vy + 760 * b.g * dt, 480);
      b.vx *= Math.pow(0.6, dt);
    }
    const nx = b.x + b.vx * dt;
    if (solidPx(nx, b.y)) b.vx *= -b.bounce; else b.x = nx;
    const ny = b.y + b.vy * dt;
    if (solidPx(b.x, ny)) {
      if (b.onHit) { b.onHit(b); bits.splice(i, 1); continue; }
      if (b.vy > 0) b.y = Math.floor(ny / T) * T - 0.01;
      b.vy *= -b.bounce;
      b.vx *= b.leaf ? 0 : 0.6;
      if (Math.abs(b.vy) < 28 || b.leaf) { b.vy = 0; if (Math.abs(b.vx) < 8) { b.rest = true; b.vx = 0; } }
    } else b.y = ny;
  }
}
// colors of each tile, sampled from its own art, for the bits
const TILE_COLS = [];
function readTileCols() {
  const d = ATL.getContext("2d").getImageData(0, 0, ATL.width, T).data;
  for (let id = 1; id < 12; id++) {
    const cols = [];
    for (let k = 0; k < 24; k++) {
      const x = id * T + ((k * 5) % T), y = (k * 7) % T, i = (y * ATL.width + x) * 4;
      if (d[i + 3] > 128) cols.push(`rgb(${d[i]},${d[i + 1]},${d[i + 2]})`);
    }
    TILE_COLS[id] = cols.length ? cols : ["#888"];
  }
}
function breakBits(tx, ty, t) {
  const cols = TILE_COLS[t] || ["#888"], leafy = t === LEAF || t === SAKURA;
  for (let i = 0; i < (leafy ? 7 : 11); i++) {
    const c = cols[(Math.random() * cols.length) | 0];
    if (leafy) bit(tx * T + Math.random() * T, ty * T + Math.random() * T, (Math.random() - 0.5) * 40, -10 - Math.random() * 30, c, { leaf: true, life: 3 + Math.random() * 2 });
    else bit(tx * T + 2 + Math.random() * 8, ty * T + 2 + Math.random() * 8, (Math.random() - 0.5) * 150 + player.dir * 25, -70 - Math.random() * 150, c, { size: Math.random() < 0.35 ? 2 : 1, bounce: MAT[t] === 1 ? 0.45 : 0.25 });
  }
}
function splash(x, y, n, col) { for (let i = 0; i < n; i++) bit(x, y - 1, (Math.random() - 0.5) * 60, -40 - Math.random() * 50, col, { life: 0.35 + Math.random() * 0.2, bounce: 0.1 }); }
// rain: drops that fall with the wind and splash on the ground
const drops2 = Array.from({ length: 170 }, () => ({ x: Math.random() * 400, y: Math.random() * 225, on: false, v: 0.8 + Math.random() * 0.4 }));
function respawnDrop(d) {
  d.x = camX - 30 + Math.random() * (VW + 60);
  d.y = camY - 8 - Math.random() * 60;
  const tx = Math.floor(d.x / T), ty = Math.floor(d.y / T);
  d.on = tx >= 0 && tx < W && ty < surf[tx] && !SOLID[at(tx, ty)];
}
function updateRain(dt) {
  const n = Math.round(drops2.length * rain);
  for (let i = 0; i < drops2.length; i++) {
    const d = drops2[i];
    if (i >= n) { d.on = false; continue; }
    if (!d.on) { if (Math.random() < 0.25) respawnDrop(d); continue; }
    d.x += wind * 2.2 * dt;
    d.y += 330 * d.v * dt;
    const tx = Math.floor(d.x / T), ty = Math.floor(d.y / T), t = at(tx, ty);
    if (SOLID[t] || ((t === LEAF || t === SAKURA) && Math.random() < 0.08)) {
      if (SOLID[t] && Math.random() < 0.45 && d.y - camY < VH + 4) splash(d.x, ty * T, 2, "#b8d0ee");
      respawnDrop(d);
    } else if (d.y > camY + VH + 20) respawnDrop(d);
  }
}
// grass that sways in the wind and parts when someone walks through
const bend = new Float32Array(W), bendV = new Float32Array(W);
function pushGrass(cx, footY, vx) {
  const tx = Math.floor(cx / T), ty = Math.floor((footY + 2) / T);
  if (tx < 0 || tx >= W || at(tx, ty) !== GRASS || Math.abs(footY - ty * T) > 4) return;
  bendV[tx] += vx * 0.12;
  if (tx > 0) bendV[tx - 1] += vx * 0.04;
  if (tx < W - 1) bendV[tx + 1] += vx * 0.04;
}
function updateGrass(dt) {
  const a = Math.max(0, Math.floor(camX / T) - 2), b = Math.min(W - 1, Math.floor((camX + VW) / T) + 2);
  for (let x = a; x <= b; x++) {
    bendV[x] += (-70 * bend[x] - 7 * bendV[x]) * dt;
    bend[x] = Math.max(-4.5, Math.min(4.5, bend[x] + bendV[x] * dt));
  }
}
function drawGrass(g, ox, oy) {
  const a = Math.max(0, Math.floor(camX / T)), b = Math.min(W - 1, Math.floor((camX + VW) / T));
  const y0 = Math.max(1, Math.floor(camY / T)), y1 = Math.min(H - 1, Math.floor((camY + VH) / T) + 1);
  for (let tx = a; tx <= b; tx++) for (let ty = y0; ty <= y1; ty++) {
    if (at(tx, ty) !== GRASS || at(tx, ty - 1) !== AIR) continue;
    const bx = tx * T - Math.round(camX) + ox, by = ty * T - Math.round(camY) + oy;
    for (let k = 0; k < 7; k++) {
      const r = Math.sin(tx * 91.3 + k * 17.1) * 43758.5453, rr = r - Math.floor(r);
      const x = bx + Math.round(k * 1.7 + rr), hgt = 2 + Math.floor(rr * rr * 5.5);
      const sway = Math.sin(clock * (1.6 + wind * 0.04) + tx * 0.6 + k) * (0.6 + wind * 0.03) + wind * 0.05 + bend[tx];
      for (let j = 1; j <= hgt; j++) {
        const off = Math.round(sway * Math.pow(j / hgt, 1.4));
        g.fillStyle = j === hgt ? (rr > 0.93 ? "#f2d6dc" : "#a0bc66") : j > hgt / 2 ? "#6a9045" : "#476a33";
        g.fillRect(x + off, by - j, 1, 1);
      }
    }
  }
}
// unlit glows: forge embers and fireflies at night
const glows = [];
const flies = Array.from({ length: 16 }, () => ({ x: Math.random() * 400, y: Math.random() * 200, ph: Math.random() * 9, vx: 0, vy: 0 }));
function updateGlows(dt) {
  emberT -= dt;
  if (emberT <= 0 && Math.abs(FORGE.x - camX - VW / 2) < VW) {
    emberT = 0.07 + Math.random() * 0.08;
    glows.push({ x: FORGE.x + (Math.random() - 0.5) * 12, y: FORGE.y - 22, vx: (Math.random() - 0.5) * 14, vy: -26 - Math.random() * 30, t: 0, life: 0.9 + Math.random() * 1.1, col: Math.random() < 0.5 ? "#ffb347" : "#ffe08a" });
  }
  for (let i = glows.length - 1; i >= 0; i--) {
    const q = glows[i];
    q.t += dt;
    q.vx += (wind * 0.8 - q.vx) * dt + (Math.random() - 0.5) * 120 * dt;
    q.vy -= 6 * dt;
    q.x += q.vx * dt;
    q.y += q.vy * dt;
    if (q.t > q.life || solidPx(q.x, q.y)) glows.splice(i, 1);
  }
  for (const fl of flies) {
    fl.ph += dt;
    fl.vx += (Math.sin(fl.ph * 0.9 + fl.x * 0.01) * 18 - fl.vx) * dt;
    fl.vy += (Math.cos(fl.ph * 1.3) * 12 - fl.vy) * dt;
    fl.x += fl.vx * dt;
    fl.y += fl.vy * dt;
    if (fl.x < camX - 20 || fl.x > camX + VW + 20 || fl.y < camY - 20 || fl.y > camY + VH + 20) { fl.x = camX + Math.random() * VW; fl.y = camY + Math.random() * VH; }
  }
}
function drawGlows(g, ox, oy) {
  for (const q of glows) {
    g.globalAlpha = Math.max(0, 1 - q.t / q.life);
    g.fillStyle = q.col;
    g.fillRect(Math.round(q.x - camX) + ox, Math.round(q.y - camY) + oy, 1, 1);
  }
  g.globalAlpha = 1;
  if (env.night > 0.3 && rain < 0.4) for (const fl of flies) {
    const tx = Math.floor(fl.x / T), ty = Math.floor(fl.y / T);
    if (tx < 0 || tx >= W || ty >= surf[tx] || at(tx, ty) !== AIR) continue;
    const on = Math.sin(fl.ph * 2.2 + fl.x) > 0.1;
    if (!on) continue;
    const x = Math.round(fl.x - camX) + ox, y = Math.round(fl.y - camY) + oy;
    g.globalAlpha = env.night * 0.35;
    g.fillStyle = "#c8ff70";
    g.fillRect(x - 1, y, 3, 1);
    g.fillRect(x, y - 1, 1, 3);
    g.globalAlpha = env.night;
    g.fillStyle = "#f0ffb0";
    g.fillRect(x, y, 1, 1);
  }
  g.globalAlpha = 1;
}
function updateWorldFx(dt) {
  S.time = (S.time + dt / DAY_LEN) % 1;
  // weather: sometimes it rains, and in the rain it sometimes thunders
  weatherT -= dt;
  if (weatherT <= 0) { rainTarget = rainTarget > 0 ? 0 : Math.random() < 0.4 ? 0.6 + Math.random() * 0.4 : 0; weatherT = 80 + Math.random() * 120; }
  rain += Math.sign(rainTarget - rain) * Math.min(Math.abs(rainTarget - rain), dt * 0.08);
  wind = 10 + Math.sin(clock * 0.07) * 8 + Math.sin(clock * 0.31) * 3 + rain * 26;
  if (rain > 0.55) { boltT -= dt; if (boltT <= 0) { boltT = 14 + Math.random() * 26; flash2 = 1; flashTwice = true; thunderT = 0.6 + Math.random() * 1.4; } }
  flash2 = Math.max(0, flash2 - dt * 3.2);
  if (flashTwice && flash2 < 0.45) { flash2 = 0.8; flashTwice = false; } // lightning flashes twice
  if (thunderT > 0 && (thunderT -= dt) <= 0 && audioReady()) SFX.thunder();
  if (audioReady()) setRain(rain);
  updateBits(dt);
  updateRain(dt);
  updateGrass(dt);
  updateGlows(dt);
  // dripping water in the caves
  dripT -= dt;
  if (dripT <= 0) {
    dripT = 0.12;
    const tx = Math.floor((camX + Math.random() * VW) / T), ty = Math.floor((camY + Math.random() * VH) / T);
    if (tx > 0 && tx < W && ty > surf[tx] + 3 && SOLID[at(tx, ty)] && at(tx, ty + 1) === AIR && Math.random() < 0.35) {
      bit(tx * T + 2 + Math.random() * 8, (ty + 1) * T + 0.5, 0, 0, "#7ab4e0", {
        life: 4, onHit: (b) => {
          splash(b.x, Math.floor(b.y / T + 1) * T, 3, "#9ccaf0");
          const dd = Math.hypot(b.x - player.x, b.y - player.y);
          if (dd < 160 && audioReady()) SFX.drip(1 - dd / 160);
        },
      });
    }
  }
  // leaves blown off the trees by the wind
  if (Math.random() < dt * (0.6 + wind * 0.05)) {
    const tx = Math.floor((camX + Math.random() * VW) / T), ty = Math.floor((camY + Math.random() * VH) / T), t = at(tx, ty);
    if ((t === LEAF || t === SAKURA) && at(tx, ty + 1) === AIR) bit(tx * T + Math.random() * T, (ty + 1) * T, 0, 0, (TILE_COLS[t] || ["#3e7a3a"])[0], { leaf: true, life: 5 });
  }
}
function drawRainAndBits(g, ox, oy) {
  const n = Math.round(drops2.length * rain), sl = Math.round(wind * 0.08);
  g.fillStyle = "#c4d8f4";
  g.globalAlpha = 0.7;
  for (let i = 0; i < n; i++) {
    const d = drops2[i];
    if (!d.on) continue;
    const x = Math.round(d.x - camX) + ox, y = Math.round(d.y - camY) + oy;
    g.fillRect(x, y, 1, 3);
    g.fillRect(x - sl, y - 3, 1, 3);
  }
  g.globalAlpha = 1;
  for (const b of bits) {
    g.globalAlpha = Math.min(1, (b.life - b.t) * 2.5);
    g.fillStyle = b.col;
    const x = Math.round(b.x - camX) + ox, y = Math.round(b.y - camY) + oy;
    if (b.leaf) { const o = Math.sin(b.ph) > 0; g.fillRect(x, y, o ? 2 : 1, 1); }
    else g.fillRect(x - (b.size >> 1), y - b.size + 1, b.size, b.size);
  }
  g.globalAlpha = 1;
}
const petals = Array.from({ length: 54 }, () => ({ x: Math.random() * 400, y: Math.random() * 225, s: Math.random(), ph: Math.random() * 6.3 }));
function update(dt) {
  clock += dt;
  if (hitStop > 0) { hitStop -= dt; dt *= 0.08; }
  else if (player.act && MOVES[player.act.name].fin && player.act.t < MOVES[player.act.name].mod.act.hits.at(-1).t) dt *= 0.55; // slow motion before the finisher
  const left = keys.has("a") || keys.has("arrowleft") || touch.left, right = keys.has("d") || keys.has("arrowright") || touch.right;
  const jumpHeld = keys.has(" ") || keys.has("w") || keys.has("arrowup") || touch.jump;
  const wpn = WEAPONS[S.weapon];

  // player
  for (const k of ["atkCd", "inv", "hurtT", "dashCd", "jumpBuf", "coyote", "skidT", "landT"]) player[k] = Math.max(0, player[k] - dt);
  if (player.dead > 0) {
    player.dead -= dt;
    if (player.dead <= 0) {
      player.x = SPAWN.x;
      player.y = SPAWN.y - player.h;
      player.vx = player.vy = 0;
      S.hp = S.maxHp;
      player.inv = 1.5;
      fx(fxPoof, { x: SPAWN.x + 5, y: SPAWN.y, palette: ["#2a1405", "#5c3008", "#9a5a0e", "#f5b92c", "#fff4bc", "#ffffff"] });
      hud();
    }
  } else {
    const busy = dialogOpen || forging > 0;
    let move = busy ? 0 : (right ? 1 : 0) - (left ? 1 : 0);
    if (player.dashT > 0) {
      player.dashT -= dt;
      player.vx = player.dir * 330;
      player.vy = Math.min(player.vy, 20);
    } else {
      const rooted = player.act && player.ground;
      const turning = move && player.vx && Math.sign(move) !== Math.sign(player.vx);
      const target = rooted ? 0 : move * 96, acc = player.ground ? (turning ? 820 : move ? 620 : 760) : 520;
      // skid when turning while running
      if (player.ground && turning && Math.abs(player.vx) > 60 && !player.act) {
        if (player.skidT <= 0) SFX.step(matUnder());
        player.skidT = 0.14;
        if (Math.random() < 0.6) { const f0 = pc(); dust(f0.x - Math.sign(move) * 4, f0.y - 1, -Math.sign(move) * (20 + Math.random() * 40), -10 - Math.random() * 25, "#c8b8a0"); }
      }
      if (player.hurtT <= 0) player.vx += Math.max(-acc * dt, Math.min(acc * dt, target - player.vx));
      if (move && !player.act) player.dir = move;
    }
    if (player.ground) { player.coyote = 0.1; player.airJumps = 1; }
    // wall: touching it and holding toward it, holding jump climbs
    const wallDir = !player.ground && move && player.dashT <= 0 && !busy && !boxFree(player.x + move, player.y + 2, player.w, player.h - 8) ? move : 0;
    player.wasClimb = player.climb;
    player.climb = false;
    player.slide = !!wallDir && !jumpHeld;
    if (wallDir) {
      player.airJumps = 1;
      if (jumpHeld) {
        player.vy = -82;
        player.climb = true;
        player.climbT = (player.climbT || 0) + dt;
        if (player.climbT > 0.2) { player.climbT = 0; SFX.climb(); }
        player.jumpBuf = 0;
      } else if (player.vy > 46) { player.vy = 46; if (Math.random() < 0.3) dust(player.x + (wallDir > 0 ? player.w : 0), player.y + player.h - 6, -wallDir * 10, -10, "#a89a88"); }
    } else if (player.wasClimb && jumpHeld && move) player.vy = Math.min(player.vy, -190); // reached the top of the wall: climb over the ledge
    if (player.jumpBuf > 0 && !busy) {
      if (player.coyote > 0) {
        player.vy = -290;
        player.jumpBuf = 0;
        player.coyote = 0;
        SFX.jump();
      } else if (player.airJumps > 0 && !wallDir) {
        player.vy = -255;
        player.jumpBuf = 0;
        player.airJumps--;
        SFX.airJump();
        const f0 = pc();
        for (let i = 0; i < 8; i++) dust(f0.x, f0.y, Math.cos(i * 0.8) * 50, 20 + Math.sin(i * 0.8) * 20, "#e8e0f0");
      }
    }
    player.vy += (player.vy < 0 && !jumpHeld ? 1900 : 950) * dt;
    player.vy = Math.min(player.vy, 520);
    const r = collideBox(player, player.vx * dt, 0);
    if (r.hitX && player.ground && player.dashT <= 0) {
      // step up one block automatically
      const ny = player.y - T;
      const nx = player.x + Math.sign(player.vx || player.dir) * 2;
      if (boxFree(nx, ny, player.w, player.h)) { player.y = ny; player.x = nx; }
      else player.vx = 0;
    } else if (r.hitX) player.vx = 0;
    const was = player.ground, fallV = player.vy;
    const r2 = collideBox(player, 0, player.vy * dt);
    player.ground = r2.ground;
    if (r2.ground) {
      if (!was && fallV > 160) {
        player.landT = Math.min(0.22, fallV / 1700);
        if (fallV > 300) shake(1 + (fallV - 300) / 120, 0.1);
        if (fallV > 420) { const f1 = pc(); for (let i = 0; i < 6; i++) bit(f1.x + (i - 2.5) * 2, f1.y - 1, (i - 2.5) * 30, -40 - Math.random() * 60, (TILE_COLS[at(Math.floor(f1.x / T), Math.floor((f1.y + 2) / T))] || ["#8a7a6a"])[i % 3] || "#8a7a6a", { life: 0.8 }); }
        SFX.land(matUnder());
        const f0 = pc();
        for (let i = 0; i < 6; i++) dust(f0.x + (i - 2.5) * 3, f0.y - 1, (i - 2.5) * 22, -15 - Math.random() * 20, "#c8b8a0");
      }
      player.vy = 0;
    }
    if (r2.ceil) player.vy = 0;
    if (Math.abs(player.vx) > 5 && player.ground) {
      player.runT += dt * Math.abs(player.vx) / 12;
      const ph = Math.floor(player.runT / 2);
      if (ph !== player.stepPh) { player.stepPh = ph; SFX.step(matUnder()); }
    }
    if (player.act) updateAct(dt, move !== 0);
  }

  // the dash strike hits anyone in its path
  if (player.dashT > 0) {
    const box = { x: player.x - 6, y: player.y, w: player.w + 12, h: player.h };
    const dmg = Math.round(wpn.dmg * 1.5 * (1 + (S.lvl - 1) * 0.15) * 10) / 10;
    for (const e of enemies.slice()) if (!player.hitList.has(e) && overlap(box, e)) { player.hitList.add(e); damageEnemy(e, dmg, player.dir, 2.8, "metal"); }
  }
  // dust
  for (const d of dusts.slice()) { d.t += dt; d.x += d.vx * dt; d.y += d.vy * dt; d.vy += 300 * dt; d.vx *= Math.pow(0.1, dt); if (d.t > d.life) dusts.splice(dusts.indexOf(d), 1); }
  // strike trail
  for (const g0 of player.ghosts.slice()) { g0.t += dt; if (g0.t > 0.14) player.ghosts.splice(player.ghosts.indexOf(g0), 1); }
  // cinematic camera on the finisher
  if (cine > 0 && (cine -= dt) <= 0) $("cine").classList.remove("on");
  flashT = Math.max(0, flashT - dt);
  cineZoom *= Math.pow(0.02, dt);
  $("flash").style.opacity = flashT > 0 ? String(Math.min(0.75, flashT * 6)) : "0";
  // climbing tip in the first deep cave
  const depthHere = player.y / T - surf[Math.max(0, Math.min(W - 1, Math.floor(player.x / T)))];
  if (!climbHint && depthHere > 10) { climbHint = true; toast("Tip: touch a wall and hold jump to climb. The menu has Back to the village."); }
  if (audioReady()) setMood(depthHere > 6 ? "cave" : "out", depthHere > 6 ? 0 : 0.05);

  // mining and building by touch
  const wx = camX + pointer.sx, wy = camY + pointer.sy, tx = Math.floor(wx / T), ty = Math.floor(wy / T);
  const f = pc(), reachOk = Math.hypot(tx * T + 6 - f.x, ty * T + 6 - (player.y + 16)) < 5.4 * T;
  if (pointer.tapped && S.mode === "colocar" && !dialogOpen && player.dead <= 0) {
    const kind = S.place, id = PLACE[kind];
    const nb = solidAt(tx + 1, ty) || solidAt(tx - 1, ty) || solidAt(tx, ty + 1) || solidAt(tx, ty - 1) || walls[ty * W + tx];
    if (!reachOk) toast("Too far. Get closer.");
    else if (S.inv[kind] <= 0) toast(`No ${ITEM_NAME[kind].toLowerCase()} in your bag`);
    else if (at(tx, ty) === AIR && nb && !overlap({ x: tx * T, y: ty * T, w: T, h: T }, player) && !enemies.some((e) => overlap({ x: tx * T, y: ty * T, w: T, h: T }, e))) {
      setTile(tx, ty, id);
      S.inv[kind]--;
      SFX.place();
      hud();
    }
  }
  pointer.tapped = false;
  if (pointer.down && S.mode === "quebrar" && !dialogOpen && player.dead <= 0) {
    const t = at(tx, ty);
    if (t !== AIR && t !== BEDROCK && reachOk) {
      if (NEED[t] > S.weapon) {
        if (!mining || mining.warned !== t) toast("This ore is too hard for a twig. Ask Gorō for a bokken.");
        mining = { tx, ty, p: 0, warned: t };
      } else {
        if (!mining || mining.tx !== tx || mining.ty !== ty) mining = { tx, ty, p: 0 };
        mining.p += (dt * wpn.mine) / HARD[t];
        player.dir = tx * T + 6 > f.x ? 1 : -1;
        player.mineT += dt;
        if (player.mineT > 0.18) { player.mineT = 0; SFX.dig(MAT[t]); }
        if (mining.p >= 1) {
          setTile(tx, ty, AIR);
          breakBits(tx, ty, t);
          if (DUST[t]) fx(fxSpark, { x: tx * T + 6 - player.dir * 6, y: ty * T + 9, flip: player.dir < 0, palette: DUST[t], height: 4, seed: (Math.random() * 99) | 0 });
          if (DROP[t]) spawnDrop(DROP[t], tx * T + 6, ty * T + 6);
          if ((t === LEAF || t === SAKURA) && Math.random() < 0.12) spawnDrop("madeira", tx * T + 6, ty * T + 6);
          SFX.brk(MAT[t]);
          // a tree with no trunk below falls whole
          if (t === LOG) fellTree(tx, ty);
          mining = null;
        }
      }
    } else mining = null;
  } else if (!pointer.down) mining = null;

  // enemies
  spawnT -= dt;
  if (spawnT <= 0) { spawnT = env.night > 0.5 ? 1.3 : 2.2; spawnEnemy(); }
  for (const e of enemies.slice()) {
    e.hurt = Math.max(0, e.hurt - dt);
    e.kb = Math.max(0, e.kb - dt);
    e.squash = Math.max(0, e.squash - dt * 4);
    const ex = e.x + e.w / 2, dxp = f.x - ex;
    if (e.ground) {
      if (e.kb <= 0) e.vx *= Math.pow(0.001, dt);
      e.hop -= dt;
      if (e.hop <= 0 && player.dead <= 0) {
        const chase = Math.abs(dxp) < 170 && Math.abs(f.y - e.y) < 90;
        e.dir = chase ? Math.sign(dxp) || 1 : Math.random() < 0.5 ? -1 : 1;
        e.vy = -150 - Math.random() * (chase ? 110 : 40);
        e.vx = e.dir * (chase ? 70 + e.tier * 12 : 35);
        e.hop = (chase ? 0.7 : 1.4) + Math.random() * 0.8;
        e.squash = 1;
        SFX.hop(1 - Math.min(1, Math.hypot(dxp, f.y - e.y) / 220));
      }
    }
    e.vy = Math.min(e.vy + 900 * dt, 480);
    const r = collideBox(e, e.vx * dt, 0);
    if (r.hitX) e.vx = -e.vx * 0.3;
    const r2 = collideBox(e, 0, e.vy * dt);
    if (r2.ground && !e.ground) e.squash = 0.6;
    e.ground = r2.ground;
    if (r2.ground || r2.ceil) e.vy = 0;
    if (player.dead <= 0 && player.dashT <= 0 && overlap(e, player)) hurtPlayer(e.tier, ex);
    if (Math.abs(dxp) > 900 || e.y > H * T) enemies.splice(enemies.indexOf(e), 1);
  }

  // items on the ground
  for (const d of drops.slice()) {
    d.t += dt;
    const dx = f.x - (d.x + 4), dy = player.y + 13 - (d.y + 4), dist = Math.hypot(dx, dy);
    if (d.t > 0.35 && dist < 52 && player.dead <= 0) {
      d.vx += (dx / dist) * 900 * dt;
      d.vy += (dy / dist) * 900 * dt;
      d.vx *= 0.92;
      d.vy *= 0.92;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (dist < 10) {
        S.inv[d.kind]++;
        drops.splice(drops.indexOf(d), 1);
        SFX.pick();
        floatText(f.x, player.y - 6, "+1 " + ITEM_NAME[d.kind], "#ffffff");
        hud();
        const q = QUESTS[S.q];
        if (q?.need && has(q.need) && !q.told) { q.told = true; toast("You have the materials. Head back to Gorō at the forge."); }
        continue;
      }
    } else {
      d.vy = Math.min(d.vy + 700 * dt, 400);
      d.vx *= Math.pow(0.05, dt);
      const r = collideBox(d, d.vx * dt, 0);
      if (r.hitX) d.vx = 0;
      const r2 = collideBox(d, 0, d.vy * dt);
      if (r2.ground) { d.vy = 0; d.vx *= 0.8; }
    }
    if (d.t > 120) drops.splice(drops.indexOf(d), 1);
  }

  // forge and smith
  smithT += dt;
  if (forging > 0) {
    const before = forging;
    forging -= dt;
    for (const m of [1.2, 0.85, 0.5]) if (before > m && forging <= m) { fx(fxSpark, { x: ANVIL.x - 4, y: ANVIL.y - 9, height: 10, seed: (Math.random() * 99) | 0 }); shake(2, 0.12); SFX.forge(); }
    if (forging <= 0) finishForge();
  } else if (smithT > 1.3) {
    smithT = 0;
    const far = Math.abs(ANVIL.x - (player.x + player.w / 2)) + Math.abs(ANVIL.y - player.y) * 2;
    if (audioReady()) SFX.forgeFar(1 - far / 360);
    if (Math.abs(ANVIL.x - camX - VW / 2) < VW) { fx(fxSpark, { x: ANVIL.x - 4, y: ANVIL.y - 9, height: 4, palette: ["#4a1712", "#c9281f", "#f2561d", "#ff8a2a", "#ffe26b", "#fff3a6", "#ffffff"], seed: (Math.random() * 99) | 0 }); }
  }

  // effects
  updateWorldFx(dt);
  pushGrass(f.x, player.y + player.h, player.vx);
  for (const e of enemies) pushGrass(e.x + e.w / 2, e.y + e.h, e.vx);
  for (const e of effects.slice()) { e.update(dt); if (e.done()) effects.splice(effects.indexOf(e), 1); }
  brazierFx.update(dt);
  // cherry petals across the whole sky, wrapping around the screen
  for (const p of petals) {
    p.x += (wind * 1.3 + Math.sin(clock * 0.6 + p.s * 4) * 8 + p.s * 8) * dt;
    p.y += (9 + p.s * 9 + Math.sin(p.ph) * 4) * dt;
    p.ph += dt * (2.5 + p.s * 3);
    p.x = camX - 10 + ((((p.x - camX + 10) % (VW + 20)) + VW + 20) % (VW + 20));
    p.y = camY - 10 + ((((p.y - camY + 10) % (VH + 20)) + VH + 20) % (VH + 20));
  }
  for (const fl of floaters.slice()) { fl.t += dt; fl.y -= dt * 18; if (fl.t > 0.9) floaters.splice(floaters.indexOf(fl), 1); }

  // camera
  const tcx = f.x - VW / 2 + player.dir * 16 + player.vx * 0.16, tcy = player.y + 17 - VH * 0.52 + Math.max(-12, Math.min(46, player.vy * 0.12));
  camX += (tcx - camX) * Math.min(1, dt * 5);
  camY += (tcy - camY) * Math.min(1, dt * (player.vy > 200 ? 7 : 4.5));
  camX = Math.max(0, Math.min(W * T - VW, camX));
  camY = Math.max(-60, Math.min(H * T - VH, camY));
  shakeT = Math.max(0, shakeT - dt);
  if (shakeT <= 0) shakeA = 0;

  // light, map and saving
  lightT -= dt;
  if (lightDirty && lightT <= 0) { computeLight(); lightDirty = false; lightT = 0.12; }
  saveT += dt;
  if (saveT > 6) { saveT = 0; save(); }
  if (toastT > 0 && (toastT -= dt) <= 0) $("toast").classList.remove("show");
  $("talk").hidden = !(nearSmith() && !dialogOpen && player.dead <= 0 && forging <= 0);
}

function fellTree(tx, ty) {
  let y = ty - 1, n = 0;
  while (at(tx, y) === LOG && n < 12) { breakBits(tx, y, LOG); setTile(tx, y, AIR); spawnDrop("madeira", tx * T + 6, y * T + 6); y--; n++; }
  if (n) {
    for (let dy = -4; dy <= 2; dy++) for (let dx = -3; dx <= 3; dx++) {
      const t = at(tx + dx, y + dy);
      if (t === LEAF || t === SAKURA) { if (Math.random() < 0.5) breakBits(tx + dx, y + dy, t); setTile(tx + dx, y + dy, AIR); if (Math.random() < 0.15) spawnDrop("madeira", (tx + dx) * T + 6, (y + dy) * T + 6); }
    }
    fx(fxPoof, { x: tx * T + 6, y: (y + 2) * T, palette: ["#1c3a1c", "#2c5a2e", "#3e7a3a", "#57a04a", "#c8f0a0", "#ffffff"] });
  }
}

// ---------------------------------------------------------------- drawing
function heroPose() {
  const wk = WEAPONS[S.weapon].kind;
  if (player.act) {
    const A = player.act, tr = MOVES[A.name].mod.act.poses;
    return { ...poseAt(tr, Math.max(A.t, tr[0][0])), weapon: wk };
  }
  if (player.hurtT > 0) return hurtPose(wk);
  if (player.dashT > 0) return dashPose(wk);
  if (player.climb || player.slide) return climbPose(player.climb ? clock : 0, wk);
  if (mining) return minePose(clock, wk);
  if (!player.ground) return airPose(player.vy, wk);
  if (player.skidT > 0) return skidPose(wk);
  if (player.landT > 0 && Math.abs(player.vx) < 50) return landPose(Math.round((player.landT / 0.22) * 4), wk);
  if (Math.abs(player.vx) > 8) return runPose(player.runT / 4, wk);
  return idlePose(clock, wk);
}
function bakedCanvas(b) {
  if (!b.canvas) {
    b.canvas = document.createElement("canvas");
    b.canvas.width = b.w;
    b.canvas.height = b.h;
    b.canvas.getContext("2d").putImageData(new ImageData(b.data, b.w, b.h), 0, 0);
  }
  return b.canvas;
}
function drawBaked(g, b, sx, sy, d) {
  const c = bakedCanvas(b);
  if (d > 0) g.drawImage(c, sx - b.ox, sy - b.oy);
  else {
    g.save();
    g.translate(sx, 0);
    g.scale(-1, 1);
    g.drawImage(c, -b.ox - 1, sy - b.oy);
    g.restore();
  }
}
function drawHero(g, ox, oy) {
  if (player.dead > 0) return;
  if (player.inv > 0 && player.hurtT <= 0 && Math.floor(clock * 20) % 2 === 0 && player.dashT <= 0) return;
  const f = pc(), d = player.dir, pose = heroPose();
  const sx = Math.round(f.x - camX + d * (pose.x ?? 0)) + ox, sy = Math.round(f.y - camY + (pose.y ?? 0) + (pose.y < -0.5 ? 1 : 0)) + oy;
  const b = bake(pose, HERO_LOOK, player.hurtT > 0.1);
  // trail of the strike and the dash
  if (pose.ghost || player.dashT > 0) player.ghosts.push({ b: bake(pose, HERO_LOOK, true), x: f.x + d * (pose.x ?? 0), y: f.y + (pose.y ?? 0), d, t: 0 });
  for (const g0 of player.ghosts) {
    g.globalAlpha = 0.45 * (1 - g0.t / 0.14);
    drawBaked(g, g0.b, Math.round(g0.x - camX) + ox, Math.round(g0.y - camY) + oy, g0.d);
  }
  g.globalAlpha = 1;
  // red scarf: a rope with gravity and wind tied at the neck
  if (b.neck) {
    const ax = f.x + d * (pose.x ?? 0) + d * b.neck[0], ay = f.y + (pose.y ?? 0) + (pose.y < -0.5 ? 1 : 0) + b.neck[1] + 1;
    let R = player.scarf;
    if (!R || Math.hypot(R[0].x - ax, R[0].y - ay) > 40) R = player.scarf = Array.from({ length: 10 }, (_, i) => ({ x: ax - d * i * 1.3, y: ay + i * 0.4, px: ax - d * i * 1.3, py: ay + i * 0.4 }));
    const dt = frameDt;
    R[0].x = R[0].px = ax;
    R[0].y = R[0].py = ay;
    if (dt > 0) {
      for (let i = 1; i < R.length; i++) {
        const q = R[i], vx = (q.x - q.px) * 0.94, vy = (q.y - q.py) * 0.94;
        q.px = q.x;
        q.py = q.y;
        q.x += vx + (wind * 2.4 + Math.sin(clock * 13 + i * 0.9) * 30) * dt * dt;
        q.y += vy + 260 * dt * dt;
      }
      for (let it = 0; it < 4; it++) for (let i = 1; i < R.length; i++) {
        const a = R[i - 1], q = R[i], dx = q.x - a.x, dy = q.y - a.y, l = Math.hypot(dx, dy) || 1, k = (l - 1.35) / l;
        if (i === 1) { q.x -= dx * k; q.y -= dy * k; } else { a.x += dx * k * 0.5; a.y += dy * k * 0.5; q.x -= dx * k * 0.5; q.y -= dy * k * 0.5; }
      }
    }
    for (let pass = 0; pass < 2; pass++) for (let i = 1; i < R.length; i++) {
      const x = Math.round(R[i].x - camX) + ox, y = Math.round(R[i].y - camY) + oy, th = i < 6 ? 2 : 1;
      if (pass === 0) { g.fillStyle = "#141018"; g.fillRect(x - 1, y - 1, 3, th + 2); }
      else { g.fillStyle = i < 3 ? "#d63a3a" : "#ff6a5a"; g.fillRect(x, y, 1, th); }
    }
  }
  drawBaked(g, b, sx, sy, d);
}
function line(g, x0, y0, x1, y1, col, wdt) {
  g.fillStyle = col;
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= n; i++) {
    const x = Math.round(x0 + ((x1 - x0) * i) / n), y = Math.round(y0 + ((y1 - y0) * i) / n);
    g.fillRect(x - (wdt >> 1), y - (wdt >> 1), wdt, wdt);
  }
}
function drawSprite(g, c, sx, sy, d) {
  if (d > 0) g.drawImage(c, sx - 12, sy - 37);
  else {
    g.save();
    g.translate(sx, 0);
    g.scale(-1, 1);
    g.drawImage(c, -12 - 1, sy - 37);
    g.restore();
  }
}
const blobCache = new Map();
function drawEnemy(g, e, ox, oy) {
  const sq = e.squash, w = Math.round(e.w + sq * 4), h = Math.round(e.h - sq * 3 + (!e.ground && e.vy < 0 ? 2 : 0));
  const key = w + "x" + h + e.tier + (e.hurt > 0.12 ? "h" : "");
  let c = blobCache.get(key);
  if (!c) {
    c = document.createElement("canvas");
    c.width = w + 2;
    c.height = h + 2;
    const cg = c.getContext("2d"), m = blobMask(w, h);
    const pal = e.hurt > 0.12 ? ["#ffffff", "#ffffff", "#ffffff"] : e.tier === 2 ? ["#9a5a40", "#c88a62", "#f0c8a8"] : ["#4e7a5a", "#7aa686", "#c4e8cc"];
    for (let i = 0; i < m.length; i += 2) {
      const x = m[i], y = m[i + 1];
      cg.fillStyle = y > h * 0.7 ? pal[0] : x < w * 0.35 && y < h * 0.45 ? pal[2] : pal[1];
      cg.fillRect(x + 1, y + 1, 1, 1);
    }
    outlineCanvas(c, "#141018");
    blobCache.set(key, c);
  }
  const sx = Math.round(e.x + e.w / 2 - camX) + ox, sy = Math.round(e.y + e.h - camY) + oy;
  g.drawImage(c, sx - Math.round(w / 2) - 1, sy - h - 1);
  // eyes
  const look = Math.sign(player.x - e.x) || 1;
  g.fillStyle = "#ffffff";
  g.fillRect(sx - 3 + look, sy - h + 3, 2, 2);
  g.fillRect(sx + 1 + look, sy - h + 3, 2, 2);
  g.fillStyle = "#141018";
  g.fillRect(sx - 2 + look + (look > 0 ? 1 : 0) - 1, sy - h + 4, 1, 1);
  g.fillRect(sx + 2 + look + (look > 0 ? 1 : 0) - 1, sy - h + 4, 1, 1);
}
const smithSprite = (() => {
  const rows = [
    "....hhhh....",
    "...hssssh...",
    "...ssssse...",
    "...sssss....",
    "..wwwwwww...",
    "..wwwwww....",
    "...www......",
    "..gggaaagg..",
    ".ggaaaaaagg.",
    ".gsaaaaaasg.",
    ".g.aaaaaa.g.",
    "...aaaaaa...",
    "...aaaaaa...",
    "...dd..dd...",
    "...dd..dd...",
    "...ff..ff...",
  ];
  return spriteFrom(rows, { h: "#9a948c", s: "#d8a07a", e: "#1a1420", w: "#ece6d6", g: "#5a5868", a: "#7a4a2a", d: "#3a3450", f: "#4e3420" }, "#1a1420");
})();
const anvilSprite = spriteFrom([
  "aaaaaaaaaaaaaa",
  ".bbbbbbbbbbbb.",
  "...bbbbbbbb...",
  "....bbbbbb....",
  "....bbbbbb....",
  "...cccccccc...",
  "..cccccccccc..",
], { a: "#8a8696", b: "#4a4652", c: "#2e2a36" }, "#141018");

function drawWorldSprites(ox, oy) {
  const g = sg;
  g.clearRect(0, 0, VW, VH);
  // the forge brazier sits behind the characters
  if (Math.abs(FORGE.x - camX - VW / 2) < VW) {
    backFrame.ox = Math.round(camX) - ox;
    backFrame.oy = Math.round(camY) - oy;
    clearFrame(backFrame);
    brazierFx.draw(backFrame);
    composite(backFrame, backImg.data, null);
    bg2.putImageData(backImg, 0, 0);
    g.drawImage(backCanvas, 0, 0);
  }
  // anvil and smith
  g.drawImage(anvilSprite, Math.round(ANVIL.x - camX) - 8 + ox, Math.round(ANVIL.y - camY) - 8 + oy);
  const sx = Math.round(SMITH.x - camX) + ox, sy = Math.round(SMITH.y - camY) + oy;
  const swing = forging > 0 ? Math.floor(forging * 6) % 2 : smithT > 1.15 ? 1 : 0;
  drawBaked(g, bake(smithPose(swing), SMITH_LOOK), sx - 2, sy, 1);
  if (nearSmith() && !dialogOpen && S.q !== 4 && forging <= 0) {
    // "!" speech bubble
    const bob = Math.floor(clock * 3) % 2;
    g.fillStyle = "#fff4bc";
    g.fillRect(sx - 3, sy - 50 - bob, 7, 9);
    g.fillStyle = "#1a1420";
    g.fillRect(sx, sy - 48 - bob, 1, 4);
    g.fillRect(sx, sy - 43 - bob, 1, 1);
  }
  drawGrass(g, ox, oy);
  // items
  for (const d of drops) {
    const bob = d.vy === 0 ? Math.round(Math.sin(clock * 4 + d.x) * 1) : 0;
    g.drawImage(ICONS[d.kind], Math.round(d.x - camX) - 1 + ox, Math.round(d.y - camY) - 1 + bob + oy);
  }
  for (const e of enemies) drawEnemy(g, e, ox, oy);
  drawHero(g, ox, oy);
  // cracks on the block being broken
  if (mining && mining.p > 0) {
    const x = mining.tx * T - Math.round(camX) + ox, y = mining.ty * T - Math.round(camY) + oy, n = Math.floor(mining.p * 5);
    g.fillStyle = "rgba(20,16,24,0.85)";
    const cracks = [[5, 5], [6, 6], [4, 6], [7, 4], [3, 3], [8, 8], [2, 8], [9, 3], [6, 9], [4, 2], [10, 6], [1, 5]];
    for (let i = 0; i < Math.min(cracks.length, 2 + n * 2); i++) g.fillRect(x + cracks[i][0], y + cracks[i][1], 1, 1);
  }
  // touch cursor
  if (pointer.down || S.mode === "colocar") {
    const tx = Math.floor((camX + pointer.sx) / T), ty = Math.floor((camY + pointer.sy) / T);
    if (pointer.down) {
      const x = tx * T - Math.round(camX) + ox, y = ty * T - Math.round(camY) + oy;
      g.strokeStyle = "rgba(255,244,188,0.8)";
      g.lineWidth = 1;
      g.strokeRect(x + 0.5, y + 0.5, T - 1, T - 1);
    }
  }
  // dust and sparks
  for (const d of dusts) {
    g.globalAlpha = Math.max(0, 1 - d.t / d.life);
    g.fillStyle = d.col;
    g.fillRect(Math.round(d.x - camX) + ox, Math.round(d.y - camY) + oy, 1, 1);
  }
  g.globalAlpha = 1;
  drawRainAndBits(g, ox, oy);
  // petals: only outdoors, above ground
  for (const p of petals) {
    const tx = Math.floor(p.x / T), ty = Math.floor(p.y / T);
    if (tx < 0 || tx >= W || ty >= surf[tx] || at(tx, ty) !== AIR && at(tx, ty) !== LEAF && at(tx, ty) !== SAKURA) continue;
    const x = Math.round(p.x - camX) + ox, y = Math.round(p.y - camY) + oy, open = Math.sin(p.ph) > 0;
    g.fillStyle = p.s < 0.4 ? "#ffd2dd" : p.s < 0.75 ? "#ff9ab8" : "#f8b8cc";
    g.fillRect(x, y, open ? 2 : 1, 1);
    if (!open && p.s > 0.5) { g.fillStyle = "#e07898"; g.fillRect(x, y + 1, 1, 1); }
  }
  // floating numbers
  for (const fl of floaters) {
    const w = textWidth(fl.str, "mini"), x0 = Math.round(fl.x - camX - w / 2) + ox, y0 = Math.round(fl.y - camY) + oy;
    g.globalAlpha = Math.min(1, (0.9 - fl.t) * 4);
    g.fillStyle = "#141018";
    rasterText(fl.str, "mini", (x, y) => { g.fillRect(x0 + x + 1, y0 + y + 1, 1, 1); });
    g.fillStyle = fl.col;
    rasterText(fl.str, "mini", (x, y) => { g.fillRect(x0 + x, y0 + y, 1, 1); });
    g.globalAlpha = 1;
  }
  sprTex.needsUpdate = true;
}
function drawFx(ox, oy) {
  fxFrame.ox = Math.round(camX) - ox;
  fxFrame.oy = Math.round(camY) - oy;
  clearFrame(fxFrame);
  for (const e of effects) e.draw(fxFrame);
  composite(fxFrame, fxImg.data, null);
  fxg.putImageData(fxImg, 0, 0);
  drawGlows(fxg, ox, oy);
  fxTex.needsUpdate = true;
}

let last = performance.now(), skyG = null;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(1 / 30, (now - last) / 1000);
  last = now;
  frameDt = started && !paused ? dt : 0;
  if (started && !paused) update(dt);
  updateSky();
  const ox = shakeA ? Math.round((Math.random() - 0.5) * 2 * shakeA) : 0, oy = shakeA ? Math.round((Math.random() - 0.5) * 2 * shakeA) : 0;
  const cx = Math.round(camX), cy = Math.round(camY);
  camera.position.set(cx - ox, -(cy - oy), 10);
  const z = 1 + cineZoom;
  if (Math.abs(camera.zoom - z) > 0.001) { camera.zoom = z; camera.updateProjectionMatrix(); }
  skyMat.uniforms.uCam.value.set(cx, cy);
  skyMat.uniforms.uTime.value = clock;
  shared.uTime.value = clock;
  // the far scenery rests on the ground near the camera, so hills and valleys both keep it in view
  {
    const a = Math.max(0, Math.floor(cx / T)), b = Math.min(W - 1, Math.floor((cx + VW) / T));
    let sum = 0;
    for (let x = a; x <= b; x++) sum += surf[x];
    const target = (sum / (b - a + 1)) * T + 40;
    skyG = skyG === null || Math.abs(skyG - target) > 400 ? target : skyG + (target - skyG) * Math.min(1, dt * 1.5);
  }
  skyMat.uniforms.uHorizon.value = skyG;
  sprMat.uniforms.uCam.value.set(cx - ox, cy - oy);
  const f = pc();
  shared.uPlayer.value.set(f.x, player.y + 16, 0.62 + env.night * 0.3);
  // the forge fire flickers
  shared.uForge.value.set(FORGE.x, FORGE.y - 14, 0.86 + Math.sin(clock * 17) * 0.04 + Math.sin(clock * 7.3) * 0.05 + (Math.random() - 0.5) * 0.03);
  // (sprites and effects already carry the shake; the camera shakes too, so drawing compensates)
  drawWorldSprites(0, 0);
  drawFx(0, 0);
  renderer.render(scene, camera);
}

// ---------------------------------------------------------------- start
let paused = false;
function boot(data) {
  paintAtlas();
  readTileCols();
  atlasTex.needsUpdate = true;
  generate();
  player.x = SPAWN.x;
  player.y = SPAWN.y - player.h;
  const saved = data && data.v === 1 ? data : readSave();
  $("continue").hidden = !saved;
  if (saved) $("start").textContent = "New game";
  $("start").addEventListener("click", () => begin(false));
  $("continue").addEventListener("click", () => begin(saved));
  brazierFx = createFx(fxBrazier, { x: FORGE.x, y: FORGE.y });
  uploadMap();
  computeLight();
  resize();
  camX = player.x - VW / 2;
  camY = player.y - VH / 2;
  hud();
  requestAnimationFrame(frame);
}
function begin(saved) {
  initAudio();
  for (const p of petals) { p.x = player.x - VW / 2 + Math.random() * VW; p.y = player.y - VH / 2 + Math.random() * VH; }
  if (saved) {
    generate();
    loadSave(saved);
  } else {
    generate();
    Object.assign(S, { inv: { madeira: 0, pedra: 0, terra: 0, ferro: 0, carvao: 0, lodo: 0 }, weapon: 0, q: 0, time: 0.3, lvl: 1, xp: 0, hp: 5, maxHp: 5, mode: "quebrar", place: "terra" });
    player.x = SPAWN.x;
    player.y = SPAWN.y - player.h;
  }
  uploadMap();
  computeLight();
  enemies.length = drops.length = 0;
  $("title").hidden = true;
  $("hudwrap").hidden = false;
  $("pad").hidden = false;
  started = true;
  hud();
  if (S.q === 0) toast("Go see Gorō the smith at the village forge and talk to him.");
  save();
}
$("menu").addEventListener("click", () => { paused = true; $("pause").hidden = false; save(); });
$("resume").addEventListener("click", () => { paused = false; $("pause").hidden = true; });
$("home").addEventListener("click", () => {
  paused = false;
  $("pause").hidden = true;
  player.act = null;
  player.x = SPAWN.x;
  player.y = SPAWN.y - player.h;
  player.vx = player.vy = 0;
  fx(fxPoof, { x: SPAWN.x + 5, y: SPAWN.y, palette: ["#2a1405", "#5c3008", "#9a5a0e", "#f5b92c", "#fff4bc", "#ffffff"] });
  SFX.airJump();
  toast("Back in the village.");
});
const musicLabel = () => { $("music").textContent = musicIsOn() ? "Music on" : "Music off"; };
musicLabel();
$("music").addEventListener("click", () => { setMusic(!musicIsOn()); musicLabel(); });
$("full").addEventListener("click", async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
    await screen.orientation?.lock?.("landscape").catch(() => {});
  } catch {}
});
$("restart").addEventListener("click", () => {
  if (!$("restart").dataset.sure) { $("restart").dataset.sure = 1; $("restart").textContent = "Tap again to erase your progress"; return; }
  try { localStorage.removeItem(SAVE_KEY); localStorage.removeItem(OLD_SAVE_KEY); } catch {}
  delete $("restart").dataset.sure;
  $("restart").textContent = "Start over";
  paused = false;
  $("pause").hidden = true;
  begin(false);
});
$("mode").addEventListener("click", toggleMode);
holdBtn("bl", "left");
holdBtn("br", "right");
holdBtn("bj", "jump");
tapBtn("ba", attack);
tapBtn("skill", technique);
tapBtn("talk", talk);
addEventListener("resize", resize);
document.addEventListener("visibilitychange", () => { if (document.hidden) save(); });
window.claude?.hot?.snapshot?.(() => (started ? snapshot() : null));
if (window.claude?.hot?.ready) window.claude.hot.ready((d) => boot(d));
else boot(window.claude?.hot?.data ?? null);
// hook for automated tests only (enabled with ?debug in the URL)
if (location.search.includes("debug")) window.__lg = { get cam() { return [camX, camY, VW, VH]; }, S, player, env, bits, breakBits, setWeather: (r, f) => { rain = rainTarget = r; weatherT = 999; if (f) flash2 = f; }, enemies, drops, hud, get SMITH() { return SMITH; }, get started() { return started; }, tiles, W, T, spawnEnemy, save, setTile, surf, attack, get act() { return player.act; } };
