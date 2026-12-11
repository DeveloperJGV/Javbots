/**
 * The elevator in the floor plans (office/elevator): where it goes on each floor, the pieces that make room for it,
 * and the check that someone can walk up to its doors. Plain data and functions, no imports: the migration script
 * of saved plans (scripts/migrar-elevador.mjs) runs this same file with Node, and the tests check the factory plans.
 */

export interface Spot {
  col: number;
  row: number;
}

/** What a plan needs to know of a piece: its size in tiles and its top rows one can walk behind. */
export interface Footprint {
  w: number;
  h: number;
  /** Top rows that do not block (backgroundTiles). */
  bg: number;
}

export type FootprintOf = (type: string) => Footprint | null;

export interface PlanPiece {
  uid: string;
  type: string;
  col: number;
  row: number;
  [key: string]: unknown;
}

export interface PlanLayout {
  cols: number;
  rows: number;
  tiles: number[];
  furniture: PlanPiece[];
  [key: string]: unknown;
}

/** A piece that moves (to) or goes away (to: null) to make room; found by its type's start and its place. */
export interface Move {
  type: string;
  from: Spot;
  to: Spot | null;
}

export interface FloorPlan {
  /** For the messages. */
  label: string;
  moves: Move[];
  /** Top-left tile of the elevator piece (its top rows may hang above the map). */
  elevator: Spot;
}

export const ELEVATOR_TYPE = 'ELEVATOR';
export const ELEVATOR_UID = 'elevador';
const WALL = 0;
const VOID = 255;

/** Option A of the proposal (decided 11-dec-2026): columns 1-2, the top-left corner of each floor. */
export const ELEVATOR_PLANS: Record<string, FloorPlan> = {
  'layout.json': {
    label: 'Planta baja',
    moves: [{ type: 'HOLOCRON_SHELF', from: { col: 1, row: 0 }, to: null }],
    elevator: { col: 1, row: -1 },
  },
  'layout~agenda.json': {
    label: 'Personal',
    moves: [
      // The order matters: the cross takes the cabinet's old tile
      { type: 'FARMACIA_BOTIQUIN', from: { col: 4, row: 0 }, to: { col: 5, row: 0 } },
      { type: 'FARMACIA_CRUZ_GRANDE', from: { col: 1, row: 0 }, to: { col: 3, row: 0 } },
      { type: 'FARMACIA_VITRINA', from: { col: 1, row: 2 }, to: { col: 14, row: 2 } },
    ],
    elevator: { col: 1, row: -1 },
  },
  'layout~azotea.json': {
    label: 'Azotea',
    moves: [{ type: 'JARDIN_GREENHOUSE', from: { col: 1, row: 5 }, to: { col: 1, row: 6 } }],
    elevator: { col: 1, row: 2 },
  },
  'layout~mando.json': {
    label: 'HQ',
    moves: [],
    elevator: { col: 10, row: 12 },
  },
};

/** Sizes of every piece type found in the furniture manifests (groups and their members, any depth). */
export function footprintsFromManifests(manifests: unknown[]): Map<string, Footprint> {
  const out = new Map<string, Footprint>();
  const visit = (node: unknown, bg: number): void => {
    if (!node || typeof node !== 'object') return;
    const m = node as Record<string, unknown>;
    const ownBg = typeof m.backgroundTiles === 'number' ? m.backgroundTiles : bg;
    if (typeof m.id === 'string' && typeof m.footprintW === 'number') {
      out.set(m.id, { w: m.footprintW, h: Number(m.footprintH ?? 1), bg: ownBg });
    }
    if (Array.isArray(m.members)) for (const child of m.members) visit(child, ownBg);
  };
  for (const m of manifests) visit(m, 0);
  return out;
}

/** The size of a placed type ("X:left" is X mirrored); unknown types count as one tile. */
export function footprintLookup(sizes: Map<string, Footprint>): FootprintOf {
  return (type) => sizes.get(type) ?? sizes.get(type.split(':')[0]) ?? null;
}

const key = (col: number, row: number) => `${col},${row}`;

/** Tiles a piece covers (every row, background ones too: nothing may sit on top of another). */
function covers(p: PlanPiece, fp: Footprint | null): string[] {
  const f = fp ?? { w: 1, h: 1, bg: 0 };
  const out: string[] = [];
  for (let r = 0; r < f.h; r++) for (let c = 0; c < f.w; c++) out.push(key(p.col + c, p.row + r));
  return out;
}

/** Whether a piece hangs on the wall (as the elevator does): its bottom row on a wall tile. */
function tileAt(layout: PlanLayout, col: number, row: number): number {
  if (col < 0 || row < 0 || col >= layout.cols || row >= layout.rows) return VOID;
  return layout.tiles[row * layout.cols + col];
}

/** The tile right in front of the elevator's doors. */
export function elevatorFront(at: Spot, fp: Footprint): Spot {
  return { col: at.col + Math.floor(fp.w / 2), row: at.row + fp.h };
}

/**
 * Whether one can walk up to the elevator's doors: the tile in front of it is floor, free, and joined to most of
 * the floor (not shut in a corner). Null when it is fine, else what is wrong.
 */
export function frontProblem(layout: PlanLayout, footprintOf: FootprintOf): string | null {
  const piece = layout.furniture.find((p) => p.type.startsWith(ELEVATOR_TYPE));
  if (!piece) return 'no tiene elevador';
  const fp = footprintOf(piece.type);
  if (!fp) return 'no se conoce el tamaño del elevador';
  const blocked = new Set<string>();
  for (const p of layout.furniture) {
    const f = footprintOf(p.type) ?? { w: 1, h: 1, bg: 0 };
    for (let r = f.bg; r < f.h; r++)
      for (let c = 0; c < f.w; c++) blocked.add(key(p.col + c, p.row + r));
  }
  const walkable = (col: number, row: number) => {
    const t = tileAt(layout, col, row);
    return t !== WALL && t !== VOID && !blocked.has(key(col, row));
  };
  for (let c = 0; c < fp.w; c++) {
    if (tileAt(layout, piece.col + c, piece.row + fp.h - 1) !== WALL)
      return `el elevador no cuelga de un muro (${piece.col + c},${piece.row + fp.h - 1})`;
  }
  const front = elevatorFront(piece, fp);
  if (!walkable(front.col, front.row))
    return `la casilla de enfrente (${front.col},${front.row}) no está libre`;
  let total = 0;
  for (let r = 0; r < layout.rows; r++)
    for (let c = 0; c < layout.cols; c++) if (walkable(c, r)) total++;
  const seen = new Set([key(front.col, front.row)]);
  const queue: Spot[] = [front];
  while (queue.length) {
    const t = queue.pop()!;
    for (const [dc, dr] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const n = { col: t.col + dc, row: t.row + dr };
      const k = key(n.col, n.row);
      if (seen.has(k) || !walkable(n.col, n.row)) continue;
      seen.add(k);
      queue.push(n);
    }
  }
  if (seen.size * 2 < total)
    return `desde la casilla de enfrente solo se llega a ${seen.size} de ${total} casillas`;
  return null;
}

export interface MigrationResult {
  /** The plan with the elevator (null when nothing was changed). */
  layout: PlanLayout | null;
  /** What it did, or why it stopped. */
  notes: string[];
  ok: boolean;
}

/**
 * Puts the elevator in a saved plan: moves the pieces in its way and adds it. Repeatable: a plan that already has
 * an elevator is left as it is. Stops without changing anything when a piece is not where it should be, when its new
 * place is taken, or when the doors could not be reached walking.
 */
export function migratePlan(
  layout: PlanLayout,
  plan: FloorPlan,
  footprintOf: FootprintOf,
): MigrationResult {
  const notes: string[] = [];
  if (layout.furniture.some((p) => p.type.startsWith(ELEVATOR_TYPE)))
    return { layout: null, notes: ['ya tiene elevador: no se toca'], ok: true };
  const furniture = layout.furniture.map((p) => ({ ...p }));
  const fail = (why: string): MigrationResult => ({
    layout: null,
    notes: [...notes, why],
    ok: false,
  });
  const moved = new Set<PlanPiece>();
  for (const m of plan.moves) {
    const found = furniture.filter(
      (p) => p.type.startsWith(m.type) && p.col === m.from.col && p.row === m.from.row,
    );
    if (found.length !== 1)
      return fail(`no está ${m.type} en (${m.from.col},${m.from.row}) (hay ${found.length})`);
    const piece = found[0];
    if (m.to === null) {
      furniture.splice(furniture.indexOf(piece), 1);
      notes.push(`quitado ${piece.type} de (${m.from.col},${m.from.row})`);
    } else {
      piece.col = m.to.col;
      piece.row = m.to.row;
      moved.add(piece);
      notes.push(`${piece.type}: (${m.from.col},${m.from.row}) -> (${m.to.col},${m.to.row})`);
    }
  }
  const elevator: PlanPiece = {
    uid: furniture.some((p) => p.uid === ELEVATOR_UID)
      ? `${ELEVATOR_UID}-${Date.now()}`
      : ELEVATOR_UID,
    type: ELEVATOR_TYPE,
    col: plan.elevator.col,
    row: plan.elevator.row,
  };
  // The moved pieces and the elevator may not land on anything
  const placed = [...moved, elevator];
  for (const p of placed) {
    const mine = new Set(covers(p, footprintOf(p.type)));
    for (const other of furniture) {
      if (other === p) continue;
      const hit = covers(other, footprintOf(other.type)).find((k) => mine.has(k));
      if (hit) return fail(`${p.type} quedaría encima de ${other.type} en (${hit})`);
    }
  }
  furniture.push(elevator);
  notes.push(`puesto ${ELEVATOR_TYPE} en (${elevator.col},${elevator.row})`);
  const next = { ...layout, furniture };
  const problem = frontProblem(next, footprintOf);
  if (problem) return fail(problem);
  return { layout: next, notes, ok: true };
}
