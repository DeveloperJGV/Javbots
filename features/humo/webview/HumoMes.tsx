import { useMemo, useState } from 'react';

import type { HumoStatus } from '../../../core/src/messages.js';
import { Button } from '../../../webview-ui/src/components/ui/Button.js';
import { COLOR_CIELO, COLOR_ICONO } from './constants.js';
import { armarConstelacion } from './constelacion.js';
import { Dibujo, Estrellas } from './HumoComun.js';
import { delMes, mesDe, nombreMes, pesos, resumen } from './humoText.js';

const ANCHO = 200;
const ALTO = 64;

/** Lo del mes: su constelación (una estrella por registro), cuántos, cuánto se gastó y lo mejor. */
export function HumoMes({ status, ver }: { status: HumoStatus; ver: (id: string) => void }) {
  const [hoy] = useState(() => mesDe(Date.now()));
  const [mes, setMes] = useState(hoy);
  const primero = useMemo(
    () => Math.min(hoy, ...status.records.map((r) => mesDe(r.at))),
    [status.records, hoy],
  );
  const records = useMemo(() => delMes(status.records, mes), [status.records, mes]);
  const r = resumen(records, status.categories);
  const cielo = armarConstelacion(records, ANCHO - 20, ALTO - 20, 24);
  const nombre = new Map(records.map((x) => [x.id, x.name]));
  const mayor = Math.max(1, ...r.porCategoria.map((c) => c.cuantos));

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center justify-between gap-8">
        <Button
          size="sm"
          variant={mes <= primero ? 'disabled' : 'default'}
          disabled={mes <= primero}
          onClick={() => setMes(mes - 1)}
        >
          Anterior
        </Button>
        <span className="text-lg text-accent-bright">{nombreMes(mes)}</span>
        <Button
          size="sm"
          variant={mes >= hoy ? 'disabled' : 'default'}
          disabled={mes >= hoy}
          onClick={() => setMes(mes + 1)}
        >
          Siguiente
        </Button>
      </div>

      <svg
        viewBox={`0 0 ${ANCHO} ${ALTO}`}
        shapeRendering="crispEdges"
        className="w-full border-2 border-border"
        role="img"
        aria-label={`La constelación de ${nombreMes(mes)}: ${r.cuantos} estrellas`}
      >
        <rect width={ANCHO} height={ALTO} fill={COLOR_CIELO.fondo} />
        <g transform="translate(10 10)">
          {cielo.estrellas.slice(1).map((b, i) => {
            const a = cielo.estrellas[i];
            return (
              <line
                key={b.id}
                x1={a.x + 0.5}
                y1={a.y + 0.5}
                x2={b.x + 0.5}
                y2={b.y + 0.5}
                stroke={COLOR_CIELO.linea}
                strokeWidth={0.5}
                strokeDasharray="1 2"
              />
            );
          })}
          {cielo.estrellas.map((e) => {
            const tono = e.brillo === 5 ? COLOR_CIELO.mejor : COLOR_CIELO.estrella;
            const brazo = e.brillo >= 5 ? 3 : e.brillo >= 4 ? 2 : e.brillo >= 2 ? 1 : 0;
            return (
              <g key={e.id} className="cursor-pointer" onClick={() => ver(e.id)}>
                <title>{nombre.get(e.id)}</title>
                <rect x={e.x - 4} y={e.y - 4} width={9} height={9} fill="transparent" />
                {brazo > 0 && (
                  <g fill={e.brillo === 5 ? tono : COLOR_CIELO.halo} opacity={0.65}>
                    <rect x={e.x - brazo} y={e.y} width={brazo * 2 + 1} height={1} />
                    <rect x={e.x} y={e.y - brazo} width={1} height={brazo * 2 + 1} />
                  </g>
                )}
                <rect
                  x={e.x}
                  y={e.y}
                  width={1}
                  height={1}
                  fill={tono}
                  opacity={e.brillo ? 1 : 0.7}
                />
              </g>
            );
          })}
        </g>
      </svg>

      {r.cuantos === 0 ? (
        <p className="text-center text-text-muted">
          Cielo despejado: no hay registros en {nombreMes(mes)}.
        </p>
      ) : (
        <>
          <div className="flex flex-wrap gap-8">
            {[
              ['Registros', String(r.cuantos)],
              ['Gasto', pesos(r.gasto)],
              ['Promedio', r.promedio === null ? 'Sin calificar' : `${r.promedio.toFixed(1)} de 5`],
            ].map(([label, value]) => (
              <div key={label} className="flex-1 bg-bg-dark border-2 border-border p-6">
                <div className="text-xs text-text-muted">{label}</div>
                <div className="text-lg whitespace-nowrap">{value}</div>
              </div>
            ))}
          </div>
          {r.mejor && (
            <button
              type="button"
              className="flex items-center gap-8 bg-bg-dark border-2 border-border p-6 text-left cursor-pointer hover:bg-btn-hover"
              onClick={() => ver(r.mejor!.id)}
            >
              <span className="text-text-muted">Lo mejor</span>
              <span className="flex-1 min-w-0 truncate">{r.mejor.name}</span>
              <Estrellas n={r.mejor.stars} />
            </button>
          )}
          <div className="flex flex-col gap-4">
            {r.porCategoria.map(({ categoria, cuantos }) => (
              <div key={categoria.id} className="flex items-center gap-8">
                <Dibujo icon={categoria.icon} px={2} />
                <span className="w-[110px] truncate">{categoria.name}</span>
                <span className="flex-1 h-8 bg-bg-dark">
                  <span
                    className="block h-full"
                    style={{
                      width: `${(cuantos / mayor) * 100}%`,
                      background: COLOR_ICONO[categoria.icon],
                    }}
                  />
                </span>
                <span className="w-20 text-right">{cuantos}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
