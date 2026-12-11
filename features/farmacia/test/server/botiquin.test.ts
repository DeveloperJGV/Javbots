import { describe, expect, it } from 'vitest';

import {
  alcance,
  cantidad,
  estadoCaducidad,
  fraccion,
  numero,
  porTomaTexto,
  proximoDia,
  tocaEl,
  tomasQueQuedan,
} from '../../core/botiquin.js';

const en = (y: number, m: number, d: number, h = 12, min = 0) =>
  new Date(y, m - 1, d, h, min).getTime();

describe('cantidades con decimales', () => {
  it('no agrega ".0" ni corta los decimales', () => {
    expect(numero(4)).toBe('4');
    expect(numero(4.5)).toBe('4.5');
    expect(numero(2.25)).toBe('2.25');
    expect(numero(1 / 3)).toBe('0.33');
    expect(cantidad(4.5, 'tablets')).toBe('4.5 tabletas');
    expect(cantidad(1, 'capsules')).toBe('1 cápsula');
    expect(cantidad(20, 'ml')).toBe('20 ml');
    expect(cantidad(7)).toBe('7');
  });

  it('dice las fracciones como una persona', () => {
    expect(fraccion(0.5)).toBe('½');
    expect(fraccion(1.5)).toBe('1½');
    expect(fraccion(2.25)).toBe('2 1/4');
    expect(fraccion(0.75)).toBe('3/4');
    expect(porTomaTexto(0.5, 'tablets')).toBe('½ tableta');
    expect(porTomaTexto(2, 'drops')).toBe('2 gotas');
  });

  it('cuenta las tomas enteras sin parseInt (2.5 / 0.5 = 5, 1.5 / 0.5 = 3)', () => {
    expect(tomasQueQuedan(2.5, 0.5)).toBe(5);
    expect(tomasQueQuedan(1.5, 0.5)).toBe(3);
    expect(tomasQueQuedan(2.5, null)).toBe(2);
    expect(tomasQueQuedan(0.4, 0.5)).toBe(0);
  });
});

describe('días que alcanza', () => {
  const base = { inTreatment: true, repeatEvery: 1, repeatUnit: 'DAYS', repeatStart: '2026-11-01' };

  it('diario, una vez al día, con la de hoy ya pasada', () => {
    // 4.5 tabletas, 1/2 por toma = 9 tomas; hoy a las 12 ya pasó la de las 07:00 → mañana y 8 días más
    const a = alcance(
      { ...base, quantity: 4.5, amountPerIntake: 0.5, reminderTimes: ['07:00'] },
      en(2026, 12, 5),
    );
    expect(a).toEqual({ tomas: 9, dias: 10, hasta: '2026-12-14' });
  });

  it('dos veces al día con la de la noche aún por venir', () => {
    // 5 tomas: hoy 20:00, luego 2 por día → 6, 7 y 8 de dic
    const a = alcance({ ...base, quantity: 5, reminderTimes: ['08:00', '20:00'] }, en(2026, 12, 5));
    expect(a).toEqual({ tomas: 5, dias: 3, hasta: '2026-12-07' });
  });

  it('semanal cuenta solo los días que suena', () => {
    const a = alcance(
      {
        ...base,
        repeatUnit: 'WEEKS',
        repeatStart: '2026-12-01',
        quantity: 3,
        reminderTimes: ['09:00'],
      },
      en(2026, 12, 5),
    );
    // 8, 15 y 22 de dic
    expect(a?.hasta).toBe('2026-12-22');
  });

  it('sin cantidad, sin horarios o sin tratamiento no hay cuenta', () => {
    expect(
      alcance({ ...base, quantity: null, reminderTimes: ['08:00'] }, en(2026, 12, 5)),
    ).toBeNull();
    expect(alcance({ ...base, quantity: 3, reminderTimes: [] }, en(2026, 12, 5))).toBeNull();
    expect(
      alcance(
        { ...base, inTreatment: false, quantity: 3, reminderTimes: ['08:00'] },
        en(2026, 12, 5),
      ),
    ).toBeNull();
  });

  it('sin nada que alcance una toma', () => {
    expect(
      alcance(
        { ...base, quantity: 0.25, amountPerIntake: 0.5, reminderTimes: ['08:00'] },
        en(2026, 12, 5),
      ),
    ).toEqual({
      tomas: 0,
      dias: 0,
      hasta: null,
    });
  });
});

describe('«toca hoy»', () => {
  it('diario desde el día que se registró', () => {
    const r = { repeatEvery: 1, repeatUnit: 'DAYS', repeatStart: null, createdAt: en(2026, 12, 3) };
    expect(tocaEl(r, '2026-12-02')).toBe(false);
    expect(tocaEl(r, '2026-12-03')).toBe(true);
    expect(tocaEl(r, '2026-12-25')).toBe(true);
  });

  it('cada 3 días', () => {
    const r = { repeatEvery: 3, repeatUnit: 'DAYS', repeatStart: '2026-12-01' };
    expect(['2026-12-01', '2026-12-04', '2026-12-07'].every((d) => tocaEl(r, d))).toBe(true);
    expect(tocaEl(r, '2026-12-05')).toBe(false);
  });

  it('semanal y cada 2 semanas', () => {
    const r = { repeatEvery: 1, repeatUnit: 'WEEKS', repeatStart: '2026-12-01' };
    expect(tocaEl(r, '2026-12-08')).toBe(true);
    expect(tocaEl(r, '2026-12-09')).toBe(false);
    const r2 = { ...r, repeatEvery: 2 };
    expect(tocaEl(r2, '2026-12-08')).toBe(false);
    expect(tocaEl(r2, '2026-12-15')).toBe(true);
    expect(proximoDia(r2, '2026-12-05')).toBe('2026-12-15');
  });

  it('mensual, y el 31 cae en el último día de los meses cortos', () => {
    const r = { repeatEvery: 1, repeatUnit: 'MONTHS', repeatStart: '2026-01-31' };
    expect(tocaEl(r, '2026-01-31')).toBe(true);
    expect(tocaEl(r, '2026-02-28')).toBe(true);
    expect(tocaEl(r, '2026-02-27')).toBe(false);
    expect(tocaEl(r, '2026-04-30')).toBe(true);
    expect(tocaEl(r, '2026-05-31')).toBe(true);
    expect(tocaEl(r, '2026-05-30')).toBe(false);
    const cada3 = { repeatEvery: 3, repeatUnit: 'MONTHS', repeatStart: '2026-10-12' };
    expect(tocaEl(cada3, '2026-11-12')).toBe(false);
    expect(tocaEl(cada3, '2027-01-12')).toBe(true);
  });

  it('antes del inicio nunca suena', () => {
    expect(
      tocaEl({ repeatEvery: 1, repeatUnit: 'MONTHS', repeatStart: '2026-12-10' }, '2026-11-10'),
    ).toBe(false);
  });
});

describe('caducidad', () => {
  it('antes de este mes caducado; pronto en los últimos 90 días antes del fin de su mes; después vigente', () => {
    const ahora = en(2026, 12, 5);
    expect(estadoCaducidad(2026, 11, ahora)).toBe('caducado');
    expect(estadoCaducidad(2026, 12, ahora)).toBe('pronto');
    expect(estadoCaducidad(2027, 1, ahora)).toBe('pronto');
    // The end of February is 85 days away; the end of March, 116
    expect(estadoCaducidad(2027, 2, ahora)).toBe('pronto');
    expect(estadoCaducidad(2027, 3, ahora)).toBe('vigente');
    // Exactly 90 days before the end of its month counts; 91 does not (31 mar 2027)
    expect(estadoCaducidad(2027, 3, en(2026, 12, 31))).toBe('pronto');
    expect(estadoCaducidad(2027, 3, en(2026, 12, 30))).toBe('vigente');
  });
});
