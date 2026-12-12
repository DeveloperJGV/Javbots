import * as crypto from 'crypto';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

import {
  LOG_PREFIX,
  TRANSLATE_CACHE_DIR,
  TRANSLATE_CACHE_MAX_FILES,
  TRANSLATE_MAX_CHARS,
  TRANSLATE_TARGET,
  TRANSLATE_TIMEOUT_MS,
  TRANSLATE_URL,
  TRANSLATE_URL_ENV,
} from './constants.js';

type Fetcher = (
  url: string,
  init: { method: string; signal: AbortSignal; headers: Record<string, string>; body: string },
) => Promise<Response>;

/** The lyrics in Spanish: one text per line, same indexes as the lyrics ('' for empty or ♪ lines). */
export interface Translation {
  /** Language Google detected (e.g. 'en'). */
  from: string;
  to: string;
  lines: string[];
}

export interface TranslatorOptions {
  /** Cache folder (default ~/.pixel-agents/musica-traducciones). */
  dir?: string;
  fetcher?: Fetcher;
  timeoutMs?: number;
  /** Called with a short line when a translation is fetched or fails (the music log). */
  onEvent?: (line: string) => void;
}

/** Words that only Spanish uses often (shared ones like "me", "no", "a" left out). */
const SPANISH = new Set(
  (
    'que de la el los las y en por con para una un es yo tú tu mi mis te se lo le su sus como pero más cuando ' +
    'quiero eres estoy está estás porque nada todo amor corazón vida sin del al hoy siempre nunca donde ' +
    'dime puedo voy vas eso esta este ya muy bien mal noche día'
  ).split(' '),
);
const ENGLISH = new Set(
  (
    "the you and i to my it in that is of your love on be don't i'm can't what all just like with so " +
    'when we this for are was but me know baby oh never'
  ).split(' '),
);

/** The lyrics read as Spanish already: no request at all. Exported for tests. */
export function looksSpanish(lines: string[]): boolean {
  let es = 0;
  let en = 0;
  let words = 0;
  for (const line of lines)
    for (const raw of line.toLowerCase().split(/[^a-záéíóúüñ']+/)) {
      if (!raw) continue;
      words++;
      if (SPANISH.has(raw)) es++;
      else if (ENGLISH.has(raw)) en++;
    }
  return words > 0 && es / words >= 0.15 && es > en * 2;
}

/** A line that carries no words to translate. */
const blank = (text: string) => !text.replace(/[♪\s]/g, '');

/**
 * Lyrics to Spanish with Google's free translate endpoint (`translate_a/single?client=gtx`, the one the Chrome
 * extension uses): no key, no cost, unofficial. One request per song (the whole song in one POST), a time limit, no
 * retry; the answer is cached on disk per song. `null` = already in Spanish (cached too); `undefined` = it failed,
 * the lyrics go on without translation.
 */
export function createTranslator(opts: TranslatorOptions = {}) {
  const dir = opts.dir ?? path.join(os.homedir(), '.pixel-agents', TRANSLATE_CACHE_DIR);
  const fetcher: Fetcher = opts.fetcher ?? ((url, init) => fetch(url, init));
  const timeoutMs = opts.timeoutMs ?? TRANSLATE_TIMEOUT_MS;
  const url = /^http:\/\/(?:127\.0\.0\.1|localhost):\d{1,5}\//.test(
    process.env[TRANSLATE_URL_ENV] ?? '',
  )
    ? (process.env[TRANSLATE_URL_ENV] as string)
    : TRANSLATE_URL;
  let lastUsedAt = 0;
  let lastFailedAt = 0;

  const fileFor = (key: string) =>
    path.join(
      dir,
      `${crypto.createHash('sha1').update(key).digest('hex').slice(0, 20)}-${TRANSLATE_TARGET}.json`,
    );

  function read(file: string, size: number): Translation | null | undefined {
    try {
      const json = JSON.parse(fs.readFileSync(file, 'utf-8')) as {
        from?: unknown;
        lines?: unknown;
      };
      if (typeof json.from !== 'string') return undefined;
      if (json.lines === null) return null;
      if (
        Array.isArray(json.lines) &&
        json.lines.length === size &&
        json.lines.every((l) => typeof l === 'string')
      )
        return { from: json.from, to: TRANSLATE_TARGET, lines: json.lines as string[] };
    } catch {
      // missing or broken: ask again
    }
    return undefined;
  }

  function write(file: string, from: string, lines: string[] | null): void {
    try {
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(file, JSON.stringify({ from, lines }));
      const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json'));
      if (files.length > TRANSLATE_CACHE_MAX_FILES) {
        const byAge = files
          .map((f) => ({ f, t: fs.statSync(path.join(dir, f)).mtimeMs }))
          .sort((a, b) => a.t - b.t);
        for (const { f } of byAge.slice(0, files.length - TRANSLATE_CACHE_MAX_FILES))
          fs.rmSync(path.join(dir, f), { force: true });
      }
    } catch {
      // No cache, no harm: it is asked again next time the song plays.
    }
  }

  /** Google's answer → (detected language, translated text). */
  async function request(text: string): Promise<{ from: string; text: string }> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const body = new URLSearchParams({
        client: 'gtx',
        sl: 'auto',
        tl: TRANSLATE_TARGET,
        dt: 't',
        q: text,
      });
      const res = await fetcher(url, {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body: body.toString(),
      });
      if (!res.ok) throw new Error(`respondió ${res.status}`);
      const json = (await res.json()) as unknown;
      if (!Array.isArray(json) || !Array.isArray(json[0]))
        throw new Error('respuesta sin segmentos');
      let out = '';
      for (const seg of json[0] as unknown[])
        if (Array.isArray(seg) && typeof seg[0] === 'string') out += seg[0];
      return { from: typeof json[2] === 'string' && json[2] ? json[2] : '?', text: out };
    } finally {
      clearTimeout(timer);
    }
  }

  async function translate(key: string, lines: string[]): Promise<Translation | null | undefined> {
    const file = fileFor(key);
    const cached = read(file, lines.length);
    if (cached !== undefined) return cached;
    if (looksSpanish(lines)) {
      write(file, TRANSLATE_TARGET, null);
      return null;
    }
    const wanted = lines.map((text, i) => ({ text: text.trim(), i })).filter((l) => !blank(l.text));
    if (wanted.length === 0) return undefined;
    const text = wanted.map((l) => l.text).join('\n');
    if (text.length > TRANSLATE_MAX_CHARS) return undefined;
    lastUsedAt = Date.now();
    try {
      const answer = await request(text);
      if (answer.from === TRANSLATE_TARGET) {
        write(file, answer.from, null);
        return null;
      }
      const parts = answer.text.split('\n');
      // Google sometimes merges or splits lines: then the indexes wouldn't match, and no translation beats a wrong one.
      if (parts.length !== wanted.length) {
        opts.onEvent?.(
          `traducción: no cuadran los renglones (${parts.length} de ${wanted.length})`,
        );
        lastFailedAt = Date.now();
        return undefined;
      }
      const out = lines.map(() => '');
      wanted.forEach((l, n) => (out[l.i] = parts[n].trim()));
      write(file, answer.from, out);
      opts.onEvent?.(`traducción: lista (de ${answer.from})`);
      return { from: answer.from, to: TRANSLATE_TARGET, lines: out };
    } catch (err) {
      const why =
        (err as Error).name === 'AbortError' ? 'no contestó a tiempo' : (err as Error).message;
      console.warn(`${LOG_PREFIX} Traducción: ${why}`);
      opts.onEvent?.(`traducción: falló (${why})`);
      lastFailedAt = Date.now();
      return undefined;
    }
  }

  return {
    translate,
    /** For the connections board: last request out, and last failure (ms epoch, 0 = never). */
    lastUsedAt: () => lastUsedAt,
    lastFailedAt: () => lastFailedAt,
  };
}

export type Translator = ReturnType<typeof createTranslator>;
