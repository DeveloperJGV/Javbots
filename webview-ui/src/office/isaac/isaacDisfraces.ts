/**
 * Isaac's costumes, from the video studio's catalog (features/estudio). Pure, no disk and no drawing.
 *
 * The catalog of finished videos groups the curtain clips («Cortinillas») by family, and every file name starts with
 * its family: «Isaac - rapida - horizontal.mp4», «Mordor - cierre - vertical.mp4», «Fortnite POV - …». Each family has
 * one costume. Families the table doesn't know give none, so a new family is quietly ignored until it gets its art.
 *
 * What he wears is a choice: «diario» (the default: one game costume a day, see disfrazDelDia), «ninguno» (Isaac as
 * drawn) or any of the 12 costumes by hand. A click on him is only for the dance; the choice is made in the wardrobe.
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
  'arcadia',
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
  arcadia: 'arcadia',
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
 * The costumes whose family has curtains in the catalog: one per known family, in the order of the files. The
 * wardrobe marks these; the daily mode rotates through the game ones.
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

/** The game costumes the daily mode rotates through, in rotation order. */
export const DISFRACES_DIARIO: readonly DisfrazIsaac[] = [
  'mordor',
  'guerra',
  'fortnite',
  'dbd',
  'snap',
  'arcadia',
];

/** What Isaac is set to wear: the daily game costume, nothing, or a costume picked by hand. */
export type EleccionDisfraz = 'diario' | 'ninguno' | DisfrazIsaac;

/** Whether a stored value is a valid choice (anything else falls back to «diario»). */
export function esEleccion(v: unknown): v is EleccionDisfraz {
  return v === 'diario' || v === 'ninguno' || (DISFRACES as readonly unknown[]).includes(v);
}

/** The local calendar day of a date as a number (days since 1970 by the wall clock, not by UTC). */
export function numeroDeDia(fecha: Date): number {
  return Math.floor(Date.UTC(fecha.getFullYear(), fecha.getMonth(), fecha.getDate()) / 86_400_000);
}

/**
 * The costume of the day: one of the game costumes whose family is already in the catalog (`disponibles`), rotating
 * in DISFRACES_DIARIO order, one per local day, so it changes at local midnight and is the same all day (a pure
 * function of the date). With no game family in the catalog yet: null (no costume).
 */
export function disfrazDelDia(
  disponibles: readonly DisfrazIsaac[],
  fecha: Date,
): DisfrazIsaac | null {
  const pool = DISFRACES_DIARIO.filter((d) => disponibles.includes(d));
  if (pool.length === 0) return null;
  return pool[((numeroDeDia(fecha) % pool.length) + pool.length) % pool.length];
}

/** The costume he wears for a choice: by hand as chosen (the catalog doesn't matter), «diario» by the date. */
export function disfrazPuesto(
  disponibles: readonly DisfrazIsaac[],
  eleccion: EleccionDisfraz,
  fecha: Date,
): DisfrazIsaac | null {
  if (eleccion === 'ninguno') return null;
  if (eleccion === 'diario') return disfrazDelDia(disponibles, fecha);
  return eleccion;
}
