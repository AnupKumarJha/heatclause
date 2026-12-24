import { describe, expect, it, vi } from 'vitest';
import { createEstimator, evaluateDay, RULES } from '../src/core/index.ts';
import { city } from './helpers.ts';

vi.mock('lwbgt', () => ({ createLWBGT: () => Promise.reject(new Error('WebAssembly is off')) }));

describe('a device that cannot run the heat model', () => {
  it('still answers what air temperature and heat index decide, and says why the rest cannot be said', async () => {
    const patna = city('patna');
    const estimator = await createEstimator();
    expect(estimator.modelAvailable).toBe(false);
    const r = evaluateDay({
      place: patna.place,
      date: '2024-05-30',
      readings: patna.readings,
      rules: RULES,
      estimator,
    });
    const state = (law: string) => r.laws.find((l) => l.law === law)?.hours[13]?.state;
    expect(state('us-ca')).toBe('applied');
    expect(state('qa')).toBe('unknown');
    expect(r.hours[13]?.problems.map((p) => p.code)).toContain('NO_MODEL');
    expect(r.hours[13]?.problems.map((p) => p.code)).not.toContain('MODEL_NOT_CONVERGED');
  });
});
