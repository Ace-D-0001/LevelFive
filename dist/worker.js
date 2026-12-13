(() => {
  // src/ai/connect4.js
  var COLS = 7;
  var ROWS = 6;
  var EMPTY = 0;
  var other = (p) => 3 - p;
  function createBoard() {
    return { cells: new Int8Array(COLS * ROWS), heights: new Int8Array(COLS), moves: 0 };
  }
  var canPlay = (b, col) => b.heights[col] < ROWS;
  function legalMoves(b) {
    const list = [];
    for (const c of CENTER_ORDER) if (canPlay(b, c)) list.push(c);
    return list;
  }
  function play(b, col, player) {
    const row = b.heights[col];
    const idx = row * COLS + col;
    b.cells[idx] = player;
    b.heights[col] = row + 1;
    b.moves++;
    return idx;
  }
  function undo(b, col) {
    const row = b.heights[col] - 1;
    b.cells[row * COLS + col] = EMPTY;
    b.heights[col] = row;
    b.moves--;
  }
  var isFull = (b) => b.moves === COLS * ROWS;
  var WINDOWS = [];
  {
    const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++)
        for (const [dr, dc] of dirs) {
          const r3 = r + 3 * dr, c3 = c + 3 * dc;
          if (r3 < 0 || r3 >= ROWS || c3 < 0 || c3 >= COLS) continue;
          WINDOWS.push([0, 1, 2, 3].map((k) => (r + k * dr) * COLS + (c + k * dc)));
        }
  }
  var WINDOWS_BY_CELL = Array.from({ length: COLS * ROWS }, () => []);
  WINDOWS.forEach((w) => w.forEach((i) => WINDOWS_BY_CELL[i].push(w)));
  var CELL_WEIGHT = WINDOWS_BY_CELL.map((ws) => ws.length);
  var CENTER_ORDER = [3, 2, 4, 1, 5, 0, 6];
  function isWinAt(b, idx) {
    const p = b.cells[idx];
    if (!p) return false;
    for (const w of WINDOWS_BY_CELL[idx])
      if (b.cells[w[0]] === p && b.cells[w[1]] === p && b.cells[w[2]] === p && b.cells[w[3]] === p) return true;
    return false;
  }

  // src/ai/heuristics.js
  var OWN = [0, 1, 10, 100];
  function h1(b, me) {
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
  var THEIRS = [0, 1, 10, 150];
  function h2(b, me) {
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
  function h3(b, me) {
    const c = b.cells;
    let pos = 0;
    for (let i = 0; i < c.length; i++) {
      if (c[i] === me) pos += CELL_WEIGHT[i];
      else if (c[i]) pos -= CELL_WEIGHT[i];
    }
    return h2(b, me) + 2 * pos;
  }
  function h4(b, me) {
    const c = b.cells;
    const opp = other(me);
    const threat = [new Uint8Array(42), new Uint8Array(42), new Uint8Array(42)];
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
        const row = i / COLS | 0, col = i % COLS;
        const playableNow = b.heights[col] === row;
        s += playableNow ? 10 : 40;
        const rowNumber = row + 1;
        const goodParity = p === 1 ? rowNumber % 2 === 1 : rowNumber % 2 === 0;
        if (goodParity && !playableNow) s += 100;
        if (row + 1 < 6 && t[i + COLS]) s += 200;
      }
      return s;
    };
    return h3(b, me) + value(me) - value(opp);
  }
  var HEURISTICS = {
    H1: { id: "H1", name: "Greedy attacker", ghost: "The Boy in 103", fn: h1 },
    H2: { id: "H2", name: "Balanced windows", ghost: "The Salaryman in 204", fn: h2 },
    H3: { id: "H3", name: "Positional control", ghost: "The Landlady in 301", fn: h3 },
    H4: { id: "H4", name: "Threat analysis", ghost: "The Reflection in 404", fn: h4 },
    R: { id: "R", name: "Random baseline", ghost: "The false Reflection", fn: null }
  };

  // src/ai/minimax.js
  var WIN = 1e6;
  function makeRng(seed = Date.now()) {
    let a = seed >>> 0;
    return () => {
      a = a + 1831565813 >>> 0;
      let t = a;
      t = Math.imul(t ^ t >>> 15, t | 1);
      t ^= t + Math.imul(t ^ t >>> 7, t | 61);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function chooseMove(board, me, { heuristic = "H2", depth = 4, rng = Math.random } = {}) {
    const t0 = now();
    const moves = legalMoves(board);
    if (heuristic === "R") {
      return { move: moves[Math.floor(rng() * moves.length)], score: 0, nodes: 0, pruned: 0, ms: now() - t0 };
    }
    const evaluate = HEURISTICS[heuristic].fn;
    const stats = { nodes: 0, pruned: 0 };
    function minimax(depthLeft, alpha, beta, maximizing, lastIdx) {
      stats.nodes++;
      if (isWinAt(board, lastIdx)) {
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
          if (alpha >= beta) {
            stats.pruned += children.length - i - 1;
            break;
          }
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
          if (alpha >= beta) {
            stats.pruned += children.length - i - 1;
            break;
          }
        }
        return best;
      }
    }
    let bestScore = -Infinity;
    let bestMoves = [];
    for (const col of moves) {
      const idx = play(board, col, me);
      const v = minimax(depth - 1, bestScore === -Infinity ? -Infinity : bestScore - 1, Infinity, false, idx);
      undo(board, col);
      if (v > bestScore) {
        bestScore = v;
        bestMoves = [col];
      } else if (v === bestScore) bestMoves.push(col);
    }
    const move = bestMoves[Math.floor(rng() * bestMoves.length)];
    return { move, score: bestScore, nodes: stats.nodes, pruned: stats.pruned, ms: now() - t0 };
  }
  function now() {
    return typeof performance !== "undefined" ? performance.now() : Date.now();
  }

  // src/ai/match.js
  function playGame(a, b, { aFirst = true, rng = Math.random, randomOpening = 2 } = {}) {
    const board = createBoard();
    const cfg = { 1: aFirst ? a : b, 2: aFirst ? b : a };
    const stat = { 1: { nodes: 0, ms: 0, moves: 0 }, 2: { nodes: 0, ms: 0, moves: 0 } };
    let player = 1;
    let result = 0;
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
      if (isWinAt(board, idx)) {
        result = player;
        break;
      }
      if (isFull(board)) break;
      player = other(player);
    }
    const aPlayer = aFirst ? 1 : 2;
    return {
      winner: result === 0 ? "draw" : result === aPlayer ? "A" : "B",
      moves: board.moves,
      aFirst,
      aNodesPerMove: stat[aPlayer].moves ? stat[aPlayer].nodes / stat[aPlayer].moves : 0,
      bNodesPerMove: stat[other(aPlayer)].moves ? stat[other(aPlayer)].nodes / stat[other(aPlayer)].moves : 0,
      aMsPerMove: stat[aPlayer].moves ? stat[aPlayer].ms / stat[aPlayer].moves : 0,
      bMsPerMove: stat[other(aPlayer)].moves ? stat[other(aPlayer)].ms / stat[other(aPlayer)].moves : 0
    };
  }
  function runBatch(a, b, { games = 100, seed = 1, onGame } = {}) {
    const rng = makeRng(seed);
    const s = {
      a,
      b,
      games,
      aWins: 0,
      bWins: 0,
      draws: 0,
      aWinsFirst: 0,
      aWinsSecond: 0,
      totalMoves: 0,
      aNodes: 0,
      bNodes: 0,
      aMs: 0,
      bMs: 0,
      log: []
    };
    for (let i = 0; i < games; i++) {
      const g = playGame(a, b, { aFirst: i % 2 === 0, rng });
      if (g.winner === "A") {
        s.aWins++;
        g.aFirst ? s.aWinsFirst++ : s.aWinsSecond++;
      } else if (g.winner === "B") s.bWins++;
      else s.draws++;
      s.totalMoves += g.moves;
      s.aNodes += g.aNodesPerMove;
      s.bNodes += g.bNodesPerMove;
      s.aMs += g.aMsPerMove;
      s.bMs += g.bMsPerMove;
      s.log.push(g);
      if (onGame) onGame(i, g, s);
    }
    return summarize(s);
  }
  function summarize(s) {
    const n = s.log.length || 1;
    return {
      a: s.a,
      b: s.b,
      games: s.log.length,
      aWins: s.aWins,
      bWins: s.bWins,
      draws: s.draws,
      aWinLossRatio: ratio(s.aWins, s.bWins),
      aWinsFirst: s.aWinsFirst,
      aWinsSecond: s.aWinsSecond,
      avgMoves: s.totalMoves / n,
      aNodesPerMove: s.aNodes / n,
      bNodesPerMove: s.bNodes / n,
      aMsPerMove: s.aMs / n,
      bMsPerMove: s.bMs / n,
      log: s.log
    };
  }
  function ratio(w, l) {
    return l === 0 ? w : w / l;
  }
  function experimentPlan(depth = 5) {
    const H = ["H1", "H2", "H3", "H4"];
    const list = [];
    for (const h of H) list.push({ group: "vs Random", a: { heuristic: h, depth }, b: { heuristic: "R", depth } });
    for (let i = 0; i < H.length; i++)
      for (let j = i + 1; j < H.length; j++)
        list.push({ group: "Round robin", a: { heuristic: H[i], depth }, b: { heuristic: H[j], depth } });
    return list;
  }
  function leaderboard(results) {
    const t = {};
    for (const r of results) {
      if (r.b.heuristic === "R") continue;
      for (const [me, them, w, l] of [[r.a, r.b, r.aWins, r.bWins], [r.b, r.a, r.bWins, r.aWins]]) {
        const k = me.heuristic;
        t[k] ?? (t[k] = { heuristic: k, wins: 0, losses: 0, draws: 0, games: 0 });
        t[k].wins += w;
        t[k].losses += l;
        t[k].draws += r.draws;
        t[k].games += r.games;
      }
    }
    return Object.values(t).map((x) => ({ ...x, ratio: ratio(x.wins, x.losses) })).sort((p, q) => q.ratio - p.ratio || q.wins - p.wins);
  }

  // src/ai/worker.js
  self.onmessage = (e) => {
    const m = e.data;
    if (m.type === "move") {
      const board = { cells: Int8Array.from(m.cells), heights: Int8Array.from(m.heights), moves: m.moves };
      const result = chooseMove(board, m.me, { heuristic: m.heuristic, depth: m.depth, rng: makeRng(Math.random() * 1e9 | 0) });
      self.postMessage({ type: "move", id: m.id, result });
    } else if (m.type === "experiments") {
      const plan = experimentPlan(m.depth);
      const results = [];
      plan.forEach((job, j) => {
        const r = runBatch(job.a, job.b, {
          games: m.games,
          seed: j + 1,
          onGame: (i, g, s) => {
            if (i % 5 === 4 || i === m.games - 1)
              self.postMessage({
                type: "progress",
                id: m.id,
                batch: j,
                batches: plan.length,
                game: i + 1,
                games: m.games,
                label: `${job.a.heuristic} vs ${job.b.heuristic}`,
                aWins: s.aWins,
                bWins: s.bWins,
                draws: s.draws
              });
          }
        });
        r.group = job.group;
        delete r.log;
        results.push(r);
        self.postMessage({ type: "batch", id: m.id, result: r });
      });
      self.postMessage({ type: "done", id: m.id, results, leaderboard: leaderboard(results) });
    }
  };
})();
//# sourceMappingURL=worker.js.map
