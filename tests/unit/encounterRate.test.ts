import { describe, expect, it } from 'vitest';
import { ENCOUNTER_RATE_SCALE, encounterChance } from '../../src/core/encounter/contentAdapter';

describe('歩いて 出会う 確率', () => {
  it('content の rate の 1.2 倍（1 を こえない）', () => {
    expect(ENCOUNTER_RATE_SCALE).toBe(1.2);
    expect(encounterChance({ rate: 0.25 })).toBeCloseTo(0.3);
    expect(encounterChance({ rate: 0.9 })).toBe(1);
  });
});
