// The valley of Hanaori as a grid of blocks: terrain, caves, ore, trees, village and the meshes drawn from it.
import * as THREE from "three";
import { TS, COLS, FACES, OPAQUE, SOLID, PLANT, CUTOUT, AIR, GRASS, DIRT, STONE, LOG, LEAF, PLANK, ROOF, IRON, COAL, BEDROCK,
  SAKURA, SAND, WATER, BRICK, LANTERN, PATH, GRAVEL, TALLGRASS, FLOWER_R, FLOWER_W } from "./textures.js";

export const SX = 128, SY = 48, SZ = 128, CS = 16, WATER_Y = 19;
const NCX = SX / CS, NCY = SY / CS, NCZ = SZ / CS;
export const blocks = new Uint8Array(SX * SY * SZ);
export const height = new Int16Array(SX * SZ); // highest block that blocks sunlight in each column
const idx = (x, y, z) => (y * SZ + z) * SX + x;
export function get(x, y, z) {
  if (x < 0 || z < 0 || x >= SX || z >= SZ) return y < 30 ? STONE : AIR;
  if (y < 0) return BEDROCK;
  if (y >= SY) return AIR;
  return blocks[idx(x, y, z)];
}
function setRaw(x, y, z, b) { if (x >= 0 && y >= 0 && z >= 0 && x < SX && y < SY && z < SZ) blocks[idx(x, y, z)] = b; }

// ---------- noise ----------
let SEED = 1337;
function hash(x, y, z) {
  let h = (x * 374761393 + y * 668265263 + z * 2147483647 + SEED * 144665) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const lerp = (a, b, t) => a + (b - a) * t, sm = (t) => t * t * (3 - 2 * t);
function vnoise2(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = sm(x - xi), zf = sm(z - zi);
  return lerp(lerp(hash(xi, 0, zi), hash(xi + 1, 0, zi), xf), lerp(hash(xi, 0, zi + 1), hash(xi + 1, 0, zi + 1), xf), zf) * 2 - 1;
}
function vnoise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = sm(x - xi), yf = sm(y - yi), zf = sm(z - zi);
  const a = lerp(lerp(hash(xi, yi, zi), hash(xi + 1, yi, zi), xf), lerp(hash(xi, yi + 1, zi), hash(xi + 1, yi + 1, zi), xf), yf);
  const b = lerp(lerp(hash(xi, yi, zi + 1), hash(xi + 1, yi, zi + 1), xf), lerp(hash(xi, yi + 1, zi + 1), hash(xi + 1, yi + 1, zi + 1), xf), yf);
  return lerp(a, b, zf) * 2 - 1;
}
function fbm2(x, z, o = 4) { let s = 0, a = 1, f = 1, n = 0; for (let i = 0; i < o; i++) { s += vnoise2(x * f, z * f) * a; n += a; a *= 0.5; f *= 2; } return s / n; }

// ---------- generation ----------
export const VILLAGE = { x: 64, z: 64, y: 22 };
export const FORGE = { x0: 70, x1: 77, z0: 56, z1: 63 }; // Gorō's house
export const POND = { x: 44, z: 88, r: 8 };
export const CAVE_DOOR = { x: 88, z: 70 };
export let spawn = { x: 61.5, y: 24, z: 70.5 };
export const lanterns = []; // block positions that glow at night

function groundHeight(x, z) {
  const dx = x - VILLAGE.x, dz = z - VILLAGE.z, d = Math.hypot(dx, dz);
  let h = 22 + fbm2(x / 28, z / 28) * 5 + fbm2(x / 9 + 50, z / 9) * 1.2;
  const edge = Math.max(Math.abs(dx), Math.abs(dz));
  if (edge > 44) h += Math.pow((edge - 44) / 20, 2) * 18 + fbm2(x / 7, z / 7 + 9) * 3 * Math.min(1, (edge - 44) / 10);
  const flat = Math.max(0, Math.min(1, (22 - d) / 10));
  h = lerp(h, VILLAGE.y, flat);
  const pd = Math.hypot(x - POND.x, z - POND.z);
  if (pd < POND.r + 4) h = lerp(h, WATER_Y - 2.5 + (pd / POND.r) * 3, Math.max(0, Math.min(1, (POND.r + 4 - pd) / 5)));
  return Math.max(4, Math.min(SY - 3, Math.round(h)));
}

export function generate(seed = 1337) {
  SEED = seed;
  blocks.fill(0);
  const hm = new Int16Array(SX * SZ);
  for (let z = 0; z < SZ; z++) for (let x = 0; x < SX; x++) {
    const h = groundHeight(x, z);
    hm[z * SX + x] = h;
    const sand = Math.hypot(x - POND.x, z - POND.z) < POND.r + 2 && h <= WATER_Y + 1;
    const rocky = h > 33;
    for (let y = 0; y <= h; y++) {
      let b = STONE;
      if (y === 0) b = BEDROCK;
      else if (y === h) b = sand ? SAND : rocky ? (hash(x, y, z) < 0.5 ? STONE : GRAVEL) : GRASS;
      else if (y > h - 3) b = sand ? SAND : rocky ? STONE : DIRT;
      setRaw(x, y, z, b);
    }
    for (let y = h + 1; y <= WATER_Y; y++) setRaw(x, y, z, WATER);
  }
  // caves: two noise fields cross to make winding tunnels
  for (let z = 1; z < SZ - 1; z++) for (let x = 1; x < SX - 1; x++) {
    const top = hm[z * SX + x] - 4;
    for (let y = 2; y < top; y++) {
      const a = vnoise3(x / 14, y / 9, z / 14), b = vnoise3(x / 14 + 31, y / 9 + 7, z / 14 + 17);
      if (Math.abs(a) < 0.085 && Math.abs(b) < 0.085) setRaw(x, y, z, AIR);
      // a few round caverns
      if (vnoise3(x / 9 + 100, y / 7, z / 9) > 0.62 && y < 16) setRaw(x, y, z, AIR);
    }
  }
  // a guaranteed tunnel that leads from the village down to the ore
  {
    let x = CAVE_DOOR.x, z = CAVE_DOOR.z, y = hm[z * SX + x] + 1;
    for (let i = 0; i < 70; i++) {
      for (let a = -1; a <= 1; a++) for (let b = 0; b <= 2; b++) for (let c = -1; c <= 1; c++) if (y + b > 1) setRaw(x + a, y + b, z + c, AIR);
      x += 1; if (i % 2 === 0 && y > 7) y -= 1; if (i > 30) z += hash(i, 0, 3) < 0.5 ? 1 : 0;
      if (x > SX - 4) break;
    }
    // stone frame around the cave door
    const hy = hm[CAVE_DOOR.z * SX + CAVE_DOOR.x];
    for (let b = 0; b <= 4; b++) { setRaw(CAVE_DOOR.x - 1, hy + b, CAVE_DOOR.z - 2, BRICK); setRaw(CAVE_DOOR.x - 1, hy + b, CAVE_DOOR.z + 2, BRICK); }
    for (let c = -2; c <= 2; c++) setRaw(CAVE_DOOR.x - 1, hy + 4, CAVE_DOOR.z + c, ROOF);
    lanterns.push([CAVE_DOOR.x - 2, hy + 3, CAVE_DOOR.z - 2]);
    setRaw(CAVE_DOOR.x - 2, hy + 3, CAVE_DOOR.z - 2, LANTERN);
  }
  // ore veins
  for (let z = 1; z < SZ - 1; z++) for (let x = 1; x < SX - 1; x++) for (let y = 1; y < hm[z * SX + x] - 2; y++) {
    if (get(x, y, z) !== STONE) continue;
    const n = vnoise3(x / 3.2, y / 3.2, z / 3.2);
    if (y < 15 && n > 0.62) setRaw(x, y, z, IRON);
    else if (y < 22 && vnoise3(x / 3 + 40, y / 3, z / 3) > 0.64) setRaw(x, y, z, COAL);
  }
  // make sure the tunnel walls show some ore
  for (let i = 0; i < 160; i++) {
    const x = CAVE_DOOR.x + 6 + Math.floor(hash(i, 1, 9) * 30), z = CAVE_DOOR.z - 4 + Math.floor(hash(i, 2, 9) * 14), y = 4 + Math.floor(hash(i, 3, 9) * 12);
    if (get(x, y, z) === STONE) setRaw(x, y, z, y < 12 ? IRON : COAL);
  }
  village(hm);
  // trees and small plants
  for (let z = 4; z < SZ - 4; z++) for (let x = 4; x < SX - 4; x++) {
    const h = hm[z * SX + x];
    if (get(x, h, z) !== GRASS || get(x, h + 1, z) !== AIR) continue;
    const d = Math.hypot(x - VILLAGE.x, z - VILLAGE.z);
    const r = hash(x, 7, z);
    if (d > 16 && r < 0.022 && h < 34) tree(x, h + 1, z, d < 30 && hash(x, 8, z) < 0.35);
    else if (r > 0.9) setRaw(x, h + 1, z, r > 0.985 ? FLOWER_R : r > 0.97 ? FLOWER_W : TALLGRASS);
  }
  // two sakura trees framing the village square
  tree(VILLAGE.x - 9, VILLAGE.y + 1, VILLAGE.z - 6, true);
  tree(VILLAGE.x - 7, VILLAGE.y + 1, VILLAGE.z + 9, true);
  computeHeights();
  spawn = { x: VILLAGE.x - 2.5, y: VILLAGE.y + 1.05, z: VILLAGE.z + 6.5 };
}

function tree(x, y, z, sakura) {
  const h = 4 + Math.floor(hash(x, y, z) * 3);
  for (let i = 0; i < h; i++) setRaw(x, y + i, z, LOG);
  const leaf = sakura ? SAKURA : LEAF, top = y + h;
  for (let a = -2; a <= 2; a++) for (let b = -2; b <= 1; b++) for (let c = -2; c <= 2; c++) {
    const dd = a * a + c * c + (b + 0.5) * (b + 0.5) * 1.6;
    if (dd > 5.2 + hash(x + a, top + b, z + c) * 1.6) continue;
    if (get(x + a, top + b, z + c) === AIR) setRaw(x + a, top + b, z + c, leaf);
  }
  setRaw(x, top, z, leaf);
}

function village(hm) {
  const Y = VILLAGE.y;
  // stone path from the square to the forge and to the cave
  const path = (x0, z0, x1, z1) => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0));
    for (let i = 0; i <= n; i++) {
      const x = Math.round(lerp(x0, x1, i / n)), z = Math.round(lerp(z0, z1, i / n));
      for (let a = -1; a <= 1; a++) { const h = hm[(z) * SX + x + a]; if (get(x + a, h, z) === GRASS) setRaw(x + a, h, z, PATH); if (PLANT[get(x + a, h + 1, z)]) setRaw(x + a, h + 1, z, AIR); }
    }
  };
  path(VILLAGE.x - 4, VILLAGE.z + 8, VILLAGE.x + 6, VILLAGE.z);
  path(VILLAGE.x + 6, VILLAGE.z, FORGE.x0 + 3, FORGE.z1 + 1);
  path(VILLAGE.x + 6, VILLAGE.z, CAVE_DOOR.x - 2, CAVE_DOOR.z);
  // Gorō's forge: brick base, plank walls, open front, dark tiled roof
  const { x0, x1, z0, z1 } = FORGE;
  for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
    for (let y = Y - 3; y <= Y; y++) setRaw(x, y, z, y === Y ? BRICK : STONE);
    for (let y = Y + 1; y < Y + 9; y++) setRaw(x, y, z, AIR);
    const wall = x === x0 || x === x1 || z === z0;
    const post = (x === x0 || x === x1) && (z === z0 || z === z1);
    if (post) for (let y = Y + 1; y <= Y + 4; y++) setRaw(x, y, z, LOG);
    else if (wall) for (let y = Y + 1; y <= Y + 4; y++) setRaw(x, y, z, y === Y + 1 ? BRICK : PLANK);
  }
  // window gaps
  setRaw(x0, Y + 3, z0 + 3, AIR); setRaw(x0, Y + 3, z0 + 4, AIR); setRaw(x1, Y + 3, z0 + 3, AIR);
  // stepped roof
  for (let s = 0; s < 4; s++) for (let x = x0 - 1 + s; x <= x1 + 1 - s; x++) for (let z = z0 - 1; z <= z1 + 1; z++) {
    if (x === x0 - 1 + s || x === x1 + 1 - s || s === 3) setRaw(x, Y + 5 + s, z, ROOF);
  }
  // forge hearth in the back corner
  for (let y = Y + 1; y <= Y + 2; y++) for (let a = 0; a < 2; a++) for (let c = 0; c < 2; c++) setRaw(x1 - 1 - a, y, z0 + 1 + c, BRICK);
  for (let y = Y + 3; y <= Y + 8; y++) setRaw(x1 - 1, y, z0 + 1, BRICK);
  // lantern posts along the path and at the door
  const post = (x, z) => { const h = hm[z * SX + x]; setRaw(x, h + 1, z, LOG); setRaw(x, h + 2, z, LOG); setRaw(x, h + 3, z, LANTERN); lanterns.push([x, h + 3, z]); };
  post(x0 - 1, z1 + 2); post(x1 + 1, z1 + 2); post(VILLAGE.x - 6, VILLAGE.z + 11); post(VILLAGE.x + 9, VILLAGE.z + 3); post(CAVE_DOOR.x - 3, CAVE_DOOR.z + 3);
  // a small shrine of stone bricks with a roof near the square
  const sx = VILLAGE.x - 12, sz = VILLAGE.z + 1;
  for (let y = Y + 1; y <= Y + 3; y++) { setRaw(sx, y, sz, LOG); setRaw(sx + 3, y, sz, LOG); }
  for (let x = sx - 1; x <= sx + 4; x++) setRaw(x, Y + 4, sz, ROOF);
  for (let x = sx; x <= sx + 3; x++) setRaw(x, Y + 3, sz, x === sx || x === sx + 3 ? LOG : PLANK);
}

export function computeHeights() {
  for (let z = 0; z < SZ; z++) for (let x = 0; x < SX; x++) heightAt(x, z);
}
function heightAt(x, z) {
  let y = SY - 1;
  while (y > 0 && !(OPAQUE[get(x, y, z)] || CUTOUT[get(x, y, z)])) y--;
  height[z * SX + x] = y;
}

// ---------- meshing ----------
const DIRS = [
  { n: [1, 0, 0], c: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]], f: 1, s: 0.8 },
  { n: [-1, 0, 0], c: [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]], f: 1, s: 0.8 },
  { n: [0, 1, 0], c: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]], f: 0, s: 1.0 },
  { n: [0, -1, 0], c: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], f: 2, s: 0.55 },
  { n: [0, 0, 1], c: [[1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 1]], f: 1, s: 0.9 },
  { n: [0, 0, -1], c: [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]], f: 1, s: 0.7 },
];
const ROWS = 4, U = 1 / COLS, V = 1 / ROWS, PAD = 0.0005;
function uv(tile) {
  const u0 = (tile % COLS) * U + PAD, v1 = 1 - Math.floor(tile / COLS) * V - PAD;
  return [u0, v1 - V + PAD * 2, u0 + U - PAD * 2, v1];
}
const occ = (x, y, z) => (OPAQUE[get(x, y, z)] ? 1 : 0);
function skyAt(x, y, z) {
  if (x < 0 || z < 0 || x >= SX || z >= SZ) return 1;
  return y > height[z * SX + x] ? 1 : 0.22;
}

function buildChunk(cx, cy, cz) {
  const P = [], N = [], UV = [], C = [], I = [];
  const WP = [], WN = [], WUV = [], WC = [], WI = [];
  const quad = (arr, pos, nrm, uvr, col) => {
    const [p, n, t, c, ii] = arr, b = p.length / 3;
    for (let k = 0; k < 4; k++) { p.push(pos[k][0], pos[k][1], pos[k][2]); n.push(nrm[0], nrm[1], nrm[2]); c.push(col[k], col[k], col[k]); }
    t.push(uvr[0], uvr[1], uvr[0], uvr[3], uvr[2], uvr[3], uvr[2], uvr[1]);
    if (col[0] + col[2] > col[1] + col[3]) ii.push(b, b + 1, b + 2, b, b + 2, b + 3);
    else ii.push(b + 1, b + 2, b + 3, b + 1, b + 3, b);
  };
  const solidSet = [P, N, UV, C, I], waterSet = [WP, WN, WUV, WC, WI];
  for (let y = cy * CS; y < cy * CS + CS; y++) for (let z = cz * CS; z < cz * CS + CS; z++) for (let x = cx * CS; x < cx * CS + CS; x++) {
    const b = blocks[idx(x, y, z)];
    if (!b) continue;
    if (PLANT[b]) {
      const r = uv(FACES[b][0]), sk = skyAt(x, y, z);
      const j = (hash(x, y, z) - 0.5) * 0.3;
      const a = [[x + 0.15 + j, y, z + 0.15], [x + 0.15 + j, y + 0.9, z + 0.15], [x + 0.85 + j, y + 0.9, z + 0.85], [x + 0.85 + j, y, z + 0.85]];
      const bq = [[x + 0.85, y, z + 0.15 - j], [x + 0.85, y + 0.9, z + 0.15 - j], [x + 0.15, y + 0.9, z + 0.85 - j], [x + 0.15, y, z + 0.85 - j]];
      const col = [0.85 * sk, sk, sk, 0.85 * sk];
      quad(solidSet, a, [0, 1, 0], r, col); quad(solidSet, bq, [0, 1, 0], r, col);
      quad(solidSet, [a[3], a[2], a[1], a[0]], [0, 1, 0], r, col); quad(solidSet, [bq[3], bq[2], bq[1], bq[0]], [0, 1, 0], r, col);
      continue;
    }
    const water = b === WATER;
    for (const d of DIRS) {
      const nx = x + d.n[0], ny = y + d.n[1], nz = z + d.n[2], nb = get(nx, ny, nz);
      if (water) { if (nb === WATER || OPAQUE[nb] || (d.n[1] !== 1 && nb !== AIR && !PLANT[nb])) continue; }
      else if (OPAQUE[nb] || (CUTOUT[b] && nb === b)) continue;
      const tile = FACES[b][d.f], r = uv(tile), sk = skyAt(nx, ny, nz);
      const pos = d.c.map((c) => [x + c[0], y + c[1] - (water && d.n[1] === 1 ? 0.12 : 0), z + c[2]]);
      const col = d.c.map((c) => {
        if (water) return sk * d.s;
        // ambient occlusion from the three neighbours around this corner
        const ax = c[0] * 2 - 1, ay = c[1] * 2 - 1, az = c[2] * 2 - 1;
        let s1, s2, s3;
        if (d.n[0]) { s1 = occ(nx, y + ay, z); s2 = occ(nx, y, z + az); s3 = occ(nx, y + ay, z + az); }
        else if (d.n[1]) { s1 = occ(x + ax, ny, z); s2 = occ(x, ny, z + az); s3 = occ(x + ax, ny, z + az); }
        else { s1 = occ(x + ax, y, nz); s2 = occ(x, y + ay, nz); s3 = occ(x + ax, y + ay, nz); }
        const ao = s1 && s2 ? 0 : 3 - s1 - s2 - s3;
        return d.s * (0.55 + ao * 0.15) * (b === LANTERN ? 1.6 : sk);
      });
      quad(water ? waterSet : solidSet, pos, d.n, r, col);
    }
  }
  const mk = ([p, n, t, c, ii]) => {
    if (!ii.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(t, 2));
    g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3));
    g.setIndex(ii);
    g.computeBoundingSphere();
    return g;
  };
  return [mk(solidSet), mk(waterSet)];
}

const chunks = new Map();
let group, solidMat, waterMat;
export function initMeshes(scene, atlasTex) {
  group = new THREE.Group();
  scene.add(group);
  solidMat = new THREE.MeshLambertMaterial({ map: atlasTex, vertexColors: true, alphaTest: 0.5, side: THREE.FrontSide });
  waterMat = new THREE.MeshLambertMaterial({ map: atlasTex, vertexColors: true, transparent: true, opacity: 0.72, depthWrite: false });
  for (let cx = 0; cx < NCX; cx++) for (let cy = 0; cy < NCY; cy++) for (let cz = 0; cz < NCZ; cz++) rebuild(cx, cy, cz);
  return { solidMat, waterMat };
}
export function rebuildAll() { for (let cx = 0; cx < NCX; cx++) for (let cy = 0; cy < NCY; cy++) for (let cz = 0; cz < NCZ; cz++) rebuild(cx, cy, cz); }
function rebuild(cx, cy, cz) {
  if (cx < 0 || cy < 0 || cz < 0 || cx >= NCX || cy >= NCY || cz >= NCZ) return;
  const key = cx + "," + cy + "," + cz;
  const old = chunks.get(key);
  if (old) for (const m of old) { group.remove(m); m.geometry.dispose(); }
  const [gs, gw] = buildChunk(cx, cy, cz), list = [];
  if (gs) { const m = new THREE.Mesh(gs, solidMat); m.castShadow = true; m.receiveShadow = true; group.add(m); list.push(m); }
  if (gw) { const m = new THREE.Mesh(gw, waterMat); m.receiveShadow = true; m.renderOrder = 2; group.add(m); list.push(m); }
  chunks.set(key, list);
}

// change one block and rebuild the chunks it touches
export function setBlock(x, y, z, b) {
  if (x < 0 || y < 1 || z < 0 || x >= SX || y >= SY || z >= SZ) return false;
  setRaw(x, y, z, b);
  // a plant can't float
  if (!b && PLANT[get(x, y + 1, z)]) setRaw(x, y + 1, z, AIR);
  const oldH = height[z * SX + x];
  heightAt(x, z);
  const changedH = oldH !== height[z * SX + x];
  const cx = Math.floor(x / CS), cy = Math.floor(y / CS), cz = Math.floor(z / CS);
  const todo = new Set([cx + "," + cy + "," + cz]);
  for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
    const ncx = Math.floor((x + dx) / CS), ncy = Math.floor((y + dy) / CS), ncz = Math.floor((z + dz) / CS);
    todo.add(ncx + "," + ncy + "," + ncz);
  }
  if (changedH) for (let k = 0; k < NCY; k++) todo.add(cx + "," + k + "," + cz);
  for (const k of todo) { const [a, b2, c] = k.split(",").map(Number); rebuild(a, b2, c); }
  return true;
}

// ---------- queries ----------
export const solidAt = (x, y, z) => SOLID[get(Math.floor(x), Math.floor(y), Math.floor(z))] === 1;
export function surfaceY(x, z) {
  let y = SY - 1;
  while (y > 0 && !SOLID[get(Math.floor(x), y, Math.floor(z))]) y--;
  return y + 1;
}

// walk the grid along a ray; returns the first block that isn't air, water or out of range
export function raycast(o, d, max) {
  let x = Math.floor(o.x), y = Math.floor(o.y), z = Math.floor(o.z);
  const sx = Math.sign(d.x), sy = Math.sign(d.y), sz = Math.sign(d.z);
  const tdx = Math.abs(1 / d.x), tdy = Math.abs(1 / d.y), tdz = Math.abs(1 / d.z);
  let tx = (sx > 0 ? x + 1 - o.x : o.x - x) * tdx, ty = (sy > 0 ? y + 1 - o.y : o.y - y) * tdy, tz = (sz > 0 ? z + 1 - o.z : o.z - z) * tdz;
  let n = [0, 0, 0], t = 0;
  while (t <= max) {
    const b = get(x, y, z);
    if (b && b !== WATER && !(x < 0 || z < 0 || x >= SX || z >= SZ)) return { x, y, z, b, n, t };
    if (tx < ty && tx < tz) { x += sx; t = tx; tx += tdx; n = [-sx, 0, 0]; }
    else if (ty < tz) { y += sy; t = ty; ty += tdy; n = [0, -sy, 0]; }
    else { z += sz; t = tz; tz += tdz; n = [0, 0, -sz]; }
  }
  return null;
}

export { idx };
