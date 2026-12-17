/**
 * Módulo ES: Samurai em pixel art (~48px de altura, virado para a direita)
 * Pés ancorados em (0, 0), corpo crescendo para y negativo.
 * Renderização exclusivamente via ctx.fillRect de 1x1 pixel.
 */

export const PALETTE = {
  outline: '#161318',
  hatDark: '#6b4c24',
  hatMid: '#a37b3b',
  hatLight: '#d1a85e',
  hatHighlight: '#e8cb8b',
  skinDark: '#a66c49',
  skinMid: '#cf936b',
  skinLight: '#e3b28e',
  hairDark: '#1c1d24',
  hairMid: '#2f3240',
  kimonoDark: '#233657',
  kimonoMid: '#375485',
  kimonoLight: '#5477ad',
  collar: '#d8d5cc',
  sashDark: '#6e1c1c',
  sashMid: '#a82c2c',
  sashLight: '#cc4b43',
  pantsDark: '#262529',
  pantsMid: '#3c3b42',
  pantsLight: '#55545e',
  wrapDark: '#362e29',
  wrapLight: '#594d45',
  sandalStrap: '#26211e',
  sandalSole: '#c9c2b2',
};

/**
 * Quantidade de quadros por pose.
 */
export const POSE_FRAMES = {
  idle: 2,
  run: 8,
  jump: 2,
  mine: 2,
  attack: 4,
};

/**
 * Posição da mão (x, y) relativa aos pés (0, 0) e ângulo do braço/arma
 * em radianos (0 = apontando para a direita, negativo = para cima).
 */
export const HAND_ANCHORS = {
  idle: [
    { x: 9, y: -23, angle: -0.25 },
    { x: 9, y: -22, angle: -0.2 },
  ],
  run: [
    { x: 10, y: -24, angle: -0.45 },
    { x: 8, y: -23, angle: -0.25 },
    { x: 5, y: -21, angle: 0.1 },
    { x: 2, y: -20, angle: 0.35 },
    { x: 1, y: -21, angle: 0.4 },
    { x: 4, y: -22, angle: 0.15 },
    { x: 8, y: -23, angle: -0.2 },
    { x: 11, y: -24, angle: -0.5 },
  ],
  jump: [
    { x: 9, y: -26, angle: -0.85 },
    { x: 10, y: -23, angle: -0.35 },
  ],
  mine: [
    { x: 7, y: -33, angle: -1.45 },
    { x: 12, y: -17, angle: 0.55 },
  ],
  attack: [
    { x: -3, y: -28, angle: -2.2 },
    { x: 6, y: -32, angle: -1.1 },
    { x: 14, y: -24, angle: -0.05 },
    { x: 12, y: -18, angle: 0.45 },
  ],
};

/**
 * Retorna a posição da mão (x, y) e o ângulo do braço para uma pose/quadro.
 */
export function getHandAnchor(pose = 'idle', frame = 0) {
  const list = HAND_ANCHORS[pose] || HAND_ANCHORS.idle;
  const idx = ((Math.floor(frame) % list.length) + list.length) % list.length;
  return { ...list[idx] };
}

/**
 * Definição de poses (deslocamentos em pixels relativos ao neutro).
 */
const POSES = {
  idle: [
    { bob: 0, lean: 0, lFoot: [-3, 0], rFoot: [4, 0], lKnee: [-2, -7], rKnee: [5, -7], arm: [9, -23], backArm: [3, -21] },
    { bob: 1, lean: 0, lFoot: [-3, 0], rFoot: [4, 0], lKnee: [-2, -6], rKnee: [5, -6], arm: [9, -22], backArm: [3, -20] },
  ],
  run: [
    { bob: -1, lean: 2, lFoot: [-8, -2], rFoot: [8, -1], lKnee: [-3, -9], rKnee: [6, -9], arm: [10, -24], backArm: [-5, -22] },
    { bob: 0, lean: 2, lFoot: [-5, -1], rFoot: [5, 0], lKnee: [-2, -8], rKnee: [5, -8], arm: [8, -23], backArm: [-2, -21] },
    { bob: 1, lean: 2, lFoot: [-1, 0], rFoot: [1, -3], lKnee: [0, -7], rKnee: [3, -9], arm: [5, -21], backArm: [2, -20] },
    { bob: 0, lean: 2, lFoot: [3, -1], rFoot: [-4, -4], lKnee: [3, -8], rKnee: [-1, -9], arm: [2, -20], backArm: [6, -21] },
    { bob: -1, lean: 2, lFoot: [8, -1], rFoot: [-8, -2], lKnee: [6, -9], rKnee: [-3, -9], arm: [1, -21], backArm: [9, -23] },
    { bob: 0, lean: 2, lFoot: [5, 0], rFoot: [-5, -1], lKnee: [5, -8], rKnee: [-2, -8], arm: [4, -22], backArm: [6, -22] },
    { bob: 1, lean: 2, lFoot: [1, -3], rFoot: [-1, 0], lKnee: [3, -9], rKnee: [0, -7], arm: [8, -23], backArm: [2, -21] },
    { bob: 0, lean: 2, lFoot: [-4, -4], rFoot: [3, -1], lKnee: [-1, -9], rKnee: [3, -8], arm: [11, -24], backArm: [-3, -22] },
  ],
  jump: [
    { bob: -2, lean: 1, lFoot: [-4, -4], rFoot: [6, -7], lKnee: [-1, -11], rKnee: [7, -13], arm: [9, -26], backArm: [-4, -24] },
    { bob: 0, lean: 0, lFoot: [-5, -1], rFoot: [4, -3], lKnee: [-3, -8], rKnee: [5, -9], arm: [10, -23], backArm: [-3, -22] },
  ],
  mine: [
    { bob: -1, lean: -1, lFoot: [-4, 0], rFoot: [5, 0], lKnee: [-3, -7], rKnee: [6, -7], arm: [7, -33], backArm: [5, -31] },
    { bob: 2, lean: 3, lFoot: [-5, 0], rFoot: [6, 0], lKnee: [-3, -6], rKnee: [7, -6], arm: [12, -17], backArm: [8, -19] },
  ],
  attack: [
    { bob: 0, lean: -2, lFoot: [-5, 0], rFoot: [4, 0], lKnee: [-4, -7], rKnee: [5, -7], arm: [-3, -28], backArm: [4, -24] },
    { bob: -1, lean: 1, lFoot: [-4, 0], rFoot: [6, 0], lKnee: [-2, -8], rKnee: [7, -7], arm: [6, -32], backArm: [2, -26] },
    { bob: 1, lean: 3, lFoot: [-6, 0], rFoot: [7, 0], lKnee: [-4, -6], rKnee: [8, -6], arm: [14, -24], backArm: [-4, -21] },
    { bob: 2, lean: 3, lFoot: [-6, 0], rFoot: [7, 0], lKnee: [-4, -6], rKnee: [8, -6], arm: [12, -18], backArm: [-3, -20] },
  ],
};

/**
 * Helper de rasterização com pixels 1x1 e contorno automático.
 */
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
  const pantsMain = isBack ? PALETTE.pantsDark : PALETTE.pantsMid;
  const pantsShade = isBack ? PALETTE.pantsDark : PALETTE.pantsLight;
  const wrapMain = isBack ? PALETTE.wrapDark : PALETTE.wrapLight;

  // Coxa larga (hakama/calça)
  buf.line(hipX - 1, hipY, kneeX - 1, kneeY, pantsMain, 4);
  if (!isBack) {
    buf.line(hipX + 1, hipY + 1, kneeX + 1, kneeY - 1, pantsShade, 1);
  }

  // Canela com faixa (kyahan)
  buf.line(kneeX - 1, kneeY, footX - 1, footY - 2, wrapMain, 3);
  buf.set(footX - 1, footY - 3, PALETTE.wrapDark);
  buf.set(footX + 1, footY - 5, PALETTE.wrapDark);

  // Pé / sandália (zori)
  buf.rect(footX - 2, footY - 1, 5, 1, PALETTE.sandalSole);
  buf.rect(footX - 1, footY - 2, 3, 1, PALETTE.sandalStrap);
}

function drawArm(buf, shoulderX, shoulderY, handX, handY, isBack) {
  const sleeve = isBack ? PALETTE.kimonoDark : PALETTE.kimonoMid;
  const sleeveLight = isBack ? PALETTE.kimonoMid : PALETTE.kimonoLight;
  const wrap = isBack ? PALETTE.wrapDark : PALETTE.wrapLight;

  const midX = (shoulderX + handX) * 0.5;
  const midY = (shoulderY + handY) * 0.5 + 1;

  // Manga larga do quimono
  buf.line(shoulderX, shoulderY, midX, midY, sleeve, 3);
  if (!isBack) {
    buf.line(shoulderX, shoulderY, midX, midY - 1, sleeveLight, 1);
  }

  // Antebraço enfaixado
  buf.line(midX, midY, handX, handY, wrap, 2);

  // Mão (sem arma)
  buf.rect(handX - 1, handY - 1, 3, 3, isBack ? PALETTE.skinDark : PALETTE.skinMid);
  if (!isBack) {
    buf.set(handX + 1, handY - 1, PALETTE.skinLight);
  }
}

/**
 * Desenha o samurai em pixel art no contexto 2D fornecido.
 * Os pés ficam apoiados em (0, 0) e o corpo se estende para cima (~48px).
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
  const torsoTopY = -31 + p.bob;
  const headX = hipX + 1;
  const headY = -36 + p.bob;

  // Perna de trás
  drawLeg(buf, hipX - 2, hipY, p.lKnee[0], p.lKnee[1], p.lFoot[0], p.lFoot[1], true);

  // Braço de trás
  drawArm(buf, hipX, torsoTopY + 3, p.backArm[0], p.backArm[1], true);

  // Perna da frente
  drawLeg(buf, hipX + 1, hipY, p.rKnee[0], p.rKnee[1], p.rFoot[0], p.rFoot[1], false);

  // Cabelo longo atrás das costas
  buf.line(headX - 3, headY, headX - 6, headY + 12, PALETTE.hairDark, 3);
  buf.line(headX - 4, headY + 2, headX - 7, headY + 10, PALETTE.hairMid, 1);

  // Tronco / Quimono azul
  buf.rect(hipX - 4, torsoTopY, 9, 13, PALETTE.kimonoMid);
  buf.rect(hipX - 4, torsoTopY, 2, 13, PALETTE.kimonoDark);
  buf.rect(hipX + 2, torsoTopY + 1, 3, 10, PALETTE.kimonoLight);

  // Gola branca em V
  buf.line(hipX + 2, torsoTopY, hipX + 4, torsoTopY + 4, PALETTE.collar, 1);

  // Aba inferior do quimono sobre a cintura
  buf.rect(hipX - 4, hipY - 1, 9, 4, PALETTE.kimonoDark);
  buf.rect(hipX - 1, hipY, 5, 3, PALETTE.kimonoMid);

  // Faixa vermelha (obi)
  buf.rect(hipX - 4, hipY - 4, 10, 3, PALETTE.sashMid);
  buf.rect(hipX - 4, hipY - 2, 10, 1, PALETTE.sashDark);
  buf.rect(hipX + 1, hipY - 4, 4, 1, PALETTE.sashLight);
  // Ponta solta da faixa
  buf.line(hipX - 3, hipY - 2, hipX - 4, hipY + 3, PALETTE.sashDark, 2);
  buf.set(hipX - 2, hipY, PALETTE.sashMid);

  // Pescoço e cabeça de perfil para a direita
  buf.rect(headX - 1, headY + 4, 3, 2, PALETTE.skinDark);
  buf.rect(headX - 2, headY - 1, 6, 5, PALETTE.skinMid);
  buf.rect(headX + 2, headY, 2, 3, PALETTE.skinLight); // Nariz / bochecha
  buf.set(headX + 4, headY + 1, PALETTE.skinLight); // Ponta do nariz
  buf.set(headX + 2, headY, PALETTE.outline); // Olho
  buf.rect(headX - 3, headY - 1, 2, 5, PALETTE.hairDark); // Costeleta/cabelo

  // Chapéu cônico de palha (kasa)
  const hatBaseY = headY - 2;
  for (let row = 0; row < 6; row++) {
    const halfW = 10 - row * 2;
    const y = hatBaseY - row;
    for (let dx = -halfW; dx <= halfW; dx++) {
      let color = PALETTE.hatMid;
      if (row === 0) color = PALETTE.hatDark;
      else if (dx > halfW * 0.25) color = PALETTE.hatLight;
      if (row >= 4 && dx >= 0) color = PALETTE.hatHighlight;
      if (dx < -halfW * 0.35) color = PALETTE.hatDark;
      buf.set(headX + dx, y, color);
    }
  }
  buf.set(headX, hatBaseY - 6, PALETTE.hatLight); // Ponta do chapéu

  // Braço da frente (sem arma)
  drawArm(buf, hipX + 1, torsoTopY + 3, p.arm[0], p.arm[1], false);

  // Desenha no canvas com contorno escuro
  buf.drawWithOutline(ctx, PALETTE.outline);

  return getHandAnchor(pose, frame);
}
