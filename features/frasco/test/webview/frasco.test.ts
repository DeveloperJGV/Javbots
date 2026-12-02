import { describe, expect, it } from 'vitest';

import type {
  FrascoAviso,
  FrascoCita,
  FrascoIdea,
  FrascoRecuerdo,
  FrascoStatus,
} from '../../../../core/src/messages.js';
import type { FurnitureInstance, SpriteData } from '../../../../webview-ui/src/office/types.js';
import {
  CORCHO_SLOTS,
  CUENTA_FONT,
  CUENTA_ROWS,
  CUENTA_SCREEN,
  CUENTA_ZONE_W,
  CUENTA_ZONE_X,
  FRASCO_CORCHO,
  FRASCO_CUENTA,
  FRASCO_JAR_BRILLA,
  FRASCO_JAR_LLENO,
  FRASCO_JAR_MEDIO,
  FRASCO_JAR_VACIO,
  POLAROID_BORDER,
  POLAROID_FOTO,
  POLAROID_FRAME,
} from '../../webview/constants.js';
import {
  applyFrascoFurniture,
  corchoSprite,
  cuentaSprite,
  cuentaText,
  jarTypeFor,
  polaroidColor,
} from '../../webview/frascoFurniture.js';
import { frascoStore, isFrascoFurniture, isFrascoJar } from '../../webview/frascoStore.js';
import {
  avisosOrdenados,
  citaDeIdea,
  citasOrdenadas,
  diasHasta,
  estrellasTexto,
  fechaCorta,
  filtrarIdeas,
  fotoDeRespuesta,
  fotoUrl,
  ideaNueva,
  nuevoId,
  pasarCita,
  previewDe,
  problemaFoto,
  proximaCitaFrase,
  proximaFechaFrase,
  puedeCrearSalida,
  recuerdosDelCorcho,
} from '../../webview/frascoText.js';

// Invented data only.
const idea = (p: Partial<FrascoIdea>): FrascoIdea => ({
  id: 'i-1',
  titulo: 'Picnic en un parque',
  origen: 'manual',
  llego: '2026-11-01',
  esCita: 'si',
  estado: 'vigente',
  ...p,
});
const cita = (p: Partial<FrascoCita>): FrascoCita => ({
  id: 'c-1',
  titulo: 'Cena de prueba',
  estado: 'propuesta',
  pasos: {},
  ...p,
});
const recuerdo = (p: Partial<FrascoRecuerdo>): FrascoRecuerdo => ({
  id: 'r-1',
  fecha: '2026-11-01',
  pie: 'Prueba',
  ...p,
});
const status = (p: Partial<FrascoStatus> = {}): FrascoStatus => ({
  type: 'frascoStatus',
  data: {
    ajustes: {
      calendarioCitas: 'Ejemplo',
      calendariosFechas: ['Ejemplo'],
      prefijoCita: 'Salida:',
      horaAvisos: '13:00',
      zonaHoraria: 'America/Mexico_City',
      diasEntreCitas: 14,
      diaCita: 5,
      diasAntesFecha: [14, 3, 1],
    },
    ideas: [],
    citas: [],
    fechas: [],
    recuerdos: [],
    avisos: [],
    pasadas: [],
  },
  hoy: '2026-12-02',
  frasco: 'medio',
  brilla: false,
  google: { conectado: true },
  ...p,
});
const blank = (w: number, h: number, fill = ''): SpriteData =>
  Array.from({ length: h }, () => Array.from({ length: w }, () => fill));
const piece = (type: string, sprite: SpriteData): FurnitureInstance =>
  ({ type, sprite, x: 0, y: 0, zY: 0 }) as unknown as FurnitureInstance;

describe('frasco (page): furniture', () => {
  it('the jar shows how full it is, and glows in slow turns while a reminder is unseen', () => {
    expect(jarTypeFor(status({ frasco: 'lleno' }), 0)).toBe(FRASCO_JAR_LLENO);
    expect(jarTypeFor(status({ frasco: 'medio' }), 0)).toBe(FRASCO_JAR_MEDIO);
    expect(jarTypeFor(status({ frasco: 'vacio' }), 0)).toBe(FRASCO_JAR_VACIO);
    const glowing = status({ frasco: 'medio', brilla: true });
    expect(jarTypeFor(glowing, 0)).toBe(FRASCO_JAR_BRILLA);
    expect(jarTypeFor(glowing, 1.9)).toBe(FRASCO_JAR_BRILLA);
    expect(jarTypeFor(glowing, 2.1)).toBe(FRASCO_JAR_MEDIO);
    expect(jarTypeFor(glowing, 4.1)).toBe(FRASCO_JAR_BRILLA);
  });

  it('only the jar, the cork board and the countdown open the panel', () => {
    expect(isFrascoFurniture(FRASCO_JAR_VACIO)).toBe(true);
    expect(isFrascoFurniture(`${FRASCO_CORCHO}:left`)).toBe(true);
    expect(isFrascoFurniture(FRASCO_CUENTA)).toBe(true);
    expect(isFrascoFurniture('FRASCO_SOFA')).toBe(false);
    expect(isFrascoFurniture(undefined)).toBe(false);
    expect(isFrascoJar(FRASCO_JAR_BRILLA)).toBe(true);
    expect(isFrascoJar(FRASCO_CORCHO)).toBe(false);
  });

  // Colors for the blank test sprites: any of the page's own, as long as the painting under test doesn't use it
  const CORK = CUENTA_SCREEN;
  const OTHER = POLAROID_FRAME;

  it('pins a fresh polaroid for each memory with a photo, newest first; without a photo it stays as drawn', () => {
    const base = blank(32, 32, CORK);
    const out = corchoSprite(base, [
      recuerdo({ id: 'r-viejo', fecha: '2026-01-01', foto: 'a.jpg' }),
      recuerdo({ id: 'r-nuevo', fecha: '2026-11-20', foto: null }),
    ]);
    expect(out).not.toBe(base);
    expect(base[CORCHO_SLOTS[1].y][CORCHO_SLOTS[1].x]).toBe(CORK);
    const [s0, s1, s2] = CORCHO_SLOTS;
    // The newest has no photo: its polaroid is the drawn one (with the "no photo" heart)
    expect(out[s0.y][s0.x]).toBe(CORK);
    expect(out[s0.y + 3][s0.x + 3]).toBe(CORK);
    // The older one has a photo: border, cream card and its own warm color inside
    expect(out[s1.y][s1.x]).toBe(POLAROID_BORDER);
    expect(out[s1.y + s1.h - 1][s1.x + s1.w - 1]).toBe(POLAROID_BORDER);
    expect(out[s1.y + s1.h - 2][s1.x + 1]).toBe(POLAROID_FRAME);
    const foto = { x: s1.x + POLAROID_FOTO.x, y: s1.y + POLAROID_FOTO.y };
    expect(out[foto.y][foto.x]).toBe(polaroidColor('r-viejo'));
    expect(out[foto.y + POLAROID_FOTO.h - 1][foto.x + POLAROID_FOTO.w - 1]).toBe(
      polaroidColor('r-viejo'),
    );
    expect(out[foto.y + POLAROID_FOTO.h][foto.x]).toBe(POLAROID_FRAME);
    // A third slot stays as drawn
    expect(out[s2.y][s2.x]).toBe(CORK);
    // Same set → same sprite (cached); no photos at all → the drawn board
    expect(
      corchoSprite(base, [
        recuerdo({ id: 'r-nuevo', fecha: '2026-11-20' }),
        recuerdo({ id: 'r-viejo', fecha: '2026-01-01', foto: 'a.jpg' }),
      ]),
    ).toBe(out);
    expect(corchoSprite(base, [])).toBe(base);
    expect(corchoSprite(base, [recuerdo({ id: 'r-sin', fecha: '2026-11-20' })])).toBe(base);
  });

  it('a polaroid keeps the same color for the same memory', () => {
    expect(polaroidColor('r-abc')).toBe(polaroidColor('r-abc'));
  });

  it('the countdown writes the days right-aligned in the 4x7 font, "--" without a date, 999 at most', () => {
    expect(cuentaText(5)).toBe('5');
    expect(cuentaText(42)).toBe('42');
    expect(cuentaText(1234)).toBe('999');
    expect(cuentaText(undefined)).toBe('--');
    expect(cuentaText(-1)).toBe('--');

    const base = blank(32, 32, OTHER);
    const out = cuentaSprite(base, '7', '--');
    const [top, bottom] = CUENTA_ROWS;
    const right = CUENTA_ZONE_X + CUENTA_ZONE_W; // one past the last digit column (x=26)
    // "7" alone ends at the right edge: its top line is lit, the zone left of it is screen
    const seven = CUENTA_FONT['7'];
    for (let dx = 0; dx < 4; dx++)
      expect(out[top.y][right - 4 + dx]).toBe(seven[0][dx] === '1' ? top.color : CUENTA_SCREEN);
    expect(out[top.y][CUENTA_ZONE_X]).toBe(CUENTA_SCREEN);
    // The icons left of the zone are not touched
    expect(out[top.y][CUENTA_ZONE_X - 1]).toBe(OTHER);
    // "--": two 4x1 bars 3 px below the row's top, 1 px apart, in the second row's color
    expect(out[bottom.y + 3][right - 1]).toBe(bottom.color);
    expect(out[bottom.y + 3][right - 5]).toBe(CUENTA_SCREEN);
    expect(out[bottom.y + 3][right - 6]).toBe(bottom.color);
    expect(out[bottom.y][right - 1]).toBe(CUENTA_SCREEN);
    // Three digits fill the zone from x=13
    const full = cuentaSprite(base, '888', '--');
    expect(full[top.y][CUENTA_ZONE_X + 1]).toBe(top.color);
    expect(full[top.y][CUENTA_ZONE_X]).toBe(CUENTA_SCREEN);
  });

  it('applies everything from the status, and leaves the room as drawn without one', () => {
    const pieces = [
      piece(FRASCO_JAR_LLENO, blank(16, 32, CORK)),
      piece(FRASCO_CUENTA, blank(32, 32, OTHER)),
      piece('FRASCO_SOFA', blank(32, 32, POLAROID_BORDER)),
    ];
    expect(applyFrascoFurniture(pieces, undefined, 0)).toBe(pieces);
    const out = applyFrascoFurniture(
      pieces,
      status({ frasco: 'lleno', proximaCita: { titulo: 'x', fecha: '2026-12-05', dias: 3 } }),
      0,
    );
    expect(out[0]).toBe(pieces[0]); // already the right look
    expect(out[1].sprite).not.toBe(pieces[1].sprite);
    expect(out[2]).toBe(pieces[2]);
    // A jar whose look has no sprite loaded yet stays as it is
    const empty = applyFrascoFurniture(pieces, status({ frasco: 'vacio' }), 0);
    expect(empty[0]).toBe(pieces[0]);
  });
});

describe('frasco (page): panel', () => {
  const ideas = [
    idea({ id: 'a', llego: '2026-11-01' }),
    idea({ id: 'b', llego: '2026-11-20' }),
    idea({ id: 'c', esCita: 'revisar' }),
    idea({ id: 'd', estado: 'archivada' }),
    idea({ id: 'e', estado: 'usada' }),
    idea({ id: 'f', esCita: 'no' }),
  ];

  it('filters the ideas: live (decided), to review, put away', () => {
    expect(filtrarIdeas(ideas, 'vigentes').map((i) => i.id)).toEqual(['b', 'a', 'f']);
    expect(filtrarIdeas(ideas, 'revisar').map((i) => i.id)).toEqual(['c']);
    expect(
      filtrarIdeas(ideas, 'archivadas')
        .map((i) => i.id)
        .sort(),
    ).toEqual(['d', 'e']);
  });

  it('an idea by hand goes straight into the jar; a slip becomes a proposed date', () => {
    const i = ideaNueva(
      { titulo: '  Helado en la plaza ' },
      '2026-12-02',
      '2026-12-02T10:00:00Z',
      'i-x',
    );
    expect(i).toMatchObject({
      id: 'i-x',
      titulo: 'Helado en la plaza',
      origen: 'manual',
      esCita: 'si',
      estado: 'vigente',
      llego: '2026-12-02',
    });
    const c = citaDeIdea(idea({ id: 'i-7', lugar: 'una plaza' }), '2026-12-02T10:00:00Z', 'c-x');
    expect(c).toMatchObject({
      id: 'c-x',
      ideaId: 'i-7',
      estado: 'propuesta',
      lugar: 'una plaza',
      eventoId: null,
      pasos: { propuesta: '2026-12-02T10:00:00Z' },
    });
  });

  it('moves a date along and notes when each step happened', () => {
    const c = pasarCita(cita({ pasos: { propuesta: 'T0' } }), 'aprobada', 'T1', {
      fecha: '2026-12-05',
    });
    expect(c.estado).toBe('aprobada');
    expect(c.fecha).toBe('2026-12-05');
    expect(c.pasos).toEqual({ propuesta: 'T0', aprobada: 'T1' });
  });

  it('only asks for the calendar event of an approved date with a day and no event yet', () => {
    expect(puedeCrearSalida(cita({ estado: 'aprobada', fecha: '2026-12-05' }))).toBe(true);
    expect(puedeCrearSalida(cita({ estado: 'aprobada' }))).toBe(false);
    expect(puedeCrearSalida(cita({ estado: 'propuesta', fecha: '2026-12-05' }))).toBe(false);
    expect(
      puedeCrearSalida(cita({ estado: 'aprobada', fecha: '2026-12-05', eventoId: 'ev-1' })),
    ).toBe(false);
    const p = { citaId: 'c-1', calendario: 'Ejemplo', texto: 'Salida: Cena', fecha: '2026-12-05' };
    expect(previewDe(p, 'c-1')).toBe(p);
    expect(previewDe(p, 'c-2')).toBeUndefined();
    expect(previewDe(undefined, 'c-1')).toBeUndefined();
  });

  it('orders the dates: approved, proposed, done, rated, cancelled', () => {
    const order = citasOrdenadas([
      cita({ id: 'x', estado: 'cancelada' }),
      cita({ id: 'h', estado: 'hecha' }),
      cita({ id: 'p', estado: 'propuesta' }),
      cita({ id: 'a', estado: 'aprobada' }),
      cita({ id: 'k', estado: 'calificada' }),
    ]).map((c) => c.id);
    expect(order).toEqual(['a', 'p', 'h', 'k', 'x']);
  });

  it('says the next date and special day in words', () => {
    expect(proximaCitaFrase(undefined)).toBe('Sin cita en puerta');
    expect(proximaCitaFrase({ titulo: 'Cena', fecha: '2026-12-05', dias: 3 })).toBe(
      'Próxima cita en 3 días',
    );
    expect(proximaCitaFrase({ titulo: 'Cena', fecha: '2026-12-03', dias: 1 })).toBe(
      'Próxima cita mañana',
    );
    expect(proximaCitaFrase({ titulo: 'Cena', fecha: '2026-12-02', dias: 0 })).toBe(
      'Cita hoy: Cena',
    );
    expect(proximaFechaFrase({ titulo: 'Aniversario', fecha: '2027-03-14', dias: 102 })).toBe(
      'Aniversario en 102 días',
    );
    expect(proximaFechaFrase(undefined)).toBeNull();
  });

  it('counts the days to the next time a special day comes', () => {
    expect(diasHasta({ fecha: '2020-12-05', repite: 'anual' }, '2026-12-02')).toBe(3);
    expect(diasHasta({ fecha: '2020-12-01', repite: 'anual' }, '2026-12-02')).toBe(364);
    expect(diasHasta({ fecha: '2020-01-10', repite: 'mensual' }, '2026-12-02')).toBe(8);
    expect(diasHasta({ fecha: '2020-01-01', repite: 'mensual' }, '2026-12-02')).toBe(30);
    expect(diasHasta({ fecha: '2026-12-02', repite: 'no' }, '2026-12-02')).toBe(0);
    expect(diasHasta({ fecha: '2026-11-02', repite: 'no' }, '2026-12-02')).toBeNull();
    expect(diasHasta({ fecha: 'mal', repite: 'no' }, '2026-12-02')).toBeNull();
  });

  it('short dates, stars and reminders', () => {
    expect(fechaCorta('2026-12-05')).toBe('5 dic');
    expect(fechaCorta('2027-01-09', '2026')).toBe('9 ene 2027');
    expect(fechaCorta('2026-12-04T13:00:00-06:00', '2026')).toBe('4 dic');
    expect(estrellasTexto(3)).toBe('★★★☆☆');
    expect(estrellasTexto(null)).toBe('☆☆☆☆☆');
    const avisos: FrascoAviso[] = [
      { id: 'a', tipo: 'resumen', cuando: '2026-11-30T13:00:00Z', texto: 'x', visto: 'T' },
      { id: 'b', tipo: 'cita', cuando: '2026-11-28T13:00:00Z', texto: 'y', visto: null },
      { id: 'c', tipo: 'fecha', cuando: '2026-12-01T13:00:00Z', texto: 'z' },
    ];
    expect(avisosOrdenados(avisos).map((a) => a.id)).toEqual(['c', 'b', 'a']);
    expect(
      recuerdosDelCorcho(
        [recuerdo({ id: 'v', fecha: '2026-01-01' }), recuerdo({ id: 'n', fecha: '2026-06-01' })],
        1,
      ).map((r) => r.id),
    ).toEqual(['n']);
  });

  it('photos: address with the token, checks before uploading, the stored name from the answer', () => {
    expect(fotoUrl('c 1.jpg', 'tok')).toBe('/api/frasco/fotos/c%201.jpg?token=tok');
    expect(fotoUrl('c.jpg', null)).toBe('/api/frasco/fotos/c.jpg');
    expect(problemaFoto({ type: 'image/jpeg', size: 1000 })).toBeNull();
    expect(problemaFoto({ type: 'image/gif', size: 1000 })).toMatch(/JPG/);
    expect(problemaFoto({ type: 'image/png', size: 50 * 1024 * 1024 })).toMatch(/MB/);
    expect(fotoDeRespuesta({ foto: 'r-1.jpg' })).toBe('r-1.jpg');
    expect(fotoDeRespuesta({ nombre: 'r-2.png' })).toBe('r-2.png');
    expect(fotoDeRespuesta({ ok: true })).toBeNull();
    expect(fotoDeRespuesta(null)).toBeNull();
  });

  it('new ids carry their prefix and differ', () => {
    expect(nuevoId('c', 1000, 0.5)).toMatch(/^c-/);
    expect(nuevoId('c', 1000, 0.1)).not.toBe(nuevoId('c', 1000, 0.9));
  });
});

describe('frasco (page): store', () => {
  it('shows a slip only when this page asked for one', () => {
    frascoStore.close();
    // A slip nobody here asked for is ignored
    frascoStore.setStatus(status({ papelito: 'i-1' }));
    expect(frascoStore.get().papelito).toBeUndefined();
    // Asked for: the answer shows, once
    frascoStore.pedirPapelito();
    frascoStore.setStatus(status({}));
    expect(frascoStore.get().papelito).toBeUndefined();
    frascoStore.setStatus(status({ papelito: 'i-2' }));
    expect(frascoStore.get().papelito).toBe('i-2');
    frascoStore.clearPapelito();
    frascoStore.setStatus(status({ papelito: 'i-3' }));
    expect(frascoStore.get().papelito).toBeUndefined();
    // An error ends the wait
    frascoStore.pedirPapelito();
    frascoStore.setStatus(status({ error: 'No hay papelitos.' }));
    frascoStore.setStatus(status({ papelito: 'i-4' }));
    expect(frascoStore.get().papelito).toBeUndefined();
    frascoStore.close();
  });
});
