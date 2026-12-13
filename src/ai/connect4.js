// Connect Four rules. Pure JavaScript, no browser or three.js code,
// so the same file runs in the game, in a Web Worker and in Node.js.
//
// Board: 7 columns x 6 rows stored in a flat Int8Array of 42 cells.
// Cell index = row * 7 + col, row 0 is the BOTTOM row.
// 0 = empty, 1 = player one (moves first), 2 = player two.

export const COLS = 7;
export const ROWS = 6;
export const EMPTY = 0;

export const other = (p) => 3 - p;

export function createBoard() {
  return { cells: new Int8Array(COLS * ROWS), heights: new Int8Array(COLS), moves: 0 };
}

export function cloneBoard(b) {
  return { cells: b.cells.slice(), heights: b.heights.slice(), moves: b.moves };
}

export const canPlay = (b, col) => b.heights[col] < ROWS;

export function legalMoves(b) {
  const list = [];
  for (const c of CENTER_ORDER) if (canPlay(b, c)) list.push(c);
  return list;
}

// Drops a disc. Returns the cell index it landed in.
export function play(b, col, player) {
  const row = b.heights[col];
  const idx = row * COLS + col;
  b.cells[idx] = player;
  b.heights[col] = row + 1;
  b.moves++;
  return idx;
}

// Takes the top disc back out of a column (used by the search).
export function undo(b, col) {
  const row = b.heights[col] - 1;
  b.cells[row * COLS + col] = EMPTY;
  b.heights[col] = row;
  b.moves--;
}

export const isFull = (b) => b.moves === COLS * ROWS;

// Every straight line of four cells on the board: 24 horizontal,
// 21 vertical, 12 + 12 diagonal = 69 "windows".
export const WINDOWS = [];
{
  const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]]; // [dRow, dCol]
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++)
      for (const [dr, dc] of dirs) {
        const r3 = r + 3 * dr, c3 = c + 3 * dc;
        if (r3 < 0 || r3 >= ROWS || c3 < 0 || c3 >= COLS) continue;
        WINDOWS.push([0, 1, 2, 3].map((k) => (r + k * dr) * COLS + (c + k * dc)));
      }
}

// For each cell, the windows that pass through it (fast win checks).
export const WINDOWS_BY_CELL = Array.from({ length: COLS * ROWS }, () => []);
WINDOWS.forEach((w) => w.forEach((i) => WINDOWS_BY_CELL[i].push(w)));

// How many windows pass through each cell: 3 in the corners, 13 in the middle.
export const CELL_WEIGHT = WINDOWS_BY_CELL.map((ws) => ws.length);

// Search the middle columns first: they are usually best, so alpha-beta prunes more.
export const CENTER_ORDER = [3, 2, 4, 1, 5, 0, 6];

// True if the disc at idx completes four in a row.
export function isWinAt(b, idx) {
  const p = b.cells[idx];
  if (!p) return false;
  for (const w of WINDOWS_BY_CELL[idx])
    if (b.cells[w[0]] === p && b.cells[w[1]] === p && b.cells[w[2]] === p && b.cells[w[3]] === p) return true;
  return false;
}

// The four cells of a winning line through idx, for highlighting.
export function winningLine(b, idx) {
  const p = b.cells[idx];
  for (const w of WINDOWS_BY_CELL[idx]) if (w.every((i) => b.cells[i] === p)) return w;
  return null;
}

export function winner(b) {
  for (const w of WINDOWS) {
    const p = b.cells[w[0]];
    if (p && b.cells[w[1]] === p && b.cells[w[2]] === p && b.cells[w[3]] === p) return p;
  }
  return 0;
}
