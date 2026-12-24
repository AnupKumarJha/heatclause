import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  checkDraft,
  DEFAULT_DRAFT,
  type DraftLine,
  decodeDraft,
  draftRule,
  draftSentence,
  encodeDraft,
  validateRule,
} from '../src/core/index.ts';

const monthDay = fc
  .date({ min: new Date('2024-01-01T00:00Z'), max: new Date('2024-12-31T00:00Z'), noInvalidDate: true })
  .map((d) => d.toISOString().slice(5, 10));
const time = fc.integer({ min: 0, max: 24 }).map((h) => `${String(h).padStart(2, '0')}:00`);
const line: fc.Arbitrary<DraftLine> = fc
  .record({
    kind: fc.constantFrom<Pick<DraftLine, 'measure' | 'unit'>>(
      { measure: 'wbgt_c', unit: 'C' },
      { measure: 'wbgt_c', unit: 'F' },
      { measure: 'air_c', unit: 'C' },
      { measure: 'heat_index_f', unit: 'F' },
      { measure: 'kma_apparent_c', unit: 'C' },
    ),
    op: fc.constantFrom<DraftLine['op']>('gt', 'gte'),
    value: fc.integer({ min: 330, max: 490 }).map((x) => x / 10),
    clock: fc.record({ from: time, to: time }),
    season: fc.record({ from: monthDay, to: monthDay }),
    duty: fc.oneof(
      fc.constantFrom<DraftLine['duty']>({ kind: 'stop' }, { kind: 'shade' }, { kind: 'water' }),
      fc.record({
        kind: fc.constant('rest' as const),
        minutes: fc.integer({ min: 5, max: 60 }),
        everyMinutes: fc.constantFrom<60 | 120>(60, 120),
      }),
    ),
  })
  .map(({ kind, ...rest }) => ({ ...kind, ...rest }))
  .filter((d) => d.clock.from !== d.clock.to);

describe('the missing line', () => {
  it('reads as a sentence', () => {
    expect(draftSentence(DEFAULT_DRAFT)).toEqual({
      en: "When WBGT reaches 32 °C, at any hour, between 1 March and 31 July, the employer shall give 15 minutes' rest every hour.",
      hi: '1 मार्च से 31 जुलाई के बीच, किसी भी घंटे, जब WBGT 32 °C तक पहुँचे, तो नियोक्ता हर घंटे में 15 मिनट आराम देगा।',
    });
  });
  it('survives the trip through a web address, and always makes a valid rule marked as a draft', () => {
    fc.assert(
      fc.property(line, (d) => {
        expect(decodeDraft(encodeDraft(d))).toEqual(d);
        expect(encodeURIComponent(encodeDraft(d))).toBe(encodeDraft(d));
        const rule = JSON.parse(JSON.stringify(draftRule(d)));
        expect(validateRule(rule)).toMatchObject({ ok: true });
        expect(rule).toMatchObject({ kind: 'draft', authority: 'Drafted by a visitor to HeatClause' });
      }),
    );
  });
  it('refuses anything else in the address', () => {
    const good = encodeDraft(DEFAULT_DRAFT);
    expect(decodeDraft(good)).toEqual(DEFAULT_DRAFT);
    for (const bad of [
      '',
      'x',
      `${good}-stop`,
      good.replace('32C', '99C'),
      good.replace('15x60', '75x60'),
      good.replace('0731', '0231'),
      good.replace('2400', '2500'),
      good.replace('32C', '32<b>'),
    ])
      expect(decodeDraft(bad), bad).toBeNull();
  });
  it('says what is wrong with a line', () => {
    expect(checkDraft({ ...DEFAULT_DRAFT, value: 70 })[0]?.en).toBe('Choose a limit from -10 to 50 °C.');
    expect(checkDraft({ ...DEFAULT_DRAFT, value: Number.NaN })).toHaveLength(1);
    expect(checkDraft({ ...DEFAULT_DRAFT, measure: 'heat_index_f' })[0]?.en).toMatch(/do not go together/);
    expect(() => draftRule({ ...DEFAULT_DRAFT, clock: { from: '10:00', to: '10:00' } })).toThrow(
      /must differ/,
    );
  });
});
