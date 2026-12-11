import { describe, expect, it } from 'vitest';

import { visitingPetsFrom } from '../src/visitingPets.js';

describe('visitingPetsFrom', () => {
  it('takes the placed pets of the ground floor layout', () => {
    expect(
      visitingPetsFrom({
        pets: [
          { id: 'a', petType: 0 },
          { id: 'b', petType: 2 },
        ],
      }),
    ).toEqual([
      { id: 'a', petType: 0 },
      { id: 'b', petType: 2 },
    ]);
  });

  it('is empty without a layout or without pets', () => {
    expect(visitingPetsFrom(null)).toEqual([]);
    expect(visitingPetsFrom('x')).toEqual([]);
    expect(visitingPetsFrom({})).toEqual([]);
    expect(visitingPetsFrom({ pets: 'no' })).toEqual([]);
  });

  it('skips bad entries and repeated ids, keeping the good ones', () => {
    expect(
      visitingPetsFrom({
        pets: [
          null,
          { id: '', petType: 0 },
          { id: 'x'.repeat(129), petType: 0 },
          { id: 'neg', petType: -1 },
          { id: 'frac', petType: 1.5 },
          { id: 'ok', petType: 1 },
          { id: 'ok', petType: 0 },
          { id: 'extra', petType: 0, name: 'ignored' },
        ],
      }),
    ).toEqual([
      { id: 'ok', petType: 1 },
      { id: 'extra', petType: 0 },
    ]);
  });

  it('caps a runaway list', () => {
    const pets = Array.from({ length: 40 }, (_, i) => ({ id: `p${i}`, petType: 0 }));
    expect(visitingPetsFrom({ pets })).toHaveLength(16);
  });
});
