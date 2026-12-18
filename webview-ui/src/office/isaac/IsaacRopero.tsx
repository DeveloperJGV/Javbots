import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';

import { ISAAC_FURNITURE_TYPE } from '../../constants.js';
import { getCatalogEntry } from '../layout/furnitureCatalog.js';
import { panelClosed, panelOpened } from '../owner/panelPresence.js';
import type { SpriteData } from '../types.js';
import { DISFRACES, type DisfrazIsaac, type EleccionDisfraz } from './isaacDisfraces.js';
import { isaacDisfraces, spriteDeDisfraz } from './isaacVestido.js';
import { ROPERO_ADIOS_MS, roperoStore } from './ropero.js';

/** The names on the wardrobe's tiles. */
const NOMBRES: Readonly<Record<DisfrazIsaac, string>> = {
  fiel: 'Fiel',
  ambiciosa: 'Ambiciosa',
  isaac: 'Isaac',
  tormenta: 'Tormenta',
  moneda: 'Moneda',
  sotano: 'Sótano',
  mordor: 'Mordor',
  guerra: 'Guerra',
  fortnite: 'Fortnite',
  dbd: 'DBD',
  snap: 'SNAP',
  arcadia: 'Arcadia',
};

const ESCALA = 2;

/** A sprite as a small crisp pixel picture. */
function Dibujito({ sprite }: { sprite: SpriteData | null }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    if (!sprite) return;
    sprite.forEach((fila, y) =>
      fila.forEach((color, x) => {
        if (!color) return;
        ctx.fillStyle = color;
        ctx.fillRect(x * ESCALA, y * ESCALA, ESCALA, ESCALA);
      }),
    );
  }, [sprite]);
  const w = (sprite?.[0]?.length ?? 26) * ESCALA;
  const h = (sprite?.length ?? 26) * ESCALA;
  return (
    <canvas
      ref={ref}
      width={w}
      height={h}
      style={{ width: 26 * ESCALA, height: 26 * ESCALA, imageRendering: 'pixelated' }}
      className="block"
    />
  );
}

/** Isaac as drawn, centered in the tile's 26x26 like the costumes. */
function isaacSolo(): SpriteData | null {
  const base = getCatalogEntry(ISAAC_FURNITURE_TYPE)?.sprite;
  if (!base) return null;
  const lienzo: SpriteData = Array.from({ length: 26 }, () => new Array<string>(26).fill(''));
  base.forEach((fila, y) => fila.forEach((c, x) => (lienzo[y + 5][x + 5] = c)));
  return lienzo;
}

interface Opcion {
  eleccion: EleccionDisfraz;
  nombre: string;
  sprite: SpriteData | null;
  /** Small note under the name. */
  nota?: string;
}

/**
 * Isaac's wardrobe: a little «Ropero» tab next to him and, from it (or a right click on him), a
 * panel with «Diario», «Sin disfraz» and the 12 costumes, each with its picture. The pick is remembered. The tab and
 * the panel are DOM, not canvas clicks, so they never touch the dance's click count.
 */
export function IsaacRopero() {
  const estado = useSyncExternalStore(roperoStore.subscribe, roperoStore.get);
  useSyncExternalStore(isaacDisfraces.subscribe, isaacDisfraces.getVersion);
  const ref = useRef<HTMLDivElement>(null);
  const [tam, setTam] = useState({ w: 0, h: 0 });

  // A menu up counts as a panel (the hover signs hide), and Escape or a press outside closes it
  useEffect(() => {
    if (!estado.abierto) return;
    panelOpened();
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === 'Escape') roperoStore.cerrar();
    };
    const alPulsar = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) roperoStore.cerrar();
    };
    window.addEventListener('keydown', alTeclear);
    window.addEventListener('pointerdown', alPulsar, true);
    return () => {
      panelClosed();
      window.removeEventListener('keydown', alTeclear);
      window.removeEventListener('pointerdown', alPulsar, true);
    };
  }, [estado.abierto]);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    setTam((s) => (s.w === w && s.h === h ? s : { w, h }));
  }, [estado.abierto, estado.ancla]);

  const { ancla, abierto } = estado;
  if (!ancla) return null;

  if (!abierto) {
    return (
      <button
        type="button"
        data-testid="isaac-ropero-pestana"
        onPointerEnter={() => roperoStore.mostrar(ancla)}
        onPointerLeave={() => roperoStore.ocultarEn(ROPERO_ADIOS_MS)}
        onClick={() => roperoStore.abrir()}
        className="fixed z-50 pixel-panel px-6 py-2 text-sm text-text cursor-pointer hover:bg-btn-hover whitespace-nowrap"
        style={{ left: ancla.x + 4, top: Math.max(4, ancla.y) }}
      >
        Ropero
      </button>
    );
  }

  const eleccion = isaacDisfraces.getEleccion();
  const disponibles = isaacDisfraces.getDisponibles();
  const delDia = isaacDisfraces.delDia();
  const opciones: Opcion[] = [
    {
      eleccion: 'diario',
      nombre: 'Diario',
      sprite: delDia ? spriteDeDisfraz(delDia) : isaacSolo(),
      nota: delDia ? `hoy: ${NOMBRES[delDia]}` : 'sin juegos aún',
    },
    { eleccion: 'ninguno', nombre: 'Sin disfraz', sprite: isaacSolo() },
    ...DISFRACES.map((d) => ({
      eleccion: d as EleccionDisfraz,
      nombre: NOMBRES[d],
      sprite: spriteDeDisfraz(d),
      nota: disponibles.includes(d) ? 'con cortinilla' : undefined,
    })),
  ];

  const margen = 8;
  const left = Math.max(margen, Math.min(ancla.x + 8, window.innerWidth - tam.w - margen));
  const top = Math.max(margen, Math.min(ancla.y, window.innerHeight - tam.h - margen));
  return (
    <div
      ref={ref}
      role="dialog"
      aria-label="Ropero de Isaac"
      data-testid="isaac-ropero"
      className="fixed z-50 pixel-panel p-6 text-text"
      style={{ left, top, maxHeight: window.innerHeight - 2 * margen, overflowY: 'auto' }}
    >
      <div className="flex items-center justify-between pb-4 text-sm">
        <span>Ropero de Isaac</span>
        <button
          type="button"
          aria-label="Cerrar"
          onClick={() => roperoStore.cerrar()}
          className="bg-transparent border-none text-text-muted hover:text-text cursor-pointer px-4"
        >
          x
        </button>
      </div>
      <div className="grid grid-cols-3 gap-4">
        {opciones.map((o) => {
          const activo = o.eleccion === eleccion;
          return (
            <button
              key={o.eleccion}
              type="button"
              data-testid={`isaac-ropero-${o.eleccion}`}
              aria-pressed={activo}
              onClick={() => {
                isaacDisfraces.elegir(o.eleccion);
                roperoStore.cerrar();
              }}
              className={`flex flex-col items-center gap-2 p-4 border-2 rounded-none cursor-pointer text-xs ${
                activo
                  ? 'bg-active-bg border-accent'
                  : 'bg-btn-bg border-transparent hover:bg-btn-hover'
              }`}
              style={{ minWidth: 76 }}
            >
              <Dibujito sprite={o.sprite} />
              <span className="text-sm text-text">{o.nombre}</span>
              <span className="text-text-muted" style={{ minHeight: 14 }}>
                {o.nota ?? ''}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
