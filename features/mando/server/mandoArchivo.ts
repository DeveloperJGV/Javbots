import * as fs from 'fs';
import * as path from 'path';

import { MANDO_DATA_VERSION } from './constants.js';

/**
 * ~/.pixel-agents/mando.json (FORMATO-MANDO v1 §3): a cache and local preferences, never the source of truth. Keys
 * this code doesn't know (and `ajustes`) are kept as they are when it writes.
 */
export interface MandoArchivo {
  version: number;
  lista?: { id?: string; leida?: string };
  tareas?: Record<string, { taskId: string; updated: string; visto?: boolean }>;
  ajustes?: Record<string, unknown>;
  [otra: string]: unknown;
}

/** nuevo: no file yet · ok · roto: doesn't parse (left alone) · versionMayor: newer than this code (only read). */
export type EstadoArchivo = 'nuevo' | 'ok' | 'roto' | 'versionMayor';

export function leerArchivo(file: string): { data: MandoArchivo; estado: EstadoArchivo } {
  let texto: string;
  try {
    texto = fs.readFileSync(file, 'utf8');
  } catch {
    return { data: { version: MANDO_DATA_VERSION }, estado: 'nuevo' };
  }
  try {
    const raw = JSON.parse(texto) as unknown;
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw))
      throw new Error('no es un objeto');
    const data = raw as MandoArchivo;
    const version = typeof data.version === 'number' ? data.version : MANDO_DATA_VERSION;
    return {
      data: { ...data, version },
      estado: version > MANDO_DATA_VERSION ? 'versionMayor' : 'ok',
    };
  } catch {
    return { data: { version: MANDO_DATA_VERSION }, estado: 'roto' };
  }
}

/** Atomic: a temporary file, then a rename (a crash never leaves half a file). */
export function escribirArchivo(file: string, data: MandoArchivo): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n', { mode: 0o600 });
  fs.renameSync(tmp, file);
}
