import type {
  ConnectionInfo,
  PiezaConexion as Pieza,
  TableroConexiones,
} from '../../../core/src/messages.js';
import { SIN_REVISAR } from '../guia/guias.js';
import { STATE_ORDER } from './constants.js';

/** "hace 5 min", "hace 3 h", "hace 2 días"; empty without a date. */
export function sinceText(iso: string | undefined, now: Date): string {
  if (!iso) return '';
  const min = Math.max(0, Math.round((now.getTime() - Date.parse(iso)) / 60_000));
  if (min < 1) return 'ahora';
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.round(h / 24);
  return `hace ${d} ${d === 1 ? 'día' : 'días'}`;
}

/** Connections grouped by office feature (in the order they first appear), attention first inside each group. */
export function byFeature(
  connections: readonly ConnectionInfo[],
): Array<{ feature: string; items: ConnectionInfo[] }> {
  const groups = new Map<string, ConnectionInfo[]>();
  for (const c of connections) {
    const list = groups.get(c.feature) ?? [];
    list.push(c);
    groups.set(c.feature, list);
  }
  const rank = (c: ConnectionInfo) => STATE_ORDER.indexOf(c.state);
  return [...groups].map(([feature, items]) => ({
    feature,
    items: [...items].sort((a, b) => rank(a) - rank(b)),
  }));
}

/** "9 conexiones · 6 funcionando · 1 por atender · 2 ideas" */
export function summaryText(connections: readonly ConnectionInfo[]): string {
  const count = (s: ConnectionInfo['state']) => connections.filter((c) => c.state === s).length;
  const parts = [`${connections.length} conexiones`, `${count('ok')} funcionando`];
  if (count('warn')) parts.push(`${count('warn')} por atender`);
  if (count('off')) parts.push(`${count('off')} sin conectar`);
  if (count('idea')) parts.push(`${count('idea')} ${count('idea') === 1 ? 'idea' : 'ideas'}`);
  return parts.join(' · ');
}

/** "09:05": a check's time, always digital. Empty for a date that doesn't parse. */
export function horaDigital(iso: string | undefined): string {
  const d = iso ? new Date(iso) : null;
  if (!d || Number.isNaN(d.getTime())) return '';
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** How many pieces are green, yellow and red (planned ones don't count). */
export function conteo(piezas: readonly Pieza[]): {
  verde: number;
  amarillo: number;
  rojo: number;
  total: number;
} {
  const n = (s: Pieza['estado']) => piezas.filter((p) => p.estado === s).length;
  const verde = n('ok');
  const amarillo = n('warn');
  const rojo = n('off');
  return { verde, amarillo, rojo, total: verde + amarillo + rojo };
}

export const GRUPOS: ReadonlyArray<{ id: Pieza['grupo']; titulo: string }> = [
  { id: 'oficina', titulo: 'Esta oficina' },
  { id: 'otra', titulo: 'La otra máquina' },
  { id: 'cuentas', titulo: 'Cuentas' },
  { id: 'cuartos', titulo: 'Lo que necesita cada cuarto' },
];

/** The pieces of each group, in the board's order (rooms grouped by room); empty groups left out. */
export function porGrupo(
  piezas: readonly Pieza[],
): Array<{ id: Pieza['grupo']; titulo: string; piezas: Pieza[] }> {
  return GRUPOS.map((g) => ({
    ...g,
    piezas: piezas
      .filter((p) => p.grupo === g.id)
      .sort((a, b) => (a.cuarto ?? '').localeCompare(b.cuarto ?? '', 'es') || a.orden - b.orden),
  })).filter((g) => g.piezas.length > 0);
}

/** The start-up walk: what the others need first, then each room. */
export const enOrdenDeEncendido = (piezas: readonly Pieza[]): Pieza[] =>
  [...piezas].sort((a, b) => a.orden - b.orden);

/** "3 de 14 en verde · 2 en amarillo · 1 en rojo" */
export function resumenTablero(piezas: readonly Pieza[]): string {
  const c = conteo(piezas);
  const partes = [`${c.verde} de ${c.total} en verde`];
  if (c.amarillo) partes.push(`${c.amarillo} en amarillo`);
  if (c.rojo) partes.push(`${c.rojo} en rojo`);
  return partes.join(' · ');
}

/** Why the other office's button can't be used, or null when it can. */
export function porQueNoOtra(t: TableroConexiones): string | null {
  const o = t.otraOficina;
  if (!o.configurada)
    return 'Sin configurar: pon su dirección en los ajustes del HQ (mira la guía de «Red hasta la otra máquina»).';
  if (o.estado === 'ok' && !o.url)
    return `${o.nombre} contesta, pero solo desde su propia máquina: desde aquí no hay camino directo para abrirla.`;
  if (o.estado !== 'ok') return 'No responde ahora: mira la guía de esa fila.';
  return null;
}

/** One line between the two machines in the «las dos máquinas» scene. */
export interface Enlace {
  /** The board's piece behind it (its guide opens on a click). */
  id: string;
  titulo: string;
  /** Which way it goes: from this machine, back to it, or both. */
  sentido: 'ida' | 'vuelta' | 'ambos';
  estado: 'ok' | 'warn' | 'off' | 'pendiente';
  pieza: Pieza;
}

export interface DosMaquinasVista {
  enlaces: Enlace[];
  /** The worst of the lines: what the headline is painted with. */
  estado: Enlace['estado'];
  titular: string;
}

const ENLACES: ReadonlyArray<{
  id: string;
  sentido: Enlace['sentido'];
  titulo: (esta: string, otra: string) => string;
}> = [
  { id: 'otra-tailscale', sentido: 'ambos', titulo: () => 'Red privada (Tailscale)' },
  { id: 'otra-ssh', sentido: 'ida', titulo: (_, otra) => `Entrar a ${otra} (SSH)` },
  { id: 'otra-enlace', sentido: 'ida', titulo: (_, otra) => `Terminales de ${otra} (herdr)` },
  {
    id: 'otra-enlace-vuelta',
    sentido: 'vuelta',
    titulo: (esta) => `Terminales de ${esta} (herdr)`,
  },
  { id: 'otra-teclado', sentido: 'ambos', titulo: () => 'Teclado compartido' },
  { id: 'otra-oficina', sentido: 'ambos', titulo: () => 'Las dos oficinas' },
];

/** "a", "a y b", "a, b y c" */
const enumerar = (v: string[]): string =>
  v.length < 2 ? (v[0] ?? '') : `${v.slice(0, -1).join(', ')} y ${v[v.length - 1]}`;

/**
 * The scene of the two machines out of the board's pieces: its lines and a headline that counts only them (accounts
 * and rooms don't). Null when this office doesn't check the way to the other one.
 */
export function dosMaquinas(t: TableroConexiones): DosMaquinasVista | null {
  if (!t.piezas.some((p) => p.id === 'otra-tailscale')) return null;
  const enlaces: Enlace[] = [];
  for (const e of ENLACES) {
    const pieza = t.piezas.find((p) => p.id === e.id);
    if (!pieza || pieza.estado === 'idea') continue;
    enlaces.push({
      id: e.id,
      sentido: e.sentido,
      titulo: e.titulo(t.estaOficina.nombre, t.otraOficina.nombre),
      estado: pieza.detalle === SIN_REVISAR ? 'pendiente' : pieza.estado,
      pieza,
    });
  }
  if (enlaces.some((e) => e.estado === 'pendiente'))
    return { enlaces, estado: 'pendiente', titular: 'Revisando la conexión…' };
  const faltan = enlaces.filter((e) => e.estado !== 'ok');
  const estado = faltan.some((e) => e.estado === 'off') ? 'off' : faltan.length ? 'warn' : 'ok';
  const cuales = enumerar(faltan.map((e) => e.titulo));
  return {
    enlaces,
    estado,
    titular: !faltan.length
      ? 'Todo conectado'
      : faltan.length === 1
        ? `Falta 1 cosa: ${cuales}`
        : `Faltan ${faltan.length} cosas: ${cuales}`,
  };
}

/** How each machine's helper looks in «Las dos máquinas» (features/mando/webview/personajes/maquinas.ts). */
export type AnimoLado = 'contento' | 'senala' | 'atento' | 'dormido';

export interface AnimosDosMaquinas {
  aqui: { animo: AnimoLado; globo?: string };
  otra: { animo: AnimoLado; globo?: string };
}

/** A line's short name for a helper's bubble. */
const CORTO: Readonly<Record<string, string>> = {
  'otra-tailscale': 'la red',
  'otra-ssh': 'SSH',
  'otra-enlace': 'herdr',
  'otra-enlace-vuelta': 'herdr',
  'otra-teclado': 'el teclado',
  'otra-oficina': 'la oficina',
};

/** "Falta SSH", "Faltan SSH y herdr" (the same line counted once). */
function globoFalta(ids: string[]): string {
  const nombres = [...new Set(ids.map((id) => CORTO[id] ?? id))];
  return `${nombres.length === 1 ? 'Falta' : 'Faltan'} ${enumerar(nombres)}`;
}

/**
 * The two helpers' moods out of the scene. Everything linked: both happy. A line that fails is pointed at by the helper
 * of the machine that failed, with a short bubble, while the other one watches. The check says which one (`falla`);
 * when it doesn't, it's the side the line starts from (the other machine for one that comes back, `vuelta`). When nothing gets to the other machine
 * at all (`llega` false) it is asleep and this one points at it. While checking, both just watch.
 */
export function animosDosMaquinas(vista: DosMaquinasVista, llega: boolean): AnimosDosMaquinas {
  if (vista.estado === 'pendiente') return { aqui: { animo: 'atento' }, otra: { animo: 'atento' } };
  if (!llega)
    return { aqui: { animo: 'senala', globo: 'No contesta' }, otra: { animo: 'dormido' } };
  const faltan = vista.enlaces.filter((e) => e.estado !== 'ok');
  if (!faltan.length) return { aqui: { animo: 'contento' }, otra: { animo: 'contento' } };
  const lado = (otra: boolean) => {
    const suyos = faltan
      .filter((e) => (e.pieza.falla ? e.pieza.falla === 'otra' : e.sentido === 'vuelta') === otra)
      .map((e) => e.id);
    return suyos.length
      ? { animo: 'senala' as const, globo: globoFalta(suyos) }
      : { animo: 'atento' as const };
  };
  return { aqui: lado(false), otra: lado(true) };
}
