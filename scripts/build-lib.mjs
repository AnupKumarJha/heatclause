// Bundles the library and the command-line tool with esbuild and emits type declarations.
import { execFileSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const quiet = process.argv.includes('--quiet');
let esbuild;
try {
  esbuild = await import('esbuild');
} catch {
  // Installed without dev dependencies: nothing to build, the published package already contains lib/ and bin/.
  process.exit(0);
}
mkdirSync('lib', { recursive: true });
mkdirSync('bin', { recursive: true });
/** `file.csv?raw` means the same here as it does to Vite: the file's text. */
const raw = {
  name: 'raw',
  setup(build) {
    build.onResolve({ filter: /\?raw$/ }, (a) => ({
      // Relative, because esbuild writes this path into the bundle as a comment.
      path: relative(process.cwd(), join(a.resolveDir, a.path.slice(0, -4))),
      namespace: 'raw',
    }));
    build.onLoad({ filter: /.*/, namespace: 'raw' }, (a) => ({
      contents: readFileSync(a.path, 'utf8'),
      loader: 'text',
    }));
  },
};
const shared = {
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  logLevel: quiet ? 'error' : 'info',
  plugins: [raw],
};
await esbuild.build({
  ...shared,
  platform: 'neutral',
  // Whoever imports the library gets the heat model from their own node_modules; the command line carries it.
  external: ['lwbgt'],
  entryPoints: { index: 'src/core/index.ts', proof: 'src/proof/checks.ts', harness: 'src/proof/harness.ts' },
  outdir: 'lib',
});
// The proof list with everything it needs in one file, for Known Answer's Cases page. It carries the heat model, so it
// carries the notices that go with it.
await esbuild.build({
  ...shared,
  platform: 'neutral',
  entryPoints: { 'known-answers': 'src/proof/checks.ts' },
  outdir: 'lib',
  banner: { js: `/*!\n${readFileSync('NOTICE', 'utf8').replaceAll('*/', '* /')}*/` },
});
if (existsSync('src/cli/main.ts')) {
  await esbuild.build({
    ...shared,
    entryPoints: ['src/cli/main.ts'],
    outfile: 'bin/cli.js',
    banner: { js: '#!/usr/bin/env node' },
  });
  chmodSync('bin/cli.js', 0o755);
}
execFileSync('npx', ['tsc', '-p', 'tsconfig.lib.json'], { stdio: 'inherit' });
