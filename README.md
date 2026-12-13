# Level Five

A first-person 3D horror game for the browser, made with three.js for CSE 4383 (Artificial Intelligence and Expert Systems, Fall 2026).

You climb the five floors of Aoba Heights, a haunted apartment block, at 2:13 AM to find your sister. On every floor a ghost blocks the stairs and makes you play a cursed game of **Connect Four**. Each ghost is a **minimax AI with alpha-beta pruning** that uses a different **heuristic**, so the ghosts get smarter as you climb. On the fourth floor the ghost lets you win a fake game, the stairs collapse under you, and you have to find and beat the real game hidden behind a mirror.

## Run it

```
npm install
npm run build          # builds the game into dist/
npm run dev            # or: local server with live rebuild at http://localhost:8080
```

Open `dist/index.html` through any local web server (for example `npx http-server dist`). Opening the file directly from disk will not work, because browsers block Web Workers and model loading from `file://`.

Controls: WASD walk, mouse look, Shift walk faster, E interact, F flashlight, Esc pause. In a duel, click a column or press 1 to 7.

## How it meets the assignment

| Requirement | Where |
| --- | --- |
| Two-player adversarial game, not tic-tac-toe | Connect Four, `src/ai/connect4.js` |
| Adversarial search | Minimax with alpha-beta pruning, `src/ai/minimax.js` |
| At least 4 heuristics | H1 to H4, `src/ai/heuristics.js` (one per ghost) |
| AI vs AI, 100 games per heuristic, win-loss ratio | `npm run experiments` (Node.js) or the in-game **Experiment Room** |
| Human vs every heuristic | Story mode, and **Free Duel** in the main menu, which saves your score against each heuristic |
| Best heuristic | Round-robin leaderboard; the winner becomes the final boss |

### The heuristics

| ID | Ghost | Idea |
| --- | --- | --- |
| H1 | The Boy in 103 | Greedy attacker: scores only its own open lines (1, 10, 100 points for 1, 2, 3 discs in a window of four) |
| H2 | The Salaryman in 204 | Balanced windows: its own lines minus the opponent's, with opponent threes weighted 1.5x |
| H3 | The Landlady in 301 | Positional control: H2 plus a bonus for cells that many lines pass through (centre cells) |
| H4 | The Reflection in 404 | Threat analysis: H3 plus traps (threats whose cell cannot be filled yet), the odd/even row rule, and stacked threats |
| R | The false Reflection | Random moves, used as the control group |

Story-mode depths: H1 depth 2, H2 depth 4, H3 depth 5, H4 depth 6, final boss depth 8 with the best heuristic.

## Experiment results (depth 5, 100 games per batch, seed fixed)

Each side moves first in 50 of every 100 games, and the first two moves of each game are random so that the games differ. Win-loss ratio = wins / losses; when a heuristic never loses it is reported as wins / 1.

| Heuristic | Games | Wins | Losses | Draws | Win-loss ratio |
| --- | --- | --- | --- | --- | --- |
| H4 Threat analysis | 300 | 175 | 107 | 18 | 1.64 |
| H3 Positional control | 300 | 156 | 121 | 23 | 1.29 |
| H2 Balanced windows | 300 | 151 | 126 | 23 | 1.20 |
| H1 Greedy attacker | 300 | 86 | 214 | 0 | 0.40 |

Every heuristic won all 100 games against the random player. Full tables, including each pairing and a depth study, are in `results/` (CSV and JSON). Run `npm run experiments` to reproduce them.

## Project layout

```
index.html              menus and overlay
src/main.js             renderer, VHS post effect, main loop, menus
src/ai/                 Connect Four rules, minimax, heuristics, AI vs AI batches, Web Worker
src/game/building.js    modular apartment kit (corridor, doors, stairwell, rooms)
src/game/story.js       the five floors, the fourth-floor twist and the endings
src/game/duel.js        3D board and the duel
src/game/ghost.js       the ghosts
src/game/player.js      first-person controls and flashlight
src/game/audio.js       synthesized sound effects
experiments/run.js      AI vs AI experiments from the command line
public/assets/          CC0 models, textures and audio
results/                experiment output
```

## Credits and licences

- 3D models and textures: [Poly Haven](https://polyhaven.com), CC0 (public domain). Models: Mounted Fluorescent Lights, Television 01 and 02, Korean Fire Extinguisher 01, Small Wooden Table 01, Plastic Monobloc Chair 01, School Chair 01, Metal Office Desk, Steel Frame Shelves 02, Cardboard Box 01, Trash Bag, Plastic Crate 01, Ornate Mirror 01, Wall Clock, Alarm Clock 01, Football, Rubber Duck Toy, Power Box 01, Utility Box 01, Exterior Aircon Unit, Wet Floor Sign 01, Street Lamp 01, Vintage Flashlight. Textures: concrete_wall_008, concrete_floor_worn_001, ceiling_interior, plastered_wall_04, worn_concrete_floor, rusty_metal_02, painted_metal_shutter, dark_wooden_planks, tatami_mat. Downloaded from the CC0 mirror at github.com/zuujis-cc0 and resized to 512 px WebP.
- Ambient drones: "Action game / shmup SFX pack", OpenGameArt.org, CC0. All other sounds are synthesized in code. The music box plays "Kagome Kagome", a traditional Japanese children's song.
- Fonts: Noto Serif JP, Noto Sans JP, Special Elite (Google Fonts, SIL Open Font License).
- Engine: three.js (MIT). Build: esbuild (MIT).
- The ghosts, the building, the board and the story were made for this project. All characters and events are fictional.
