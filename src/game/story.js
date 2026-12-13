// The story of Level Five: five floors of Aoba Heights, each with a
// horror event and a duel against that floor's ghost.

import * as THREE from 'three';
import { Floor, CORRIDOR, box } from './building.js';
import { canvasTexture } from './assets.js';
import { scatter } from './clutter.js';

export const GHOSTS = {
  1: { kind: 'boy', h: 'H1', d: 2, name: 'The Boy in 103', jp: '一〇三号室の少年' },
  2: { kind: 'salaryman', h: 'H2', d: 4, name: 'The Salaryman in 204', jp: '二〇四号室の男' },
  3: { kind: 'landlady', h: 'H3', d: 5, name: 'The Landlady in 301', jp: '大家' },
  4: { kind: 'reflection', h: 'H4', d: 6, name: 'The Reflection in 404', jp: '四〇四号室の影' },
  5: { kind: 'sayo', h: 'H4', d: 8, name: 'Sayo', jp: '沙代' },
};

class Abort extends Error {}

export class Story {
  constructor(game) {
    this.game = game;
    this.token = 0;
    this.n = 1;
  }

  // ---------- helpers ----------
  check(tok) { if (tok !== this.token) throw new Abort(); }
  wait(sec) { const tok = this.token; return new Promise((res, rej) => setTimeout(() => (tok === this.token ? res() : rej(new Abort())), sec * 1000)); }
  until(fn) {
    const tok = this.token;
    return new Promise((res, rej) => {
      const f = () => { if (tok !== this.token) { this.game.removeUpdater(f); rej(new Abort()); } else if (fn()) { this.game.removeUpdater(f); res(); } };
      this.game.addUpdater(f);
    });
  }
  say(t, s = 3, jp = '', id = null) { return this.game.ui.say(t, s, jp, id); }
  obj(t) { this.game.ui.objective(t); }
  near(x, z, r = 1.2) { const p = this.game.player.pos; return Math.hypot(p.x - x, p.z - z) < r; }
  looking(pos, cos = 0.9) {
    const cam = this.game.camera;
    const to = pos.clone().sub(cam.position).normalize();
    return new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion).dot(to) > cos;
  }
  losses(n, add = 0) {
    const L = this.game.store('l5_losses') || {};
    L[n] = (L[n] || 0) + add;
    if (add) this.game.store('l5_losses', L);
    return L[n] || 0;
  }

  // Tween the camera for cutscenes.
  camTo(pos, look, sec) {
    const cam = this.game.camera;
    const p0 = cam.position.clone();
    const q0 = cam.quaternion.clone();
    const m = new THREE.Matrix4().lookAt(pos, look, new THREE.Vector3(0, 1, 0));
    const q1 = new THREE.Quaternion().setFromRotationMatrix(m);
    let t = 0;
    return new Promise((res) => {
      const f = (dt) => {
        t = Math.min(1, t + dt / sec);
        const e = t * t * (3 - 2 * t);
        cam.position.lerpVectors(p0, pos, e);
        cam.quaternion.slerpQuaternions(q0, q1, e);
        if (t >= 1) { this.game.removeUpdater(f); res(); }
      };
      this.game.addUpdater(f);
    });
  }

  startCutscene() {
    const g = this.game;
    if (g.cutscene) return;
    g.cutscene = true;
    g.player.enabled = false;
    document.exitPointerLock?.();
    this.savedApply = g.player.apply;
    g.player.apply = () => {};
  }
  endCutscene() {
    const g = this.game;
    if (!g.cutscene) return;
    g.cutscene = false;
    if (this.savedApply) g.player.apply = this.savedApply;
    g.player.apply();
    g.resumeControl();
  }

  clearScene() {
    const g = this.game;
    for (const gh of [...g.ghosts]) g.removeGhost(gh);
    if (g.floor) { g.scene.remove(g.floor.group); g.floor.dispose(); }
    g.floor = null;
    g.duel.clear();
    g.updaters = [];
    g.forcedSanity = null;
    g.sound?.stopAllLoops();
  }

  setupFloor(n) {
    const g = this.game;
    this.clearScene();
    const f = new Floor(g, n);
    g.scene.add(f.group);
    g.floor = f;
    const fogs = { 1: [0x040506, 0.075], 2: [0x050405, 0.085], 3: [0x060504, 0.08], 4: [0x03050a, 0.07], 5: [0x140804, 0.11] };
    g.scene.fog.color.set(fogs[n][0]);
    g.scene.fog.density = fogs[n][1];
    g.scene.background.set(fogs[n][0]);
    g.ambient.intensity = n === 5 ? 0.25 : 0.35;
    g.sound.loop('room', 'room', 0.15);
    g.sound.loop('hum', 'hum', 0.015);
    g.sound.loop('rain', 'rain', n === 5 ? 0 : 0.3);
    g.sound.loop('drone', 'pad', 0.22, n >= 4 ? 0.89 : n >= 2 ? 0.94 : 1);
    return f;
  }

  // ---------- menus ----------
  async titleScene() {
    this.token++;
    this.clearScene();
    const g = this.game;
    this.setupFloor(1);
    g.sound.stopAllLoops();
    g.sound.loop('rain', 'rain', 0.25);
    g.sound.loop('drone', 'pad', 0.2);
    const ghost = g.addGhost('sayo');
    ghost.setPose('stand');
    ghost.root.position.set(12.5, 0, 0.2);
    ghost.face(new THREE.Vector3(0, 0, 0));
    const cam = g.camera;
    cam.position.set(-13, 1.45, 0.6);
    cam.lookAt(12, 1.2, -0.2);
    let t = 0;
    const tok = this.token;
    const f = (dt) => {
      if (tok !== this.token) return g.removeUpdater(f);
      t += dt;
      cam.position.x = -13 + Math.sin(t * 0.05) * 1.5;
      cam.lookAt(12, 1.2 + Math.sin(t * 0.3) * 0.05, -0.2);
      ghost.setOpacity(Math.sin(t * 0.7) > 0.6 ? 0 : 0.9);
    };
    g.addUpdater(f);
  }

  async newGame() {
    const g = this.game;
    this.token++;
    g.ui.fade(1, 600);
    g.sound.stopAllLoops();
    g.sound.loop('rain', 'rain', 0.5);
    await g.ui.cards([
      ['December 13, 1999.<small>平成十一年 十二月十三日</small>', 3000],
      ['Three days ago, my sister Haruka stopped answering her phone.<small>Kenta Mori, 24</small>', 3800],
      ['She had just moved into Room 502 of Aoba Heights.<br>The rent was almost nothing.', 3800],
      ['Her last message came at 2:13 AM.', 3000],
    ]);
    g.ui.phone(true, `<div style="color:#8f897d">Haruka · 2:13</div>${this.boardPhoto()}<div><i>she wants another game.</i></div>`);
    await new Promise((r) => setTimeout(r, 4500));
    g.ui.phone(false);
    await g.ui.cards([['It is 2:13 AM. I am standing in front of Aoba Heights.', 3000]]);
    this.play(1);
  }

  // Grainy halftone photo of the building for the newspaper.
  newsPhoto(dawn) {
    const t = canvasTexture(320, 220, (c, w, h) => {
      const sky = c.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, dawn ? '#9a9a9a' : '#141414'); sky.addColorStop(1, dawn ? '#d8d8d8' : '#2a2a2a');
      c.fillStyle = sky; c.fillRect(0, 0, w, h);
      c.fillStyle = dawn ? '#3a3a3a' : '#0c0c0c'; c.fillRect(70, 40, 180, 170);
      for (let f = 0; f < 5; f++) for (let k = 0; k < 5; k++) {
        const lit = !dawn && f === 0 && k === 1;
        c.fillStyle = lit ? '#e8e8e8' : dawn ? '#6a6a6a' : '#1e1e1e';
        c.fillRect(84 + k * 33, 52 + f * 30, 20, 16);
      }
      for (let f = 0; f < 5; f++) { c.fillStyle = dawn ? '#555' : '#222'; c.fillRect(64, 72 + f * 30, 192, 3); }
      if (dawn) { c.fillStyle = '#2a2a2a'; c.fillRect(0, 196, w, 24); }
      // Halftone + grain.
      const img = c.getImageData(0, 0, w, h);
      for (let i = 0; i < img.data.length; i += 4) { const v = img.data[i] + (Math.random() - 0.5) * 50; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; }
      c.putImageData(img, 0, 0);
      c.fillStyle = 'rgba(0,0,0,0.18)';
      for (let y = 0; y < h; y += 4) for (let x = (y / 4) % 2 ? 2 : 0; x < w; x += 4) c.fillRect(x, y, 1.3, 1.3);
    });
    return t.image.toDataURL('image/jpeg', 0.8);
  }

  boardPhoto() {
    const t = canvasTexture(240, 200, (c, w, h) => {
      c.fillStyle = '#1a1210'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#3a2a22'; c.fillRect(20, 20, 200, 170);
      for (let r = 0; r < 6; r++) for (let k = 0; k < 7; k++) {
        const v = Math.random();
        c.fillStyle = r < 2 && v < 0.6 ? (v < 0.3 ? '#7a0a0a' : '#e7e0d0') : '#0c0908';
        c.beginPath(); c.arc(38 + k * 27.5, 172 - r * 26, 10, 0, 7); c.fill();
      }
      c.fillStyle = 'rgba(255,255,255,0.08)'; c.fillRect(0, 0, w, h);
    });
    return `<img alt="A photo of a four-in-a-row board" src="${t.image.toDataURL()}">`;
  }

  async play(n) {
    const g = this.game;
    this.token++;
    this.n = n;
    g.store('l5_save', { floor: n });
    g.ui.show('#title', false);
    g.ui.closePanel();
    g.ui.hideDeath();
    g.ui.show('#pause', false);
    g.cutscene = false;
    if (this.savedApply) g.player.apply = this.savedApply;
    g.playing = true;
    g.inDuel = false;
    g.duel.clear();
    g.ui.hud(true);
    try {
      await this[`floor${n}`]();
    } catch (e) {
      if (!(e instanceof Abort)) console.error(e);
    }
  }

  async arrive(n, text, jp) {
    const g = this.game;
    const f = this.setupFloor(n);
    g.player.place(f.anchors.start, -Math.PI / 2);
    g.ui.fade(0, 1500);
    this.say(text, 4, jp);
    this.eggs(n, f);
    return f;
  }

  // ---------- easter eggs ----------
  // One rubber duck hidden per floor, graffiti in the stairwell, and a few odd objects.
  eggs(n, f) {
    const g = this.game;
    // Random clutter and flyers, once this floor's own props are in place.
    setTimeout(() => { if (g.floor === f) scatter(g, f); }, 0);
    const DUCKS = { 1: [15.1, 0, 0.95], 2: [3.0, 0, -3.5], 3: [-1.0, 0, -5.9], 4: [20.6, 0, 1.0], 5: [12.0, 0, 1.0] };
    const found = new Set(g.store('l5_ducks') || []);
    const [x, y, z] = DUCKS[n];
    if (!found.has(n)) {
      const duck = f.prop('rubber_duck_toy', x, y, z, Math.random() * 6, 0.13, false);
      const it = f.interact(duck, 'Squeeze the duck', () => {
        g.sound.squeak();
        found.add(n);
        g.store('l5_ducks', [...found]);
        it.enabled = false;
        duck.visible = false;
        this.say(found.size >= 5 ? 'Five ducks. Somewhere, a little girl laughs.' : `A rubber duck. (${found.size}/5)`, 2.5, found.size >= 5 ? 'ふふっ' : '', found.size >= 5 ? 'egg_duck_all' : 'egg_duck');
        if (found.size >= 5) g.sound.giggle(0);
      }, 1.4);
    }
    const SPRAY = { 1: ['あそぼ', '#8a1010', 0.55, 30], 2: ["DON'T LET HER WIN", '#b01818', 1.7, 34], 3: ['KEEP THE LIGHT OFF', '#d8d0b8', 1.7, 32], 4: ['鏡を信じるな', '#b01818', 1.6, 44], 5: ['ずっと待ってた', '#1a0a06', 1.5, 44] };
    const [txt, col, gy, size] = SPRAY[n];
    const tex = canvasTexture(512, 128, (c, w, h) => {
      c.font = `bold ${size}px "Special Elite", "Noto Sans JP", sans-serif`;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = col; c.globalAlpha = 0.85;
      c.fillText(txt, w / 2, h / 2);
      for (let i = 0; i < 18; i++) { c.globalAlpha = 0.6; c.fillRect(w / 2 - 150 + Math.random() * 300, h / 2 + 12 + Math.random() * 8, 2, 6 + Math.random() * 26); }
    });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.3), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 1, depthWrite: false }));
    sign.position.set(n === 1 ? -12.9 : -13.4, gy, CORRIDOR.zWall + 0.008);
    sign.rotation.z = (Math.random() - 0.5) * 0.08;
    f.group.add(sign);
  }

  // ---------- duel ----------
  // Sets up a low table with the board in a room, the ghost kneeling opposite.
  table(x, z, rotY = 0) {
    const f = this.game.floor;
    const t = f.prop('small_wooden_table_01', x, 0, z, rotY, null, true);
    // Zabuton cushions
    const cush = new THREE.MeshStandardMaterial({ color: 0x5b1f24, roughness: 0.95 });
    f.add(box(0.5, 0.07, 0.5, cush, 1), x, 0.035, z + 0.62);
    f.add(box(0.5, 0.07, 0.5, cush, 1), x, 0.035, z - 0.62);
    return t;
  }

  async duelLoop({ n, ghost, x, z, h, d, name, jp, fake = false, playerFirst = true, onMove, lose = 'again' }) {
    const g = this.game;
    while (true) {
      const result = await this.duelOnce({ ghost, x, z, h, d, name, fake, playerFirst, onMove });
      this.check(this.tokenAt);
      if (result === 'win') return 'win';
      if (result === 'draw') { await this.say('A draw. "Again," it whispers.', 3, 'もう一回', `duel_draw_f${n}`); continue; }
      this.losses(n, 1);
      await this.jumpscare(ghost);
      if (lose === 'end') return 'lose';
      await this.say(`"Again." (Games lost on this floor: ${this.losses(n)})`, 3, 'もう一回…', `duel_again_f${n}`);
    }
  }

  async duelOnce({ ghost, x, z, h, d, name, fake, playerFirst, onMove }) {
    const g = this.game;
    this.tokenAt = this.token;
    g.inDuel = true;
    g.player.enabled = false;
    document.exitPointerLock?.();
    g.ui.prompt('');
    g.ui.show('#crosshair', false);
    g.duelGhost = ghost;
    ghost.setPose(ghost.kind === 'boy' ? 'stand' : 'kneel');
    ghost.root.position.set(x, 0, z - 0.58);
    ghost.root.rotation.y = 0;
    ghost.setOpacity(1);
    const boardPos = new THREE.Vector3(x, 0.53, z - 0.02);
    // Kneel at the table: camera low, looking at the board.
    this.startCutscene();
    await this.camTo(new THREE.Vector3(x, 1.06, z + 0.86), new THREE.Vector3(x, 0.84, z - 0.25), 1.2);
    const result = await g.duel.start({
      heuristic: h, depth: d, ghostName: name, playerFirst, minThink: fake ? 500 : 900,
      showAI: !fake, place: { pos: boardPos, rotY: 0 }, onMove,
    });
    g.inDuel = false;
    g.duelGhost = null;
    // Stand back up.
    g.player.pos.set(x, 0, z + 0.95);
    g.player.yaw = 0; g.player.pitch = -0.2;
    this.endCutscene();
    return result;
  }

  async jumpscare(ghost) {
    const g = this.game;
    this.startCutscene();
    const cam = g.camera;
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
    ghost.setPose('stand');
    const p = cam.position.clone().add(fwd.multiplyScalar(0.42));
    ghost.root.position.set(p.x, cam.position.y - ghost.headPivot.position.y - 0.02, p.z);
    ghost.face(cam.position);
    ghost.setOpacity(1);
    g.sound.scream();
    g.ui.flash('#7a0000', 600);
    g.forcedSanity = 1;
    const base = cam.position.clone();
    let t = 0;
    await new Promise((res) => {
      const f = (dt) => {
        t += dt;
        cam.position.set(base.x + (Math.random() - 0.5) * 0.06, base.y + (Math.random() - 0.5) * 0.06, base.z);
        ghost.headPivot.scale.setScalar(1 + t * 0.6);
        if (t > 0.9) { g.removeUpdater(f); res(); }
      };
      g.addUpdater(f);
    });
    await g.ui.fade(1, 200);
    ghost.headPivot.scale.setScalar(1);
    g.forcedSanity = null;
    cam.position.copy(base);
    await this.wait(0.8);
    g.ui.fade(0, 900);
    this.endCutscene();
  }

  // Ghost seen from the corner of your eye: vanishes when you look at it.
  presence(ghost, pos, { stay = 8, cos = 0.93, sound = true } = {}) {
    const g = this.game;
    ghost.setPose('stand');
    ghost.root.position.copy(pos);
    ghost.face(g.player.pos);
    ghost.setOpacity(0.9);
    let t = 0, seen = false;
    return new Promise((res) => {
      const f = (dt) => {
        t += dt;
        ghost.face(g.player.pos);
        if (!seen && this.looking(pos.clone().setY(1.3), cos)) { seen = true; t = stay - 0.35; if (sound) g.sound.sting(0.5); }
        if (t > stay) { ghost.setOpacity(0); g.removeUpdater(f); res(seen); }
      };
      g.addUpdater(f);
    });
  }

  async climb(next, { fake = false } = {}) {
    const g = this.game;
    const f = g.floor;
    this.startCutscene();
    await this.camTo(new THREE.Vector3(-16.6, 1.6, -0.8), new THREE.Vector3(-19, 1.6, -3.2), 1.6);
    g.sound.step(); await this.wait(0.3); g.sound.step();
    await this.camTo(new THREE.Vector3(-19.2, 3.2, -3.2), new THREE.Vector3(-21, 3.4, -3.2), 2.2);
    if (!fake) {
      await g.ui.fade(1, 900);
      this.endCutscene();
      return this.play(next);
    }
    // The fourth-floor illusion: the stairs keep going, and it is always 4F.
    for (let i = 0; i < 3; i++) {
      await g.ui.fade(1, 400);
      g.camera.position.set(-16.6, 1.6, -0.8);
      g.camera.lookAt(-21, 1.6, -0.4);
      f.floorSignMesh.scale.setScalar(1 + i * 0.3);
      await g.ui.fade(0, 500);
      this.say(i === 0 ? '4F… ?' : i === 1 ? '4F again.' : '4F. 4F. 4F.', 1.8, '四階');
      g.sound.whisper(1.2, 0, 0.2 + i * 0.1);
      await this.wait(1.4);
      await this.camTo(new THREE.Vector3(-19.2, 3.2 - i * 0.2, -3.2), new THREE.Vector3(-21, 3.4, -3.2), 1.4 - i * 0.3);
    }
    // The stairs vanish.
    f.stairs.visible = false;
    g.sound.sting(1);
    g.forcedSanity = 1;
    g.sound.whoosh(2.2);
    const cam = g.camera;
    let v = 0;
    await new Promise((res) => {
      const fall = (dt) => {
        v += 9.8 * dt;
        cam.position.y -= v * dt;
        cam.rotation.x -= dt * 1.4; cam.rotation.z += dt * 0.9;
        if (cam.position.y < -26) { g.removeUpdater(fall); res(); }
      };
      g.addUpdater(fall);
    });
    g.sound.slam();
    await g.ui.fade(1, 60);
    g.forcedSanity = null;
    await g.ui.death('YOU DIED', true);
    this.endCutscene();
  }

  // ---------- floors ----------
  async floor1() {
    const g = this.game;
    const f = await this.arrive(1, 'The stairs are chained. Haruka is on the fifth floor.', '階段に鎖が…');
    this.tokenAt = this.token;
    f.reserved = [[14.8, -0.4, 0.8]]; // a missing disc appears here later
    const vend = f.vending(-8, -0.8);
    const DRINKS = ['Hot corn soup', 'Melon soda', 'Cold barley tea', 'Canned coffee, black', 'Royal milk tea', 'Ramune'];
    let coins = 0;
    f.interact(vend, 'Buy a drink (¥120)', () => {
      coins++;
      g.sound.clack();
      if (coins === 7) { g.sound.knock(3, 0, 0.9); this.say('Something inside the machine knocks back.', 3, 'コンコン'); return; }
      if (coins > 7) return this.say('Sold out. Every button.', 2);
      setTimeout(() => g.sound.clack(), 500);
      this.say(`${DRINKS[Math.floor(Math.random() * DRINKS.length)]}. Still warm, somehow.`, 2, '', 'egg_vend_drink');
    }, 1.6);
    f.prop('exterior_aircon_unit', 9.6, 0.32, -0.95, 0, 0.75, true);
    f.prop('WetFloorSign_01', -2.5, 0, 0.6, 0.4);
    f.prop('utility_box_01', 15.4, 0, -0.95, 0);
    const room = f.room('103', { floor: 'tatami', special: ['calendar'] });
    this.table(room.x, -3.6);
    f.prop('steel_frame_shelves_02', room.x + 2.1, 0, -5.9, 0);
    f.prop('plastic_crate_01', room.x - 2.0, 0, -2.2, 0.2);
    f.prop('cardboard_box_01', room.x + 1.9, 0, -2.0, -0.4);
    f.note(-14.5, 0.02, -0.6, 0, 'Notice taped to the mailboxes',
      'To all residents:\nThe fifth floor remains closed\nsince the fire of 1987.\nDo not open your door\nif a child knocks at night.\n\n— Kanda, caretaker');
    f.interact(f.gate, 'Locked', () => this.say('A chain and a padlock. I need a key.', 2.5));
    this.obj('Find a way upstairs.');

    await this.until(() => g.player.pos.x > -6);
    // A ball bounces out of 103.
    const ball = f.prop('football', room.x, 0, -1.4, 0, 0.22, false);
    f.openDoor('103', 0.7, 2);
    g.sound.creak(0.4);
    g.sound.ballBounce(6);
    let bv = 1.2;
    const roll = (dt) => { ball.position.x -= bv * dt; ball.position.z = Math.min(0.6, ball.position.z + dt * 0.7); ball.rotation.z += bv * dt * 4; bv *= 0.995; if (bv < 0.05) g.removeUpdater(roll); };
    g.addUpdater(roll);
    await this.wait(1.4);
    g.sound.giggle(0.4);
    this.say('…Hello? Is someone there?', 2.5);
    const boy = g.addGhost('boy');
    await this.wait(2.5);
    this.presence(boy, new THREE.Vector3(room.x + 0.2, 0, -1.6), { stay: 6 });
    f.openDoor('103', 1.6, 1);
    this.obj('Look inside room 103.');
    await this.until(() => g.player.pos.z < -1.6);

    // The board is missing four discs.
    this.say('A game board on the table. Four discs are missing.', 3, '駒が足りない');
    this.obj('Find the 4 missing discs (0/4).');
    const spots = [[room.x - 1.9, 0.06, -5.7], [room.x + 2.1, 1.15, -5.9], [room.x - 2.1, 0.3, -2.2], [14.8, 0.06, -0.4]];
    let found = 0;
    for (const [x, y, z] of spots) {
      const d = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.016, 20), new THREE.MeshStandardMaterial({ color: 0x7a0a0a, emissive: 0x500000, emissiveIntensity: 1 }));
      d.position.set(x, y, z);
      f.group.add(d);
      // A faint pulse so the discs can be spotted in the dark.
      const ph = Math.random() * 6;
      g.addUpdater(() => { d.material.emissiveIntensity = 1 + 0.8 * Math.max(0, Math.sin(g.time * 2.5 + ph)); });
      const it = f.interact(d, 'Pick up the disc', () => {
        it.enabled = false; d.visible = false; found++;
        g.sound.clack();
        this.obj(`Find the 4 missing discs (${found}/4).`);
        if (found === 2) { g.sound.giggle(-0.5); this.presence(boy, new THREE.Vector3(-1, 0, 0.6), { stay: 7 }); }
        if (found === 3) { g.sound.knock(3, 0.6, 0.6); this.say('Something knocks from inside 101.', 2.5); }
      }, 1.4);
    }
    await this.until(() => found >= 4);
    g.sound.loop('music', 'musicbox', 0.35, 0.92);
    for (const L of f.lights) L.scale = 0.3;
    this.say('Music is playing in 103.', 2.5);
    this.obj('Return to the table in 103.');
    await this.until(() => this.near(room.x, -3.0, 1.1));
    g.sound.sting(0.7);
    this.say('"Play with me."', 2.5, 'あそぼう');
    await this.wait(1);
    await this.duelLoop({ n: 1, ghost: boy, x: room.x, z: -3.6, ...this.cfg(1) });
    g.sound.stopLoop('music');
    for (const L of f.lights) L.scale = 1;
    boy.setOpacity(0);
    await this.say('"You play like her…"', 2.5, 'あの子みたい');
    g.sound.clack();
    this.say('A rusty key fell where he was sitting.', 3);
    this.obj('Unlock the stairwell gate.');
    f.interactables = f.interactables.filter((i) => i.obj !== f.gate);
    const gateIt = f.interact(f.gate, 'Unlock the gate', () => { gateIt.enabled = false; f.openGate(); this.obj('Climb to the second floor.'); });
    await this.until(() => !f.gateCollider.on && this.near(-15.6, 0.1, 1.0));
    await this.climb(2);
  }

  cfg(n) { const G = GHOSTS[n]; return { h: n === 5 ? this.game.bestHeuristic() : G.h, d: G.d, name: G.name, jp: G.jp }; }

  async floor2() {
    const g = this.game;
    const f = await this.arrive(2, 'Second floor. Every peephole is glowing.', '覗き穴が光っている');
    this.tokenAt = this.token;
    for (const d of Object.values(f.doors)) d.peep.material = new THREE.MeshBasicMaterial({ color: 0xff2a1a });
    for (const L of f.lights) L.scale = 0.75;
    f.prop('plastic_monobloc_chair_01', -2.5, 0, 0.7, 2.5);
    f.prop('trashbag', -13.6, 0, -0.8, 1.2);
    f.note(-12.6, 0.02, 0.6, 0, 'A page from a diary',
      'Mr. Ota in 204 turned his TV up again tonight.\nThe girl knocked on every door.\nI heard her through the noise.\nI did not get up.\n\nNone of us got up.');
    const salary = g.addGhost('salaryman');
    // Three TVs in open doorways.
    const tvDoors = ['201', '203', '205'];
    const tvs = [];
    for (const num of tvDoors) {
      const r = f.room(num, { depth: 2.4, floor: 'floor2', light: 0x9fb5ff, lightI: 0.6 });
      f.openDoor(num, 1.3, 3);
      const tv = f.prop('Television_01', r.x, 0, -2.6, 0, 0.5, true);
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.27), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      scr.position.set(r.x, 0.26, -2.34);
      f.group.add(scr);
      const tex = canvasTexture(64, 48, () => {});
      scr.material.map = tex;
      const glow = new THREE.PointLight(0xc8d8ff, 1.8, 4, 2);
      glow.position.set(r.x, 0.4, -1.9);
      f.group.add(glow);
      const audio = g.sound.positional(scr, 'static', 0.9, 1.2);
      const anim = () => {
        const c = tex.image.getContext('2d');
        const img = c.createImageData(64, 48);
        for (let i = 0; i < img.data.length; i += 4) { const v = Math.random() * 255; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
        c.putImageData(img, 0, 0);
        tex.needsUpdate = true;
        glow.intensity = 1.2 + Math.random() * 1.2;
      };
      g.addUpdater(anim);
      tvs.push({ scr, glow, audio, anim, on: true, x: r.x });
    }
    this.obj('Turn off the three televisions (0/3).');
    let off = 0;
    const closer = [new THREE.Vector3(15, 0, 0.3), new THREE.Vector3(8.5, 0, 0.5), new THREE.Vector3(3, 0, 0.4)];
    for (const tv of tvs) {
      f.interact(tv.scr, 'Turn off the TV', (it) => {
        if (!tv.on) return;
        tv.on = false; it.enabled = false;
        g.removeUpdater(tv.anim);
        tv.scr.material.map = null; tv.scr.material.color.set(0x050505);
        tv.glow.intensity = 0;
        tv.audio?.stop();
        g.sound.clack();
        off++;
        this.obj(`Turn off the three televisions (${off}/3).`);
        setTimeout(() => {
          g.sound.heartbeat(0.6);
          this.presence(salary, closer[off - 1], { stay: off === 3 ? 4 : 9, cos: 0.95 });
        }, 1200);
      }, 1.5);
    }
    await this.until(() => off >= 3);
    await this.wait(5);
    g.sound.slam();
    f.openDoor('204', 1.6, 0.8);
    g.sound.creak(0.6);
    const room = f.room('204', { floor: 'tatami', light: 0x9fb5ff, lightI: 1.2, special: ['tournament'] });
    const tv = f.prop('television_02', room.x - 1.4, 0, -4.4, 0.6, 0.42);
    const scrLight = new THREE.PointLight(0xc8d8ff, 1.5, 4, 2);
    scrLight.position.set(room.x - 1.2, 0.4, -4.0);
    f.group.add(scrLight);
    g.addUpdater(() => { scrLight.intensity = 0.8 + Math.random() * 1.4; });
    g.sound.positional(tv, 'static', 0.5, 1);
    this.table(room.x, -3.6);
    f.prop('cardboard_box_01', room.x + 2, 0, -5.8, 0.2);
    this.say('The door of 204 opened by itself.', 3);
    this.obj('Enter room 204.');
    await this.until(() => this.near(room.x, -3.0, 1.1));
    this.say('"Turn it down. I can\'t hear myself think."', 3, 'うるさい…');
    await this.wait(1);
    await this.duelLoop({ n: 2, ghost: salary, x: room.x, z: -3.6, ...this.cfg(2) });
    salary.setOpacity(0);
    await this.say('"I heard her. I heard her knocking."', 3, '聞こえていたんだ');
    f.openGate();
    this.obj('Climb to the third floor.');
    await this.until(() => this.near(-15.6, 0.1, 1.0));
    await this.climb(3);
  }

  async floor3() {
    const g = this.game;
    const f = await this.arrive(3, 'Keys jingling somewhere ahead.', '鍵の音');
    this.tokenAt = this.token;
    for (const L of f.lights) { L.scale = 0.55; L.light.color.set(0xffe0b0); }
    f.prop('steel_frame_shelves_02', -13.8, 0, -0.95, 0);
    f.prop('plastic_crate_01', 10.2, 0, 0.9, 0.5);
    f.note(-14.2, 0.02, 0.7, 0, 'Caretaker\'s log, 14 Dec 1987',
      'Fire on 5F. I locked the stairwell door\nso it would not spread.\nI did not know Sayo was still up there.\n\nThe master key stays in 302.\nThe office is 305.');
    const lady = g.addGhost('landlady');
    lady.setPose('walk');
    lady.root.position.set(12, 0, 0.1);
    lady.setOpacity(0.95);
    lady.flicker = 0.05;
    // Room 302 holds the key; it is open.
    const r302 = f.room('302', { floor: 'floor2', depth: 3, light: 0xffd090, lightI: 1 });
    f.openDoor('302', 1.2, 3);
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.006, 6, 12), new THREE.MeshStandardMaterial({ color: 0xc8a050, metalness: 1, roughness: 0.3, emissive: 0x332200 }));
    hook.position.set(r302.x + 2.3, 1.4, -3.0);
    f.group.add(hook);
    let hasKey = false;
    const keyIt = f.interact(hook, 'Take the master key', () => { hasKey = true; keyIt.enabled = false; hook.visible = false; g.sound.keys(); this.obj('Open the caretaker\'s office, 305.'); this.say('The master key. Now the office.', 2.5); });
    const office = f.room('305', { floor: 'floor2', light: 0xffd090, lightI: 1.6 });
    f.prop('metal_office_desk', office.x + 1.2, 0, -5.6, 0);
    f.prop('SchoolChair_01', office.x + 1.2, 0, -4.9, Math.PI);
    const clock = f.prop('alarm_clock_01', office.x + 0.6, 0.79, -5.7, 0.3, null, false);
    f.interact(clock, 'Check the clock', () => { g.sound.chime(false); this.say('2:13 AM. It has said 2:13 all night.', 2.5, '二時十三分'); }, 1.5);
    this.table(office.x - 0.4, -3.4);
    f.interact(f.doors['305'].door, 'Open', () => {
      if (!hasKey) return this.say('Locked. "CARETAKER" on the plate.', 2.5);
      f.openDoor('305', 1.6, 1.2); g.sound.creak(0.5);
    }, 1.8);
    this.obj('Find the master key in 302. Stay out of her sight: lights off (F), hide in the open rooms. N skips.');
    this.say('She is patrolling. If she sees me…', 3);

    // Two more open rooms to duck into while she passes.
    for (const num of ['303', '304']) { f.room(num, { floor: 'floor2', light: 0xffd090, lightI: 0.5 }); f.openDoor(num, 1.2, 3); }

    // Patrol and detection. She walks between 302 and 305 without blocking either door.
    let dir = -1, caught = false, patrol = true, speed = 0.6, catches = 0;
    const patrolF = (dt) => {
      if (!patrol) return;
      const p = lady.root.position;
      p.x += dir * dt * speed;
      if (p.x < -2.5) dir = 1;
      if (p.x > 10) dir = -1;
      lady.root.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      if (Math.random() < dt * 0.4) g.sound.keys(Math.max(-1, Math.min(1, (p.x - g.player.pos.x) / 8)));
      const pp = g.player.pos;
      const dx = pp.x - p.x, dz = pp.z - p.z, dist = Math.hypot(dx, dz);
      const ahead = (dx * dir) / (dist || 1);
      const inRoom = pp.z < -1.5;
      const seen = !inRoom && dist < (g.player.lightOn ? 4.5 : 1.5) && ahead > 0.6;
      if ((seen || (!inRoom && dist < 0.6)) && !caught && !g.cutscene) caught = true;
    };
    g.addUpdater(patrolF);
    // Shortcut: N (or the button) skips the stealth part.
    const skip = () => {
      if (g.cutscene || patrol === false) return;
      hasKey = true; keyIt.enabled = false; hook.visible = false;
      if (!f.doors['305'].open) f.openDoor('305', 1.6, 1.2);
      g.player.place(new THREE.Vector3(office.x - 0.4, 0, -2.7), 0);
    };
    g.ui.skipButton('Skip stealth', skip);
    while (true) {
      await this.until(() => caught || (hasKey && f.doors['305'].open && this.near(office.x - 0.4, -2.8, 1.1)));
      if (!caught) break;
      catches++;
      speed = Math.max(0.35, speed * 0.85);
      g.sound.sting(1);
      this.say('"Who let you in?"', 1.5, '誰だ');
      await this.wait(0.4);
      lady.setPose('stand');
      await this.jumpscare(lady);
      lady.setPose('walk');
      lady.root.position.set(9.5, 0, 0.1);
      dir = -1;
      g.player.place(f.anchors.start, -Math.PI / 2);
      caught = false;
      this.say(catches >= 2 ? 'Wait in 302 until she walks away, then run. Or press N to skip.' : 'Back at the stairs. Keep the light off and duck into the open rooms.', 4);
    }
    g.ui.skipButton(null);
    patrol = false;
    g.removeUpdater(patrolF);
    this.say('She is already here. Sitting. Waiting.', 3, '待っていた');
    await this.wait(1);
    await this.duelLoop({ n: 3, ghost: lady, x: office.x - 0.4, z: -3.4, ...this.cfg(3) });
    lady.setOpacity(0);
    await this.say('"Don\'t let her win again."', 3, 'あの子に勝たせないで');
    f.openGate();
    this.obj('Climb to the fourth floor.');
    await this.until(() => this.near(-15.6, 0.1, 1.0));
    await this.climb(4);
  }

  async floor4(after = false) {
    const g = this.game;
    const f = await this.arrive(4, after ? '…I\'m still on the fourth floor.' : 'Fourth floor. It\'s quiet. Too quiet.', after ? 'まだ四階' : '四階');
    this.tokenAt = this.token;
    for (const L of f.lights) { L.flicker = 0; L.light.color.set(0xcfe0ff); }
    // A big mirror at the end of the corridor, with a room hidden behind it.
    f.endWall.visible = false;
    const mirror = f.mirror(2.3, 2.5, CORRIDOR.x1 - 0.02, 1.27, 0.05, -Math.PI / 2);
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x3a2818, roughness: 0.6 });
    for (const [w, h, y, z] of [[0.1, 2.6, 1.3, -1.2], [0.1, 2.6, 1.3, 1.3], [0.1, 0.1, 2.56, 0.05], [0.1, 0.1, 0.05, 0.05]])
      f.add(box(0.1, h, z === 0.05 ? 2.6 : 0.1, frameMat, 1), CORRIDOR.x1 + 0.03, y, z);
    // Real 404, behind the glass.
    const hidden = new THREE.Group();
    f.group.add(hidden);
    const hwm = g.assets.material('plaster', 1, 1, { color: 0x7d7468 });
    const hfloor = box(5, 0.1, 2.6, g.assets.material('tatami'), 1.8); hfloor.position.set(18.6, 0, 0.05); hidden.add(hfloor);
    const hceil = box(5, 0.1, 2.6, hwm); hceil.position.set(18.6, 2.6, 0.05); hidden.add(hceil);
    for (const z of [-1.3, 1.4]) { const w = box(5, 2.6, 0.2, hwm); w.position.set(18.6, 1.3, z); hidden.add(w); }
    const back = box(0.2, 2.6, 2.6, hwm); back.position.set(21.2, 1.3, 0.05); hidden.add(back);
    const red = new THREE.PointLight(0xff3020, 2.2, 6, 2); red.position.set(18.6, 2.2, 0.05); hidden.add(red);
    f.solid(16, 21.3, -1.4, -1.2); f.solid(16, 21.3, 1.3, 1.5); f.solid(21.1, 21.3, -1.4, 1.5);
    // Clocks that run backwards.
    f.prop('wall_clock', -2, 1.9, CORRIDOR.zWall + 0.03, 0, 0.32, false);
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.11, 0.004), new THREE.MeshBasicMaterial({ color: 0x111111 }));
    hand.geometry.translate(0, 0.05, 0);
    hand.position.set(-2, 1.9 + 0.16, CORRIDOR.zWall + 0.07);
    f.group.add(hand);
    g.addUpdater((dt) => { hand.rotation.z += dt * 1.2; });
    f.note(-11.6, 0.02, 0.6, 0, 'Haruka\'s sticky note',
      'Kenta, if you read this:\nOn the fourth floor, the clocks run backwards.\nThe one in the glass lets you win.\nDon\'t believe the stairs.');
    const reflection = g.addGhost('reflection');

    if (!after) {
      // The fake challenge in 404.
      const room = f.room('404', { floor: 'tatami', light: 0xdfe8ff, lightI: 2.2, posters: false });
      f.openDoor('404', 1.5, 0.8);
      f.mirror(2.6, 2.2, room.x + 2.48, 1.2, -3.7, -Math.PI / 2);
      f.mirror(2.6, 2.2, room.x - 2.48, 1.2, -3.7, Math.PI / 2);
      this.table(room.x, -3.6);
      this.obj('Room 404 is open.');
      await this.until(() => this.near(room.x, -3.0, 1.1));
      this.say('He looks like me.', 2.5, '僕…？');
      await this.wait(1);
      const fake = await this.duelOnce({ ghost: reflection, x: room.x, z: -3.6, h: 'R', d: 1, name: 'The Reflection in 404', fake: true });
      if (fake !== 'win') { await this.say('It smiles. "Try again."', 2); return this.play(4); }
      reflection.setOpacity(0);
      g.sound.chime(true);
      for (const L of f.lights) L.scale = 1.4;
      g.sound.stopLoop('drone');
      await this.say('That was easy. The stairs are open. Finally.', 3);
      f.openGate();
      this.obj('Climb to the fifth floor.');
      await this.until(() => this.near(-15.6, 0.1, 1.0));
      await this.climb(5, { fake: true });
      // The fall was an illusion.
      await this.wait(0.5);
      g.ui.hideDeath();
      return this.play4After();
    }

    // After the fall: the real challenge is behind the mirror.
    this.obj('Find something to break the mirror.');
    const ext = f.prop('korean_fire_extinguisher_01', -5.6, 0, CORRIDOR.zWall + 0.2, 0, 0.6, false);
    let hasExt = false;
    const extIt = f.interact(ext, 'Take the fire extinguisher', () => { hasExt = true; extIt.enabled = false; ext.visible = false; g.sound.clack(); this.obj('Break the mirror at the end of the corridor.'); });
    // Every time you look into the mirror, your reflection is a little late.
    let broken = false;
    const mirIt = f.interact(mirror, 'Break the mirror', () => {
      if (!hasExt) return this.say('My reflection moved a second after I did.', 2.5);
      broken = true; mirIt.enabled = false;
      g.sound.glass();
      g.ui.flash('#ffffff', 300);
      mirror.visible = false;
      f.endCollider.on = false;
    }, 2.4);
    await this.until(() => broken);
    g.sound.sting(0.8);
    this.table(18.6, 0.2, 0);
    this.say('The real 404 was behind the glass.', 3, '本当の四〇四号室');
    this.obj('Face your reflection.');
    await this.until(() => this.near(18.6, 0.8, 1.0));
    await this.wait(0.5);
    await this.duelLoop({ n: 4, ghost: reflection, x: 18.6, z: 0.2, ...this.cfg(4) });
    reflection.setOpacity(0);
    await this.say('"You didn\'t believe me this time."', 3, '今度は信じなかったね');
    f.openGate();
    this.obj('Climb to the fifth floor. For real.');
    await this.until(() => this.near(-15.6, 0.1, 1.0));
    await this.climb(5);
  }

  async play4After() {
    const g = this.game;
    this.token++;
    g.ui.show('#pause', false);
    try { await this.floor4(true); } catch (e) { if (!(e instanceof Abort)) console.error(e); }
  }

  async floor5() {
    const g = this.game;
    const f = await this.arrive(5, 'The fifth floor. It is burning, and it is 1987.', '五階');
    this.tokenAt = this.token;
    g.sound.stopLoop('rain');
    g.sound.loop('fire', 'fire', 0.45);
    for (const L of f.lights) { L.light.color.set(0xff7a30); L.scale = 0.8; L.flicker = 0.25; }
    // Fallen plywood and scorch.
    const ply = new THREE.MeshStandardMaterial({ color: 0x3a2a1a, roughness: 1 });
    for (const [x, rz] of [[-12, 0.3], [-3, -0.6], [6, 0.5]]) { const b = box(1.2, 0.03, 2.2, ply, 1); b.position.set(x, 0.05, 0); b.rotation.set(0.08, rz, 0.05); f.group.add(b); }
    // Embers rising.
    const N = 300, pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) pos.set([(Math.random() - 0.5) * 32, Math.random() * 2.6, (Math.random() - 0.5) * 2.4], i * 3);
    const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const embers = new THREE.Points(eg, new THREE.PointsMaterial({ color: 0xff8a3a, size: 0.03, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    f.group.add(embers);
    const fireLights = [];
    for (const x of [-9, 0, 9]) { const l = new THREE.PointLight(0xff5a1a, 3, 6, 2); l.position.set(x, 0.4, -0.8); f.group.add(l); fireLights.push(l); }
    g.addUpdater((dt) => {
      const p = eg.attributes.position.array;
      for (let i = 0; i < p.length; i += 3) { p[i + 1] += dt * (0.3 + (i % 7) * 0.05); p[i] += Math.sin(p[i + 1] * 3 + i) * dt * 0.1; if (p[i + 1] > 2.6) p[i + 1] = 0; }
      eg.attributes.position.needsUpdate = true;
      for (const l of fireLights) l.intensity = 2 + Math.random() * 2.5;
    });
    // Knocking on every door.
    const knock = setInterval(() => { if (g.floor === f && !g.inDuel) g.sound.knock(3, Math.random() * 2 - 1, 0.5); }, 5200);
    f.note(-13.2, 0.02, 0.7, 0, 'A child\'s drawing, scorched',
      'A girl with a game board.\nFive floors. Every door is closed.\n\n"Will anyone play with me?"');
    const sayo = g.addGhost('sayo');
    this.table(13.2, 0.25, 0);
    sayo.setPose('kneel');
    sayo.setOpacity(1);
    sayo.root.position.set(13.2, 0, 0.25 - 0.58);
    g.sound.loop('music', 'musicbox', 0.4, 0.85);
    this.obj('Go to the girl at the end of the corridor.');
    await this.until(() => this.near(13.2, 0.9, 1.2));
    g.sound.stopLoop('music');
    await this.say('"You came all the way up. Nobody ever does."', 3.5, 'やっと来てくれた');
    await this.say('"Finish the game with me. If you win, I will let her go."', 3.5, '最後まで遊んで');
    let dark = false;
    const result = await this.duelLoop({
      n: 5, ghost: sayo, x: 13.2, z: 0.25, ...this.cfg(5), lose: 'end',
      onMove: (k) => {
        if (k === 12 && !dark) { dark = true; for (const L of f.lights) L.dead = true; for (const l of fireLights) l.visible = false; g.duel.darken(true); g.sound.sting(0.6); g.ui.duelStatus('The lights die. Only the discs glow.'); }
      },
    });
    clearInterval(knock);
    if (result === 'win') return this.trueEnding(sayo);
    return this.badEnding();
  }

  async trueEnding(sayo) {
    const g = this.game;
    g.sound.chime(true);
    await this.say('Sayo smiles for the first time.', 3, 'ありがとう');
    sayo.setOpacity(0);
    await g.ui.fade(1, 2500);
    g.sound.stopAllLoops();
    g.playing = false;
    g.ui.hud(false);
    const lost = Object.values(g.store('l5_losses') || {}).reduce((a, b) => a + b, 0);
    const ducks = (g.store('l5_ducks') || []).length;
    await g.ui.cards([
      ['The fire went out. The plywood fell away.<br>Room 502 was just a room.', 3800],
      ['Haruka was asleep on the floor, holding a four-in-a-row board.', 3800],
    ]);
    await g.ui.newspaper({
      paper: '青葉新聞', date: 'TUESDAY, DECEMBER 14, 1999 · MORNING EDITION',
      headline: 'Missing student found safe in sealed Aoba Heights',
      sub: 'Brother finds her asleep on fifth floor closed since 1987 fire',
      photo: this.newsPhoto(true), caption: 'Aoba Heights at dawn. The fifth floor has been sealed for twelve years.',
      body: [
        'Haruka Mori, 21, who had not been heard from for three days, was found unharmed early this morning in Room 502 of Aoba Heights. Her brother, Kenta Mori, 24, said he climbed the building after receiving a message from her phone at 2:13 AM.',
        'Firefighters say the stairwell to the fifth floor had been chained shut since the fire of December 14, 1987. How Ms. Mori got inside is not known. She told officers she "only remembers playing a game with a little girl."',
        `Residents of the building's lower floors say the knocking they have heard on winter nights stopped at dawn.${ducks >= 5 ? ' Five rubber ducks were found lined up neatly outside Room 501.' : ''}`,
      ],
      old: {
        paper: '青葉新聞', date: 'DECEMBER 15, 1987',
        headline: 'Girl, 9, dies in apartment fire',
        body: ['A fire on the fifth floor of Aoba Heights killed Sayo, 9, late on Monday. Neighbors told police they heard knocking in the night but thought it was children playing. The stairwell door had been locked by the caretaker.'],
      },
    });
    await g.ui.cards([
      ['Dawn came up over the town.<small>TRUE ENDING</small>', 3800],
      [`Games lost on the way up: ${lost}<small>Rubber ducks found: ${ducks}/5</small>`, 3000],
    ]);
    g.store('l5_save', null);
    await g.toTitle();
    g.ui.panel(g.ui.creditsHtml());
  }

  async badEnding() {
    const g = this.game;
    g.sound.stopAllLoops();
    g.playing = false;
    g.ui.hud(false);
    await g.ui.newspaper({
      paper: '青葉新聞', date: 'FRIDAY, DECEMBER 17, 1999',
      headline: 'Second sibling vanishes at Aoba Heights',
      sub: 'Search ends for brother of missing student',
      photo: this.newsPhoto(false), caption: 'A light in Room 502. The fifth floor has no electricity.',
      body: [
        'Police have ended their search for Kenta Mori, 24, whose car was found parked outside Aoba Heights on Monday morning. He had gone to the building to look for his sister, Haruka, 21, who is still missing.',
        'The stairwell chain was found unlocked. On a table on the fifth floor, officers found a four-in-a-row board with the game unfinished.',
        'The owners say the building will be demolished in the spring. Several residents have already moved out. "Someone keeps knocking," one said. "She wants another game."',
      ],
      old: {
        paper: '青葉新聞', date: 'DECEMBER 15, 1987',
        headline: 'Girl, 9, dies in apartment fire',
        body: ['A fire on the fifth floor of Aoba Heights killed Sayo, 9, late on Monday. Neighbors told police they heard knocking in the night but thought it was children playing.'],
      },
    });
    await g.ui.cards([
      ['At 2:13 AM, a new tenant arrived at Aoba Heights.', 3500],
      ['In the window of Room 502, a man was watching.<br>He looked a lot like Kenta.<small>BAD ENDING</small>', 4200],
    ]);
    g.ui.show('#pause');
    document.querySelector('#pause .box').firstElementChild.textContent = 'Try the fifth floor again';
    const restore = () => { document.querySelector('#pause .box').firstElementChild.textContent = 'Resume'; };
    const handler = (e) => {
      const p = e.target.closest('[data-p]')?.dataset.p;
      if (!p) return;
      removeEventListener('click', handler, true);
      restore();
      if (p === 'resume') { e.stopPropagation(); g.ui.show('#pause', false); this.play(5); }
    };
    addEventListener('click', handler, true);
  }

  // ---------- Free Duel ----------
  async freeDuel(kind, h, d, name, first) {
    const g = this.game;
    this.token++;
    this.clearScene();
    const f = this.setupFloor(kind === 'sayo' ? 5 : kind === 'reflection' ? 4 : kind === 'landlady' ? 3 : kind === 'salaryman' ? 2 : 1);
    const room = f.room(`${f.n}03`, { floor: 'tatami' });
    f.openDoor(`${f.n}03`);
    this.table(room.x, -3.6);
    const ghost = g.addGhost(kind);
    g.playing = true;
    g.ui.hud(true);
    g.player.place(new THREE.Vector3(room.x, 0, -2.6), 0);
    g.ui.fade(0, 800);
    g.ui.say('Esc gives up the game.', 2.5);
    const result = await this.duelOnce({ ghost, x: room.x, z: -3.6, h, d, name, playerFirst: first });
    if (result === 'lose') await this.jumpscare(ghost);
    g.playing = false;
    g.cutscene = false;
    g.ui.hud(false);
    document.exitPointerLock?.();
    return result === 'quit' ? 'lose' : result;
  }
}

// Floor 4 after the fall needs its own entry point.
Story.prototype.floor4After = function () { return this.floor4(true); };
