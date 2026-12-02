/** Projects' pending items and pending notes, read from their text (PLAN.md and pendiente-*.md). Pure, no disk. */

/** Longest text kept for one item (a longer one is cut). */
export const PENDIENTE_MAX = 300;

/** Headings whose bullets count as pending items when a plan has no checkboxes. */
const ENCABEZADO_PENDIENTES_RE =
  /(^|[^\p{L}])(pendientes?|faltan?|siguientes?|por hacer)([^\p{L}]|$)/iu;
const ENCABEZADO_RE = /^(#{1,6})\s+(.*?)\s*#*\s*$/;
const CASILLA_RE = /^\s*[-*+]\s+\[([ xX])\]\s+(.*)$/;
const VINETA_RE = /^(\s*)(?:[-*+]|\d+[.)])\s+(.*)$/;
const CERCA_RE = /^\s*(```|~~~)/;

/** An item's text, tidy: no bold or code marks, spaces collapsed, cut to PENDIENTE_MAX. */
export function limpiarPendiente(texto: string): string {
  const t = texto
    .replace(/\*\*|__|`/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return t.length > PENDIENTE_MAX ? `${t.slice(0, PENDIENTE_MAX - 1)}…` : t;
}

/**
 * A plan's pending items: its open checkboxes (`- [ ]`); a plan with no checkboxes at all, the top-level bullets under
 * headings like «Pendientes», «Falta», «Siguiente» or «Por hacer». Code blocks are skipped.
 */
export function pendientesDePlan(texto: string): string[] {
  const lineas = texto.replace(/\r\n?/g, '\n').split('\n');
  const abiertas: string[] = [];
  let hayCasillas = false;
  const bajoEncabezado: string[] = [];
  let nivelSeccion = 0; // > 0 while inside a "pending" section
  let sangria: number | undefined; // the section's top-level bullets
  let enCodigo = false;

  for (const linea of lineas) {
    if (CERCA_RE.test(linea)) {
      enCodigo = !enCodigo;
      continue;
    }
    if (enCodigo) continue;

    const casilla = CASILLA_RE.exec(linea);
    if (casilla) {
      hayCasillas = true;
      const t = limpiarPendiente(casilla[2]);
      if (casilla[1] === ' ' && t) abiertas.push(t);
      continue;
    }

    const enc = ENCABEZADO_RE.exec(linea);
    if (enc) {
      const nivel = enc[1].length;
      if (nivelSeccion && nivel <= nivelSeccion) nivelSeccion = 0;
      if (!nivelSeccion && ENCABEZADO_PENDIENTES_RE.test(enc[2])) {
        nivelSeccion = nivel;
        sangria = undefined;
      }
      continue;
    }

    if (!nivelSeccion) continue;
    const v = VINETA_RE.exec(linea);
    if (!v) continue;
    const s = v[1].replace(/\t/g, '    ').length;
    if (sangria === undefined) sangria = s;
    if (s > sangria) continue; // a sub-bullet belongs to the one above
    const t = limpiarPendiente(v[2]);
    if (t) bajoEncabezado.push(t);
  }
  return hayCasillas ? abiertas : bajoEncabezado;
}

/** A note's `description` from its YAML frontmatter (`---` … `---`); undefined without one. */
export function descripcionDeNota(texto: string): string | undefined {
  const t = texto.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  if (!t.startsWith('---\n')) return undefined;
  const fin = t.indexOf('\n---', 4);
  if (fin < 0) return undefined;
  for (const linea of t.slice(4, fin).split('\n')) {
    const m = /^description:\s*(.*)$/.exec(linea);
    if (!m) continue;
    let v = m[1].trim();
    if (v.length >= 2 && (v[0] === '"' || v[0] === "'") && v.endsWith(v[0])) v = v.slice(1, -1);
    v = v.replace(/\\(["\\])/g, '$1');
    return v ? limpiarPendiente(v) : undefined;
  }
  return undefined;
}

/**
 * A folder or note name as a mark's origin value (FORMATO-MANDO v1 §2: no spaces, no `]`): those, and `%`, go as
 * `%XX`. Names without them stay as they are.
 */
export function codificarNombre(nombre: string): string {
  return nombre.replace(
    /[%\s\]]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')}`,
  );
}

/** The origin of an item uploaded from a project's plan, or from a pending note (its file name, without `.md`). */
export const origenProyecto = (carpeta: string): string => `proyecto:${codificarNombre(carpeta)}`;
export const origenNota = (nota: string): string => `cerebro:${codificarNombre(nota)}`;

/** Two titles are the same task when they match with spaces collapsed. */
export const mismoTitulo = (a: string, b: string): boolean =>
  a.replace(/\s+/g, ' ').trim() === b.replace(/\s+/g, ' ').trim();
