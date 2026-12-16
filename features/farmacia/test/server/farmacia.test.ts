import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { describe, expect, it, vi } from 'vitest';

import type { FarmaciaStatus } from '../../../../core/src/messages.js';
import type { FeatureClient } from '../../../../server/src/serverFeature.js';
import { armarBotiquin, type Lectura } from '../../server/farmaciaDatos.js';
import { createFarmaciaFeature, type ListaHQ } from '../../server/farmaciaFeature.js';
import {
  conAjusteDeEjemplo,
  crearFuenteEmulador,
  crearFuenteSembrada,
  type Doc,
  fuenteDelEntorno,
  type FuenteFarmacia,
} from '../../server/fuentes.js';
import { coleccionesDe, DEMO, firestoreFalso, sembrarEmulador } from './semilla.js';

/** 5-dic-2026 a las 15:00 (hora local): la vitamina de las 14:00 ya va tarde. */
const AHORA = new Date(2026, 11, 5, 15, 0).getTime();
const now = () => AHORA;

/** Everything that belongs to another member (Lucía) and is personal: none of it may ever get out. */
const AJENO = [
  'Cajita Secreta',
  'Pastilla Oculta',
  'med-lucia',
  'uid-lucia',
  'uid-mateo',
  'DEMO1234',
];

const NOMBRES = {
  demo: 'PIXEL_AGENTS_FARMACIA_DEMO',
  emulador: 'FIRESTORE_EMULATOR_HOST',
  hogar: 'PHARMAVIBE_HOUSEHOLD_ID',
  dueno: 'PHARMAVIBE_OWNER_UID',
  proyecto: 'GCLOUD_PROJECT',
  proyectoPorDefecto: 'demo-pharmavibe',
};

function cliente(privileged = true) {
  const enviados: Record<string, unknown>[] = [];
  const c: FeatureClient = { privileged, send: (m) => enviados.push(m) };
  return { c, enviados };
}

async function leidaCon(fuente: FuenteFarmacia, lista?: ListaHQ) {
  const f = createFarmaciaFeature({
    fuente,
    now,
    timers: false,
    ...(lista ? { lista: () => lista } : {}),
  });
  await f.leer();
  return f;
}

const sembrada = () => crearFuenteSembrada({ archivo: DEMO, now });

function listaFalsa() {
  const tareas: { titulo: string; texto: string; marca: { o: string } }[] = [];
  const lista: ListaHQ = {
    subir: vi.fn(async (s) => {
      if (
        tareas.some(
          (t) => t.marca.o === s.origen && t.titulo.toLowerCase() === s.titulo.toLowerCase(),
        )
      )
        return 'yaEstaba';
      tareas.push({ titulo: s.titulo, texto: s.texto, marca: { o: s.origen } });
      return 'creada';
    }),
    tareas: () => tareas,
    estado: () => ({}),
  };
  return { lista, tareas };
}

describe('lo personal de otro miembro nunca sale', () => {
  it('ni la caja de su PERSONAL_BOX ni su PERSONAL_HIDDEN aparecen en ninguna salida', async () => {
    const f = await leidaCon(sembrada(), listaFalsa().lista);
    const { c, enviados } = cliente();
    f.connect?.(c);
    f.handleClientMessage?.({ type: 'webviewReady' }, c);
    await f.subirCompras();
    const salidas = JSON.stringify([f.status(), f.avisosHQ(), f.connections?.(), enviados]);
    for (const x of AJENO) expect(salidas).not.toContain(x);
    // And what is shared or Mateo's own does get out
    expect(salidas).toContain('Levotiroxina');
    expect(salidas).toContain('Losartán');
    expect(salidas).toContain('Vitamina D3');
  });

  it('lo que sube a la Lista del HQ tampoco lo lleva', async () => {
    const { lista, tareas } = listaFalsa();
    const f = await leidaCon(sembrada(), lista);
    await f.subirCompras();
    const subido = JSON.stringify(tareas);
    for (const x of AJENO) expect(subido).not.toContain(x);
    expect(subido).toContain('Comprar Levotiroxina 100 mcg');
  });

  it('el filtro aguanta aunque la fuente traiga lo ajeno (segunda barrera)', () => {
    const ajeno = (id: string, visibility: string, extra: Record<string, unknown> = {}): Doc => ({
      id,
      name: `Ajeno ${id}`,
      visibility,
      ownerUid: 'otro',
      patientCategory: 'HUMAN',
      expiryYear: 2030,
      expiryMonth: 1,
      inTreatment: true,
      reminderTimes: ['10:00'],
      ...extra,
    });
    const l: Lectura = {
      dueno: 'yo',
      medsHogar: [ajeno('a1', 'PERSONAL_BOX'), ajeno('a2', 'PERSONAL_HIDDEN'), ajeno('a3', 'RARO')],
      medsPropios: [ajeno('a4', 'PERSONAL_HIDDEN')],
      tomasHogar: [{ id: 't1', medicationId: 'a1', takenAt: AHORA - 1000, takenByName: 'Otro' }],
      tomasPropias: [],
      comprasHogar: [
        {
          id: 'auto-a1',
          name: 'Ajeno a1',
          source: 'AUTO',
          reason: 'LOW_STOCK',
          medicationId: 'a1',
        },
      ],
      comprasPropias: [],
      miembros: [],
    };
    const b = armarBotiquin(l, AHORA);
    expect(JSON.stringify(b)).not.toContain('Ajeno');
    expect(b.meds).toHaveLength(0);
    expect(b.tomas).toHaveLength(0);
    expect(b.compras).toHaveLength(0);
  });

  it('sin dueño configurado solo sale lo compartido', async () => {
    const f = await leidaCon(crearFuenteSembrada({ archivo: DEMO, dueno: null, now }));
    // The file's ownerUid is still used when none is given; force none with an empty one
    const sinDueno = await leidaCon(
      crearFuenteSembrada({ archivo: DEMO, dueno: '', now }) as FuenteFarmacia,
    );
    expect(f.status().meds.some((m) => m.personal)).toBe(true);
    expect(sinDueno.status().meds.every((m) => !m.personal)).toBe(true);
    expect(JSON.stringify(sinDueno.status())).not.toContain('Levotiroxina');
  });
});

describe('la fuente del emulador solo lee, y solo lo suyo', () => {
  async function conFalso() {
    const fs2 = firestoreFalso(coleccionesDe(DEMO, AHORA));
    const fuente = crearFuenteEmulador({
      host: 'localhost:8080',
      proyecto: 'demo-pharmavibe',
      dueno: 'uid-mateo',
      fetch: fs2.fetch,
    });
    const f = await leidaCon(fuente);
    return { f, pedidos: fs2.pedidos };
  }

  it('nunca pide private/{otroUid}, nunca lista private y nunca usa collection group', async () => {
    const { pedidos } = await conFalso();
    expect(pedidos.length).toBeGreaterThan(0);
    for (const p of pedidos) {
      const url = decodeURIComponent(p.url);
      expect(url).not.toContain('uid-lucia');
      expect(url).not.toMatch(/\/private(\?|$|:)/);
      if (url.includes('/private/')) expect(url).toMatch(/\/private\/uid-mateo[/:]/);
      expect(p.body ?? '').not.toMatch(/"allDescendants":true|collectionGroup/);
    }
  });

  it('solo usa GET y POST de :runQuery (nada de escribir)', async () => {
    const { pedidos } = await conFalso();
    for (const p of pedidos) {
      if (p.method === 'POST') expect(p.url).toMatch(/:runQuery$/);
      else expect(p.method).toBe('GET');
    }
  });

  it('da lo mismo que los datos sembrados', async () => {
    const { f } = await conFalso();
    const s = await leidaCon(sembrada());
    const ids = (x: FarmaciaStatus) => x.meds.map((m) => m.id).sort();
    expect(f.status().estado).toBe('ok');
    expect(ids(f.status())).toEqual(ids(s.status()));
    expect(f.status().tomas).toEqual(s.status().tomas);
    expect(f.status().compras).toEqual(s.status().compras);
  });

  it('sin emulador dice que no hay, sin tronar', async () => {
    const fuente = crearFuenteEmulador({
      host: 'localhost:1',
      proyecto: 'demo-pharmavibe',
      hogar: 'h',
      fetch: async () => {
        throw new Error('ECONNREFUSED');
      },
    });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const f = await leidaCon(fuente);
    warn.mockRestore();
    expect(f.status().estado).toBe('error');
    expect(f.status().detalle).toContain('No hay emulador');
    expect(f.avisosHQ()).toBeNull();
  });

  it('rechaza un uid o un hogar con caracteres de ruta', () => {
    expect(() =>
      crearFuenteEmulador({ host: 'localhost:8080', proyecto: 'p', dueno: '../uid-lucia' }),
    ).toThrow();
    expect(() =>
      crearFuenteEmulador({ host: 'localhost:8080', proyecto: 'p', hogar: 'a/b' }),
    ).toThrow();
  });
});

describe('qué fuente toma del entorno', () => {
  it('nada configurado: ninguna («sin conectar»)', () => {
    expect(fuenteDelEntorno({}, DEMO, NOMBRES)).toBeNull();
    // An emulator host alone is not enough: it could be another project's emulator
    expect(
      fuenteDelEntorno({ FIRESTORE_EMULATOR_HOST: 'localhost:8080' }, DEMO, NOMBRES),
    ).toBeNull();
  });
  it('el emulador con una variable de PharmaVibe; la demo con "1"', () => {
    expect(
      fuenteDelEntorno(
        { FIRESTORE_EMULATOR_HOST: 'localhost:8080', PHARMAVIBE_OWNER_UID: 'x' },
        DEMO,
        NOMBRES,
      )?.tipo,
    ).toBe('emulador');
    expect(fuenteDelEntorno({ PIXEL_AGENTS_FARMACIA_DEMO: '1' }, DEMO, NOMBRES)?.tipo).toBe(
      'sembrada',
    );
  });
  it('el ajuste guardado prende la demo; la variable manda, también para apagarla', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'farmacia-ajuste-'));
    const archivo = path.join(dir, 'farmacia.json');
    const V = 'PIXEL_AGENTS_FARMACIA_DEMO';
    const fuente = (env: Record<string, string>) =>
      fuenteDelEntorno(conAjusteDeEjemplo(env, archivo, V), DEMO, NOMBRES)?.tipo ?? null;

    expect(fuente({})).toBeNull(); // no file
    fs.writeFileSync(archivo, '{ "datosDeEjemplo": true }');
    expect(fuente({})).toBe('sembrada');
    expect(fuente({ [V]: '0' })).toBeNull();
    fs.writeFileSync(archivo, '{ "datosDeEjemplo": false }');
    expect(fuente({})).toBeNull();
    fs.writeFileSync(archivo, 'no es json');
    expect(fuente({})).toBeNull();
    fs.rmSync(dir, { recursive: true, force: true });
  });
});

describe('el botiquín de ejemplo', () => {
  it('se ve en el cuarto, pero no le avisa al HQ; unos datos sembrados propios sí', async () => {
    const ejemplo = await leidaCon(
      fuenteDelEntorno({ [NOMBRES.demo]: '1' }, DEMO, NOMBRES) as FuenteFarmacia,
    );
    expect(ejemplo.status().estado).toBe('ok');
    expect(ejemplo.status().tomas.length).toBeGreaterThan(0);
    expect(ejemplo.avisosHQ()).toBeNull();
    const propia = await leidaCon(
      fuenteDelEntorno({ [NOMBRES.demo]: DEMO }, DEMO, NOMBRES) as FuenteFarmacia,
    );
    expect(propia.avisosHQ()?.length).toBeGreaterThan(0);
  });

  it('las lápidas (deleted:true sin contenido) no rompen nada', async () => {
    const f = await leidaCon(sembrada());
    const s = f.status();
    expect(s.estado).toBe('ok');
    expect(s.meds.map((m) => m.id)).not.toContain('med-levo-tombstone');
    expect(s.compras.map((c) => c.id)).not.toContain('manual-borrado');
    expect(s.tomas.map((t) => t.clave).join()).not.toContain('tk-borrada');
  });

  it('lápidas sueltas en cualquier colección', () => {
    const lapida = (id: string): Doc => ({ id, deleted: true, ownerUid: 'yo', updatedAt: AHORA });
    const b = armarBotiquin(
      {
        dueno: 'yo',
        medsHogar: [lapida('m1')],
        medsPropios: [lapida('m2')],
        tomasHogar: [{ id: 't', deleted: true, takenByUid: 'yo' }],
        tomasPropias: [lapida('t2')],
        comprasHogar: [lapida('c1')],
        comprasPropias: [lapida('c2')],
        miembros: [],
      },
      AHORA,
    );
    expect(b.meds).toEqual([]);
    expect(b.compras).toEqual([]);
    expect(b.tomas).toEqual([]);
  });

  it('la copia privada del dueño gana sobre su caja', async () => {
    const s = (await leidaCon(sembrada())).status();
    const losartan = s.meds.find((m) => m.id === 'med-losartan');
    expect(losartan).toMatchObject({
      dosis: '50 mg',
      paciente: 'Mateo',
      estante: 'dueno',
      personal: true,
      caja: false,
    });
    expect(losartan?.horarios).toEqual(['08:00']);
  });

  it('cantidades con decimales y días que alcanza', async () => {
    const s = (await leidaCon(sembrada())).status();
    const levo = s.meds.find((m) => m.id === 'med-levo');
    expect(levo).toMatchObject({
      cantidad: 4.5,
      porToma: 0.5,
      dosis: '100 mcg',
      bajo: true,
      alcanzaDias: 10,
    });
    expect(levo?.alcanzaHasta).toBe('2026-12-14');
  });

  it('«toca hoy» del mensual y su próxima vez', async () => {
    const s = (await leidaCon(sembrada())).status();
    const antipulgas = s.meds.find((m) => m.id === 'med-antipulgas');
    expect(antipulgas).toMatchObject({
      tocaHoy: false,
      repeticion: 'cada mes',
      proxima: '2026-12-12',
    });
    expect(s.tomas.some((t) => t.medId === 'med-antipulgas')).toBe(false);
  });

  it('tomas de hoy: hechas con quién, atrasadas y pendientes', async () => {
    const s = (await leidaCon(sembrada())).status();
    const de = (id: string, hora?: string) =>
      s.tomas.find((t) => t.medId === id && (hora ? t.hora === hora : true));
    expect(de('med-levo')).toMatchObject({
      estado: 'hecha',
      tomadaA: '07:04',
      quien: 'Mateo',
      porToma: '½ tableta',
    });
    expect(de('med-gotas', '08:00')).toMatchObject({ estado: 'hecha', quien: 'Lucía' });
    expect(de('med-vitd')).toMatchObject({ estado: 'atrasada', hora: '14:00' });
    expect(de('med-gotas', '20:00')).toMatchObject({ estado: 'pendiente' });
    // Taken without a reminder
    expect(de('med-paracetamol')).toMatchObject({ estado: 'hecha', tomadaA: '11:20' });
  });

  it('la casa (HOUSEHOLD), el tamaño de la caja y lo que caduca en 90 días', async () => {
    const s = (await leidaCon(sembrada())).status();
    const de = (id: string) => s.meds.find((m) => m.id === id);
    // HOUSEHOLD: the house's shelf, patient «Casa»; the old form (HUMAN without a name) still reads the same
    expect(de('med-ibuprofeno')).toMatchObject({
      paciente: 'Casa',
      estante: 'casa',
      mascota: false,
    });
    expect(de('med-omeprazol')).toMatchObject({ paciente: 'Casa', estante: 'casa' });
    // packageSize: the level is against the full box
    expect(de('med-ibuprofeno')).toMatchObject({ cantidad: 14, tamanoCaja: 20, nivel: 0.7 });
    expect(de('med-levo')).toMatchObject({ tamanoCaja: 30, nivel: 0.15 });
    expect(de('med-omeprazol')?.tamanoCaja).toBeUndefined();
    // Next month is within the 90 days; nine months is not
    expect(de('med-ibuprofeno')?.caducidad).toBe('pronto');
    expect(de('med-condro')?.caducidad).toBe('vigente');
  });

  it('compras, avisos para el HQ y el cuarto', async () => {
    const s = (await leidaCon(sembrada())).status();
    expect(s.compras.map((c) => c.nombre)).toEqual([
      'Levotiroxina 100 mcg',
      'Omeprazol 20 mg',
      'Ibuprofeno 400 mg',
      'Paracetamol 500 mg',
      'Amoxicilina 5 ml',
      'Curitas',
      'Suero oral',
      'Termómetro',
    ]);
    expect(s.compras.find((c) => c.nombre === 'Termómetro')).toMatchObject({
      comprado: true,
      nota: 'comprado hoy',
    });
    expect(s.cuarto.porComprar).toBe(7);
    expect(s.avisos.find((a) => a.tipo === 'sinMarcar')).toMatchObject({
      titulo: 'Vitamina D3 1000 UI · Lucía',
      hora: '14:00',
    });
    // Each one that expires soon, on the last day of its month
    expect(s.avisos.filter((a) => a.tipo === 'caduca').map((a) => [a.titulo, a.dia])).toEqual([
      ['Caduca: Ibuprofeno 400 mg · Casa', '2027-01-31'],
      ['Caduca: Paracetamol 500 mg · Casa', '2026-12-31'],
    ]);
    expect(s.avisos.some((a) => a.tipo === 'caducado' && a.titulo.includes('Amoxicilina'))).toBe(
      true,
    );
    expect(s.cuarto).toMatchObject({ alerta: true, tomaPendiente: true, mascotaPendiente: true });
    expect(s.cuarto.anaqueles.dueno).toBe('medio');
    expect(s.cuarto.semana[6]).toBe('hoy');
    expect(s.cuarto.semana[5]).toBe('completo');
  });
});

describe('el cuarto y su botón', () => {
  it('sin nada configurado dice «sin conectar» y no tiene conexión que mostrar', () => {
    const f = createFarmaciaFeature({ fuente: null, now, timers: false });
    expect(f.status()).toMatchObject({ estado: 'sinConectar', meds: [], compras: [] });
    expect(f.connections?.()).toEqual([]);
    expect(f.avisosHQ()).toBeNull();
  });

  it('«Subir a la Lista del HQ» no duplica', async () => {
    const { lista, tareas } = listaFalsa();
    const f = await leidaCon(sembrada(), lista);
    await f.subirCompras();
    expect(tareas).toHaveLength(7);
    expect(f.status().aviso).toBe('Subí 7 cosas a la Lista.');
    expect(
      f
        .status()
        .compras.filter((c) => !c.comprado)
        .every((c) => c.enLista),
    ).toBe(true);
    await f.subirCompras();
    expect(tareas).toHaveLength(7);
    expect(f.status().aviso).toBe('Ya estaban todas en la Lista.');
  });

  it('sin Lista lo dice', async () => {
    const f = await leidaCon(sembrada());
    await f.subirCompras();
    expect(f.status()).toMatchObject({
      lista: false,
      aviso: 'La Lista del HQ no está en esta oficina.',
    });
  });

  it('un cliente sin token no recibe nada ni puede subir', async () => {
    const { lista, tareas } = listaFalsa();
    const f = await leidaCon(sembrada(), lista);
    const { c, enviados } = cliente(false);
    f.connect?.(c);
    f.handleClientMessage?.({ type: 'webviewReady' }, c);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(f.handleClientMessage?.({ type: 'subirFarmaciaCompras' }, c)).toBe(true);
    warn.mockRestore();
    await new Promise((r) => setTimeout(r, 0));
    expect(enviados).toEqual([]);
    expect(tareas).toEqual([]);
  });

  it('avisa al HQ solo cuando cambian sus renglones', async () => {
    const onAvisos = vi.fn();
    const f = createFarmaciaFeature({ fuente: sembrada(), now, timers: false, onAvisos });
    await f.leer();
    await f.leer();
    expect(onAvisos).toHaveBeenCalledTimes(1);
  });

  it('lee el archivo sembrado de nuevo en cada lectura', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'farmacia-'));
    const archivo = path.join(dir, 'b.json');
    fs.copyFileSync(DEMO, archivo);
    const f = await leidaCon(crearFuenteSembrada({ archivo, now }));
    const antes = f.status().meds.length;
    const datos = JSON.parse(fs.readFileSync(archivo, 'utf8'));
    delete datos.households['casa-demo'].medications['med-ibuprofeno'];
    fs.writeFileSync(archivo, JSON.stringify(datos));
    await f.leer();
    expect(f.status().meds.length).toBe(antes - 1);
    fs.rmSync(dir, { recursive: true, force: true });
  });
});

/**
 * Against a real Firestore emulator, when one is given (FARMACIA_EMULADOR_PRUEBA=host:port). The test seeds it with
 * its own small seeder and then reads it like the office would.
 */
describe.skipIf(!process.env.FARMACIA_EMULADOR_PRUEBA)(
  'con un emulador de Firestore de verdad',
  () => {
    it('lee lo mismo que la semilla y nunca lo ajeno', async () => {
      const host = process.env.FARMACIA_EMULADOR_PRUEBA as string;
      const ahora = Date.now();
      await sembrarEmulador(host, 'demo-pharmavibe', coleccionesDe(DEMO, ahora));
      const pedidos: string[] = [];
      const fuente = crearFuenteEmulador({
        host,
        proyecto: 'demo-pharmavibe',
        dueno: 'uid-mateo',
        fetch: (url, init) => {
          pedidos.push(`${init.method} ${url}`);
          return globalThis.fetch(url, init);
        },
      });
      const f = createFarmaciaFeature({ fuente, timers: false });
      await f.leer();
      const s = f.status();
      expect(s.estado).toBe('ok');
      const semilla = createFarmaciaFeature({
        fuente: crearFuenteSembrada({ archivo: DEMO }),
        timers: false,
      });
      await semilla.leer();
      expect(s.meds.map((m) => m.id).sort()).toEqual(
        semilla
          .status()
          .meds.map((m) => m.id)
          .sort(),
      );
      const todo = JSON.stringify(s);
      for (const x of AJENO) expect(todo).not.toContain(x);
      expect(pedidos.join('\n')).not.toContain('uid-lucia');
      expect(pedidos.every((p) => p.startsWith('GET ') || /^POST .*:runQuery$/.test(p))).toBe(true);
    }, 30_000);
  },
);
