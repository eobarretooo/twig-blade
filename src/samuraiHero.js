/**
 * Módulo ES: Samurai em pixel art (~48px de altura, de perfil virado para a direita).
 * Mapeado diretamente a partir da imagem de referência (file_data_9110fd_ready_to_use.png).
 * Pés ancorados em (0, 0), corpo se estende para cima (Y negativo).
 * Renderização puramente via ctx.fillRect de 1x1 pixel.
 * Sem desenhar a arma, exportando âncora da mão e ângulo do braço.
 */

export const PALETTE = {
  outline: '#151116',
  hatDark: '#5a3f1b',
  hatMidDark: '#795727',
  hatMid: '#9b7338',
  hatLight: '#c29a4f',
  hatHighlight: '#ddb865',
  skinShadow: '#8e5836',
  skinMid: '#b87c53',
  skinLight: '#d69e73',
  skinBright: '#ebbca0',
  hairDark: '#16171d',
  hairMid: '#262933',
  hairLight: '#393c4a',
  kimonoShadow: '#19263d',
  kimonoDark: '#243657',
  kimonoMid: '#365385',
  kimonoLight: '#4d72ab',
  kimonoBright: '#6d95cc',
  collar: '#dcd8cc',
  sashShadow: '#541212',
  sashDark: '#7a1b1b',
  sashMid: '#a32626',
  sashLight: '#c43d35',
  sashHighlight: '#db584d',
  pantsShadow: '#1c1b1f',
  pantsDark: '#2a2930',
  pantsMid: '#3c3b45',
  pantsLight: '#555461',
  wrapDark: '#332924',
  wrapLight: '#54453b',
  sandalStrap: '#211c19',
  sandalSole: '#c4bcae',
};

export const POSE_FRAMES = {
  idle: 2,
  run: 8,
  jump: 2,
  mine: 2,
  attack: 4,
};

/**
 * Posição exata da mão (x, y) relativa aos pés (0, 0) e ângulo do braço (em radianos)
 * para cada animação, permitindo prender o graveto/espada externamente.
 */
export const HAND_ANCHORS = {
  idle: [
    { x: 9, y: -23, angle: -0.22 },
    { x: 9, y: -22, angle: -0.18 },
  ],
  run: [
    { x: 11, y: -24, angle: -0.42 },
    { x: 9, y: -23, angle: -0.22 },
    { x: 6, y: -21, angle: 0.05 },
    { x: 3, y: -19, angle: 0.25 },
    { x: 2, y: -20, angle: 0.32 },
    { x: 5, y: -22, angle: 0.12 },
    { x: 8, y: -23, angle: -0.18 },
    { x: 11, y: -24, angle: -0.45 },
  ],
  jump: [
    { x: 10, y: -27, angle: -0.80 },
    { x: 11, y: -23, angle: -0.25 },
  ],
  mine: [
    { x: 7, y: -35, angle: -1.45 },
    { x: 13, y: -17, angle: 0.58 },
  ],
  attack: [
    { x: -5, y: -28, angle: -2.25 },
    { x: 7, y: -34, angle: -1.10 },
    { x: 15, y: -23, angle: -0.05 },
    { x: 13, y: -17, angle: 0.45 },
  ],
};

export function getHandAnchor(pose = 'idle', frame = 0) {
  const list = HAND_ANCHORS[pose] || HAND_ANCHORS.idle;
  const idx = ((Math.floor(frame) % list.length) + list.length) % list.length;
  return { ...list[idx] };
}

const POSES = {
  idle: [
    { bob: 0, lean: 0, lFoot: [-3, 0], rFoot: [4, 0], lKnee: [-2, -8], rKnee: [4, -8], arm: [9, -23], backArm: [2, -21] },
    { bob: 1, lean: 0, lFoot: [-3, 0], rFoot: [4, 0], lKnee: [-2, -7], rKnee: [4, -7], arm: [9, -22], backArm: [2, -20] },
  ],
  run: [
    { bob: -1, lean: 2, lFoot: [-8, -2], rFoot: [8, -1], lKnee: [-3, -10], rKnee: [6, -10], arm: [11, -24], backArm: [-5, -22] },
    { bob: 0, lean: 2, lFoot: [-5, -1], rFoot: [5, 0], lKnee: [-2, -9], rKnee: [5, -9], arm: [9, -23], backArm: [-3, -21] },
    { bob: 1, lean: 2, lFoot: [-1, 0], rFoot: [1, -3], lKnee: [-1, -7], rKnee: [3, -10], arm: [6, -21], backArm: [2, -20] },
    { bob: 0, lean: 2, lFoot: [3, -1], rFoot: [-4, -4], lKnee: [3, -9], rKnee: [-1, -10], arm: [3, -20], backArm: [6, -21] },
    { bob: -1, lean: 2, lFoot: [8, -1], rFoot: [-8, -2], lKnee: [6, -10], rKnee: [-3, -10], arm: [2, -21], backArm: [9, -23] },
    { bob: 0, lean: 2, lFoot: [5, 0], rFoot: [-5, -1], lKnee: [5, -9], rKnee: [-2, -9], arm: [5, -22], backArm: [6, -22] },
    { bob: 1, lean: 2, lFoot: [1, -3], rFoot: [-1, 0], lKnee: [3, -10], rKnee: [-1, -7], arm: [8, -23], backArm: [2, -21] },
    { bob: 0, lean: 2, lFoot: [-4, -4], rFoot: [3, -1], lKnee: [-1, -10], rKnee: [3, -9], arm: [11, -24], backArm: [-4, -22] },
  ],
  jump: [
    { bob: -2, lean: 1, lFoot: [-4, -4], rFoot: [6, -7], lKnee: [-1, -12], rKnee: [7, -14], arm: [10, -27], backArm: [-4, -24] },
    { bob: 0, lean: 0, lFoot: [-5, -1], rFoot: [4, -3], lKnee: [-3, -9], rKnee: [5, -10], arm: [11, -23], backArm: [-3, -22] },
  ],
  mine: [
    { bob: -1, lean: -1, lFoot: [-4, 0], rFoot: [5, 0], lKnee: [-3, -8], rKnee: [5, -8], arm: [7, -35], backArm: [5, -33] },
    { bob: 1, lean: 3, lFoot: [-5, 0], rFoot: [6, 0], lKnee: [-3, -7], rKnee: [6, -7], arm: [13, -17], backArm: [8, -19] },
  ],
  attack: [
    { bob: 0, lean: -2, lFoot: [-5, 0], rFoot: [4, 0], lKnee: [-4, -8], rKnee: [5, -8], arm: [-5, -28], backArm: [3, -24] },
    { bob: -1, lean: 1, lFoot: [-4, 0], rFoot: [6, 0], lKnee: [-2, -9], rKnee: [6, -8], arm: [7, -34], backArm: [2, -27] },
    { bob: 1, lean: 3, lFoot: [-5, 0], rFoot: [7, 0], lKnee: [-4, -7], rKnee: [7, -7], arm: [15, -23], backArm: [-4, -21] },
    { bob: 1, lean: 3, lFoot: [-5, 0], rFoot: [7, 0], lKnee: [-4, -7], rKnee: [7, -7], arm: [13, -17], backArm: [-3, -20] },
  ],
};

function createPixelBuffer() {
  const map = new Map();
  const key = (x, y) => `${Math.round(x)},${Math.round(y)}`;

  return {
    set(x, y, color) {
      map.set(key(x, y), { x: Math.round(x), y: Math.round(y), c: color });
    },
    rect(x, y, w, h, color) {
      for (let dy = 0; dy < h; dy++) {
        for (let dx = 0; dx < w; dx++) {
          this.set(x + dx, y + dy, color);
        }
      }
    },
    line(x0, y0, x1, y1, color, thickness = 1) {
      let ix0 = Math.round(x0);
      let iy0 = Math.round(y0);
      const ix1 = Math.round(x1);
      const iy1 = Math.round(y1);
      const dx = Math.abs(ix1 - ix0);
      const dy = Math.abs(iy1 - iy0);
      const sx = ix0 < ix1 ? 1 : -1;
      const sy = iy0 < iy1 ? 1 : -1;
      let err = dx - dy;

      while (true) {
        for (let ty = 0; ty < thickness; ty++) {
          for (let tx = 0; tx < thickness; tx++) {
            this.set(ix0 + tx, iy0 + ty, color);
          }
        }
        if (ix0 === ix1 && iy0 === iy1) break;
        const e2 = 2 * err;
        if (e2 > -dy) {
          err -= dy;
          ix0 += sx;
        }
        if (e2 < dx) {
          err += dx;
          iy0 += sy;
        }
      }
    },
    drawWithOutline(ctx, outlineColor) {
      const outlineCoords = new Set();
      for (const p of map.values()) {
        const neighbors = [
          [p.x + 1, p.y],
          [p.x - 1, p.y],
          [p.x, p.y + 1],
          [p.x, p.y - 1],
        ];
        for (const [nx, ny] of neighbors) {
          const k = key(nx, ny);
          if (!map.has(k)) outlineCoords.add(k);
        }
      }

      ctx.fillStyle = outlineColor;
      for (const k of outlineCoords) {
        const [x, y] = k.split(',').map(Number);
        ctx.fillRect(x, y, 1, 1);
      }

      for (const p of map.values()) {
        ctx.fillStyle = p.c;
        ctx.fillRect(p.x, p.y, 1, 1);
      }
    },
  };
}

function drawLeg(buf, hipX, hipY, kneeX, kneeY, footX, footY, isBack) {
  const pantsShadow = PALETTE.pantsShadow;
  const pantsMid = isBack ? PALETTE.pantsShadow : PALETTE.pantsDark;
  const pantsLight = isBack ? PALETTE.pantsDark : PALETTE.pantsLight;
  const wrapDark = PALETTE.wrapDark;
  const wrapLight = isBack ? PALETTE.wrapDark : PALETTE.wrapLight;

  // Calça larga/hakama volumosa como no sprite original
  buf.line(hipX - 2, hipY, kneeX - 1, kneeY, pantsMid, 5);
  buf.line(hipX - 3, hipY + 2, kneeX - 2, kneeY, pantsShadow, 1);
  if (!isBack) {
    buf.line(hipX + 1, hipY + 1, kneeX + 1, kneeY - 1, pantsLight, 1);
  }

  // Bandagens (kyahan) na canela
  buf.line(kneeX - 1, kneeY, footX - 1, footY - 2, wrapLight, 3);
  buf.set(footX - 2, footY - 4, wrapDark);
  buf.set(footX + 1, footY - 3, wrapDark);
  buf.set(footX - 1, footY - 5, wrapDark);

  // Sandália de palha (zori)
  buf.rect(footX - 2, footY - 1, 6, 1, PALETTE.sandalSole);
  buf.rect(footX - 1, footY - 2, 4, 1, PALETTE.sandalStrap);
}

function drawArm(buf, shoulderX, shoulderY, handX, handY, isBack) {
  const sleeveDark = isBack ? PALETTE.kimonoShadow : PALETTE.kimonoShadow;
  const sleeveMid = isBack ? PALETTE.kimonoShadow : PALETTE.kimonoMid;
  const sleeveLight = isBack ? PALETTE.kimonoMid : PALETTE.kimonoLight;
  const wrap = isBack ? PALETTE.wrapDark : PALETTE.wrapLight;
  const skin = isBack ? PALETTE.skinShadow : PALETTE.skinMid;

  const midX = (shoulderX + handX) * 0.5;
  const midY = (shoulderY + handY) * 0.5 + 1;

  // Manga larga do quimono
  buf.line(shoulderX, shoulderY, midX, midY, sleeveMid, 4);
  buf.line(shoulderX, shoulderY + 2, midX, midY + 2, sleeveDark, 1);
  if (!isBack) {
    buf.line(shoulderX, shoulderY, midX, midY - 1, sleeveLight, 1);
  }

  // Antebraço enfaixado
  buf.line(midX, midY, handX, handY, wrap, 2);

  // Mão
  buf.rect(handX - 1, handY - 1, 3, 3, skin);
  if (!isBack) {
    buf.set(handX + 1, handY - 1, PALETTE.skinBright);
  }
}

/**
 * Desenha o samurai em pixel art (~48px de altura) com os pés em (0, 0).
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {'idle'|'run'|'jump'|'mine'|'attack'} pose
 * @param {number} frame
 * @returns {{ x: number, y: number, angle: number }} Posição da mão e ângulo do braço
 */
export function drawHero(ctx, pose = 'idle', frame = 0) {
  const frames = POSES[pose] || POSES.idle;
  const idx = ((Math.floor(frame) % frames.length) + frames.length) % frames.length;
  const p = frames[idx];
  const buf = createPixelBuffer();

  const hipX = p.lean;
  const hipY = -17 + p.bob;
  const torsoTopY = -32 + p.bob;
  const headX = hipX + 1;
  const headY = -38 + p.bob;

  // Perna de trás
  drawLeg(buf, hipX - 2, hipY, p.lKnee[0], p.lKnee[1], p.lFoot[0], p.lFoot[1], true);

  // Braço de trás
  drawArm(buf, hipX - 1, torsoTopY + 3, p.backArm[0], p.backArm[1], true);

  // Perna da frente
  drawLeg(buf, hipX + 1, hipY, p.rKnee[0], p.rKnee[1], p.rFoot[0], p.rFoot[1], false);

  // Cabelo longo caindo nas costas
  buf.line(headX - 2, headY, headX - 6, headY + 15, PALETTE.hairDark, 4);
  buf.line(headX - 3, headY + 2, headX - 5, headY + 13, PALETTE.hairMid, 1);

  // Tronco / Quimono azul com dobras e sombreamento fiel
  buf.rect(hipX - 4, torsoTopY, 9, 14, PALETTE.kimonoMid);
  buf.rect(hipX - 4, torsoTopY, 2, 14, PALETTE.kimonoShadow);
  buf.rect(hipX + 1, torsoTopY + 1, 3, 11, PALETTE.kimonoLight);
  buf.set(hipX + 3, torsoTopY + 2, PALETTE.kimonoBright);

  // Gola clara em V
  buf.line(hipX + 2, torsoTopY, hipX + 4, torsoTopY + 5, PALETTE.collar, 1);
  buf.line(hipX + 1, torsoTopY + 4, hipX + 4, torsoTopY + 11, PALETTE.kimonoShadow, 1);

  // Faixa vermelha larga (obi) com dobras e ponta caindo
  buf.rect(hipX - 4, hipY - 4, 10, 4, PALETTE.sashMid);
  buf.rect(hipX - 4, hipY - 1, 10, 1, PALETTE.sashShadow);
  buf.rect(hipX + 1, hipY - 4, 4, 1, PALETTE.sashLight);
  buf.rect(hipX - 3, hipY, 3, 6, PALETTE.sashMid);
  buf.rect(hipX - 3, hipY + 4, 3, 2, PALETTE.sashShadow);
  buf.set(hipX - 2, hipY + 1, PALETTE.sashLight);

  // Cabeça de perfil para a direita com barba/cavanhaque
  buf.rect(headX - 1, headY + 4, 3, 2, PALETTE.skinShadow);
  buf.rect(headX - 2, headY, 6, 5, PALETTE.skinMid);
  buf.rect(headX + 1, headY, 3, 4, PALETTE.skinLight);
  buf.set(headX + 4, headY + 2, PALETTE.skinBright); // Nariz
  buf.set(headX + 2, headY + 1, PALETTE.outline); // Olho
  buf.rect(headX - 3, headY, 2, 5, PALETTE.hairDark); // Cabelo lateral
  buf.rect(headX + 1, headY + 5, 2, 2, PALETTE.hairDark); // Cavaquinho/cavanhaque

  // Chapéu cônico de palha (kasa) largo e bem sombreado
  const hatBaseY = headY - 1;
  const rows = [
    { halfW: 13, base: PALETTE.hatDark },
    { halfW: 11, base: PALETTE.hatMidDark },
    { halfW: 9, base: PALETTE.hatMid },
    { halfW: 7, base: PALETTE.hatLight },
    { halfW: 5, base: PALETTE.hatLight },
    { halfW: 3, base: PALETTE.hatHighlight },
    { halfW: 1, base: PALETTE.hatHighlight },
  ];

  rows.forEach((r, rowIdx) => {
    const y = hatBaseY - rowIdx;
    for (let dx = -r.halfW; dx <= r.halfW; dx++) {
      let c = r.base;
      if (dx < -r.halfW * 0.35) c = PALETTE.hatDark;
      else if (dx > r.halfW * 0.2) c = rowIdx >= 3 ? PALETTE.hatHighlight : PALETTE.hatLight;
      // Textura de palha trançada
      if ((Math.abs(dx) + rowIdx) % 3 === 0 && rowIdx < 5) {
        c = dx > 0 ? PALETTE.hatLight : PALETTE.hatDark;
      }
      buf.set(headX + dx, y, c);
    }
  });
  buf.set(headX, hatBaseY - rows.length, PALETTE.hatHighlight);

  // Braço da frente (sem arma)
  drawArm(buf, hipX + 1, torsoTopY + 3, p.arm[0], p.arm[1], false);

  buf.drawWithOutline(ctx, PALETTE.outline);

  return getHandAnchor(pose, frame);
}
