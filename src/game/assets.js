// Loads the CC0 models and textures, and draws the hand-made canvas
// textures (signs, door plates, posters, ghost faces).

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export const MODEL_FILES = [
  'mounted_fluorescent_lights', 'Television_01', 'television_02', 'korean_fire_extinguisher_01', 'small_wooden_table_01',
  'plastic_monobloc_chair_01', 'SchoolChair_01', 'metal_office_desk', 'steel_frame_shelves_02', 'cardboard_box_01',
  'trashbag', 'plastic_crate_01', 'ornate_mirror_01', 'wall_clock', 'alarm_clock_01', 'football', 'rubber_duck_toy',
  'power_box_01', 'utility_box_01', 'exterior_aircon_unit', 'WetFloorSign_01', 'street_lamp_01', 'vintage_flashlight',
];

const TEXTURE_SETS = {
  wall: 'concrete_wall_008',
  floor: 'concrete_floor_worn_001',
  ceiling: 'ceiling_interior',
  plaster: 'plastered_wall_04',
  floor2: 'worn_concrete_floor',
  rust: 'rusty_metal_02',
  door: 'painted_metal_shutter',
  wood: 'dark_wooden_planks',
  tatami: 'tatami_mat',
};

// Models can ship packed as base64 in assets/models.js (for hosts that
// do not serve .glb files). Falls back to the loose .glb files.
function loadPackedModels() {
  if (window.__MODELS) return Promise.resolve(window.__MODELS);
  return new Promise((res) => {
    const s = document.createElement('script');
    s.src = 'assets/models.js';
    s.onload = () => res(window.__MODELS || null);
    s.onerror = () => res(null);
    document.head.appendChild(s);
  });
}

function b64ToBuffer(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer;
}

export class Assets {
  constructor(renderer) {
    this.renderer = renderer;
    this.models = {};
    this.tex = {};
    this.mats = {};
  }

  async load(onProgress) {
    const gl = new GLTFLoader();
    const tl = new THREE.TextureLoader();
    const jobs = [];
    let done = 0;
    const total = MODEL_FILES.length + Object.keys(TEXTURE_SETS).length * 3;
    const tick = () => onProgress?.(++done / total);
    const packed = await loadPackedModels();
    for (const name of MODEL_FILES)
      jobs.push((packed?.[name]
        ? gl.parseAsync(b64ToBuffer(packed[name]), '')
        : gl.loadAsync(`assets/models/${name}.glb`)).then((g) => {
        g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        this.models[name] = g.scene;
      }).catch(() => console.warn('model missing', name)).finally(tick));
    for (const [key, base] of Object.entries(TEXTURE_SETS)) {
      this.tex[key] = {};
      for (const kind of ['diff', 'nor_gl', 'rough'])
        jobs.push(tl.loadAsync(`assets/textures/${base}_${kind}.webp`).then((t) => {
          t.wrapS = t.wrapT = THREE.RepeatWrapping;
          t.anisotropy = 4;
          if (kind === 'diff') t.colorSpace = THREE.SRGBColorSpace;
          this.tex[key][kind] = t;
        }).catch(() => {}).finally(tick));
    }
    await Promise.all(jobs);
  }

  // A copy of a model, scaled so its height is `h` metres (or its raw size).
  model(name, h = null) {
    const src = this.models[name];
    if (!src) return new THREE.Group();
    const m = src.clone(true);
    if (h) {
      const box = new THREE.Box3().setFromObject(m);
      const s = h / (box.max.y - box.min.y || 1);
      m.scale.setScalar(s);
    }
    return m;
  }

  // A PBR material from a texture set, repeated every `scale` metres.
  material(key, repeatU = 1, repeatV = 1, opts = {}) {
    const id = `${key}:${repeatU}:${repeatV}:${JSON.stringify(opts)}`;
    if (this.mats[id]) return this.mats[id];
    const t = this.tex[key] || {};
    const rep = (tex) => { if (!tex) return null; const c = tex.clone(); c.repeat.set(repeatU, repeatV); c.needsUpdate = true; return c; };
    const m = new THREE.MeshStandardMaterial({
      map: rep(t.diff), normalMap: rep(t.nor_gl), roughnessMap: rep(t.rough), roughness: 1, metalness: 0, ...opts,
    });
    this.mats[id] = m;
    return m;
  }
}

// ---------- canvas textures ----------
export const JP_FONT = '"Noto Serif JP", "Hiragino Mincho ProN", "Yu Mincho", serif';
export const JP_SANS = '"Noto Sans JP", "Hiragino Sans", "Yu Gothic", sans-serif';

export function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function grime(g, w, h, n = 60, a = 0.08) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = `rgba(40,30,20,${Math.random() * a})`;
    g.beginPath();
    g.arc(Math.random() * w, Math.random() * h, Math.random() * w * 0.12, 0, 7);
    g.fill();
  }
}

export function doorPlate(num, name) {
  return canvasTexture(256, 128, (g, w, h) => {
    g.fillStyle = '#d9d4c4'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#555'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6);
    g.fillStyle = '#222'; g.font = `bold 64px ${JP_SANS}`; g.textAlign = 'center';
    g.fillText(num, w * 0.33, 84);
    g.font = `48px ${JP_FONT}`; g.fillText(name, w * 0.76, 82);
    grime(g, w, h, 20, 0.15);
  });
}

export function floorSign(n) {
  return canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = 'rgba(0,0,0,0)'; g.clearRect(0, 0, w, h);
    g.fillStyle = '#b8b1a0'; g.font = `bold 170px ${JP_SANS}`; g.textAlign = 'center';
    g.fillText(`${n}F`, w / 2, 190);
    grime(g, w, h, 30, 0.3);
  });
}

export function textSign(lines, { bg = '#1d6b3a', fg = '#e8f5e8', w = 512, h = 192, size = 64, font = JP_SANS } = {}) {
  return canvasTexture(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach((l, i) => { g.font = `bold ${i ? size * 0.55 : size}px ${font}`; g.fillText(l, w / 2, h * ((i + 1) / (lines.length + 1))); });
    grime(g, w, h, 25, 0.2);
  });
}

export function vendingFront() {
  return canvasTexture(256, 512, (g, w, h) => {
    g.fillStyle = '#e9eef0'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#c0302a'; g.fillRect(0, 0, w, 60);
    g.fillStyle = '#fff'; g.font = `bold 36px ${JP_SANS}`; g.textAlign = 'center'; g.fillText('つめた〜い', w / 2, 44);
    const cols = ['#2b6cb0', '#c53030', '#2f855a', '#d69e2e', '#553c9a', '#1a202c', '#dd6b20', '#38a169'];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) {
      g.fillStyle = cols[(r * 6 + c * 5) % cols.length];
      g.fillRect(14 + c * 39, 80 + r * 110, 28, 70);
      g.fillStyle = '#ddd'; g.fillRect(14 + c * 39, 156 + r * 110, 28, 12);
      g.fillStyle = '#111'; g.font = `12px ${JP_SANS}`; g.fillText('120', 28 + c * 39, 166 + r * 110);
    }
    g.fillStyle = '#222'; g.fillRect(30, 420, w - 60, 70);
    grime(g, w, h, 40, 0.12);
  });
}

export function windowGrid(cols = 8, rows = 5) {
  return canvasTexture(512, 320, (g, w, h) => {
    g.fillStyle = '#0b0d10'; g.fillRect(0, 0, w, h);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const lit = Math.random() < 0.18;
      g.fillStyle = lit ? (Math.random() < 0.5 ? '#e6c68a' : '#9fc1d8') : '#14171c';
      g.fillRect(10 + c * (w / cols), 12 + r * (h / rows), w / cols - 22, h / rows - 26);
    }
  });
}

export function poster(lines) {
  return canvasTexture(256, 360, (g, w, h) => {
    g.fillStyle = '#e8e0cc'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#7a1414'; g.font = `bold 34px ${JP_FONT}`; g.textAlign = 'center';
    lines.forEach((l, i) => g.fillText(l, w / 2, 60 + i * 52));
    grime(g, w, h, 50, 0.18);
  });
}

// The pale face of a ghost: hollow eyes, a long dark mouth.
export function ghostFace({ child = false, smile = false, kenta = false } = {}) {
  return canvasTexture(256, 256, (g, w, h) => {
    const grd = g.createRadialGradient(w / 2, h * 0.45, 10, w / 2, h / 2, w * 0.6);
    grd.addColorStop(0, kenta ? '#b9b2a8' : '#d8d6d0'); grd.addColorStop(1, kenta ? '#6c665f' : '#8d8a84');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    // veins
    g.strokeStyle = 'rgba(70,70,110,0.25)'; g.lineWidth = 1.2;
    for (let i = 0; i < 14; i++) { g.beginPath(); let x = Math.random() * w, y = Math.random() * h; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (Math.random() - 0.5) * 30; y += (Math.random() - 0.5) * 30; g.lineTo(x, y); } g.stroke(); }
    const eyeY = h * 0.47, dx = w * 0.12;
    for (const s of [-1, 1]) {
      const eg = g.createRadialGradient(w / 2 + s * dx, eyeY, 2, w / 2 + s * dx, eyeY, 26);
      eg.addColorStop(0, '#000'); eg.addColorStop(0.6, '#0a0606'); eg.addColorStop(1, 'rgba(30,10,10,0)');
      g.fillStyle = eg; g.beginPath(); g.ellipse(w / 2 + s * dx, eyeY, 24, child ? 22 : 18, 0, 0, 7); g.fill();
      g.fillStyle = kenta ? '#000' : '#eee'; g.beginPath(); g.arc(w / 2 + s * dx + 2, eyeY + 2, 2.2, 0, 7); g.fill();
      // tear streaks
      g.strokeStyle = 'rgba(40,0,0,0.55)'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(w / 2 + s * dx, eyeY + 16); g.bezierCurveTo(w / 2 + s * dx + 4, eyeY + 50, w / 2 + s * dx - 3, eyeY + 80, w / 2 + s * dx + 2, eyeY + 110); g.stroke();
    }
    g.fillStyle = '#120606';
    g.beginPath();
    if (smile) { g.moveTo(w * 0.3, h * 0.68); g.quadraticCurveTo(w / 2, h * 0.8, w * 0.7, h * 0.68); g.quadraticCurveTo(w / 2, h * 0.74, w * 0.3, h * 0.68); }
    else g.ellipse(w / 2, h * 0.72, w * 0.05, h * 0.07, 0, 0, 7);
    g.fill();
  });
}

// Long hair strands with transparency.
export function hairTexture() {
  return canvasTexture(256, 512, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      const x = Math.random() * w;
      g.strokeStyle = `rgba(${5 + Math.random() * 12},${5 + Math.random() * 8},${6 + Math.random() * 10},${0.5 + Math.random() * 0.5})`;
      g.lineWidth = 0.6 + Math.random() * 1.6;
      g.beginPath(); g.moveTo(x, 0);
      g.bezierCurveTo(x + (Math.random() - 0.5) * 20, h * 0.3, x + (Math.random() - 0.5) * 30, h * 0.6, x + (Math.random() - 0.5) * 40, h * (0.75 + Math.random() * 0.25));
      g.stroke();
    }
  });
}

export function noteTexture(text) {
  return canvasTexture(256, 320, (g, w, h) => {
    g.fillStyle = '#efe8d6'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(80,110,160,0.35)';
    for (let y = 40; y < h; y += 24) { g.beginPath(); g.moveTo(10, y); g.lineTo(w - 10, y); g.stroke(); }
    g.fillStyle = '#2a2430'; g.font = `20px ${JP_FONT}`;
    text.split('\n').forEach((l, i) => g.fillText(l, 18, 34 + i * 24));
    grime(g, w, h, 30, 0.15);
  });
}
