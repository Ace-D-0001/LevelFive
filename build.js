// Builds the game into dist/: node build.js  (or  node build.js --serve  for a local server)
import * as esbuild from 'esbuild';
import { cpSync, mkdirSync, copyFileSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';

const serve = process.argv.includes('--serve');
mkdirSync('dist', { recursive: true });
copyFileSync('index.html', 'dist/index.html');
cpSync('public', 'dist', { recursive: true });
// Pack the .glb models into one script too, for hosts that will not serve .glb.
const models = {};
for (const f of readdirSync('public/assets/models').filter((f) => f.endsWith('.glb')))
  models[f.slice(0, -4)] = readFileSync(`public/assets/models/${f}`).toString('base64');
writeFileSync('dist/assets/models.js', `window.__MODELS=${JSON.stringify(models)};`);
const common = { bundle: true, format: 'iife', target: 'es2020', minify: !serve, sourcemap: serve, logLevel: 'info' };
const ctxs = await Promise.all([
  esbuild.context({ ...common, entryPoints: ['src/main.js'], outfile: 'dist/game.js' }),
  esbuild.context({ ...common, entryPoints: ['src/ai/worker.js'], outfile: 'dist/worker.js' }),
]);
if (serve) {
  await Promise.all(ctxs.map((c) => c.watch()));
  const { port } = await ctxs[0].serve({ servedir: 'dist', port: 8080 });
  console.log(`Level Five running at http://localhost:${port}`);
} else {
  await Promise.all(ctxs.map((c) => c.rebuild()));
  await Promise.all(ctxs.map((c) => c.dispose()));
}
