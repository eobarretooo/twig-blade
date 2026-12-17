// Twig Blade 3D: the first chapter of the samurai story as a 3D pixel world with three.js.
import * as THREE from "three";
import { initAudio, SFX, setMusic, musicIsOn, setMood, audioReady, setRain } from "../../src/audio.js";
import { makeAtlas, FACES, SOLID, PLANT, MAT, HARD, DROP, PLACE, AIR, IRON, BEDROCK, WATER, LEAF, SAKURA, GRASS, STONE, COAL, LANTERN, TS, COLS } from "./textures.js";
import * as W from "./world.js";
import { makeTakeru, makeWeapon, makeGoro, makeAnvil, makeSlime, makeDrop } from "./models.js";

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
const DEBUG = location.search.includes("debug");

// ---------------------------------------------------------------- progress
const WEAPONS = [
  { name: "Twig", dmg: 1, reach: 2.3, mine: 1, len: 0.85, trail: [0.9, 0.8, 0.6], combo: [{ k: "slash", d: 0.34, m: 1 }, { k: "back", d: 0.36, m: 1.3 }] },
  { name: "Bokken", dmg: 2, reach: 2.6, mine: 1.5, len: 1.15, trail: [1, 0.85, 0.55], combo: [{ k: "slash", d: 0.32, m: 1 }, { k: "back", d: 0.32, m: 1.1 }, { k: "spin", d: 0.5, m: 1.6, fin: 1 }] },
  { name: "Iron Katana", dmg: 4, reach: 2.9, mine: 2.2, len: 1.35, trail: [0.85, 0.95, 1], combo: [{ k: "slash", d: 0.28, m: 1 }, { k: "back", d: 0.28, m: 1.1 }, { k: "cleave", d: 0.56, m: 2.2, fin: 1, reach: 0.7 }] },
];
const QUESTS = [
  null,
  { need: { madeira: 8, pedra: 6 }, text: "Bring Gorō 8 wood and 6 stone" },
  { text: "Talk to Gorō at the forge" },
  { need: { ferro: 10, carvao: 5 }, text: "Find 10 iron and 5 coal in the caves" },
  { text: "Iron Katana forged. The moon crystal grottoes open in the next chapter" },
];
const ITEM_NAME = { madeira: "Wood", pedra: "Stone", terra: "Dirt", ferro: "Iron", carvao: "Coal", lodo: "Slime" };
const ITEM_COLOR = { madeira: "#a0703e", pedra: "#8e8c96", terra: "#7a4a2a", ferro: "#d8a07a", carvao: "#2a2530", lodo: "#7ed06a" };
const S = { inv: { madeira: 0, pedra: 0, terra: 0, ferro: 0, carvao: 0, lodo: 0 }, weapon: 0, q: 0, time: 0.3, lvl: 1, xp: 0, hp: 5, maxHp: 5, mode: "quebrar", place: "terra" };
const xpNeed = () => 8 + S.lvl * 6;

// ---------------------------------------------------------------- renderer and scene
const canvas = $("game");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", preserveDrawingBuffer: DEBUG });
renderer.setPixelRatio(1);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.BasicShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.1, 260);
let RH = 300; // internal height in pixels: low on purpose, for the pixel look
function resize() {
  const w = innerWidth, h = innerHeight;
  RH = h < 500 ? 260 : 320;
  const rw = Math.round((RH * w) / h);
  renderer.setSize(rw, RH, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  $("rotate").hidden = !(matchMedia("(pointer:coarse)").matches && h > w);
}
addEventListener("resize", resize);

const atlasCanvas = makeAtlas();
const atlas = new THREE.CanvasTexture(atlasCanvas);
atlas.magFilter = THREE.NearestFilter; atlas.minFilter = THREE.NearestFilter; atlas.generateMipmaps = false; atlas.colorSpace = THREE.SRGBColorSpace;

// sky dome painted by a small shader, with the sun and moon discs
const skyU = { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, low: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color() }, night: { value: 0 } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(200, 24, 12), new THREE.ShaderMaterial({
  uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: "varying vec3 vd; void main(){ vd = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
  fragmentShader: `uniform vec3 top, mid, low, sunDir, sunCol; uniform float night; varying vec3 vd;
  void main(){ float y = vd.y; vec3 c = y > 0.15 ? mix(mid, top, smoothstep(0.15, 0.7, y)) : mix(low, mid, smoothstep(-0.05, 0.15, y));
    float s = dot(vd, sunDir); c += sunCol * smoothstep(0.9985, 0.9992, s) * 1.2 + sunCol * pow(max(s, 0.0), 24.0) * 0.25;
    float m = dot(vd, -sunDir); c += vec3(0.85, 0.9, 1.0) * smoothstep(0.9988, 0.9993, m) * night;
    c = floor(c * 40.0) / 40.0; gl_FragColor = vec4(c, 1.0); }`,
}));
sky.renderOrder = -1;
scene.add(sky);
const starGeo = new THREE.BufferGeometry();
{
  const a = [];
  for (let i = 0; i < 380; i++) { const u = Math.random() * 2 - 1, t = Math.random() * Math.PI * 2, y = Math.abs(u) * 0.9 + 0.1, r = Math.sqrt(1 - y * y); a.push(Math.cos(t) * r * 190, y * 190, Math.sin(t) * r * 190); }
  starGeo.setAttribute("position", new THREE.Float32BufferAttribute(a, 3));
}
const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: "#fff4dc", size: 1.4, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
scene.add(stars);
scene.fog = new THREE.Fog(0x9cc4f0, 36, 110);

const hemi = new THREE.HemisphereLight(0xbcd8ff, 0x5a4a3a, 1.2);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff4e0, 2.4);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 140 });
sun.shadow.bias = -0.0008;
sun.shadow.normalBias = 0.04;
scene.add(sun, sun.target);

// clouds made of flat boxes, drifting with the wind
const clouds = new THREE.Group();
const cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x8a96b0, transparent: true, opacity: 0.88, fog: false });
for (let i = 0; i < 16; i++) {
  const c = new THREE.Group();
  const n = 3 + Math.floor(Math.random() * 4);
  for (let k = 0; k < n; k++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(4 + Math.random() * 7, 1.6, 3 + Math.random() * 5), cloudMat);
    m.position.set(k * 3.2 - n * 1.6, Math.random() * 0.6, (Math.random() - 0.5) * 4);
    c.add(m);
  }
  c.position.set(Math.random() * 220 - 46, 58 + Math.random() * 8, Math.random() * 220 - 46);
  clouds.add(c);
}
scene.add(clouds);

// ---------------------------------------------------------------- the world
W.generate(1337);
const edits = new Map(); // every block the player changed, so a save is small
const { solidMat } = W.initMeshes(scene, atlas);
function setBlock(x, y, z, b) {
  if (!W.setBlock(x, y, z, b)) return false;
  edits.set(W.idx(x, y, z), b);
  return true;
}

// lantern halos and lights at night
const haloTex = (() => {
  const c = document.createElement("canvas"); c.width = c.height = 32;
  const g = c.getContext("2d"), gr = g.createRadialGradient(16, 16, 1, 16, 16, 16);
  gr.addColorStop(0, "rgba(255,230,160,1)"); gr.addColorStop(0.35, "rgba(255,180,80,.45)"); gr.addColorStop(1, "rgba(255,150,60,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; return t;
})();
const halos = W.lanterns.map(([x, y, z]) => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false }));
  s.position.set(x + 0.5, y + 0.5, z + 0.5); s.scale.set(3, 3, 1); scene.add(s); return s;
});
const lampPool = [0, 1, 2].map(() => { const l = new THREE.PointLight(0xffb060, 0, 11, 1.6); scene.add(l); return l; });
const playerLamp = new THREE.PointLight(0xffc888, 0, 9, 1.4);
scene.add(playerLamp);

// Gorō's forge: anvil, hearth fire and the smith
const Y0 = W.VILLAGE.y + 1;
const ANVIL = new THREE.Vector3(73.5, Y0, 59.6);
const anvil = makeAnvil();
anvil.position.copy(ANVIL); anvil.rotation.y = Math.PI / 2;
anvil.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
scene.add(anvil);
const HEARTH = new THREE.Vector3(75.5, Y0 + 2.2, 58.5);
const forgeLight = new THREE.PointLight(0xff8a30, 18, 12, 1.4);
forgeLight.position.copy(HEARTH);
scene.add(forgeLight);
const goro = makeGoro();
const SMITH = new THREE.Vector3(72.4, Y0, 60.4);
goro.position.copy(SMITH);
goro.rotation.y = Math.PI / 2;
scene.add(goro);

// ---------------------------------------------------------------- particles
function particleSystem(max, basic) {
  const mat = basic ? new THREE.MeshBasicMaterial({ fog: false }) : new THREE.MeshLambertMaterial();
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, max);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.count = 0;
  const P = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), pv = new THREE.Vector3(), col = new THREE.Color();
  for (let i = 0; i < max; i++) mesh.setColorAt(i, col.set(0xffffff));
  scene.add(mesh);
  return {
    add(o) { if (P.length >= max) P.shift(); P.push({ x: o.x, y: o.y, z: o.z, vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0, g: o.g ?? 14, life: o.life || 0.6, t: 0, s: o.s || 0.1, c: new THREE.Color(o.c || "#fff"), drag: o.drag ?? 1.5, floor: o.floor }); },
    update(dt) {
      let n = 0;
      for (let i = P.length - 1; i >= 0; i--) {
        const p = P[i];
        p.t += dt;
        if (p.t >= p.life) { P.splice(i, 1); continue; }
        p.vy -= p.g * dt;
        const k = Math.exp(-p.drag * dt);
        p.vx *= k; p.vz *= k;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        if (p.floor && W.solidAt(p.x, p.y, p.z)) { p.y = Math.floor(p.y) + 1.02; p.vy *= -0.3; p.vx *= 0.6; p.vz *= 0.6; }
      }
      for (const p of P) {
        const f = 1 - p.t / p.life;
        sc.setScalar(p.s * (0.4 + 0.6 * f));
        m.compose(pv.set(p.x, p.y, p.z), q, sc);
        mesh.setMatrixAt(n, m);
        mesh.setColorAt(n, p.c);
        n++;
      }
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
    clear() { P.length = 0; },
    get n() { return P.length; },
  };
}
const glow = particleSystem(500, true), dust = particleSystem(500, false);
function burst(x, y, z, n, cols, sp = 4, o = {}) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, e = Math.random() * 2 - 0.4;
    (o.solid ? dust : glow).add({ x, y, z, vx: Math.cos(a) * sp * (0.4 + Math.random()), vy: e * sp * 0.8 + (o.up || 0), vz: Math.sin(a) * sp * (0.4 + Math.random()), c: cols[i % cols.length], s: (o.s || 0.08) * (0.6 + Math.random() * 0.8), life: (o.life || 0.5) * (0.6 + Math.random() * 0.8), g: o.g ?? 12, floor: o.solid, drag: o.drag ?? 2 });
  }
}
const SPARK = ["#fff4bc", "#ffde5e", "#f5b92c", "#ff8a30"];

// sword trail: a ribbon between the hand and the tip over the last frames
const TRAIL_N = 14;
const trailGeo = new THREE.BufferGeometry();
trailGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(TRAIL_N * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage));
trailGeo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(TRAIL_N * 2 * 4), 4).setUsage(THREE.DynamicDrawUsage));
{
  const ix = [];
  for (let i = 0; i < TRAIL_N - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  trailGeo.setIndex(ix);
}
const trail = new THREE.Mesh(trailGeo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
trail.frustumCulled = false;
scene.add(trail);
const trailPts = [];
function updateTrail(dt, sample) {
  for (const p of trailPts) p.age += dt;
  while (trailPts.length && trailPts[0].age > 0.14) trailPts.shift();
  if (sample) { trailPts.push({ a: sample[0], b: sample[1], age: 0, c: sample[2] }); if (trailPts.length > TRAIL_N) trailPts.shift(); }
  const pos = trailGeo.attributes.position.array, col = trailGeo.attributes.color.array;
  const n = trailPts.length;
  for (let i = 0; i < TRAIL_N; i++) {
    const p = trailPts[Math.min(n - 1, Math.max(0, i - (TRAIL_N - n)))];
    for (let k = 0; k < 2; k++) {
      const o = (i * 2 + k) * 3, oc = (i * 2 + k) * 4;
      if (!p) { pos[o] = pos[o + 1] = pos[o + 2] = 0; col[oc + 3] = 0; continue; }
      const v = k ? p.b : p.a;
      pos[o] = v.x; pos[o + 1] = v.y; pos[o + 2] = v.z;
      const f = Math.max(0, 1 - p.age / 0.14) * (k ? 1 : 0.15);
      col[oc] = p.c[0] * f; col[oc + 1] = p.c[1] * f; col[oc + 2] = p.c[2] * f; col[oc + 3] = f;
    }
  }
  trailGeo.attributes.position.needsUpdate = true;
  trailGeo.attributes.color.needsUpdate = true;
  trail.visible = n > 1;
}

// ---------------------------------------------------------------- collision with blocks
function hitsBlocks(x, y, z, hw, h) {
  for (let by = Math.floor(y); by <= Math.floor(y + h - 0.001); by++)
    for (let bz = Math.floor(z - hw); bz <= Math.floor(z + hw - 0.001); bz++)
      for (let bx = Math.floor(x - hw); bx <= Math.floor(x + hw - 0.001); bx++)
        if (SOLID[W.get(bx, by, bz)]) return true;
  return false;
}
// moves a box (feet at p) and returns which axes were blocked
function moveBox(e, dt) {
  const p = e.p, v = e.v, hw = e.hw, h = e.h, out = { x: false, y: false, z: false, ground: false };
  const steps = Math.max(1, Math.ceil((Math.abs(v.x) + Math.abs(v.y) + Math.abs(v.z)) * dt / 0.35));
  const sdt = dt / steps;
  for (let s = 0; s < steps; s++) {
    for (const ax of ["x", "z", "y"]) {
      const old = p[ax];
      p[ax] += v[ax] * sdt;
      if (hitsBlocks(p.x, p.y, p.z, hw, h)) {
        if (ax === "y") { if (v.y < 0) { p.y = Math.floor(old + 0.0001) + 0.0001; if (hitsBlocks(p.x, p.y, p.z, hw, h)) p.y = old; out.ground = true; } else p.y = old; v.y = 0; out.y = true; }
        else { p[ax] = old; out[ax] = true; }
      }
    }
  }
  return out;
}

// ---------------------------------------------------------------- the player
const hero = makeTakeru();
hero.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
scene.add(hero);
const R = hero.userData;
let weaponMesh = null;
function equip() {
  if (weaponMesh) R.armR.hand.remove(weaponMesh);
  weaponMesh = makeWeapon(S.weapon);
  weaponMesh.rotation.x = Math.PI / 2;
  R.armR.hand.add(weaponMesh);
}
const player = {
  p: new THREE.Vector3(W.spawn.x, W.spawn.y, W.spawn.z), v: new THREE.Vector3(), hw: 0.3, h: 1.75, yaw: Math.PI, onGround: false, jumpBuf: 0, coyote: 0, airJumps: 1,
  inv: 0, hurtT: 0, dead: 0, act: null, combo: 0, comboT: 0, queued: false, dash: 0, dashDir: new THREE.Vector3(), dashCd: 0, dashHit: new Set(), stepT: 0, phase: 0, stepOff: 0, swim: false, landT: 0, wasAir: false,
};

// ---------------------------------------------------------------- camera
const cam = { yaw: Math.PI * 0.15, pitch: 0.32, dist: 4.6, target: new THREE.Vector3(), shake: 0, shakeT: 0, zoom: 0 };
const camDir = new THREE.Vector3();
function placeCamera(dt, snap) {
  const want = new THREE.Vector3(player.p.x, player.p.y + 1.55 + player.stepOff, player.p.z);
  // keep Takeru a little left of the centre, so the cross shows the way ahead
  const side = new THREE.Vector3(Math.cos(cam.yaw), 0, -Math.sin(cam.yaw)).multiplyScalar(0.55);
  want.add(side);
  if (snap) cam.target.copy(want); else cam.target.lerp(want, 1 - Math.exp(-dt * 14));
  const d = cam.dist - cam.zoom;
  camDir.set(Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch));
  // pull the camera in if a block stands between it and Takeru
  const hit = W.raycast(cam.target, camDir, d + 0.4);
  const dd = hit ? Math.max(0.6, hit.t - 0.3) : d;
  camera.position.copy(cam.target).addScaledVector(camDir, dd);
  if (cam.shakeT > 0) {
    cam.shakeT -= dt;
    const s = cam.shake * (cam.shakeT > 0 ? 1 : 0);
    camera.position.x += (Math.random() - 0.5) * s * 0.12; camera.position.y += (Math.random() - 0.5) * s * 0.12;
  }
  camera.lookAt(cam.target);
}
function shake(s, t) { cam.shake = Math.max(cam.shake * (cam.shakeT > 0 ? 1 : 0), s); cam.shakeT = Math.max(cam.shakeT, t); }

// ---------------------------------------------------------------- input
const keys = new Set();
const input = { x: 0, z: 0, jump: false, use: false };
const stick = { id: null, ox: 0, oy: 0, x: 0, y: 0 }, look = { id: null, x: 0, y: 0 };
let dialogOpen = false, paused = false, started = false, locked = false, mouseDrag = null;
addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  if (k === "escape" && started && !locked) { setPause(!paused); return; }
  if (e.repeat) return;
  keys.add(k);
  if (!started || paused) return;
  if (dialogOpen) { if (k === "enter" || k === " " || k === "e" || k === "f") { dialogNext(); e.preventDefault(); } return; }
  if (k === " ") { player.jumpBuf = 0.14; e.preventDefault(); }
  if (k === "j") attack();
  if (k === "shift" || k === "k") dash();
  if (k === "e" || k === "f") talk();
  if (k === "q") toggleMode();
  if (k === "1" || k === "2" || k === "3") { S.place = ["terra", "pedra", "madeira"][+k - 1]; S.mode = "colocar"; hud(); }
});
addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
addEventListener("blur", () => keys.clear());
canvas.addEventListener("contextmenu", (e) => e.preventDefault());
document.addEventListener("pointerlockchange", () => { locked = document.pointerLockElement === canvas; if (!locked && started && !paused && !dialogOpen && matchMedia("(pointer:fine)").matches) setPause(true); });
canvas.addEventListener("pointerdown", (e) => {
  if (!started || paused) return;
  initAudio();
  if (e.pointerType === "mouse") {
    if (!locked && canvas.requestPointerLock && !DEBUG) { try { const r = canvas.requestPointerLock(); r?.catch?.(() => {}); } catch {} }
    if (dialogOpen) { dialogNext(); return; }
    if (clickGoro(e)) return;
    mouseDrag = { x: e.clientX, y: e.clientY, b: e.button };
    if (e.button === 0) attack();
    else if (e.button === 2) { input.use = true; useTap(); }
    return;
  }
  // touch: left side walks, right side looks around
  canvas.setPointerCapture?.(e.pointerId);
  if (e.clientX < innerWidth * 0.42 && stick.id === null) {
    Object.assign(stick, { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 });
    const s = $("stick"); s.hidden = false; s.style.left = e.clientX + "px"; s.style.top = e.clientY + "px"; $("knob").style.transform = "";
  } else if (look.id === null) {
    if (clickGoro(e)) return;
    Object.assign(look, { id: e.pointerId, x: e.clientX, y: e.clientY });
  }
});
canvas.addEventListener("pointermove", (e) => {
  if (e.pointerType === "mouse") {
    if (locked) turnCam(e.movementX, e.movementY, 0.0024);
    else if (mouseDrag) { turnCam(e.clientX - mouseDrag.x, e.clientY - mouseDrag.y, 0.005); mouseDrag.x = e.clientX; mouseDrag.y = e.clientY; }
    return;
  }
  if (e.pointerId === stick.id) {
    let dx = e.clientX - stick.ox, dy = e.clientY - stick.oy;
    const l = Math.hypot(dx, dy), m = 50;
    if (l > m) { dx *= m / l; dy *= m / l; }
    stick.x = dx / m; stick.y = dy / m;
    $("knob").style.transform = `translate(${dx}px,${dy}px)`;
  } else if (e.pointerId === look.id) {
    turnCam(e.clientX - look.x, e.clientY - look.y, 0.0075);
    look.x = e.clientX; look.y = e.clientY;
  }
});
function endPointer(e) {
  if (e.pointerType === "mouse") { if (mouseDrag?.b === 2) input.use = false; mouseDrag = null; return; }
  if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; $("stick").hidden = true; }
  if (e.pointerId === look.id) look.id = null;
}
canvas.addEventListener("pointerup", endPointer);
canvas.addEventListener("pointercancel", endPointer);
function turnCam(dx, dy, k) {
  cam.yaw -= dx * k;
  cam.pitch = clamp(cam.pitch + dy * k, -0.55, 1.2);
}
function holdBtn(id, on, off) {
  const b = $(id);
  b.addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); initAudio(); b.classList.add("on"); on(); });
  for (const ev of ["pointerup", "pointercancel", "pointerleave"]) b.addEventListener(ev, (e) => { e.preventDefault(); b.classList.remove("on"); off?.(); });
}
holdBtn("bj", () => { input.jump = true; player.jumpBuf = 0.14; }, () => { input.jump = false; });
holdBtn("ba", () => { if (dialogOpen) dialogNext(); else attack(); });
holdBtn("bu", () => { input.use = true; useTap(); }, () => { input.use = false; });
holdBtn("skill", () => dash());
holdBtn("talk", () => talk());

// ---------------------------------------------------------------- aiming at blocks
const ray = new THREE.Raycaster();
const aimNdc = new THREE.Vector2(0, 0);
let target = null; // block under the cross, if Takeru can reach it
const hiBox = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.01, 1.01, 1.01)), new THREE.LineBasicMaterial({ color: 0xfff4dc, transparent: true, opacity: 0.8, fog: false }));
hiBox.visible = false;
scene.add(hiBox);
const crack = new THREE.Mesh(new THREE.BoxGeometry(1.015, 1.015, 1.015), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthWrite: false, fog: false }));
crack.visible = false;
scene.add(crack);
const ghost = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xf5b92c, transparent: true, opacity: 0.22, depthWrite: false }));
ghost.visible = false;
scene.add(ghost);
const REACH = 4.6;
function aim() {
  ray.setFromCamera(aimNdc, camera);
  const o = ray.ray.origin, d = ray.ray.direction;
  const hit = W.raycast(o, d, cam.dist + REACH + 1);
  target = null;
  if (hit && hit.b !== BEDROCK) {
    const cx = hit.x + 0.5, cy = hit.y + 0.5, cz = hit.z + 0.5;
    const dd = Math.hypot(cx - player.p.x, cy - (player.p.y + 1), cz - player.p.z);
    if (dd < REACH) target = hit;
  }
  hiBox.visible = !!target && !dialogOpen;
  if (target) hiBox.position.set(target.x + 0.5, target.y + 0.5, target.z + 0.5);
  ghost.visible = false;
  if (target && S.mode === "colocar") {
    const [gx, gy, gz] = placeSpot(target);
    if (canPlace(gx, gy, gz)) { ghost.visible = true; ghost.position.set(gx + 0.5, gy + 0.5, gz + 0.5); }
  }
}
// a flower or tall grass is replaced by the block; otherwise the block goes on the face you aim at
const placeSpot = (t) => (PLANT[t.b] ? [t.x, t.y, t.z] : [t.x + t.n[0], t.y + t.n[1], t.z + t.n[2]]);
function canPlace(x, y, z) {
  const b = W.get(x, y, z);
  if (!(b === AIR || b === WATER || PLANT[b])) return false;
  const boxHits = (e, hw, h) => x + 1 > e.x - hw && x < e.x + hw && z + 1 > e.z - hw && z < e.z + hw && y + 1 > e.y && y < e.y + h;
  if (boxHits(player.p, player.hw, player.h)) return false;
  for (const en of enemies) if (boxHits(en.p, en.hw, en.h)) return false;
  return Math.hypot(x + 0.5 - SMITH.x, z + 0.5 - SMITH.z) > 1;
}
const inForge = (x, y, z) => x >= W.FORGE.x0 - 1 && x <= W.FORGE.x1 + 1 && z >= W.FORGE.z0 - 1 && z <= W.FORGE.z1 + 1 && y >= W.VILLAGE.y - 3;
let mining = null;
function useTap() {
  if (!started || dialogOpen || player.dead) return;
  if (S.mode === "colocar") place();
}
function place() {
  if (!target) return;
  if (S.inv[S.place] <= 0) { toast(`No ${ITEM_NAME[S.place].toLowerCase()} left. Pick a material in your bag.`); return; }
  const [x, y, z] = placeSpot(target);
  if (!canPlace(x, y, z)) { toast("No room there."); return; }
  if (setBlock(x, y, z, PLACE[S.place])) { S.inv[S.place]--; SFX.place(); hud(); swingArm = 0.25; }
}
function updateMining(dt) {
  const holding = input.use || (mouseDrag?.b === 2) || keys.has("r");
  if (S.mode !== "quebrar" || !holding || !target || dialogOpen || player.act || player.dead) { mining = null; crack.visible = false; return; }
  if (inForge(target.x, target.y, target.z) && !PLANT[target.b]) { if (!mining?.warned) toast("That is Gorō's forge. Better not break it."); mining = { warned: true, x: -1 }; return; }
  if (!mining || mining.x !== target.x || mining.y !== target.y || mining.z !== target.z) mining = { x: target.x, y: target.y, z: target.z, t: 0, s: 0 };
  if (target.b === IRON && S.weapon < 1) { if (!mining.warned) toast("The twig can't break iron. Forge a bokken with Gorō first."); mining.warned = true; return; }
  const need = (HARD[target.b] ?? 0.6) / WEAPONS[S.weapon].mine;
  mining.t += dt;
  mining.s -= dt;
  swingArm = Math.max(swingArm, 0.12);
  player.yaw = lerpAngle(player.yaw, Math.atan2(target.x + 0.5 - player.p.x, target.z + 0.5 - player.p.z), 1 - Math.exp(-dt * 16));
  if (mining.s <= 0) {
    mining.s = 0.22;
    SFX.dig(MAT[target.b]);
    const c = blockColor(target.b);
    burst(target.x + 0.5 + target.n[0] * 0.52, target.y + 0.5 + target.n[1] * 0.52, target.z + 0.5 + target.n[2] * 0.52, 4, [c], 2.4, { solid: true, s: 0.09, life: 0.5 });
  }
  crack.visible = true;
  crack.position.copy(hiBox.position);
  crack.material.opacity = clamp(mining.t / need, 0, 1) * 0.55;
  if (mining.t >= need) breakBlock(target.x, target.y, target.z, target.b);
}
function breakBlock(x, y, z, b) {
  setBlock(x, y, z, AIR);
  SFX.brk(MAT[b]);
  const c = blockColor(b);
  burst(x + 0.5, y + 0.5, z + 0.5, 14, [c, c, "#ffffff"], 3.4, { solid: true, s: 0.12, life: 0.8, up: 2 });
  if (b === LEAF || b === SAKURA) for (let i = 0; i < 6; i++) dust.add({ x: x + Math.random(), y: y + Math.random(), z: z + Math.random(), vx: (Math.random() - 0.5) * 2, vy: 0.5, vz: (Math.random() - 0.5) * 2, g: 1.5, drag: 1, c: b === SAKURA ? "#f6bcd2" : "#62a04e", s: 0.08, life: 2.2 });
  const kind = DROP[b];
  if (kind) spawnDrop(kind, x + 0.5, y + 0.4, z + 0.5);
  mining = null;
  crack.visible = false;
  shake(0.6, 0.08);
}
const colCache = {};
function blockColor(b) {
  if (colCache[b]) return colCache[b];
  const t = FACES[b] ? FACES[b][1] : 3, g = atlasCanvas.getContext("2d"), d = g.getImageData((t % COLS) * TS + 4, Math.floor(t / COLS) * TS + 8, 1, 1).data;
  return (colCache[b] = `rgb(${d[0]},${d[1]},${d[2]})`);
}
function lerpAngle(a, b, t) { return a + angDiff(a, b) * t; }
function clickGoro(e) {
  const r = canvas.getBoundingClientRect();
  const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  if (!ray.intersectObject(goro, true).length) return false;
  if (player.p.distanceTo(SMITH) < 7) talk(7); else toast("Walk closer to Gorō to talk to him.");
  return true;
}

// ---------------------------------------------------------------- drops
const drops = [];
function spawnDrop(kind, x, y, z, n = 1) {
  for (let i = 0; i < n; i++) {
    const m = makeDrop(ITEM_COLOR[kind]);
    scene.add(m);
    drops.push({ kind, mesh: m, p: new THREE.Vector3(x, y, z), v: new THREE.Vector3((Math.random() - 0.5) * 3, 4 + Math.random() * 2, (Math.random() - 0.5) * 3), hw: 0.13, h: 0.26, t: 0 });
  }
}
function updateDrops(dt) {
  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i];
    d.t += dt;
    const to = new THREE.Vector3(player.p.x - d.p.x, player.p.y + 0.8 - d.p.y, player.p.z - d.p.z), dist = to.length();
    if (dist < 2.6 && d.t > 0.35 && !player.dead) { d.v.addScaledVector(to.normalize(), dt * 40); d.v.multiplyScalar(Math.exp(-dt * 4)); d.p.addScaledVector(d.v, dt); }
    else { d.v.y -= 20 * dt; d.v.x *= Math.exp(-dt * 2); d.v.z *= Math.exp(-dt * 2); const o = moveBox(d, dt); if (o.ground) { d.v.x *= 0.8; d.v.z *= 0.8; } }
    d.mesh.position.set(d.p.x, d.p.y + 0.15 + Math.sin(d.t * 3) * 0.06, d.p.z);
    d.mesh.rotation.y = d.t * 2;
    if (dist < 0.9 && d.t > 0.35) {
      S.inv[d.kind]++;
      SFX.pick();
      scene.remove(d.mesh);
      drops.splice(i, 1);
      hud();
    } else if (d.t > 120) { scene.remove(d.mesh); drops.splice(i, 1); }
  }
}

// ---------------------------------------------------------------- slimes
const enemies = [];
function spawnEnemy(x, y, z, tier = 1) {
  const g = makeSlime(tier), sc = tier === 2 ? 1.25 : 1;
  g.scale.setScalar(sc * 0.9);
  scene.add(g);
  const e = { g, tier, p: new THREE.Vector3(x, y, z), v: new THREE.Vector3(), hw: 0.38 * sc, h: 0.8 * sc, hp: tier === 2 ? 7 : 3, max: tier === 2 ? 7 : 3, hopT: 0.5 + Math.random(), squash: 0, flash: 0, onGround: false, pre: 0, seed: Math.random() * 10, hitBy: -1, yaw: 0 };
  enemies.push(e);
  return e;
}
function underground(p) {
  const x = Math.floor(p.x), z = Math.floor(p.z);
  if (x < 0 || z < 0 || x >= W.SX || z >= W.SZ) return false;
  return p.y + 1.6 < W.height[z * W.SX + x] - 1;
}
let spawnT = 3;
function spawner(dt) {
  spawnT -= dt;
  for (let i = enemies.length - 1; i >= 0; i--) if (enemies[i].p.distanceTo(player.p) > 46) killQuiet(enemies[i]);
  if (spawnT > 0) return;
  spawnT = 2.2 + Math.random() * 2;
  const deep = underground(player.p), night = env.night > 0.5;
  const max = deep ? 6 : night ? 7 : 4;
  if (enemies.length >= max) return;
  for (let a = 0; a < 24; a++) {
    const ang = Math.random() * Math.PI * 2, r = 9 + Math.random() * 10;
    const x = Math.floor(player.p.x + Math.cos(ang) * r), z = Math.floor(player.p.z + Math.sin(ang) * r);
    if (x < 2 || z < 2 || x >= W.SX - 2 || z >= W.SZ - 2) continue;
    if (Math.hypot(x - W.VILLAGE.x, z - W.VILLAGE.z) < 17) continue;
    if (deep) {
      for (let y = Math.floor(player.p.y) + 4; y > Math.floor(player.p.y) - 6; y--) {
        if (y > 2 && !SOLID[W.get(x, y, z)] && !SOLID[W.get(x, y + 1, z)] && SOLID[W.get(x, y - 1, z)] && W.get(x, y, z) !== WATER) { spawnEnemy(x + 0.5, y, z + 0.5, Math.random() < 0.65 ? 2 : 1); return; }
      }
    } else {
      const y = W.surfaceY(x, z);
      if (W.get(x, y, z) === WATER || W.get(x, y - 1, z) === WATER || y > W.height[z * W.SX + x] + 1) continue;
      spawnEnemy(x + 0.5, y, z + 0.5, night && Math.random() < 0.3 ? 2 : 1);
      return;
    }
  }
}
function killQuiet(e) { scene.remove(e.g); enemies.splice(enemies.indexOf(e), 1); }
function updateEnemies(dt) {
  for (const e of enemies.slice()) {
    const to = new THREE.Vector3(player.p.x - e.p.x, 0, player.p.z - e.p.z), dist = to.length();
    e.v.y -= 22 * dt;
    if (e.onGround) {
      e.v.x *= Math.exp(-dt * 10); e.v.z *= Math.exp(-dt * 10);
      e.hopT -= dt;
      if (e.hopT < 0.18 && e.pre === 0) e.pre = 0.18;
      if (e.hopT <= 0) {
        const chase = dist < 15 && !player.dead;
        const ang = chase ? Math.atan2(to.x, to.z) + (Math.random() - 0.5) * 0.4 : Math.random() * Math.PI * 2;
        const sp = (e.tier === 2 ? 3.9 : 3.2) * (chase ? 1 : 0.6);
        e.v.set(Math.sin(ang) * sp, e.tier === 2 ? 7.4 : 6.6, Math.cos(ang) * sp);
        e.yaw = ang;
        e.hopT = (chase ? 0.7 : 1.4) + Math.random() * 0.8;
        e.pre = 0;
        SFX.hop(clamp(1 - dist / 18, 0, 1) * 0.6);
      }
    }
    const was = e.onGround;
    const o = moveBox(e, dt);
    e.onGround = o.ground;
    if (!was && e.onGround) e.squash = 0.35;
    if (W.get(Math.floor(e.p.x), Math.floor(e.p.y + 0.2), Math.floor(e.p.z)) === WATER) { e.v.y = Math.max(e.v.y, 2); }
    if (e.p.y < -5) { killQuiet(e); continue; }
    // looks
    e.squash = Math.max(0, e.squash - dt * 2.2);
    e.pre = Math.max(0, e.pre - dt);
    e.flash = Math.max(0, e.flash - dt);
    const sq = e.squash > 0 ? Math.sin((e.squash / 0.35) * Math.PI) * 0.35 : e.pre > 0 ? (1 - e.pre / 0.18) * 0.25 : 0;
    const air = e.onGround ? 0 : clamp(e.v.y / 10, -0.2, 0.25);
    const wob = Math.sin(clock * 6 + e.seed) * 0.03;
    e.g.userData.body.scale.set(1 + sq + wob - air * 0.5, 1 - sq - wob + air, 1 + sq + wob - air * 0.5);
    e.g.position.copy(e.p);
    e.g.rotation.y = lerpAngle(e.g.rotation.y, dist < 15 ? Math.atan2(to.x, to.z) : e.yaw, 1 - Math.exp(-dt * 6));
    const m = e.g.userData.flash;
    m.emissive.set(e.flash > 0 ? 0xffffff : e.tier === 2 ? 0x7a3e1e : 0x2e7a2a);
    m.emissiveIntensity = e.flash > 0 ? 1 : 0.25;
    // touching Takeru hurts
    const dy = player.p.y - e.p.y;
    if (dist < e.hw + 0.45 && dy > -0.6 && dy < e.h) hurtPlayer(e.tier === 2 ? 2 : 1, e.p);
  }
}
function damageEnemy(e, dmg, from, big) {
  e.hp -= dmg;
  e.flash = 0.1;
  const away = new THREE.Vector3(e.p.x - from.x, 0, e.p.z - from.z).normalize();
  // light hits nudge the slime so the combo can follow; the finisher sends it flying
  e.v.set(away.x * (big ? 9 : 2.6), big ? 6 : 2.4, away.z * (big ? 9 : 2.6));
  e.onGround = false;
  const c = new THREE.Vector3(e.p.x, e.p.y + e.h * 0.6, e.p.z);
  burst(c.x, c.y, c.z, big ? 18 : 10, e.tier === 2 ? ["#ffd2a0", "#e8a060", "#fff"] : ["#d8ffc0", "#8ee070", "#fff"], big ? 6 : 4, { s: 0.09, life: 0.4 });
  burst(c.x, c.y, c.z, big ? 10 : 5, SPARK, 7, { s: 0.06, life: 0.25, g: 4 });
  floatText(c, Math.round(dmg * 10) / 10, big ? "big" : "");
  SFX.impact(S.weapon === 2 ? "metal" : "wood");
  if (e.hp <= 0) {
    SFX.kill();
    burst(c.x, c.y, c.z, 26, e.tier === 2 ? ["#c8783a", "#e8a060", "#7a3e1e"] : ["#5fc24a", "#8ee070", "#2e7a2a"], 5, { solid: true, s: 0.14, life: 0.9, up: 3 });
    spawnDrop("lodo", e.p.x, e.p.y + 0.4, e.p.z, e.tier === 2 ? 2 : 1);
    if (e.tier === 2 && Math.random() < 0.5) spawnDrop("ferro", e.p.x, e.p.y + 0.4, e.p.z);
    killQuiet(e);
    gainXp(e.tier === 2 ? 9 : 4);
  }
}

// ---------------------------------------------------------------- combat
let stop = 0, swingArm = 0, cineT = 0;
const chest = () => new THREE.Vector3(player.p.x, player.p.y + 1, player.p.z);
function attack() {
  if (!started || paused || dialogOpen || player.dead || forging > 0) return;
  initAudio();
  if (player.act) { if (player.act.t > player.act.d * 0.38) player.queued = true; return; }
  startStep(player.comboT > 0 ? player.combo : 0);
}
function startStep(i) {
  const W0 = WEAPONS[S.weapon], step = W0.combo[i % W0.combo.length];
  player.combo = (i + 1) % W0.combo.length;
  player.act = { ...step, i, t: 0, hit: new Set() };
  player.queued = false;
  // turn toward the closest slime in front, or where the camera looks
  const fwd = Math.atan2(-Math.sin(cam.yaw), -Math.cos(cam.yaw));
  let best = null, bd = 1e9;
  for (const e of enemies) {
    const dx = e.p.x - player.p.x, dz = e.p.z - player.p.z, d = Math.hypot(dx, dz);
    if (Math.abs(e.p.y - player.p.y) > 2.2) continue;
    // in front of the camera, or very close on any side
    const ok = (d < W0.reach + 1.6 && Math.abs(angDiff(fwd, Math.atan2(dx, dz))) < 1.3) || d < W0.reach + 0.6;
    if (ok && d < bd) { bd = d; best = e; }
  }
  player.yaw = best ? Math.atan2(best.p.x - player.p.x, best.p.z - player.p.z) : fwd;
  if (best && bd > 1.3 && player.onGround) { const k = Math.min(7, 2.5 + (bd - 1.3) * 3); player.v.x += Math.sin(player.yaw) * k; player.v.z += Math.cos(player.yaw) * k; }
  SFX.swing(i, S.weapon === 2);
  if (step.fin) { cineT = 0.6; $("cine").classList.add("on"); if (step.k === "cleave" && player.onGround) player.v.y = 4.5; }
}
function strikeHits() {
  const A = player.act, W0 = WEAPONS[S.weapon];
  const reach = W0.reach + (A.reach || 0), arc = A.k === "spin" ? Math.PI : A.k === "cleave" ? 0.85 : 1.15;
  const c = chest();
  let any = false;
  for (const e of enemies.slice()) {
    if (A.hit.has(e)) continue;
    const dx = e.p.x - c.x, dz = e.p.z - c.z, d = Math.hypot(dx, dz), dy = e.p.y + e.h / 2 - c.y;
    if (d > reach + e.hw || Math.abs(dy) > 1.6) continue;
    if (d > 0.5 && Math.abs(angDiff(player.yaw, Math.atan2(dx, dz))) > arc) continue;
    A.hit.add(e);
    any = true;
    damageEnemy(e, W0.dmg * A.m * (1 + 0.15 * (S.lvl - 1)), player.p, !!A.fin);
  }
  // the blade also clears tall grass and flowers in front
  const fx = Math.round(player.p.x + Math.sin(player.yaw) * 1.2 - 0.5), fz = Math.round(player.p.z + Math.cos(player.yaw) * 1.2 - 0.5), fy = Math.floor(player.p.y);
  for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) if (PLANT[W.get(fx + a, fy, fz + b)]) breakBlock(fx + a, fy, fz + b, W.get(fx + a, fy, fz + b));
  if (any) {
    stop = A.fin ? 0.13 : 0.055;
    shake(A.fin ? 2.6 : 1, A.fin ? 0.25 : 0.1);
    if (A.fin) { $("flash").style.transition = "none"; $("flash").style.opacity = "0.55"; requestAnimationFrame(() => { $("flash").style.transition = "opacity .25s"; $("flash").style.opacity = "0"; }); if (S.weapon === 2) SFX.finisher(true); else SFX.finisher(false); }
  }
}
function updateAttack(dt) {
  player.comboT = Math.max(0, player.comboT - dt);
  const A = player.act;
  if (!A) return null;
  const before = A.t / A.d;
  A.t += dt;
  const u = A.t / A.d;
  const hitAt = A.k === "cleave" ? 0.5 : A.k === "spin" ? 0.42 : 0.4;
  if (before < hitAt && u >= hitAt) strikeHits();
  if (A.k === "spin" && u > 0.3 && u < 0.75) strikeHits();
  if (u >= 1) {
    player.act = null;
    player.comboT = 0.5;
    if (player.queued) startStep(player.combo);
    else if (player.combo === 0) player.comboT = 0;
  }
  return u;
}
function dash() {
  if (!started || paused || dialogOpen || player.dead || player.dashCd > 0 || forging > 0) return;
  initAudio();
  const d = moveDir();
  if (d.lengthSq() < 0.01) d.set(Math.sin(player.yaw), 0, Math.cos(player.yaw));
  player.dashDir.copy(d.normalize());
  player.yaw = Math.atan2(d.x, d.z);
  player.dash = 0.2;
  player.dashCd = 0.75;
  player.inv = Math.max(player.inv, 0.32);
  player.dashHit.clear();
  player.act = null;
  SFX.dash();
  if (S.weapon === 2) { SFX.swing(2, true); cineT = 0.3; $("cine").classList.add("on"); }
  burst(player.p.x, player.p.y + 0.1, player.p.z, 10, ["#d8d0c0", "#a89880"], 2.5, { solid: true, s: 0.1, life: 0.5, up: 1 });
}
function updateDash(dt) {
  player.dashCd = Math.max(0, player.dashCd - dt);
  if (player.dash <= 0) return;
  player.dash -= dt;
  player.v.x = player.dashDir.x * 15; player.v.z = player.dashDir.z * 15;
  player.v.y = Math.max(player.v.y, 0);
  if (Math.random() < 0.7) dust.add({ x: player.p.x, y: player.p.y + 0.1, z: player.p.z, vy: 1, c: "#c8b8a0", s: 0.12, life: 0.4, g: 2 });
  if (S.weapon === 2) {
    // Dash Strike: the katana cuts everything Takeru runs through
    for (const e of enemies.slice()) {
      if (player.dashHit.has(e)) continue;
      if (Math.hypot(e.p.x - player.p.x, e.p.z - player.p.z) < 1.5 + e.hw && Math.abs(e.p.y - player.p.y) < 1.4) {
        player.dashHit.add(e);
        damageEnemy(e, WEAPONS[2].dmg * 1.8 * (1 + 0.15 * (S.lvl - 1)), player.p, true);
        stop = 0.08; shake(2, 0.2);
      }
    }
  }
  if (player.dash <= 0) { player.v.x *= 0.3; player.v.z *= 0.3; }
}

// ---------------------------------------------------------------- health and levels
function gainXp(n) {
  S.xp += n;
  while (S.xp >= xpNeed()) {
    S.xp -= xpNeed();
    S.lvl++;
    S.maxHp++;
    S.hp = S.maxHp;
    burst(player.p.x, player.p.y + 1, player.p.z, 40, ["#fff4bc", "#ffde5e", "#f5b92c", "#ffffff"], 5, { s: 0.1, life: 1, g: -3, up: 2 });
    SFX.level();
    toast(`Level ${S.lvl}! Max health ${S.maxHp} and stronger strikes`);
  }
  hud();
}
function hurtPlayer(dmg, from) {
  if (player.inv > 0 || player.dead || forging > 0 || dialogOpen) return;
  S.hp -= dmg;
  player.inv = 1;
  player.hurtT = 0.25;
  const away = new THREE.Vector3(player.p.x - from.x, 0, player.p.z - from.z).normalize();
  player.v.set(away.x * 7, 5.5, away.z * 7);
  player.act = null;
  shake(2.2, 0.22);
  SFX.hurt();
  floatText(chest().add(new THREE.Vector3(0, 0.8, 0)), "-" + dmg, "hurt");
  if (S.hp <= 0) {
    S.hp = 0;
    player.dead = 2;
    burst(player.p.x, player.p.y + 1, player.p.z, 30, ["#ffffff", "#c8c0d0", "#8a7a90"], 4, { solid: true, s: 0.14, life: 1.2 });
    hero.visible = false;
    toast("Takeru fell. He wakes up back in the village.");
    $("fade").style.opacity = "1";
  }
  hud();
}
function respawn() {
  player.dead = 0;
  S.hp = S.maxHp;
  player.p.set(W.spawn.x, W.spawn.y, W.spawn.z);
  player.v.set(0, 0, 0);
  hero.visible = true;
  $("fade").style.opacity = "0";
  placeCamera(0, true);
  hud();
}

// floating damage numbers
const floats = [];
function floatText(pos, text, cls) {
  const el = document.createElement("div");
  el.className = "dmg " + (cls || "");
  el.textContent = text;
  document.body.appendChild(el);
  floats.push({ el, p: pos.clone(), t: 0, vx: (Math.random() - 0.5) * 0.8 });
}
function updateFloats(dt) {
  const v = new THREE.Vector3();
  for (let i = floats.length - 1; i >= 0; i--) {
    const f = floats[i];
    f.t += dt;
    f.p.y += dt * 1.4; f.p.x += f.vx * dt;
    v.copy(f.p).project(camera);
    if (f.t > 0.9 || v.z > 1) { f.el.remove(); floats.splice(i, 1); continue; }
    f.el.style.left = ((v.x + 1) / 2) * innerWidth + "px";
    f.el.style.top = ((1 - v.y) / 2) * innerHeight + "px";
    f.el.style.opacity = String(clamp(1.6 - f.t * 1.8, 0, 1));
  }
}

// ---------------------------------------------------------------- moving Takeru
function moveDir() {
  let ix = 0, iz = 0;
  if (keys.has("w") || keys.has("arrowup")) iz += 1;
  if (keys.has("s") || keys.has("arrowdown")) iz -= 1;
  if (keys.has("a")) ix -= 1;
  if (keys.has("d")) ix += 1;
  ix += stick.x; iz -= stick.y;
  const l = Math.hypot(ix, iz);
  if (l > 1) { ix /= l; iz /= l; }
  const fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw), rx = Math.cos(cam.yaw), rz = -Math.sin(cam.yaw);
  return new THREE.Vector3(fx * iz + rx * ix, 0, fz * iz + rz * ix);
}
function updatePlayer(dt) {
  if (keys.has("arrowleft")) cam.yaw += dt * 2.2;
  if (keys.has("arrowright")) cam.yaw -= dt * 2.2;
  player.inv = Math.max(0, player.inv - dt);
  player.hurtT = Math.max(0, player.hurtT - dt);
  if (player.dead) { player.dead -= dt; if (player.dead <= 0) respawn(); return; }
  const locked = dialogOpen || forging > 0;
  const m = locked ? new THREE.Vector3() : moveDir();
  const inWater = W.get(Math.floor(player.p.x), Math.floor(player.p.y + 0.5), Math.floor(player.p.z)) === WATER;
  player.swim = inWater;
  const attacking = !!player.act;
  const speed = (inWater ? 3 : 5.6) * (attacking ? 0.35 : 1);
  if (player.dash <= 0 && player.hurtT <= 0) {
    const k = 1 - Math.exp(-dt * (player.onGround ? 14 : 4));
    player.v.x = lerp(player.v.x, m.x * speed, k);
    player.v.z = lerp(player.v.z, m.z * speed, k);
  }
  if (m.lengthSq() > 0.01 && !attacking && player.dash <= 0) player.yaw = lerpAngle(player.yaw, Math.atan2(m.x, m.z), 1 - Math.exp(-dt * 12));
  // jumping, with a second jump in the air
  player.jumpBuf -= dt;
  player.coyote = player.onGround ? 0.1 : player.coyote - dt;
  if (player.jumpBuf > 0 && !locked) {
    if (inWater) { player.v.y = 5; player.jumpBuf = 0; }
    else if (player.coyote > 0) { player.v.y = 8.6; player.jumpBuf = 0; player.coyote = 0; SFX.jump(); dustRing(6); }
    else if (player.airJumps > 0) { player.v.y = 7.6; player.airJumps--; player.jumpBuf = 0; SFX.airJump(); burst(player.p.x, player.p.y, player.p.z, 8, ["#fff4dc", "#d8d0c0"], 2.5, { s: 0.08, life: 0.35, g: 3 }); }
  }
  if (inWater) { player.v.y = Math.max(player.v.y - 8 * dt, -2.5); if (input.jump || keys.has(" ")) player.v.y = Math.min(player.v.y + 22 * dt, 3.5); }
  else player.v.y -= (player.v.y < 0 ? 30 : 24) * dt;
  player.v.y = Math.max(player.v.y, -30);
  const vy = player.v.y;
  const o = moveBox(player, dt);
  // step up one block when walking into a ledge
  if ((o.x || o.z) && (player.onGround || inWater) && m.lengthSq() > 0.01) {
    const nx = player.p.x + m.x * 0.12, nz = player.p.z + m.z * 0.12;
    if (hitsBlocks(nx, player.p.y, nz, player.hw, player.h) && !hitsBlocks(nx, player.p.y + 1.02, nz, player.hw, player.h) && !hitsBlocks(player.p.x, player.p.y + 1.02, player.p.z, player.hw, player.h)) {
      player.p.y += 1.02; player.stepOff -= 1.02; player.p.x = nx; player.p.z = nz;
    }
  }
  const was = player.onGround;
  player.onGround = o.ground;
  if (player.onGround) player.airJumps = 1;
  if (!was && player.onGround && vy < -6) { SFX.land(matUnder()); player.landT = clamp(-vy / 30, 0.1, 0.5); dustRing(clamp(-vy / 2, 4, 14)); if (vy < -16) shake(1.2, 0.12); }
  player.stepOff = player.stepOff * Math.exp(-dt * 14);
  if (Math.abs(player.stepOff) < 0.01) player.stepOff = 0;
  // footsteps
  const hs = Math.hypot(player.v.x, player.v.z);
  if (player.onGround && hs > 1) { player.stepT -= dt * hs / 5.6; if (player.stepT <= 0) { player.stepT = 0.36; SFX.step(matUnder()); if (Math.random() < 0.5) dust.add({ x: player.p.x, y: player.p.y + 0.05, z: player.p.z, vy: 0.6, c: blockColor(W.get(Math.floor(player.p.x), Math.floor(player.p.y - 0.1), Math.floor(player.p.z)) || GRASS), s: 0.08, life: 0.4, g: 1 }); } }
  if (player.p.y < -8) respawn();
  // keep inside the valley
  player.p.x = clamp(player.p.x, 1, W.SX - 1); player.p.z = clamp(player.p.z, 1, W.SZ - 1);
}
function matUnder() { return MAT[W.get(Math.floor(player.p.x), Math.floor(player.p.y - 0.1), Math.floor(player.p.z))] || 0; }
function dustRing(n) {
  const c = blockColor(W.get(Math.floor(player.p.x), Math.floor(player.p.y - 0.1), Math.floor(player.p.z)) || GRASS);
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; dust.add({ x: player.p.x, y: player.p.y + 0.05, z: player.p.z, vx: Math.cos(a) * 2.4, vy: 0.6, vz: Math.sin(a) * 2.4, c, s: 0.1, life: 0.45, g: 1, drag: 4 }); }
}

// ---------------------------------------------------------------- animation of Takeru
const KEY = {
  slash: [{ x: -1.45, y: -1.35, t: -0.6, h: 1.45 }, { x: -1.35, y: 1.25, t: 0.65, h: 1.55 }],
  back: [{ x: -1.55, y: 1.25, t: 0.6, h: 1.45 }, { x: -1.3, y: -1.35, t: -0.65, h: 1.55 }],
  spin: [{ x: -1.5, y: -1.45, t: -0.5, h: 1.5 }, { x: -1.5, y: -1.45, t: -0.5, h: 1.5 }],
  cleave: [{ x: -2.9, y: -0.25, t: -0.2, h: 1.5 }, { x: -0.45, y: -0.1, t: 0.1, h: 1.55 }],
};
function animateHero(dt, u) {
  const A = player.act, L = R.legs, hs = Math.hypot(player.v.x, player.v.z);
  hero.position.set(player.p.x, player.p.y + player.stepOff, player.p.z);
  hero.rotation.y = player.yaw;
  player.phase += dt * (player.onGround ? hs * 1.7 : 0);
  const run = clamp(hs / 5.6, 0, 1) * (player.onGround ? 1 : 0), ph = player.phase;
  // legs
  if (player.onGround || player.swim) {
    for (let i = 0; i < 2; i++) {
      const s = Math.sin(ph + i * Math.PI);
      L[i].hip.rotation.x = s * 0.8 * run;
      L[i].knee.rotation.x = Math.max(0, -Math.cos(ph + i * Math.PI)) * 1.1 * run + player.landT * 1.2;
    }
  } else {
    const up = player.v.y > 0;
    L[0].hip.rotation.x = up ? -0.9 : -0.4; L[0].knee.rotation.x = up ? 1.3 : 0.5;
    L[1].hip.rotation.x = up ? 0.3 : 0.2; L[1].knee.rotation.x = up ? 0.4 : 0.9;
  }
  player.landT = Math.max(0, player.landT - dt * 2);
  const bob = player.onGround ? Math.abs(Math.sin(ph)) * 0.06 * run - player.landT * 0.25 : 0;
  R.body.position.y = bob;
  R.body.rotation.set(0, 0, 0);
  R.torso.rotation.set(0.12 * run + (player.dash > 0 ? 0.45 : 0), 0, 0);
  R.neck.rotation.set(-0.08 * run + Math.sin(clock * 1.6) * 0.02, 0, 0);
  // arms: left swings with the run, right holds the blade
  const aL = R.armL, aR = R.armR;
  aL.sh.rotation.set(-Math.sin(ph) * 0.7 * run, 0, 0.12);
  aL.el.rotation.set(-0.3 - run * 0.5, 0, 0);
  aR.sh.rotation.set(-0.35 + Math.sin(ph) * 0.35 * run, 0, -0.12);
  aR.el.rotation.set(-0.6 - run * 0.3, 0, 0);
  aR.hand.rotation.set(run * -0.4, 0, 0);
  if (!player.onGround && !A) { aL.sh.rotation.z = 0.7; aR.sh.rotation.z = -0.5; }
  if (player.dash > 0) { aR.sh.rotation.set(0.6, 0, -0.2); aR.hand.rotation.set(-0.8, 0, 0); aL.sh.rotation.set(0.7, 0, 0.3); }
  if (swingArm > 0) {
    swingArm = Math.max(0, swingArm - dt);
    const k = Math.sin(clock * 22) * 0.6;
    aR.sh.rotation.set(-1.2 + k, 0, 0); aR.hand.rotation.set(1.2, 0, 0);
  }
  if (A) {
    const k = KEY[A.k], wind = A.k === "cleave" ? 0.42 : 0.34, hit = A.k === "cleave" ? 0.56 : 0.48;
    let a, w;
    if (u < wind) { a = k[0]; w = 0; const e0 = ease(u / wind); aR.sh.rotation.set(lerp(-0.35, a.x, e0), lerp(0, a.y, e0), 0); R.torso.rotation.y = lerp(0, a.t, e0); aR.hand.rotation.set(lerp(0, a.h, e0), 0, 0); }
    else if (u < hit) { const e1 = ease((u - wind) / (hit - wind)); a = k[0]; w = k[1]; aR.sh.rotation.set(lerp(a.x, w.x, e1), lerp(a.y, w.y, e1), 0); R.torso.rotation.y = lerp(a.t, w.t, e1); aR.hand.rotation.set(lerp(a.h, w.h, e1), 0, 0); }
    else { const e2 = ease((u - hit) / (1 - hit)); w = k[1]; aR.sh.rotation.set(lerp(w.x, -0.35, e2 * e2), lerp(w.y, 0, e2 * e2), 0); R.torso.rotation.y = lerp(w.t, 0, e2 * e2); aR.hand.rotation.set(lerp(w.h, 0, e2 * e2), 0, 0); }
    aR.el.rotation.set(-0.1, 0, 0);
    // the left hand joins the grip on big cuts
    aL.sh.rotation.set(aR.sh.rotation.x * 0.8, aR.sh.rotation.y * 0.6, 0.2);
    aL.el.rotation.set(-0.5, 0, 0);
    if (A.k === "spin") { const s = clamp((u - 0.25) / 0.55, 0, 1); R.body.rotation.y = ease(s) * Math.PI * 2; }
    if (A.k === "cleave") { R.torso.rotation.x = u > 0.42 ? lerp(-0.15, 0.45, ease((u - 0.42) / 0.2)) : -0.15; L[0].hip.rotation.x = -0.6; L[0].knee.rotation.x = 0.6; L[1].hip.rotation.x = 0.4; }
    else { L[0].hip.rotation.x = lerp(L[0].hip.rotation.x, -0.35, 0.7); L[1].hip.rotation.x = lerp(L[1].hip.rotation.x, 0.3, 0.7); }
  }
  // hurt blink and sash in the wind
  hero.visible = !player.dead && !(player.inv > 0 && player.hurtT <= 0 && Math.floor(clock * 20) % 2 === 0 && player.dash <= 0);
  R.sashTail.rotation.x = 0.3 + run * 0.6 + Math.sin(clock * 5) * 0.1;
  // trail from the blade while it cuts
  let sample = null;
  if (A && weaponMesh) {
    const hit = A.k === "cleave" ? 0.56 : 0.48;
    if (u > (A.k === "cleave" ? 0.36 : 0.28) && u < hit + 0.14 || (A.k === "spin" && u > 0.25 && u < 0.85)) {
      hero.updateMatrixWorld(true);
      const len = WEAPONS[S.weapon].len;
      const a = weaponMesh.localToWorld(new THREE.Vector3(0, 0.25, 0)), b = weaponMesh.localToWorld(new THREE.Vector3(0, len, 0));
      const c = A.fin ? [1, 0.82, 0.4] : WEAPONS[S.weapon].trail;
      sample = [a, b, c];
    }
  } else if (player.dash > 0 && S.weapon === 2) {
    hero.updateMatrixWorld(true);
    sample = [new THREE.Vector3(player.p.x, player.p.y + 0.6, player.p.z), new THREE.Vector3(player.p.x, player.p.y + 1.5, player.p.z), [0.8, 0.9, 1]];
  }
  updateTrail(dt, sample);
}

// Gorō hammers the anvil, faster while forging
let goroT = 0, forging = 0, forgeKind = 0, sparkT = 0;
function animateGoro(dt) {
  const U = goro.userData, near = player.p.distanceTo(SMITH);
  goroT += dt * (forging > 0 ? 2.6 : 1);
  const cyc = (goroT * 1.1) % 1;
  const lift = cyc < 0.6 ? ease(cyc / 0.6) : 1 - ease((cyc - 0.6) / 0.12);
  const talking = dialogOpen || (near < 3.4 && forging <= 0);
  const face = talking ? Math.atan2(player.p.x - SMITH.x, player.p.z - SMITH.z) : Math.PI / 2;
  goro.rotation.y = lerpAngle(goro.rotation.y, face, 1 - Math.exp(-dt * 5));
  if (talking) {
    U.arms[0].sh.rotation.set(-0.2, 0, -0.1); U.arms[0].el.rotation.set(-0.5, 0, 0);
    U.neck.rotation.x = Math.sin(clock * 2) * 0.04;
  } else {
    U.arms[0].sh.rotation.set(lerp(-0.4, -2.3, lift), 0, -0.15);
    U.arms[0].el.rotation.set(lerp(-0.9, -0.3, lift), 0, 0);
    U.neck.rotation.x = 0.25;
    if (cyc >= 0.66 && (goroT * 1.1 - dt * (forging > 0 ? 2.6 : 1) * 1.1) % 1 < 0.66) {
      burst(ANVIL.x, ANVIL.y + 0.72, ANVIL.z, forging > 0 ? 16 : 7, SPARK, 4, { s: 0.05, life: 0.45, g: 9 });
      if (forging > 0) SFX.forge(0.9); else if (near < 12) SFX.forgeFar?.();
    }
  }
  U.arms[1].sh.rotation.set(talking ? -0.1 : -0.7, 0, 0.15); U.arms[1].el.rotation.set(talking ? -0.3 : -1.0, 0, 0);
  U.torso.rotation.x = talking ? 0 : 0.18 + lift * -0.08;
  // fire and embers in the hearth
  forgeLight.intensity = (forging > 0 ? 34 : 18) * (0.85 + Math.sin(clock * 13) * 0.08 + Math.sin(clock * 31) * 0.05);
  sparkT -= dt;
  if (sparkT <= 0) {
    sparkT = 0.06;
    glow.add({ x: HEARTH.x + (Math.random() - 0.5) * 0.8, y: HEARTH.y - 0.6, z: HEARTH.z + (Math.random() - 0.5) * 0.8, vx: (Math.random() - 0.5) * 0.4, vy: 1.2 + Math.random(), vz: (Math.random() - 0.5) * 0.4, g: -0.5, c: Math.random() < 0.5 ? "#ff8a30" : "#ffde5e", s: 0.07, life: 0.9, drag: 0.5 });
  }
  if (forging > 0) { forging -= dt; if (forging <= 0) finishForge(); }
}

// ---------------------------------------------------------------- interface
let toastT = 0;
function toast(msg) { const t = $("toast"); t.textContent = msg; t.classList.add("show"); toastT = 3.4; }
function spriteFrom(rows, pal) {
  const c = document.createElement("canvas"); c.width = rows[0].length; c.height = rows.length;
  const g = c.getContext("2d");
  rows.forEach((r, y) => [...r].forEach((ch, x) => { if (pal[ch]) { g.fillStyle = pal[ch]; g.fillRect(x, y, 1, 1); } }));
  return c.toDataURL();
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
  madeira: { a: "#3e2614", b: "#8a5a30", c: "#c8965a", d: "#a0703e" }, pedra: { a: "#3a3640", b: "#76727f", c: "#a8a4b0" }, terra: { a: "#3e2614", b: "#7a4a2a", c: "#a87048" },
  ferro: { a: "#4a2a1c", b: "#9a6a50", c: "#d8a07a", d: "#f0d0b8" }, carvao: { a: "#0c0a10", b: "#2a2530", c: "#56506a" }, lodo: { a: "#2a3a30", b: "#6a8a72", c: "#9ec0a4", d: "#e0f0e4" },
};
const iconURL = {};
for (const k in ICON_ROWS) iconURL[k] = spriteFrom(ICON_ROWS[k], ICON_PAL[k]);
const heartRows = [".aa.aa.", "abbabba", "abbbbba", ".abbba.", "..aba..", "...a..."];
const heartFull = spriteFrom(heartRows, { a: "#5a0e18", b: "#e83a4a" }), heartEmpty = spriteFrom(heartRows, { a: "#3a2a30", b: "#6a5058" });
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
  $("inv").innerHTML = Object.keys(S.inv).map((k) => `<button class="slot pix${S.mode === "colocar" && S.place === k ? " sel" : ""}" data-k="${k}" aria-label="${ITEM_NAME[k]}"><img src="${iconURL[k]}" alt=""><span>${S.inv[k]}</span></button>`).join("");
  $("mode").textContent = S.mode === "quebrar" ? "Mode: dig" : "Mode: build";
  $("cross").classList.toggle("build", S.mode === "colocar");
  $("bu").classList.toggle("build", S.mode === "colocar");
  $("bu").innerHTML = S.mode === "colocar" ? `<img src="${iconURL[S.place]}" alt="" style="width:30px;height:30px;image-rendering:pixelated">` : '<svg viewBox="0 0 16 16"><path d="M2 14l6-6 2 2-6 6zM9 1c3 0 6 3 6 6l-2-1-3 3-3-3 3-3z"/></svg>';
  $("skill").textContent = S.weapon === 2 ? "Strike" : "Dash";
}
$("inv").addEventListener("click", (e) => {
  const b = e.target.closest(".slot");
  if (!b) return;
  const k = b.dataset.k;
  if (!PLACE[k]) { toast(`${ITEM_NAME[k]} can't be placed in the world`); return; }
  S.place = k; S.mode = "colocar"; hud();
});
function toggleMode() {
  S.mode = S.mode === "quebrar" ? "colocar" : "quebrar";
  toast(S.mode === "quebrar" ? "Aim the cross at a block and hold the pick to dig" : `Aim the cross and tap the block button to place ${ITEM_NAME[S.place].toLowerCase()}`);
  hud();
}
$("mode").addEventListener("click", toggleMode);

// dialog with the smith
let dialogPages = [], dialogDone = null;
function openDialog(pages, done) {
  dialogOpen = true;
  dialogPages = pages.slice();
  dialogDone = done;
  $("dialog").hidden = false;
  player.act = null;
  // swing the camera so it looks at Gorō over Takeru's shoulder
  cam.yaw = Math.atan2(player.p.x - SMITH.x, player.p.z - SMITH.z) + 0.5;
  cam.pitch = 0.2;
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
$("dnext").addEventListener("click", (e) => { e.stopPropagation(); dialogNext(); });
const has = (need) => Object.entries(need).every(([k, n]) => S.inv[k] >= n);
const nearSmith = (r = 3.4) => Math.hypot(player.p.x - SMITH.x, player.p.z - SMITH.z) < r && Math.abs(player.p.y - SMITH.y) < 2;
function talk(range) {
  if (!started || !nearSmith(range) || dialogOpen || player.dead || forging > 0) return;
  const G = "Gorō the smith";
  if (S.q === 0) {
    openDialog([
      [G, "Hm. A ronin holding a twig? Ever since the Ash Oni stole the Eternal Ember, my forge barely gets warm."],
      [G, "Still, I can carve a bokken and hone it on stone. Bring me 8 wood and 6 stone."],
      [G, "Wood comes from trees, and stone from digging into the ground. Aim at a block and hold the pick to break it."],
    ], () => { S.q = 1; hud(); save(); });
  } else if (S.q === 1) {
    if (has(QUESTS[1].need)) openDialog([[G, "Good wood, solid stone. Watch closely.", "Forge the Bokken"]], () => forge(1));
    else openDialog([[G, `Not enough yet. I need 8 wood and 6 stone, and you have ${S.inv.madeira} and ${S.inv.pedra}.`]]);
  } else if (S.q === 2) {
    openDialog([
      [G, "A bokken won't cut an oni. For a real katana I need iron."],
      [G, "Take the stone gate east of the village down into the caves. Bring 10 iron ore and 5 coal. Your bokken can break iron now, the twig could not."],
      [G, "Down there the slimes grow tougher and rusty. Be careful, kid."],
    ], () => { S.q = 3; hud(); save(); });
  } else if (S.q === 3) {
    if (has(QUESTS[3].need)) openDialog([[G, "Good iron, and coal that still holds its heat. This one will keep an edge.", "Forge the Katana"]], () => forge(2));
    else openDialog([[G, `I need 10 iron and 5 coal. You have ${S.inv.ferro} and ${S.inv.carvao}. Iron is the stone with rust colored spots.`]]);
  } else {
    openDialog([
      [G, "That katana makes even the wind think twice. The Strike button cuts through everything in your path."],
      [G, "Moon crystal lies in the sealed grottoes far below. When the seal breaks, I'll call you."],
    ]);
  }
}
function forge(kind) {
  const need = QUESTS[kind === 1 ? 1 : 3].need;
  for (const [k, n] of Object.entries(need)) S.inv[k] -= n;
  forging = 1.6;
  forgeKind = kind;
  cam.yaw = Math.atan2(player.p.x - ANVIL.x, player.p.z - ANVIL.z) + 0.3;
  hud();
}
function finishForge() {
  S.weapon = forgeKind;
  S.q = forgeKind === 1 ? 2 : 4;
  equip();
  burst(ANVIL.x, ANVIL.y + 0.8, ANVIL.z, 50, ["#fff4bc", "#ffde5e", "#f5b92c", "#ff8a30", "#ffffff"], 6, { s: 0.09, life: 0.9, g: 6 });
  burst(player.p.x, player.p.y + 1, player.p.z, 30, ["#fff4bc", "#ffde5e", "#ffffff"], 4, { s: 0.08, life: 1, g: -2 });
  SFX.quest();
  shake(1.5, 0.3);
  if (forgeKind === 1) toast("Bokken forged! New 3 hit combo: press attack three times in a row. The last one spins.");
  else toast("Iron Katana forged! Press attack three times for a cinematic cut. The Strike button dashes through slimes.");
  hud();
  save();
}

// ---------------------------------------------------------------- day and night, weather
const DAY_LEN = 480;
const env = { night: 0, rain: 0, rainTarget: 0, weatherT: 90, flash: 0, thunderT: -1, wind: 0.4 };
const SKY = {
  night: { top: [0.03, 0.04, 0.11], mid: [0.07, 0.09, 0.2], low: [0.13, 0.13, 0.26], sun: [0.3, 0.36, 0.6] },
  dusk: { top: [0.24, 0.26, 0.52], mid: [0.74, 0.47, 0.52], low: [1.0, 0.62, 0.38], sun: [1.0, 0.7, 0.45] },
  day: { top: [0.3, 0.52, 0.86], mid: [0.6, 0.76, 0.95], low: [0.88, 0.86, 0.8], sun: [1.0, 0.96, 0.88] },
};
const mixc = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const rainGeo = new THREE.BufferGeometry();
const RAIN_N = 700, rainPos = new Float32Array(RAIN_N * 6);
rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPos, 3).setUsage(THREE.DynamicDrawUsage));
const rainLines = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0xa8c0e0, transparent: true, opacity: 0, fog: false }));
rainLines.frustumCulled = false;
scene.add(rainLines);
const drops3 = Array.from({ length: RAIN_N }, () => [Math.random() * 40 - 20, Math.random() * 26, Math.random() * 40 - 20, 0.7 + Math.random() * 0.6]);
function updateEnv(dt) {
  S.time = (S.time + dt / DAY_LEN) % 1;
  const ang = (S.time - 0.25) * Math.PI * 2;
  const sy = Math.sin(ang), sxz = Math.cos(ang);
  const sunDir = new THREE.Vector3(sxz * 0.82, sy, 0.45).normalize();
  const dayT = clamp((sy + 0.1) / 0.45, 0, 1), duskT = clamp(1 - Math.abs(sy) / 0.32, 0, 1);
  env.night = 1 - clamp((sy + 0.12) / 0.3, 0, 1);
  let P = {};
  for (const k of ["top", "mid", "low", "sun"]) { let c = mixc(SKY.night[k], SKY.day[k], dayT); c = mixc(c, SKY.dusk[k], duskT * 0.75); P[k] = c; }
  // weather
  env.weatherT -= dt;
  if (env.weatherT <= 0) { env.rainTarget = env.rainTarget > 0 ? 0 : Math.random() < 0.5 ? 1 : 0.5; env.weatherT = env.rainTarget ? 50 + Math.random() * 50 : 80 + Math.random() * 120; }
  env.rain = lerp(env.rain, env.rainTarget, 1 - Math.exp(-dt * 0.4));
  const grey = env.rain * 0.55;
  for (const k of ["top", "mid", "low"]) P[k] = mixc(P[k], [0.42 * (1 - env.night * 0.8), 0.45 * (1 - env.night * 0.8), 0.5 * (1 - env.night * 0.75)], grey);
  if (env.flash > 0) { env.flash -= dt; for (const k of ["top", "mid", "low"]) P[k] = mixc(P[k], [0.9, 0.92, 1], clamp(env.flash * 3, 0, 0.8)); }
  if (env.rain > 0.6 && Math.random() < dt * 0.04) { env.flash = 0.35; env.thunderT = 0.6 + Math.random() * 1.4; }
  if (env.thunderT > 0) { env.thunderT -= dt; if (env.thunderT <= 0) SFX.thunder(); }
  skyU.top.value.setRGB(...P.top); skyU.mid.value.setRGB(...P.mid); skyU.low.value.setRGB(...P.low);
  skyU.sunCol.value.setRGB(...P.sun); skyU.sunDir.value.copy(sunDir); skyU.night.value = env.night;
  const deep = underground(player.p);
  const fogC = new THREE.Color().setRGB(...mixc(P.low, P.mid, 0.4));
  scene.fog.color.copy(deep ? fogC.clone().lerp(new THREE.Color(0x0c0a12), 0.85) : fogC);
  scene.fog.near = deep ? 6 : 30 - env.rain * 14; scene.fog.far = deep ? 34 : 110 - env.rain * 45;
  // sun by day, moon by night
  const lightDir = sy > -0.05 ? sunDir : sunDir.clone().negate();
  sun.position.copy(player.p).addScaledVector(lightDir, 60);
  sun.target.position.copy(player.p);
  sun.color.setRGB(...(sy > -0.05 ? P.sun : [0.55, 0.62, 0.9]));
  sun.intensity = (sy > -0.05 ? 0.4 + dayT * 2.2 : 0.35) * (1 - env.rain * 0.6) + (env.flash > 0 ? 2 : 0);
  hemi.color.setRGB(...mixc(P.mid, [1, 1, 1], 0.25));
  hemi.groundColor.setRGB(...mixc([0.25, 0.2, 0.16], [0.08, 0.07, 0.1], env.night));
  hemi.intensity = (0.35 + dayT * 0.95) * (1 - env.rain * 0.25) + (env.flash > 0 ? 1.5 : 0);
  stars.material.opacity = env.night * (1 - env.rain);
  sky.position.copy(camera.position); stars.position.copy(camera.position);
  // clouds drift and darken
  cloudMat.emissive.setRGB(...mixc([0.1, 0.1, 0.16], [0.55, 0.6, 0.7], dayT)).multiplyScalar(1 - env.rain * 0.4);
  cloudMat.color.setRGB(...mixc([0.3, 0.3, 0.4], [1, 1, 1], dayT));
  for (const c of clouds.children) { c.position.x += dt * (1.2 + env.rain * 2); if (c.position.x > 190) c.position.x = -70; }
  // lanterns glow at night; light the nearest three
  const glowK = clamp(env.night * 1.3 + env.rain * 0.4, 0, 1);
  halos.forEach((h, i) => {
    // pull each halo a little toward the camera so its own lantern block doesn't hide it
    const l = W.lanterns[i];
    h.position.set(l[0] + 0.5, l[1] + 0.5, l[2] + 0.5);
    h.position.addScaledVector(camera.position.clone().sub(h.position).normalize(), 0.85);
    h.material.opacity = glowK * 0.9;
  });
  const near = W.lanterns.map((l, i) => [i, (l[0] - player.p.x) ** 2 + (l[2] - player.p.z) ** 2]).sort((a, b) => a[1] - b[1]).slice(0, 3);
  lampPool.forEach((L, i) => { const l = W.lanterns[near[i]?.[0]]; if (l) { L.position.set(l[0] + 0.5, l[1] + 0.5, l[2] + 0.5); L.intensity = glowK * 22 * (0.92 + Math.sin(clock * 7 + i) * 0.06); } });
  playerLamp.position.set(player.p.x, player.p.y + 1.6, player.p.z);
  playerLamp.intensity = deep ? 14 : env.night * 5;
  // rain around the camera
  const rv = env.rain * (deep ? 0 : 1);
  rainLines.material.opacity = rv * 0.55;
  if (rv > 0.02) {
    const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z, wx = 1.6;
    for (let i = 0; i < RAIN_N; i++) {
      const d = drops3[i];
      d[1] -= dt * 26 * d[3];
      d[0] += dt * wx;
      if (d[1] < -8) { d[1] = 18 + Math.random() * 4; d[0] = Math.random() * 40 - 20; d[2] = Math.random() * 40 - 20; }
      const o = i * 6, x = cx + d[0], y = cy + d[1], z = cz + d[2];
      rainPos[o] = x; rainPos[o + 1] = y; rainPos[o + 2] = z;
      rainPos[o + 3] = x - wx * 0.04; rainPos[o + 4] = y + 0.7; rainPos[o + 5] = z;
    }
    rainGeo.attributes.position.needsUpdate = true;
  }
  rainLines.visible = rv > 0.02;
  if (audioReady()) { setRain(rv); setMood(deep ? "cave" : "out", deep ? 0 : 0.05 + env.rain * 0.08); }
  // falling petals near sakura and fireflies at night
  if (!deep && Math.random() < dt * 3) {
    const a = Math.random() * Math.PI * 2, r = 4 + Math.random() * 12;
    const x = player.p.x + Math.cos(a) * r, z = player.p.z + Math.sin(a) * r;
    if (env.night > 0.6) glow.add({ x, y: W.surfaceY(x, z) + 0.6 + Math.random(), z, vx: (Math.random() - 0.5) * 0.6, vy: 0.2, vz: (Math.random() - 0.5) * 0.6, g: 0, drag: 0, c: "#d8ff8a", s: 0.06, life: 3 });
    else dust.add({ x, y: player.p.y + 5 + Math.random() * 3, z, vx: 0.8, vy: -0.6, vz: (Math.random() - 0.5), g: 0.3, drag: 0.3, c: Math.random() < 0.5 ? "#f6bcd2" : "#ef9fbc", s: 0.07, life: 5 });
  }
}

// ---------------------------------------------------------------- saving
const SAVE_KEY = "twig-blade-3d-v1";
function save() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify({ v: 1, S, p: [player.p.x, player.p.y, player.p.z], e: [...edits] })); } catch {}
}
function readSave() { try { return JSON.parse(localStorage.getItem(SAVE_KEY) || "null"); } catch { return null; } }
function loadSave(d) {
  if (!d || d.v !== 1) return false;
  Object.assign(S, d.S);
  S.inv = { madeira: 0, pedra: 0, terra: 0, ferro: 0, carvao: 0, lodo: 0, ...d.S.inv };
  for (const [i, b] of d.e) { W.blocks[i] = b; edits.set(i, b); }
  if (d.e.length) { W.computeHeights(); W.rebuildAll(); }
  player.p.set(d.p[0], d.p[1] + 0.05, d.p[2]);
  return true;
}

// ---------------------------------------------------------------- start, pause and the loop
function setPause(on) {
  paused = on;
  $("pause").hidden = !on;
  if (on) { input.use = false; keys.clear(); if (document.pointerLockElement) document.exitPointerLock?.(); }
}
function begin(cont) {
  initAudio();
  if (cont) loadSave(readSave());
  started = true;
  $("title").hidden = true;
  $("hudwrap").hidden = false;
  $("pad").hidden = false;
  $("cross").hidden = false;
  equip();
  cam.yaw = player.yaw + Math.PI;
  placeCamera(0, true);
  hud();
  if (!cont) toast("Walk to Gorō's forge, the house with the dark roof and the glowing hearth.");
}
$("start").addEventListener("click", () => { localStorage.removeItem(SAVE_KEY); begin(false); });
$("continue").hidden = !readSave();
$("continue").addEventListener("click", () => begin(true));
$("menu").addEventListener("click", () => setPause(true));
$("resume").addEventListener("click", () => setPause(false));
$("home").addEventListener("click", () => { player.p.set(W.spawn.x, W.spawn.y, W.spawn.z); player.v.set(0, 0, 0); setPause(false); placeCamera(0, true); });
const musicLabel = () => ($("music").textContent = musicIsOn() ? "Music on" : "Music off");
musicLabel();
$("music").addEventListener("click", () => { setMusic(!musicIsOn()); musicLabel(); });
$("full").addEventListener("click", () => { const d = document.documentElement; (document.fullscreenElement ? document.exitFullscreen() : d.requestFullscreen?.())?.catch?.(() => {}); });
$("restart").addEventListener("click", () => { if (confirm("Start over from the beginning? Your progress in 3D will be erased.")) { localStorage.removeItem(SAVE_KEY); location.reload(); } });

let clock = 0, last = 0, saveT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - last) / 1000 || 0);
  last = now;
  if (paused) dt = 0;
  clock += dt;
  if (!started) {
    // the title screen slowly circles the village
    S.time = 0.36;
    updateEnv(0);
    const a = clock * 0.08;
    camera.position.set(W.VILLAGE.x + 6 + Math.sin(a) * 24, W.VILLAGE.y + 12, W.VILLAGE.z + Math.cos(a) * 24);
    camera.lookAt(W.VILLAGE.x + 6, W.VILLAGE.y + 2, W.VILLAGE.z - 2);
    hero.position.set(W.spawn.x, W.spawn.y, W.spawn.z);
    animateGoro(dt);
    glow.update(dt); dust.update(dt);
    renderer.render(scene, camera);
    return;
  }
  let sim = dt;
  if (stop > 0) { stop -= dt; sim = dt * 0.05; }
  updateEnv(sim);
  updatePlayer(sim);
  updateDash(sim);
  const u = updateAttack(sim);
  aim();
  updateMining(sim);
  if (!dialogOpen) { spawner(sim); updateEnemies(sim); }
  updateDrops(sim);
  animateGoro(sim);
  animateHero(sim, u ?? 0);
  glow.update(sim); dust.update(sim);
  placeCamera(dt, false);
  updateFloats(dt);
  if (cineT > 0) { cineT -= dt; cam.zoom = lerp(cam.zoom, 1.1, 1 - Math.exp(-dt * 8)); if (cineT <= 0) $("cine").classList.remove("on"); }
  else cam.zoom = lerp(cam.zoom, 0, 1 - Math.exp(-dt * 6));
  if (toastT > 0) { toastT -= dt; if (toastT <= 0) $("toast").classList.remove("show"); }
  $("talk").hidden = !(nearSmith() && !dialogOpen && forging <= 0);
  saveT += dt;
  if (saveT > 10) { saveT = 0; save(); }
  renderer.render(scene, camera);
}
resize();
hud();
requestAnimationFrame(frame);
addEventListener("visibilitychange", () => { if (document.hidden && started) { save(); if (!paused) setPause(true); } });

// hook for automated tests only (enabled with ?debug in the URL)
if (DEBUG) window.__lg3 = { S, player, cam, enemies, drops, env, W, edits, spawnEnemy, setBlock, attack, dash, talk, hud, save, input, keys, SMITH, ANVIL, stick, renderer, scene, camera, glow, dust,
  get target() { return target; }, get started() { return started; }, get dialogOpen() { return dialogOpen; }, get forging() { return forging; }, dialogNext, setPause };
