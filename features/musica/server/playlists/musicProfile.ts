import {
  PLAYLIST_PROFILE_OWN_ARTISTS,
  PLAYLIST_PROFILE_SAMPLE,
  PLAYLIST_PROFILE_TOP_ARTISTS,
  PLAYLIST_PROFILE_TOP_SONGS,
} from '../constants.js';
import { fold } from './describe.js';
import type { PoolSong } from './generator.js';
import type { TopRange } from './spotifyPlaylists.js';

/**
 * The owner's music as the conversation prompt sees it: what he plays most, his liked songs and his own lists. New
 * Spotify apps get no genres, so the names of his lists ("… · Anime", "… · Covers") are the best hint of what each
 * song is; the words of his request filter the sample of his songs by those names, the title, the album and the artist.
 */

export interface MusicProfile {
  /** Most-played artists per time range (names, most played first). */
  topArtists: Record<TopRange, string[]>;
  /** Most-played songs (all ranges, no repeats). */
  topSongs: PoolSong[];
  /** His liked songs (may be empty: what he keeps can live only in his lists). */
  liked: PoolSong[];
  /** His own lists, with their songs. */
  lists: Array<{ name: string; songs: PoolSong[] }>;
}

/** One of his songs, with the lists it is in. */
export interface OwnSong {
  song: PoolSong;
  lists: string[];
  liked: boolean;
}

/** Liked songs and the songs of his lists, once each (by uri), with the lists that have them. */
export function ownSongs(p: MusicProfile): OwnSong[] {
  const byUri = new Map<string, OwnSong>();
  const add = (song: PoolSong, list?: string) => {
    let own = byUri.get(song.uri);
    if (!own) {
      own = { song, lists: [], liked: false };
      byUri.set(song.uri, own);
    }
    if (list === undefined) own.liked = true;
    else if (!own.lists.includes(list)) own.lists.push(list);
  };
  for (const s of p.liked) add(s);
  for (const l of p.lists) for (const s of l.songs) add(s, l.name);
  return [...byUri.values()];
}

/** Words that say nothing about the music (Spanish and a little English). */
const STOP = new Set(
  (
    'que como con para por pon ponme pones ponle quiero queria quisiera algo poco poquito mas menos muy una uno unos ' +
    'unas los las del ese esa esas esos este esta estas estos eso esto otra otro otras otros lista listas playlist ' +
    'cancion canciones musica rolas rola temas tema gusta gustan gusto mio mia mios mias mis tus sus tipo onda tambien ' +
    'pero sin nada nunca siempre solo todo toda todos todas hay haz hazme arma armame dame quita quitale cambia ' +
    'agrega agregale mete metele luego despues ahora hoy noche dia tarde manana rato hora horas minutos media ' +
    'and the for with some more songs song music like'
  ).split(' '),
);

/** "covers" → "cover", "rolas" → "rola": what a word starts with, to match both forms. */
function stem(word: string): string {
  if (word.length > 5 && word.endsWith('es')) return word.slice(0, -2);
  if (word.length > 4 && word.endsWith('s')) return word.slice(0, -1);
  return word;
}

/** The words of his last messages that can say something about the music (stems, no repeats). */
export function keywordsOf(texts: string[]): string[] {
  const out = new Set<string>();
  for (const text of texts)
    for (const w of fold(text).split(' ')) {
      if (w.length < 3 && !/\d/.test(w)) continue;
      if (STOP.has(w)) continue;
      out.add(stem(w));
    }
  return [...out];
}

/** Whether a song is about one of the words: in its lists' names, title, album or artist. */
function relevant(own: OwnSong, keys: string[]): boolean {
  if (keys.length === 0) return false;
  const words = fold(
    [own.song.title, own.song.artist, own.song.album ?? '', ...own.lists].join(' '),
  ).split(' ');
  return keys.some((k) => words.some((w) => w.startsWith(k)));
}

/** `n` items spread over the whole list (the same every time: no randomness in the prompt). */
export function spread<T>(items: T[], n: number): T[] {
  if (items.length <= n) return items;
  const out: T[] = [];
  for (let i = 0; i < n; i++) out.push(items[Math.floor((i * items.length) / n)]);
  return out;
}

/** Text from Spotify as one line, without the marks that close a data block in the prompt. */
export const clean = (text: string) =>
  text
    .replace(/<{2,}|>{2,}/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const firstArtist = (s: PoolSong) => s.artist.split(', ')[0] ?? s.artist;
/** "Artista — Título [Lista]": the list in brackets so a copied title still matches (brackets are dropped). */
const ownLine = (o: OwnSong) =>
  `${clean(firstArtist(o.song))} — ${clean(o.song.title)}${o.lists.length ? ` [${o.lists.map(clean).join(', ')}]` : ''}`;

const RANGE_NAME: Record<TopRange, string> = {
  short_term: 'últimas semanas',
  medium_term: 'últimos meses',
  long_term: 'de siempre',
};

export interface ProfileText {
  /** The lines inside the data block. */
  text: string;
  /** Songs of the sample that matched his words. */
  matched: number;
  /** All his own songs. */
  own: number;
}

/** The summary for the prompt; `keys` (from keywordsOf) put the songs about the request first. */
export function profileText(p: MusicProfile, keys: string[]): ProfileText {
  const out: string[] = [];
  const ranges = (Object.keys(RANGE_NAME) as TopRange[]).filter((r) => p.topArtists[r].length);
  if (ranges.length) {
    out.push('Artistas que más escucha:');
    for (const r of ranges)
      out.push(
        `- ${RANGE_NAME[r]}: ${p.topArtists[r].slice(0, PLAYLIST_PROFILE_TOP_ARTISTS).map(clean).join(', ')}`,
      );
  }
  if (p.topSongs.length) {
    out.push('Canciones que más escucha:');
    for (const s of p.topSongs.slice(0, PLAYLIST_PROFILE_TOP_SONGS))
      out.push(`- ${clean(firstArtist(s))} — ${clean(s.title)}`);
  }
  if (p.lists.length)
    out.push(
      `Sus listas: ${p.lists.map((l) => `${clean(l.name)} (${l.songs.length})`).join('; ')}`,
    );
  const own = ownSongs(p);
  if (own.length) {
    const counts = new Map<string, number>();
    for (const o of own) {
      const a = firstArtist(o.song);
      counts.set(a, (counts.get(a) ?? 0) + 1);
    }
    const artists = [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, PLAYLIST_PROFILE_OWN_ARTISTS);
    out.push(
      `Artistas con más canciones suyas (me gusta y sus listas, ${own.length} canciones en total): ${artists
        .map(([a, n]) => `${clean(a)} (${n})`)
        .join(', ')}`,
    );
  }
  const hits = own.filter((o) => relevant(o, keys));
  const picked = spread(hits, PLAYLIST_PROFILE_SAMPLE);
  if (picked.length) {
    out.push(
      `Canciones suyas que vienen al caso (${hits.length} en total, aquí ${picked.length}):`,
    );
    out.push(...picked.map((o) => `- ${ownLine(o)}`));
  }
  const room = PLAYLIST_PROFILE_SAMPLE - picked.length;
  if (room > 0) {
    const taken = new Set(picked);
    const rest = spread(
      own.filter((o) => !taken.has(o)),
      room,
    );
    if (rest.length) {
      out.push(`Otras canciones suyas (muestra de todo lo que tiene):`);
      out.push(...rest.map((o) => `- ${ownLine(o)}`));
    }
  }
  return { text: out.join('\n'), matched: hits.length, own: own.length };
}

/** Waits for `work`, but no longer than `ms` nor past `signal` aborting (`work` keeps running; its result is dropped). */
export function untilFirst(work: Promise<unknown>, ms: number, signal: AbortSignal): Promise<void> {
  if (signal.aborted) return Promise.resolve();
  return new Promise<void>((resolve) => {
    const done = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    signal.addEventListener('abort', done);
    work.then(done, done);
  });
}
