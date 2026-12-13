// The four evaluation functions (heuristics), one per ghost.
// Each takes (board, me) and returns a score from `me`'s point of view:
// higher is better for `me`. Minimax calls them at the search horizon.

import { WINDOWS, CELL_WEIGHT, COLS, other } from './connect4.js';

// Points for a window holding n of a player's discs and none of the opponent's.
const OWN = [0, 1, 10, 100];

// H1 "Greedy attacker" (The Boy, floor 1).
// Counts only its own open lines. Never looks at the opponent's threats.
export function h1(b, me) {
  const c = b.cells;
  let score = 0;
  for (const w of WINDOWS) {
    let mine = 0, theirs = 0;
    for (let k = 0; k < 4; k++) {
      const v = c[w[k]];
      if (v === me) mine++;
      else if (v) theirs++;
    }
    if (theirs === 0) score += OWN[mine];
  }
  return score;
}

// H2 "Balanced windows" (The Salaryman, floor 2).
// Own open lines minus the opponent's, with the opponent's threes
// weighted 1.5x so it prefers blocking over a risky attack.
const THEIRS = [0, 1, 10, 150];
export function h2(b, me) {
  const c = b.cells;
  let score = 0;
  for (const w of WINDOWS) {
    let mine = 0, theirs = 0;
    for (let k = 0; k < 4; k++) {
      const v = c[w[k]];
      if (v === me) mine++;
      else if (v) theirs++;
    }
    if (theirs === 0) score += OWN[mine];
    else if (mine === 0) score -= THEIRS[theirs];
  }
  return score;
}

// H3 "Positional control" (The Landlady, floor 3).
// H2 plus a bonus for holding cells that many future lines pass through
// (3 in a corner, 13 in the centre): the instinct of a strong player.
export function h3(b, me) {
  const c = b.cells;
  let pos = 0;
  for (let i = 0; i < c.length; i++) {
    if (c[i] === me) pos += CELL_WEIGHT[i];
    else if (c[i]) pos -= CELL_WEIGHT[i];
  }
  return h2(b, me) + 2 * pos;
}

// H4 "Threat analysis" (The Reflection, floor 4).
// H3 plus an estimate of traps: cells that would complete four in a row.
//  - a threat whose cell cannot be filled yet is worth more (it will
//    force the opponent later, beyond the search depth);
//  - the zugzwang rule of Connect Four: the first player profits from
//    threats on odd rows (1, 3, 5 counted from the bottom), the second
//    player from even rows;
//  - two threats stacked on top of each other in one column usually win.
export function h4(b, me) {
  const c = b.cells;
  const opp = other(me);
  const threat = [new Uint8Array(42), new Uint8Array(42), new Uint8Array(42)]; // by player
  for (const w of WINDOWS) {
    let p1 = 0, p2 = 0, empty = -1;
    for (let k = 0; k < 4; k++) {
      const v = c[w[k]];
      if (v === 1) p1++;
      else if (v === 2) p2++;
      else empty = w[k];
    }
    if (p1 === 3 && p2 === 0) threat[1][empty] = 1;
    else if (p2 === 3 && p1 === 0) threat[2][empty] = 1;
  }
  const value = (p) => {
    let s = 0;
    const t = threat[p];
    for (let i = 0; i < 42; i++) {
      if (!t[i]) continue;
      const row = (i / COLS) | 0, col = i % COLS;
      const playableNow = b.heights[col] === row;
      s += playableNow ? 10 : 40;
      const rowNumber = row + 1; // 1 = bottom row
      const goodParity = p === 1 ? rowNumber % 2 === 1 : rowNumber % 2 === 0;
      if (goodParity && !playableNow) s += 100;
      if (row + 1 < 6 && t[i + COLS]) s += 200; // stacked threats
    }
    return s;
  };
  return h3(b, me) + value(me) - value(opp);
}

export const HEURISTICS = {
  H1: { id: 'H1', name: 'Greedy attacker', ghost: 'The Boy in 103', fn: h1 },
  H2: { id: 'H2', name: 'Balanced windows', ghost: 'The Salaryman in 204', fn: h2 },
  H3: { id: 'H3', name: 'Positional control', ghost: 'The Landlady in 301', fn: h3 },
  H4: { id: 'H4', name: 'Threat analysis', ghost: 'The Reflection in 404', fn: h4 },
  R: { id: 'R', name: 'Random baseline', ghost: 'The false Reflection', fn: null },
};
