// Depth-limited minimax with alpha-beta pruning.
// Every ghost uses this same search; only the heuristic and depth change.

import { legalMoves, play, undo, isWinAt, isFull, other } from './connect4.js';
import { HEURISTICS } from './heuristics.js';

const WIN = 1_000_000;

// Small seeded random generator (mulberry32) so experiments can be repeated.
export function makeRng(seed = Date.now()) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Chooses a move for `me`.
 * @param board   the board (it is changed during search and restored after)
 * @param me      1 or 2
 * @param opts    { heuristic: 'H1'..'H4' | 'R', depth, rng }
 * @returns {{ move, score, nodes, pruned, ms }}
 */
export function chooseMove(board, me, { heuristic = 'H2', depth = 4, rng = Math.random } = {}) {
  const t0 = now();
  const moves = legalMoves(board);
  if (heuristic === 'R') {
    return { move: moves[Math.floor(rng() * moves.length)], score: 0, nodes: 0, pruned: 0, ms: now() - t0 };
  }
  const evaluate = HEURISTICS[heuristic].fn;
  const stats = { nodes: 0, pruned: 0 };

  // Minimax with alpha-beta. `maximizing` is true when it is `me` to move.
  // `lastIdx` is the cell the previous move landed in, to detect a win.
  function minimax(depthLeft, alpha, beta, maximizing, lastIdx) {
    stats.nodes++;
    if (isWinAt(board, lastIdx)) {
      // The player who just moved has won. Prefer quick wins, slow losses.
      return maximizing ? -WIN - depthLeft : WIN + depthLeft;
    }
    if (isFull(board)) return 0;
    if (depthLeft === 0) return evaluate(board, me);

    const player = maximizing ? me : other(me);
    const children = legalMoves(board);
    if (maximizing) {
      let best = -Infinity;
      for (let i = 0; i < children.length; i++) {
        const col = children[i];
        const idx = play(board, col, player);
        const v = minimax(depthLeft - 1, alpha, beta, false, idx);
        undo(board, col);
        if (v > best) best = v;
        if (best > alpha) alpha = best;
        if (alpha >= beta) { stats.pruned += children.length - i - 1; break; }
      }
      return best;
    } else {
      let best = Infinity;
      for (let i = 0; i < children.length; i++) {
        const col = children[i];
        const idx = play(board, col, player);
        const v = minimax(depthLeft - 1, alpha, beta, true, idx);
        undo(board, col);
        if (v < best) best = v;
        if (best < beta) beta = best;
        if (alpha >= beta) { stats.pruned += children.length - i - 1; break; }
      }
      return best;
    }
  }

  // Root: score every move, then pick randomly among the equally best ones,
  // so that two AIs do not replay the same game again and again.
  let bestScore = -Infinity;
  let bestMoves = [];
  for (const col of moves) {
    const idx = play(board, col, me);
    // Window [bestScore - 1, +inf): finds every move that ties the best.
    const v = minimax(depth - 1, bestScore === -Infinity ? -Infinity : bestScore - 1, Infinity, false, idx);
    undo(board, col);
    if (v > bestScore) { bestScore = v; bestMoves = [col]; }
    else if (v === bestScore) bestMoves.push(col);
  }
  const move = bestMoves[Math.floor(rng() * bestMoves.length)];
  return { move, score: bestScore, nodes: stats.nodes, pruned: stats.pruned, ms: now() - t0 };
}

function now() {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}
