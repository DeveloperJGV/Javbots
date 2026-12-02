/**
 * The HQ workshop (features/mando): the owner's devices, read from ~/.pixel-agents/taller.json. Shared by the server
 * (which keeps the file) and the page (which searches it and puts the devices on the room's furniture).
 */

/** The kinds of device, each with its own pixel drawing (webview/tallerIconos.ts, made by arte/iconos.py). */
export const TALLER_TIPOS = [
  'computadora',
  'telefono',
  'placa',
  'audio',
  'router',
  'capturadora',
  'camara',
  'sensor',
  'otro',
] as const;
export type TallerTipo = (typeof TALLER_TIPOS)[number];

/** How a device is: por-probar ones go on the bench first; the rest fill the shelf. */
export const TALLER_ESTADOS = [
  'por-probar',
  'funciona',
  'en-uso',
  'descompuesto',
  'guardado',
] as const;
export type TallerEstado = (typeof TALLER_ESTADOS)[number];

export const esTipo = (v: unknown): v is TallerTipo =>
  typeof v === 'string' && (TALLER_TIPOS as readonly string[]).includes(v);
export const esEstado = (v: unknown): v is TallerEstado =>
  typeof v === 'string' && (TALLER_ESTADOS as readonly string[]).includes(v);

/** A device's id: lowercase letters, digits and dashes (it goes in a task's origin and in its photo's name). */
export const ID_RE = /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/;

/** The origin of a task that came from one of a device's ideas (FORMATO-MANDO v1 §7). */
export const origenTaller = (id: string): string => `taller:${id}`;

/** An id from a name: no accents, lowercase, dashes; "aparato" when nothing is left. */
export function idDeNombre(nombre: string): string {
  const s = nombre
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
    .replace(/-+$/, '');
  return s || 'aparato';
}

/** What the search and the filters look at in a device. */
export interface AparatoBuscable {
  id: string;
  nombre: string;
  tipo: string;
  estado: string;
  notas: string;
  ideas: { texto: string }[];
}

export interface FiltroTaller {
  texto?: string;
  tipo?: string;
  estado?: string;
}

/** Lowercase, without accents and with single spaces, so "Telefono" finds "teléfono". */
export const normalizar = (s: string): string =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

/**
 * The devices that match: every word of the search must be in its name, kind, notes or ideas; the kind and state
 * filters must match exactly (empty: any). Keeps the order it was given.
 */
export function filtrarAparatos<T extends AparatoBuscable>(
  aparatos: readonly T[],
  f: FiltroTaller,
): T[] {
  const palabras = normalizar(f.texto ?? '')
    .split(' ')
    .filter(Boolean);
  return aparatos.filter((a) => {
    if (f.tipo && a.tipo !== f.tipo) return false;
    if (f.estado && a.estado !== f.estado) return false;
    if (palabras.length === 0) return true;
    const texto = normalizar([a.nombre, a.tipo, a.notas, ...a.ideas.map((i) => i.texto)].join(' '));
    return palabras.every((p) => texto.includes(p));
  });
}

/**
 * Which devices the room shows, as many as fit: the bench takes the ones waiting to be tried (por-probar), in the
 * file's order; the shelf takes the rest, then whatever didn't fit on the bench. Returns ids.
 */
export function repartirMuebles(
  aparatos: readonly { id: string; estado: string }[],
  banco: number,
  estante: number,
): { banco: string[]; estante: string[]; fuera: number } {
  const porProbar = aparatos.filter((a) => a.estado === 'por-probar');
  const enBanco = porProbar.slice(0, banco).map((a) => a.id);
  const puestos = new Set(enBanco);
  const resto = [
    ...aparatos.filter((a) => a.estado !== 'por-probar'),
    ...porProbar.filter((a) => !puestos.has(a.id)),
  ];
  const enEstante = resto.slice(0, estante).map((a) => a.id);
  return {
    banco: enBanco,
    estante: enEstante,
    fuera: aparatos.length - enBanco.length - enEstante.length,
  };
}
