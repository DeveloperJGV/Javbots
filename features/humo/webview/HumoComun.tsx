import type { HumoIcon } from '../../../core/src/messages.js';
import { COLOR_ICONO, DIBUJO } from './constants.js';

/** El dibujito de una categoría, pixel por pixel. `px` es cuánto mide cada uno. */
export function Dibujo({ icon, px = 3 }: { icon: HumoIcon; px?: number }) {
  const filas = DIBUJO[icon];
  return (
    <svg
      width={9 * px}
      height={9 * px}
      viewBox="0 0 9 9"
      shapeRendering="crispEdges"
      className="shrink-0"
      aria-hidden
    >
      {filas.flatMap((fila, y) =>
        [...fila].map((c, x) =>
          c === '#' ? (
            <rect key={`${x},${y}`} x={x} y={y} width={1} height={1} fill={COLOR_ICONO[icon]} />
          ) : null,
        ),
      )}
    </svg>
  );
}

const ESTRELLA = ['...#...', '...#...', '.#####.', '..###..', '..#.#..'];
/** De 1 a 5 estrellas en pixeles; sin calificar no se dibuja nada. */
export function Estrellas({ n, px = 2 }: { n?: number; px?: number }) {
  if (!n) return null;
  return (
    <span className="inline-flex gap-2" role="img" aria-label={`${n} de 5 estrellas`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <svg
          key={i}
          width={7 * px}
          height={5 * px}
          viewBox="0 0 7 5"
          shapeRendering="crispEdges"
          className={i <= n ? 'text-warning' : 'text-border'}
          aria-hidden
        >
          {ESTRELLA.flatMap((fila, y) =>
            [...fila].map((c, x) =>
              c === '#' ? (
                <rect key={`${x},${y}`} x={x} y={y} width={1} height={1} fill="currentColor" />
              ) : null,
            ),
          )}
        </svg>
      ))}
    </span>
  );
}
