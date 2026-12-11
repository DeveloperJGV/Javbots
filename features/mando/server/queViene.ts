import * as fs from 'fs';

import type { MandoListaEstado, MandoOrigen, MandoQueViene } from '../../../core/src/messages.js';
import { GoogleApiError, GoogleReconnectNeeded } from '../../google/server/googleAccount.js';
import {
  armarRenglones,
  type AvisoFarmaciaHQ,
  type AvisoFrasco,
  type EventoCal,
  leerEvento,
  ultimoDia,
} from '../core/queViene.js';
import { hoyDe, sumarDias } from '../core/repeticion.js';
import type { TareaGoogle, TareaMando } from '../core/tareas.js';
import {
  LOG_PREFIX,
  MANDO_UPCOMING_DAYS,
  MANDO_UPCOMING_DAYS_MAX,
  MANDO_UPCOMING_DAYS_MIN,
  MANDO_UPCOMING_MAX,
} from './constants.js';
import type { MandoFuente, Nombrado } from './tasksCliente.js';

/** What "what's coming" reads, from mando.json's `ajustes` (names live only there, never in the code). */
export interface AjustesQueViene {
  calendarios: string[];
  listas: string[];
  dias: number;
}

const nombres = (v: unknown): string[] =>
  Array.isArray(v)
    ? [
        ...new Set(
          v.filter((x): x is string => typeof x === 'string' && !!x.trim()).map((x) => x.trim()),
        ),
      ]
    : [];

/** The settings of "what's coming"; a missing or broken file is no error: nothing named, 14 days. */
export function leerAjustesQueViene(archivo: string): AjustesQueViene {
  let ajustes: Record<string, unknown> = {};
  try {
    const data = JSON.parse(fs.readFileSync(archivo, 'utf8')) as { ajustes?: unknown } | null;
    if (typeof data?.ajustes === 'object' && data.ajustes !== null)
      ajustes = data.ajustes as Record<string, unknown>;
  } catch {
    // No file yet, or a broken one: the defaults
  }
  const d = Number(ajustes.diasQueViene);
  const dias = Number.isInteger(d)
    ? Math.min(MANDO_UPCOMING_DAYS_MAX, Math.max(MANDO_UPCOMING_DAYS_MIN, d))
    : MANDO_UPCOMING_DAYS;
  return { calendarios: nombres(ajustes.calendarios), listas: nombres(ajustes.listas), dias };
}

/**
 * The date jar's notices that matter here: only when they are and whether they were seen. Their text only with
 * `conTexto` (the HQ lock open for someone), never otherwise.
 */
export function leerAvisosFrasco(archivo: string, conTexto = false): AvisoFrasco[] {
  try {
    const data = JSON.parse(fs.readFileSync(archivo, 'utf8')) as { avisos?: unknown } | null;
    if (!Array.isArray(data?.avisos)) return [];
    return data.avisos.flatMap((a: unknown): AvisoFrasco[] => {
      const o = (typeof a === 'object' && a !== null ? a : {}) as Record<string, unknown>;
      if (typeof o.cuando !== 'string') return [];
      return [
        {
          cuando: o.cuando,
          visto: typeof o.visto === 'string' ? o.visto : null,
          ...(conTexto && typeof o.texto === 'string' ? { texto: o.texto } : {}),
        },
      ];
    });
  } catch {
    return [];
  }
}

/** Same name, ignoring case and spaces at the ends. */
const igual = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export interface QueVieneOptions {
  fuente: MandoFuente | null;
  /** ~/.pixel-agents/mando.json (its ajustes). */
  archivo: string;
  /** ~/.pixel-agents/frasco.json */
  frasco: string;
  /** The HQ list as last read. */
  mando: () => readonly TareaMando[];
  now?: () => number;
  onCambio?: () => void;
  /** The pharmacy room's notices (features/farmacia); null or absent: the room isn't read. */
  farmacia?: () => readonly AvisoFarmaciaHQ[] | null;
}

/**
 * The HQ's "what's coming": reads the calendars and lists named in mando.json and keeps them in memory; the HQ list
 * and the date jar's notices are taken as they are when the page is told. Never writes anywhere, never notifies.
 */
export function createMandoQueViene(opts: QueVieneOptions) {
  const now = opts.now ?? Date.now;
  let estado: MandoListaEstado = 'cargando';
  let detalle: string | undefined;
  let leida: string | undefined;
  let leidoPara: AjustesQueViene | undefined;
  let faltan = new Set<string>();
  let eventos: { nombre: string; evento: EventoCal }[] = [];
  let tareas: { nombre: string; tarea: TareaGoogle }[] = [];
  let corriendo: Promise<void> | undefined;

  async function leerAhora(): Promise<void> {
    const ajustes = leerAjustesQueViene(opts.archivo);
    const ef = opts.fuente?.estado() ?? 'sinLlaves';
    const lectura = opts.fuente?.lectura;
    leidoPara = ajustes;
    if (!opts.fuente || ef !== 'ok') {
      estado = ef === 'ok' ? 'sinLlaves' : ef;
      detalle = undefined;
      eventos = [];
      tareas = [];
      faltan = new Set();
      opts.onCambio?.();
      return;
    }
    const hoy = hoyDe(now());
    const [y, m, d] = hoy.split('-').map(Number);
    const desde = new Date(y, m - 1, d);
    const [y2, m2, d2] = sumarDias(ultimoDia(hoy, ajustes.dias), 1).split('-').map(Number);
    const hasta = new Date(y2, m2 - 1, d2);
    const nuevosEventos: typeof eventos = [];
    const nuevasTareas: typeof tareas = [];
    const nuevasFaltas = new Set<string>();
    const errores: string[] = [];
    let sinSesion = false;
    const fallo = (clave: string, nombre: string, err: unknown) => {
      nuevasFaltas.add(clave);
      if (err instanceof GoogleReconnectNeeded) sinSesion = true;
      else if (err instanceof GoogleApiError && err.status === 403)
        errores.push(`sin permiso para «${nombre}»`);
      else errores.push(`«${nombre}»: ${(err as Error).message}`);
      console.warn(`${LOG_PREFIX} Qué viene: no pude leer ${clave}:`, (err as Error).message);
    };

    if (lectura && ajustes.calendarios.length) {
      let todos: Nombrado[] = [];
      try {
        todos = await lectura.calendarios();
      } catch (err) {
        for (const n of ajustes.calendarios) fallo(`c:${n}`, n, err);
      }
      for (const nombre of ajustes.calendarios) {
        if (nuevasFaltas.has(`c:${nombre}`)) continue;
        const cal = todos.find((c) => igual(c.nombre, nombre));
        if (!cal) {
          nuevasFaltas.add(`c:${nombre}`);
          continue;
        }
        try {
          for (const raw of await lectura.eventos(cal.id, desde, hasta)) {
            const e = leerEvento(raw);
            if (e) nuevosEventos.push({ nombre, evento: e });
          }
        } catch (err) {
          fallo(`c:${nombre}`, nombre, err);
        }
      }
    }
    if (lectura && ajustes.listas.length) {
      let todas: Nombrado[] = [];
      try {
        todas = await lectura.listas();
      } catch (err) {
        for (const n of ajustes.listas) fallo(`l:${n}`, n, err);
      }
      for (const nombre of ajustes.listas) {
        if (nuevasFaltas.has(`l:${nombre}`)) continue;
        const l = todas.find((x) => igual(x.nombre, nombre));
        if (!l) {
          nuevasFaltas.add(`l:${nombre}`);
          continue;
        }
        try {
          for (const t of await lectura.pendientes(l.id)) nuevasTareas.push({ nombre, tarea: t });
        } catch (err) {
          fallo(`l:${nombre}`, nombre, err);
        }
      }
    }

    eventos = nuevosEventos;
    tareas = nuevasTareas;
    faltan = nuevasFaltas;
    if (sinSesion) {
      estado = 'sinSesion';
      detalle = undefined;
    } else {
      estado = 'ok';
      detalle = errores.length ? `No pude leer ${errores.join('; ')}.` : undefined;
    }
    leida = new Date(now()).toISOString();
    opts.onCambio?.();
  }

  return {
    /** Reads the calendars and lists again (one read at a time: a call during a read waits for it). */
    leer(): Promise<void> {
      if (!corriendo)
        corriendo = leerAhora().finally(() => {
          corriendo = undefined;
        });
      return corriendo;
    },

    /** What the page may see; with `revelar`, the discreet rows' full texts go into it (the lock is open). */
    estado(revelar?: Map<string, string>): MandoQueViene {
      const ajustes = leerAjustesQueViene(opts.archivo);
      const hoy = hoyDe(now());
      // Names added or removed since the last read: those sources are left out until the next one
      const vigente = (lista: string[], nombre: string) => lista.some((n) => igual(n, nombre));
      const origenes: MandoOrigen[] = [{ tipo: 'mando', nombre: 'Lista del HQ' }];
      const indice = new Map<string, number>();
      for (const n of ajustes.calendarios) {
        indice.set(`c:${n}`, origenes.length);
        origenes.push({
          tipo: 'calendario',
          nombre: n,
          ...(faltan.has(`c:${n}`) || !leidoPara?.calendarios.includes(n) ? { falta: true } : {}),
        });
      }
      for (const n of ajustes.listas) {
        indice.set(`l:${n}`, origenes.length);
        origenes.push({
          tipo: 'lista',
          nombre: n,
          ...(faltan.has(`l:${n}`) || !leidoPara?.listas.includes(n) ? { falta: true } : {}),
        });
      }
      const frasco = origenes.length;
      origenes.push({ tipo: 'frasco', nombre: 'Frasco' });
      const avisosFarmacia = opts.farmacia?.() ?? null;
      const farmacia = origenes.length;
      if (avisosFarmacia) origenes.push({ tipo: 'farmacia', nombre: 'Farmacia' });
      // Before the first read the sources aren't missing: they are still loading
      if (!leidoPara || estado !== 'ok') for (const o of origenes) delete o.falta;

      const renglones = armarRenglones(
        {
          hoy,
          dias: ajustes.dias,
          origenes,
          frasco,
          eventos: eventos
            .filter((e) => vigente(ajustes.calendarios, e.nombre))
            .map((e) => ({ origen: indice.get(`c:${e.nombre}`) ?? 0, evento: e.evento })),
          tareas: tareas
            .filter((t) => vigente(ajustes.listas, t.nombre))
            .map((t) => ({ origen: indice.get(`l:${t.nombre}`) ?? 0, tarea: t.tarea })),
          mando: estado === 'ok' ? opts.mando() : [],
          avisos: leerAvisosFrasco(opts.frasco, revelar !== undefined),
          ...(avisosFarmacia ? { farmacia: { origen: farmacia, avisos: avisosFarmacia } } : {}),
        },
        revelar,
      ).slice(0, MANDO_UPCOMING_MAX);

      const out: MandoQueViene = {
        estado,
        simulado: opts.fuente?.simulado ?? false,
        hoy,
        dias: ajustes.dias,
        origenes,
        renglones,
      };
      if (!ajustes.calendarios.length && !ajustes.listas.length) out.sinAjustes = true;
      if (leida) out.leida = leida;
      if (detalle) out.detalle = detalle;
      return out;
    },
  };
}

export type MandoQueVieneMotor = ReturnType<typeof createMandoQueViene>;
