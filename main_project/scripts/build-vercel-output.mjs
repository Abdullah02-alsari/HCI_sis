#!/usr/bin/env node
/**
 * Packages the built site and the /api function in Vercel's Build Output API format
 * (https://vercel.com/docs/build-output-api/v3), so /api/* works in production too.
 *
 * Runs after `vite build` (see the "build" script). It only writes output on Vercel
 * (VERCEL=1) or when called with --force, so local builds are unaffected.
 *
 *   .vercel/output/static/        the contents of dist/
 *   .vercel/output/functions/api.func/index.mjs   src/server/vercelFunction.ts, bundled
 *   .vercel/output/config.json    /api/* -> the function, other paths -> files, then index.html
 */
import { build } from 'vite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const force = process.argv.includes('--force');
if (!process.env.VERCEL && !force) {
  console.log('[vercel-output] Skipped (not running on Vercel; pass --force to build it locally).');
  process.exit(0);
}

const distDir = path.join(projectRoot, 'dist');
if (!fs.existsSync(path.join(distDir, 'index.html'))) {
  console.error('[vercel-output] dist/index.html is missing. Run `vite build` first.');
  process.exit(1);
}

// Vercel reads .vercel/output from the project's Root Directory. With the repository-root
// vercel.json (buildCommand "cd main_project && ...") that is the parent folder; with
// Root Directory set to main_project it is this folder. Write to both when unsure.
const targets = [path.join(projectRoot, '.vercel', 'output')];
const parentConfig = path.join(projectRoot, '..', 'vercel.json');
if (fs.existsSync(parentConfig) && fs.readFileSync(parentConfig, 'utf8').includes('main_project')) {
  targets.push(path.join(projectRoot, '..', '.vercel', 'output'));
}

const bundleDir = path.join(projectRoot, 'node_modules', '.tmp', 'vercel-api');
await build({
  configFile: false,
  root: projectRoot,
  logLevel: 'warn',
  publicDir: false,
  build: {
    ssr: 'src/server/vercelFunction.ts',
    outDir: bundleDir,
    emptyOutDir: true,
    minify: false,
    rollupOptions: { output: { format: 'es', entryFileNames: 'index.mjs', chunkFileNames: 'chunks/[name]-[hash].mjs' } },
  },
  ssr: { noExternal: true, target: 'node' },
});

const config = {
  version: 3,
  routes: [
    { src: '^/api(?:/(.*))?$', dest: '/api?__path=$1' },
    { handle: 'filesystem' },
    { src: '/(.*)', dest: '/index.html' },
  ],
};
const functionConfig = {
  runtime: 'nodejs22.x',
  handler: 'index.mjs',
  launcherType: 'Nodejs',
  shouldAddHelpers: false,
  maxDuration: 30,
};

for (const output of targets) {
  fs.rmSync(output, { recursive: true, force: true });
  const funcDir = path.join(output, 'functions', 'api.func');
  fs.mkdirSync(funcDir, { recursive: true });
  fs.cpSync(distDir, path.join(output, 'static'), { recursive: true });
  fs.cpSync(bundleDir, funcDir, { recursive: true });
  fs.writeFileSync(path.join(funcDir, 'package.json'), JSON.stringify({ type: 'module' }, null, 2));
  fs.writeFileSync(path.join(funcDir, '.vc-config.json'), JSON.stringify(functionConfig, null, 2));
  fs.writeFileSync(path.join(output, 'config.json'), JSON.stringify(config, null, 2));
  console.log(`[vercel-output] Wrote ${path.relative(process.cwd(), output) || output}`);
}
