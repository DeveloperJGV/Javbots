// The value medal and the rarity mark of a piece: small on the shelf (medal top right with its metal contour and a
// sparkle now and then, rarity bottom right) and as plaques on its sheet, with what the phone app wrote and its
// sources.
import type { CSSProperties } from 'react';

import type { CollectorView, Game, ValueMedal } from '../core/index.js';
import { hashText } from './art.js';
import { moneyText, worthText } from './coleccionText.js';
import { CONDITION_LABEL, MEDAL_COLORS, RARITY_COLORS } from './constants.js';
import {
  isMarkedRarity,
  medalLabel,
  medalSentence,
  medalSvg,
  RARITY_NAME,
  raritySvg,
  sparkleDelayMs,
} from './medalArt.js';

/** On the shelf: the contour of the metal inside the piece, the medal hanging top right and the sparkle. */
export function ShelfMedal({ game }: { game: Game }) {
  const m = game.collector?.medal;
  if (!m) return null;
  const metal = { '--metal': MEDAL_COLORS[m.tier] } as CSSProperties;
  return (
    <>
      <span className={`col-mfr ${m.asking ? 'ask' : ''}`} style={metal} />
      <span
        className="col-medal"
        title={medalLabel(m)}
        dangerouslySetInnerHTML={{ __html: medalSvg(m.tier, m.asking) }}
      />
      {/* An asking price never sparkles: it is not confirmed */}
      {!m.asking && (
        <span
          className="col-spk"
          style={{ animationDelay: `${sparkleDelayMs(hashText(game.id))}ms` }}
        />
      )}
    </>
  );
}

/** On the shelf: the rarity mark bottom right (games and machines). */
export function ShelfRarity({ game }: { game: Game }) {
  const r = game.collector?.rarity;
  if (!r?.marked || !isMarkedRarity(r.level)) return null;
  return (
    <span
      className="col-rare"
      title={RARITY_NAME[r.level]}
      dangerouslySetInnerHTML={{ __html: raritySvg(r.level) }}
    />
  );
}

/** On the open sheet: the medal top right of the cover panel and the rarity mark bottom right, at sheet size. */
export function CaseMarks({ game }: { game: Game }) {
  const m = game.collector?.medal;
  const r = game.collector?.rarity;
  return (
    <>
      {m && (
        <span
          className="col-medal big"
          title={medalLabel(m)}
          dangerouslySetInnerHTML={{ __html: medalSvg(m.tier, m.asking) }}
        />
      )}
      {r?.marked && isMarkedRarity(r.level) && (
        <span
          className="col-rare big"
          title={RARITY_NAME[r.level]}
          dangerouslySetInnerHTML={{ __html: raritySvg(r.level) }}
        />
      )}
    </>
  );
}

/** A link that opens outside the office, or plain text without one. */
function Source({ name, url }: { name: string; url: string }) {
  if (!name && !url) return null;
  return url ? (
    <a href={url} target="_blank" rel="noopener noreferrer">
      {name || url.replace(/^https?:\/\/(www\.)?/i, '').split('/')[0]}
    </a>
  ) : (
    <>{name}</>
  );
}

/** The medal plaque on a sheet: the medal and its name on a label of its metal (hollow and dashed when asking). */
export function MedalPlaque({ m }: { m: ValueMedal }) {
  return (
    <span
      className={`col-plaque medal ${m.asking ? 'ask' : ''}`}
      style={{ '--metal': MEDAL_COLORS[m.tier] } as CSSProperties}
    >
      <i dangerouslySetInnerHTML={{ __html: medalSvg(m.tier, m.asking) }} />
      {medalLabel(m)}
    </span>
  );
}

/**
 * What the phone app wrote on a piece, for its sheet: the medal and rarity plaques with their sentence and sources,
 * the year it came out, what the copy has and where it was bought. Nothing when the app wrote none of it.
 */
export function AppFacts({ c, isMachine }: { c?: CollectorView; isMachine: boolean }) {
  if (!c) return null;
  const r = c.rarity;
  const mark = r?.marked && isMarkedRarity(r.level) ? r.level : null;
  const contents = c.contents;
  const has = contents
    ? [
        contents.box && 'caja',
        contents.manual && 'manual',
        contents.media && (isMachine ? 'el aparato' : 'disco o cartucho'),
      ]
        .filter(Boolean)
        .join(', ')
    : '';
  const basis = c.worthBasis ? (CONDITION_LABEL[c.worthBasis] ?? c.worthBasis).toLowerCase() : '';
  // A machine's sheet already shows edition, cost and worth in its own rows
  const lines: [string, string][] = [
    ['Edición', isMachine ? '' : c.edition],
    ['Costó', isMachine || !c.paid ? '' : moneyText(c.paid, c.paidCurrency)],
    ['Vale', isMachine || c.medal ? '' : worthText(c)],
    ['Salió', c.release ? `${c.release.year}${c.release.own ? ' (lo pusiste tú)' : ''}` : ''],
    ['Trae', [has, contents?.extras].filter(Boolean).join(' · ')],
    ['Estado', contents?.state ? contents.state[0].toUpperCase() + contents.state.slice(1) : ''],
    ['Dónde se compró', [c.paidPlace, c.paidDate].filter(Boolean).join(' · ')],
  ];
  const any = c.medal || r || lines.some(([, v]) => v) || c.mediaArt;
  if (!any) return null;
  return (
    <div className="col-app">
      {c.medal && (
        <div className="row">
          <MedalPlaque m={c.medal} />
          <span className="say">
            {medalSentence(c.medal)}
            {basis ? ` · ${basis}` : ''}
            {(c.worthSource || c.worthUrl) && (
              <>
                {' · '}
                <Source name={c.worthSource ?? ''} url={c.worthUrl ?? ''} />
              </>
            )}
          </span>
        </div>
      )}
      {r && (
        <div className="row">
          <span
            className={`col-plaque rare ${mark ? '' : 'plain'}`}
            style={mark ? ({ '--tone': RARITY_COLORS[mark] } as CSSProperties) : undefined}
          >
            {mark && <i dangerouslySetInnerHTML={{ __html: raritySvg(mark) }} />}
            {RARITY_NAME[r.level]}
          </span>
          <span className="say">
            {r.reason || (r.own ? 'Lo pusiste tú' : '')}
            {r.at ? ` · ${r.at.slice(0, 10)}` : ''}
          </span>
        </div>
      )}
      {r && r.signals.length > 0 && (
        <ul className="col-signals">
          {r.signals.map((s, i) => (
            <li key={i}>
              {s.what}
              {s.what && (s.source || s.url) ? ' — ' : ''}
              <Source name={s.source} url={s.url} />
            </li>
          ))}
        </ul>
      )}
      {lines
        .filter(([, v]) => v)
        .map(([k, v]) => (
          <div className="fact" key={k}>
            <span>{k}</span>
            {v}
          </div>
        ))}
      {c.mediaArt && (
        <div className="fact">
          <span>Imagen del {isMachine ? 'aparato' : 'disco o cartucho'}</span>
          La guardó la app del celular ({c.mediaArt})
        </div>
      )}
    </div>
  );
}
