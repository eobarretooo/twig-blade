// Bakes the hand-made slime (slime.js) into small cached canvases.
// Tier 2 (deep, rusty slimes) reuses the same drawing with a rust tint.
import { drawSlime } from "./slime.js";

const cache = new Map();
const OX = 16, OY = 30, CW = 32, CH = 34;

export function slimeFrame(pose, frame, tier, white) {
  const key = pose + frame + "|" + tier + (white ? "w" : "");
  let f = cache.get(key);
  if (f) return f;
  const c = document.createElement("canvas");
  c.width = CW;
  c.height = CH;
  const g = c.getContext("2d");
  g.translate(OX, OY);
  drawSlime(g, pose, frame);
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (tier === 2 && !white) {
    const img = g.getImageData(0, 0, CW, CH), d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      const r = d[i], gg = d[i + 1], b = d[i + 2];
      if (gg - r < 12) continue; // eyes, pupils and outline stay as drawn
      d[i] = Math.min(255, gg * 1.08);
      d[i + 1] = Math.round(r * 0.95);
      d[i + 2] = Math.round(b * 0.6);
    }
    g.putImageData(img, 0, 0);
  }
  if (white) {
    g.globalCompositeOperation = "source-atop";
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, CW, CH);
  }
  f = { canvas: c, ox: OX, oy: OY };
  cache.set(key, f);
  return f;
}
