import * as fs from 'fs';
import { createRequire, syncBuiltinESMExports } from 'module';
import * as os from 'os';
import * as path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { MandoCanal } from '../../../../core/src/messages.js';
import type { FeatureClient } from '../../../../server/src/serverFeature.js';
import { createCanal } from '../../server/canal.js';
import {
  CANAL_BYTES_MAX,
  CANAL_CARPETA,
  CANAL_FILE,
  CANAL_MENSAJES_MAX,
  CANAL_TEXTO_MAX,
  CANDADO_ABIERTO_MS,
  CANDADO_FILE,
} from '../../server/constants.js';
import { createMandoFeature } from '../../server/mandoFeature.js';

// El canal de los ayudantes: solo se lee, solo el personal, y el texto solo sale con el candado abierto y el
// interruptor apagado. Todo con mensajes inventados en una carpeta temporal.

const INICIO = new Date(2026, 11, 2, 10, 0).getTime();
const SECRETO = 'SORPRESA-INVENTADA';
const SENUELO = 'SENUELO-DEL-OTRO-CANAL';
const BARATO = { N: 1024, r: 8, p: 1 };
const DE_TRABAJO = `${CANAL_CARPETA}-trabajo`;

type Msg = Record<string, unknown>;
interface Cliente extends FeatureClient {
  recibidos: Msg[];
}

let casa: string;
let carpeta: string;
let mensajes: string;
let datos: string;

beforeEach(() => {
  casa = fs.mkdtempSync(path.join(os.tmpdir(), 'mando-canal-'));
  carpeta = path.join(casa, CANAL_CARPETA);
  mensajes = path.join(carpeta, 'mensajes');
  datos = path.join(casa, 'datos');
  fs.mkdirSync(datos);
});
afterEach(() => {
  restaurar();
  vi.useRealTimers();
  fs.rmSync(casa, { recursive: true, force: true });
});

const fsReal = createRequire(__filename)('fs') as typeof fs;
/** Los espías van en el módulo de verdad; esto los pasa a lo que ya importó cada archivo. */
const aplicar = () => syncBuiltinESMExports();
const restaurar = () => {
  vi.restoreAllMocks();
  aplicar();
};

const nombre = (seg: number, de = 'PIXEL', id = '0123abcd') => `${seg.toFixed(3)}-${de}-${id}.json`;
function poner(seg: number, de: string, texto: string, mas: Msg = {}, dir = mensajes): string {
  fs.mkdirSync(dir, { recursive: true });
  const f = path.join(dir, nombre(seg, de));
  fs.writeFileSync(f, JSON.stringify({ de, ts: seg, tipo: '', texto, ...mas }));
  return f;
}
const canal = (onCambio?: () => void) =>
  createCanal({ carpeta, archivo: path.join(datos, CANAL_FILE), hayClave: () => true, onCambio });

function cliente(privileged = true): Cliente {
  const recibidos: Msg[] = [];
  return { privileged, recibidos, send: (m: Msg) => recibidos.push(m) } as unknown as Cliente;
}

async function montar(opts: { carpeta?: string } = { carpeta }) {
  const feature = createMandoFeature({
    dataFile: path.join(datos, 'mando.json'),
    simulado: '1',
    candadoScrypt: BARATO,
    timers: false,
    canalCarpeta: opts.carpeta,
  });
  const a = cliente();
  const b = cliente();
  const sinToken = cliente(false);
  for (const c of [a, b, sinToken]) feature.connect!(c);
  const mandar = (c: Cliente, m: Msg) =>
    feature.handleClientMessage!(m as never, c as unknown as FeatureClient);
  const de = (c: Cliente) => (c.recibidos.at(-1) as { canal?: MandoCanal } | undefined)?.canal;
  await feature.canal.leer();
  return { feature, a, b, sinToken, mandar, de };
}
const abrir = (m: Awaited<ReturnType<typeof montar>>, c: Cliente) => {
  m.mandar(c, { type: 'ponerClaveMando', clave: '1234' });
  m.mandar(c, { type: 'abrirCandadoMando', clave: '1234' });
};
const todo = (...cs: Cliente[]) => JSON.stringify(cs.map((c) => c.recibidos));

describe('quién ve el texto', () => {
  it('sin token no llega nada, ni quién ni cuándo', async () => {
    poner(1000, 'PIXEL', SECRETO);
    const m = await montar();
    m.mandar(m.sinToken, { type: 'webviewReady' });
    m.mandar(m.sinToken, { type: 'ocultarMandoCanal', ocultar: false });
    expect(m.sinToken.recibidos).toEqual([]);
    expect(fs.existsSync(path.join(datos, CANAL_FILE))).toBe(false);
  });

  it('con el candado cerrado solo salen quién y cuándo, aunque el interruptor esté apagado', async () => {
    poner(1000, 'PIXEL', SECRETO);
    const m = await montar();
    m.mandar(m.b, { type: 'ponerClaveMando', clave: '1234' });
    fs.writeFileSync(path.join(datos, CANAL_FILE), JSON.stringify({ ocultarTextos: false }));
    m.mandar(m.a, { type: 'webviewReady' });
    expect(m.de(m.a)).toEqual({
      hay: true,
      ocultarTextos: false,
      mensajes: [{ de: 'a', ts: 1_000_000 }],
    });
    expect(todo(m.a, m.b)).not.toContain(SECRETO);
  });

  it('el interruptor nace prendido: con el candado abierto tampoco sale el texto', async () => {
    poner(1000, 'PIX', SECRETO);
    const m = await montar();
    abrir(m, m.a);
    expect((m.a.recibidos.at(-1) as { candado: { abierto: boolean } }).candado.abierto).toBe(true);
    expect(m.de(m.a)).toEqual({
      hay: true,
      ocultarTextos: true,
      mensajes: [{ de: 'b', ts: 1_000_000 }],
    });
    expect(todo(m.a, m.b)).not.toContain(SECRETO);
  });

  it('con el candado cerrado nadie lo apaga; con el candado abierto sí, y el texto llega solo a esa página', async () => {
    poner(1000, 'PIXEL', SECRETO);
    const m = await montar();
    abrir(m, m.a);
    m.mandar(m.b, { type: 'ocultarMandoCanal', ocultar: false });
    expect(m.de(m.b)?.ocultarTextos).toBe(true);
    expect(todo(m.a, m.b)).not.toContain(SECRETO);

    m.mandar(m.a, { type: 'ocultarMandoCanal', ocultar: false });
    expect(m.de(m.a)?.mensajes).toEqual([{ de: 'a', ts: 1_000_000, texto: SECRETO }]);
    expect(m.de(m.b)).toEqual({
      hay: true,
      ocultarTextos: false,
      mensajes: [{ de: 'a', ts: 1_000_000 }],
    });
    expect(todo(m.b)).not.toContain(SECRETO);
  });

  it('al cerrar el candado, o cuando vence, el siguiente estado ya no trae texto', async () => {
    poner(1000, 'PIXEL', SECRETO);
    const m = await montar();
    vi.useFakeTimers();
    vi.setSystemTime(INICIO);
    abrir(m, m.a);
    m.mandar(m.a, { type: 'ocultarMandoCanal', ocultar: false });
    expect(m.de(m.a)?.mensajes[0].texto).toBe(SECRETO);
    m.mandar(m.a, { type: 'cerrarCandadoMando' });
    expect(m.de(m.a)?.mensajes).toEqual([{ de: 'a', ts: 1_000_000 }]);

    m.mandar(m.a, { type: 'abrirCandadoMando', clave: '1234' });
    expect(m.de(m.a)?.mensajes[0].texto).toBe(SECRETO);
    const antes = m.a.recibidos.length;
    vi.advanceTimersByTime(CANDADO_ABIERTO_MS + 1);
    expect(m.a.recibidos.length).toBeGreaterThan(antes);
    expect(m.de(m.a)?.mensajes).toEqual([{ de: 'a', ts: 1_000_000 }]);
  });

  it('cualquier página lo vuelve a prender, y se lo quita en el momento a la que veía los textos', async () => {
    poner(1000, 'PIXEL', SECRETO);
    const m = await montar();
    abrir(m, m.a);
    m.mandar(m.a, { type: 'ocultarMandoCanal', ocultar: false });
    m.mandar(m.b, { type: 'ocultarMandoCanal', ocultar: true });
    expect(m.de(m.a)).toEqual({
      hay: true,
      ocultarTextos: true,
      mensajes: [{ de: 'a', ts: 1_000_000 }],
    });
    // Algo que no es un «false» claro también oculta
    m.mandar(m.a, { type: 'ocultarMandoCanal', ocultar: false });
    m.mandar(m.a, { type: 'ocultarMandoCanal' });
    expect(m.de(m.a)?.ocultarTextos).toBe(true);
  });

  it('un archivo del interruptor roto o raro cuenta como prendido', () => {
    const f = path.join(datos, CANAL_FILE);
    const c = canal();
    for (const raro of [
      '{"ocultarTextos": fal',
      'null',
      '[]',
      '{}',
      '{"ocultarTextos": "false"}',
    ]) {
      fs.writeFileSync(f, raro);
      expect(c.estado(true)?.ocultarTextos, raro).toBe(true);
    }
  });

  it('si el disco no deja guardar, ocultar sí oculta y mostrar no muestra', async () => {
    poner(1000, 'PIXEL', SECRETO);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const c = canal();
    await c.leer();
    c.ocultarTextos(false);
    expect(JSON.stringify(c.estado(true))).toContain(SECRETO);
    const falla = vi.spyOn(fsReal, 'renameSync').mockImplementation(() => {
      throw new Error('sin espacio');
    });
    aplicar();
    c.ocultarTextos(true);
    expect(JSON.stringify(c.estado(true))).not.toContain(SECRETO);
    c.ocultarTextos(false);
    expect(JSON.stringify(c.estado(true))).not.toContain(SECRETO);
    expect(falla).toHaveBeenCalledTimes(2);
  });

  it('el texto no se asoma en la consola del servidor', async () => {
    const salidas = (['log', 'warn', 'error', 'info'] as const).map((k) =>
      vi.spyOn(console, k).mockImplementation(() => {}),
    );
    poner(1000, 'PIXEL', SECRETO);
    fs.writeFileSync(path.join(mensajes, nombre(1001)), `{"de":"PIXEL","texto":"${SECRETO}`);
    const m = await montar();
    abrir(m, m.a);
    m.mandar(m.a, { type: 'ocultarMandoCanal', ocultar: false });
    expect(JSON.stringify(salidas.map((s) => s.mock.calls))).not.toContain(SECRETO);
  });
});

describe('sin clave no hay textos', () => {
  const interruptor = () => path.join(datos, CANAL_FILE);
  const guardado = () =>
    (JSON.parse(fs.readFileSync(interruptor(), 'utf8')) as { ocultarTextos: boolean })
      .ocultarTextos;
  const archivoClave = () => path.join(datos, CANDADO_FILE);
  const oculto = { hay: true, ocultarTextos: true, mensajes: [{ de: 'a', ts: 1_000_000 }] };

  it('aunque el archivo ya diga «no ocultar»: ni al abrir ni al llegar uno nuevo, y queda prendido', async () => {
    poner(1000, 'PIXEL', SECRETO);
    fs.writeFileSync(interruptor(), JSON.stringify({ ocultarTextos: false }));
    const m = await montar();
    m.mandar(m.a, { type: 'webviewReady' });
    m.mandar(m.a, { type: 'abrirCandadoMando', clave: '1234' });
    expect(m.de(m.a)).toEqual(oculto);
    expect(guardado()).toBe(true);
    poner(1001, 'PIX', SECRETO);
    await m.feature.canal.leer();
    expect(m.de(m.a)?.mensajes).toHaveLength(2);
    expect(todo(m.a, m.b, m.sinToken)).not.toContain(SECRETO);
  });

  it('el servidor no deja apagar «Ocultar textos»', async () => {
    poner(1000, 'PIXEL', SECRETO);
    const m = await montar();
    m.mandar(m.a, { type: 'ocultarMandoCanal', ocultar: false });
    expect(m.de(m.a)).toEqual(oculto);
    // Ni llamando al canal por su cuenta
    m.feature.canal.ocultarTextos(false);
    expect(m.feature.canal.estado(true)?.ocultarTextos).toBe(true);
    expect(fs.existsSync(interruptor())).toBe(false);
  });

  it('la primera clave no encuentra el interruptor apagado, y las demás páginas se enteran', async () => {
    poner(1000, 'PIXEL', SECRETO);
    const m = await montar();
    fs.writeFileSync(interruptor(), JSON.stringify({ ocultarTextos: false }));
    abrir(m, m.a);
    expect(m.de(m.a)).toEqual(oculto);
    expect(guardado()).toBe(true);
    expect(m.b.recibidos.at(-1)).toMatchObject({ candado: { configurado: true, abierto: false } });
    expect(todo(m.a, m.b)).not.toContain(SECRETO);
  });

  for (const [caso, romper] of [
    ['se quita la clave', () => fs.rmSync(archivoClave())],
    ['se daña su archivo', () => fs.writeFileSync(archivoClave(), '{"algoritmo":"scr')],
  ] as const) {
    it(`si ${caso}, se ocultan en todas las páginas y el interruptor vuelve a prendido`, async () => {
      poner(1000, 'PIXEL', SECRETO);
      const m = await montar();
      abrir(m, m.a);
      m.mandar(m.b, { type: 'abrirCandadoMando', clave: '1234' });
      m.mandar(m.a, { type: 'ocultarMandoCanal', ocultar: false });
      await m.feature.canal.leer();
      for (const c of [m.a, m.b]) expect(m.de(c)?.mensajes[0].texto).toBe(SECRETO);

      romper();
      const antes = [m.a.recibidos.length, m.b.recibidos.length];
      // La vuelta de cada 3 segundos, sin que nadie toque nada
      await m.feature.canal.leer();
      for (const [i, c] of [m.a, m.b].entries()) {
        expect(c.recibidos.length).toBeGreaterThan(antes[i]);
        expect(m.de(c)).toEqual(oculto);
        expect(c.recibidos.at(-1)).toMatchObject({
          candado: { configurado: false, abierto: false },
        });
      }
      expect(guardado()).toBe(true);

      // Con una clave nueva todo sigue oculto hasta apagarlo otra vez
      abrir(m, m.a);
      expect(m.de(m.a)).toEqual(oculto);
      m.mandar(m.a, { type: 'ocultarMandoCanal', ocultar: false });
      expect(m.de(m.a)?.mensajes[0].texto).toBe(SECRETO);
    });
  }

  it('antes de la siguiente vuelta, cualquier estado nuevo ya sale sin texto', async () => {
    poner(1000, 'PIXEL', SECRETO);
    const m = await montar();
    abrir(m, m.a);
    m.mandar(m.a, { type: 'ocultarMandoCanal', ocultar: false });
    fs.rmSync(archivoClave());
    m.mandar(m.a, { type: 'webviewReady' });
    expect(m.de(m.a)).toEqual(oculto);
    expect(guardado()).toBe(true);
  });
});

describe('solo el canal personal', () => {
  /** Todas las rutas que se le piden al disco mientras corre `f`. */
  async function rutasDe(f: () => Promise<void>): Promise<string[]> {
    const rutas: string[] = [];
    const espiar = (obj: object, claves: string[]) => {
      for (const k of claves) {
        const real = (obj as Record<string, (...a: unknown[]) => unknown>)[k];
        vi.spyOn(obj as Record<string, () => unknown>, k).mockImplementation(((...a: unknown[]) => {
          rutas.push(String(a[0]));
          return real.apply(obj, a);
        }) as never);
      }
    };
    espiar(fs.promises, ['lstat', 'stat', 'readdir', 'open', 'readFile', 'realpath', 'readlink']);
    espiar(fsReal, [
      'readFileSync',
      'readdirSync',
      'statSync',
      'lstatSync',
      'openSync',
      'existsSync',
    ]);
    aplicar();
    await f();
    restaurar();
    return rutas;
  }

  it('la carpeta del canal de trabajo jamás se lee, ni por un enlace', async () => {
    const otra = path.join(casa, DE_TRABAJO, 'mensajes');
    const senuelo = poner(2000, 'PIX', SENUELO, {}, otra);
    poner(1000, 'PIXEL', SECRETO);
    // Un enlace con nombre de mensaje, dentro del canal personal
    fs.symlinkSync(senuelo, path.join(mensajes, nombre(3000, 'PIX', 'ffffffff')));
    let visto = '';
    const rutas = await rutasDe(async () => {
      const m = await montar();
      m.mandar(m.a, { type: 'ponerClaveMando', clave: '1234' });
      fs.writeFileSync(path.join(datos, CANAL_FILE), JSON.stringify({ ocultarTextos: false }));
      m.mandar(m.a, { type: 'abrirCandadoMando', clave: '1234' });
      await m.feature.canal.leer();
      visto = todo(m.a, m.b, m.sinToken);
    });
    // El espía sí ve: el mensaje personal y el interruptor
    expect(rutas.some((r) => r.startsWith(mensajes))).toBe(true);
    expect(rutas).toContain(path.join(datos, CANAL_FILE));
    expect(rutas.filter((r) => r.includes('-trabajo'))).toEqual([]);
    expect(visto).toContain(SECRETO);
    expect(visto).not.toContain(SENUELO);
  });

  it('si la carpeta (o la de mensajes) es un enlace a la otra, no se entra', async () => {
    const otra = path.join(casa, DE_TRABAJO);
    poner(2000, 'PIX', SENUELO, {}, path.join(otra, 'mensajes'));
    fs.symlinkSync(otra, carpeta);
    const c = canal();
    await c.leer();
    expect(c.estado(true)).toMatchObject({ hay: false, mensajes: [] });
    fs.unlinkSync(carpeta);
    fs.mkdirSync(carpeta);
    fs.symlinkSync(path.join(otra, 'mensajes'), mensajes);
    await c.leer();
    expect(c.estado(true)).toMatchObject({ hay: false, mensajes: [] });
  });

  it('aunque se la pasen por error, no la abre', async () => {
    poner(2000, 'PIX', SENUELO, {}, path.join(casa, DE_TRABAJO, 'mensajes'));
    const rutas = await rutasDe(async () => {
      const c = createCanal({
        carpeta: path.join(casa, DE_TRABAJO),
        archivo: path.join(datos, CANAL_FILE),
        hayClave: () => true,
      });
      await c.leer();
      expect(c.estado(true)).toBeUndefined();
    });
    expect(rutas).toEqual([]);
  });

  it('sin carpeta configurada no hay canal ni se toca el disco (las demás pruebas no leen el de verdad)', async () => {
    const m = await montar({});
    m.mandar(m.a, { type: 'webviewReady' });
    expect(m.a.recibidos.at(-1)).not.toHaveProperty('canal');
  });

  it('la oficina le pasa esa carpeta y ninguna otra', () => {
    const raiz = path.resolve(__dirname, '..', '..', '..', '..');
    const cli = fs.readFileSync(path.join(raiz, 'server', 'src', 'cli.ts'), 'utf8');
    expect(CANAL_CARPETA).toBe('.canal-pix-pixel');
    expect(cli).toContain('canalCarpeta: path.join(os.homedir(), CANAL_CARPETA),');
    expect(cli.match(/canalCarpeta/g)).toHaveLength(1);
  });
});

describe('la lectura', () => {
  it('no escribe, no marca leído y no crea nada en la carpeta', async () => {
    poner(1000, 'PIXEL', 'hola');
    poner(1001, 'PIX', 'qué tal');
    const foto = () =>
      (fs.readdirSync(carpeta, { recursive: true }) as string[])
        .sort()
        .map((f) => [f, fs.statSync(path.join(carpeta, f)).mtimeMs]);
    const antes = foto();
    const m = await montar();
    abrir(m, m.a);
    m.mandar(m.a, { type: 'ocultarMandoCanal', ocultar: false });
    await m.feature.canal.leer();
    expect(foto()).toEqual(antes);
  });

  it('sin la carpeta funciona (y no la crea); cuando aparece, la lee', async () => {
    const cambios = vi.fn();
    const c = canal(cambios);
    await c.leer();
    expect(c.estado(true)).toEqual({ hay: false, ocultarTextos: true, mensajes: [] });
    expect(fs.existsSync(carpeta)).toBe(false);
    expect(cambios).not.toHaveBeenCalled();
    poner(1000, 'PIX', 'ya');
    await c.leer();
    expect(c.estado(false)?.mensajes).toEqual([{ de: 'b', ts: 1_000_000 }]);
    expect(cambios).toHaveBeenCalledTimes(1);
    await c.leer();
    expect(cambios).toHaveBeenCalledTimes(1);
  });

  it('uno a medio copiar no rompe nada y entra cuando termina de llegar', async () => {
    poner(1000, 'PIXEL', 'completo');
    const f = path.join(mensajes, nombre(1001, 'PIX'));
    const entero = JSON.stringify({ de: 'PIX', ts: 1001, tipo: '', texto: 'á medias' });
    const c = canal();
    for (const parte of ['', entero.slice(0, 20), entero.slice(0, -1)]) {
      fs.writeFileSync(f, parte);
      await c.leer();
      expect(c.estado(false)?.mensajes, parte).toHaveLength(1);
    }
    fs.writeFileSync(f, entero);
    await c.leer();
    expect(c.estado(false)?.mensajes.map((m) => m.de)).toEqual(['a', 'b']);
  });

  it('acota cuántos, qué tan grandes y cuánto texto; los más nuevos, en orden', async () => {
    for (let i = 0; i < CANAL_MENSAJES_MAX + 15; i++)
      poner(1000 + i, i % 2 ? 'PIX' : 'PIXEL', `m${i}`);
    const c = canal();
    c.ocultarTextos(false);
    await c.leer();
    const ms = c.estado(true)!.mensajes;
    expect(ms).toHaveLength(CANAL_MENSAJES_MAX);
    expect([ms[0].texto, ms.at(-1)!.texto]).toEqual(['m15', `m${CANAL_MENSAJES_MAX + 14}`]);

    poner(5000, 'PIX', 'x'.repeat(CANAL_BYTES_MAX));
    poner(5001, 'PIX', 'ñ'.repeat(CANAL_TEXTO_MAX + 50));
    await c.leer();
    const [penultimo, ultimo] = c.estado(true)!.mensajes.slice(-2);
    expect(penultimo.texto).toBe(`m${CANAL_MENSAJES_MAX + 14}`);
    expect(ultimo).toEqual({
      de: 'b',
      ts: 5_001_000,
      texto: 'ñ'.repeat(CANAL_TEXTO_MAX),
      cortado: true,
    });
  });

  it('ignora separadores, firmas de otros, fechas imposibles y archivos que no son mensajes', async () => {
    poner(1000, 'PIXEL', 'bueno');
    poner(1001, 'PIXEL', '', { tipo: 'nuevo' });
    poner(1002, 'OTRO', 'x');
    poner(1003, 'PIX', 'x', { ts: 1e300 });
    poner(1004, 'PIX', 'x', { ts: 'ayer' });
    poner(1005, 'PIX', 'x', { texto: { a: 1 } });
    poner(1006, 'constructor', 'x');
    fs.writeFileSync(path.join(mensajes, 'notas.json'), '{"de":"PIX","ts":1,"texto":"x"}');
    fs.mkdirSync(path.join(mensajes, nombre(1007, 'PIX')));
    const c = canal();
    await c.leer();
    expect(c.estado(false)?.mensajes).toEqual([{ de: 'a', ts: 1_000_000 }]);
  });
});
