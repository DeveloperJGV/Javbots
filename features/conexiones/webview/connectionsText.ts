import type {
  ConnectionInfo,
  PiezaConexion as Pieza,
  TableroConexiones,
} from '../../../core/src/messages.js';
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
  if (o.estado !== 'ok' || !o.url) return 'No responde ahora: mira la guía de esa fila.';
  return null;
}
