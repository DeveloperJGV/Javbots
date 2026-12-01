import { medalCounts, mostValuable } from '../core/appFields.js';
import { type Game, MEDAL_TIERS } from '../core/types.js';
import { coleccionStore } from './coleccionStore.js';
import { platformName } from './coleccionText.js';
import { VALUABLE_TOP } from './constants.js';
import { MEDAL_NAME, medalLabel, medalSvg } from './medalArt.js';

/** «Tus juegos más valiosos»: how many medals of each metal and the top of the shelf, with its medal. */
export function Valuable({ games }: { games: readonly Game[] }) {
  const owned = games.filter((g) => !g.wanted);
  const counts = medalCounts(owned);
  const top = mostValuable(owned, VALUABLE_TOP);
  return (
    <div className="col-sheet col-valuable" role="dialog" aria-label="Tus juegos más valiosos">
      <h3>
        Tus juegos más valiosos
        <button
          type="button"
          className="col-btn ghost col-sq x"
          aria-label="Cerrar"
          title="Cerrar (Esc)"
          onClick={() => coleccionStore.show({ kind: 'shelves' })}
        >
          ×
        </button>
      </h3>
      <div className="col-vcounts">
        {[...MEDAL_TIERS].reverse().map((tier) => (
          <span key={tier} className="col-vcount" title={`Medallas de ${MEDAL_NAME[tier]}`}>
            <i className="col-vmedal" dangerouslySetInnerHTML={{ __html: medalSvg(tier, false) }} />
            <b>{counts[tier]}</b>
          </span>
        ))}
      </div>
      {top.length === 0 ? (
        <p className="col-vempty">
          Aún ninguno llega a bronce. Cuando un juego valga $50 USD o más, aparece aquí.
        </p>
      ) : (
        <ol className="col-vlist">
          {top.map((g, i) => {
            const m = g.collector!.medal!;
            return (
              <li key={g.id}>
                <button type="button" onClick={() => coleccionStore.openItem(g.id)}>
                  <span className="n">{i + 1}</span>
                  <i
                    className={`col-vmedal ${m.asking ? 'ask' : ''}`}
                    title={medalLabel(m)}
                    dangerouslySetInnerHTML={{ __html: medalSvg(m.tier, m.asking) }}
                  />
                  <span className="t">{g.title}</span>
                  <span className="p">{platformName(g.platform)}</span>
                  <span className="v">
                    {m.asking ? '≈ ' : ''}${Math.round(m.usd).toLocaleString('en-US')} USD
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
