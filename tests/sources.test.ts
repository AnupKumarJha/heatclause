import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { read } from './helpers.ts';

const page = read('data/SOURCES.md');

describe('data/SOURCES.md', () => {
  const files = ['cities', 'proof']
    .flatMap((dir) => readdirSync(new URL(`../data/${dir}`, import.meta.url)).map((f) => `${dir}/${f}`))
    .filter((f) => f !== 'cities/index.json');

  it.each(files)('lists %s with the checksum it has today', (file) => {
    const sha = createHash('sha256')
      .update(readFileSync(new URL(`../data/${file}`, import.meta.url)))
      .digest('hex');
    expect(page).toContain(`| \`${file}\` | \`${sha}\` |`);
  });

  it('lists the address and hash of every text a rule quotes', () => {
    for (const c of JSON.parse(read('data/clauses.json')).clauses as { url: string; sha256: string }[])
      expect(page.includes(`<${c.url}>`) && page.includes(c.sha256), c.url).toBe(true);
  });

  // Publishing the repository publishes its history, so deleting a file we may not pass on is not enough.
  it.skipIf(!existsSync(new URL('../.git', import.meta.url)))('is true of the git history as well', () => {
    const root = fileURLToPath(new URL('..', import.meta.url));
    const added = execFileSync(
      'git',
      ['log', '--no-renames', '--diff-filter=A', '--name-only', '--format=', 'HEAD', '--', 'data'],
      { cwd: root, encoding: 'utf8' },
    );
    const gone = [...new Set(added.split('\n').filter(Boolean))].filter((f) => !existsSync(`${root}${f}`));
    expect(gone, 'removed from data/ but still in earlier commits').toEqual([]);
  });
});
