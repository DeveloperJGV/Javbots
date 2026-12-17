/**
 * Isaac's costumes, from the video studio's catalog (features/estudio). Pure, no disk and no drawing.
 *
 * The catalog of finished videos groups the curtain clips («Cortinillas») by family, and every file name starts with
 * its family: «Isaac - rapida - horizontal.mp4», «Mordor - cierre - vertical.mp4», «Fortnite POV - …». Each family has
 * one costume. Families the table doesn't know give none, so a new family is quietly ignored until it gets its art.
 *
 * Which one he wears: by default the costume of the newest curtain; a click on Isaac moves to the next one, and a
 * click past the last takes it off (the next click starts over). Without a catalog, or with no known family, he wears
 * nothing, as before costumes existed.
 */

/** The costumes there is art for (arte/isaac/disfraces.py), one per curtain family. */
export const DISFRACES = [
  'fiel',
  'ambiciosa',
  'isaac',
  'tormenta',
  'moneda',
  'sotano',
  'mordor',
  'guerra',
  'fortnite',
  'dbd',
  'snap',
] as const;

export type DisfrazIsaac = (typeof DISFRACES)[number];

/**
 * Family (normalized, see normalizarFamilia) → costume. Game families carry « POV» in the catalog; it is dropped
 * before looking here, so «Fortnite POV» and «Fortnite» are the same family.
 */
const POR_FAMILIA: Readonly<Record<string, DisfrazIsaac>> = {
  fiel: 'fiel',
  ambiciosa: 'ambiciosa',
  isaac: 'isaac',
  tormenta: 'tormenta',
  moneda: 'moneda',
  sotano: 'sotano',
  mordor: 'mordor',
  guerra: 'guerra',
  fortnite: 'fortnite',
  dbd: 'dbd',
  snap: 'snap',
};

/** A family as the table keys it: no accents, lower case, single spaces, without a trailing «POV». */
export function normalizarFamilia(familia: string): string {
  return familia
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\s*\bpov$/, '')
    .trim();
}

/**
 * The family a catalog file belongs to: the start of its name, before the first « - » (without the extension when
 * there is no dash). A path is reduced to its last part. Empty names give null.
 */
export function familiaDeArchivo(nombre: string): string | null {
  const archivo = (nombre.split(/[\\/]/).pop() ?? '').replace(/\.[^.]*$/, '');
  const familia = archivo.split(' - ')[0].trim();
  return familia || null;
}

/** The costume of a family, or null when there is no art for it. */
export function disfrazDeFamilia(familia: string): DisfrazIsaac | null {
  return POR_FAMILIA[normalizarFamilia(familia)] ?? null;
}

/**
 * The costumes Isaac can wear, from the curtain files of the catalog **newest first**: one per known family, in the
 * order its newest file comes. The first one is the default.
 */
export function disfracesDeArchivos(nombres: readonly string[]): DisfrazIsaac[] {
  const out: DisfrazIsaac[] = [];
  for (const n of nombres) {
    const familia = familiaDeArchivo(n);
    const d = familia === null ? null : disfrazDeFamilia(familia);
    if (d && !out.includes(d)) out.push(d);
  }
  return out;
}

/**
 * What Isaac has picked by clicking: undefined = nothing yet (he follows the newest curtain), null = he took the
 * costume off, or a costume.
 */
export type EleccionDisfraz = DisfrazIsaac | null | undefined;

/**
 * The costume he wears. With no choice, the default (the newest); a chosen costume the catalog no longer has falls
 * back to the default too. Null = Isaac as drawn.
 */
export function disfrazPuesto(
  disponibles: readonly DisfrazIsaac[],
  eleccion: EleccionDisfraz,
): DisfrazIsaac | null {
  if (eleccion === null) return null;
  if (eleccion !== undefined && disponibles.includes(eleccion)) return eleccion;
  return disponibles[0] ?? null;
}

/**
 * The choice after one click: the next costume, none after the last, and the first again after none. With no
 * costumes it stays as it is (Isaac keeps looking as drawn).
 */
export function siguienteDisfraz(
  disponibles: readonly DisfrazIsaac[],
  eleccion: EleccionDisfraz,
): EleccionDisfraz {
  if (disponibles.length === 0) return eleccion;
  const puesto = disfrazPuesto(disponibles, eleccion);
  if (puesto === null) return disponibles[0];
  const i = disponibles.indexOf(puesto);
  return i + 1 < disponibles.length ? disponibles[i + 1] : null;
}
