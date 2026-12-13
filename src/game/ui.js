// HTML overlay: menus, subtitles, notes, the duel HUD, death screen,
// Experiment Room, Free Duel scores and credits.

import { HEURISTICS } from '../ai/heuristics.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export class UI {
  constructor(game) {
    this.game = game;
    this.subQueue = Promise.resolve();
    addEventListener('click', (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a) game.menuAction(a);
      const p = e.target.closest('[data-p]')?.dataset.p;
      if (p) game.pauseAction(p);
    });
    $('#note').addEventListener('click', () => this.hideNote());
  }

  show(sel, on = true) { $(sel).classList.toggle('hidden', !on); }
  loading(f) { $('#loadbar').style.width = `${Math.round(f * 100)}%`; }

  fade(to, ms = 1200) {
    const f = $('#fade');
    f.style.transition = `opacity ${ms}ms`;
    f.style.opacity = to;
    return sleep(ms);
  }

  flash(color = '#7a0000', ms = 400) {
    const f = $('#flash');
    f.style.background = color;
    f.style.transition = 'none';
    f.style.opacity = 0.85;
    requestAnimationFrame(() => { f.style.transition = `opacity ${ms}ms`; f.style.opacity = 0; });
  }

  hud(on) {
    for (const s of ['#vhs', '#rec', '#crosshair', '#objective']) this.show(s, on);
  }

  // Subtitle line (English, with optional Japanese above).
  say(text, sec = 3, jp = '', id = null) {
    this.subQueue = this.subQueue.then(async () => {
      $('#sub').innerHTML = (jp ? `<span class="jp">${esc(jp)}</span>` : '') + esc(text);
      const dur = await (this.game.voice?.play(id ?? text) ?? 0);
      await sleep(Math.max(sec, dur + 0.3) * 1000);
      $('#sub').innerHTML = '';
    });
    return this.subQueue;
  }

  objective(t) { $('#objective').textContent = t ? `Objective: ${t}` : ''; }
  prompt(t, raw = false) { const p = $('#prompt'); p.classList.toggle('hidden', !t); if (t) p.textContent = raw ? t : `E  ${t}`; }

  clock(t) {
    const m = 13 + Math.floor(t / 60);
    $('#clock').innerHTML = `DEC.13 1999<br>AM 02:${String(m % 60).padStart(2, '0')}`;
  }

  showNote(title, text) {
    $('#note h3').textContent = title;
    $('#note .txt').innerHTML = esc(text).replace(/\n/g, '<br>');
    this.show('#note');
    this.noteOpen = true;
    this.game.player.enabled = false;
    document.exitPointerLock?.();
  }

  hideNote() {
    if (!this.noteOpen) return;
    this.noteOpen = false;
    this.show('#note', false);
    this.game.resumeControl();
  }

  async cards(list) {
    this.show('#cards');
    const d = $('#cards div');
    for (const [html, ms, id] of list) {
      d.innerHTML = html;
      d.style.opacity = 1;
      const dur = await (this.game.voice?.play(id ?? html) ?? 0);
      await sleep(Math.max(ms, dur * 1000 + 400));
      d.style.opacity = 0;
      await sleep(1400);
    }
    this.show('#cards', false);
  }

  // A newspaper clipping (with an older 1987 clipping pinned behind it). Click or press a key to close.
  async newspaper({ paper, date, headline, sub, body, photo, caption, old }) {
    const el = $('#news');
    const clip = (c, cls) => `<div class="clip ${cls}"><div class="mast"><b>${c.paper}</b><span>${c.date}</span></div>` +
      `<h1>${c.headline}</h1>${c.sub ? `<h2>${c.sub}</h2>` : ''}<div class="body">` +
      (c.photo ? `<figure><img alt="" src="${c.photo}"><figcaption>${c.caption ?? ''}</figcaption></figure>` : '') +
      c.body.map((p) => `<p style="margin:0 0 8px">${p}</p>`).join('') + '</div></div>';
    el.innerHTML = `<div class="stack">${old ? clip(old, 'old') : ''}${clip({ paper, date, headline, sub, body, photo, caption }, 'main')}</div><div class="hint">click to continue</div>`;
    this.show('#news');
    await sleep(50);
    el.classList.add('on');
    await sleep(1500);
    await new Promise((res) => {
      const done = () => { removeEventListener('keydown', done); el.removeEventListener('click', done); res(); };
      addEventListener('keydown', done); el.addEventListener('click', done);
    });
    el.classList.remove('on');
    await sleep(1200);
    this.show('#news', false);
  }

  phone(on, html = '') {
    $('#phone').innerHTML = html;
    this.show('#phone', on);
  }

  // ---------- duel ----------
  duelHud(on, opts = {}) {
    this.show('#duelhud', on);
    if (on && !this.game?.freeDuelOpen) this.skipButton('Skip duel', () => this.game.duel.skip());
    else if (this.skipFn) this.skipButton(null);
    this.show('#crosshair', !on && this.game.playing);
    if (on) {
      $('#duelhud .who').textContent = opts.ghostName ?? '';
      $('#duelhud .ai').textContent = opts.showAI === false ? '' : `${opts.heuristic === 'R' ? '???' : HEURISTICS[opts.heuristic].name} · depth ${opts.depth}`;
    }
  }
  // Bottom-right shortcut button; N does the same. Pass null to hide.
  skipButton(label, fn) {
    this.skipFn = label ? fn : null;
    this.skipLabel = label;
    const b = $('#skipduel');
    if (label) b.firstChild.textContent = `${label} `;
    this.show('#skipduel', !!label && !!this.game.settings?.cheats);
  }
  refreshSkip() { this.show('#skipduel', !!this.skipFn && !!this.game.settings?.cheats); }

  // Pause menu: extra cheat buttons when cheat mode is on.
  pauseMenu() {
    const box = $('#pause .box');
    box.querySelectorAll('.cheat').forEach((e) => e.remove());
    if (this.game.settings?.cheats) {
      const add = (label, p, dis = false) => { const b = document.createElement('button'); b.className = 'cheat'; b.dataset.p = p; b.textContent = label; b.disabled = dis; box.appendChild(b); };
      add(this.skipFn ? `Cheat: ${this.skipLabel}` : 'Cheat: nothing to skip here', 'skip', !this.skipFn);
      const row = document.createElement('div'); row.className = 'cheat'; row.style.cssText = 'display:flex;gap:6px;align-items:center;color:var(--dim)';
      row.append('Jump to floor');
      for (let n = 1; n <= 5; n++) { const b = document.createElement('button'); b.dataset.p = `floor${n}`; b.textContent = n; b.style.flex = '1'; row.appendChild(b); }
      box.appendChild(row);
    }
    this.show('#pause');
  }

  duelStatus(t) { $('#duelhud .st').textContent = t; }
  duelStats(r, opts) {
    if (opts.showAI === false) return;
    $('#duelhud .ai').textContent = `${HEURISTICS[opts.heuristic].name} · depth ${opts.depth} · ${r.nodes.toLocaleString()} positions searched · ${Math.round(r.ms)} ms`;
  }

  async death(text = 'YOU DIED', crack = false) {
    const d = $('#death');
    d.querySelector('h1').textContent = text;
    const cv = d.querySelector('canvas');
    cv.width = innerWidth; cv.height = innerHeight;
    cv.getContext('2d').clearRect(0, 0, cv.width, cv.height);
    this.show('#death');
    if (!crack) return;
    await sleep(2600);
    // The death screen cracks like glass: it was an illusion.
    const g = cv.getContext('2d');
    const cx = cv.width / 2, cy = cv.height / 2;
    g.strokeStyle = '#e8e2d6'; g.lineWidth = 2;
    this.game.sound.glass();
    for (let i = 0; i < 22; i++) {
      let x = cx, y = cy; const a = Math.random() * Math.PI * 2;
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 7; k++) { const r = 40 + Math.random() * 120; x += Math.cos(a + (Math.random() - 0.5) * 0.6) * r; y += Math.sin(a + (Math.random() - 0.5) * 0.6) * r; g.lineTo(x, y); }
      g.stroke();
    }
    await sleep(1600);
  }
  hideDeath() { this.show('#death', false); }

  // ---------- panels ----------
  panel(html) {
    $('#panel .body').innerHTML = html;
    this.show('#panel');
  }
  closePanel() { this.show('#panel', false); }

  creditsHtml() {
    const models = [
      ['Mounted Fluorescent Lights', 'mounted_fluorescent_lights'], ['Television 01', 'Television_01'], ['Television 02', 'television_02'],
      ['Korean Fire Extinguisher 01', 'korean_fire_extinguisher_01'], ['Small Wooden Table 01', 'small_wooden_table_01'],
      ['Plastic Monobloc Chair 01', 'plastic_monobloc_chair_01'], ['School Chair 01', 'SchoolChair_01'], ['Metal Office Desk', 'metal_office_desk'],
      ['Steel Frame Shelves 02', 'steel_frame_shelves_02'], ['Cardboard Box 01', 'cardboard_box_01'], ['Trash Bag', 'trashbag'],
      ['Plastic Crate 01', 'plastic_crate_01'], ['Ornate Mirror 01', 'ornate_mirror_01'], ['Wall Clock', 'wall_clock'], ['Alarm Clock 01', 'alarm_clock_01'],
      ['Football', 'football'], ['Rubber Duck Toy', 'rubber_duck_toy'], ['Power Box 01', 'power_box_01'], ['Utility Box 01', 'utility_box_01'],
      ['Exterior Aircon Unit', 'exterior_aircon_unit'], ['Wet Floor Sign 01', 'WetFloorSign_01'], ['Street Lamp 01', 'street_lamp_01'], ['Vintage Flashlight', 'vintage_flashlight'],
    ];
    const tex = ['concrete_wall_008', 'concrete_floor_worn_001', 'ceiling_interior', 'plastered_wall_04', 'worn_concrete_floor', 'rusty_metal_02', 'painted_metal_shutter', 'dark_wooden_planks', 'tatami_mat'];
    return `<h2>Credits</h2>
      <p><b>Level Five</b>. Story, game design and code: Shibly, CSE 4383 Artificial Intelligence and Expert Systems, Fall 2026.</p>
      <p>3D models (CC0, Poly Haven, polyhaven.com): ${models.map(([n, s]) => `<a href="https://polyhaven.com/a/${s}" style="color:inherit">${n}</a>`).join(', ')}.</p>
      <p>Textures (CC0, Poly Haven): ${tex.join(', ')}.</p>
      <p>Ambient drones (CC0): "Action game / shmup SFX pack" on OpenGameArt.org. Every other sound is synthesized in the browser. Music box melody: "Kagome Kagome", traditional Japanese children's song.</p>
      <p>Fonts: Noto Serif JP, Noto Sans JP, Special Elite (Google Fonts, SIL Open Font License). Engine: three.js (MIT).</p>
      <p>All characters, places and events are fictional.</p>`;
  }

  settingsHtml(s) {
    return `<h2>Settings</h2>
      <div class="row"><label for="sens">Mouse sensitivity</label><input id="sens" type="range" min="0.5" max="2" step="0.1" value="${s.sens}"></div>
      <div class="row"><label for="vol">Master volume</label><input id="vol" type="range" min="0" max="1" step="0.05" value="${s.vol}"></div>
      <div class="row"><label for="amb">Music &amp; ambience (rain, hum)</label><input id="amb" type="range" min="0" max="1" step="0.05" value="${s.amb}"></div>
      <div class="row"><label for="quality">Graphics</label><select id="quality"><option value="high" ${s.quality === 'high' ? 'selected' : ''}>High (VHS filter, shadows)</option><option value="low" ${s.quality === 'low' ? 'selected' : ''}>Low (faster)</option></select></div>
      <h3>Cheats</h3>
      <div class="row"><label for="cheats">Cheat mode</label><input id="cheats" type="checkbox" ${s.cheats ? 'checked' : ''}>
      <span style="color:var(--dim)">Shows a Skip button and lets <b>N</b> skip duels and the Landlady. The pause menu (Esc) also gets Skip and Jump to floor.</span></div>
      <p>Changes are saved in this browser. Free Duel results are never skipped.</p>`;
  }

  // ---------- Free Duel ----------
  freeDuelHtml(scores) {
    const ghosts = [['H1', 'The Boy in 103', 2], ['H2', 'The Salaryman in 204', 4], ['H3', 'The Landlady in 301', 5], ['H4', 'The Reflection in 404', 6], ['H4', 'Sayo (boss)', 8]];
    const rows = Object.values(scores);
    return `<h2>Free Duel</h2>
      <p>Play any ghost straight away. Every result is saved, so you can report your human vs AI score against each heuristic.</p>
      <div class="row"><label for="fdGhost">Opponent</label><select id="fdGhost">${ghosts.map(([h, n, d], i) => `<option value="${i}">${n}: ${h} ${HEURISTICS[h].name}, depth ${d}</option>`).join('')}</select>
      <label for="fdFirst">You move</label><select id="fdFirst"><option value="1">first</option><option value="0">second</option></select>
      <button data-a="fdplay">Play</button></div>
      <h3>Your results</h3>
      <table><thead><tr><th>Opponent</th><th>Heuristic</th><th>Played</th><th>Wins</th><th>Losses</th><th>Draws</th><th>Win-loss ratio</th></tr></thead><tbody>
      ${rows.length ? rows.map((r) => `<tr><td>${esc(r.name)}</td><td>${r.h} d${r.d}</td><td>${r.w + r.l + r.dr}</td><td>${r.w}</td><td>${r.l}</td><td>${r.dr}</td><td>${(r.l ? r.w / r.l : r.w).toFixed(2)}</td></tr>`).join('') : '<tr><td colspan="7">No games yet.</td></tr>'}
      </tbody></table>
      <div class="row"><button data-a="fdcopy">Copy as CSV</button><button data-a="fdreset">Clear results</button><span id="fdmsg"></span></div>
      <p>${ghosts.length} opponents. Play 10 games each (5 first, 5 second) for the report.</p>`;
  }

  // ---------- Experiment Room ----------
  labHtml(saved) {
    return `<h2>Experiment Room</h2>
      <p>The security office of Aoba Heights. Here the ghosts play each other. Each heuristic plays 100 games against a random player, then every pair of heuristics plays 100 games, each side moving first in half of them. All use the same search depth, so only the heuristic differs.</p>
      <div class="row"><label for="labDepth">Search depth</label><input id="labDepth" type="number" min="1" max="7" value="5" style="width:80px">
      <label for="labGames">Games per batch</label><input id="labGames" type="number" min="10" max="1000" step="10" value="100" style="width:100px">
      <button data-a="labrun" id="labRun">Run all experiments</button></div>
      <div class="prog"><i id="labProg"></i></div><div id="labStatus" style="color:#8f897d;font-size:14px"></div>
      <div id="labOut">${saved ? this.labResults(saved) : ''}</div>`;
  }

  labResults(data) {
    const fmt = (x) => x.toFixed(2);
    const best = data.leaderboard[0];
    const max = Math.max(...data.leaderboard.map((x) => x.ratio));
    return `<h3>Best heuristic: ${best.heuristic}, ${HEURISTICS[best.heuristic].name} (win-loss ratio ${fmt(best.ratio)})</h3>
      <p>Sayo, the final ghost, now plays with ${best.heuristic}.</p>
      <div class="bars">${data.leaderboard.map((x) => `<div class="bar ${x === best ? 'best' : ''}"><span>${x.heuristic}</span><i style="width:${(x.ratio / max) * 100}%"></i><span>${fmt(x.ratio)}</span></div>`).join('')}</div>
      <table><thead><tr><th>Heuristic</th><th>Name</th><th>Games</th><th>Wins</th><th>Losses</th><th>Draws</th><th>Win-loss ratio</th></tr></thead><tbody>
      ${data.leaderboard.map((x) => `<tr><td>${x.heuristic}</td><td>${HEURISTICS[x.heuristic].name}</td><td>${x.games}</td><td>${x.wins}</td><td>${x.losses}</td><td>${x.draws}</td><td>${fmt(x.ratio)}</td></tr>`).join('')}
      </tbody></table>
      <h3>Every batch</h3>
      <table><thead><tr><th>Batch</th><th>A vs B</th><th>A wins</th><th>B wins</th><th>Draws</th><th>A win-loss</th><th>A wins first / second</th><th>Avg moves</th><th>A positions per move</th><th>A ms per move</th></tr></thead><tbody>
      ${data.results.map((r) => `<tr><td>${r.group}</td><td>${r.a.heuristic} vs ${r.b.heuristic}</td><td>${r.aWins}</td><td>${r.bWins}</td><td>${r.draws}</td><td>${fmt(r.aWinLossRatio)}</td><td>${r.aWinsFirst} / ${r.aWinsSecond}</td><td>${r.avgMoves.toFixed(1)}</td><td>${Math.round(r.aNodesPerMove)}</td><td>${r.aMsPerMove.toFixed(2)}</td></tr>`).join('')}
      </tbody></table>
      <div class="row"><button data-a="labcopy">Copy results as CSV</button><span id="labmsg"></span></div>`;
  }
}
