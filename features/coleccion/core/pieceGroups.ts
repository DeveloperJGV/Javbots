import type { Game } from './types.js';

/**
 * Repeated accessories stand on the shelf as one piece with a ×N: two Kinects of the same console, every guitar
 * (Rock Band and Guitar Hero together), every control. Only how it looks: each physical piece is still its own entry,
 * and counts, filters and search keep counting pieces. The same rule as the phone app (`PieceGroups.kt`), so both
 * look the same. Pure.
 */

/** One stop on a shelf: a piece on its own, or a group of repeated accessories. */
export type ShelfItem =
  | { kind: 'single'; game: Game }
  /** `members` ≥ 2, newest first: the one shown is `members[0]`, the ×N is `members.length`. */
  | { kind: 'group'; family: string; label: string; members: Game[] };

/** A family, the words of a title that put a piece in it (whole words or runs of words), and its label. */
interface Family {
  id: string;
  label: string;
  words: readonly string[];
}

/**
 * The families, in the order they are tried: a «Kinect» that says «control» is a Kinect. The words are lowercase
 * without accents; a phrase («power pad») matches its words in a row.
 */
export const PIECE_FAMILIES: readonly Family[] = [
  { id: 'kinect', label: 'Kinect', words: ['kinect'] },
  { id: 'guitarra', label: 'Guitarra', words: ['guitarra', 'guitar', 'stratocaster', 'strat'] },
  { id: 'control', label: 'Control', words: ['control', 'controller', 'mando', 'gamepad'] },
  { id: 'bateria', label: 'Batería', words: ['bateria', 'drum', 'drums', 'tambores'] },
  { id: 'teclado', label: 'Teclado', words: ['teclado', 'keyboard', 'keytar'] },
  { id: 'microfono', label: 'Micrófono', words: ['microfono', 'microphone', 'mic'] },
  // Not Xbox, but the app has them
  { id: 'pistola', label: 'Pistola', words: ['zapper'] },
  { id: 'tapete', label: 'Tapete', words: ['power pad'] },
  { id: 'bazuca', label: 'Bazuca', words: ['super scope'] },
];

/** Prefix of the family of an accessory no family knows: its normalized title. */
export const NAME_FAMILY_PREFIX = 'nombre:';

/** The words of a title: lowercase, accents out, split on anything that is not a-z or 0-9 (as the app does). */
export function pieceWords(title: string): string[] {
  return title
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

/** Whether the phrase (words separated by a space) appears in `words`, in a row. */
function mentions(words: readonly string[], phrase: string): boolean {
  const parts = phrase.split(' ');
  for (let i = 0; i + parts.length <= words.length; i++)
    if (parts.every((p, j) => words[i + j] === p)) return true;
  return false;
}

/** The known family a title names (by the list above), or null. */
export function familyOfTitle(title: string): Family | null {
  const words = pieceWords(title);
  return PIECE_FAMILIES.find((f) => f.words.some((w) => mentions(words, w))) ?? null;
}

/**
 * What a piece groups with: null for what never groups (a game, a console, a «se busca»); for an accessory, its
 * family by the words of its title, or `nombre:` + its normalized title when none fits.
 */
export function pieceFamilyOf(game: Pick<Game, 'kind' | 'wanted' | 'title'>): string | null {
  if (game.kind !== 'accesorio' || game.wanted) return null;
  return familyOfTitle(game.title)?.id ?? NAME_FAMILY_PREFIX + pieceWords(game.title).join(' ');
}

/** Newest first: addedAt, then updatedAt, then id, all descending. */
export const newestFirst = (a: Game, b: Game): number =>
  b.addedAt.localeCompare(a.addedAt) ||
  b.updatedAt.localeCompare(a.updatedAt) ||
  b.id.localeCompare(a.id);

/**
 * The pieces as they stand: each family with 2+ pieces once, in the place of its first member, showing the newest;
 * everything else as it came. The caller decides what goes together: one shelf (the usual), or several (everything
 * Xbox in one view: then the three Kinects are one ×3).
 */
export function groupRepeatedPieces(pieces: readonly Game[]): ShelfItem[] {
  const byFamily = new Map<string, Game[]>();
  for (const g of pieces) {
    const family = pieceFamilyOf(g);
    if (family === null) continue;
    const list = byFamily.get(family);
    if (list) list.push(g);
    else byFamily.set(family, [g]);
  }
  const out: ShelfItem[] = [];
  const placed = new Set<string>();
  for (const g of pieces) {
    const family = pieceFamilyOf(g);
    const members = family === null ? undefined : byFamily.get(family);
    if (family === null || !members || members.length < 2) {
      out.push({ kind: 'single', game: g });
      continue;
    }
    if (placed.has(family)) continue;
    placed.add(family);
    const sorted = [...members].sort(newestFirst);
    const known = PIECE_FAMILIES.find((f) => f.id === family);
    out.push({ kind: 'group', family, label: known?.label ?? sorted[0].title, members: sorted });
  }
  return out;
}

/** The piece a shelf item shows. */
export const shownPiece = (item: ShelfItem): Game =>
  item.kind === 'single' ? item.game : item.members[0];

/**
 * How many physical pieces a group stands for: the ×N. Each entry is one piece (as in the phone app), but an old
 * office entry may still carry a `count` above 1 (four microphones as one entry); those add up until the phone copy
 * splits them into one entry per piece.
 */
export const physicalPieces = (members: readonly Pick<Game, 'count'>[]): number =>
  members.reduce((n, m) => n + (m.count ?? 1), 0);

/** The pieces of a shelf item (one, or every member). */
export const itemPieces = (item: ShelfItem): Game[] =>
  item.kind === 'single' ? [item.game] : item.members;
