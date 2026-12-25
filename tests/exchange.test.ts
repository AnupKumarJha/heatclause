import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

// lib/ is built when the package is installed and before every release.
it.skipIf(!existsSync('lib/known-answers.js'))(
  'offers its proof list as one file that needs nothing else',
  () => {
    const code = readFileSync('lib/known-answers.js', 'utf8');
    expect(code.match(/^\s*(import|export)\b[^;]*\bfrom\s*["'][^."'/]/m)).toBeNull();
    expect(code).toContain('This product includes software produced by UChicago Argonne, LLC');
    expect(code).not.toContain(process.cwd());
    const count = execFileSync(
      process.execPath,
      [
        '-e',
        "import('./lib/known-answers.js').then((m) => console.log(m.groups.flatMap((g) => g.checks).length))",
      ],
      { encoding: 'utf8' },
    );
    expect(Number(count)).toBe(67);
  },
);
