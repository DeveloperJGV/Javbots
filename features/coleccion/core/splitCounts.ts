// One entry per physical piece, as in the phone app (it has no `count`). The office's old entries with `count` above 1
// (four microphones as one entry) become that many entries: the same fields, each with its own id, none with `count`.
// Works on the file's raw JSON so nothing it does not know is touched. Pure: the caller writes the file and copies the
// images it is told to.
import { isGameId, newGameId } from './game.js';

/** An image to copy for a new piece: the one of `from`, under the name of `to`. */
export interface ImageCopy {
  from: string;
  to: string;
  /** "portada" (coverArt) or "medio" (mediaArt). */
  what: 'portada' | 'medio';
  type: string;
}

export interface SplitResult {
  /** The file's content with every counted entry split (the same object shape; `trash` and the rest untouched). */
  data: Record<string, unknown>;
  /** How many entries had a count, and how many new entries were made. */
  split: number;
  added: number;
  /** Images the new entries should get (their own copy, so each piece keeps its picture). */
  images: ImageCopy[];
}

const objectOf = (v: unknown): Record<string, unknown> | null =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;

/** The `count` an entry stands for (an integer from 2), or 0 when it is one piece. */
function countOfRaw(item: Record<string, unknown>): number {
  const c = item.count;
  return typeof c === 'number' && Number.isFinite(c) && Math.round(c) > 1 ? Math.round(c) : 0;
}

/**
 * Splits every `count` above 1 into that many entries, right after the original (so the order of the shelf stays).
 * The original keeps its id; the copies get fresh ids that are not used by any game or by anything in the trash. A
 * `count` of 1 or less, or not a number, is just dropped. Returns the data unchanged (same object) when no entry has
 * a `count`.
 */
export function splitCounts(raw: unknown, random: () => number = Math.random): SplitResult {
  const root = objectOf(raw);
  const games = root && Array.isArray(root.games) ? root.games : null;
  if (!root || !games || !games.some((g) => objectOf(g) && 'count' in objectOf(g)!))
    return { data: (root ?? {}) as Record<string, unknown>, split: 0, added: 0, images: [] };

  const used = new Set<string>();
  for (const list of [games, Array.isArray(root.trash) ? root.trash : []])
    for (const g of list) {
      const id = objectOf(g)?.id;
      if (typeof id === 'string') used.add(id);
    }
  const freshId = () => {
    let id = newGameId(random);
    while (used.has(id) || !isGameId(id)) id = newGameId(random);
    used.add(id);
    return id;
  };

  let split = 0;
  let added = 0;
  const images: ImageCopy[] = [];
  const out: unknown[] = [];
  for (const g of games) {
    const item = objectOf(g);
    if (!item || !('count' in item)) {
      out.push(g);
      continue;
    }
    const n = countOfRaw(item);
    const { count: _drop, ...rest } = item;
    void _drop;
    out.push(rest);
    if (n < 2) continue;
    split++;
    for (let i = 1; i < n; i++) {
      const id = freshId();
      out.push({ ...structuredClone(rest), id });
      added++;
      for (const [field, what] of [
        ['coverArt', 'portada'],
        ['mediaArt', 'medio'],
      ] as const) {
        const art = objectOf(rest[field]);
        if (art && typeof art.type === 'string' && typeof rest.id === 'string')
          images.push({ from: rest.id, to: id, what, type: art.type });
      }
    }
  }
  return { data: { ...root, games: out }, split, added, images };
}
