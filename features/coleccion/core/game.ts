import { contentsOf, medalOf, mediaArtOf, rarityOf, releaseOf } from './appFields.js';
import {
  BARCODE_MAX,
  COUNT_MAX,
  COVER_MAX,
  DEFAULT_TITLE,
  EDITION_MAX,
  EXTERNAL_ID_MAX,
  EXTRAS_MAX,
  GAME_ID_LENGTH,
  GAME_ID_PATTERN,
  GAMES_MAX,
  MODEL_MAX,
  MONEY_MAX,
  NOTES_MAX,
  OWNER_MAX,
  PLAYERS_MAX,
  PRICE_MAX,
  RARITY_SOURCE_MAX,
  SEEN_AT_MAX,
  SERIES_MAX,
  SOURCE_URL_MAX,
  TITLE_MAX,
} from './constants.js';
import { isIsoTime, normalizeCoverArt } from './cover.js';
import {
  type CollectorView,
  CONDITIONS,
  type Game,
  KINDS,
  LENGTHS,
  MEDAL_TIERS,
  type MedalTier,
  PROGRESS,
  type ReadGame,
  REGIONS,
  type SessionLength,
  WORKS,
} from './types.js';

const KNOWN_FIELDS = new Set([
  'id',
  'title',
  'platform',
  'wanted',
  'region',
  'condition',
  'progress',
  'players',
  'coop',
  'length',
  'series',
  'owner',
  'notes',
  'price',
  'seenAt',
  'addedAt',
  'lastPlayed',
  'updatedAt',
  'externalId',
  'barcode',
  'cover',
  'coverArt',
  'coverNone',
  'kind',
  'count',
  'model',
  'works',
  // Shown only: never kept from what comes in (the server fills it from the phone app's fields)
  'collector',
]);

/** A platform id as written in the file: lowercase letters, digits and dashes. */
const PLATFORM_PATTERN = /^[a-z0-9-]{1,32}$/;
const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function isGameId(value: unknown): value is string {
  return typeof value === 'string' && GAME_ID_PATTERN.test(value);
}

/** YYYY-MM-DD of this moment on the machine's own calendar (not UTC: an evening is still today). */
export function isoDay(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** A new game id: `length` random lowercase letters and digits. */
export function newGameId(random: () => number = Math.random, length = GAME_ID_LENGTH): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let id = '';
  for (let i = 0; i < length; i++) id += chars[Math.floor(random() * chars.length) % chars.length];
  return id;
}

/** Spaces collapsed, trimmed, cut to `max` (control characters out). */
export function cleanText(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';

  return value
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '')
    .trim()
    .slice(0, max);
}

/** One line: newlines become spaces too. */
const line = (value: unknown, max: number) =>
  cleanText(typeof value === 'string' ? value.replace(/\s+/g, ' ') : value, max);

function oneOf<T extends string>(value: unknown, allowed: readonly T[]): T | '' {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : '';
}

const day = (value: unknown): string =>
  typeof value === 'string' && DAY_PATTERN.test(value) ? value : '';

/** An empty game for the form (platform kept when adding many in a row). */
export function emptyGame(today: string, platform = '', wanted = false): Game {
  return {
    id: '',
    title: '',
    platform,
    wanted,
    region: '',
    condition: '',
    progress: '',
    players: 0,
    coop: false,
    length: '',
    series: '',
    owner: '',
    notes: '',
    price: '',
    seenAt: '',
    addedAt: today,
    lastPlayed: '',
    updatedAt: '',
  };
}

/**
 * A game from anything (the file, a message): unknown values fall back to "not said" and are reported, too-long
 * texts are cut, fields this version doesn't know are kept apart. Null when it is not even an object.
 */
export function normalizeGame(raw: unknown, today: string): ReadGame | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const problems: string[] = [];
  const unknown: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(r)) if (!KNOWN_FIELDS.has(k)) unknown[k] = v;

  let title = line(r.title, TITLE_MAX);
  if (!title) {
    title = DEFAULT_TITLE;
    problems.push('no tenía nombre.');
  }
  let platform = typeof r.platform === 'string' ? r.platform.trim().toLowerCase() : '';
  if (!PLATFORM_PATTERN.test(platform)) {
    if (r.platform !== undefined) problems.push(`consola no válida (${String(r.platform)}).`);
    platform = '';
  }
  const players =
    typeof r.players === 'number' && Number.isFinite(r.players)
      ? Math.max(0, Math.min(PLAYERS_MAX, Math.round(r.players)))
      : 0;
  const game: Game = {
    id: isGameId(r.id) ? r.id : '',
    title,
    platform,
    wanted: r.wanted === true,
    region: oneOf(r.region, REGIONS),
    condition: oneOf(r.condition, CONDITIONS),
    progress: oneOf(r.progress, PROGRESS),
    players,
    coop: r.coop === true && players !== 1,
    length: oneOf(r.length, LENGTHS) as SessionLength,
    series: line(r.series, SERIES_MAX),
    owner: line(r.owner, OWNER_MAX),
    notes: cleanText(r.notes, NOTES_MAX),
    price: line(r.price, PRICE_MAX),
    seenAt: line(r.seenAt, SEEN_AT_MAX),
    addedAt: day(r.addedAt) || today,
    lastPlayed: day(r.lastPlayed),
    updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt.slice(0, 40) : '',
  };
  const externalId = line(r.externalId, EXTERNAL_ID_MAX);
  if (externalId) game.externalId = externalId;
  // A barcode is its digits (and letters, for odd ones): spaces and dashes are just how it was printed
  const barcode = line(r.barcode, BARCODE_MAX).replace(/[^0-9A-Za-z]/g, '');
  if (barcode) game.barcode = barcode;
  const cover = line(r.cover, COVER_MAX);
  if (cover) game.cover = cover;
  if (r.coverArt !== undefined) {
    const art = normalizeCoverArt(r.coverArt);
    if (art) game.coverArt = art;
    else problems.push('los datos de su portada no se entienden; se ignoran.');
  }
  if (isIsoTime(r.coverNone)) game.coverNone = r.coverNone;
  const kind = oneOf(r.kind, KINDS);
  if (kind) game.kind = kind;
  else if (r.kind !== undefined && r.kind !== '')
    problems.push(`tipo no válido (${String(r.kind)}).`);
  if (typeof r.count === 'number' && Number.isFinite(r.count) && Math.round(r.count) > 1)
    game.count = Math.min(COUNT_MAX, Math.round(r.count));
  const model = line(r.model, MODEL_MAX);
  if (model) game.model = model;
  const works = oneOf(r.works, WORKS);
  if (works) game.works = works;
  const collector = readCollectorView(r.collector);
  if (collector) game.collector = collector;
  // A wanted gap has no copy yet: what describes a copy does not apply
  if (game.wanted) {
    game.condition = '';
    game.progress = '';
    game.lastPlayed = '';
    delete game.works;
  }
  return { game, unknown, problems };
}

/** The game as written to the file: its known fields in a fixed order, then the unknown ones. */
export function gameFileContent(
  game: Game,
  unknown: Record<string, unknown> = {},
): Record<string, unknown> {
  const out: Record<string, unknown> = {
    id: game.id,
    title: game.title,
    platform: game.platform,
    // Only when it is not a game, after the platform (where the phone app writes it): old files stay byte for byte
    ...(game.kind ? { kind: game.kind } : {}),
    wanted: game.wanted,
    region: game.region,
    condition: game.condition,
    progress: game.progress,
    players: game.players,
    coop: game.coop,
    length: game.length,
    series: game.series,
    owner: game.owner,
    notes: game.notes,
    price: game.price,
    seenAt: game.seenAt,
    addedAt: game.addedAt,
    lastPlayed: game.lastPlayed,
    updatedAt: game.updatedAt,
  };
  if (game.externalId) out.externalId = game.externalId;
  if (game.barcode) out.barcode = game.barcode;
  if (game.cover) out.cover = game.cover;
  if (game.coverArt) out.coverArt = { ...game.coverArt };
  if (game.coverNone) out.coverNone = game.coverNone;
  for (const [k, v] of Object.entries(unknown)) if (!(k in out)) out[k] = v;
  // The office's own optional fields for consoles and accessories go last, after what it does not know (the phone
  // app's collector fields): there the app also keeps fields it does not know, so a trip through it changes nothing
  if (game.count && game.count > 1) out.count = game.count;
  if (game.model) out.model = game.model;
  if (game.works) out.works = game.works;
  return out;
}

const num = (v: unknown): number =>
  typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.min(MONEY_MAX, v) : 0;
const str = (v: unknown, max: number): string => line(v, max);
const objectOf = (v: unknown): Record<string, unknown> | null =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;

/**
 * What the phone app's collector mode wrote (`edition`, `purchase`, `value`, kept among the unknown fields of an
 * item), for showing; undefined when it wrote none. A value with both amounts at 0 means "asked, no price": no worth.
 */
export function collectorOf(
  unknown: Record<string, unknown>,
  item: Pick<Game, 'kind' | 'wanted'> = { wanted: false },
): CollectorView | undefined {
  const purchase = objectOf(unknown.purchase);
  const value = objectOf(unknown.value);
  const edition = str(unknown.edition, EDITION_MAX);
  const rarity = rarityOf(item, unknown.rarity);
  const release = releaseOf(unknown.release);
  const contents = contentsOf(unknown.contents);
  const mediaArt = mediaArtOf(unknown.mediaArt);
  if (!purchase && !value && !edition && !rarity && !release && !contents && !mediaArt)
    return undefined;
  const mxn = num(value?.mxn);
  const usd = num(value?.usd);
  const rate = num(value?.rate);
  const currency = str(purchase?.currency, 3).toUpperCase();
  const view: CollectorView = {
    edition,
    paid: Math.round(num(purchase?.price)),
    paidCurrency: /^[A-Z]{3}$/.test(currency) ? currency : 'MXN',
    worth: Math.round(mxn || usd * rate),
    worthUsd: !mxn && !rate ? Math.round(usd) : 0,
    worthKind: str(value?.kind, 20),
    worthAt: str(value?.at, 40),
  };
  // The rest only when it says something, so a piece without them reads as before
  const basis = str(value?.basis, 20);
  if (basis) view.worthBasis = basis;
  const source = str(value?.source, RARITY_SOURCE_MAX);
  if (source) view.worthSource = source;
  const url = str(value?.url, SOURCE_URL_MAX);
  if (/^https?:\/\/\S+$/i.test(url)) view.worthUrl = url;
  const place = str(purchase?.place, EXTRAS_MAX);
  if (place) view.paidPlace = place;
  const date = str(purchase?.date, 10);
  if (DAY_PATTERN.test(date)) view.paidDate = date;
  const medal = medalOf(item, value);
  if (medal) view.medal = medal;
  if (rarity) view.rarity = rarity;
  if (release) view.release = release;
  if (contents) view.contents = contents;
  if (mediaArt) view.mediaArt = mediaArt;
  return view;
}

/** A collector view as it comes over the wire (the page's side); null when there is none. */
function readCollectorView(raw: unknown): CollectorView | null {
  const r = objectOf(raw);
  if (!r) return null;
  const n = (v: unknown) => Math.round(num(v));
  const view: CollectorView = {
    edition: str(r.edition, EDITION_MAX),
    paid: n(r.paid),
    paidCurrency: str(r.paidCurrency, 3) || 'MXN',
    worth: n(r.worth),
    worthUsd: n(r.worthUsd),
    worthKind: str(r.worthKind, 20),
    worthAt: str(r.worthAt, 40),
  };
  const opt = (
    k: 'worthBasis' | 'worthSource' | 'worthUrl' | 'paidPlace' | 'paidDate',
    max: number,
  ) => {
    const s = str(r[k], max);
    if (s) view[k] = s;
  };
  opt('worthBasis', 20);
  opt('worthSource', RARITY_SOURCE_MAX);
  opt('worthUrl', SOURCE_URL_MAX);
  opt('paidPlace', EXTRAS_MAX);
  opt('paidDate', 10);
  const medal = objectOf(r.medal);
  if (medal && (MEDAL_TIERS as readonly unknown[]).includes(medal.tier))
    view.medal = {
      tier: medal.tier as MedalTier,
      usd: num(medal.usd),
      mxn: num(medal.mxn),
      asking: medal.asking === true,
      own: medal.own === true,
    };
  // Rarity, release and contents come over the wire as the server built them: read again with the same rules
  const rarity = objectOf(r.rarity);
  if (rarity) {
    const read = rarityOf({ wanted: false }, { ...rarity, kind: rarity.own ? 'propio' : '' });
    if (read)
      view.rarity = { ...read, marked: rarity.marked === true && read.level === rarity.level };
  }
  const release = objectOf(r.release);
  if (release) {
    const read = releaseOf({ ...release, kind: release.own ? 'propio' : '' });
    if (read) view.release = read;
  }
  const contents = contentsOf(r.contents);
  if (contents) view.contents = contents;
  const mediaArt = str(r.mediaArt, 20);
  if (mediaArt) view.mediaArt = mediaArt;
  return view;
}

/** A console or an accessory (not a game). */
export const isMachine = (g: Pick<Game, 'kind'>): boolean => !!g.kind;
/** How many pieces an item is (1 unless said). */
export const countOf = (g: Pick<Game, 'count'>): number => g.count ?? 1;

/** What a collection file holds, read leniently. */
export interface ReadCollection {
  games: ReadGame[];
  /** Top-level fields this version does not know (kept). */
  unknown: Record<string, unknown>;
  /** Deleted games kept in the file, as they were. */
  trash: unknown[];
  problems: string[];
}

/** The collection file's content (already parsed JSON). Never throws. */
export function readCollection(raw: unknown, today: string): ReadCollection {
  const out: ReadCollection = { games: [], unknown: {}, trash: [], problems: [] };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    out.problems.push('El archivo no es una colección.');
    return out;
  }
  const r = raw as Record<string, unknown>;
  for (const [k, v] of Object.entries(r))
    if (k !== 'version' && k !== 'games' && k !== 'trash') out.unknown[k] = v;
  if (Array.isArray(r.trash)) out.trash = r.trash;
  if (r.games !== undefined && !Array.isArray(r.games))
    out.problems.push('"games" no es una lista.');
  const list = Array.isArray(r.games) ? r.games : [];
  if (list.length > GAMES_MAX)
    out.problems.push(`Tiene ${list.length} juegos; solo se leen los primeros ${GAMES_MAX}.`);
  const seen = new Set<string>();
  list.slice(0, GAMES_MAX).forEach((item, i) => {
    const read = normalizeGame(item, today);
    if (!read) {
      out.problems.push(`El renglón ${i + 1} no es un juego.`);
      return;
    }
    if (!read.game.id || seen.has(read.game.id)) {
      // Missing or repeated id: a fresh one, made from the position so it is the same on every read
      let id = `x${String(i).padStart(4, '0')}`;
      while (seen.has(id)) id += 'x';
      read.problems.push(`no tenía un id propio; uso ${id}.`);
      read.game.id = id;
    }
    seen.add(read.game.id);
    for (const p of read.problems) out.problems.push(`${read.game.title}: ${p}`);
    out.games.push(read);
  });
  return out;
}

/**
 * Applies a save on top of what was there: the id and the date it came in stay; a wanted gap that becomes a game
 * ("¡Ya lo tengo!") comes into the collection today.
 */
export function mergeSave(
  previous: Game | undefined,
  next: Game,
  today: string,
  nowIso: string,
): Game {
  const game: Game = { ...next, updatedAt: nowIso };
  if (previous) {
    game.id = previous.id;
    game.addedAt = previous.addedAt;
    if (previous.wanted && !next.wanted) game.addedAt = today;
  } else game.addedAt = today;
  return game;
}

/** Title order for the shelves (Spanish, case and accents ignored), then id so it is stable. */
export const byTitle = (a: Game, b: Game): number =>
  a.title.localeCompare(b.title, 'es', { sensitivity: 'base', numeric: true }) ||
  a.id.localeCompare(b.id);
