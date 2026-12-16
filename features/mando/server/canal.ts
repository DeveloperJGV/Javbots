import * as fs from 'fs';
import * as path from 'path';

import type { MandoAyudanteId, MandoCanal } from '../../../core/src/messages.js';
import {
  CANAL_BYTES_MAX,
  CANAL_CARPETA,
  CANAL_MENSAJES,
  CANAL_MENSAJES_MAX,
  CANAL_TEXTO_MAX,
  LOG_PREFIX,
} from './constants.js';
import { escribirArchivo } from './mandoArchivo.js';

/**
 * El canal de los dos ayudantes: los mensajes que se mandan entre las dos máquinas, un archivo por mensaje en
 * ~/.canal-pix-pixel/mensajes. Aquí solo se leen: nunca se escribe, se borra ni se marca nada en esa carpeta.
 *
 * Privacidad:
 * - Solo se lee esa carpeta, por su nombre exacto y sin seguir enlaces (ni la carpeta ni los mensajes).
 * - El texto sale de aquí únicamente con `conTextos` (el candado abierto para esa página) y con «ocultar textos»
 *   apagado. Sin eso, solo quién y cuándo.
 * - Sin clave en el candado (nunca se puso, se quitó o su archivo está dañado) no sale ningún texto, «ocultar
 *   textos» no se puede apagar, y si estaba apagado vuelve a prendido.
 * - «Ocultar textos» nace prendido: sin archivo, o con uno que no se entiende, está prendido.
 */
export interface CanalOptions {
  /** La carpeta del canal. Sin ella no se toca el disco (las pruebas nunca leen el canal de verdad). */
  carpeta?: string;
  /** ~/.pixel-agents/mando-canal.json: solo el interruptor. */
  archivo: string;
  /** ¿El candado tiene una clave que se pueda leer? Se pregunta cada vez: el archivo puede irse en cualquier momento. */
  hayClave: () => boolean;
  /** Llegó o salió un mensaje, o se puso o se quitó la clave. */
  onCambio?: () => void;
}

interface Mensaje {
  de: MandoAyudanteId;
  /** Milisegundos. */
  ts: number;
  texto: string;
  cortado: boolean;
}

/** Quién firma cada mensaje, en minúsculas: el alto que flota (a) y el bajito con ruedas (b). */
const QUIEN: Readonly<Record<string, MandoAyudanteId>> = { pixel: 'a', pix: 'b' };

/** <segundos>.<milésimas>-<quién>-<8 hex>.json; cualquier otro archivo se ignora. */
const NOMBRE = /^(\d{1,11}\.\d{3})-[A-Za-z]{1,16}-[0-9a-f]{8}\.json$/;

/** Más allá de esto (año 2100) la fecha no es de un mensaje. */
const SEGUNDOS_MAX = 4_102_444_800;

/** Un mensaje de la plática; null si es otra cosa (un separador, o algo que no tiene su forma). */
function entender(dato: unknown): Mensaje | null {
  if (typeof dato !== 'object' || dato === null) return null;
  const { de, ts, tipo, texto } = dato as Record<string, unknown>;
  if (typeof de !== 'string' || typeof texto !== 'string' || tipo) return null;
  const nombre = de.toLowerCase();
  if (!Object.hasOwn(QUIEN, nombre)) return null;
  if (typeof ts !== 'number' || !(ts > 0 && ts < SEGUNDOS_MAX)) return null;
  // Por caracteres completos: un corte a la mitad de uno dejaría basura
  const letras = texto.length > CANAL_TEXTO_MAX ? Array.from(texto) : null;
  const cortado = !!letras && letras.length > CANAL_TEXTO_MAX;
  return {
    de: QUIEN[nombre],
    ts: Math.round(ts * 1000),
    texto: cortado ? letras.slice(0, CANAL_TEXTO_MAX).join('') : texto,
    cortado,
  };
}

/** El contenido de un mensaje, o null si no es un archivo normal o es muy grande. Un enlace no se sigue. */
async function leerMensaje(file: string): Promise<string | null> {
  const s = await fs.promises.lstat(file);
  if (!s.isFile() || s.size > CANAL_BYTES_MAX) return null;
  // Donde existe (no en Windows), abrirlo también falla si en medio se volvió un enlace
  const f = await fs.promises.open(file, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW ?? 0));
  try {
    const buf = Buffer.alloc(CANAL_BYTES_MAX + 1);
    let n = 0;
    while (n < buf.length) {
      const { bytesRead } = await f.read(buf, n, buf.length - n, n);
      if (!bytesRead) break;
      n += bytesRead;
    }
    return n > CANAL_BYTES_MAX ? null : buf.toString('utf8', 0, n);
  } finally {
    await f.close();
  }
}

export function createCanal(opts: CanalOptions) {
  // Por nombre exacto: otra carpeta, aunque empiece igual, no es este canal
  const carpeta =
    opts.carpeta && path.basename(path.resolve(opts.carpeta)) === CANAL_CARPETA
      ? path.resolve(opts.carpeta)
      : undefined;
  const dir = carpeta && path.join(carpeta, CANAL_MENSAJES);

  let hay = false;
  /** Lo que había de clave en la última vuelta (nada antes de la primera). */
  let conClave: boolean | undefined;
  let mensajes: Mensaje[] = [];
  /** Lo ya leído, por nombre de archivo (un mensaje no cambia). null: no es de la plática. */
  let leidos = new Map<string, Mensaje | null>();
  let leyendo: Promise<void> | undefined;

  /** Los nombres de los mensajes más nuevos, del más viejo al más nuevo; null si la carpeta no está. */
  async function nombres(): Promise<string[] | null> {
    if (!carpeta || !dir) return null;
    try {
      for (const d of [carpeta, dir]) if (!(await fs.promises.lstat(d)).isDirectory()) return null;
      return (await fs.promises.readdir(dir))
        .map((n) => ({ n, ts: Number(NOMBRE.exec(n)?.[1]) }))
        .filter((x) => x.ts < SEGUNDOS_MAX)
        .sort((x, y) => x.ts - y.ts || (x.n < y.n ? -1 : 1))
        .slice(-CANAL_MENSAJES_MAX)
        .map((x) => x.n);
    } catch {
      return null;
    }
  }

  async function vuelta(): Promise<void> {
    const lista = await nombres();
    const ahora = new Map<string, Mensaje | null>();
    for (const n of lista ?? []) {
      const ya = leidos.get(n);
      if (ya !== undefined) {
        ahora.set(n, ya);
        continue;
      }
      try {
        const crudo = await leerMensaje(path.join(dir!, n));
        ahora.set(n, crudo === null ? null : entender(JSON.parse(crudo)));
      } catch {
        // A medio copiar (o se fue en medio): se intenta en la siguiente vuelta
      }
    }
    // Sin canal no se mira la clave: esa carpeta manda si se toca el disco
    const clave = !!carpeta && revisarClave();
    const cambio =
      (conClave !== undefined && conClave !== clave) ||
      hay !== !!lista ||
      ahora.size !== leidos.size ||
      [...ahora.keys()].some((n) => !leidos.has(n));
    leidos = ahora;
    hay = !!lista;
    conClave = clave;
    if (!cambio) return;
    mensajes = [...ahora.values()]
      .filter((m): m is Mensaje => m !== null)
      .sort((x, y) => x.ts - y.ts);
    opts.onCambio?.();
  }

  // Si el disco no deja guardar que se volvieron a ocultar, esta corrida los oculta igual
  let forzarOculto = false;
  function apagado(): boolean {
    if (forzarOculto) return false;
    try {
      const d = JSON.parse(fs.readFileSync(opts.archivo, 'utf8')) as { ocultarTextos?: unknown };
      return d?.ocultarTextos === false;
    } catch {
      return false;
    }
  }

  function guardar(ocultar: boolean): void {
    if (ocultar) forzarOculto = true;
    try {
      escribirArchivo(opts.archivo, { version: 1, ocultarTextos: ocultar });
      forzarOculto = false;
    } catch (err) {
      console.warn(`${LOG_PREFIX} No pude guardar el interruptor:`, (err as Error).message);
    }
  }

  /** ¿Hay clave? Sin ella, un interruptor apagado se vuelve a prender en el archivo, para cuando pongan otra. */
  function revisarClave(): boolean {
    const clave = opts.hayClave();
    if (!clave && apagado()) guardar(true);
    return clave;
  }

  return {
    /** Lee lo nuevo de la carpeta (una vuelta a la vez). */
    leer(): Promise<void> {
      leyendo ??= vuelta().finally(() => {
        leyendo = undefined;
      });
      return leyendo;
    },

    /** Lo que recibe una página. `conTextos`: el candado está abierto para ella. undefined: sin canal que leer. */
    estado(conTextos: boolean): MandoCanal | undefined {
      if (!carpeta) return undefined;
      const clave = revisarClave();
      const ocultarTextos = !clave || !apagado();
      const ver = conTextos && !ocultarTextos;
      return {
        hay,
        ocultarTextos,
        mensajes: mensajes.map(({ de, ts, texto, cortado }) => ({
          de,
          ts,
          ...(ver ? { texto, ...(cortado ? { cortado } : {}) } : {}),
        })),
      };
    },

    /** El interruptor «ocultar textos». Sin clave no se apaga; quién puede apagarlo lo decide quien llama. */
    ocultarTextos(ocultar: boolean): void {
      if (!ocultar && !revisarClave()) return;
      guardar(ocultar);
    },

    /** Vuelve a mirar la clave (y prende el interruptor si ya no hay): antes de que alguien ponga una nueva. */
    revisarClave(): void {
      if (carpeta) revisarClave();
    },
  };
}
