/**
 * Módulo ES: Slime em pixel art detalhado (~22px de altura na grade nativa)
 * Base ancorada em (0, 0), corpo para cima (y negativo), fundo transparente.
 * Desenha apenas com ctx.fillRect de 1x1 pixel.
 */

export const PALETTE = {
  outline: '#141916',
  bodyDeep: '#33523b',
  bodyDark: '#476e50',
  bodyMid: '#689470',
  bodyLight: '#8bb891',
  bodyBright: '#b4dbb8',
  specular: '#dcf5de',
  eyeWhite: '#f4f7f4',
  eyeShade: '#c6d1c8',
  pupil: '#151816',
};

export const POSE_FRAMES = {
  idle: 4,
  move: 6,
  jump: 3,
  attack: 4,
};

const ANIMATIONS = {
  idle: [
    { scaleX: 1.0, scaleY: 1.0, yOff: 0, eyeYOff: 0, pupilX: 1 },
    { scaleX: 1.04, scaleY: 0.93, yOff: 0, eyeYOff: 1, pupilX: 1 },
    { scaleX: 0.97, scaleY: 1.05, yOff: 0, eyeYOff: 0, pupilX: 1 },
    { scaleX: 1.02, scaleY: 0.97, yOff: 0, eyeYOff: 0, pupilX: 1 },
  ],
  move: [
    { scaleX: 1.12, scaleY: 0.84, yOff: 0, eyeYOff: 1, pupilX: 1 },
    { scaleX: 0.94, scaleY: 1.12, yOff: -2, eyeYOff: 0, pupilX: 2 },
    { scaleX: 0.9, scaleY: 1.16, yOff: -4, eyeYOff: -1, pupilX: 2 },
    { scaleX: 0.96, scaleY: 1.06, yOff: -3, eyeYOff: 0, pupilX: 2 },
    { scaleX: 1.15, scaleY: 0.8, yOff: 0, eyeYOff: 1, pupilX: 1 },
    { scaleX: 1.03, scaleY: 0.96, yOff: 0, eyeYOff: 0, pupilX: 1 },
  ],
  jump: [
    { scaleX: 1.14, scaleY: 0.78, yOff: 0, eyeYOff: 1, pupilX: 1 },
    { scaleX: 0.88, scaleY: 1.22, yOff: -6, eyeYOff: -1, pupilX: 2 },
    { scaleX: 0.95, scaleY: 1.08, yOff: -4, eyeYOff: 0, pupilX: 1 },
  ],
  attack: [
    { scaleX: 0.86, scaleY: 1.16, yOff: -2, eyeYOff: -1, pupilX: 2 },
    { scaleX: 1.24, scaleY: 0.72, yOff: 0, eyeYOff: 1, pupilX: 2 },
    { scaleX: 1.18, scaleY: 0.78, yOff: 0, eyeYOff: 1, pupilX: 2 },
    { scaleX: 1.0, scaleY: 1.0, yOff: 0, eyeYOff: 0, pupilX: 1 },
  ],
};

function createPixelBuffer() {
  const map = new Map();
  const key = (x, y) => `${Math.round(x)},${Math.round(y)}`;

  return {
    set(x, y, color) {
      map.set(key(x, y), { x: Math.round(x), y: Math.round(y), c: color });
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

/**
 * Desenha o slime em pixel art com base em (0, 0).
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {'idle'|'move'|'jump'|'attack'} pose
 * @param {number} frame
 */
export function drawSlime(ctx, pose = 'idle', frame = 0) {
  const list = ANIMATIONS[pose] || ANIMATIONS.idle;
  const idx = ((Math.floor(frame) % list.length) + list.length) % list.length;
  const st = list[idx];
  const buf = createPixelBuffer();

  const height = Math.max(8, Math.round(18 * st.scaleY));
  const baseHalfW = Math.max(5, Math.round(11 * st.scaleX));

  // Corpo em domo gelatinoso (y vai de -height até -1)
  for (let row = 0; row < height; row++) {
    const t = height > 1 ? row / (height - 1) : 1; // 0 no topo, 1 na base
    // Curva orgânica: arredondada no topo, levemente bojuda e assentada na base
    const curve = Math.pow(1 - t, 0.62);
    const halfW = Math.max(2, Math.round(baseHalfW * (1 - curve * 0.78)));
    const y = -height + row + st.yOff;

    for (let dx = -halfW; dx <= halfW; dx++) {
      const nx = halfW > 0 ? dx / halfW : 0; // -1 esquerda, +1 direita
      let color = PALETTE.bodyMid;

      // Base mais densa e sombreada
      if (t > 0.82) {
        color = dx < -halfW * 0.4 ? PALETTE.bodyDark : PALETTE.bodyDeep;
      } else if (t > 0.64) {
        color = nx < -0.55 ? PALETTE.bodyMid : PALETTE.bodyDark;
      } else if (nx < -0.45 && t < 0.65) {
        // Iluminação lateral esquerda
        color = t < 0.35 ? PALETTE.bodyBright : PALETTE.bodyLight;
      } else if (nx > 0.55 && t < 0.55) {
        color = PALETTE.bodyDark;
      }

      // Micro-bolha interna translúcida na massa
      if (row === Math.round(height * 0.55) && dx === Math.round(halfW * 0.45)) {
        color = PALETTE.bodyLight;
      }
      if (row === Math.round(height * 0.72) && dx === Math.round(-halfW * 0.35)) {
        color = PALETTE.bodyDeep;
      }

      buf.set(dx, y, color);
    }
  }

  // Realce brilhante (brilho de gelatina / humidade) no lado superior esquerdo
  const hiTopY = -height + Math.max(2, Math.round(height * 0.2)) + st.yOff;
  const hiLen = Math.max(2, Math.round(height * 0.32));
  for (let i = 0; i < hiLen; i++) {
    const hx = -Math.max(2, Math.round(baseHalfW * 0.45)) + (i > hiLen * 0.6 ? 1 : 0);
    buf.set(hx, hiTopY + i, PALETTE.specular);
  }
  // Pequeno pingo de brilho isolado
  buf.set(
    -Math.max(2, Math.round(baseHalfW * 0.25)),
    -height + Math.max(2, Math.round(height * 0.16)) + st.yOff,
    PALETTE.bodyBright
  );

  // Olhos simples de pixel art (dois olhos brancos com pupila escura)
  const eyeY = -Math.max(5, Math.round(height * 0.56)) + st.yOff + st.eyeYOff;
  const leftEyeX = -2;
  const rightEyeX = 2;

  for (const ex of [leftEyeX, rightEyeX]) {
    buf.set(ex, eyeY, PALETTE.eyeShade);
    buf.set(ex + 1, eyeY, PALETTE.eyeWhite);
    buf.set(ex, eyeY + 1, PALETTE.eyeWhite);
    buf.set(ex + 1, eyeY + 1, PALETTE.eyeWhite);
    // Pupila
    buf.set(ex + (st.pupilX > 1 ? 1 : 0), eyeY + 1, PALETTE.pupil);
  }

  buf.drawWithOutline(ctx, PALETTE.outline);
}
