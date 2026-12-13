// Level Five: entry point. Sets up three.js, the VHS post effect, the
// main loop and the menus, then hands the story to story.js.

import * as THREE from 'three';
import { Voice } from './game/voice.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { Assets } from './game/assets.js';
import { Sound } from './game/audio.js';
import { Player } from './game/player.js';
import { Duel } from './game/duel.js';
import { UI } from './game/ui.js';
import { Ghost } from './game/ghost.js';
import { Story, GHOSTS } from './game/story.js';

const VHS = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 }, amount: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float time; uniform float amount; varying vec2 vUv;
    float rand(vec2 c){ return fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      vec2 uv = vUv;
      float line = floor(uv.y * 240.0);
      uv.x += (rand(vec2(line, floor(time * 24.0))) - 0.5) * 0.0016 * (1.0 + amount * 5.0);
      if (rand(vec2(floor(time * 3.0), 1.0)) > 0.985) uv.x += 0.01 * sin(uv.y * 40.0 + time * 30.0);
      float ca = 0.0016 + amount * 0.007;
      vec3 col = vec3(texture2D(tDiffuse, uv + vec2(ca, 0.0)).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv - vec2(ca, 0.0)).b);
      col *= 0.93 + 0.07 * sin(uv.y * 1100.0);
      col += (rand(uv * vec2(1931.0, 1087.0) + fract(time * 7.13)) - 0.5) * (0.07 + amount * 0.16);
      float v = smoothstep(1.05, 0.25, length(vUv - 0.5) * 1.25);
      col *= mix(0.25, 1.0, v);
      float l = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(l), col, 0.72) * vec3(0.95, 1.02, 0.96);
      col.r += amount * 0.04 * (0.5 + 0.5 * sin(time * 2.4));
      gl_FragColor = vec4(col, 1.0);
    }`,
};

class Game {
  constructor() {
    this.canvas = document.getElementById('c');
    this.settings = this.loadSettings();
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.shadowMap.enabled = this.settings.quality === 'high';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x020203);
    this.scene.fog = new THREE.FogExp2(0x040506, 0.075);
    this.camera = new THREE.PerspectiveCamera(70, 1, 0.03, 200);
    this.scene.add(this.camera);
    this.ambient = new THREE.HemisphereLight(0x3a4250, 0x0a0806, 0.35);
    this.scene.add(this.ambient);
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.composer.addPass(new OutputPass());
    this.vhs = new ShaderPass(VHS);
    this.composer.addPass(this.vhs);
    this.updaters = [];
    this.ghosts = [];
    this.clock = new THREE.Clock();
    this.time = 0;
    this.playTime = 0;
    this.sanity = 0;
    this.ui = new UI(this);
    this.resize();
    addEventListener('resize', () => this.resize());
    this.canvas.addEventListener('click', () => this.lockPointer());
    document.addEventListener('pointerlockchange', () => this.onLockChange());
    addEventListener('keydown', (e) => this.onKey(e));
    document.querySelector('#skipduel')?.addEventListener('click', () => { if (this.settings.cheats) { this.ui.skipFn?.(); this.lockPointer?.(); } });
  }

  loadSettings() {
    try { return { sens: 1, vol: 0.9, amb: 0.6, cheats: true, quality: 'high', ...JSON.parse(localStorage.getItem('l5_settings') || '{}') }; }
    catch { return { sens: 1, vol: 0.9, quality: 'high' }; }
  }
  saveSettings() { try { localStorage.setItem('l5_settings', JSON.stringify(this.settings)); } catch {} }
  store(key, val) { try { if (val === undefined) return JSON.parse(localStorage.getItem(key) || 'null'); localStorage.setItem(key, JSON.stringify(val)); } catch { return null; } }

  resize() {
    const low = this.settings.quality === 'low';
    const pr = Math.min(devicePixelRatio, 2) * (low ? 0.5 : 0.7);
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(innerWidth, innerHeight, false);
    this.composer.setPixelRatio(pr);
    this.composer.setSize(innerWidth, innerHeight);
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
  }

  async init() {
    this.assets = new Assets(this.renderer);
    await Promise.race([document.fonts?.load?.('20px "Noto Serif JP"'), new Promise((r) => setTimeout(r, 2500))]).catch(() => {});
    await this.assets.load((f) => this.ui.loading(f * 0.9));
    this.sound = new Sound(this.camera);
    this.voice = new Voice(this);
    await this.sound.init();
    this.ui.loading(1);
    this.sound.setVolume(this.settings.vol);
    this.sound.setAmbience(this.settings.amb);
    this.player = new Player(this);
    this.player.sens = 0.0022 * this.settings.sens;
    this.duel = new Duel(this);
    this.story = new Story(this);
    this.ui.show('#loading', false);
    this.loop();
    this.toTitle();
  }

  // ---------- title and menus ----------
  async toTitle() {
    this.playing = false;
    this.player.enabled = false;
    this.ui.hud(false);
    this.ui.closePanel();
    this.ui.show('#pause', false);
    this.ui.hideDeath();
    this.duel.clear();
    document.exitPointerLock?.();
    this.sound?.stopAllLoops();
    // A slow shot of the corridor behind the menu.
    await this.story.titleScene();
    this.ui.show('#btnContinue', !!this.store('l5_save'));
    this.ui.show('#title');
    this.ui.fade(0, 1500);
  }

  async menuAction(a) {
    this.sound?.ctx.resume();
    if (a === 'new') { this.ui.show('#title', false); this.store('l5_save', { floor: 1 }); this.store('l5_losses', {}); this.story.newGame(); }
    else if (a === 'continue') { this.ui.show('#title', false); this.story.play(this.store('l5_save')?.floor ?? 1); }
    else if (a === 'closepanel') { this.ui.closePanel(); this.saveSettingsFromPanel(); if (this.freeDuelOpen) this.endFreeDuel(); else if (this.playing && !this.inDuel && !this.cutscene) this.ui.pauseMenu(); }
    else if (a === 'credits') this.ui.panel(this.ui.creditsHtml());
    else if (a === 'settings') { this.ui.panel(this.ui.settingsHtml(this.settings)); this.settingsOpen = true; }
    else if (a === 'lab') this.ui.panel(this.ui.labHtml(this.store('l5_lab')));
    else if (a === 'labrun') this.runLab();
    else if (a === 'labcopy') this.copy(this.labCsv(this.store('l5_lab')), '#labmsg');
    else if (a === 'duel') { this.ui.panel(this.ui.freeDuelHtml(this.store('l5_scores') || {})); }
    else if (a === 'fdplay') this.freeDuel();
    else if (a === 'fdcopy') this.copy(this.scoresCsv(), '#fdmsg');
    else if (a === 'fdreset') { this.store('l5_scores', {}); this.ui.panel(this.ui.freeDuelHtml({})); }
  }

  saveSettingsFromPanel() {
    if (!this.settingsOpen) return;
    this.settingsOpen = false;
    const q = (id) => document.getElementById(id)?.value;
    this.settings.sens = Number(q('sens') ?? 1);
    this.settings.vol = Number(q('vol') ?? 0.9);
    this.settings.amb = Number(q('amb') ?? 0.6);
    this.settings.cheats = !!document.getElementById('cheats')?.checked;
    this.sound.setAmbience(this.settings.amb);
    this.ui.refreshSkip();
    const quality = q('quality') ?? 'high';
    const changed = quality !== this.settings.quality;
    this.settings.quality = quality;
    this.player.sens = 0.0022 * this.settings.sens;
    this.sound.setVolume(this.settings.vol);
    this.renderer.shadowMap.enabled = quality === 'high';
    if (changed) this.resize();
    this.saveSettings();
  }

  async copy(text, msgSel) {
    try { await navigator.clipboard.writeText(text); document.querySelector(msgSel).textContent = 'Copied.'; }
    catch { document.querySelector(msgSel).textContent = 'Copy was blocked. Select the table and copy it instead.'; }
    // When run from the downloaded zip, also save a file.
    try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' })); a.download = 'level-five-results.csv'; a.click(); } catch {}
  }

  async runLab() {
    const depth = Math.max(1, Math.min(7, Number(document.getElementById('labDepth').value) || 5));
    const games = Math.max(10, Math.min(1000, Number(document.getElementById('labGames').value) || 100));
    const btn = document.getElementById('labRun');
    btn.disabled = true;
    const status = document.getElementById('labStatus');
    const prog = document.getElementById('labProg');
    const results = [];
    const data = await this.duel.runExperiments(depth, games, (m) => {
      if (m.type === 'progress') {
        prog.style.width = `${((m.batch + m.game / m.games) / m.batches) * 100}%`;
        status.textContent = `Batch ${m.batch + 1} of ${m.batches}: ${m.label}, game ${m.game} of ${m.games} (A ${m.aWins}, B ${m.bWins}, draws ${m.draws})`;
      } else if (m.type === 'batch') results.push(m.result);
    });
    prog.style.width = '100%';
    status.textContent = `Done: ${data.results.length} batches, ${data.results.length * games} games at depth ${depth}.`;
    const saved = { depth, games, results: data.results, leaderboard: data.leaderboard };
    this.store('l5_lab', saved);
    document.getElementById('labOut').innerHTML = this.ui.labResults(saved);
    btn.disabled = false;
  }

  labCsv(d) {
    if (!d) return '';
    const rows = ['group,A,B,depth,games,A_wins,B_wins,draws,A_win_loss_ratio,A_wins_first,A_wins_second,avg_moves,A_nodes_per_move,A_ms_per_move'];
    for (const r of d.results) rows.push([r.group, r.a.heuristic, r.b.heuristic, r.a.depth, r.games, r.aWins, r.bWins, r.draws, r.aWinLossRatio.toFixed(3), r.aWinsFirst, r.aWinsSecond, r.avgMoves.toFixed(1), Math.round(r.aNodesPerMove), r.aMsPerMove.toFixed(3)].join(','));
    rows.push('', 'heuristic,games,wins,losses,draws,win_loss_ratio');
    for (const x of d.leaderboard) rows.push([x.heuristic, x.games, x.wins, x.losses, x.draws, x.ratio.toFixed(3)].join(','));
    return rows.join('\n');
  }

  scoresCsv() {
    const s = this.store('l5_scores') || {};
    return ['opponent,heuristic,depth,games,wins,losses,draws,win_loss_ratio',
      ...Object.values(s).map((r) => [r.name, r.h, r.d, r.w + r.l + r.dr, r.w, r.l, r.dr, (r.l ? r.w / r.l : r.w).toFixed(3)].join(','))].join('\n');
  }

  bestHeuristic() { return this.store('l5_lab')?.leaderboard?.[0]?.heuristic ?? 'H4'; }

  async freeDuel() {
    const i = Number(document.getElementById('fdGhost').value);
    const first = document.getElementById('fdFirst').value === '1';
    const list = [['boy', 'H1', 2, 'The Boy in 103'], ['salaryman', 'H2', 4, 'The Salaryman in 204'], ['landlady', 'H3', 5, 'The Landlady in 301'], ['reflection', 'H4', 6, 'The Reflection in 404'], ['sayo', 'H4', 8, 'Sayo']];
    const [kind, h, d, name] = list[i];
    this.ui.closePanel();
    this.ui.show('#title', false);
    this.freeDuelOpen = true;
    const result = await this.story.freeDuel(kind, h, d, name, first);
    const s = this.store('l5_scores') || {};
    const key = `${name}|${h}|${d}`;
    s[key] ??= { name, h, d, w: 0, l: 0, dr: 0 };
    if (result === 'win') s[key].w++; else if (result === 'lose') s[key].l++; else if (result === 'draw') s[key].dr++;
    this.store('l5_scores', s);
    this.ui.panel(this.ui.freeDuelHtml(s));
    document.getElementById('fdGhost').value = String(i);
    document.getElementById('fdFirst').value = first ? '1' : '0';
  }

  endFreeDuel() { this.freeDuelOpen = false; this.toTitle(); }

  // ---------- input ----------
  lockPointer() {
    if (this.playing && !this.inDuel && !this.ui.noteOpen && !this.cutscene) {
      this.sound.ctx.resume();
      this.canvas.requestPointerLock?.()?.catch?.(() => {});
    }
  }

  onLockChange() {
    const locked = document.pointerLockElement === this.canvas;
    if (locked) { this.player.enabled = true; this.ui.show('#pause', false); }
    else if (this.playing && !this.inDuel && !this.ui.noteOpen && !this.cutscene) { this.player.enabled = false; this.ui.pauseMenu(); }
  }

  resumeControl() {
    if (!this.playing || this.inDuel || this.cutscene) return;
    this.canvas.requestPointerLock?.()?.catch?.(() => {});
  }

  pauseAction(p) {
    this.ui.show('#pause', false);
    if (p === 'resume') this.lockPointer();
    else if (p === 'restart') this.story.play(this.story.n);
    else if (p === 'menu') this.toTitle();
    else if (p === 'settings') { this.ui.panel(this.ui.settingsHtml(this.settings)); this.settingsOpen = true; }
    else if (p === 'skip' && this.settings.cheats) { this.ui.skipFn?.(); this.lockPointer(); }
    else if (p.startsWith('floor') && this.settings.cheats) this.story.play(Number(p.slice(5)));
  }

  onKey(e) {
    // Easter egg: the Konami code on the title screen.
    const K = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'KeyB', 'KeyA'];
    this.kbuf = [...(this.kbuf || []), e.code].slice(-K.length);
    if (!this.playing && this.kbuf.join() === K.join()) {
      this.kbuf = [];
      this.sound.ctx.resume();
      this.sound.loop('music', 'musicbox', 0.4, 0.9);
      this.sound.giggle(0);
      this.ui.cards([['かごめ かごめ…<br>うしろの しょうめん だあれ？<small>Kagome, kagome… who is standing right behind you?</small>', 4200, 'egg_konami']]).then(() => this.sound.stopLoop('music'));
    }
    if (e.code === 'KeyE') {
      if (this.ui.noteOpen) return this.ui.hideNote();
      if (this.focus && this.player.enabled) { const f = this.focus; f.onUse(f); }
    }
    if (e.code === 'Escape' && this.inDuel && this.freeDuelOpen) this.duel.finish('quit');
    // Shortcut: N skips the current story duel (counts as a win). Not in Free Duel, so scores stay real.
    if (e.code === 'KeyN' && this.playing && !this.freeDuelOpen && this.settings.cheats) this.ui.skipFn?.();
  }

  addUpdater(f) { this.updaters.push(f); }
  removeUpdater(f) { this.updaters = this.updaters.filter((x) => x !== f); }

  surface(p) { return p.z < -1.4 ? 'tatami' : 'concrete'; }

  // ---------- frame ----------
  checkFocus() {
    this.focus = null;
    if (!this.floor || !this.player.enabled || this.inDuel) {
      const hint = this.playing && !this.inDuel && !this.cutscene && !this.ui.noteOpen && document.pointerLockElement !== this.canvas;
      this.ui.prompt(hint ? 'Click to look around' : '', true);
      return;
    }
    const rc = this.rc ??= new THREE.Raycaster();
    rc.setFromCamera(new THREE.Vector2(0, 0), this.camera);
    rc.far = 2.2;
    let best = null, bestD = 9;
    for (const it of this.floor.interactables) {
      if (!it.enabled || !it.obj.visible) continue;
      const wp = it.obj.getWorldPosition(new THREE.Vector3());
      const d = wp.distanceTo(this.camera.position);
      if (d > it.radius + 0.6) continue;
      const hit = rc.intersectObject(it.obj, true)[0];
      const toIt = wp.clone().sub(this.camera.position).normalize();
      const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
      if ((hit || fwd.dot(toIt) > 0.93) && d < bestD) { best = it; bestD = d; }
    }
    this.focus = best;
    this.ui.prompt(best ? best.label : '');
  }

  loop() {
    requestAnimationFrame(() => this.loop());
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.time += dt;
    if (this.playing) { this.playTime += dt; this.ui.clock(this.playTime); }
    for (const f of [...this.updaters]) f(dt, this.time);
    this.floor?.update(dt, this.time);
    let near = 0;
    for (const g of this.ghosts) {
      g.update(dt, { thinking: this.duel.thinking && g === this.duelGhost });
      if (g.root.visible && g.opacity > 0.3) near = Math.max(near, 1 - Math.min(1, g.root.position.distanceTo(this.player.pos) / 6));
    }
    this.sanity += ((this.forcedSanity ?? near) - this.sanity) * dt * 2;
    this.player.update(dt, near);
    this.duel.update();
    this.checkFocus();
    this.vhs.uniforms.time.value = this.time;
    this.vhs.uniforms.amount.value = this.sanity;
    if (this.settings.quality === 'low') { this.vhs.enabled = false; }
    else this.vhs.enabled = true;
    this.composer.render(dt);
  }

  addGhost(kind) {
    const g = new Ghost(kind);
    g.setOpacity(0);
    this.scene.add(g.root);
    this.ghosts.push(g);
    return g;
  }

  removeGhost(g) {
    if (!g) return;
    this.scene.remove(g.root);
    this.ghosts = this.ghosts.filter((x) => x !== g);
  }
}

const game = new Game();
window.__game = game;
game.init().catch((e) => {
  console.error(e);
  document.querySelector('#loading').innerHTML = `<p>Level Five could not start: ${String(e.message || e).replace(/</g, '&lt;')}. It needs a browser with WebGL.</p>`;
});
export { GHOSTS };
