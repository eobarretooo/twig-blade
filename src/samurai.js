// The samurai and the smith: the body comes from PixelFX's 3D skeleton (rig.js), and here it gets clothes, skin, hair,
// a straw hat and a headband. Each pose becomes a small cached bitmap.

import { posed } from "../vendor/pixelfx/core/rig.js";
import { hex } from "../vendor/pixelfx/core/color.js";

const C = (a) => a.map((h) => hex(h) >>> 0);
const INK = hex("#141018") >>> 0;

// rig.js parts: 1 pelvis, 2 waist, 3 chest, 4 neck, 5 head, 6 face, 7..10 near arm, 11..14 far arm,
// 15..18 near leg, 19..22 far leg, 23 and 24 weapons
const groups = (look) => {
  const g = new Array(25).fill(look.gi);
  g[1] = look.wrap ? look.gi : look.hakama; g[2] = look.obi; g[3] = look.gi; g[4] = look.skin; g[5] = look.hair; g[6] = look.skin;
  for (const p of [7, 8, 11, 12]) g[p] = look.sleeve ?? look.gi;
  g[9] = g[13] = look.wrap ?? look.sleeve ?? look.gi;
  g[10] = g[14] = look.skin;
  for (const p of [15, 16, 17, 19, 20, 21]) g[p] = look.hakama;
  g[18] = g[22] = look.feet;
  return g;
};

export const HERO = {
  id: "hero",
  gi: C(["#5a80c0", "#3e5f9c", "#2b4475", "#1b2b4c"]),
  sleeve: C(["#5a80c0", "#3e5f9c", "#2b4475", "#1b2b4c"]),
  hakama: C(["#62646e", "#474952", "#32343c", "#202127"]),
  wrap: C(["#5e5e66", "#46464e", "#33333a", "#222228"]),
  obi: C(["#dc4a40", "#b03030", "#7e2024", "#4e1418"]),
  skin: C(["#f2cfa6", "#dcae84", "#b88560", "#875a40"]),
  hair: C(["#3c3c46", "#26262e", "#17171c", "#0c0c10"]),
  feet: C(["#eeede6", "#d2cfc2", "#a19d8e", "#66625a"]),
  sandal: C(["#a8834e", "#7c5a32", "#523a20"]),
  collar: hex("#ece6d4") >>> 0,
  hat: C(["#ecd08e", "#cda862", "#9a763c", "#654a20"]),
  longHair: true,
  sashTail: true,
  scarf: C(["#ff6a5a", "#d63a3a", "#8a1e26"]),
};
export const SMITH = {
  id: "smith",
  gi: C(["#a8744a", "#86542e", "#603a1e", "#3e2412"]),
  sleeve: C(["#e8e0cc", "#c8bca4", "#968a72", "#5e5444"]),
  hakama: C(["#5a5868", "#44424f", "#302e3a", "#201e28"]),
  obi: C(["#86542e", "#603a1e", "#3e2412", "#2a180c"]),
  skin: C(["#f0c098", "#d89c72", "#b0704c", "#7a4a34"]),
  hair: C(["#c8c2b8", "#9a948c", "#6e6862", "#46423e"]),
  feet: C(["#5a3c22", "#46301c", "#302012", "#20140a"]),
  collar: hex("#e8e0cc") >>> 0,
  band: hex("#f4ecdc") >>> 0,
};

const caches = new Map();
/**
 * A bitmap of the pose, with the character's outfit. Returns { w, h, ox, oy, data, neck: [x, y] | null, head: [x, y] }:
 * data in RGBA, feet at (ox, oy), facing right.
 */
export function bake(pose, look, white = false) {
  const r = posed(pose);
  const key = look.id + (white ? "w" : "");
  let cache = caches.get(key);
  if (!cache) caches.set(key, (cache = new WeakMap()));
  let b = cache.get(r);
  if (b) return b;
  const G = groups(look);
  const ML = 9, MT = 10;
  const w = r.x1 - r.x0 + 1 + ML * 2, h = r.y1 - r.y0 + 1 + MT + 2, ox = -r.x0 + ML, oy = -r.y0 + MT;
  const px = new Uint32Array(w * h), partAt = new Uint8Array(w * h);
  let hx0 = 1e9, hx1 = -1e9, hy0 = 1e9, nx = 0, ny = 0, nn = 0, hsx = 0, hn = 0;
  for (let k = 0; k < r.n; k++) {
    const x = r.xs[k] + ox, y = r.ys[k] + oy, i = y * w + x, p = r.part[k], t = r.tone[k];
    let c;
    if (t === 5) c = INK;
    else if (t === 6) c = r.color[k];
    else c = (G[p] || look.gi)[t === 4 ? 3 : t];
    px[i] = c;
    if (t !== 5) partAt[i] = p;
    if ((p === 5 || p === 6) && t !== 5) { hx0 = Math.min(hx0, r.xs[k]); hx1 = Math.max(hx1, r.xs[k]); hy0 = Math.min(hy0, r.ys[k]); hsx += r.xs[k]; hn++; }
    if (p === 4 && t !== 5) { nx += r.xs[k]; ny += r.ys[k]; nn++; }
  }
  // the face: the front half of the head is skin, hair stays behind
  if (hn) {
    const cx = Math.round(hsx / hn) + ox;
    for (let i = 0; i < w * h; i++) if (partAt[i] === 5 && i % w >= cx && ((i / w) | 0) >= hy0 + oy + 2) { partAt[i] = 6; px[i] = px[i] === G[5][0] ? G[6][0] : px[i] === G[5][1] ? G[6][1] : px[i] === G[5][2] ? G[6][2] : G[6][3]; }
  }
  // white kimono collar: the chest just below the neck
  for (let i = w; i < w * h; i++) if (partAt[i] === 3 && (partAt[i - w] === 4 || partAt[i - w * 2] === 4)) px[i] = look.collar;
  // eye: a dark dot on the front side of the face
  if (hn) {
    let ex = -1e9, ey = 0;
    for (let i = 0; i < w * h; i++) if (partAt[i] === 6) { const x = i % w, y = (i / w) | 0; if (x > ex || (x === ex && y < ey)) { ex = x; ey = y; } }
    if (ex > -1e9) {
      const eyeY = hy0 + oy + 3, eyeX = ex - 1;
      const i = eyeY * w + eyeX;
      if (partAt[i] === 6) px[i] = INK;
    }
  }
  const at = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? y * w + x : -1);
  const ring = (i0, list) => {
    for (const i of list) for (const d of [-1, 1, -w, w]) { const j = i + d; if (j >= 0 && j < w * h && !px[j]) px[j] = INK; }
    void i0;
  };
  // shin wraps: the lower part of each shin is bound in dark cloth, in bands
  if (look.wrap) for (const [sp, fp] of [[17, 18], [21, 22]]) {
    let fy = -1;
    for (let i = 0; i < w * h; i++) if (partAt[i] === fp) fy = Math.max(fy, (i / w) | 0);
    if (fy < 0) continue;
    for (let i = 0; i < w * h; i++) if (partAt[i] === sp) {
      const y = (i / w) | 0;
      if (y >= fy - 6) { const k = G[sp].indexOf(px[i]); px[i] = look.wrap[Math.min(3, Math.max(0, k) + ((y & 1) ? 1 : 0))]; }
    }
  }
  // straw sandals under the white tabi
  if (look.sandal) for (const fp of [18, 22]) for (let i = 0; i < w * h; i++) if (partAt[i] === fp && partAt[i + w] !== fp) px[i] = look.sandal[px[i] === G[fp][0] ? 0 : 1];
  // long black hair falling down the back from under the hat
  if (look.longHair && hn) {
    const bx = hx0 + ox, top = hy0 + oy + 2, len = 11;
    const front = new Set([7, 8, 9, 10, 23, 24]), list = [];
    for (let dy = 0; dy <= len; dy++) {
      const sway = Math.floor(dy / 5), wdt = dy < 3 ? 3 : dy > len - 3 ? 1 + ((dy + bx) & 1) : 2;
      for (let k = 0; k < wdt; k++) {
        const i = at(bx - 1 - sway + k, top + dy);
        if (i < 0 || front.has(partAt[i])) continue;
        if (partAt[i] === 6 || (partAt[i] === 5 && dy < 3)) continue;
        px[i] = look.hair[k === 0 ? 2 : dy % 4 === 1 && k === 1 ? 0 : 1];
        partAt[i] = 5;
        list.push(i);
      }
    }
    ring(0, list);
  }
  // the knot of the sash, with its tail hanging in front
  if (look.sashTail) {
    let fx = -1, fy = -1;
    for (let i = 0; i < w * h; i++) if (partAt[i] === 2) { const x = i % w; if (x > fx || (x === fx && ((i / w) | 0) > fy)) { fx = x; fy = (i / w) | 0; } }
    if (fx >= 0) {
      const list = [], front = new Set([7, 8, 9, 10, 23, 24]);
      for (let dy = 0; dy < 7; dy++) for (let k = 0; k < 2; k++) {
        const i = at(fx - 2 + k - (dy > 4 ? 1 : 0), fy + dy);
        if (i < 0 || front.has(partAt[i])) continue;
        px[i] = look.obi[k === 0 ? 1 : 2];
        partAt[i] = 2;
        list.push(i);
      }
      ring(0, list);
    }
  }
  // the smith's headband
  if (look.band && hn) for (let x = hx0 + ox; x <= hx1 + ox; x++) { const i = (hy0 + oy + 2) * w + x; if (partAt[i] === 5 || partAt[i] === 6) px[i] = look.band; }
  // straw hat (kasa): a wide cone on top of the head
  if (look.hat && hn) {
    const cx = Math.round(hsx / hn) + ox, top = hy0 + oy - (look.longHair ? 5 : 4);
    const rows = look.longHair ? [[0, 1], [1, 3], [2, 5], [3, 7], [4, 9], [5, 10]] : [[0, 1], [1, 3], [2, 5], [3, 7], [4, 8]];
    const last = rows.length - 1;
    const fill = (x, y, c) => { if (x >= 0 && y >= 0 && x < w && y < h) px[y * w + x] = c; };
    for (const [dy, half] of rows)
      for (let dx = -half; dx <= half; dx++) {
        const edge = Math.abs(dx) === half, y = top + dy;
        const tone = dy === last ? 3 : edge ? 2 : dx < -1 ? 0 : dx > 2 ? 2 : 1;
        fill(cx + dx, y, look.hat[tone]);
        if ((dx + dy) % 3 === 0 && !edge && dy > 0 && dy < last) fill(cx + dx, y, look.hat[2]);
      }
    for (const [dy, half] of rows) { fill(cx - half - 1, top + dy, INK); fill(cx + half + 1, top + dy, INK); }
    const rim = rows[last][1];
    for (let dx = -rim; dx <= rim; dx++) fill(cx + dx, top + last + 1, INK);
    fill(cx, top - 1, INK); fill(cx - 1, top, INK); fill(cx + 1, top, INK);
    for (let dx = -2; dx <= 2; dx++) if (Math.abs(dx) >= 1) fill(cx + dx, top + Math.abs(dx) - 1, INK);
  }
  if (white) for (let i = 0; i < px.length; i++) if (px[i] && px[i] !== INK) px[i] = 0xffffffff;
  b = { w, h, ox, oy, data: new Uint8ClampedArray(px.buffer), neck: nn ? [nx / nn, ny / nn] : null, head: hn ? [hsx / hn, hy0] : null, canvas: null };
  cache.set(r, b);
  return b;
}

// ---- movement poses (strikes use the poses of their own effects)
export const READY = { crouch: 3, fx: 11, fy: -21, bx: 9, by: -21, ffx: 7, fbx: -7, sa: -0.85 };
const q = (v, n) => Math.round(v * n) / n;
/** Idle, breathing: sword on guard. */
export function idlePose(t, weapon) {
  const b = Math.round((Math.sin(t * 2.2) + 1) * 0.5);
  return { ...READY, weapon, crouch: 3 + b, fy: -21 + b, by: -21 + b };
}
/** Running: phase p in turns (0..1), quantized to 8 drawings per double step. */
export function runPose(p, weapon) {
  const a = q(p % 1, 8) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a);
  return {
    weapon, sa: -0.35, lean: 7, crouch: 4 + Math.round(Math.abs(s) * 2),
    ffx: Math.round(9 * c), ffy: -Math.round(Math.max(0, s) * 6), fbx: Math.round(-9 * c), fby: -Math.round(Math.max(0, -s) * 6),
    fx: 10 - Math.round(c * 3), fy: -19 - Math.round(Math.max(0, -c) * 2), bx: 4 + Math.round(c * 6), by: -19,
  };
}
export function airPose(vy, weapon) {
  if (vy < -60) return { weapon, y: -1, crouch: 2, lean: 3, sa: -1.2, fx: 10, fy: -26, bx: 2, by: -24, ffx: 6, ffy: -7, fbx: -5, fby: -2 };
  return { weapon, y: -1, crouch: 1, lean: 1, sa: -0.6, fx: 12, fy: -24, bx: -2, by: -26, ffx: 5, ffy: -3, fbx: -6, fby: -6 };
}
export function climbPose(t, weapon) {
  const s = Math.round(Math.sin(t * 10) * 3);
  return { weapon, y: -1, crouch: 3, lean: -2, sa: -2.4, fx: 6, fy: -32 + s, bx: 8, by: -30 - s, ffx: 6, ffy: -6 - s, fbx: 4, fby: -2 + s };
}
export function minePose(t, weapon) {
  const up = Math.sin(t * 16) > 0;
  return up ? { ...READY, weapon, crouch: 3, lean: -2, fx: 4, fy: -33, sa: -2.4, bx: 8, by: -26 } : { ...READY, weapon, crouch: 6, lean: 6, fx: 17, fy: -18, sa: 0.5, bx: 10, by: -20 };
}
export function hurtPose(weapon) {
  return { weapon, crouch: 2, lean: -8, sa: -0.4, fx: 6, fy: -24, bx: -4, by: -26, ffx: 4, fbx: -8 };
}
export function dashPose(weapon) {
  return { weapon, crouch: 6, lean: 10, sa: 0, fx: 20, fy: -21, bx: -9, by: -22, ffx: 13, fbx: -11, toeB: true };
}
/** Landing: k from 0 to 4, higher means crouched lower. */
export function landPose(k, weapon) {
  return { ...READY, weapon, crouch: 3 + k * 2, lean: 2 + k, fy: -21 + k * 2, by: -21 + k * 2, ffx: 8 + (k >> 1), fbx: -8 - (k >> 1) };
}
/** Skidding on a turn: plants the front foot and leans the body. */
export function skidPose(weapon) {
  return { weapon, crouch: 6, lean: 9, sa: -0.3, fx: 13, fy: -20, bx: 2, by: -21, ffx: 11, fbx: -6, ffy: 0, fby: -1 };
}
/** The smith swinging the hammer: k = 0 raised, 1 striking. */
export function smithPose(k) {
  return k
    ? { weapon: "smithHammer", crouch: 5, lean: 6, sa: 0.5, fx: 13, fy: -15, bx: 6, by: -17, ffx: 7, fbx: -6 }
    : { weapon: "smithHammer", crouch: 2, lean: -1, sa: -2.1, fx: 4, fy: -34, bx: 7, by: -19, ffx: 7, fbx: -6 };
}
