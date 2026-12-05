import { useSyncExternalStore } from 'react';

import type {
  ClientMessage,
  ConnectionInfo,
  ConnectionUsage,
  PiezaConexion,
  TableroConexiones,
} from '../../../core/src/messages.js';
import { Button } from '../../../webview-ui/src/components/ui/Button.js';
import { officeToken } from '../../../webview-ui/src/officeToken.js';
import { type AccionGuia, type Guia, guiaDe } from '../guia/guias.js';
import { connectionsStore } from './connectionsStore.js';
import {
  conteo,
  enOrdenDeEncendido,
  horaDigital,
  porGrupo,
  porQueNoOtra,
  resumenTablero,
} from './connectionsText.js';
import { STATE_COLORS, STATE_SHINE, USO_AVISO } from './constants.js';
import { DosMaquinas } from './DosMaquinas.js';

type Send = (msg: ClientMessage) => void;

/** The light's word, said next to its color (the color alone is not enough). */
const SEMAFORO: Record<PiezaConexion['estado'], string> = {
  ok: 'Verde',
  warn: 'Amarillo',
  off: 'Rojo',
  idea: 'Planeado',
};

/** The two offices: where you are, and a way to the other one (never with a token in the link). */
export function BotonesOficinas({ tablero }: { tablero: TableroConexiones }) {
  const no = porQueNoOtra(tablero);
  const o = tablero.otraOficina;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-6 items-center">
        <Button size="sm" variant="active" type="button" aria-current="true" title="Estás aquí">
          <span style={{ color: STATE_COLORS.ok }}>●</span> {tablero.estaOficina.nombre} · aquí
        </Button>
        <Button
          size="sm"
          type="button"
          variant={no ? 'disabled' : 'accent'}
          disabled={!!no}
          title={no ?? `Abrir ${o.nombre} en el navegador`}
          onClick={() => {
            if (o.url) window.open(o.url, '_blank', 'noopener,noreferrer');
          }}
        >
          <span style={{ color: STATE_COLORS[o.estado] }}>●</span> {o.nombre} →
        </Button>
      </div>
      {no && <p className="text-xs text-text-muted">{no}</p>}
    </div>
  );
}

/**
 * How much of the hour's allowance is spent: one segment per who spent it (the first in the light's color, the next
 * in its lighter shade), and a mark where the light turns amber.
 */
function BarraUso({ uso, estado }: { uso: ConnectionUsage; estado: PiezaConexion['estado'] }) {
  const tope = Math.max(1, uso.limit);
  const usado = uso.parts.reduce((s, x) => s + x.count, 0);
  const tonos = [STATE_COLORS[estado], STATE_SHINE[estado]];
  return (
    <span
      className="relative mt-6 h-12 w-full max-w-[240px] bg-bg border-2 border-border flex overflow-hidden"
      role="img"
      aria-label={`${usado} de ${uso.limit} esta hora`}
      title={`${uso.parts.map((x) => `${x.label} ${x.count}`).join(' · ')} de ${uso.limit}`}
    >
      {uso.parts.map((x, i) => (
        <span
          key={x.label}
          style={{
            width: `${Math.min(100, (x.count / tope) * 100)}%`,
            background: tonos[i % tonos.length],
          }}
        />
      ))}
      <span
        className="absolute top-0 bottom-0 w-[2px]"
        style={{ left: `${USO_AVISO * 100}%`, background: STATE_COLORS.warn, opacity: 0.6 }}
      />
    </span>
  );
}

function Fila({
  p,
  n,
  abierta,
  revisando,
  send,
  connections,
  tablero,
}: {
  p: PiezaConexion;
  n?: number;
  abierta: boolean;
  revisando: boolean;
  send: Send;
  connections: readonly ConnectionInfo[] | undefined;
  tablero: TableroConexiones;
}) {
  const revisar = () => {
    connectionsStore.revisando(p.id);
    send({ type: 'revisarConexiones', id: p.id });
  };
  return (
    <li className="flex flex-col">
      <div className="flex items-center gap-6">
        <button
          type="button"
          className="flex-1 min-w-0 flex items-center gap-6 text-left cursor-pointer hover:bg-btn-hover px-4 py-2"
          aria-expanded={abierta}
          onClick={() => connectionsStore.seleccionar(p.id)}
        >
          {n !== undefined && <span className="w-16 text-text-muted text-right">{n}.</span>}
          <span
            className="w-10 h-10 shrink-0 border-2 border-border"
            style={{ background: STATE_COLORS[p.estado] }}
            role="img"
            aria-label={SEMAFORO[p.estado]}
          />
          <span className="flex-1 min-w-0">
            <span className="text-text">{p.nombre}</span>
            {p.cuarto && <span className="text-text-muted"> · {p.cuarto}</span>}
            <span className="block text-xs text-text-muted truncate">
              {SEMAFORO[p.estado]}
              {p.detalle ? `: ${p.detalle}` : ''}
            </span>
            {p.uso && <BarraUso uso={p.uso} estado={p.estado} />}
          </span>
          <span className="shrink-0 text-xs text-text-muted tabular-nums" title="Cuándo se revisó">
            {horaDigital(p.revisada)}
          </span>
        </button>
        <Button size="sm" type="button" disabled={revisando} onClick={revisar}>
          {revisando ? 'Revisando…' : 'Revisar ahora'}
        </Button>
      </div>
      {abierta && (
        <GuiaVista
          p={p}
          guia={guiaDe(p, connections)}
          send={send}
          revisar={revisar}
          tablero={tablero}
        />
      )}
    </li>
  );
}

function BotonAccion({
  accion,
  revisar,
  tablero,
}: {
  accion: AccionGuia;
  revisar: () => void;
  tablero: TableroConexiones;
}) {
  if (accion === 'revisar')
    return (
      <Button size="sm" type="button" onClick={revisar}>
        Revisar ahora
      </Button>
    );
  if (accion === 'conectarGoogle') {
    const token = officeToken();
    if (!token)
      return (
        <span className="text-xs text-text-muted">Abre la oficina con su enlace con token.</span>
      );
    return (
      <a
        href={`/api/google/login?token=${encodeURIComponent(token)}`}
        target="_blank"
        rel="noreferrer"
      >
        <Button size="sm" variant="accent" type="button">
          Conectar Google
        </Button>
      </a>
    );
  }
  const no = porQueNoOtra(tablero);
  return (
    <Button
      size="sm"
      type="button"
      variant={no ? 'disabled' : 'accent'}
      disabled={!!no}
      title={no ?? undefined}
      onClick={() => {
        if (tablero.otraOficina.url)
          window.open(tablero.otraOficina.url, '_blank', 'noopener,noreferrer');
      }}
    >
      Abrir {tablero.otraOficina.nombre}
    </Button>
  );
}

/** A guide's line with its `commands` set apart, so they read as something to type. */
export function ConCodigo({ texto }: { texto: string }) {
  return (
    <>
      {texto.split(/(`[^`]+`)/).map((parte, i) =>
        parte.startsWith('`') && parte.endsWith('`') && parte.length > 2 ? (
          <code
            key={i}
            className="px-2 bg-bg-dark text-accent-bright border border-border"
            style={{ font: 'inherit' }}
          >
            {parte.slice(1, -1)}
          </code>
        ) : (
          <span key={i}>{parte}</span>
        ),
      )}
    </>
  );
}

/** What it is, the steps (the one to do now highlighted) and what to do when it is red or yellow. */
function GuiaVista({
  p,
  guia,
  revisar,
  tablero,
}: {
  p: PiezaConexion;
  guia: Guia;
  send: Send;
  revisar: () => void;
  tablero: TableroConexiones;
}) {
  const actual = p.estado === 'ok' || p.estado === 'idea' ? -1 : (p.paso ?? 0);
  const necesita = (p.necesita ?? [])
    .map((id) => tablero.piezas.find((x) => x.id === id))
    .filter((x): x is PiezaConexion => !!x && x.estado !== 'ok');
  return (
    <div className="ml-24 mt-2 mb-6 border-2 border-border bg-bg p-8 flex flex-col gap-4">
      <p className="text-text">{guia.que}</p>
      {necesita.length > 0 && (
        <p className="text-xs" style={{ color: STATE_COLORS.warn }}>
          Antes necesita: {necesita.map((x) => x.nombre).join(', ')}.
        </p>
      )}
      {p.arreglo && p.arreglo.length > 0 && p.estado !== 'ok' && (
        <div
          className="flex flex-col gap-2 border-2 px-6 py-4"
          style={{ borderColor: STATE_COLORS[p.estado] }}
        >
          <span style={{ color: STATE_COLORS[p.estado] }}>Qué falta aquí: {p.detalle}</span>
          <ol className="flex flex-col gap-2 list-decimal pl-16">
            {p.arreglo.map((linea, i) => (
              <li key={i} className="text-text">
                <ConCodigo texto={linea} />
              </li>
            ))}
          </ol>
        </div>
      )}
      <ol className="flex flex-col gap-4">
        {guia.pasos.map((paso, i) => (
          <li
            key={i}
            className={`flex flex-col gap-2 px-6 py-4 border-l-4 ${
              i === actual ? 'border-accent bg-active-bg' : 'border-transparent'
            }`}
            aria-current={i === actual ? 'step' : undefined}
          >
            <span className={i === actual ? 'text-accent-bright' : 'text-text-muted'}>
              {i === actual ? '▶ ' : ''}Paso {i + 1}. <ConCodigo texto={paso.texto} />
            </span>
            {paso.accion && (
              <span className="self-start">
                <BotonAccion accion={paso.accion} revisar={revisar} tablero={tablero} />
              </span>
            )}
          </li>
        ))}
      </ol>
      {p.estado === 'off' && (
        <p className="text-xs text-text-muted">Si está en rojo: {guia.siRojo}</p>
      )}
      {p.estado === 'warn' && (
        <p className="text-xs text-text-muted">Si está en amarillo: {guia.siAmarillo}</p>
      )}
      {p.estado === 'ok' && (
        <p className="text-xs text-text-muted">En verde: no hay nada que hacer.</p>
      )}
    </div>
  );
}

/**
 * The HQ's connections board: one row per piece with its light (checked for real) and when it was checked, "Revisar
 * ahora", and its guide when clicked. Two views: by group, or the start-up walk with how many are green.
 */
export function TableroVista({ send }: { send: Send }) {
  const { tablero, connections, vista, seleccion, revisando } = useSyncExternalStore(
    connectionsStore.subscribe,
    connectionsStore.get,
    connectionsStore.get,
  );
  if (!tablero) return <p className="text-text-muted">Revisando las conexiones…</p>;
  const c = conteo(tablero.piezas);
  const todas = revisando.includes('*');
  const fila = (p: PiezaConexion, n?: number) => (
    <Fila
      key={p.id}
      p={p}
      n={n}
      abierta={seleccion === p.id}
      revisando={todas || revisando.includes(p.id)}
      send={send}
      connections={connections}
      tablero={tablero}
    />
  );
  return (
    <div className="flex flex-col gap-8">
      <DosMaquinas
        tablero={tablero}
        guia={(p) => (
          <GuiaVista
            p={p}
            guia={guiaDe(p, connections)}
            send={send}
            revisar={() => {
              connectionsStore.revisando(p.id);
              send({ type: 'revisarConexiones', id: p.id });
            }}
            tablero={tablero}
          />
        )}
      />
      <BotonesOficinas tablero={tablero} />
      <div className="flex flex-wrap items-center gap-6">
        <span className="flex-1 text-text">{resumenTablero(tablero.piezas)}</span>
        <Button
          size="sm"
          type="button"
          variant={vista === 'grupos' ? 'active' : 'default'}
          onClick={() => connectionsStore.setVista('grupos')}
        >
          Por grupo
        </Button>
        <Button
          size="sm"
          type="button"
          variant={vista === 'encendido' ? 'active' : 'default'}
          onClick={() => connectionsStore.setVista('encendido')}
        >
          Encendido
        </Button>
        <Button
          size="sm"
          type="button"
          disabled={todas}
          onClick={() => {
            connectionsStore.revisando('*');
            send({ type: 'revisarConexiones' });
          }}
        >
          {todas ? 'Revisando…' : 'Revisar todo'}
        </Button>
      </div>
      {vista === 'encendido' ? (
        <div className="flex flex-col gap-4">
          <p className="text-text-muted">
            El recorrido para dejar todo prendido: de arriba abajo, cada pieza necesita las de
            antes. Toca una para ver sus pasos.
          </p>
          <div
            className="h-8 w-full bg-bg border-2 border-border flex"
            role="img"
            aria-label={`${c.verde} de ${c.total} en verde`}
          >
            <span
              style={{
                width: `${(c.verde / Math.max(1, c.total)) * 100}%`,
                background: STATE_COLORS.ok,
              }}
            />
            <span
              style={{
                width: `${(c.amarillo / Math.max(1, c.total)) * 100}%`,
                background: STATE_COLORS.warn,
              }}
            />
            <span
              style={{
                width: `${(c.rojo / Math.max(1, c.total)) * 100}%`,
                background: STATE_COLORS.off,
              }}
            />
          </div>
          <ul className="flex flex-col gap-2">
            {enOrdenDeEncendido(tablero.piezas).map((p, i) => fila(p, i + 1))}
          </ul>
        </div>
      ) : (
        porGrupo(tablero.piezas).map((g) => (
          <div key={g.id} className="flex flex-col gap-2">
            <div className="text-lg text-accent-bright">{g.titulo}</div>
            <ul className="flex flex-col gap-2">{g.piezas.map((p) => fila(p))}</ul>
          </div>
        ))
      )}
    </div>
  );
}
