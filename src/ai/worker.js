// Web Worker: runs the AI off the main thread so the 3D scene never freezes.
// Messages in:  { type: 'move', id, cells, heights, moves, me, heuristic, depth }
//               { type: 'experiments', id, depth, games }
// Messages out: { type: 'move', id, result } | { type: 'progress', ... } | { type: 'done', ... }

import { chooseMove, makeRng } from './minimax.js';
import { runBatch, experimentPlan, leaderboard } from './match.js';

self.onmessage = (e) => {
  const m = e.data;
  if (m.type === 'move') {
    const board = { cells: Int8Array.from(m.cells), heights: Int8Array.from(m.heights), moves: m.moves };
    const result = chooseMove(board, m.me, { heuristic: m.heuristic, depth: m.depth, rng: makeRng((Math.random() * 1e9) | 0) });
    self.postMessage({ type: 'move', id: m.id, result });
  } else if (m.type === 'experiments') {
    const plan = experimentPlan(m.depth);
    const results = [];
    plan.forEach((job, j) => {
      const r = runBatch(job.a, job.b, {
        games: m.games,
        seed: j + 1,
        onGame: (i, g, s) => {
          if (i % 5 === 4 || i === m.games - 1)
            self.postMessage({ type: 'progress', id: m.id, batch: j, batches: plan.length, game: i + 1, games: m.games,
              label: `${job.a.heuristic} vs ${job.b.heuristic}`, aWins: s.aWins, bWins: s.bWins, draws: s.draws });
        },
      });
      r.group = job.group;
      delete r.log;
      results.push(r);
      self.postMessage({ type: 'batch', id: m.id, result: r });
    });
    self.postMessage({ type: 'done', id: m.id, results, leaderboard: leaderboard(results) });
  }
};
