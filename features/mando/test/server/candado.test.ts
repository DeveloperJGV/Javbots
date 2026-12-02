import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { FeatureClient } from '../../../../server/src/serverFeature.js';
import { TITULO_DISCRETO } from '../../core/queViene.js';
import { createCandado } from '../../server/candado.js';
import {
  CANDADO_ABIERTO_MS,
  CANDADO_ESPERA_BASE_MS,
  CANDADO_INTENTOS_LIBRES,
} from '../../server/constants.js';
import { createMandoFeature } from '../../server/mandoFeature.js';

/** 2-dic-2026, 10:00 local. */
const INICIO = new Date(2026, 11, 2, 10, 0).getTime();
const SECRETO = 'SECRETO-DEL-FRASCO';
const BARATO = { N: 1024, r: 8, p: 1 };

type Msg = Record<string, unknown>;
interface Cliente extends FeatureClient {
  recibidos: Msg[];
}

let dir: string;
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(INICIO);
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mando-candado-'));
  fs.writeFileSync(
    path.join(dir, 'frasco.json'),
    JSON.stringify({
      avisos: [
        {
          id: 'a1',
          tipo: 'cita',
          cuando: new Date(2026, 11, 2, 13, 0).toISOString(),
          texto: `Cena ${SECRETO}`,
        },
      ],
    }),
  );
});
afterEach(() => {
  vi.useRealTimers();
  fs.rmSync(dir, { recursive: true, force: true });
});

function cliente(privileged = true): Cliente {
  const recibidos: Msg[] = [];
  return { privileged, recibidos, send: (m: Msg) => recibidos.push(m) } as unknown as Cliente;
}

async function montar() {
  const feature = createMandoFeature({
    dataFile: path.join(dir, 'mando.json'),
    simulado: '1',
    candadoScrypt: BARATO,
    timers: false,
  });
  await feature.queViene.leer();
  const a = cliente();
  const b = cliente();
  const sinToken = cliente(false);
  const salidas = [a, b, sinToken].map((c) => feature.connect!(c));
  const mandar = (c: Cliente, m: Msg) =>
    feature.handleClientMessage!(m as never, c as unknown as FeatureClient);
  const ultimo = (c: Cliente) =>
    c.recibidos.at(-1) as Msg & {
      candado?: {
        configurado: boolean;
        abierto: boolean;
        restante?: number;
        espera?: number;
        aviso?: string;
      };
      revelados?: Array<{ clave: string; titulo: string }>;
      queViene?: { renglones: Array<{ titulo: string; discreto?: boolean }> };
    };
  return { feature, a, b, sinToken, salidas, mandar, ultimo };
}

describe('candado «sin censura» (HQ)', () => {
  it('sin clave todo va discreto; la primera clave lleva de 4 a 8 números', async () => {
    const { feature, a, mandar, ultimo } = await montar();
    mandar(a, { type: 'webviewReady' });
    expect(ultimo(a).candado).toEqual({ configurado: false, abierto: false });
    expect(ultimo(a).queViene?.renglones.map((r) => r.titulo)).toEqual([TITULO_DISCRETO]);
    mandar(a, { type: 'abrirCandadoMando', clave: '1234' });
    expect(ultimo(a).candado?.aviso).toBe('Primero pon una clave.');
    for (const mala of ['123', '123456789', '12a4', 1234]) {
      mandar(a, { type: 'ponerClaveMando', clave: mala });
      expect(ultimo(a).candado?.configurado).toBe(false);
    }
    mandar(a, { type: 'ponerClaveMando', clave: '4821' });
    expect(ultimo(a).candado).toMatchObject({
      configurado: true,
      abierto: false,
      aviso: 'Clave guardada.',
    });
    feature.dispose!();
  });

  it('solo se guarda un hash con sal: ni la clave ni el hash viajan en ningún mensaje', async () => {
    const { feature, a, b, mandar } = await montar();
    mandar(a, { type: 'ponerClaveMando', clave: '4821' });
    mandar(a, { type: 'abrirCandadoMando', clave: '4821' });
    mandar(b, { type: 'webviewReady' });
    const archivo = fs.readFileSync(path.join(dir, 'mando-candado.json'), 'utf8');
    expect(archivo).not.toContain('4821');
    const guardado = JSON.parse(archivo) as { algoritmo: string; sal: string; hash: string };
    expect(guardado.algoritmo).toBe('scrypt');
    expect(guardado.sal.length).toBeGreaterThan(10);
    const todo = JSON.stringify([...a.recibidos, ...b.recibidos]);
    expect(todo).not.toContain(guardado.hash);
    expect(todo).not.toContain(guardado.sal);
    expect(todo).not.toContain('4821');
    feature.dispose!();
  });

  it('clave equivocada: no abre; tras los intentos libres hay que esperar, y la espera crece', async () => {
    const { feature, a, mandar, ultimo } = await montar();
    mandar(a, { type: 'ponerClaveMando', clave: '4821' });
    mandar(a, { type: 'abrirCandadoMando', clave: '0000' });
    expect(ultimo(a).candado).toMatchObject({ abierto: false, aviso: 'Clave equivocada.' });
    expect(ultimo(a).revelados).toBeUndefined();
    for (let i = 1; i < CANDADO_INTENTOS_LIBRES; i++)
      mandar(a, { type: 'abrirCandadoMando', clave: '0000' });
    const espera1 = ultimo(a).candado?.espera ?? 0;
    expect(espera1).toBe(CANDADO_ESPERA_BASE_MS / 1000);
    // Mientras espera, ni la buena abre
    mandar(a, { type: 'abrirCandadoMando', clave: '4821' });
    expect(ultimo(a).candado).toMatchObject({
      abierto: false,
      aviso: 'Espera antes de intentar otra vez.',
    });
    // Pasa la espera; otra mala: el doble
    vi.advanceTimersByTime(CANDADO_ESPERA_BASE_MS);
    mandar(a, { type: 'abrirCandadoMando', clave: '0000' });
    expect(ultimo(a).candado?.espera).toBe((2 * CANDADO_ESPERA_BASE_MS) / 1000);
    vi.advanceTimersByTime(2 * CANDADO_ESPERA_BASE_MS);
    mandar(a, { type: 'abrirCandadoMando', clave: '4821' });
    expect(ultimo(a).candado?.abierto).toBe(true);
    feature.dispose!();
  });

  it('abierto: solo esa conexión recibe el texto completo; otra y una sin token no ven nada', async () => {
    const { feature, a, b, sinToken, mandar, ultimo } = await montar();
    mandar(a, { type: 'ponerClaveMando', clave: '4821' });
    mandar(a, { type: 'abrirCandadoMando', clave: '4821' });
    expect(ultimo(a).candado).toMatchObject({ abierto: true, restante: CANDADO_ABIERTO_MS / 1000 });
    expect(ultimo(a).revelados?.map((r) => r.titulo)).toEqual([`Cena ${SECRETO}`]);
    // El renglón sigue discreto: el texto va aparte, solo a esta página
    expect(ultimo(a).queViene?.renglones.map((r) => r.titulo)).toEqual([TITULO_DISCRETO]);
    // Otra página con token: cerrado para ella
    mandar(b, { type: 'webviewReady' });
    await feature.queViene.leer(); // un cambio que se manda a todas
    expect(ultimo(b).candado?.abierto).toBe(false);
    expect(JSON.stringify(b.recibidos)).not.toContain(SECRETO);
    // Sin token: se ignora y no recibe nada
    expect(mandar(sinToken, { type: 'abrirCandadoMando', clave: '4821' })).toBe(true);
    mandar(sinToken, { type: 'webviewReady' });
    expect(sinToken.recibidos).toEqual([]);
    feature.dispose!();
  });

  it('se cierra solo a los 5 minutos (y la página lo oye), con «Cerrar ya» y al desconectarse', async () => {
    const { feature, a, salidas, mandar, ultimo } = await montar();
    mandar(a, { type: 'ponerClaveMando', clave: '4821' });
    mandar(a, { type: 'abrirCandadoMando', clave: '4821' });
    vi.advanceTimersByTime(CANDADO_ABIERTO_MS - 1000);
    expect(feature.candado.abiertoPara(a)).toBe(true);
    const antes = a.recibidos.length;
    vi.advanceTimersByTime(1000);
    expect(a.recibidos.length).toBe(antes + 1);
    expect(ultimo(a).candado?.abierto).toBe(false);
    expect(ultimo(a).revelados).toBeUndefined();
    // «Cerrar ya»
    mandar(a, { type: 'abrirCandadoMando', clave: '4821' });
    expect(ultimo(a).candado?.abierto).toBe(true);
    mandar(a, { type: 'cerrarCandadoMando' });
    expect(ultimo(a).candado?.abierto).toBe(false);
    expect(JSON.stringify(ultimo(a))).not.toContain(SECRETO);
    // Se desconecta: se cierra
    mandar(a, { type: 'abrirCandadoMando', clave: '4821' });
    salidas[0]();
    expect(feature.candado.abiertoPara(a)).toBe(false);
    feature.dispose!();
  });

  it('cambiar la clave pide la de ahora y cierra lo abierto', async () => {
    const { feature, a, b, mandar, ultimo } = await montar();
    mandar(a, { type: 'ponerClaveMando', clave: '4821' });
    mandar(b, { type: 'abrirCandadoMando', clave: '4821' });
    expect(ultimo(b).candado?.abierto).toBe(true);
    mandar(a, { type: 'ponerClaveMando', clave: '9999' });
    expect(ultimo(a).candado?.aviso).toBe('Clave equivocada.');
    mandar(a, { type: 'ponerClaveMando', clave: '9999', anterior: '4821' });
    expect(ultimo(a).candado?.aviso).toBe('Clave guardada.');
    expect(feature.candado.abiertoPara(b)).toBe(false);
    mandar(a, { type: 'abrirCandadoMando', clave: '4821' });
    expect(ultimo(a).candado?.abierto).toBe(false);
    mandar(a, { type: 'abrirCandadoMando', clave: '9999' });
    expect(ultimo(a).candado?.abierto).toBe(true);
    feature.dispose!();
  });

  it('un archivo roto cuenta como sin clave', () => {
    const archivo = path.join(dir, 'roto.json');
    fs.writeFileSync(archivo, '{ roto');
    const c = createCandado({ archivo, scrypt: BARATO });
    expect(c.configurado()).toBe(false);
    expect(c.estado({})).toEqual({ configurado: false, abierto: false });
  });
});
