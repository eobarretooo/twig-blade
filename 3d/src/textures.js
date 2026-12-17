// Pixel textures for every block, painted on a canvas at 16x16 each and packed in one atlas.
export const TS = 16, COLS = 8;

// block ids
export const AIR = 0, GRASS = 1, DIRT = 2, STONE = 3, LOG = 4, LEAF = 5, PLANK = 6, ROOF = 7, IRON = 8, COAL = 9,
  BEDROCK = 10, SAKURA = 11, SAND = 12, WATER = 13, BRICK = 14, LANTERN = 15, PATH = 16, GRAVEL = 17,
  TALLGRASS = 20, FLOWER_R = 21, FLOWER_W = 22;

// atlas tile for [top, side, bottom] of each block
export const FACES = {
  [GRASS]: [0, 1, 2], [DIRT]: [2, 2, 2], [STONE]: [3, 3, 3], [LOG]: [5, 4, 5], [LEAF]: [6, 6, 6], [PLANK]: [7, 7, 7],
  [ROOF]: [8, 8, 8], [IRON]: [9, 9, 9], [COAL]: [10, 10, 10], [BEDROCK]: [11, 11, 11], [SAKURA]: [12, 12, 12],
  [SAND]: [13, 13, 13], [WATER]: [14, 14, 14], [BRICK]: [15, 15, 15], [LANTERN]: [17, 16, 17], [PATH]: [18, 2, 2],
  [GRAVEL]: [19, 19, 19], [TALLGRASS]: [20, 20, 20], [FLOWER_R]: [21, 21, 21], [FLOWER_W]: [22, 22, 22],
};
export const OPAQUE = new Uint8Array(32);
[GRASS, DIRT, STONE, LOG, PLANK, ROOF, IRON, COAL, BEDROCK, SAND, BRICK, LANTERN, PATH, GRAVEL].forEach((b) => (OPAQUE[b] = 1));
export const SOLID = new Uint8Array(32);
[GRASS, DIRT, STONE, LOG, LEAF, PLANK, ROOF, IRON, COAL, BEDROCK, SAKURA, SAND, BRICK, LANTERN, PATH, GRAVEL].forEach((b) => (SOLID[b] = 1));
export const PLANT = new Uint8Array(32);
[TALLGRASS, FLOWER_R, FLOWER_W].forEach((b) => (PLANT[b] = 1));
export const CUTOUT = new Uint8Array(32);
[LEAF, SAKURA].forEach((b) => (CUTOUT[b] = 1));
// material used for footstep and digging sounds: 0 soft, 1 stone, 2 wood
export const MAT = new Uint8Array(32);
[STONE, IRON, COAL, BEDROCK, BRICK, GRAVEL, LANTERN].forEach((b) => (MAT[b] = 1));
[LOG, PLANK, ROOF].forEach((b) => (MAT[b] = 2));
// seconds to break with the twig, and what drops
export const HARD = { [GRASS]: 0.35, [DIRT]: 0.3, [SAND]: 0.25, [PATH]: 0.3, [GRAVEL]: 0.35, [STONE]: 0.85, [LOG]: 0.6, [PLANK]: 0.5, [ROOF]: 0.5,
  [LEAF]: 0.12, [SAKURA]: 0.12, [IRON]: 1.1, [COAL]: 0.9, [BRICK]: 1.0, [LANTERN]: 0.3, [TALLGRASS]: 0.01, [FLOWER_R]: 0.01, [FLOWER_W]: 0.01 };
export const DROP = { [GRASS]: "terra", [DIRT]: "terra", [PATH]: "terra", [SAND]: "terra", [GRAVEL]: "pedra", [STONE]: "pedra", [BRICK]: "pedra",
  [LOG]: "madeira", [PLANK]: "madeira", [ROOF]: "madeira", [IRON]: "ferro", [COAL]: "carvao" };
export const PLACE = { terra: DIRT, pedra: STONE, madeira: PLANK };

function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

export function makeAtlas() {
  const rows = 4, c = document.createElement("canvas");
  c.width = TS * COLS;
  c.height = TS * rows;
  const g = c.getContext("2d");
  const img = g.createImageData(c.width, c.height), d = img.data;
  const put = (tile, x, y, col, a = 255) => {
    const X = (tile % COLS) * TS + x, Y = Math.floor(tile / COLS) * TS + y, o = (Y * c.width + X) * 4;
    d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = a;
  };
  const fill = (tile, pal, seed, fn) => {
    const r = rng(seed);
    for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) {
      const v = fn ? fn(x, y, r) : Math.floor(r() * pal.length);
      if (v < 0) continue;
      put(tile, x, y, hex(pal[Math.min(pal.length - 1, v)]));
    }
  };
  const speck = (r, w) => { const v = r(); return v < w[0] ? 0 : v < w[0] + w[1] ? 1 : v < w[0] + w[1] + w[2] ? 2 : 3; };
  // 0 grass top
  fill(0, ["#3f7a32", "#4f8a3a", "#5f9c42", "#77b04e"], 11, (x, y, r) => speck(r, [0.2, 0.4, 0.3]));
  // 1 grass side: dirt with a grass lip that drips down
  const lip = []; { const r = rng(5); for (let x = 0; x < TS; x++) lip.push(3 + Math.floor(r() * 3)); }
  fill(1, ["#5e3820", "#6e4428", "#7a4a2a", "#94603a", "#4f8a3a", "#5f9c42", "#3f7a32"], 12, (x, y, r) => y < lip[x] ? 4 + Math.floor(r() * 3) : y === lip[x] ? 0 : speck(r, [0.15, 0.35, 0.35]));
  // 2 dirt
  fill(2, ["#5e3820", "#6e4428", "#7a4a2a", "#94603a"], 13, (x, y, r) => speck(r, [0.18, 0.37, 0.35]));
  // 3 stone: soft patches with dark cracks
  fill(3, ["#5a5862", "#6c6a74", "#7c7a84", "#8e8c96"], 14, (x, y, r) => {
    const n = Math.sin(x * 0.9 + y * 0.4) + Math.sin(y * 1.3 - x * 0.5);
    return (x + y * 3) % 11 === 0 && r() < 0.6 ? 0 : n > 0.9 ? 3 : n > -0.4 ? 2 : 1;
  });
  // 4 log side: bark stripes
  fill(4, ["#3e2614", "#5a3a1e", "#6e4a28", "#7f5832"], 15, (x, y, r) => (x % 4 === 0 ? 0 : x % 4 === 1 && r() < 0.3 ? 0 : 1 + Math.floor(r() * 3)));
  // 5 log top: rings
  fill(5, ["#5a3a1e", "#9a7448", "#b48a58", "#c8a070"], 16, (x, y) => { const dd = Math.hypot(x - 7.5, y - 7.5); return dd > 7 ? 0 : Math.floor(dd) % 3 === 0 ? 1 : 2 + (dd < 2 ? 1 : 0); });
  // 6 leaves with holes
  fill(6, ["#2e5e2a", "#3c7034", "#4c843e", "#62a04e"], 17, (x, y, r) => (r() < 0.12 ? -1 : speck(r, [0.25, 0.35, 0.28])));
  // 7 planks
  fill(7, ["#7a4e2a", "#946236", "#a87244", "#5a3a1e"], 18, (x, y, r) => (y % 4 === 3 ? 3 : (x + (Math.floor(y / 4) % 2) * 7) % 16 === 0 ? 3 : Math.floor(r() * 3)));
  // 8 roof tiles (dark blue grey)
  fill(8, ["#2a2c3e", "#363a50", "#444a62", "#1c1e2a"], 19, (x, y, r) => (y % 4 === 3 ? 3 : (x + (Math.floor(y / 4) % 2) * 2) % 4 === 0 ? 0 : 1 + Math.floor(r() * 2)));
  // 9 iron ore: stone with rust spots
  fill(9, ["#5a5862", "#6c6a74", "#7c7a84", "#a8643c", "#c88a5a", "#e8b088"], 20, (x, y, r) => {
    const spot = [[4, 4], [10, 6], [6, 11], [12, 12]].some(([a, b]) => Math.hypot(x - a, y - b) < 1.8);
    return spot ? 3 + Math.floor(r() * 3) : 1 + Math.floor(r() * 2);
  });
  // 10 coal ore
  fill(10, ["#5a5862", "#6c6a74", "#7c7a84", "#1a1a20", "#2c2c34"], 21, (x, y, r) => {
    const spot = [[4, 5], [11, 4], [8, 11], [13, 12]].some(([a, b]) => Math.hypot(x - a, y - b) < 2);
    return spot ? 3 + Math.floor(r() * 2) : 1 + Math.floor(r() * 2);
  });
  // 11 bedrock
  fill(11, ["#1a181e", "#2a2830", "#3a3842"], 22);
  // 12 sakura leaves
  fill(12, ["#d87a9c", "#ef9fbc", "#f6bcd2", "#fcdbe6"], 23, (x, y, r) => (r() < 0.12 ? -1 : speck(r, [0.2, 0.35, 0.3])));
  // 13 sand
  fill(13, ["#c8b078", "#d6c08a", "#e2cc98", "#b89e66"], 24, (x, y, r) => speck(r, [0.25, 0.4, 0.25]));
  // 14 water
  fill(14, ["#2a5a8a", "#346a9c", "#4280b0", "#6aa4cc"], 25, (x, y, r) => ((x + y * 2) % 7 === 0 ? 3 : speck(r, [0.3, 0.4, 0.3])));
  // 15 forge bricks
  fill(15, ["#5a2e22", "#7a3e2c", "#8e4a34", "#2a1a16"], 26, (x, y, r) => (y % 5 === 4 ? 3 : (x + (Math.floor(y / 5) % 2) * 4) % 8 === 0 ? 3 : Math.floor(r() * 3)));
  // 16 lantern side: paper with a warm glow and a wooden frame
  fill(16, ["#5a3a1e", "#fff0b8", "#ffd27a", "#f5b92c"], 27, (x, y) => (x < 2 || x > 13 || y < 2 || y > 13 || y === 8 ? 0 : Math.hypot(x - 7.5, y - 7.5) < 3.5 ? 1 : Math.hypot(x - 7.5, y - 7.5) < 5.5 ? 2 : 3));
  // 17 lantern top
  fill(17, ["#3e2614", "#5a3a1e"], 28, (x, y) => ((x + y) % 3 === 0 ? 0 : 1));
  // 18 path top: packed earth and pebbles
  fill(18, ["#8a6a48", "#9a7a56", "#a88a64", "#6e5038"], 29, (x, y, r) => speck(r, [0.3, 0.35, 0.2]));
  // 19 gravel
  fill(19, ["#5e5a5a", "#787272", "#8e8888", "#a8a2a0"], 30, (x, y, r) => speck(r, [0.2, 0.3, 0.3]));
  // 20 tall grass (cutout)
  fill(20, ["#3f7a32", "#4f8a3a", "#77b04e"], 31, (x, y, r) => { const blade = [2, 5, 7, 10, 13].find((bx) => Math.abs(x - bx - (15 - y) * (bx % 2 ? 0.15 : -0.15)) < 0.8 && y > 3 + (bx % 3)); return blade !== undefined ? (y < 7 ? 2 : y < 11 ? 1 : 0) : -1; });
  // 21 red flower
  fill(21, ["#3f7a32", "#c8371e", "#e04a3a", "#ffd27a"], 32, (x, y) => (x === 7 && y > 7 ? 0 : (x === 6 || x === 8) && y === 10 ? 0 : Math.hypot(x - 7, y - 5) < 1 ? 3 : Math.hypot(x - 7, y - 5) < 3 ? (y < 5 ? 2 : 1) : -1));
  // 22 white flower
  fill(22, ["#3f7a32", "#e8e4ec", "#ffffff", "#f5b92c"], 33, (x, y) => (x === 8 && y > 8 ? 0 : (x === 7 || x === 9) && y === 12 ? 0 : Math.hypot(x - 8, y - 6) < 1 ? 3 : Math.hypot(x - 8, y - 6) < 3 ? (x < 8 ? 2 : 1) : -1));
  g.putImageData(img, 0, 0);
  return c;
}

// small item icons for the bag, cut from the atlas
export function iconFor(atlas, tile) {
  const c = document.createElement("canvas");
  c.width = c.height = TS;
  c.getContext("2d").drawImage(atlas, (tile % COLS) * TS, Math.floor(tile / COLS) * TS, TS, TS, 0, 0, TS, TS);
  return c.toDataURL();
}
