// Runs every AI vs AI experiment from the command line and saves the results.
//   node experiments/run.js            (depth 5, 100 games per batch)
//   node experiments/run.js 6 100      (depth 6, 100 games per batch)
// Output: results/batches.csv, results/leaderboard.csv, results/depth_study.csv,
//         results/games.csv (one line per game) and results/results.json

import { mkdirSync, writeFileSync } from 'node:fs';
import { runBatch, experimentPlan, leaderboard } from '../src/ai/match.js';

const depth = Number(process.argv[2] ?? 5);
const games = Number(process.argv[3] ?? 100);
const out = new URL('../results/', import.meta.url);
mkdirSync(out, { recursive: true });

const fmt = (x, d = 2) => (Number.isFinite(x) ? x.toFixed(d) : String(x));
const label = (c) => `${c.heuristic}@d${c.depth}`;

console.log(`Level Five experiments: depth ${depth}, ${games} games per batch\n`);
const results = [];
let seed = 1;
for (const job of experimentPlan(depth)) {
  const t0 = Date.now();
  const r = runBatch(job.a, job.b, { games, seed: seed++ });
  r.group = job.group;
  results.push(r);
  console.log(
    `${job.group.padEnd(12)} ${label(job.a).padEnd(7)} vs ${label(job.b).padEnd(7)}` +
    `  W ${String(r.aWins).padStart(3)}  L ${String(r.bWins).padStart(3)}  D ${String(r.draws).padStart(3)}` +
    `  W/L ${fmt(r.aWinLossRatio).padStart(6)}  (${((Date.now() - t0) / 1000).toFixed(1)}s)`
  );
}

// Depth study: the best heuristic at several depths against H2 at depth 4.
const board = leaderboard(results);
const best = board[0].heuristic;
const depthStudy = [];
for (const d of [2, 4, 6]) {
  const r = runBatch({ heuristic: best, depth: d }, { heuristic: 'H2', depth: 4 }, { games, seed: 1000 + d });
  r.group = 'Depth study';
  depthStudy.push(r);
  console.log(`Depth study  ${label(r.a).padEnd(7)} vs ${label(r.b).padEnd(7)}  W ${r.aWins}  L ${r.bWins}  D ${r.draws}  W/L ${fmt(r.aWinLossRatio)}  ms/move ${fmt(r.aMsPerMove)}`);
}

console.log('\nRound-robin leaderboard (300 games each):');
for (const x of board)
  console.log(`  ${x.heuristic}  W ${x.wins}  L ${x.losses}  D ${x.draws}  W/L ${fmt(x.ratio)}`);
console.log(`\nBest heuristic: ${best}`);

const batchHeader = 'group,A,B,depth,games,A_wins,B_wins,draws,A_win_loss_ratio,A_wins_moving_first,A_wins_moving_second,avg_moves,A_nodes_per_move,B_nodes_per_move,A_ms_per_move,B_ms_per_move';
const batchRow = (r) => [r.group, r.a.heuristic, r.b.heuristic, r.a.depth, r.games, r.aWins, r.bWins, r.draws,
  fmt(r.aWinLossRatio, 3), r.aWinsFirst, r.aWinsSecond, fmt(r.avgMoves, 1), fmt(r.aNodesPerMove, 0), fmt(r.bNodesPerMove, 0),
  fmt(r.aMsPerMove, 3), fmt(r.bMsPerMove, 3)].join(',');
writeFileSync(new URL('batches.csv', out), [batchHeader, ...results.map(batchRow)].join('\n') + '\n');
writeFileSync(new URL('depth_study.csv', out), [batchHeader.replace('depth', 'A_depth'), ...depthStudy.map(batchRow)].join('\n') + '\n');
writeFileSync(new URL('leaderboard.csv', out),
  ['heuristic,games,wins,losses,draws,win_loss_ratio', ...board.map((x) => [x.heuristic, x.games, x.wins, x.losses, x.draws, fmt(x.ratio, 3)].join(','))].join('\n') + '\n');
const gameRows = ['group,A,B,game,A_moved_first,winner,moves'];
for (const r of [...results, ...depthStudy])
  r.log.forEach((g, i) => gameRows.push([r.group, `${r.a.heuristic}@d${r.a.depth}`, `${r.b.heuristic}@d${r.b.depth}`, i + 1, g.aFirst, g.winner, g.moves].join(',')));
writeFileSync(new URL('games.csv', out), gameRows.join('\n') + '\n');
const strip = (r) => { const { log, ...rest } = r; return rest; };
writeFileSync(new URL('results.json', out), JSON.stringify({ depth, games, best, leaderboard: board,
  batches: results.map(strip), depthStudy: depthStudy.map(strip) }, null, 2));
console.log('Saved CSV and JSON files to results/');
