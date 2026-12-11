import type {
  ConnectionInfo,
  PiezaConexion,
  TableroConexiones,
} from '../../../core/src/messages.js';
import { GOOGLE_CALENDAR_SCOPE, GOOGLE_TASKS_SCOPE } from '../../google/server/constants.js';
import type { DireccionOtra, Resultado, SaludOtra } from './comprobaciones.js';
import { urlDe } from './comprobaciones.js';
import { ENCENDIDO_FILAS } from './constants.js';
import type { Encendido } from './encendido.js';

/** What the board knows of the office's Google session (features/google), without keys or emails. */
export interface GoogleVista {
  configured: boolean;
  connected: boolean;
  hasScope(scope: string): boolean;
  reconnectInDays(): number | undefined;
}

/** A check's result and when it ran. */
export type Revisado = Resultado & {
  revisada: string;
  /** How to fix it here, with the data the check found (the walk to the other machine). */
  arreglo?: string[];
  /** Which machine has the problem, when the row's direction doesn't say it. */
  falla?: 'esta' | 'otra';
};

export interface TableroInput {
  /** When the features were last asked (their rows' "checked at"). */
  ahora: string;
  /** Every feature's report (features/conexiones). */
  conexiones: readonly ConnectionInfo[];
  servidor: Revisado;
  arranque: Revisado;
  hooks: Revisado;
  otra: { [K in keyof SaludOtra]: Revisado };
  /** The walk to the other machine; absent when this office's checks don't do it. */
  encendido?: { [K in keyof Encendido]: Revisado };
  google: GoogleVista | null;
  nombres: { esta: string; otra: string };
  direccion: DireccionOtra | null;
}

/** Rows that come from a feature's report but belong to a group other than the rooms'. */
const DE_OFICINA = new Set(['herdr']);

/** Start-up order of the fixed pieces: what the others need goes first. The rooms follow, from ORDEN_CUARTOS. */
const ORDEN: Record<string, number> = {
  servidor: 10,
  hooks: 20,
  arranque: 30,
  herdr: 40,
  google: 50,
  'google-calendario': 51,
  'google-tareas': 52,
  'google-contactos': 53,
  [ENCENDIDO_FILAS.tailscale]: 55,
  [ENCENDIDO_FILAS.ssh]: 56,
  [ENCENDIDO_FILAS.herdr]: 57,
  [ENCENDIDO_FILAS.herdrVuelta]: 58,
  [ENCENDIDO_FILAS.teclado]: 59,
  'otra-red': 60,
  'otra-oficina': 61,
  'otra-herdr': 62,
};
const ORDEN_CUARTOS = 100;

const NECESITA: Record<string, string[]> = {
  hooks: ['servidor'],
  'google-calendario': ['google'],
  'google-tareas': ['google'],
  'google-contactos': ['google'],
  [ENCENDIDO_FILAS.ssh]: [ENCENDIDO_FILAS.tailscale],
  [ENCENDIDO_FILAS.herdr]: [ENCENDIDO_FILAS.ssh],
  [ENCENDIDO_FILAS.herdrVuelta]: [ENCENDIDO_FILAS.ssh],
  [ENCENDIDO_FILAS.teclado]: [ENCENDIDO_FILAS.tailscale],
  'otra-oficina': ['otra-red'],
  'otra-herdr': ['otra-oficina'],
};

function fila(
  id: string,
  grupo: PiezaConexion['grupo'],
  nombre: string,
  r: Revisado,
  extra: Partial<PiezaConexion> = {},
): PiezaConexion {
  return {
    id,
    grupo,
    nombre,
    estado: r.estado,
    detalle: r.detalle,
    revisada: r.revisada,
    ...(r.paso !== undefined ? { paso: r.paso } : {}),
    ...(r.arreglo?.length && r.estado !== 'ok' ? { arreglo: r.arreglo } : {}),
    ...(r.falla && r.estado !== 'ok' ? { falla: r.falla } : {}),
    orden: ORDEN[id] ?? ORDEN_CUARTOS,
    ...(NECESITA[id] ? { necesita: NECESITA[id] } : {}),
    ...extra,
  };
}

/** The session and its permissions: what is missing says which step of the guide comes next. */
function filasGoogle(g: GoogleVista | null, ahora: string): PiezaConexion[] {
  const sesion: Revisado = !g?.configured
    ? { estado: 'off', detalle: 'Faltan las llaves de la app de Google', paso: 0, revisada: ahora }
    : !g.connected
      ? { estado: 'off', detalle: 'Hay llaves, falta conectar la cuenta', paso: 1, revisada: ahora }
      : (() => {
          const d = g.reconnectInDays();
          return d === undefined
            ? { estado: 'ok' as const, detalle: 'Conectada', revisada: ahora }
            : {
                estado: 'warn' as const,
                detalle: d === 0 ? 'La sesión vence hoy' : `La sesión vence en ${d} día`,
                paso: 2,
                revisada: ahora,
              };
        })();
  const permiso = (scope: string | null, quien: string): Revisado => {
    if (!scope)
      return {
        estado: 'idea',
        detalle: 'Ningún cuarto lo usa todavía: la oficina no lo pide',
        revisada: ahora,
      };
    if (!g?.connected)
      return { estado: 'off', detalle: 'Primero la sesión de Google', paso: 0, revisada: ahora };
    return g.hasScope(scope)
      ? { estado: 'ok', detalle: `Concedido (${quien})`, revisada: ahora }
      : { estado: 'off', detalle: 'No se concedió al conectar', paso: 1, revisada: ahora };
  };
  return [
    fila('google', 'cuentas', 'Sesión de Google', sesion),
    fila(
      'google-calendario',
      'cuentas',
      'Permiso: calendario',
      permiso(GOOGLE_CALENDAR_SCOPE, 'Agenda, Qué viene, Frasco, Jardín'),
      { guia: 'google-permiso' },
    ),
    fila(
      'google-tareas',
      'cuentas',
      'Permiso: tareas',
      permiso(GOOGLE_TASKS_SCOPE, 'Lista del HQ, Jardín'),
      { guia: 'google-permiso' },
    ),
    fila('google-contactos', 'cuentas', 'Permiso: contactos', permiso(null, ''), {
      guia: 'google-permiso',
    }),
  ];
}

/**
 * The board's rows: this office, the other machine, the accounts and what each room needs (every feature's report,
 * as it gave it). A room's row that is off points at its guide's first step, one that needs attention at its second.
 */
export function armarTablero(i: TableroInput): TableroConexiones {
  const piezas: PiezaConexion[] = [
    fila('servidor', 'oficina', 'Servidor de la oficina', i.servidor),
    fila('hooks', 'oficina', 'Hooks de Claude Code', i.hooks),
    fila('arranque', 'oficina', 'Arranque', i.arranque),
  ];
  let cuarto = 0;
  for (const c of i.conexiones) {
    if (c.id === 'google') continue; // its own rows, with the session's details
    const paso = c.state === 'off' ? 0 : c.state === 'warn' ? 1 : undefined;
    const r: Revisado = {
      estado: c.state,
      detalle: c.detail ?? '',
      revisada: i.ahora,
      ...(paso !== undefined ? { paso } : {}),
    };
    if (DE_OFICINA.has(c.id)) {
      piezas.push(fila(c.id, 'oficina', c.name, r));
      continue;
    }
    piezas.push(
      fila(c.id, 'cuartos', c.name, r, {
        cuarto: c.feature,
        orden: ORDEN_CUARTOS + cuarto++,
        ...(c.usage ? { uso: c.usage } : {}),
        ...(/google/i.test(`${c.auth} ${c.name}`) ? { necesita: ['google'] } : {}),
      }),
    );
  }
  piezas.push(...filasGoogle(i.google, i.ahora));
  if (i.encendido) {
    const e = i.encendido;
    piezas.push(
      fila(ENCENDIDO_FILAS.tailscale, 'otra', 'Tailscale en las dos', e.tailscale),
      fila(ENCENDIDO_FILAS.ssh, 'otra', `SSH hacia ${i.nombres.otra}`, e.ssh),
      fila(ENCENDIDO_FILAS.herdr, 'otra', `herdr: ${i.nombres.esta} → ${i.nombres.otra}`, e.herdr),
      fila(
        ENCENDIDO_FILAS.herdrVuelta,
        'otra',
        `herdr: ${i.nombres.otra} → ${i.nombres.esta}`,
        e.herdrVuelta,
        { guia: ENCENDIDO_FILAS.herdr },
      ),
      fila(ENCENDIDO_FILAS.teclado, 'otra', 'Teclado compartido (Deskflow)', e.teclado),
    );
  }
  piezas.push(
    fila('otra-red', 'otra', 'Red hasta la otra máquina', i.otra.red),
    fila(
      'otra-oficina',
      'otra',
      i.nombres.otra,
      i.otra.oficina,
      i.otra.oficina.estado !== 'ok' && i.direccion ? { falla: 'otra' } : {},
    ),
    fila('otra-herdr', 'otra', 'Herdr de la otra máquina', i.otra.herdr),
  );
  const arriba = i.otra.oficina.estado === 'ok';
  return {
    piezas,
    estaOficina: { nombre: i.nombres.esta },
    otraOficina: {
      nombre: i.nombres.otra,
      configurada: i.direccion !== null,
      estado: !i.direccion ? 'off' : i.otra.oficina.estado,
      // A page only where there is a direct way: an office asked over SSH can't be opened from here
      ...(arriba && i.direccion && !i.otra.oficina.porSsh ? { url: urlDe(i.direccion) } : {}),
    },
  };
}
