// What the phone app writes on a piece beyond the office's own fields (value, rarity, release, contents), read for
// showing, and the value medal worked out from it the same way the app does (`ValueMedal.kt`). The office never writes
// these: they stay among the unknown fields of a piece and go back to the file as they came.
import {
  EXTRAS_MAX,
  MEDAL_CUTS_USD,
  MONEY_MAX,
  RARITY_REASON_MAX,
  RARITY_SIGNAL_MAX,
  RARITY_SIGNALS_MAX,
  RARITY_SOURCE_MAX,
  RELEASE_YEAR_MAX,
  RELEASE_YEAR_MIN,
  SOURCE_URL_MAX,
} from './constants.js';
import {
  type ContentsView,
  type Game,
  GAME_RARITIES,
  HARDWARE_RARITIES,
  type MedalTier,
  type RarityLevel,
  type RaritySignal,
  type RarityView,
  type ReleaseView,
  type ValueMedal,
} from './types.js';

/** From how many dollars each tier starts. */
export type MedalCuts = Readonly<Record<MedalTier, number>>;

const objectOf = (v: unknown): Record<string, unknown> | null =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
const amount = (v: unknown): number =>
  typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.min(MONEY_MAX, v) : 0;
const text = (v: unknown, max: number): string =>
  typeof v === 'string'
    ? v
        .replace(/[\u0000-\u001f\u007f]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, max)
    : '';
/** Only an http(s) link is kept (anything else is not shown as a link). */
const webUrl = (v: unknown): string => {
  const s = text(v, SOURCE_URL_MAX);
  return /^https?:\/\/\S+$/i.test(s) ? s : '';
};

/** Dollars of a value: `usd`, or `mxn / rate` when it has only pesos; 0 when unknown. */
export function valueDollars(value: unknown): number {
  const v = objectOf(value);
  if (!v) return 0;
  const usd = amount(v.usd);
  const mxn = amount(v.mxn);
  const rate = amount(v.rate);
  if (usd > 0) return usd;
  return mxn > 0 && rate > 0 ? mxn / rate : 0;
}

/** Pesos of a value: `mxn`, or `usd × rate`; 0 when unknown. */
export function valuePesos(value: unknown): number {
  const v = objectOf(value);
  if (!v) return 0;
  const usd = amount(v.usd);
  const mxn = amount(v.mxn);
  const rate = amount(v.rate);
  if (mxn > 0) return mxn;
  return usd > 0 && rate > 0 ? usd * rate : 0;
}

/** The tier `usd` dollars reach (highest first), or null below bronze. */
export function tierOf(usd: number, cuts: MedalCuts = MEDAL_CUTS_USD): MedalTier | null {
  if (usd >= cuts.diamante) return 'diamante';
  if (usd >= cuts.oro) return 'oro';
  if (usd >= cuts.plata) return 'plata';
  if (usd >= cuts.bronce) return 'bronce';
  return null;
}

/**
 * The medal of a value, or null with no amount (both 0 is "asked, no price") or below bronze. An asking price
 * (`anuncio`) keeps its tier: the medal is drawn hollow and says it is not confirmed.
 */
export function medalOfValue(value: unknown, cuts: MedalCuts = MEDAL_CUTS_USD): ValueMedal | null {
  const v = objectOf(value);
  if (!v) return null;
  const usd = valueDollars(v);
  const tier = tierOf(usd, cuts);
  if (!tier) return null;
  return { tier, usd, mxn: valuePesos(v), asking: v.kind === 'anuncio', own: v.kind === 'propio' };
}

/**
 * The medal of a piece: only games that are owned. A wanted gap has no value of its own, and a console or accessory
 * never carries one (its worth shows on its sheet, with no medal), as in the phone app.
 */
export function medalOf(
  item: Pick<Game, 'kind' | 'wanted'>,
  value: unknown,
  cuts: MedalCuts = MEDAL_CUTS_USD,
): ValueMedal | null {
  if (item.wanted || item.kind) return null;
  return medalOfValue(value, cuts);
}

const MARKED: ReadonlySet<string> = new Set(['raro', 'muy_raro', 'especial', 'limitada', 'escasa']);

/**
 * The phone app's `rarity` of a piece, or null when it says no level. `marked` only when the level is one that gets a
 * mark, it is one of its kind's levels (a game's or the hardware's) and the piece is owned.
 */
export function rarityOf(item: Pick<Game, 'kind' | 'wanted'>, raw: unknown): RarityView | null {
  const r = objectOf(raw);
  if (!r) return null;
  const all: readonly string[] = [...GAME_RARITIES, ...HARDWARE_RARITIES];
  if (typeof r.level !== 'string' || !all.includes(r.level)) return null;
  const level = r.level as RarityLevel;
  const ofKind: readonly string[] = item.kind ? HARDWARE_RARITIES : GAME_RARITIES;
  const signals: RaritySignal[] = [];
  if (Array.isArray(r.signals))
    for (const s of r.signals) {
      const o = objectOf(s);
      if (!o) continue;
      const what = text(o.what, RARITY_SIGNAL_MAX);
      const source = text(o.source, RARITY_SOURCE_MAX);
      if (!what && !source) continue;
      signals.push({ what, source, url: webUrl(o.url) });
      if (signals.length >= RARITY_SIGNALS_MAX) break;
    }
  return {
    level,
    marked: !item.wanted && MARKED.has(level) && ofKind.includes(level),
    reason: text(r.reason, RARITY_REASON_MAX),
    signals,
    own: r.kind === 'propio',
    at: text(r.at, 40),
  };
}

/** The phone app's `release` (the year it came out), or null without a usable year. */
export function releaseOf(raw: unknown): ReleaseView | null {
  const r = objectOf(raw);
  if (!r) return null;
  const year =
    typeof r.year === 'number'
      ? r.year
      : typeof r.year === 'string' && /^\d{4}$/.test(r.year.trim())
        ? Number(r.year.trim())
        : NaN;
  if (!Number.isInteger(year) || year < RELEASE_YEAR_MIN || year > RELEASE_YEAR_MAX) return null;
  return {
    year,
    source: text(r.source, RARITY_SOURCE_MAX),
    url: webUrl(r.url),
    own: r.kind === 'propio',
  };
}

/** The phone app's `contents`, or null when it says nothing. */
export function contentsOf(raw: unknown): ContentsView | null {
  const r = objectOf(raw);
  if (!r) return null;
  const view: ContentsView = {
    box: r.box === true,
    manual: r.manual === true,
    media: r.media === true,
    extras: text(r.extras, EXTRAS_MAX),
    state: ['nuevo', 'bueno', 'maltratado'].includes(r.state as string) ? (r.state as string) : '',
  };
  return view.box || view.manual || view.media || view.extras || view.state ? view : null;
}

/** The source of the phone app's `mediaArt` (the disc or cartridge picture), or "" when it has none. */
export function mediaArtOf(raw: unknown): string {
  const r = objectOf(raw);
  return r ? text(r.source, 20) || 'app' : '';
}

/** Owned games with a medal, the most valuable first (ties by title), up to `limit`: «Tus juegos más valiosos». */
export function mostValuable<T extends Pick<Game, 'title' | 'collector'>>(
  games: readonly T[],
  limit: number,
): T[] {
  return games
    .filter((g) => g.collector?.medal)
    .sort(
      (a, b) =>
        b.collector!.medal!.usd - a.collector!.medal!.usd ||
        a.title.localeCompare(b.title, 'es', { sensitivity: 'base' }),
    )
    .slice(0, limit);
}

/** How many owned games carry each medal tier (all four, 0 when none). */
export function medalCounts(games: readonly Pick<Game, 'collector'>[]): Record<MedalTier, number> {
  const out: Record<MedalTier, number> = { bronce: 0, plata: 0, oro: 0, diamante: 0 };
  for (const g of games) if (g.collector?.medal) out[g.collector.medal.tier]++;
  return out;
}
