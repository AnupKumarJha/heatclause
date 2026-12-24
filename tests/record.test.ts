// @vitest-environment happy-dom
import { h, render } from 'preact';
import { describe, expect, it } from 'vitest';
import { createEstimator, dayColumns, evaluateDay, RULES, type Setting } from '../src/core/index.ts';
import { Record } from '../src/web/parts/record.tsx';
import { city } from './helpers.ts';

const estimator = await createEstimator();

/** The sheet a case worker would attach, as rows and text. */
function sheet(id: string, date: string, setting: Partial<Setting> = {}) {
  const { place, readings } = city(id);
  const box = document.createElement('div');
  const day = evaluateDay({ place, date, readings, setting, rules: RULES, estimator });
  render(
    h(Record, { day, columns: dayColumns(date, place.zone), column: 9, placeName: id, work: 'Work.' }),
    box,
  );
  const rows = Object.fromEntries(
    [...box.querySelectorAll('tr')].map((r) => [
      r.querySelector('th')?.textContent ?? '',
      [...r.querySelectorAll('td')].map((d) => d.textContent ?? ''),
    ]),
  );
  return { box, rows, text: box.textContent ?? '' };
}

describe('the printed record', () => {
  const doha = sheet('doha', '2026-07-14');
  it('gives the range of WBGT beside the estimate, and what such an estimate was worth', () => {
    const at = (row: string) => Number(doha.rows[row]?.[9]);
    expect(at('WBGT could be as low as °C')).toBeLessThan(at('WBGT °C'));
    expect(at('WBGT could be as high as °C')).toBeGreaterThan(at('WBGT °C'));
    expect(doha.rows.Qatar?.[9]).toBe('M+');
    expect(doha.text).toContain('the meter reached 32 °C in only 246'.replace(' °', '\u00a0°'));
  });
  it('quotes the law of the place in its own language, with a translation', () => {
    const quote = doha.box.querySelector('.home-law [lang="ar"]')?.textContent ?? '';
    expect(quote).toContain('32,1');
    expect(doha.text).toContain('Machine-drafted translation. The original governs.');
  });
  it('gives Oregon’s plans as a choice, each hour with one row of each table', () => {
    const plans = [...doha.box.querySelectorAll('li')].find((l) =>
      /^Oregon: the employer/.test(l.textContent ?? ''),
    );
    const tables = [...(plans?.querySelectorAll('li') ?? [])];
    expect(tables.map((l) => l.querySelector('b')?.textContent)).toEqual([
      'Table 1, if chosen',
      'Table 2, if chosen',
    ]);
    for (const table of tables) {
      const hours = [...table.querySelectorAll('span')].flatMap((row) => {
        const applied = / A ([\d–, ]+)/.exec(row.textContent ?? '')?.[1] ?? '';
        return applied.split(',').flatMap((run) => {
          const [a, b = a] = run.trim().split('–').map(Number);
          return a === undefined || Number.isNaN(a) || !run.trim()
            ? []
            : Array.from({ length: (b as number) - a + 1 }, (_, i) => a + i);
        });
      });
      expect(new Set(hours).size).toBe(hours.length);
      expect(hours.length).toBeGreaterThan(0);
    }
  });
  it('says why a row has no hours, and prints no row that is always empty', () => {
    expect(doha.rows['India, central rules']).toEqual(['no number for this work in the central rules']);
    expect(Object.keys(doha.rows)).not.toContain('Read on a meter');
    expect(doha.box.querySelectorAll('svg text')).toHaveLength(0);
    const patna = sheet('patna', '2024-05-30');
    expect(patna.rows['South Korea']?.[0]).toMatch(/^cannot say: the version read began on 17 July 2025/);
  });
  it('marks Spain as open to doubt, never as applied, whatever the warning', () => {
    const spain = sheet('seville', '2026-08-10', { officialWarning: 'red' }).rows.Spain;
    expect(new Set(spain)).toEqual(new Set(['M']));
  });
});
