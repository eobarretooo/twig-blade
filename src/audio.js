// Sound made on the fly with WebAudio: strikes, steps, digging, the forge, and calm koto music in the hirajoshi scale.

let AC = null, master = null, sfxBus = null, musicBus = null, delay = null, noiseBuf = null, windGain = null, rainGain = null;
let musicOn = true;
try { musicOn = localStorage.getItem("lamina-musica") !== "0"; } catch {}

export function initAudio() {
  if (AC) { AC.resume?.(); return; }
  try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  const comp = AC.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.ratio.value = 4;
  master = AC.createGain();
  master.gain.value = 0.9;
  master.connect(comp).connect(AC.destination);
  sfxBus = AC.createGain();
  sfxBus.connect(master);
  musicBus = AC.createGain();
  musicBus.gain.value = musicOn ? 0.55 : 0;
  musicBus.connect(master);
  delay = AC.createDelay(1);
  delay.delayTime.value = 0.36;
  const fb = AC.createGain(), wet = AC.createGain();
  fb.gain.value = 0.3;
  wet.gain.value = 0.35;
  delay.connect(fb).connect(delay);
  delay.connect(wet).connect(musicBus);
  const n = AC.sampleRate * 2;
  noiseBuf = AC.createBuffer(1, n, AC.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  // soft wind outdoors
  const src = AC.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const lp = AC.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 420;
  windGain = AC.createGain();
  windGain.gain.value = 0;
  src.connect(lp).connect(windGain).connect(musicBus);
  src.start();
  // rain: hissing noise, on the effects volume
  const rs = AC.createBufferSource();
  rs.buffer = noiseBuf;
  rs.loop = true;
  rs.playbackRate.value = 0.93;
  const hp = AC.createBiquadFilter();
  hp.type = "bandpass";
  hp.frequency.value = 2600;
  hp.Q.value = 0.5;
  rainGain = AC.createGain();
  rainGain.gain.value = 0;
  rs.connect(hp).connect(rainGain).connect(sfxBus);
  rs.start();
  AC.resume?.();
  startMusic();
}
export const audioReady = () => !!AC;
export function setMusic(on) {
  musicOn = on;
  try { localStorage.setItem("lamina-musica", on ? "1" : "0"); } catch {}
  if (musicBus) musicBus.gain.setTargetAtTime(on ? 0.55 : 0, AC.currentTime, 0.2);
}
export const musicIsOn = () => musicOn;

// ---- pieces
const now = () => AC.currentTime;
function env(g, t, a, peak, dur) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + dur);
}
function tone(f0, f1, dur, type = "sine", vol = 0.05, at = 0, bus = sfxBus) {
  if (!AC) return;
  const t = now() + at, o = AC.createOscillator(), g = AC.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  env(g, t, 0.004, vol, dur);
  o.connect(g).connect(bus);
  o.start(t);
  o.stop(t + dur + 0.05);
}
function noise(dur, vol, type = "lowpass", f0 = 1000, f1 = f0, q = 0.8, at = 0, bus = sfxBus) {
  if (!AC) return;
  const t = now() + at, s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
  s.buffer = noiseBuf;
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(f0, t);
  f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
  env(g, t, 0.003, vol, dur);
  s.connect(f).connect(g).connect(bus);
  s.start(t, Math.random() * 1.5);
  s.stop(t + dur + 0.05);
}
function clang(f, vol, at = 0) {
  [[1, 1, 0.7], [2.32, 0.5, 0.45], [4.25, 0.3, 0.3], [6.63, 0.16, 0.18]].forEach(([m, a, d]) => tone(f * m, f * m * 0.995, d, "sine", vol * a, at));
  noise(0.03, vol * 0.8, "highpass", 3000, 3000, 0.7, at);
}

// steel ringing after a katana cut: a few inharmonic partials that fade fast
function shing(vol, at = 0, pitch = 1) {
  [[3150, 1, 0.42], [4730, 0.7, 0.34], [6280, 0.45, 0.26], [8090, 0.3, 0.18]].forEach(([f, a, d]) => tone(f * pitch, f * pitch * 0.992, d, "sine", vol * a, at));
}

// materials: 0 dirt/grass, 1 stone/ore, 2 wood
export const SFX = {
  swing(step = 0, metal = false) {
    const up = step * 300;
    // the blade cutting the air: a quick rising whoosh, then the tail
    noise(0.09, 0.16, "bandpass", 450 + up, 2400 + up, 1.4);
    noise(0.16, 0.12, "bandpass", 2600 + up, 700, 1.8, 0.06);
    if (metal) {
      // katana "shing": thin air cut plus the steel ringing
      noise(0.1, 0.1, "highpass", 7000, 2600, 0.9, 0.02);
      shing(0.03 + step * 0.004, 0.015, 1 + step * 0.04);
    } else noise(0.12, 0.08, "bandpass", 1800 + up, 4200, 2, 0.03);
  },
  impact(kind) {
    if (kind === "metal") {
      // the cut: a sharp slice through the body, a short ring and a low thump
      noise(0.035, 0.28, "highpass", 4200, 4200, 0.7);
      noise(0.13, 0.2, "bandpass", 3400, 500, 1.5, 0.01);
      shing(0.035, 0.02, 1.06);
      tone(140, 55, 0.13, "sine", 0.2);
    } else { tone(230, 110, 0.09, "sine", 0.22); noise(0.05, 0.16, "bandpass", 1500, 900, 1.2); }
    // squashed slime
    noise(0.14, 0.16, "lowpass", 1200, 300, 1);
    tone(380, 140, 0.12, "triangle", 0.06);
  },
  finisher(metal = false) {
    if (metal) { shing(0.04, 0, 0.94); noise(0.2, 0.14, "highpass", 6500, 2200, 0.8); }
    tone(110, 32, 0.7, "sine", 0.4);
    noise(0.55, 0.3, "lowpass", 900, 120, 0.8);
    noise(0.25, 0.12, "highpass", 3000, 1200, 0.7);
    clang(440, 0.05, 0.02);
  },
  kill() { tone(320, 940, 0.12, "triangle", 0.07); noise(0.22, 0.14, "lowpass", 1400, 300, 0.8); },
  step(mat) {
    if (mat === 1) { noise(0.035, 0.05, "highpass", 1600, 1600, 0.8); tone(700, 500, 0.03, "triangle", 0.012); }
    else if (mat === 2) noise(0.045, 0.06, "bandpass", 900, 700, 1.4);
    else noise(0.05, 0.06, "lowpass", 700, 400, 0.7);
  },
  land(mat) { tone(150, 50, 0.13, "sine", 0.16); noise(0.1, 0.12, "lowpass", mat === 1 ? 1400 : 600, 200, 0.7); },
  jump() { noise(0.12, 0.08, "bandpass", 500, 1400, 1.2); tone(260, 420, 0.08, "triangle", 0.025); },
  airJump() { noise(0.16, 0.1, "bandpass", 900, 2600, 1.5); tone(520, 1040, 0.1, "triangle", 0.03); tone(1568, 1568, 0.12, "sine", 0.015, 0.04); },
  climb() { noise(0.05, 0.035, "bandpass", 1200, 800, 1.2); },
  dig(mat) {
    if (mat === 1) { tone(980 + Math.random() * 160, 760, 0.06, "triangle", 0.05); noise(0.03, 0.08, "highpass", 2200, 2200, 0.8); }
    else if (mat === 2) { tone(260, 150, 0.06, "sine", 0.12); noise(0.04, 0.1, "bandpass", 1100, 800, 1.2); }
    else noise(0.07, 0.12, "lowpass", 900, 300, 0.8);
  },
  brk(mat) {
    if (mat === 1) { noise(0.16, 0.2, "highpass", 1800, 600, 0.7); tone(700, 300, 0.1, "triangle", 0.04); noise(0.05, 0.08, "highpass", 2500, 2500, 0.8, 0.07); noise(0.04, 0.06, "highpass", 2200, 2200, 0.8, 0.13); }
    else if (mat === 2) { tone(200, 90, 0.14, "sine", 0.18); noise(0.12, 0.14, "bandpass", 800, 400, 1); }
    else { noise(0.16, 0.2, "lowpass", 1100, 200, 0.8); tone(140, 60, 0.1, "sine", 0.08); }
  },
  place() { tone(200, 120, 0.07, "sine", 0.14); noise(0.04, 0.08, "lowpass", 900, 400, 0.8); },
  pick() { tone(1046, 1046, 0.1, "triangle", 0.05); tone(1568, 1568, 0.16, "triangle", 0.045, 0.06); },
  level() {
    [587, 698, 880, 1046, 1175].forEach((f, i) => tone(f, f, 0.22, "triangle", 0.06, i * 0.08));
    tone(2349, 2349, 0.5, "sine", 0.02, 0.4);
    noise(0.5, 0.04, "highpass", 5000, 8000, 0.7, 0.35);
  },
  hurt() { tone(300, 90, 0.24, "sawtooth", 0.05); noise(0.08, 0.14, "lowpass", 1600, 400, 0.8); },
  forge(vol = 1) { clang(660, 0.09 * vol); },
  forgeFar(vol) { if (vol > 0.04) clang(660, 0.05 * vol); },
  dash() { noise(0.24, 0.2, "bandpass", 300, 3200, 1.4); tone(200, 900, 0.18, "sawtooth", 0.03); },
  hop(vol) { if (vol > 0.05) tone(200, 420, 0.07, "sine", 0.05 * vol); },
  talk() { tone(660, 700, 0.05, "triangle", 0.035); },
  quest() { [784, 988, 1175, 1568].forEach((f, i) => tone(f, f, 0.3, "triangle", 0.05, i * 0.1)); clang(1320, 0.02, 0.4); },
  drip(vol) { tone(1400, 700, 0.09, "sine", 0.04 * vol); },
  thunder() { noise(2.6, 0.5, "lowpass", 260, 60, 0.6); noise(0.5, 0.25, "lowpass", 900, 200, 0.8); },
};

// ---- music: koto in the hirajoshi scale (D, E, F, A, B flat)
const SCALE = [0, 2, 3, 7, 8];
let step = 0, idx = 5, nextT = 0, timer = null, mood = "out";
let rainLv = -1;
export function setRain(v) {
  if (!rainGain || Math.abs(v - rainLv) < 0.02) return;
  rainLv = v;
  rainGain.gain.setTargetAtTime(v * 0.16, AC.currentTime, 0.5);
}
export function setMood(m, wind) {
  mood = m;
  if (windGain) windGain.gain.setTargetAtTime(wind, AC.currentTime, 1.5);
}
const freqOf = (i, base) => base * Math.pow(2, (SCALE[((i % 5) + 5) % 5] + 12 * Math.floor(i / 5)) / 12);
function pluck(f, t, vol) {
  const o = AC.createOscillator(), o2 = AC.createOscillator(), g = AC.createGain(), g2 = AC.createGain(), lp = AC.createBiquadFilter();
  o.type = "triangle";
  o2.type = "sine";
  o.frequency.value = f;
  o2.frequency.value = f * 2.01;
  lp.type = "lowpass";
  lp.frequency.setValueAtTime(3200, t);
  lp.frequency.exponentialRampToValueAtTime(700, t + 0.8);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
  g2.gain.value = 0.35;
  o.connect(lp);
  o2.connect(g2).connect(lp);
  lp.connect(g);
  g.connect(musicBus);
  g.connect(delay);
  o.start(t); o2.start(t);
  o.stop(t + 1.7); o2.stop(t + 1.7);
}
function pad(f, t, dur, vol) {
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = "sine";
  o.frequency.value = f;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.4);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(musicBus);
  o.start(t);
  o.stop(t + dur + 0.1);
}
function startMusic() {
  nextT = AC.currentTime + 0.5;
  timer = setInterval(() => {
    if (!AC || AC.state !== "running") return;
    while (nextT < AC.currentTime + 0.3) {
      const cave = mood === "cave", beat = cave ? 0.62 : 0.42, base = cave ? 146.83 : 293.66;
      if (step % 16 === 0) { pad(base / 2, nextT, beat * 14, cave ? 0.05 : 0.035); pad((base / 2) * 1.498, nextT + beat * 2, beat * 10, 0.02); }
      if (Math.random() < (cave ? 0.3 : 0.5)) {
        idx = Math.max(0, Math.min(11, idx + [-2, -1, -1, 1, 1, 2, 0][(Math.random() * 7) | 0]));
        pluck(freqOf(idx, base), nextT, cave ? 0.05 : 0.06);
        if (!cave && step % 8 === 4 && Math.random() < 0.5) pluck(freqOf(idx - 3, base), nextT + 0.02, 0.035);
      }
      step++;
      nextT += beat * (Math.random() < 0.12 ? 2 : 1);
    }
  }, 100);
}
