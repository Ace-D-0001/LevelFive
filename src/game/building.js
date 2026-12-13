// The modular apartment kit: one floor of Aoba Heights is built from
// the same pieces (corridor, railing, doors, stairwell, rooms) and then
// dressed with props from Poly Haven (CC0) for that floor's story.

import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { makePoster } from './posters.js';
import { doorPlate, floorSign, textSign, vendingFront, windowGrid, poster, noteTexture } from './assets.js';

export const CORRIDOR = { x0: -16, x1: 16, zWall: -1.2, zRail: 1.3, h: 2.6 };
export const DOOR_X = [-11, -5, 1, 7, 13];
const NAMES = [
  ['佐藤', '田中', '大地', '空室', '高橋'],
  ['空室', '鈴木', '小林', '太田', '加藤'],
  ['神田', '山本', '空室', '中村', '吉田'],
  ['空室', '空室', '空室', '　', '空室'],
  ['', '', '', '', ''],
];

// Box with UVs scaled to world size, so textures tile evenly.
export function box(w, h, d, mat, tile = 2) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
    const i = f * 4 + k;
    uv.setXY(i, uv.getX(i) * dims[f][0] / tile, uv.getY(i) * dims[f][1] / tile);
  }
  const m = new THREE.Mesh(g, mat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

export class Floor {
  constructor(game, n) {
    this.game = game;
    this.n = n;
    this.group = new THREE.Group();
    this.colliders = [];
    this.interactables = [];
    this.lights = [];
    this.doors = {};
    this.rooms = [];
    this.updaters = [];
    this.anchors = {};
    this.build();
  }

  add(o, x = 0, y = 0, z = 0) { o.position.set(x, y, z); this.group.add(o); return o; }

  // Axis-aligned collider in the XZ plane.
  solid(x0, x1, z0, z1, tag) {
    const c = { x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), on: true, tag };
    this.colliders.push(c);
    return c;
  }

  interact(obj, label, onUse, radius = 1.6) {
    const it = { obj, label, onUse, radius, enabled: true };
    this.interactables.push(it);
    return it;
  }

  prop(name, x, y, z, rotY = 0, h = null, collide = true) {
    const m = this.game.assets.model(name, h);
    m.rotation.y = rotY;
    this.add(m, x, y, z);
    if (collide) {
      const b = new THREE.Box3().setFromObject(m);
      this.solid(b.min.x, b.max.x, b.min.z, b.max.z, name);
    }
    return m;
  }

  build() {
    const A = this.game.assets;
    const C = CORRIDOR;
    const L = C.x1 - C.x0;
    const wallMat = A.material('wall', 1, 1, { color: 0xb8b4aa });
    const floorMat = A.material('floor', 1, 1, { color: 0x9a968c });
    const ceilMat = A.material('ceiling', 1, 1, { color: 0x8a8880, normalScale: new THREE.Vector2(0.25, 0.25) });
    const railMat = A.material('rust', 1, 1, { metalness: 0.6, roughness: 0.7 });

    // Floor slab, ceiling, back wall, railing wall.
    this.add(box(L + 8, 0.3, 4.2, floorMat), 0, -0.15, 0.1);
    this.add(box(L + 8, 0.3, 3.2, ceilMat), 0, C.h + 0.15, 0.1);
    // Back wall in segments, with doorways.
    let xa = C.x0;
    for (const dx of [...DOOR_X, C.x1 + 0.5]) {
      const xb = dx - 0.5;
      if (xb > xa) {
        this.add(box(xb - xa, C.h, 0.25, wallMat), (xa + xb) / 2, C.h / 2, C.zWall - 0.125);
        this.solid(xa, xb, C.zWall - 0.25, C.zWall);
      }
      if (dx <= C.x1) this.add(box(1, 0.6, 0.25, wallMat), dx, 2.3, C.zWall - 0.125);
      xa = dx + 0.5;
    }
    this.solid(C.x0 - 6, C.x1 + 6, C.zRail, C.zRail + 0.3); // railing
    this.add(box(L, 1.0, 0.18, wallMat), 0, 0.5, C.zRail + 0.09);
    const rail = this.add(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, L, 8), railMat), 0, 1.08, C.zRail + 0.09);
    rail.rotation.z = Math.PI / 2;
    // Pillars along the open side.
    for (let x = C.x0; x <= C.x1; x += 8) this.add(box(0.4, C.h, 0.4, wallMat), x, C.h / 2, C.zRail + 0.2);
    // End wall (east). Floor 4 hides a room behind a mirror there.
    this.endWall = this.add(box(0.3, C.h, 2.6, wallMat), C.x1 + 0.15, C.h / 2, 0.05);
    this.endCollider = this.solid(C.x1, C.x1 + 0.3, C.zWall, C.zRail);

    this.buildStairwell(wallMat, floorMat, railMat);
    this.buildDoors();
    this.buildLights();
    this.buildOutside();
    this.dressCommon();
  }

  buildStairwell(wallMat, floorMat, railMat) {
    const C = CORRIDOR;
    const g = new THREE.Group();
    this.group.add(g);
    // Stair room x -21..-16, z -4..1.3
    const w = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
    w(box(5, 0.3, 5.6, floorMat), -18.5, -0.15, -1.4);
    w(box(0.3, 6, 5.6, wallMat), -21.15, 2, -1.4);
    w(box(5, 6, 0.3, wallMat), -18.5, 2, -4.35);
    w(box(5, 6, 0.3, wallMat), -18.5, 2, 1.45);
    // Up flight: steps rising toward -x along the back.
    const stepMat = this.game.assets.material('floor2', 1, 1, { color: 0x8d8a83 });
    this.stairs = new THREE.Group();
    g.add(this.stairs);
    for (let i = 0; i < 9; i++) {
      const s = box(0.3, 0.18 * (i + 1), 1.4, stepMat);
      s.position.set(-16.6 - i * 0.3, 0.09 * (i + 1), -3.2);
      this.stairs.add(s);
    }
    // Down flight hint (dark).
    for (let i = 0; i < 6; i++) w(box(0.3, 0.18, 1.4, stepMat), -16.6 - i * 0.3, -0.18 * (i + 1), -1.6);
    this.solid(-21.3, -16, -4.5, 1.6, 'stairwell');
    // Floor number painted on the wall, seen through the gate.
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), new THREE.MeshStandardMaterial({ map: floorSign(this.n), transparent: true, roughness: 1 }));
    sign.position.set(-21.0, 1.6, -0.4); sign.rotation.y = Math.PI / 2;
    g.add(sign);
    this.floorSignMesh = sign;
    // The steel gate.
    const gate = new THREE.Group();
    const barMat = new THREE.MeshStandardMaterial({ color: 0x3a3c38, metalness: 0.8, roughness: 0.5 });
    for (let z = -1.1; z <= 1.25; z += 0.14) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 2.1, 6), barMat);
      b.position.set(0, 1.05, z - 0.05);
      b.castShadow = true;
      gate.add(b);
    }
    for (const y of [0.1, 1.0, 2.05]) { const rb = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 2.5), barMat); rb.position.set(0, y, 0.07); gate.add(rb); }
    // Chain and padlock.
    this.lock = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.12, 0.06), new THREE.MeshStandardMaterial({ color: 0xb08d3a, metalness: 0.9, roughness: 0.35 }));
    this.lock.position.set(0.08, 1.0, 0.9);
    gate.add(this.lock);
    gate.position.set(C.x0 - 0.05, 0, 0);
    this.group.add(gate);
    this.gate = gate;
    this.gateCollider = this.solid(C.x0 - 0.3, C.x0, C.zWall, C.zRail, 'gate');
    this.gateLight = new THREE.PointLight(0xa0c0ff, 2.5, 6, 2);
    this.gateLight.position.set(-18.5, 2.2, -1.5);
    this.group.add(this.gateLight);
    this.anchors.start = new THREE.Vector3(-14.5, 0, 0.1);
    this.anchors.gate = new THREE.Vector3(C.x0 + 0.4, 0, 0.1);
  }

  openGate() {
    this.gateCollider.on = false;
    this.lock.visible = false;
    this.gateOpening = true;
    this.updaters.push((dt) => { if (this.gate.rotation.y > -1.4) this.gate.rotation.y -= dt * 1.2; });
    this.game.sound.creak(0.5);
  }

  buildDoors() {
    const A = this.game.assets;
    const doorMat = A.material('door', 1, 1, { color: 0x6f7d72, metalness: 0.5, roughness: 0.6 });
    DOOR_X.forEach((dx, i) => {
      const num = `${this.n}0${i + 1}`;
      const pivot = new THREE.Group();
      pivot.position.set(dx - 0.45, 0, CORRIDOR.zWall - 0.05);
      const door = box(0.9, 2.0, 0.06, doorMat, 1);
      door.position.set(0.45, 1.0, 0);
      pivot.add(door);
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.14, 8), new THREE.MeshStandardMaterial({ color: 0xaaaaaa, metalness: 1, roughness: 0.3 }));
      handle.rotation.z = Math.PI / 2; handle.position.set(0.78, 1.0, 0.06);
      pivot.add(handle);
      // peephole
      const peep = new THREE.Mesh(new THREE.CircleGeometry(0.012, 10), new THREE.MeshBasicMaterial({ color: 0x111111 }));
      peep.position.set(0.45, 1.5, 0.032);
      pivot.add(peep);
      this.group.add(pivot);
      // Name plate and number.
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.17), new THREE.MeshStandardMaterial({ map: doorPlate(num, NAMES[this.n - 1]?.[i] ?? ''), roughness: 0.8 }));
      plate.position.set(dx + 0.68, 1.6, CORRIDOR.zWall + 0.005);
      this.group.add(plate);
      // Electricity meter box beside the door.
      const meter = box(0.25, 0.35, 0.12, new THREE.MeshStandardMaterial({ color: 0x8a8d86, roughness: 0.7 }), 1);
      meter.position.set(dx + 0.7, 2.1, CORRIDOR.zWall + 0.06);
      this.group.add(meter);
      const col = this.solid(dx - 0.5, dx + 0.5, CORRIDOR.zWall - 0.25, CORRIDOR.zWall - 0.05, `door${num}`);
      this.doors[num] = { pivot, door, collider: col, open: false, peep, x: dx };
    });
  }

  openDoor(num, angle = 1.6, speed = 1.5) {
    const d = this.doors[num];
    if (!d || d.open) return;
    d.open = true;
    d.collider.on = false;
    this.updaters.push((dt) => { if (d.pivot.rotation.y < angle) d.pivot.rotation.y = Math.min(angle, d.pivot.rotation.y + dt * speed); });
  }

  // A room behind a door: x in [dx-2.5, dx+2.5], z from the wall back by `depth`.
  room(num, { depth = 5, floor = 'tatami', wallKey = 'plaster', light = 0xffe2b0, lightI = 3, posters = true, special = [] } = {}) {
    const d = this.doors[num];
    const A = this.game.assets;
    const g = new THREE.Group();
    const z0 = CORRIDOR.zWall - 0.25, z1 = z0 - depth, x0 = d.x - 2.5, x1 = d.x + 2.5;
    const wm = A.material(wallKey, 1, 1, { color: 0xc9c1b0 });
    const fm = A.material(floor, 1, 1, floor === 'tatami' ? { color: 0xb8a77a } : { color: 0x9b8b78 });
    const add = (o, x, y, z) => { o.position.set(x, y, z); g.add(o); return o; };
    add(box(5, 0.1, depth, fm, floor === 'tatami' ? 1.8 : 2), d.x, 0.0, (z0 + z1) / 2);
    add(box(5, 0.1, depth, A.material('ceiling')), d.x, CORRIDOR.h, (z0 + z1) / 2);
    add(box(0.2, CORRIDOR.h, depth, wm), x0 - 0.1, CORRIDOR.h / 2, (z0 + z1) / 2);
    add(box(0.2, CORRIDOR.h, depth, wm), x1 + 0.1, CORRIDOR.h / 2, (z0 + z1) / 2);
    add(box(5, CORRIDOR.h, 0.2, wm), d.x, CORRIDOR.h / 2, z1 - 0.1);
    this.solid(x0 - 0.2, x0, z1, z0); this.solid(x1, x1 + 0.2, z1, z0); this.solid(x0, x1, z1 - 0.2, z1);
    // Genkan step and a shoe.
    add(box(1.0, 0.12, 0.6, A.material('floor2')), d.x, 0.06, z0 - 0.3);
    const lamp = new THREE.PointLight(light, lightI, 7, 2);
    lamp.position.set(d.x, CORRIDOR.h - 0.3, (z0 + z1) / 2);
    lamp.castShadow = false;
    g.add(lamp);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshBasicMaterial({ color: light }));
    bulb.position.copy(lamp.position);
    g.add(bulb);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.3, 4), new THREE.MeshBasicMaterial({ color: 0x111111 }));
    cord.position.set(d.x, CORRIDOR.h - 0.15, lamp.position.z);
    g.add(cord);
    if (posters) this.hangPosters(g, d.x, x0, x1, z0, z1, special);
    this.group.add(g);
    this.lights.push({ light: lamp, base: lightI, bulb, flicker: 0.02 });
    const info = { group: g, x: d.x, z0, z1, center: new THREE.Vector3(d.x, 0, (z0 + z1) / 2), lamp, bulb, clutter: posters };
    this.rooms.push(info);
    return info;
  }

  buildLights() {
    for (const x of [-13, -7, -1, 5, 11]) {
      const fix = this.game.assets.model('mounted_fluorescent_lights');
      fix.rotation.z = Math.PI; // hang under the ceiling
      fix.position.set(x, CORRIDOR.h - 0.02, 0);
      this.group.add(fix);
      const tube = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.03, 0.06), new THREE.MeshBasicMaterial({ color: 0xe8fff0 }));
      tube.position.set(x, CORRIDOR.h - 0.06, 0);
      this.group.add(tube);
      const l = new THREE.PointLight(0xd8f5e4, 4, 8, 2);
      l.position.set(x, CORRIDOR.h - 0.25, 0.1);
      this.group.add(l);
      this.lights.push({ light: l, base: 4, bulb: tube, flicker: 0.04 + Math.random() * 0.06 });
    }
  }

  buildOutside() {
    const below = -(this.n - 1) * 3 - 0.2;
    // Ground far below, opposite apartment block, street lamp.
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 120), new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 1 }));
    ground.rotation.x = -Math.PI / 2; ground.position.set(0, below, 40);
    this.group.add(ground);
    const opp = new THREE.Mesh(new THREE.BoxGeometry(70, 22, 8), [
      new THREE.MeshBasicMaterial({ color: 0x07080a }), new THREE.MeshBasicMaterial({ color: 0x07080a }),
      new THREE.MeshBasicMaterial({ color: 0x07080a }), new THREE.MeshBasicMaterial({ color: 0x07080a }),
      new THREE.MeshBasicMaterial({ color: 0x07080a }),
      new THREE.MeshBasicMaterial({ map: (() => { const t = windowGrid(14, 6); t.repeat.set(1, 1); return t; })(), color: 0x777777 }),
    ]);
    opp.position.set(0, below + 11, 30);
    this.group.add(opp);
    const lamp = this.game.assets.model('street_lamp_01', 4);
    lamp.position.set(4, below, 9);
    lamp.rotation.y = Math.PI;
    this.group.add(lamp);
    const ll = new THREE.PointLight(0xffa64a, 18, 20, 2);
    ll.position.set(4, below + 3.8, 8.6);
    this.group.add(ll);
    // Distant city glow.
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(400, 60), new THREE.MeshBasicMaterial({ color: 0x1b1410, transparent: true, opacity: 0.9 }));
    glow.position.set(0, below + 10, 90);
    glow.rotation.y = Math.PI;
    this.group.add(glow);
    // Rain.
    const N = 1400;
    const pos = new Float32Array(N * 6);
    for (let i = 0; i < N; i++) {
      const x = (Math.random() - 0.5) * 44, y = Math.random() * 14 - 7, z = 1.9 + Math.random() * 9;
      pos.set([x, y, z, x + 0.02, y - 0.35, z], i * 6);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const rain = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0x8090a0, transparent: true, opacity: 0.35 }));
    this.group.add(rain);
    this.rain = rain;
    this.updaters.push((dt) => {
      const p = geo.attributes.position.array;
      for (let i = 0; i < p.length; i += 3) { p[i + 1] -= dt * 9; if (p[i + 1] < -7) p[i + 1] += 14; }
      geo.attributes.position.needsUpdate = true;
    });
  }

  dressCommon() {
    const A = this.game.assets;
    // Pipes, meters and clutter that make it feel lived in.
    this.prop('power_box_01', -15.4, 1.4, CORRIDOR.zWall + 0.22, 0, null, false);
    this.prop('trashbag', 15.2, 0, -0.75, 0.6);
    this.prop('cardboard_box_01', 3.2, 0, -0.85, 0.3);
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, CORRIDOR.x1 - CORRIDOR.x0, 8), A.material('rust', 1, 1, { metalness: 0.5 }));
    pipe.rotation.z = Math.PI / 2; pipe.position.set(0, 2.42, CORRIDOR.zWall + 0.1);
    this.group.add(pipe);
    // Notice board poster.
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.63), new THREE.MeshStandardMaterial({ map: poster(['お知らせ', '夜間は', '静かに', '五階立入禁止']), roughness: 0.9 }));
    p.position.set(-8.2, 1.5, CORRIDOR.zWall + 0.005);
    this.group.add(p);
  }

  // Random flyers on the room's walls; `special` kinds are always hung first.
  hangPosters(g, cx, x0, x1, z0, z1, special = []) {
    const spots = [];
    const zr = () => z1 + 1.0 + Math.random() * Math.max(0.1, z0 - z1 - 1.6);
    if (Math.random() < 0.8) spots.push([x0 + 0.006, zr(), Math.PI / 2]);
    if (Math.random() < 0.8) spots.push([x1 - 0.006, zr(), -Math.PI / 2]);
    if (z0 - z1 > 3 && Math.random() < 0.6) spots.push([cx + (Math.random() < 0.5 ? -1 : 1) * (0.9 + Math.random() * 0.7), z1 + 0.006, 0]);
    if (!spots.length) spots.push([x0 + 0.006, zr(), Math.PI / 2]);
    spots.forEach(([x, z, ry], i) => {
      const s = 0.85 + Math.random() * 0.3;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.42 * s, 0.59 * s), new THREE.MeshStandardMaterial({ map: makePoster(special[i]), roughness: 0.85 }));
      m.position.set(x, 1.35 + Math.random() * 0.3, z);
      m.rotation.set(0, ry, (Math.random() - 0.5) * 0.12);
      g.add(m);
    });
  }

  // A note the player can read (E).
  note(x, y, z, rotY, title, text, onRead) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.28), new THREE.MeshStandardMaterial({ map: noteTexture(text.split('\n').slice(0, 1).join('')), roughness: 0.9, side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    if (y < 0.1) m.rotation.x = -Math.PI / 2; else m.rotation.y = rotY;
    m.rotation.z = (Math.random() - 0.5) * 0.4;
    this.group.add(m);
    this.interact(m, 'Read', () => { this.game.ui.showNote(title, text); onRead?.(); });
    return m;
  }

  vending(x, z) {
    const g = new THREE.Group();
    const body = box(0.9, 1.85, 0.75, new THREE.MeshStandardMaterial({ color: 0xc8ccd0, metalness: 0.3, roughness: 0.5 }), 1);
    body.position.y = 0.925;
    g.add(body);
    const front = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.6), new THREE.MeshStandardMaterial({ map: vendingFront(), emissive: 0xffffff, emissiveMap: vendingFront(), emissiveIntensity: 0.9 }));
    front.position.set(0, 0.95, 0.38);
    g.add(front);
    const l = new THREE.PointLight(0xdfefff, 2.2, 4, 2);
    l.position.set(0, 1.2, 0.8);
    g.add(l);
    g.position.set(x, 0, z);
    this.group.add(g);
    this.solid(x - 0.45, x + 0.45, z - 0.4, z + 0.4);
    return g;
  }

  // A real mirror (three.js Reflector).
  mirror(w, h, x, y, z, rotY) {
    const m = new Reflector(new THREE.PlaneGeometry(w, h), { textureWidth: 512, textureHeight: 512, color: 0x8a8f94, clipBias: 0.003 });
    m.position.set(x, y, z);
    m.rotation.y = rotY;
    this.group.add(m);
    return m;
  }

  update(dt, t) {
    for (const u of this.updaters) u(dt, t);
    // Flickering tube lights.
    for (const L of this.lights) {
      if (L.dead) { L.light.intensity = 0; if (L.bulb) L.bulb.visible = false; continue; }
      const off = Math.random() < L.flicker * dt * 8;
      if (off) L.off = 0.05 + Math.random() * 0.15;
      if (L.off > 0) { L.off -= dt; L.light.intensity = L.base * (Math.random() < 0.5 ? 0.05 : 0.4); if (L.bulb) L.bulb.visible = false; }
      else { L.light.intensity = L.base * (L.scale ?? 1); if (L.bulb) L.bulb.visible = true; }
    }
  }

  dispose() {
    this.group.traverse((o) => { if (o.isMesh) { o.geometry?.dispose?.(); } });
  }
}
