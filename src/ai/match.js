// AI vs AI matches and batches of games (the "Experiment Room").
// Shared by the in-game Experiment Room and the Node.js script.

import { createBoard, play, isWinAt, isFull, legalMoves, other } from './connect4.js';
import { chooseMove, makeRng } from './minimax.js';

/**
 * Plays one game between two AI configs.
 * a, b: { heuristic, depth }. `aFirst` says whether a is player 1.
 * The first `randomOpening` moves are random so that games differ.
 */
export function playGame(a, b, { aFirst = true, rng = Math.random, randomOpening = 2 } = {}) {
  const board = createBoard();
  const cfg = { 1: aFirst ? a : b, 2: aFirst ? b : a };
  const stat = { 1: { nodes: 0, ms: 0, moves: 0 }, 2: { nodes: 0, ms: 0, moves: 0 } };
  let player = 1;
  let result = 0; // winning player, or 0 for a draw
  while (true) {
    let col;
    if (board.moves < randomOpening) {
      const ms = legalMoves(board);
      col = ms[Math.floor(rng() * ms.length)];
    } else {
      const r = chooseMove(board, player, { ...cfg[player], rng });
      col = r.move;
      stat[player].nodes += r.nodes;
      stat[player].ms += r.ms;
      stat[player].moves++;
    }
    const idx = play(board, col, player);
    if (isWinAt(board, idx)) { result = player; break; }
    if (isFull(board)) break;
    player = other(player);
  }
  const aPlayer = aFirst ? 1 : 2;
  return {
    winner: result === 0 ? 'draw' : result === aPlayer ? 'A' : 'B',
    moves: board.moves,
    aFirst,
    aNodesPerMove: stat[aPlayer].moves ? stat[aPlayer].nodes / stat[aPlayer].moves : 0,
    bNodesPerMove: stat[other(aPlayer)].moves ? stat[other(aPlayer)].nodes / stat[other(aPlayer)].moves : 0,
    aMsPerMove: stat[aPlayer].moves ? stat[aPlayer].ms / stat[aPlayer].moves : 0,
    bMsPerMove: stat[other(aPlayer)].moves ? stat[other(aPlayer)].ms / stat[other(aPlayer)].moves : 0,
  };
}

/**
 * Runs `games` games between a and b, each side moving first half the time.
 * onGame(i, game) is called after every game (for progress bars).
 */
export function runBatch(a, b, { games = 100, seed = 1, onGame } = {}) {
  const rng = makeRng(seed);
  const s = { a, b, games, aWins: 0, bWins: 0, draws: 0, aWinsFirst: 0, aWinsSecond: 0, totalMoves: 0,
    aNodes: 0, bNodes: 0, aMs: 0, bMs: 0, log: [] };
  for (let i = 0; i < games; i++) {
    const g = playGame(a, b, { aFirst: i % 2 === 0, rng });
    if (g.winner === 'A') { s.aWins++; g.aFirst ? s.aWinsFirst++ : s.aWinsSecond++; }
    else if (g.winner === 'B') s.bWins++;
    else s.draws++;
    s.totalMoves += g.moves;
    s.aNodes += g.aNodesPerMove; s.bNodes += g.bNodesPerMove;
    s.aMs += g.aMsPerMove; s.bMs += g.bMsPerMove;
    s.log.push(g);
    if (onGame) onGame(i, g, s);
  }
  return summarize(s);
}

export function summarize(s) {
  const n = s.log.length || 1;
  return {
    a: s.a, b: s.b, games: s.log.length,
    aWins: s.aWins, bWins: s.bWins, draws: s.draws,
    aWinLossRatio: ratio(s.aWins, s.bWins),
    aWinsFirst: s.aWinsFirst, aWinsSecond: s.aWinsSecond,
    avgMoves: s.totalMoves / n,
    aNodesPerMove: s.aNodes / n, bNodesPerMove: s.bNodes / n,
    aMsPerMove: s.aMs / n, bMsPerMove: s.bMs / n,
    log: s.log,
  };
}

// Win-loss ratio = wins / losses. With zero losses we report wins / 1
// and mark it, so the table never shows "infinity".
export function ratio(w, l) {
  return l === 0 ? w : w / l;
}

/** All experiment batches described in the plan. */
export function experimentPlan(depth = 5) {
  const H = ['H1', 'H2', 'H3', 'H4'];
  const list = [];
  for (const h of H) list.push({ group: 'vs Random', a: { heuristic: h, depth }, b: { heuristic: 'R', depth } });
  for (let i = 0; i < H.length; i++)
    for (let j = i + 1; j < H.length; j++)
      list.push({ group: 'Round robin', a: { heuristic: H[i], depth }, b: { heuristic: H[j], depth } });
  return list;
}

/** Totals per heuristic across the round robin (each plays 300 games). */
export function leaderboard(results) {
  const t = {};
  for (const r of results) {
    if (r.b.heuristic === 'R') continue;
    for (const [me, them, w, l] of [[r.a, r.b, r.aWins, r.bWins], [r.b, r.a, r.bWins, r.aWins]]) {
      const k = me.heuristic;
      t[k] ??= { heuristic: k, wins: 0, losses: 0, draws: 0, games: 0 };
      t[k].wins += w; t[k].losses += l; t[k].draws += r.draws; t[k].games += r.games;
    }
  }
  return Object.values(t)
    .map((x) => ({ ...x, ratio: ratio(x.wins, x.losses) }))
    .sort((p, q) => q.ratio - p.ratio || q.wins - p.wins);
}
