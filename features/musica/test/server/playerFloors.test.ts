import { describe, expect, it } from 'vitest';

import { layoutHasPlayer, playerFloorsOf } from '../../server/playerFloors.js';

const con = (type: string) => ({ furniture: [{ uid: 'x', type, col: 0, row: 0 }] });

describe('floors with a music player', () => {
  it('knows a turntable or any jukebox in a layout', () => {
    expect(layoutHasPlayer(con('TURNTABLE'))).toBe(true);
    expect(layoutHasPlayer(con('JUKEBOX_RETRO'))).toBe(true);
    expect(layoutHasPlayer(con('ALBUM_FRAME'))).toBe(false);
    expect(layoutHasPlayer(null)).toBe(false);
    expect(layoutHasPlayer({})).toBe(false);
  });

  it('lists them top floor first, the ground floor without a name', () => {
    const floors = [
      { id: 'mando', level: 1, label: 'HQ' },
      { id: 'vacio', level: 2, label: 'Vacío' },
      { id: 'sotano', level: -1, label: 'Sótano' },
    ];
    const layouts: Record<string, Record<string, unknown>> = {
      mando: con('JUKEBOX_CLASSIC'),
      vacio: { furniture: [] },
      sotano: con('TURNTABLE'),
      pb: con('TURNTABLE'),
    };
    expect(playerFloorsOf(floors, (floor) => layouts[floor])).toEqual([
      { floor: 'mando', label: 'HQ' },
      { floor: 'pb', label: '' },
      { floor: 'sotano', label: 'Sótano' },
    ]);
  });
});
