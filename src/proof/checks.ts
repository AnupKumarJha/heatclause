/**
 * Every ground-truth check. The test suite, `npm run proof` and the Proof page all run exactly this list: what the
 * texts and the reference programs publish on one side, what this library answers on the other.
 */
import type { Group } from './harness.ts';
import { lawGroups } from './laws.ts';
import { scienceGroups } from './science.ts';

export const groups: Group[] = [...lawGroups, ...scienceGroups];
