import { randomBytes, scryptSync, timingSafeEqual } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';

import type { MandoCandado } from '../../../core/src/messages.js';
import {
  CANDADO_ABIERTO_MS,
  CANDADO_ESPERA_BASE_MS,
  CANDADO_ESPERA_MAX_MS,
  CANDADO_INTENTOS_LIBRES,
  CANDADO_KEYLEN,
  CANDADO_SCRYPT,
  CANDADO_VERSION,
} from './constants.js';

/** The lock's file: only a salted hash, never the code itself. */
interface CandadoArchivo {
  version: number;
  algoritmo: 'scrypt';
  sal: string;
  hash: string;
  N: number;
  r: number;
  p: number;
}

const CLAVE_OK = /^\d{4,8}$/;

function derivar(clave: string, sal: Buffer, p: { N: number; r: number; p: number }): Buffer {
  return scryptSync(clave, sal, CANDADO_KEYLEN, {
    N: p.N,
    r: p.r,
    p: p.p,
    maxmem: 64 * 1024 * 1024,
  });
}

function leer(file: string): CandadoArchivo | null {
  try {
    const d = JSON.parse(fs.readFileSync(file, 'utf8')) as Partial<CandadoArchivo>;
    if (
      d.algoritmo === 'scrypt' &&
      typeof d.sal === 'string' &&
      typeof d.hash === 'string' &&
      Number.isInteger(d.N) &&
      Number.isInteger(d.r) &&
      Number.isInteger(d.p)
    )
      return d as CandadoArchivo;
  } catch {
    // No lock yet, or a file that doesn't parse: no code set
  }
  return null;
}

function escribir(file: string, data: CandadoArchivo): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n', { mode: 0o600 });
  fs.renameSync(tmp, file);
}

/** Who opened the lock: any object that stands for one page's connection. */
export type Quien = object;

export interface CandadoOptions {
  archivo: string;
  now?: () => number;
  /** A connection's lock closed by itself (time ran out): tell that page. */
  onCierre?: (quien: Quien) => void;
  /** Cheaper hashing for tests. */
  scrypt?: { N: number; r: number; p: number };
}

/**
 * The HQ lock ("sin censura"): closed, the discreet rows say only "Hay algo"; opened with the owner's code, the
 * server sends their full text to that one connection for five minutes. The code is kept only as a salted scrypt
 * hash and never logged; wrong codes make the next try wait longer and longer (for every connection at once).
 */
export function createCandado(opts: CandadoOptions) {
  const now = opts.now ?? Date.now;
  const params = opts.scrypt ?? CANDADO_SCRYPT;
  const abiertos = new Map<Quien, { hasta: number; timer: ReturnType<typeof setTimeout> }>();
  const avisos = new Map<Quien, string>();
  let fallos = 0;
  let esperaHasta = 0;

  const esperaSeg = (): number => Math.max(0, Math.ceil((esperaHasta - now()) / 1000));

  /** Checks a code against the file; counts a wrong one. null: had to wait (nothing was checked). */
  function comprobar(clave: string): boolean | null {
    if (esperaSeg() > 0) return null;
    const a = leer(opts.archivo);
    if (!a) return false;
    let ok = false;
    if (CLAVE_OK.test(clave)) {
      const esperado = Buffer.from(a.hash, 'base64');
      const dado = derivar(clave, Buffer.from(a.sal, 'base64'), a);
      ok = esperado.length === dado.length && timingSafeEqual(esperado, dado);
    }
    if (ok) {
      fallos = 0;
      esperaHasta = 0;
      return true;
    }
    fallos++;
    if (fallos >= CANDADO_INTENTOS_LIBRES) {
      const extra = fallos - CANDADO_INTENTOS_LIBRES;
      esperaHasta =
        now() + Math.min(CANDADO_ESPERA_MAX_MS, CANDADO_ESPERA_BASE_MS * 2 ** Math.min(extra, 20));
    }
    return false;
  }

  const fallo = (quien: Quien, r: boolean | null): void => {
    avisos.set(
      quien,
      r === null
        ? 'Espera antes de intentar otra vez.'
        : esperaSeg() > 0
          ? 'Clave equivocada. Espera antes de intentar otra vez.'
          : 'Clave equivocada.',
    );
  };

  function cerrar(quien: Quien): void {
    const a = abiertos.get(quien);
    if (!a) return;
    clearTimeout(a.timer);
    abiertos.delete(quien);
  }

  return {
    configurado: (): boolean => leer(opts.archivo) !== null,

    /** Is it open for this connection right now? */
    abiertoPara(quien: Quien): boolean {
      const a = abiertos.get(quien);
      if (!a) return false;
      // Time ran out, or the code's file is gone or broken
      if (a.hasta <= now() || !leer(opts.archivo)) {
        cerrar(quien);
        return false;
      }
      return true;
    },

    /** The lock as one connection sees it (never the code or its hash). */
    estado(quien: Quien): MandoCandado {
      const abierto = this.abiertoPara(quien);
      const espera = esperaSeg();
      const aviso = avisos.get(quien);
      return {
        configurado: this.configurado(),
        abierto,
        ...(abierto
          ? { restante: Math.ceil(((abiertos.get(quien)?.hasta ?? 0) - now()) / 1000) }
          : {}),
        ...(espera > 0 ? { espera } : {}),
        ...(aviso ? { aviso } : {}),
      };
    },

    /** Sets the code the first time, or changes it with the current one. */
    poner(quien: Quien, clave: unknown, anterior: unknown): void {
      const nueva = typeof clave === 'string' ? clave : '';
      if (!CLAVE_OK.test(nueva)) {
        avisos.set(quien, 'La clave lleva de 4 a 8 números.');
        return;
      }
      if (this.configurado()) {
        const r = comprobar(typeof anterior === 'string' ? anterior : '');
        if (r !== true) {
          fallo(quien, r);
          return;
        }
      }
      const sal = randomBytes(16);
      escribir(opts.archivo, {
        version: CANDADO_VERSION,
        algoritmo: 'scrypt',
        sal: sal.toString('base64'),
        hash: derivar(nueva, sal, params).toString('base64'),
        ...params,
      });
      // A new code closes every open lock
      for (const q of [...abiertos.keys()]) cerrar(q);
      avisos.set(quien, 'Clave guardada.');
    },

    /** Opens it for this connection for five minutes. */
    abrir(quien: Quien, clave: unknown): void {
      if (!this.configurado()) {
        avisos.set(quien, 'Primero pon una clave.');
        return;
      }
      const r = comprobar(typeof clave === 'string' ? clave : '');
      if (r !== true) {
        fallo(quien, r);
        return;
      }
      cerrar(quien);
      const timer = setTimeout(() => {
        cerrar(quien);
        opts.onCierre?.(quien);
      }, CANDADO_ABIERTO_MS);
      timer.unref?.();
      abiertos.set(quien, { hasta: now() + CANDADO_ABIERTO_MS, timer });
      avisos.delete(quien);
    },

    /** "Cerrar ya", or the page went away. */
    cerrar(quien: Quien): void {
      cerrar(quien);
      avisos.delete(quien);
    },

    /** Forgets a connection that left. */
    olvidar(quien: Quien): void {
      cerrar(quien);
      avisos.delete(quien);
    },

    dispose(): void {
      for (const q of [...abiertos.keys()]) cerrar(q);
    },
  };
}

export type Candado = ReturnType<typeof createCandado>;
