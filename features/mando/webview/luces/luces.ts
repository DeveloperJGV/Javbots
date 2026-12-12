import type { FurnitureInstance, TileType } from '../../../../webview-ui/src/office/types.js';
import { musicStore } from '../../../musica/webview/musicStore.js';
import { mandoStore } from '../mandoStore.js';
import { agentesOficina } from '../personajes/agentesOficina.js';
import { alertaDe, AnimoLuces, faseCompas, type MetaAnimo, trabajoDe } from './animo.js';
import { ponerPortada } from './fuentes.js';
import { planoEnCache, ponerLuces } from './pintar.js';
import { neonPiso } from './piso.js';

/** Junta lo que la oficina ya sabe (agentes, lista, qué viene, música) y mueve las luces del HQ cuadro a cuadro. */

let animo = new AnimoLuces();
let antes: number | null = null;
let alerta: { seg: number; lista: unknown; queViene: unknown; valor: MetaAnimo['alerta'] } | null =
  null;

function metaAhora(): MetaAnimo {
  const ms = Date.now();
  const s = mandoStore.get();
  const seg = Math.floor(ms / 1000);
  // La alerta depende de la hora: basta revisarla una vez por segundo
  if (alerta?.seg !== seg || alerta.lista !== s.lista || alerta.queViene !== s.queViene)
    alerta = {
      seg,
      lista: s.lista,
      queViene: s.queViene,
      valor: alertaDe(s.lista, s.queViene, new Date(ms)),
    };
  const m = musicStore.get();
  const pista =
    m.track && m.status?.enabled !== false ? { ...m.track, receivedAt: m.receivedAt } : undefined;
  return {
    trabajo: trabajoDe(agentesOficina()),
    alerta: alerta.valor,
    compas: faseCompas(pista, ms),
  };
}

/** Las luces de este cuadro: prepara la del cuarto y devuelve el neón del piso. `o` null: este piso no es el HQ. */
export function lucesHQ(
  timeSec: number,
  o: { x: number; y: number } | null,
  mapa: TileType[][] | undefined,
  opts: { quieto: boolean; abierto: boolean },
): FurnitureInstance[] {
  if (!o || !mapa) {
    ponerLuces(null);
    antes = null;
    animo = new AnimoLuces();
    return [];
  }
  const dt = antes === null ? 0 : Math.max(0, timeSec - antes);
  antes = timeSec;
  const meta = metaAhora();
  if (meta.compas !== null) ponerPortada(musicStore.get().coverSprite);
  const a = animo.avanzar(meta, dt, opts.quieto);
  ponerLuces({ o, animo: a, abierto: opts.abierto, alerta: meta.alerta });
  if (
    typeof window !== 'undefined' &&
    (window as { __PIXEL_AGENTS_E2E?: boolean }).__PIXEL_AGENTS_E2E
  )
    (window as unknown as { __mandoLuces: unknown }).__mandoLuces = { meta, animo: a };
  return [neonPiso(planoEnCache(mapa, o), o, a, opts.abierto)];
}
