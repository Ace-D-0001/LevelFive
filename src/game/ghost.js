// The ghosts. Each is built from simple shapes with a pale face texture,
// long hair strands and a flickering material, in the style of Japanese
// onryo ghosts. Poses: standing, kneeling at the board (seiza), crawling.

import * as THREE from 'three';
import { ghostFace, hairTexture } from './assets.js';

const LOOKS = {
  boy: { h: 1.15, cloth: 0x5a6b7d, hair: 'short', face: { child: true }, legs: 0x2b2f35 },
  salaryman: { h: 1.75, cloth: 0x23262b, shirt: 0xb9b6ad, tie: 0x5c1515, hair: 'short', face: {}, legs: 0x1d1f23 },
  landlady: { h: 1.6, cloth: 0x3e3440, apron: 0x6f675d, hair: 'long', face: {}, legs: 0x2e2630, dress: true },
  reflection: { h: 1.75, cloth: 0x2d333b, hair: 'messy', face: { kenta: true }, legs: 0x22252b },
  sayo: { h: 1.42, cloth: 0xd9d6cc, hair: 'long', face: { child: true, smile: false }, legs: 0xd9d6cc, dress: true },
};

let HAIR;

export class Ghost {
  constructor(kind) {
    this.kind = kind;
    const L = LOOKS[kind];
    this.look = L;
    HAIR ??= hairTexture();
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.root.add(this.body);
    this.mats = [];
    const mat = (color, opts = {}) => {
      const m = new THREE.MeshStandardMaterial({ color, roughness: 0.85, transparent: true, opacity: 1, ...opts });
      this.mats.push(m);
      return m;
    };
    const s = L.h / 1.75;
    const skin = mat(0xcfcac2, { roughness: 0.6 });
    const cloth = mat(L.cloth);
    // Torso: a lathe profile (jacket or long white dress), flattened front to back.
    const torsoH = 0.62 * s;
    const prof = L.dress
      ? [[0.001, 0.02], [0.3, 0.02], [0.27, 0.3], [0.21, 0.7], [0.155, 0.95], [0.145, 1.1], [0.175, 1.34], [0.18, 1.42], [0.12, 1.5], [0.055, 1.54], [0.001, 1.55]]
      : [[0.001, 0.86], [0.16, 0.86], [0.175, 0.98], [0.165, 1.12], [0.19, 1.34], [0.2, 1.43], [0.13, 1.51], [0.055, 1.55], [0.001, 1.56]];
    const lathe = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r * s, y * s)), 24);
    this.torso = new THREE.Mesh(lathe, cloth);
    this.torso.scale.z = L.dress ? 0.75 : 0.62;
    this.body.add(this.torso);
    this.torso.position.y = 0;
    const shoulderY = 1.45 * s;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.045 * s, 0.05 * s, 0.12 * s, 10), skin);
    neck.position.y = 1.56 * s;
    this.body.add(neck);
    if (L.shirt) {
      const v = new THREE.Shape(); v.moveTo(-0.06 * s, 0); v.lineTo(0.06 * s, 0); v.lineTo(0, -0.2 * s); v.lineTo(-0.06 * s, 0);
      const sh = new THREE.Mesh(new THREE.ShapeGeometry(v), mat(L.shirt));
      sh.position.set(0, 1.5 * s, 0.128 * s);
      sh.rotation.x = -0.12;
      this.body.add(sh);
      const tie = new THREE.Mesh(new THREE.PlaneGeometry(0.03 * s, 0.24 * s), mat(L.tie));
      tie.position.set(0, 1.39 * s, 0.13 * s);
      tie.rotation.z = 0.12;
      this.body.add(tie);
    }
    if (L.apron) {
      const ap = new THREE.Mesh(new THREE.PlaneGeometry(0.26 * s, 0.42 * s), mat(L.apron, { side: THREE.DoubleSide }));
      ap.position.set(0, 0.98 * s, 0.112 * s);
      this.body.add(ap);
    }
    // Head
    this.headPivot = new THREE.Group();
    this.headPivot.position.y = 1.65 * s;
    this.body.add(this.headPivot);
    const faceMat = mat(0xffffff, { map: ghostFace(L.face), roughness: 0.55 });
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.115 * s * (L.face.child ? 1.12 : 1), 24, 18), [faceMat]);
    head.geometry.clearGroups(); head.geometry.addGroup(0, Infinity, 0);
    head.scale.set(0.9, 1.12, 0.95);
    head.rotation.y = -Math.PI / 2; // texture centre faces forward
    head.position.y = 0.04 * s;
    this.headPivot.add(head);
    this.head = head;
    // Hair
    const hairMat = mat(0xffffff, { map: HAIR, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.9 });
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.125 * s, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), mat(0x0b0b0d));
    cap.position.y = 0.06 * s;
    cap.rotation.x = -0.25;
    this.headPivot.add(cap);
    if (L.hair === 'long' || L.hair === 'messy') {
      const len = L.hair === 'long' ? 0.85 * s : 0.3 * s;
      const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.12 * s, 0.2 * s, len, 20, 1, true), hairMat);
      shell.position.y = 0.1 * s - len / 2;
      this.headPivot.add(shell);
      if (L.hair === 'long') {
        // Strands hanging over the face.
        const front = new THREE.Mesh(new THREE.PlaneGeometry(0.2 * s, 0.6 * s), hairMat);
        front.position.set(0, -0.15 * s, 0.13 * s);
        this.headPivot.add(front);
        this.frontHair = front;
      }
    }
    if (L.hair === 'bun') {
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.06 * s, 12, 10), mat(0x2a2624));
      bun.position.set(0, 0.12 * s, -0.09 * s);
      this.headPivot.add(bun);
    }
    // Arms
    this.arms = [];
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.2 * s, shoulderY, 0);
      const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.04 * s, 0.32 * s, 4, 8), cloth);
      upper.position.y = -0.2 * s;
      pivot.add(upper);
      const fore = new THREE.Group();
      fore.position.y = -0.4 * s;
      const lower = new THREE.Mesh(new THREE.CapsuleGeometry(0.032 * s, 0.32 * s, 4, 8), L.dress ? skin : cloth);
      lower.position.y = -0.18 * s;
      fore.add(lower);
      const hand = new THREE.Mesh(new THREE.CapsuleGeometry(0.026 * s, 0.16 * s, 4, 6), skin);
      hand.position.y = -0.42 * s;
      fore.add(hand);
      pivot.add(fore);
      pivot.userData.fore = fore;
      this.body.add(pivot);
      this.arms.push(pivot);
    }
    // Legs or dress
    this.legs = [];
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.09 * s, 0.92 * s, 0);
      pivot.visible = !L.dress;
      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.07 * s, 0.38 * s, 4, 8), mat(L.legs));
      thigh.position.y = -0.24 * s;
      pivot.add(thigh);
      const knee = new THREE.Group();
      knee.position.y = -0.48 * s;
      const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.055 * s, 0.38 * s, 4, 8), L.dress ? skin : mat(L.legs));
      shin.position.y = -0.23 * s;
      knee.add(shin);
      pivot.add(knee);
      pivot.userData.knee = knee;
      this.body.add(pivot);
      this.legs.push(pivot);
    }
    this.root.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
    this.scale = s;
    this.t = Math.random() * 10;
    this.twitch = 0;
    this.pose = 'stand';
    this.opacity = 1;
    this.flicker = 0.15;
  }

  setPose(p) {
    this.pose = p;
    const s = this.scale;
    this.body.position.set(0, 0, 0);
    this.body.rotation.set(0, 0, 0);
    for (const l of this.legs) { l.rotation.set(0, 0, 0); l.userData.knee.rotation.set(0, 0, 0); l.visible = !this.look.dress; }
    for (const a of this.arms) { a.rotation.set(0, 0, 0); a.userData.fore.rotation.set(0, 0, 0); }
    if (p === 'kneel') {
      // Sitting behind the low table: the lower body is hidden by the table.
      this.body.position.y = -0.3 * s;
      for (const l of this.legs) l.visible = false;
      for (const a of this.arms) { a.rotation.x = -0.35; a.userData.fore.rotation.x = -0.7; }
    } else if (p === 'crawl') {
      this.body.rotation.x = 1.2;
      this.body.position.y = 0.25 * s;
      for (const a of this.arms) a.rotation.x = -1.6;
    } else {
      for (const a of this.arms) { a.rotation.x = 0.04; a.rotation.z = 0; }
    }
  }

  setOpacity(o) { this.opacity = o; }

  // Called every frame.
  update(dt, { thinking = false } = {}) {
    this.t += dt;
    const t = this.t;
    // Slow breathing sway, sudden head twitches.
    this.body.rotation.z = Math.sin(t * 0.7) * 0.015;
    if (Math.random() < dt * (thinking ? 1.6 : 0.25)) this.twitch = 0.25;
    if (this.twitch > 0) {
      this.twitch -= dt;
      this.headPivot.rotation.z = (Math.random() - 0.5) * 0.9;
      this.headPivot.rotation.x = (Math.random() - 0.5) * 0.4;
    } else {
      this.headPivot.rotation.z += (Math.sin(t * 0.5) * 0.35 - this.headPivot.rotation.z) * dt * 2;
      this.headPivot.rotation.x += (0.15 - this.headPivot.rotation.x) * dt * 2;
    }
    if (this.pose === 'crawl') {
      for (let i = 0; i < 2; i++) this.arms[i].rotation.x = -1.6 + Math.sin(t * 6 + i * Math.PI) * 0.5;
      for (let i = 0; i < 2; i++) this.legs[i].rotation.x = 0.4 + Math.sin(t * 6 + i * Math.PI) * 0.4;
    }
    if (this.pose === 'walk') {
      for (let i = 0; i < 2; i++) { this.legs[i].rotation.x = Math.sin(t * 4 + i * Math.PI) * 0.4; this.arms[i].rotation.x = Math.sin(t * 4 + i * Math.PI + Math.PI) * 0.3; }
    }
    if (this.frontHair) this.frontHair.rotation.x = Math.sin(t * 1.3) * 0.05;
    const flick = Math.random() < this.flicker * dt * 10 ? 0.25 : 1;
    const o = this.opacity * flick;
    for (const m of this.mats) m.opacity = m.alphaTest ? Math.min(1, o + 0.2) : o;
    this.root.visible = this.opacity > 0.01;
  }

  // Turn to face a world position (y ignored).
  face(p) {
    const d = new THREE.Vector3().subVectors(p, this.root.position);
    this.root.rotation.y = Math.atan2(d.x, d.z);
  }
}
