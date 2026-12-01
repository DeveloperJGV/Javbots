// Separates every `count` of the collection file into one entry per piece (as in the phone app), copying each cover to
// its new entry. Meant for a person to run once (scripts/separar-count.ts); nothing here runs by itself.
import * as fs from 'fs';
import * as path from 'path';

import { splitCounts } from '../core/splitCounts.js';
import { COVERS_DIR } from './covers/constants.js';

export interface SeparateReport {
  /** Entries that had a count, entries added, images copied. */
  split: number;
  added: number;
  copied: number;
  /** Covers the original did not have on disk (the copy gets none either). */
  missing: number;
  backup: string;
  /** Checks that passed; the run throws before touching the file if one fails. */
  verified: string[];
}

const piecesOf = (raw: unknown): number => {
  const games = (raw as { games?: unknown[] })?.games ?? [];
  return games.reduce<number>((n, g) => {
    const c = (g as { count?: unknown })?.count;
    return n + (typeof c === 'number' && Math.round(c) > 1 ? Math.round(c) : 1);
  }, 0);
};

/**
 * Backs the file up as coleccion.backup-antes-separar-count-<date>.json, splits the counts, copies the covers, checks
 * the result and only then replaces the file. With `dryRun` it does the checks in memory and writes nothing.
 */
export function separateCounts(opts: {
  pixelDir: string;
  date: string;
  dryRun?: boolean;
  random?: () => number;
}): SeparateReport {
  const file = path.join(opts.pixelDir, 'coleccion.json');
  const text = fs.readFileSync(file, 'utf8');
  const before = JSON.parse(text) as unknown;
  const r = splitCounts(JSON.parse(text), opts.random);
  const backup = path.join(opts.pixelDir, `coleccion.backup-antes-separar-count-${opts.date}.json`);
  const verified: string[] = [];

  const games = (r.data.games ?? []) as Record<string, unknown>[];
  const ids = games.map((g) => g.id);
  if (games.some((g) => 'count' in g)) throw new Error('quedó un count sin separar');
  verified.push('ninguna entrada conserva count');
  if (new Set(ids).size !== ids.length) throw new Error('hay ids repetidos');
  verified.push('los ids son únicos');
  if (piecesOf(before) !== games.length)
    throw new Error(`piezas antes ${piecesOf(before)} y después ${games.length}`);
  verified.push(`las piezas suman lo mismo (${games.length})`);

  const dir = path.join(opts.pixelDir, ...COVERS_DIR);
  const pairs = r.images
    .filter((i) => i.what === 'portada')
    .map((i) => ({
      from: path.join(dir, `${i.from}.${i.type}`),
      to: path.join(dir, `${i.to}.${i.type}`),
    }));
  const present = pairs.filter((p) => fs.existsSync(p.from));
  const report = (copied: number): SeparateReport => ({
    split: r.split,
    added: r.added,
    copied,
    missing: pairs.length - present.length,
    backup,
    verified,
  });
  if (opts.dryRun || (r.added === 0 && r.split === 0)) return report(present.length);

  if (fs.existsSync(backup))
    throw new Error(`ya existe ${path.basename(backup)}: no se sobrescribe`);
  fs.copyFileSync(file, backup);
  for (const p of present) fs.copyFileSync(p.from, p.to);
  for (const p of present)
    if (fs.statSync(p.to).size !== fs.statSync(p.from).size)
      throw new Error(`copia incompleta: ${p.to}`);
  verified.push('cada portada copiada pesa igual que la original');
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(r.data, null, 2)}\n`);
  fs.renameSync(tmp, file);
  const again = JSON.parse(fs.readFileSync(file, 'utf8')) as unknown;
  if (piecesOf(again) !== games.length) throw new Error('el archivo escrito no coincide');
  verified.push('el archivo escrito se vuelve a leer con las mismas piezas');
  return report(present.length);
}
