import { describe, expect, it, vi } from 'vitest';

import type {
  FarmaciaCompra,
  FarmaciaMed,
  FarmaciaStatus,
  FarmaciaToma,
} from '../../../../core/src/messages.js';
import type { FurnitureInstance, SpriteData } from '../../../../webview-ui/src/office/types.js';

// The catalog isn't loaded in tests: each type answers with its own one-pixel sprite, so a swap shows in the type
vi.mock('../../../../webview-ui/src/office/layout/furnitureCatalog.js', () => ({
  getCatalogEntry: (type: string) => ({ type, sprite: [[type]] }),
}));

import {
  COLOR_AMBAR,
  COLOR_AZUL,
  COLOR_BLANCO_SOMBRA,
  COLOR_GRIS,
  COLOR_ROJO,
  FARMACIA_ANAQUEL_LLENO,
  FARMACIA_ANAQUEL_MEDIO,
  FARMACIA_ANAQUEL_VACIO,
  FARMACIA_CRUZ_GRANDE_OFF,
  FARMACIA_CRUZ_GRANDE_ON,
  FARMACIA_FRASCO,
  FARMACIA_FRASCO_ALERTA,
  FARMACIA_LISTA,
  FARMACIA_MOSTRADOR,
  FARMACIA_PASTILLERO,
  FARMACIA_PLATO,
  FARMACIA_VITRINA,
  LETRERO_TIPO,
  LISTA_MARCAS,
  PASTILLERO_CAJAS,
  PLATO_PASTILLAS,
} from '../../webview/constants.js';
import { applyFarmaciaFurniture, coloresPastillero } from '../../webview/farmaciaFurniture.js';
import { farmaciaStore, isFarmaciaFurniture } from '../../webview/farmaciaStore.js';
import {
  alcanceTexto,
  botonSubir,
  caducidadTexto,
  cuandoTexto,
  estadoTomaTexto,
  fechaCorta,
  filtrarMeds,
  leidaTexto,
  pacientes,
  porSubir,
  quedanTexto,
  repeticionTexto,
  resumenTomas,
} from '../../webview/farmaciaTexto.js';

// Invented data only.
const med = (p: Partial<FarmaciaMed>): FarmaciaMed => ({
  id: 'm-1',
  nombre: 'Omeprazol',
  paciente: 'Casa',
  estante: 'casa',
  mascota: false,
  personal: false,
  caja: false,
  caduca: '08/2027',
  caducidad: 'vigente',
  bajo: false,
  horarios: [],
  tocaHoy: false,
  ...p,
});
const toma = (p: Partial<FarmaciaToma>): FarmaciaToma => ({
  clave: 'k',
  medId: 'm-1',
  nombre: 'Omeprazol',
  paciente: 'Casa',
  estado: 'pendiente',
  ...p,
});
const compra = (p: Partial<FarmaciaCompra>): FarmaciaCompra => ({
  id: 'c-1',
  nombre: 'Curitas',
  motivo: 'aMano',
  comprado: false,
  enLista: false,
  ...p,
});
const status = (
  p: Partial<FarmaciaStatus> = {},
  cuarto: Partial<FarmaciaStatus['cuarto']> = {},
): FarmaciaStatus => ({
  type: 'farmaciaStatus',
  estado: 'ok',
  fuente: 'sembrada',
  hoy: '2026-12-05',
  meds: [],
  tomas: [],
  compras: [],
  avisos: [],
  lista: true,
  ...p,
  cuarto: {
    anaqueles: { dueno: 'lleno', mascotas: 'medio', casa: 'vacio' },
    alerta: false,
    semana: ['completo', 'completo', 'incompleto', 'nada', 'completo', 'completo', 'hoy'],
    porComprar: 0,
    tomaPendiente: false,
    mascotaPendiente: false,
    ...cuarto,
  },
});
const blank = (w: number, h: number, fill = '#111111'): SpriteData =>
  Array.from({ length: h }, () => Array.from({ length: w }, () => fill));
const piece = (type: string, x = 0, sprite: SpriteData = blank(1, 1)): FurnitureInstance =>
  ({ type, sprite, x, y: 0, zY: 0 }) as unknown as FurnitureInstance;

describe('farmacia (page): furniture', () => {
  const sala = () => [
    piece(FARMACIA_ANAQUEL_LLENO, 112),
    piece(FARMACIA_ANAQUEL_LLENO, 48),
    piece(FARMACIA_ANAQUEL_LLENO, 80),
    piece(FARMACIA_FRASCO),
    piece(FARMACIA_CRUZ_GRANDE_ON),
    piece(FARMACIA_VITRINA),
  ];

  it('each shelf, left to right, follows the owner, the pets and the house', () => {
    const out = applyFarmaciaFurniture(sala(), status(), 0);
    const porX = new Map(out.slice(0, 3).map((f) => [f.x, f.type]));
    expect(porX.get(48)).toBe(FARMACIA_ANAQUEL_LLENO);
    expect(porX.get(80)).toBe(FARMACIA_ANAQUEL_MEDIO);
    expect(porX.get(112)).toBe(FARMACIA_ANAQUEL_VACIO);
  });

  it('the jar blinks red only while something expires; the cross is lit while the cabinet is read', () => {
    const alerta = status({}, { alerta: true });
    expect(applyFarmaciaFurniture(sala(), alerta, 0)[3].type).toBe(FARMACIA_FRASCO_ALERTA);
    expect(applyFarmaciaFurniture(sala(), alerta, 0.9)[3].type).toBe(FARMACIA_FRASCO);
    expect(applyFarmaciaFurniture(sala(), status(), 0)[3].type).toBe(FARMACIA_FRASCO);
    expect(applyFarmaciaFurniture(sala(), status(), 0)[4].type).toBe(FARMACIA_CRUZ_GRANDE_ON);
  });

  it('not connected: empty shelves under the sign, the cross off, the jar quiet even with an alert', () => {
    const out = applyFarmaciaFurniture(
      sala(),
      status({ estado: 'sinConectar' }, { alerta: true }),
      0,
    );
    expect(out.slice(0, 3).map((f) => f.type)).toEqual(Array(3).fill(FARMACIA_ANAQUEL_VACIO));
    expect(out[3].type).toBe(FARMACIA_FRASCO);
    expect(out[4].type).toBe(FARMACIA_CRUZ_GRANDE_OFF);
    expect(out[5].type).toBe(FARMACIA_VITRINA);
    expect(out.slice(6).map((f) => f.type)).toEqual([LETRERO_TIPO]);
  });

  it('no sign while the cabinet is read or being read', () => {
    for (const estado of ['ok', 'cargando'] as const)
      expect(applyFarmaciaFurniture(sala(), status({ estado }), 0)).toHaveLength(6);
  });

  it('without a status (a page without the token) nothing changes', () => {
    const s = sala();
    expect(applyFarmaciaFurniture(s, undefined, 0)).toBe(s);
  });

  it('the shopping list gets a red mark per thing to buy, up to five', () => {
    const marcas = (n: number) => {
      const [f] = applyFarmaciaFurniture(
        [piece(FARMACIA_LISTA, 0, blank(16, 32))],
        status({}, { porComprar: n }),
        0,
      );
      return LISTA_MARCAS.map((r) => f.sprite[r.y][r.x]);
    };
    expect(marcas(0)).toEqual(Array(5).fill(COLOR_GRIS));
    expect(marcas(2)).toEqual([COLOR_ROJO, COLOR_ROJO, COLOR_GRIS, COLOR_GRIS, COLOR_GRIS]);
    expect(marcas(9)).toEqual(Array(5).fill(COLOR_ROJO));
  });

  it('the pill box shows the week: done blue, missed red, nothing grey, today amber or blinking while late', () => {
    const semana = status().cuarto.semana;
    expect(coloresPastillero(semana, false, 0)).toEqual([
      COLOR_AZUL,
      COLOR_AZUL,
      COLOR_ROJO,
      COLOR_BLANCO_SOMBRA,
      COLOR_AZUL,
      COLOR_AZUL,
      COLOR_AMBAR,
    ]);
    expect(coloresPastillero(semana, true, 0)[6]).toBe(COLOR_ROJO);
    expect(coloresPastillero(semana, true, 0.7)[6]).toBe(COLOR_AMBAR);
    const [f] = applyFarmaciaFurniture([piece(FARMACIA_PASTILLERO, 0, blank(32, 16))], status(), 0);
    expect(PASTILLERO_CAJAS.map((r) => f.sprite[r.y][r.x])[2]).toBe(COLOR_ROJO);
  });

  it("the pet's bowl has pills only while a pet's intake is pending; the drawing itself is never changed", () => {
    const base = blank(16, 16);
    const [con] = applyFarmaciaFurniture(
      [piece(FARMACIA_PLATO, 0, base)],
      status({}, { mascotaPendiente: true }),
      0,
    );
    const [sin] = applyFarmaciaFurniture([piece(FARMACIA_PLATO, 0, base)], status(), 0);
    expect(PLATO_PASTILLAS.map((p) => con.sprite[p.y][p.x])).toEqual(
      PLATO_PASTILLAS.map((p) => p.color),
    );
    expect(PLATO_PASTILLAS.map((p) => sin.sprite[p.y][p.x])).toEqual(['', '']);
    expect(base[8][5]).toBe('#111111');
  });

  it('the cabinet, shelves and jar open the cabinet; the counter, pill box and bowl the intakes; the list the shopping', () => {
    expect(isFarmaciaFurniture(FARMACIA_VITRINA)).toBe(true);
    expect(isFarmaciaFurniture(`${FARMACIA_ANAQUEL_VACIO}:left`)).toBe(true);
    expect(isFarmaciaFurniture('DOG_BED')).toBe(false);
    expect(isFarmaciaFurniture(undefined)).toBe(false);
    expect(farmaciaStore.tabOf(FARMACIA_FRASCO_ALERTA)).toBe('botiquin');
    expect(farmaciaStore.tabOf(FARMACIA_MOSTRADOR)).toBe('tomas');
    expect(farmaciaStore.tabOf(FARMACIA_PLATO)).toBe('tomas');
    expect(farmaciaStore.tabOf(FARMACIA_LISTA)).toBe('compras');
    farmaciaStore.openFor(FARMACIA_LISTA);
    expect(farmaciaStore.get()).toMatchObject({ open: true, tab: 'compras' });
    farmaciaStore.setSubiendo(true);
    farmaciaStore.setStatus(status());
    expect(farmaciaStore.get().subiendo).toBe(false);
    farmaciaStore.close();
  });
});

describe('farmacia (page): texts', () => {
  it('dates read short and close', () => {
    expect(fechaCorta('2026-12-14')).toBe('14 dic');
    expect(cuandoTexto('2026-12-05', '2026-12-05')).toBe('hoy');
    expect(cuandoTexto('2026-12-06', '2026-12-05')).toBe('mañana');
    expect(cuandoTexto('2027-01-02', '2026-12-05')).toBe('el 2 ene');
  });

  it('what is left keeps its decimals without ".0", and how long it lasts', () => {
    expect(quedanTexto({ cantidad: 4.5, unidad: 'tablets' })).toBe('Quedan 4.5 tabletas');
    expect(quedanTexto({ cantidad: 20, unidad: 'ml' })).not.toContain('.0');
    // With the full box (packageSize)
    expect(quedanTexto({ cantidad: 9, unidad: 'tablets', tamanoCaja: 21 })).toBe(
      'Quedan 9 de 21 tabletas',
    );
    expect(quedanTexto({ cantidad: 4.5, unidad: 'tablets', tamanoCaja: 30 })).toBe(
      'Quedan 4.5 de 30 tabletas',
    );
    expect(quedanTexto({})).toBe('');
    expect(alcanceTexto({ alcanzaDias: 10, alcanzaHasta: '2026-12-14' })).toBe(
      'Alcanza 10 días · hasta el 14 dic',
    );
    expect(alcanceTexto({ alcanzaDias: 1 })).toBe('Alcanza solo para hoy');
    expect(alcanceTexto({ alcanzaDias: 0 })).toBe('Ya no alcanza ni una toma');
    expect(alcanceTexto({})).toBe('');
  });

  it('non-daily reminders say when they come', () => {
    expect(
      repeticionTexto(
        { repeticion: 'cada mes', proxima: '2026-12-12', tocaHoy: false },
        '2026-12-05',
      ),
    ).toBe('cada mes · la próxima el 12 dic');
    expect(repeticionTexto({ repeticion: 'cada semana', tocaHoy: true }, '2026-12-05')).toBe(
      'cada semana · toca hoy',
    );
    expect(repeticionTexto({ tocaHoy: false }, '2026-12-05')).toBe('');
  });

  it('expiry and the filters by patient and expiry', () => {
    const meds = [
      med({ id: 'a', paciente: 'Daniel', estante: 'dueno' }),
      med({
        id: 'b',
        paciente: 'Hunter',
        estante: 'mascotas',
        mascota: true,
        caducidad: 'pronto',
      }),
      med({ id: 'c', paciente: 'Casa', caducidad: 'caducado', caduca: '10/2026' }),
      med({ id: 'd', paciente: 'Sofía', estante: 'casa' }),
      med({ id: 'e', paciente: 'Tango', estante: 'mascotas', mascota: true }),
    ];
    expect(pacientes(meds)).toEqual(['Daniel', 'Sofía', 'Hunter', 'Tango', 'Casa']);
    expect(filtrarMeds(meds, 'Hunter', 'todas').map((m) => m.id)).toEqual(['b']);
    expect(filtrarMeds(meds, null, 'pronto').map((m) => m.id)).toEqual(['b']);
    expect(filtrarMeds(meds, null, 'caducadas').map((m) => m.id)).toEqual(['c']);
    expect(filtrarMeds(meds, 'Daniel', 'caducadas')).toEqual([]);
    expect(caducidadTexto(meds[2])).toBe('Caducó 10/2026');
    expect(caducidadTexto(meds[1])).toBe('Caduca pronto');
  });

  it("today's intakes: who marked it, late, pending", () => {
    const tomas = [
      toma({ clave: '1', hora: '07:00', estado: 'hecha', tomadaA: '07:04', quien: 'Daniel' }),
      toma({ clave: '2', hora: '14:00', estado: 'atrasada' }),
      toma({ clave: '3', hora: '20:00' }),
      toma({ clave: 't:x', estado: 'hecha', tomadaA: '11:20', quien: 'Sofía' }),
    ];
    expect(resumenTomas(tomas)).toEqual({ hechas: 1, total: 3, atrasadas: 1 });
    expect(estadoTomaTexto(tomas[0])).toBe('Hecha a las 07:04 · Daniel');
    expect(estadoTomaTexto(tomas[1])).toBe('Sin marcar · era a las 14:00');
    expect(estadoTomaTexto(tomas[2])).toBe('Pendiente');
  });

  it('the upload button: what is left to upload, and why it cannot', () => {
    const compras = [
      compra({ id: '1' }),
      compra({ id: '2', enLista: true }),
      compra({ id: '3', comprado: true }),
    ];
    expect(porSubir({ compras }).map((c) => c.id)).toEqual(['1']);
    expect(botonSubir({ compras, lista: true, estado: 'ok' }, false)).toEqual({
      texto: 'Subir a la Lista del HQ (1)',
      puede: true,
    });
    expect(botonSubir({ compras, lista: true, estado: 'ok' }, true).puede).toBe(false);
    expect(
      botonSubir({ compras: compras.slice(1), lista: true, estado: 'ok' }, false),
    ).toMatchObject({
      texto: 'Todo está en la Lista del HQ',
      puede: false,
    });
    expect(botonSubir({ compras, lista: false, estado: 'ok' }, false)).toMatchObject({
      puede: false,
      motivo: 'La Lista del HQ no está en esta oficina.',
    });
  });

  it('when it was read', () => {
    const ahora = Date.parse('2026-12-05T15:00:00Z');
    expect(leidaTexto(undefined, ahora)).toBe('');
    expect(leidaTexto('2026-12-05T14:59:45Z', ahora)).toBe('leído hace un momento');
    expect(leidaTexto('2026-12-05T14:48:00Z', ahora)).toBe('leído hace 12 min');
    expect(leidaTexto('2026-12-05T12:00:00Z', ahora)).toBe('leído hace 3 h');
  });
});
