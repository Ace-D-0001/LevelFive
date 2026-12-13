// The cursed game of Connect Four, played on a real 3D board on a low
// table. The ghost's moves come from the minimax worker.

import * as THREE from 'three';
import { createBoard, play, isWinAt, isFull, canPlay, winningLine, COLS, ROWS } from '../ai/connect4.js';

const CELL = 0.064;
const R = 0.026;

export class Duel {
  constructor(game) {
    this.game = game;
    this.worker = new Worker('worker.js');
    this.reqId = 0;
    this.pending = {};
    this.worker.onmessage = (e) => { const p = this.pending[e.data.id]; if (p) { delete this.pending[e.data.id]; p(e.data); } };
    this.raycaster = new THREE.Raycaster();
    this.mouse = new THREE.Vector2(-9, -9);
    this.active = false;
    this.hoverCol = -1;
    addEventListener('mousemove', (e) => { this.mouse.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); });
    addEventListener('mousedown', (e) => { if (this.active && e.button === 0 && this.waitingHuman && this.hoverCol >= 0) this.humanPick(this.hoverCol); });
    addEventListener('keydown', (e) => {
      if (!this.active || !this.waitingHuman) return;
      const k = Number(e.key);
      if (k >= 1 && k <= 7) this.humanPick(k - 1);
    });
  }

  askAI(board, me, heuristic, depth) {
    const id = ++this.reqId;
    return new Promise((res) => {
      this.pending[id] = (d) => res(d.result);
      this.worker.postMessage({ type: 'move', id, cells: Array.from(board.cells), heights: Array.from(board.heights), moves: board.moves, me, heuristic, depth });
    });
  }

  runExperiments(depth, games, onMsg) {
    const id = ++this.reqId;
    return new Promise((res) => {
      const handler = (e) => {
        if (e.data.id !== id) return;
        if (e.data.type === 'done') { this.worker.removeEventListener('message', handler); res(e.data); }
        else onMsg(e.data);
      };
      this.worker.addEventListener('message', handler);
      this.worker.postMessage({ type: 'experiments', id, depth, games });
    });
  }

  // Builds the board mesh in local space: centred at x=0, bottom at y=0, facing +z.
  buildBoard(colors) {
    const g = new THREE.Group();
    const W = COLS * CELL + 0.04, H = ROWS * CELL + 0.03;
    const shape = new THREE.Shape();
    shape.moveTo(-W / 2, 0); shape.lineTo(W / 2, 0); shape.lineTo(W / 2, H); shape.lineTo(-W / 2, H); shape.lineTo(-W / 2, 0);
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const hole = new THREE.Path();
      hole.absarc(this.cx(c), this.cy(r), R + 0.004, 0, Math.PI * 2, true);
      shape.holes.push(hole);
    }
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 1, curveSegments: 18 });
    const wood = this.game.assets.material('wood', 1, 1, { color: colors.frame ?? 0x3a2a22, roughness: 0.55 });
    const front = new THREE.Mesh(geo, wood);
    front.position.z = 0.012;
    // Solid back panel, so nothing behind the board can be mistaken for a disc.
    const solid = new THREE.Shape();
    solid.moveTo(-W / 2, 0); solid.lineTo(W / 2, 0); solid.lineTo(W / 2, H); solid.lineTo(-W / 2, H); solid.lineTo(-W / 2, 0);
    const back = new THREE.Mesh(new THREE.ExtrudeGeometry(solid, { depth: 0.008, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: 0x120c0a, roughness: 0.8 }));
    back.position.z = -0.02;
    g.add(front, back);
    for (const s of [-1, 1]) {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.02, H + 0.02, 0.05), wood);
      side.position.set(s * (W / 2 + 0.008), H / 2, 0);
      g.add(side);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.015, 0.14), wood);
      foot.position.set(s * (W / 2 + 0.008), -0.0, 0);
      g.add(foot);
    }
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    // Invisible column targets for the mouse.
    this.colHits = [];
    for (let c = 0; c < COLS; c++) {
      const hit = new THREE.Mesh(new THREE.BoxGeometry(CELL, H + 0.12, 0.08), new THREE.MeshBasicMaterial({ visible: false }));
      hit.position.set(this.cx(c), H / 2 + 0.05, 0);
      hit.userData.col = c;
      g.add(hit);
      this.colHits.push(hit);
    }
    this.boardH = H;
    return g;
  }

  cx(c) { return (c - (COLS - 1) / 2) * CELL; }
  cy(r) { return 0.02 + R + 0.004 + r * CELL; }

  disc(player) {
    const human = player === this.humanPlayer;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.016, 24),
      new THREE.MeshStandardMaterial(human
        ? { color: 0xe7e0d0, roughness: 0.35, emissive: 0x2a2620, emissiveIntensity: 0.6 }
        : { color: 0x7a0a0a, roughness: 0.3, emissive: 0x3a0000, emissiveIntensity: 0.8 }));
    m.rotation.x = Math.PI / 2;
    m.castShadow = true;
    return m;
  }

  /**
   * Plays one game. opts: { heuristic, depth, ghost, place: {pos, rotY}, playerFirst, colors }
   * Resolves to 'win' | 'lose' | 'draw'.
   */
  start(opts) {
    return new Promise((resolve) => {
      const game = this.game;
      this.opts = opts;
      this.resolve = resolve;
      this.boardState = createBoard();
      this.humanPlayer = opts.playerFirst === false ? 2 : 1;
      this.aiPlayer = 3 - this.humanPlayer;
      this.turn = 1;
      this.discs = [];
      if (this.boardMesh) this.boardMesh.parent?.remove(this.boardMesh);
      this.boardMesh = this.buildBoard(opts.colors ?? {});
      this.boardMesh.position.copy(opts.place.pos);
      this.boardMesh.rotation.y = opts.place.rotY;
      game.scene.add(this.boardMesh);
      // A dim warm lamp over the table for the duel.
      if (this.lamp) this.lamp.parent?.remove(this.lamp);
      this.lamp = new THREE.PointLight(0xffc890, 4.5, 4, 2);
      this.lamp.position.copy(opts.place.pos).add(new THREE.Vector3(0.3, 0.85, 0.35));
      game.scene.add(this.lamp);
      this.preview = this.disc(this.humanPlayer);
      this.preview.material = this.preview.material.clone();
      this.preview.material.transparent = true;
      this.preview.material.opacity = 0.55;
      this.boardMesh.add(this.preview);
      this.preview.visible = false;
      this.active = true;
      this.finishing = false;
      this.moveCount = 0;
      game.ui.duelHud(true, opts);
      this.nextTurn();
    });
  }

  async nextTurn() {
    if (!this.active || this.finishing) return;
    const b = this.boardState;
    if (this.turn === this.humanPlayer) {
      this.waitingHuman = true;
      this.game.ui.duelStatus('Your move. Click a column or press 1 to 7.');
    } else {
      this.waitingHuman = false;
      this.game.ui.duelStatus(`${this.opts.ghostName ?? 'The ghost'} is thinking…`);
      this.thinking = true;
      const t0 = performance.now();
      const r = await this.askAI(b, this.aiPlayer, this.opts.heuristic, this.opts.depth);
      const wait = (this.opts.minThink ?? 900) - (performance.now() - t0);
      if (wait > 0) await new Promise((s) => setTimeout(s, wait));
      this.thinking = false;
      if (!this.active || this.finishing) return;
      this.lastAI = r;
      this.game.ui.duelStats(r, this.opts);
      this.drop(r.move, this.aiPlayer);
    }
  }

  humanPick(col) {
    if (!canPlay(this.boardState, col)) return;
    this.waitingHuman = false;
    this.preview.visible = false;
    this.drop(col, this.humanPlayer);
  }

  drop(col, player) {
    const b = this.boardState;
    const row = b.heights[col];
    const idx = play(b, col, player);
    this.moveCount++;
    const d = this.disc(player);
    d.position.set(this.cx(col), this.boardH + 0.06, 0);
    this.boardMesh.add(d);
    this.discs[idx] = d;
    const targetY = this.cy(row);
    let v = 0, bounced = 0;
    const anim = (dt) => {
      v -= 9.8 * dt * 0.6;
      d.position.y += v * dt;
      if (d.position.y <= targetY) {
        d.position.y = targetY;
        if (bounced < 1 && v < -0.4) { v = -v * 0.25; bounced++; this.game.sound.clack(); }
        else { this.game.removeUpdater(anim); this.landed(idx, player); }
      }
    };
    this.game.addUpdater(anim);
  }

  landed(idx, player) {
    if (this.finishing) return;
    const b = this.boardState;
    this.opts.onMove?.(this.moveCount, player === this.humanPlayer);
    if (isWinAt(b, idx)) {
      const line = winningLine(b, idx);
      this.glow(line);
      return this.finish(player === this.humanPlayer ? 'win' : 'lose');
    }
    if (isFull(b)) return this.finish('draw');
    this.turn = 3 - this.turn;
    this.nextTurn();
  }

  glow(line) {
    const meshes = line.map((i) => this.discs[i]);
    let t = 0;
    const f = (dt) => { t += dt; for (const m of meshes) m.material.emissiveIntensity = 1 + Math.sin(t * 10) * 0.9; if (t > 3) this.game.removeUpdater(f); };
    this.game.addUpdater(f);
  }

  // Shortcut: end a story duel at once and count it as won.
  skip() {
    if (!this.active || this.finishing) return;
    if (this.preview) this.preview.visible = false;
    this.finish('win', 'Duel skipped.');
  }

  finish(result, msg) {
    if (this.finishing) return;
    this.finishing = true;
    this.waitingHuman = false;
    this.game.ui.duelStatus(msg ?? (result === 'win' ? 'Four in a row. You win.' : result === 'lose' ? 'Four in a row… for the ghost.' : 'The board is full. A draw.'));
    setTimeout(() => {
      this.active = false;
      if (this.lamp) { this.lamp.parent?.remove(this.lamp); this.lamp = null; }
      this.game.ui.duelHud(false);
      this.resolve(result);
    }, msg ? 600 : 2200);
  }

  clear() {
    if (this.boardMesh) this.boardMesh.parent?.remove(this.boardMesh);
    if (this.lamp) this.lamp.parent?.remove(this.lamp);
    this.boardMesh = null;
    this.active = false;
    this.waitingHuman = false;
    this.game.ui.duelHud(false);
  }

  // Lights out: only the discs glow (used on the fifth floor).
  darken(on) { for (const d of this.discs) if (d) d.material.emissiveIntensity = on ? 2.2 : 0.7; }

  update() {
    if (!this.active || !this.waitingHuman || !this.colHits) { if (this.preview) this.preview.visible = false; return; }
    this.raycaster.setFromCamera(this.mouse, this.game.camera);
    const hit = this.raycaster.intersectObjects(this.colHits)[0];
    this.hoverCol = hit ? hit.object.userData.col : -1;
    if (this.hoverCol >= 0 && canPlay(this.boardState, this.hoverCol)) {
      this.preview.visible = true;
      this.preview.position.set(this.cx(this.hoverCol), this.boardH + 0.06, 0);
    } else this.preview.visible = false;
  }
}
