import './dosMaquinas.css';

import { type ReactNode, useState, useSyncExternalStore } from 'react';

import type { PiezaConexion, TableroConexiones } from '../../../core/src/messages.js';
import { mandoStore } from '../../mando/webview/mandoStore.js';
import { AyudanteMaquina } from './AyudanteMaquina.js';
import {
  animosDosMaquinas,
  dosMaquinas,
  type DosMaquinasVista,
  type Enlace,
  horaDigital,
} from './connectionsText.js';
import { ENLACE_PENDIENTE, PC_APAGADA, PC_ESCALA, PC_PRENDIDA, STATE_COLORS } from './constants.js';

const PALABRA: Record<Enlace['estado'], string> = {
  ok: 'Conectado',
  warn: 'Con falla',
  off: 'Cortado',
  pendiente: 'Revisando',
};

const color = (e: Enlace['estado']): string =>
  e === 'pendiente' ? ENLACE_PENDIENTE : STATE_COLORS[e];

/** One of the two computers, its screen lit while it can be reached, with its helper on the cables' side. */
function Maquina({
  nombre,
  prendida,
  pie,
  ayudante,
  ayudanteAntes = false,
}: {
  nombre: string;
  prendida: boolean;
  pie: string;
  ayudante?: ReactNode;
  /** The helper goes left of the computer (the other machine, whose cables come from the left). */
  ayudanteAntes?: boolean;
}) {
  const medida = { width: 16 * PC_ESCALA, height: 32 * PC_ESCALA };
  return (
    <div className="flex flex-col items-center justify-end gap-2 min-w-[96px] shrink-0">
      <div className={`flex items-end gap-2 ${ayudanteAntes ? 'flex-row-reverse' : ''}`}>
        <div className="relative" style={medida} data-prendida={prendida}>
          {(prendida ? PC_PRENDIDA : [PC_APAGADA]).map((src, i) => (
            <img
              key={src}
              src={src}
              alt=""
              className={`absolute inset-0 ${prendida ? `dm-pantalla dm-pantalla-${i + 1}` : ''}`}
              style={{ ...medida, imageRendering: 'pixelated' }}
            />
          ))}
        </div>
        {ayudante}
      </div>
      <span className="max-w-full truncate text-text" title={nombre}>
        {nombre}
      </span>
      <span className="text-2xs text-text-muted">{pie}</span>
    </div>
  );
}

/** The cable: packets running when it works (in its direction), blinking when it fails, snapped when it's down. */
function Cable({ enlace }: { enlace: Enlace }) {
  const { estado, sentido } = enlace;
  const style = { color: color(estado) };
  if (estado === 'off')
    return (
      <span className="dm-cable" style={style} aria-hidden>
        <span className="dm-corte-lado" />
        <span className="dm-chispa" />
        <span className="dm-corte-lado" />
      </span>
    );
  if (estado !== 'ok')
    return (
      <span className="dm-cable" style={style} aria-hidden>
        <span className={`dm-linea ${estado === 'warn' ? 'dm-parpadea' : ''}`} />
      </span>
    );
  return (
    <span className="dm-cable" style={style} aria-hidden>
      {sentido !== 'vuelta' && <span className="dm-linea dm-corre" />}
      {sentido !== 'ida' && <span className="dm-linea dm-corre dm-regresa" />}
    </span>
  );
}

const FLECHA: Record<Enlace['sentido'], string> = { ida: '→', vuelta: '←', ambos: '↔' };

/**
 * «Las dos máquinas»: this computer and the other one face to face, a cable for each way they are linked and a
 * headline that says it at a glance. A click on a cable opens that piece's guide right below.
 */
export function DosMaquinas({
  tablero,
  guia,
}: {
  tablero: TableroConexiones;
  /** The board's own guide for a piece. */
  guia: (p: PiezaConexion) => ReactNode;
}) {
  const [abierto, setAbierto] = useState<string>();
  // The HQ's two helpers, one per machine (mando.json, ajustes.ayudantes): names and which one is this machine's
  const { ayudantes } = useSyncExternalStore(mandoStore.subscribe, mandoStore.get, mandoStore.get);
  const vista: DosMaquinasVista | null = dosMaquinas(tablero);
  if (!vista) return null;
  const estadoDe = (id: string) => vista.enlaces.find((e) => e.id === id)?.estado;
  // The other computer is dark only when nothing gets to it at all
  const llega = ['otra-tailscale', 'otra-ssh', 'otra-oficina'].some((id) => estadoDe(id) !== 'off');
  const enlace = vista.enlaces.find((e) => e.id === abierto);
  const hora = horaDigital(vista.enlaces.map((e) => e.pieza.revisada).sort()[0]);
  const animos = animosDosMaquinas(vista, llega);
  const aqui = ayudantes.local;
  const otra = aqui === 'a' ? 'b' : 'a';
  const colorGlobo = color(vista.estado === 'off' || !llega ? 'off' : 'warn');
  return (
    <section aria-label="Las dos máquinas" className="flex flex-col gap-4">
      <div
        className="border-2 bg-bg px-8 py-4 shadow-pixel flex items-baseline gap-8"
        style={{ borderColor: color(vista.estado) }}
        role="status"
      >
        <span className="flex-1 min-w-0 text-lg" style={{ color: color(vista.estado) }}>
          {vista.titular}
        </span>
        <span className="shrink-0 text-xs text-text-muted tabular-nums" title="Cuándo se revisó">
          {hora}
        </span>
      </div>
      <div className="flex items-stretch gap-4 border-2 border-border bg-bg p-4">
        <Maquina
          nombre={tablero.estaOficina.nombre}
          prendida
          pie="aquí"
          ayudante={
            <AyudanteMaquina
              quien={aqui}
              nombre={ayudantes[aqui]}
              animo={animos.aqui.animo}
              globo={animos.aqui.globo}
              haciaDerecha
              color={colorGlobo}
            />
          }
        />
        <ul className="flex-1 min-w-0 flex flex-col">
          {vista.enlaces.map((e) => (
            <li key={e.id}>
              <button
                type="button"
                className={`w-full flex flex-col gap-1 px-4 py-2 text-left cursor-pointer border-2 hover:bg-btn-hover ${
                  abierto === e.id ? 'border-accent bg-active-bg' : 'border-transparent'
                }`}
                aria-expanded={abierto === e.id}
                data-estado={e.estado}
                title={e.pieza.detalle}
                onClick={() => setAbierto(abierto === e.id ? undefined : e.id)}
              >
                <span className="flex items-baseline gap-4 text-xs">
                  <span className="flex-1 min-w-0 truncate text-text">
                    {e.titulo} <span className="text-text-muted">{FLECHA[e.sentido]}</span>
                  </span>
                  <span className="shrink-0" style={{ color: color(e.estado) }}>
                    {PALABRA[e.estado]}
                  </span>
                </span>
                <Cable enlace={e} />
              </button>
            </li>
          ))}
        </ul>
        <Maquina
          nombre={tablero.otraOficina.nombre}
          prendida={llega}
          pie={llega ? 'la otra' : 'no contesta'}
          ayudanteAntes
          ayudante={
            <AyudanteMaquina
              quien={otra}
              nombre={ayudantes[otra]}
              animo={animos.otra.animo}
              globo={animos.otra.globo}
              haciaDerecha={false}
              color={colorGlobo}
            />
          }
        />
      </div>
      {enlace && (
        <div className="flex flex-col">
          <span className="text-accent-bright">{enlace.titulo}</span>
          <span className="text-xs text-text-muted">{enlace.pieza.detalle}</span>
          {guia(enlace.pieza)}
        </div>
      )}
    </section>
  );
}
