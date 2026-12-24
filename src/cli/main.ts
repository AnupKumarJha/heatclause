/** Wires the command line to this machine. Built to bin/cli.js, beside the data folder. */
import { readFileSync } from 'node:fs';
import { run } from './run.ts';

process.stdout.on('error', (e: NodeJS.ErrnoException) => {
  // `heatclause rules | head` closes the pipe early, which is not a fault.
  if (e.code === 'EPIPE') process.exit(0);
  throw e;
});

process.exitCode = await run(process.argv.slice(2), {
  out: (line) => process.stdout.write(`${line}\n`),
  err: (line) => process.stderr.write(`${line}\n`),
  readFile: (path) => readFileSync(path),
  city: (id) => JSON.parse(readFileSync(new URL(`../data/cities/${id}.json`, import.meta.url), 'utf8')),
  fetchJson: async (url) => {
    const res = await fetch(url, { signal: AbortSignal.timeout(20_000) });
    return res.json();
  },
  now: () => Date.now(),
});
