import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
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
});
