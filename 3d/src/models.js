// Characters built from small boxes with pixel textures: Takeru, Gorō, the slimes and the three blades.
import * as THREE from "three";

function pixTex(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const g = c.getContext("2d");
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function noiseFill(g, w, h, cols, seed = 1) {
  let s = seed;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    g.fillStyle = cols[s % cols.length];
    g.fillRect(x, y, 1, 1);
  }
}
const matCache = new Map();
function mat(c) {
  if (c instanceof THREE.Texture) return new THREE.MeshLambertMaterial({ map: c });
  if (!matCache.has(c)) matCache.set(c, new THREE.MeshLambertMaterial({ color: c }));
  return matCache.get(c);
}
// a box whose pivot sits at the top centre (good for limbs) unless pivot is given
function box(w, h, d, m, pivot = "top") {
  const g = new THREE.BoxGeometry(w, h, d);
  if (pivot === "top") g.translate(0, -h / 2, 0);
  else if (pivot === "bottom") g.translate(0, h / 2, 0);
  const mesh = new THREE.Mesh(g, Array.isArray(m) ? m.map(mat) : mat(m));
  mesh.castShadow = true;
  return mesh;
}
const sixWith = (side, front) => [side, side, side, side, front, side];

// ---------- Takeru ----------
const K = { skin: "#e8b48a", skinDark: "#c88a64", hair: "#1c1418", kimono: "#2d3e74", kimonoDark: "#1f2b54", collar: "#e9e2d0",
  sash: "#b8322a", hakama: "#3a3440", hakamaDark: "#2a2530", straw: "#d8b46a", strawDark: "#a8843e", wrap: "#5a3a1e", sandal: "#8a6a48" };

export function makeTakeru() {
  const root = new THREE.Group();
  const body = new THREE.Group(); // everything above the feet bobs and leans with this
  root.add(body);
  const kimonoTex = pixTex(8, 12, (g, w, h) => {
    noiseFill(g, w, h, [K.kimono, K.kimono, K.kimono, K.kimonoDark], 7);
    g.fillStyle = K.collar; g.fillRect(2, 0, 1, 5); g.fillRect(5, 0, 1, 5); g.fillRect(3, 4, 2, 1);
    g.fillStyle = K.sash; g.fillRect(0, 8, 8, 2);
    g.fillStyle = "#e0c070"; g.fillRect(6, 8, 1, 2);
  });
  const backTex = pixTex(8, 12, (g, w, h) => { noiseFill(g, w, h, [K.kimono, K.kimono, K.kimonoDark], 9); g.fillStyle = K.sash; g.fillRect(0, 8, 8, 2); g.fillStyle = "#e9e2d0"; g.fillRect(3, 2, 2, 2); });
  const sideTex = pixTex(4, 12, (g, w, h) => { noiseFill(g, w, h, [K.kimono, K.kimonoDark], 11); g.fillStyle = K.sash; g.fillRect(0, 8, 4, 2); });
  const faceTex = pixTex(8, 8, (g) => {
    g.fillStyle = K.skin; g.fillRect(0, 0, 8, 8);
    g.fillStyle = K.hair; g.fillRect(0, 0, 8, 2); g.fillRect(0, 2, 1, 2); g.fillRect(7, 2, 1, 2);
    g.fillStyle = "#3a2418"; g.fillRect(1, 3, 2, 1); g.fillRect(5, 3, 2, 1); // brows
    g.fillStyle = "#ffffff"; g.fillRect(2, 4, 1, 1); g.fillRect(5, 4, 1, 1);
    g.fillStyle = "#1a1418"; g.fillRect(1, 4, 1, 1); g.fillRect(6, 4, 1, 1);
    g.fillStyle = K.skinDark; g.fillRect(4, 5, 1, 1);
    g.fillStyle = "#3a2418"; g.fillRect(3, 6, 2, 1); g.fillRect(3, 7, 2, 1); // goatee
  });
  const headSide = pixTex(8, 8, (g) => { g.fillStyle = K.skin; g.fillRect(0, 0, 8, 8); g.fillStyle = K.hair; g.fillRect(0, 0, 8, 3); g.fillRect(4, 3, 4, 3); g.fillStyle = K.skinDark; g.fillRect(2, 4, 1, 2); });
  const headBack = pixTex(8, 8, (g) => { g.fillStyle = K.hair; g.fillRect(0, 0, 8, 7); g.fillStyle = K.skin; g.fillRect(1, 7, 6, 1); });
  const hakamaTex = pixTex(6, 10, (g, w, h) => { noiseFill(g, w, h, [K.hakama, K.hakama, K.hakamaDark], 5); g.fillStyle = K.hakamaDark; for (let y = 0; y < h; y++) g.fillRect(2, y, 1, 1); });

  // legs: wide hakama legs with sandals
  const legs = [];
  for (const s of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(s * 0.13, 0.86, 0);
    const thigh = box(0.24, 0.42, 0.28, hakamaTex); hip.add(thigh);
    const knee = new THREE.Group(); knee.position.y = -0.42; hip.add(knee);
    const shin = box(0.26, 0.36, 0.3, hakamaTex); knee.add(shin);
    const foot = box(0.16, 0.08, 0.26, K.sandal); foot.position.set(0, -0.36, 0.04); knee.add(foot);
    const sock = box(0.12, 0.06, 0.18, "#e9e2d0"); sock.position.set(0, -0.31, 0.03); knee.add(sock);
    body.add(hip); legs.push({ hip, knee });
  }
  const torso = new THREE.Group(); torso.position.y = 0.86; body.add(torso);
  const chest = box(0.5, 0.62, 0.3, [sideTex, sideTex, K.kimono, K.kimonoDark, kimonoTex, backTex], "bottom"); torso.add(chest);
  // skirt of the hakama hanging from the waist, so the hips look wide
  const skirt = box(0.56, 0.2, 0.34, hakamaTex); skirt.position.y = 0.05; torso.add(skirt);
  const sashTail = box(0.06, 0.24, 0.04, K.sash); sashTail.position.set(0.2, 0.12, 0.17); torso.add(sashTail);
  // the scabbard on the left hip
  const saya = box(0.06, 0.06, 0.9, "#20161a", "center"); saya.position.set(0.27, 0.14, -0.12); saya.rotation.x = -0.5; torso.add(saya);
  const neck = new THREE.Group(); neck.position.y = 0.62; torso.add(neck);
  const head = box(0.32, 0.32, 0.32, [headSide, headSide, K.hair, K.skin, faceTex, headBack], "bottom"); neck.add(head);
  const knot = box(0.1, 0.1, 0.14, K.hair, "bottom"); knot.position.set(0, 0.3, -0.12); neck.add(knot);
  // the straw hat: a low cone with a ring of straw
  const strawTex = pixTex(16, 4, (g, w, h) => { noiseFill(g, w, h, [K.straw, K.straw, K.strawDark, "#e8c880"], 3); g.fillStyle = K.strawDark; g.fillRect(0, 3, 16, 1); });
  strawTex.wrapS = THREE.RepeatWrapping; strawTex.repeat.set(3, 1);
  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.2, 10, 1, true), new THREE.MeshLambertMaterial({ map: strawTex, side: THREE.DoubleSide }));
  hat.castShadow = true; hat.position.set(0, 0.4, 0); neck.add(hat);
  const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 8), mat(K.sash)); hatBand.position.set(0, 0.34, 0); neck.add(hatBand);
  // arms: sleeve, forearm, hand
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(s * 0.32, 0.56, 0); torso.add(sh);
    const sleeve = box(0.2, 0.34, 0.24, [sideTex, sideTex, K.kimono, K.kimonoDark, sideTex, sideTex]); sh.add(sleeve);
    const el = new THREE.Group(); el.position.y = -0.32; sh.add(el);
    const fore = box(0.13, 0.28, 0.13, K.skin); el.add(fore);
    const hand = new THREE.Group(); hand.position.y = -0.3; el.add(hand);
    const fist = box(0.14, 0.12, 0.14, K.skin, "center"); hand.add(fist);
    sh.rotation.order = "YXZ";
    arms.push({ sh, el, hand });
  }
  // the character looks along +Z, so its right side is -X
  root.userData = { body, torso, neck, head, legs, armR: arms[0], armL: arms[1], weapon: null, sashTail };
  return root;
}

// the three blades, each with its grip at the origin and the blade along +Y
export function makeWeapon(kind) {
  const g = new THREE.Group();
  if (kind === 0) {
    const stick = box(0.06, 0.9, 0.06, "#6e4a28", "bottom"); g.add(stick);
    const twig = box(0.04, 0.22, 0.04, "#6e4a28", "bottom"); twig.position.set(0, 0.5, 0); twig.rotation.z = -0.7; g.add(twig);
    const leaf = box(0.1, 0.06, 0.02, "#4f8a3a", "center"); leaf.position.set(0.16, 0.68, 0); g.add(leaf);
    g.position.y = -0.1;
  } else if (kind === 1) {
    const grip = box(0.07, 0.3, 0.07, "#5a3a1e", "bottom"); grip.position.y = -0.24; g.add(grip);
    const guard = box(0.18, 0.04, 0.18, "#3e2614", "center"); guard.position.y = 0.08; g.add(guard);
    const blade = box(0.07, 1.0, 0.05, "#b48a58", "bottom"); blade.position.y = 0.1; g.add(blade);
    const tip = box(0.05, 0.08, 0.04, "#c8a070", "bottom"); tip.position.y = 1.1; g.add(tip);
  } else {
    const wrapTex = pixTex(2, 8, (gg) => { for (let y = 0; y < 8; y++) { gg.fillStyle = y % 2 ? "#1c1418" : "#e9e2d0"; gg.fillRect(0, y, 2, 1); } });
    const grip = box(0.07, 0.32, 0.07, wrapTex, "bottom"); grip.position.y = -0.26; g.add(grip);
    const pommel = box(0.08, 0.04, 0.08, "#c8a050", "center"); pommel.position.y = -0.27; g.add(pommel);
    const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.03, 8), mat("#c8a050")); guard.position.y = 0.07; guard.castShadow = true; g.add(guard);
    const steel = new THREE.MeshLambertMaterial({ color: "#dfe6ee", emissive: "#2a3440" });
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.15, 0.025).translate(0, 0.58 + 0.09, 0), steel); blade.castShadow = true; g.add(blade);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.012, 1.1, 0.03).translate(0.03, 0.6 + 0.09, 0), new THREE.MeshBasicMaterial({ color: "#ffffff" })); g.add(edge);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.1, 0.025).translate(0.006, 1.3, 0), steel); g.add(tip);
  }
  return g;
}

// ---------- Gorō the smith ----------
export function makeGoro() {
  const root = new THREE.Group();
  const skin = "#c98a5c", apron = "#5a3a22", shirt = "#7a4e30", beard = "#d8d2c8";
  const face = pixTex(8, 8, (g) => {
    g.fillStyle = skin; g.fillRect(0, 0, 8, 8);
    g.fillStyle = "#e9e2d0"; g.fillRect(0, 1, 8, 1); // headband
    g.fillStyle = "#b8322a"; g.fillRect(0, 2, 8, 1);
    g.fillStyle = beard; g.fillRect(1, 3, 2, 1); g.fillRect(5, 3, 2, 1);
    g.fillStyle = "#1a1418"; g.fillRect(2, 4, 1, 1); g.fillRect(5, 4, 1, 1);
    g.fillStyle = beard; g.fillRect(1, 5, 6, 3); g.fillStyle = "#8a4a3a"; g.fillRect(3, 6, 2, 1);
  });
  const apronTex = pixTex(8, 10, (g, w, h) => { noiseFill(g, w, h, [apron, apron, "#4a2e1a"], 4); g.fillStyle = "#3a2414"; g.fillRect(0, 0, 1, 10); g.fillRect(7, 0, 1, 10); g.fillStyle = "#8a8070"; g.fillRect(3, 5, 2, 1); });
  const legs = [];
  for (const s of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(s * 0.16, 0.74, 0);
    hip.add(box(0.26, 0.7, 0.28, "#3a3036")); const f = box(0.2, 0.08, 0.3, "#2a2024"); f.position.set(0, -0.66, 0.03); hip.add(f);
    root.add(hip); legs.push(hip);
  }
  const torso = new THREE.Group(); torso.position.y = 0.74; root.add(torso);
  torso.add(box(0.68, 0.7, 0.42, [shirt, shirt, shirt, shirt, apronTex, shirt], "bottom"));
  const neck = new THREE.Group(); neck.position.y = 0.7; torso.add(neck);
  neck.add(box(0.34, 0.34, 0.34, [skin, skin, skin, skin, face, "#2a2024"], "bottom"));
  const bun = box(0.14, 0.12, 0.14, "#8a8a8a", "bottom"); bun.position.set(0, 0.32, -0.06); neck.add(bun);
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(s * 0.44, 0.64, 0); torso.add(sh);
    sh.add(box(0.22, 0.32, 0.26, shirt));
    const el = new THREE.Group(); el.position.y = -0.3; sh.add(el);
    el.add(box(0.2, 0.34, 0.2, skin));
    sh.rotation.order = "YXZ";
    arms.push({ sh, el });
  }
  // hammer in the right hand (the right side is -X)
  const hammer = new THREE.Group();
  hammer.add(box(0.05, 0.5, 0.05, "#6e4a28", "bottom"));
  const hh = box(0.24, 0.12, 0.12, "#4a4a52", "center"); hh.position.y = 0.5; hammer.add(hh);
  hammer.position.y = -0.36; hammer.rotation.x = Math.PI / 2; arms[0].el.add(hammer);
  root.userData = { torso, neck, legs, arms, hammer };
  return root;
}

export function makeAnvil() {
  const g = new THREE.Group();
  const iron = "#3a3a42";
  const base = box(0.4, 0.3, 0.3, "#5a3a1e", "bottom"); g.add(base);
  const waist = box(0.24, 0.2, 0.2, iron, "bottom"); waist.position.y = 0.3; g.add(waist);
  const top = box(0.7, 0.16, 0.26, iron, "bottom"); top.position.y = 0.5; g.add(top);
  const horn = box(0.2, 0.1, 0.14, iron, "bottom"); horn.position.set(0.44, 0.54, 0); g.add(horn);
  return g;
}

// ---------- slimes ----------
export function makeSlime(tier) {
  const g = new THREE.Group();
  const col = tier === 2 ? "#c8783a" : "#5fc24a", dark = tier === 2 ? "#7a3e1e" : "#2e7a2a";
  const geo = new THREE.SphereGeometry(0.5, 8, 6);
  geo.translate(0, 0.5, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) { const y = pos.getY(i); if (y < 0.18) pos.setY(i, 0.18 - (0.18 - y) * 0.3); }
  geo.computeVertexNormals();
  const jelly = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: col, transparent: true, opacity: 0.86, flatShading: true, emissive: dark, emissiveIntensity: 0.25 }));
  jelly.castShadow = true;
  const core = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.26, 0.34).translate(0, 0.32, 0), new THREE.MeshLambertMaterial({ color: dark }));
  const shine = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.04), new THREE.MeshBasicMaterial({ color: "#ffffff" }));
  shine.position.set(-0.18, 0.72, 0.32);
  const eyeM = new THREE.MeshBasicMaterial({ color: "#141018" });
  const e1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.04), eyeM); e1.position.set(-0.14, 0.52, 0.44);
  const e2 = e1.clone(); e2.position.x = 0.14;
  const body = new THREE.Group(); body.add(jelly, core, shine, e1, e2);
  g.add(body);
  g.userData = { body, jelly, flash: jelly.material };
  return g;
}

// a loose block that can be picked up
const dropGeo = new THREE.BoxGeometry(0.26, 0.26, 0.26);
export function makeDrop(color) {
  const m = new THREE.Mesh(dropGeo, new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.25 }));
  m.castShadow = true;
  return m;
}
