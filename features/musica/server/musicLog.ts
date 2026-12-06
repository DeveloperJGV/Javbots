import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

import { MUSIC_LOG_FILE, MUSIC_LOG_MAX_BYTES } from './constants.js';

/** One line of the music log (already in words: no tokens, no URLs). */
export type MusicLog = (line: string) => void;

/** ~/.pixel-agents/musica-bitacora.log, next to music.json. */
export function musicLogPath(): string {
  return path.join(os.homedir(), '.pixel-agents', MUSIC_LOG_FILE);
}

/**
 * A small log file for the music corner: song changes, the Web API rhythm and why, 429s and the hour's budget.
 * Past `maxBytes` the file moves to `.1` (the older `.1` goes away), so it never holds more than about twice that.
 * It never throws: a log that can't be written is skipped.
 */
export function createMusicLog(opts: {
  file?: string;
  now: () => number;
  maxBytes?: number;
}): MusicLog {
  const file = opts.file ?? musicLogPath();
  const maxBytes = opts.maxBytes ?? MUSIC_LOG_MAX_BYTES;
  let size: number | undefined;
  return (line) => {
    try {
      if (size === undefined) {
        fs.mkdirSync(path.dirname(file), { recursive: true });
        size = fs.existsSync(file) ? fs.statSync(file).size : 0;
      }
      const text = `${new Date(opts.now()).toISOString()} ${line.replace(/\s+/g, ' ').trim()}\n`;
      if (size > 0 && size + Buffer.byteLength(text) > maxBytes) {
        fs.rmSync(`${file}.1`, { force: true });
        fs.renameSync(file, `${file}.1`);
        size = 0;
      }
      fs.appendFileSync(file, text, 'utf8');
      size += Buffer.byteLength(text);
    } catch {
      // A log is not worth breaking the music for.
    }
  };
}
