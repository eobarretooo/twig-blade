// The hero drawn from Renan's reference: the body comes from samuraiHero.js, and here it gets the weapon in his hand.
// Each pose, frame and weapon becomes one small cached canvas, with the feet at (ox, oy).

import { drawHero, POSE_FRAMES } from "./samuraiHero.js";

const INK = "#161318";
export { POSE_FRAMES };

function px(ctx, x, y, c) {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
}
// a pixel line along the weapon's axis, from distance a to b past the hand, offset sideways by s
function along(ctx, h, a, b, s, c) {
  const cx = Math.cos(h.angle), cy = Math.sin(h.angle), nx = -cy, ny = cx;
  const n = Math.max(1, Math.ceil(Math.abs(b - a) * 1.2));
  for (let i = 0; i <= n; i++) {
    const t = a + ((b - a) * i) / n;
    px(ctx, h.x + cx * t + nx * s, h.y + cy * t + ny * s, c);
  }
}
const at = (h, t, s = 0) => [h.x + Math.cos(h.angle) * t - Math.sin(h.angle) * s, h.y + Math.sin(h.angle) * t + Math.cos(h.angle) * s];

/** Draws the weapon in the hand: kind is "stick", "bokken" or "katana". */
export function drawWeapon(ctx, h, kind, len) {
  if (kind === "stick") {
    // a crooked twig with a fork and a few green leaves
    along(ctx, h, -3, len, -1, INK); along(ctx, h, -3, len, 1, INK); along(ctx, h, -4, -4, 0, INK); along(ctx, h, len + 1, len + 1, 0, INK);
    along(ctx, h, -3, len, 0, "#6a4628");
    along(ctx, h, 2, len - 2, -0.6, "#8a6038");
    const [fx, fy] = at(h, len * 0.6, -1);
    const [tx, ty] = at(h, len * 0.6 + 3, -3);
    for (const [x, y, c] of [[fx, fy, "#6a4628"], [(fx + tx) / 2, (fy + ty) / 2, "#6a4628"], [tx, ty, "#4f9a3a"]]) px(ctx, x, y, c);
    const [lx, ly] = at(h, len, 0);
    px(ctx, lx, ly, "#74c04e"); px(ctx, lx + 1, ly, "#4f9a3a"); px(ctx, lx, ly - 1, "#4f9a3a");
    const [mx, my] = at(h, len * 0.35, 2);
    px(ctx, mx, my, "#4f9a3a");
    return;
  }
  if (kind === "bokken") {
    for (const s of [-1, 2]) along(ctx, h, -4, len, s, INK);
    along(ctx, h, -5, -5, 0, INK); along(ctx, h, -5, -5, 1, INK); along(ctx, h, len + 1, len + 1, 0, INK); along(ctx, h, len + 1, len + 1, 1, INK);
    along(ctx, h, -4, len, 0, "#c8965a");
    along(ctx, h, -4, len, 1, "#8a5a2c");
    along(ctx, h, -4, 0, 0, "#5a3a1c"); along(ctx, h, -4, 0, 1, "#3e2812");
    along(ctx, h, 2, 2, -1, "#2a1a10"); along(ctx, h, 2, 2, 2, "#2a1a10"); along(ctx, h, 2, 2, 0, "#2a1a10"); along(ctx, h, 2, 2, 1, "#2a1a10");
    return;
  }
  // katana: wrapped grip, gold guard, steel blade with a bright edge
  for (const s of [-1, 2]) along(ctx, h, -5, len, s, INK);
  along(ctx, h, -6, -6, 0, INK); along(ctx, h, -6, -6, 1, INK); along(ctx, h, len + 1, len + 1, 0, INK);
  along(ctx, h, -5, 1, 0, "#2a2430"); along(ctx, h, -5, 1, 1, "#3e3646");
  for (let t = -4; t <= 0; t += 2) along(ctx, h, t, t, 0, "#d8ccb4");
  for (const s of [-2, -1, 0, 1, 2, 3]) along(ctx, h, 2, 2, s, s === -2 || s === 3 ? INK : "#e0b44a");
  along(ctx, h, 3, len, 0, "#e8eef4");
  along(ctx, h, 3, len - 1, 1, "#8f9aa8");
  along(ctx, h, 5, len - 3, 0, "#ffffff");
}

const cache = new Map();
/**
 * A cached bitmap of the hero: { w, h, ox, oy, canvas, neck: null }, facing right with the feet at (ox, oy).
 * white = true gives a flat white silhouette, for the hit flash and the strike trail.
 */
export function heroFrame(pose, frame, kind, len, white = false) {
  const n = POSE_FRAMES[pose] || 1, f = ((frame % n) + n) % n;
  const key = pose + f + kind + (white ? "w" : "");
  let b = cache.get(key);
  if (b) return b;
  const W = 72, H = 72, ox = 34, oy = 58;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d");
  g.imageSmoothingEnabled = false;
  g.translate(ox, oy);
  const hand = drawHero(g, pose, f);
  drawWeapon(g, hand, kind, len);
  // the fist closes over the grip
  g.fillStyle = "#a66c49"; g.fillRect(hand.x - 1, hand.y, 2, 1);
  g.fillStyle = "#cf936b"; g.fillRect(hand.x - 1, hand.y - 1, 2, 1);
  if (white) {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = "source-atop";
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, W, H);
  }
  b = { w: W, h: H, ox, oy, canvas: c, neck: null, hand };
  cache.set(key, b);
  return b;
}
