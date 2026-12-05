import { useEffect, useRef, useState } from 'react';

import { CUADRO_SEC } from '../../mando/webview/personajes/escena.js';
import type { HelperId } from '../../mando/webview/personajes/estados.js';
import {
  ayudanteMaquinaSprite,
  MAQUINA_AYUDANTE_H,
  MAQUINA_AYUDANTE_W,
} from '../../mando/webview/personajes/maquinas.js';
import type { AnimoLado } from './connectionsText.js';
import { AYUDANTE_ESCALA } from './constants.js';

const sinMovimiento = (): boolean =>
  typeof window !== 'undefined' &&
  !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * One of the HQ's helpers standing by its computer in «Las dos máquinas», drawn live (a frame every 80 ms, like on its
 * floor) with its mood, and a short bubble when it points at something. Reduced motion: a single still frame.
 */
export function AyudanteMaquina({
  quien,
  nombre,
  animo,
  globo,
  haciaDerecha,
  color,
}: {
  quien: HelperId;
  nombre: string;
  animo: AnimoLado;
  globo?: string;
  /** The cables are on its right. */
  haciaDerecha: boolean;
  /** The bubble's border: the color of what's missing. */
  color: string;
}) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const [t, setT] = useState(0);
  useEffect(() => {
    if (sinMovimiento()) return;
    const id = window.setInterval(() => setT((n) => n + 1), CUADRO_SEC * 1000);
    return () => window.clearInterval(id);
  }, []);
  useEffect(() => {
    const ctx = lienzo.current?.getContext('2d');
    if (!ctx) return;
    const sprite = ayudanteMaquinaSprite(quien, animo, t, haciaDerecha);
    ctx.clearRect(0, 0, MAQUINA_AYUDANTE_W, MAQUINA_AYUDANTE_H);
    sprite.forEach((fila, y) =>
      fila.forEach((col, x) => {
        if (!col) return;
        ctx.fillStyle = col;
        ctx.fillRect(x, y, 1, 1);
      }),
    );
  }, [quien, animo, t, haciaDerecha]);
  const que: Record<AnimoLado, string> = {
    contento: 'contento',
    senala: globo ?? 'avisa',
    atento: 'atento',
    dormido: 'dormido',
  };
  return (
    <div
      className="relative shrink-0"
      style={{ width: MAQUINA_AYUDANTE_W * AYUDANTE_ESCALA }}
      title={`${nombre} · ${que[animo]}`}
      data-animo={animo}
    >
      {globo && (
        <span
          className={`dm-globo absolute bottom-full mb-2 px-4 py-1 text-2xs leading-tight whitespace-nowrap bg-bg-dark border-2 text-text ${
            haciaDerecha ? 'left-0' : 'right-0'
          }`}
          style={{ borderColor: color }}
          role="note"
        >
          {globo}
          <span
            className={`dm-globo-cola absolute top-full ${haciaDerecha ? 'left-12' : 'right-12'}`}
            style={{ color }}
            aria-hidden
          />
        </span>
      )}
      <canvas
        ref={lienzo}
        width={MAQUINA_AYUDANTE_W}
        height={MAQUINA_AYUDANTE_H}
        className="block"
        style={{
          width: MAQUINA_AYUDANTE_W * AYUDANTE_ESCALA,
          height: MAQUINA_AYUDANTE_H * AYUDANTE_ESCALA,
          imageRendering: 'pixelated',
        }}
        aria-label={`${nombre}, ${que[animo]}`}
        role="img"
      />
    </div>
  );
}
