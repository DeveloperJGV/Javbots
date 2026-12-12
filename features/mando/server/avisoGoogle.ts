import * as fs from 'fs';

import {
  diaLocal,
  registroAhora,
  type RegistroAvisoGoogle,
  tocaAviso,
} from '../core/avisoGoogle.js';
import { AVISO_GOOGLE_CADA_DIAS, LOG_PREFIX } from './constants.js';
import { escribirArchivo } from './mandoArchivo.js';
import type { MandoFuente } from './tasksCliente.js';

export interface AvisoGoogleOptions {
  /** ~/.pixel-agents/mando-aviso-google.json: solo fechas. */
  archivo: string;
  /** De dónde viene la lista: sin ella no hay Google que recordar. */
  fuente: MandoFuente | null;
  now?: () => number;
}

function leer(file: string): RegistroAvisoGoogle | undefined {
  try {
    const r = JSON.parse(fs.readFileSync(file, 'utf8')) as Partial<RegistroAvisoGoogle> | null;
    const fecha = (v: unknown): v is string =>
      typeof v === 'string' && !Number.isNaN(Date.parse(v));
    if (!r || !fecha(r.desde) || !fecha(r.cuentaDesde)) return undefined;
    return {
      ...(fecha(r.sesion) ? { sesion: r.sesion } : {}),
      desde: r.desde,
      cuentaDesde: r.cuentaDesde,
    };
  } catch {
    return undefined;
  }
}

/** El recordatorio de Google: cada vez que se pregunta pone al día su archivo y dice si toca. */
export function createAvisoGoogle(opts: AvisoGoogleOptions) {
  const now = opts.now ?? Date.now;
  // Si el disco falla, la cuenta sigue en memoria (y «Sigue así» no vuelve a preguntar en esta corrida)
  let memoria: RegistroAvisoGoogle | undefined;

  const guardar = (r: RegistroAvisoGoogle | undefined) => {
    memoria = r;
    try {
      if (r) escribirArchivo(opts.archivo, { version: 1, ...r });
      else fs.rmSync(opts.archivo, { force: true });
    } catch (err) {
      console.warn(`${LOG_PREFIX} No pude guardar la fecha del aviso:`, (err as Error).message);
    }
  };

  function revisar(): { r?: RegistroAvisoGoogle; conectado: boolean } {
    const estado = opts.fuente?.estado();
    // Sin permiso de tareas la cuenta sigue conectada (calendario, Drive)
    const conectado = estado === 'ok' || estado === 'sinPermiso';
    if (!opts.fuente) return { conectado };
    const previo = leer(opts.archivo) ?? memoria;
    const r = registroAhora(previo, conectado, opts.fuente.conectadoDesde?.(), now());
    if (JSON.stringify(r) !== JSON.stringify(previo)) guardar(r);
    else memoria = r;
    return { r, conectado };
  }

  return {
    /** El día desde el que está conectado, solo cuando toca recordarlo. */
    pendiente(): { desde: string } | undefined {
      const { r, conectado } = revisar();
      if (!conectado || !r || !tocaAviso(r, now(), AVISO_GOOGLE_CADA_DIAS)) return undefined;
      return { desde: diaLocal(Date.parse(r.desde)) };
    },
    /** «Sigue así»: se cuentan otros días desde hoy. */
    seguir(): void {
      const { r, conectado } = revisar();
      if (conectado && r) guardar({ ...r, cuentaDesde: new Date(now()).toISOString() });
    },
  };
}
