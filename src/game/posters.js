// Procedural wall posters for Aoba Heights: 1980s–90s flyers in English
// (with a little Japanese), all invented for this game. A few hide story
// clues (easter eggs).

import { canvasTexture, JP_FONT } from './assets.js';

const SANS = '"Noto Sans JP", "Helvetica Neue", Arial, sans-serif';
const SERIF = '"Noto Serif JP", Georgia, serif';
const TYPE = '"Special Elite", "Courier New", monospace';
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const rand = (a, b) => a + Math.random() * (b - a);

function aged(g, w, h) {
  // Yellowing, stains, creases and tape.
  const grd = g.createRadialGradient(w / 2, h / 2, w * 0.2, w / 2, h / 2, w * 0.9);
  grd.addColorStop(0, 'rgba(0,0,0,0)'); grd.addColorStop(1, 'rgba(70,50,20,0.35)');
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 40; i++) {
    g.fillStyle = `rgba(60,40,15,${Math.random() * 0.07})`;
    g.beginPath(); g.arc(Math.random() * w, Math.random() * h, Math.random() * w * 0.15, 0, 7); g.fill();
  }
  g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = 2;
  for (let i = 0; i < 2; i++) { g.beginPath(); const y = rand(0.2, 0.8) * h; g.moveTo(0, y); g.lineTo(w, y + rand(-20, 20)); g.stroke(); }
  g.fillStyle = 'rgba(230,225,190,0.55)';
  for (const x of [w * 0.1, w * 0.9]) { g.save(); g.translate(x, 8); g.rotate(rand(-0.4, 0.4)); g.fillRect(-22, -8, 44, 16); g.restore(); }
}

function T(g, text, x, y, font, color, align = 'center') { g.font = font; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(text, x, y); }
function star(g, x, y, r) { g.beginPath(); for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5 - Math.PI / 2, rr = k % 2 ? r / 2.4 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.fill(); }

const DESIGNS = {
  fire(g, w, h) {
    g.fillStyle = '#efe6cf'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#c21a12'; g.fillRect(0, 0, w, 86);
    T(g, 'FIRE PREVENTION', w / 2, 34, `900 26px ${SANS}`, '#fff');
    T(g, 'WEEK · 1987', w / 2, 64, `bold 18px ${SANS}`, '#ffd9c0');
    g.fillStyle = '#e5521b'; g.beginPath(); g.moveTo(w / 2, 110); g.bezierCurveTo(w / 2 + 80, 180, w / 2 + 60, 270, w / 2, 280); g.bezierCurveTo(w / 2 - 60, 270, w / 2 - 80, 180, w / 2, 110); g.fill();
    g.fillStyle = '#f7c531'; g.beginPath(); g.moveTo(w / 2, 170); g.bezierCurveTo(w / 2 + 40, 220, w / 2 + 30, 270, w / 2, 275); g.bezierCurveTo(w / 2 - 30, 270, w / 2 - 40, 220, w / 2, 170); g.fill();
    T(g, 'One match can burn a home.', w / 2, 312, `bold 17px ${SANS}`, '#222');
    T(g, 'Check your stove before bed.', w / 2, 340, `14px ${TYPE}`, '#7a1a12');
  },
  cat(g, w, h) {
    g.fillStyle = '#f4f1e8'; g.fillRect(0, 0, w, h);
    T(g, 'LOST CAT', w / 2, 40, `900 38px ${SANS}`, '#111');
    g.fillStyle = '#ccc'; g.fillRect(40, 70, w - 80, 140);
    g.fillStyle = '#222'; g.beginPath(); g.ellipse(w / 2, 165, 55, 38, 0, 0, 7); g.fill();
    g.beginPath(); g.arc(w / 2 + 50, 128, 27, 0, 7); g.fill();
    g.beginPath(); g.moveTo(w / 2 + 32, 110); g.lineTo(w / 2 + 38, 86); g.lineTo(w / 2 + 50, 104); g.moveTo(w / 2 + 56, 104); g.lineTo(w / 2 + 70, 86); g.lineTo(w / 2 + 72, 112); g.fill();
    T(g, `Name: ${pick(['MOCHI', 'TAMA', 'KURO', 'MOMO'])}`, w / 2, 232, `bold 20px ${SANS}`, '#111');
    T(g, 'Last seen near the 5th floor stairs.', w / 2, 258, `12px ${TYPE}`, '#333');
    T(g, 'She will not come down.', w / 2, 276, `12px ${TYPE}`, '#8a1010');
    for (let i = 0; i < 7; i++) { const x = 12 + i * (w - 24) / 7; g.strokeStyle = '#999'; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(x, 296); g.lineTo(x, h); g.stroke(); g.setLineDash([]); g.save(); g.translate(x + 18, h - 30); g.rotate(-Math.PI / 2); T(g, '090-0213', 0, 0, `11px ${TYPE}`, '#333'); g.restore(); }
  },
  band(g, w, h) {
    const c1 = pick(['#14082b', '#04212b', '#2b0414']), c2 = pick(['#ff3fa4', '#3fffe0', '#ffb53f']);
    const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, c1); grd.addColorStop(1, '#000'); g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.strokeStyle = c2; g.lineWidth = 2;
    for (let i = 0; i < 10; i++) { g.beginPath(); g.moveTo(0, 200 + i * 16); g.lineTo(w, 200 + i * 16); g.stroke(); }
    g.fillStyle = c2; g.beginPath(); g.arc(w / 2, 190, 60, Math.PI, 0); g.fill();
    T(g, pick(['NEON KOI', 'MIDNIGHT TRAIN', 'PAPER LANTERN', 'STATIC GIRLS']), w / 2, 56, `bold 32px ${TYPE}`, c2);
    T(g, 'LIVE AT CLUB HANABI', w / 2, 96, `16px ${TYPE}`, '#eee');
    T(g, `${pick(['DEC 24', 'DEC 31', 'JAN 15'])} · DOORS 6:30 PM`, w / 2, 330, `15px ${TYPE}`, '#eee');
  },
  movie(g, w, h) {
    g.fillStyle = '#0b0b0d'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#3a3a40'; g.lineWidth = 2;
    for (let i = 0; i < 8; i++) { const s = 1 - i * 0.11; g.strokeRect(w / 2 - 100 * s, 190 - 110 * s, 200 * s, 220 * s); }
    g.fillStyle = '#ddd'; g.beginPath(); g.ellipse(w / 2, 190, 6, 18, 0, 0, 7); g.fill();
    T(g, 'COMING SOON', w / 2, 28, `14px ${TYPE}`, '#9a1010');
    T(g, pick(['THE LONG CORRIDOR', 'ROOM 5', 'DO NOT KNOCK', 'THE 13TH STEP']), w / 2, 322, `bold 24px ${SERIF}`, '#d9d2c2');
    T(g, 'Some doors should stay closed.', w / 2, 348, `12px ${TYPE}`, '#8a847a');
  },
  idol(g, w, h) {
    g.fillStyle = pick(['#ffd7e6', '#d8f0ff', '#fff2b8']); g.fillRect(0, 0, w, h);
    for (let i = 0; i < 14; i++) { g.fillStyle = pick(['#ff6fae', '#6fc8ff', '#ffd23f']); star(g, Math.random() * w, Math.random() * h, rand(5, 14)); }
    g.fillStyle = '#333'; g.beginPath(); g.arc(w / 2, 150, 48, 0, 7); g.fill(); g.fillRect(w / 2 - 60, 190, 120, 110);
    g.fillStyle = '#f2d2b8'; g.beginPath(); g.arc(w / 2, 160, 34, 0, 7); g.fill();
    T(g, `${pick(['MIKA', 'YUKI', 'HANA'])} ☆ 1999`, w / 2, 40, `bold 30px ${SANS}`, '#d41870');
    T(g, 'DREAM TOUR', w / 2, 326, `900 26px ${SANS}`, '#d41870');
  },
  ramen(g, w, h) {
    g.fillStyle = '#b3201a'; g.fillRect(0, 0, w, h);
    T(g, 'RAMEN', w / 2, 56, `900 50px ${SERIF}`, '#fff3d0');
    g.fillStyle = '#fff'; g.beginPath(); g.arc(w / 2, 180, 70, 0, Math.PI); g.fill();
    g.fillStyle = '#e8b04a'; g.fillRect(w / 2 - 70, 175, 140, 10);
    g.strokeStyle = '#333'; g.lineWidth = 3; g.beginPath(); g.moveTo(w / 2 + 20, 175); g.lineTo(w / 2 + 70, 100); g.moveTo(w / 2 + 30, 175); g.lineTo(w / 2 + 85, 105); g.stroke();
    T(g, `${pick(['HACHIBAN', 'AOBA-TEI', 'NIGHT OWL'])} · OPEN TILL 2 AM`, w / 2, 288, `bold 16px ${SANS}`, '#fff3d0');
    T(g, 'WE DELIVER', w / 2, 328, `bold 24px ${SANS}`, '#ffd23f');
  },
  bus(g, w, h) {
    g.fillStyle = '#f7f7f2'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1d5fa8'; g.fillRect(0, 0, w, 60);
    T(g, 'AOBA 3-CHOME · BUS TIMES', w / 2, 30, `bold 16px ${SANS}`, '#fff');
    ['21:05', '21:40', '22:15', '22:50', '23:40', '02:13'].forEach((t, i) => T(g, `${t}  ${t === '02:13' ? 'NOT IN SERVICE' : 'to Station North'}`, 24, 100 + i * 34, `16px ${TYPE}`, t === '02:13' ? '#9a1010' : '#222', 'left'));
    T(g, 'Do not wait here after midnight.', w / 2, 330, `11px ${TYPE}`, '#666');
  },
  dojo(g, w, h) {
    g.fillStyle = '#f0e9d8'; g.fillRect(0, 0, w, h);
    T(g, 'KARATE', w / 2, 52, `900 46px ${SERIF}`, '#111');
    T(g, 'DOJO', w / 2, 96, `900 30px ${SERIF}`, '#111');
    g.fillStyle = '#111'; g.beginPath(); g.arc(w / 2, 200, 64, 0, 7); g.fill();
    g.fillStyle = '#f0e9d8'; g.beginPath(); g.arc(w / 2, 200, 48, 0, 7); g.fill();
    T(g, 'NEW STUDENTS WELCOME', w / 2, 298, `bold 18px ${SANS}`, '#a01010');
    T(g, 'Kids class: Thursdays 5 PM', w / 2, 330, `13px ${TYPE}`, '#333');
  },
  y2k(g, w, h) {
    g.fillStyle = '#0a1a3a'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#1f3f7a'; for (let i = 0; i < w; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); }
    T(g, 'Y2K', w / 2, 66, `900 56px ${SANS}`, '#7fd8ff');
    T(g, '1999.12.31 → 1900.01.01 ?', w / 2, 140, `17px ${TYPE}`, '#fff');
    T(g, 'IS YOUR CLOCK', w / 2, 220, `bold 22px ${SANS}`, '#fff');
    T(g, 'RUNNING THE RIGHT WAY?', w / 2, 252, `bold 20px ${SANS}`, '#fff');
    T(g, 'Ask at the electronics store.', w / 2, 326, `12px ${TYPE}`, '#7fd8ff');
  },
  quiet(g, w, h) {
    g.fillStyle = '#e8e4d8'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#222'; g.lineWidth = 4; g.strokeRect(14, 14, w - 28, h - 28);
    T(g, 'NOTICE', w / 2, 56, `900 36px ${SERIF}`, '#111');
    ['Quiet hours: 10 PM – 6 AM.', 'No children in the stairwell.', 'Do not open your door', 'to knocking after midnight.', '', '— Management'].forEach((l, i) => T(g, l, w / 2, 112 + i * 30, `${i === 2 || i === 3 ? 'bold ' : ''}15px ${SANS}`, i === 2 || i === 3 ? '#8a1010' : '#222'));
  },
  rent(g, w, h) {
    g.fillStyle = '#fffbe6'; g.fillRect(0, 0, w, h);
    T(g, 'ROOM FOR RENT', w / 2, 46, `900 28px ${SANS}`, '#1a4a1a');
    T(g, '¥18,000 / month', w / 2, 100, `bold 30px ${SANS}`, '#c01010');
    ['1 room + kitchen', 'Sunny, quiet, close to station', 'No deposit · Move in today', '', 'Ask the caretaker, Room 305'].forEach((l, i) => T(g, l, w / 2, 150 + i * 28, `15px ${SANS}`, '#222'));
    g.save(); g.translate(w / 2, 318); g.rotate(-0.12); T(g, 'why so cheap?', 0, 0, `italic 18px ${SERIF}`, '#555'); g.restore();
  },
  garbage(g, w, h) {
    g.fillStyle = '#e9f3e6'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#2f7a3a'; g.fillRect(0, 0, w, 64);
    T(g, 'GARBAGE DAYS', w / 2, 34, `900 26px ${SANS}`, '#fff');
    [['BURNABLE', 'Mon · Thu', '#c0392b'], ['PLASTIC', 'Tue', '#2471a3'], ['BOTTLES & CANS', 'Wed', '#d4ac0d'], ['LARGE ITEMS', 'Call office', '#7d3c98']].forEach(([a, b, c], i) => {
      g.fillStyle = c; g.fillRect(22, 90 + i * 60, 40, 40);
      T(g, a, 74, 102 + i * 60, `bold 15px ${SANS}`, '#222', 'left'); T(g, b, 74, 122 + i * 60, `13px ${TYPE}`, '#444', 'left');
    });
    T(g, 'Bags out by 8 AM, please.', w / 2, 340, `12px ${TYPE}`, '#444');
  },
  video(g, w, h) {
    g.fillStyle = '#1b1035'; g.fillRect(0, 0, w, h);
    T(g, 'VIDEO KING', w / 2, 50, `900 34px ${SANS}`, '#ffd23f');
    T(g, 'HORROR WEEK', w / 2, 92, `bold 22px ${TYPE}`, '#ff4040');
    for (let i = 0; i < 3; i++) { g.fillStyle = ['#c0392b', '#2c3e50', '#7d3c98'][i]; g.fillRect(40 + i * 62, 130, 52, 92); g.fillStyle = '#eee'; g.fillRect(46 + i * 62, 140, 40, 10); }
    T(g, '3 TAPES ¥500', w / 2, 262, `900 28px ${SANS}`, '#fff');
    T(g, 'Please rewind. Please.', w / 2, 322, `13px ${TYPE}`, '#bbb');
  },
  shoe(g, w, h) {
    g.fillStyle = '#f6f3ea'; g.fillRect(0, 0, w, h);
    T(g, 'FOUND', w / 2, 46, `900 40px ${SANS}`, '#111');
    g.fillStyle = '#c01818'; g.beginPath(); g.ellipse(w / 2, 160, 70, 34, 0, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.fillRect(w / 2 - 40, 150, 80, 6);
    T(g, "A child's red shoe, size 19.", w / 2, 236, `bold 16px ${SANS}`, '#222');
    T(g, 'Found on the 4th floor landing.', w / 2, 262, `13px ${TYPE}`, '#333');
    T(g, 'Owner: please knock at 501.', w / 2, 300, `13px ${TYPE}`, '#8a1010');
    T(g, '(nobody lives in 501)', w / 2, 330, `italic 12px ${SERIF}`, '#666');
  },
  stairs(g, w, h) {
    g.fillStyle = '#ffd400'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#111'; for (let i = -4; i < 14; i++) { g.save(); g.translate(i * 30, 0); g.rotate(0.6); g.fillRect(0, 0, 14, 40); g.restore(); }
    g.fillStyle = '#111'; g.fillRect(20, 60, w - 40, 200);
    T(g, 'DANGER', w / 2, 100, `900 40px ${SANS}`, '#ffd400');
    T(g, 'Do not let children', w / 2, 160, `bold 18px ${SANS}`, '#fff');
    T(g, 'play on the stairs.', w / 2, 186, `bold 18px ${SANS}`, '#fff');
    T(g, '5F: CLOSED SINCE 1987', w / 2, 232, `bold 15px ${TYPE}`, '#ff6060');
  },
  arcade(g, w, h) {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) { g.fillStyle = '#fff'; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    T(g, 'STAR BLASTER', w / 2, 52, `900 28px ${TYPE}`, '#39ff14');
    T(g, 'HIGH SCORE CONTEST', w / 2, 88, `bold 16px ${SANS}`, '#ff3fa4');
    g.fillStyle = '#39ff14'; g.beginPath(); g.moveTo(w / 2, 130); g.lineTo(w / 2 + 34, 200); g.lineTo(w / 2 - 34, 200); g.fill();
    ['1. KMR  999,990', '2. HRK  887,120', '3. ???  000,213'].forEach((l, i) => T(g, l, w / 2, 244 + i * 28, `15px ${TYPE}`, i === 2 ? '#ff4040' : '#fff'));
  },
  fortune(g, w, h) {
    g.fillStyle = '#f7efe0'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#a01010'; g.lineWidth = 3; g.strokeRect(18, 18, w - 36, h - 36);
    T(g, 'TODAY\'S FORTUNE', w / 2, 56, `bold 20px ${SERIF}`, '#a01010');
    T(g, '凶', w / 2, 140, `900 90px ${JP_FONT}`, '#111');
    T(g, 'BAD LUCK', w / 2, 210, `bold 18px ${SANS}`, '#a01010');
    ['Travel: avoid stairs.', 'Games: you will lose,', 'then you will win.', 'Visitors: do not answer.'].forEach((l, i) => T(g, l, w / 2, 250 + i * 24, `13px ${TYPE}`, '#333'));
  },
  space(g, w, h) {
    const grd = g.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, '#05051a'); grd.addColorStop(1, '#2a0a3a'); g.fillStyle = grd; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 80; i++) { g.fillStyle = `rgba(255,255,255,${Math.random()})`; g.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5); }
    g.fillStyle = '#e0a060'; g.beginPath(); g.arc(w / 2, 170, 60, 0, 7); g.fill();
    g.strokeStyle = '#f5d0a0'; g.lineWidth = 4; g.beginPath(); g.ellipse(w / 2, 170, 100, 20, -0.3, 0, 7); g.stroke();
    T(g, 'SCIENCE MUSEUM', w / 2, 42, `bold 20px ${SANS}`, '#fff');
    T(g, 'PLANETARIUM SHOW', w / 2, 290, `900 22px ${SANS}`, '#ffd23f');
    T(g, 'Weekends 10 AM · Kids free', w / 2, 324, `12px ${TYPE}`, '#ccc');
  },
  // Easter egg: December 1987, the 14th circled in red.
  calendar(g, w, h) {
    g.fillStyle = '#fafaf5'; g.fillRect(0, 0, w, h);
    T(g, '12', 60, 60, `bold 64px ${SANS}`, '#a01010');
    T(g, 'DECEMBER 1987', 170, 60, `18px ${TYPE}`, '#333');
    ['S', 'M', 'T', 'W', 'T', 'F', 'S'].forEach((d, i) => T(g, d, 24 + i * 34, 120, `bold 14px ${SANS}`, i === 0 ? '#a01010' : '#333'));
    for (let d = 1; d <= 31; d++) {
      const k = d + 1, col = k % 7, row = Math.floor(k / 7);
      const x = 24 + col * 34, y = 152 + row * 34;
      T(g, String(d), x, y, `16px ${SANS}`, col === 0 ? '#a01010' : '#222');
      if (d === 14) { g.strokeStyle = '#c01010'; g.lineWidth = 3; g.beginPath(); g.ellipse(x, y, 15, 12, -0.2, 0, 7); g.stroke(); }
    }
    T(g, "Sayo's birthday!", 24 + 1 * 34 + 30, 152 + 2 * 34 + 22, `italic 12px ${SERIF}`, '#c01010');
  },
  // Easter egg: a kids' tournament won by Sayo.
  tournament(g, w, h) {
    g.fillStyle = '#fff7da'; g.fillRect(0, 0, w, h);
    T(g, "KIDS' FOUR-IN-A-ROW CUP", w / 2, 38, `bold 18px ${SANS}`, '#1d5fa8');
    T(g, 'AOBA NEIGHBORHOOD · 1987', w / 2, 66, `13px ${TYPE}`, '#333');
    for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) { g.fillStyle = (r + c) % 3 === 0 ? '#b01818' : (r + c) % 3 === 1 ? '#f2c230' : '#d8d0b8'; g.beginPath(); g.arc(70 + c * 30, 106 + r * 30, 11, 0, 7); g.fill(); }
    T(g, 'WINNER', w / 2, 246, `900 34px ${SERIF}`, '#b01818');
    T(g, 'SAYO (age 9) · Aoba Heights 501', w / 2, 284, `bold 15px ${SANS}`, '#222');
    T(g, '"Nobody could beat her."', w / 2, 324, `13px ${TYPE}`, '#555');
  },
};

export const POSTER_KINDS = Object.keys(DESIGNS).filter((k) => k !== 'calendar' && k !== 'tournament');

// Avoid repeating the same flyer too often on one floor.
let bag = [];
export function makePoster(kind) {
  if (!kind) { if (!bag.length) bag = [...POSTER_KINDS].sort(() => Math.random() - 0.5); kind = bag.pop(); }
  return canvasTexture(256, 360, (g, w, h) => { DESIGNS[kind](g, w, h); aged(g, w, h); });
}
