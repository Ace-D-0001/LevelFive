// Random lived-in clutter and corridor flyers, scattered once a floor is
// built. Everything is placed against walls and checked against colliders,
// doors and interactables so it never blocks the way.

import * as THREE from 'three';
import { CORRIDOR, DOOR_X } from './building.js';
import { makePoster } from './posters.js';
import { canvasTexture } from './assets.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const rand = (a, b) => a + Math.random() * (b - a);
const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o });

function mesh(geo, mat, x = 0, y = 0, z = 0, g) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; g?.add(m); return m; }

// Each maker returns { obj, w, d } (footprint in metres, before rotation).
const MAKERS = {
  umbrellaStand() {
    const g = new THREE.Group();
    mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.45, 14, 1, true), M(0x3a4a3a, { side: THREE.DoubleSide, metalness: 0.4 }), 0, 0.225, 0, g);
    for (let i = 0; i < 3; i++) {
      const u = new THREE.Group();
      const c = pick([0x1a1a1a, 0x7a1414, 0x1a2a5a, 0xdddddd]);
      mesh(new THREE.ConeGeometry(0.045, 0.62, 8), M(c), 0, 0.55, 0, u);
      mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.25, 5), M(0x444444, { metalness: 0.8 }), 0, 0.95, 0, u);
      mesh(new THREE.TorusGeometry(0.03, 0.008, 5, 10, Math.PI), M(0x3a2010), 0.03, 1.07, 0, u);
      u.position.set(rand(-0.05, 0.05), 0, rand(-0.05, 0.05)); u.rotation.set(rand(-0.12, 0.12), rand(0, 6), rand(-0.12, 0.12));
      g.add(u);
    }
    return { obj: g, w: 0.3, d: 0.3 };
  },
  plant() {
    const g = new THREE.Group();
    mesh(new THREE.CylinderGeometry(0.17, 0.12, 0.3, 14), M(0x9a4a2a), 0, 0.15, 0, g);
    mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.02, 14), M(0x2a1a10), 0, 0.29, 0, g);
    const dead = Math.random() < 0.6;
    const leaf = M(dead ? 0x5a4a28 : 0x2f5a2a, { side: THREE.DoubleSide });
    for (let i = 0; i < 9; i++) {
      const l = mesh(new THREE.PlaneGeometry(0.08, rand(0.35, 0.6)), leaf, 0, 0, 0, g);
      l.geometry.translate(0, l.geometry.parameters.height / 2, 0);
      l.position.y = 0.3; l.rotation.set(rand(0.2, dead ? 1.3 : 0.6), (i / 9) * Math.PI * 2, 0, 'YXZ');
    }
    return { obj: g, w: 0.36, d: 0.36 };
  },
  newspapers() {
    const g = new THREE.Group();
    const n = Math.floor(rand(4, 9));
    for (let i = 0; i < n; i++) { const p = mesh(new THREE.BoxGeometry(0.4, 0.04, 0.29), M(pick([0xd8d0bc, 0xcfc6ae, 0xe2dccb])), 0, 0.02 + i * 0.041, 0, g); p.rotation.y = rand(-0.12, 0.12); }
    mesh(new THREE.BoxGeometry(0.42, 0.005, 0.012), M(0x6a5a3a), 0, n * 0.041 + 0.003, 0, g);
    return { obj: g, w: 0.45, d: 0.33 };
  },
  tricycle() {
    // A child's red tricycle. Nobody on this floor has children.
    const g = new THREE.Group();
    const red = M(0xa01818, { metalness: 0.3, roughness: 0.5 }), blk = M(0x111111);
    const wheel = (r, x, z) => { const w = mesh(new THREE.TorusGeometry(r, 0.02, 6, 18), blk, x, r, z, g); w.rotation.y = Math.PI / 2; };
    wheel(0.16, 0, -0.22); wheel(0.1, -0.15, 0.2); wheel(0.1, 0.15, 0.2);
    mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.45, 6), red, 0, 0.24, 0, g).rotation.x = Math.PI / 2 - 0.4;
    mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.32, 6), red, 0, 0.1, 0.2, g).rotation.z = Math.PI / 2;
    mesh(new THREE.BoxGeometry(0.14, 0.03, 0.12), blk, 0, 0.32, 0.08, g);
    mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.36, 6), red, 0, 0.48, -0.2, g).rotation.z = Math.PI / 2;
    return { obj: g, w: 0.4, d: 0.55 };
  },
  bucket() {
    const g = new THREE.Group();
    mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.28, 14, 1, true), M(pick([0x2a5a9a, 0xb0a020, 0x8a8a8a]), { side: THREE.DoubleSide }), 0, 0.14, 0, g);
    mesh(new THREE.CircleGeometry(0.12, 14), M(0x222222), 0, 0.01, 0, g).rotation.x = -Math.PI / 2;
    const mop = mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.3, 6), M(0x8a6a3a), 0.03, 0.7, 0, g); mop.rotation.z = 0.25;
    mesh(new THREE.CylinderGeometry(0.09, 0.05, 0.18, 10), M(0x9a9488), -0.12, 0.1, 0, g);
    return { obj: g, w: 0.34, d: 0.34 };
  },
  kokeshi() {
    // A wooden kokeshi doll that always ends up facing you.
    const g = new THREE.Group();
    mesh(new THREE.CylinderGeometry(0.05, 0.065, 0.24, 14), M(0xd8b070), 0, 0.12, 0, g);
    const face = canvasTexture(64, 64, (c) => { c.fillStyle = '#f2e0c0'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#111'; c.fillRect(0, 0, 64, 20); c.fillRect(20, 30, 6, 2); c.fillRect(38, 30, 6, 2); c.fillStyle = '#b01818'; c.fillRect(29, 42, 6, 4); });
    const head = mesh(new THREE.SphereGeometry(0.065, 16, 12), new THREE.MeshStandardMaterial({ map: face, roughness: 0.6 }), 0, 0.3, 0, g);
    head.rotation.y = -Math.PI / 2;
    for (let i = 0; i < 3; i++) mesh(new THREE.TorusGeometry(0.056, 0.006, 5, 14), M(pick([0xb01818, 0x1a6a3a, 0x1a2a6a])), 0, 0.06 + i * 0.06, 0, g).rotation.x = Math.PI / 2;
    g.userData.watch = true;
    return { obj: g, w: 0.14, d: 0.14 };
  },
  books() {
    const g = new THREE.Group();
    let y = 0;
    for (let i = 0; i < Math.floor(rand(4, 10)); i++) { const h = rand(0.02, 0.04); const b = mesh(new THREE.BoxGeometry(rand(0.17, 0.23), h, rand(0.12, 0.16)), M(pick([0xb03030, 0x2a5a8a, 0xd0c040, 0x3a7a3a, 0xeeeeee, 0x222222])), 0, y + h / 2, 0, g); b.rotation.y = rand(-0.3, 0.3); y += h; }
    return { obj: g, w: 0.26, d: 0.22 };
  },
  shoes() {
    const g = new THREE.Group();
    const c = pick([0x1a1a1a, 0x5a3a20, 0xb01818, 0xdddddd]);
    for (const x of [-0.06, 0.06]) { const s = mesh(new THREE.BoxGeometry(0.09, 0.07, 0.25), M(c), x, 0.035, 0, g); s.rotation.y = rand(-0.2, 0.2); }
    return { obj: g, w: 0.22, d: 0.28, noCollide: true };
  },
  bottles() {
    const g = new THREE.Group();
    for (let i = 0; i < Math.floor(rand(2, 5)); i++) {
      const b = mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.2, 10), new THREE.MeshStandardMaterial({ color: pick([0xe8f0f0, 0x3a6a3a, 0x6a3a1a]), transparent: true, opacity: 0.7, roughness: 0.1 }), rand(-0.08, 0.08), 0.1, rand(-0.06, 0.06), g);
      if (Math.random() < 0.3) { b.rotation.z = Math.PI / 2; b.position.y = 0.035; }
    }
    return { obj: g, w: 0.22, d: 0.18, noCollide: true };
  },
  cone() {
    const g = new THREE.Group();
    mesh(new THREE.BoxGeometry(0.3, 0.03, 0.3), M(0xd05010), 0, 0.015, 0, g);
    mesh(new THREE.ConeGeometry(0.11, 0.5, 14), M(0xe06010), 0, 0.27, 0, g);
    mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.07, 14), M(0xeeeeee), 0, 0.25, 0, g);
    return { obj: g, w: 0.3, d: 0.3 };
  },
  lantern() {
    // Red paper lantern hanging from the ceiling (no footprint).
    const g = new THREE.Group();
    const tex = canvasTexture(128, 128, (c) => { c.fillStyle = '#b01a12'; c.fillRect(0, 0, 128, 128); c.strokeStyle = '#6a0a08'; for (let y = 0; y < 128; y += 10) { c.beginPath(); c.moveTo(0, y); c.lineTo(128, y); c.stroke(); } c.fillStyle = '#111'; c.font = 'bold 52px "Noto Serif JP", serif'; c.textAlign = 'center'; c.fillText('祭', 64, 84); });
    mesh(new THREE.SphereGeometry(0.17, 16, 12), new THREE.MeshStandardMaterial({ map: tex, emissive: 0x401008, roughness: 0.9 }), 0, CORRIDOR.h - 0.45, 0, g).scale.y = 1.25;
    mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.2, 4), M(0x111111), 0, CORRIDOR.h - 0.12, 0, g);
    return { obj: g, w: 0, d: 0, noCollide: true, hang: true };
  },
};

const CORRIDOR_WALL = ['newspapers', 'tricycle', 'bucket', 'books', 'cone', 'umbrellaStand', 'plant', 'bottles'];
const CORRIDOR_RAIL = ['plant', 'umbrellaStand', 'plant', 'bottles'];
const ROOM = ['books', 'kokeshi', 'plant', 'newspapers', 'bottles', 'bucket', 'shoes', 'books'];
const MODELS = ['cardboard_box_01', 'plastic_crate_01', 'plastic_monobloc_chair_01', 'SchoolChair_01'];

export function scatter(game, f) {
  const placed = [];
  const blocked = (x0, x1, z0, z1, pad = 0.12) => {
    for (const c of f.colliders) if (c.on && c.x0 < x1 + pad && c.x1 > x0 - pad && c.z0 < z1 + pad && c.z1 > z0 - pad && !c.tag?.startsWith?.('door')) return true;
    for (const it of f.interactables) { it.obj.updateWorldMatrix(true, false); const e = it.obj.matrixWorld.elements; if (e[12] > x0 - 0.5 && e[12] < x1 + 0.5 && e[14] > z0 - 0.5 && e[14] < z1 + 0.5) return true; }
    for (const [rx, rz, rr] of f.reserved ?? []) if (rx > x0 - rr && rx < x1 + rr && rz > z0 - rr && rz < z1 + rr) return true;
    for (const p of placed) if (p.x0 < x1 + pad && p.x1 > x0 - pad && p.z0 < z1 + pad && p.z1 > z0 - pad) return true;
    return false;
  };
  const tryPlace = (kind, x, z, rotY, { inRoom = false } = {}) => {
    const isModel = !MAKERS[kind];
    let o;
    if (isModel) { o = { obj: game.assets.model(kind), w: 0, d: 0 }; o.obj.rotation.y = rotY; const b = new THREE.Box3().setFromObject(o.obj); o.w = b.max.x - b.min.x; o.d = b.max.z - b.min.z; }
    else { o = MAKERS[kind](); o.obj.rotation.y = rotY; if (Math.abs(Math.sin(rotY)) > 0.7) [o.w, o.d] = [o.d, o.w]; }
    const x0 = x - o.w / 2, x1 = x + o.w / 2, z0 = z - o.d / 2, z1 = z + o.d / 2;
    if (!o.hang && blocked(x0, x1, z0, z1)) return false;
    if (!inRoom && DOOR_X.some((dx) => Math.abs(dx - x) < 0.95 + o.w / 2)) return false;
    o.obj.position.set(x, 0, z);
    f.group.add(o.obj);
    if (o.obj.userData.watch) game.addUpdater(() => { if (game.floor === f) o.obj.rotation.y = Math.atan2(game.player.pos.x - x, game.player.pos.z - z); });
    if (!o.noCollide && !o.hang) f.solid(x0, x1, z0, z1, 'clutter');
    placed.push({ x0, x1, z0, z1 });
    return true;
  };
  const C = CORRIDOR;
  // Corridor: against the wall, and a few by the railing.
  let n = 0;
  for (let tries = 0; tries < 90 && n < 8; tries++) {
    const wall = Math.random() < 0.7;
    const kind = wall ? (Math.random() < 0.25 ? pick(MODELS.slice(0, 2)) : pick(CORRIDOR_WALL)) : pick(CORRIDOR_RAIL);
    const x = rand(-12.5, 15.2);
    const z = wall ? C.zWall + 0.28 : C.zRail - 0.25;
    if (tryPlace(kind, x, z, wall ? rand(-0.3, 0.3) : rand(0, 6))) n++;
  }
  // A lantern or two overhead.
  for (let i = 0; i < 2; i++) tryPlace('lantern', rand(-12, 14), rand(-0.6, 0.6), 0);
  // Shoes left outside a few doors.
  for (const dx of DOOR_X) if (Math.random() < 0.35) tryPlace('shoes', dx + pick([-0.75, 0.75]), C.zWall + 0.2, rand(-0.4, 0.4), { inRoom: true });
  // Corridor flyers between the doors.
  const taken = [-13.4, -8.1, -2, 9.6];
  let posters = 0;
  for (let tries = 0; tries < 30 && posters < 4; tries++) {
    const x = rand(-12.6, 15.3);
    if (DOOR_X.some((dx) => Math.abs(dx - x) < 0.95) || taken.some((t) => Math.abs(t - x) < 0.8)) continue;
    taken.push(x);
    const s = rand(0.85, 1.1);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.42 * s, 0.59 * s), new THREE.MeshStandardMaterial({ map: makePoster(), roughness: 0.85 }));
    m.position.set(x, rand(1.3, 1.6), C.zWall + 0.006);
    m.rotation.z = rand(-0.06, 0.06);
    f.group.add(m);
    posters++;
  }
  // Rooms: one or two small things in the front corners.
  for (const r of f.rooms) {
    if (!r.clutter) continue;
    for (const side of [-1, 1]) {
      if (Math.random() < 0.35) continue;
      const kind = Math.random() < 0.2 ? pick(MODELS) : pick(ROOM);
      tryPlace(kind, r.x + side * rand(1.8, 2.2), r.z0 - rand(0.4, 0.8), rand(0, 6), { inRoom: true });
    }
  }
}
