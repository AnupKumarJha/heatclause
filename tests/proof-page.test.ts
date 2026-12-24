// @vitest-environment happy-dom
import { expect, it, vi } from 'vitest';
import { groups } from '../src/proof/checks.ts';

it('the Proof page writes its totals on the root element when the run ends, for a script to read', async () => {
  document.body.innerHTML = '<div id="app"></div>';
  // Without the pauses that let a visitor watch.
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
  await import('../src/web/proof.tsx');
  expect(document.documentElement.dataset.proof).toBeUndefined();
  document.querySelector<HTMLButtonElement>('button.main')?.click();
  const said = await vi.waitFor(
    () => {
      const text = document.documentElement.dataset.proof;
      if (!text) throw new Error('nothing yet');
      return JSON.parse(text) as Record<string, number>;
    },
    { timeout: 60_000, interval: 100 },
  );
  const n = groups.flatMap((g) => g.checks).length;
  expect(Object.keys(said)).toEqual(['total', 'match', 'differs', 'fail']);
  expect(said).toMatchObject({ total: n, fail: 0 });
  expect((said.match ?? 0) + (said.differs ?? 0)).toBe(n);
  expect(document.querySelector('.tally')?.textContent).toContain(String(said.match));
}, 90_000);
