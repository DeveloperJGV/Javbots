import { useEffect, useState, useSyncExternalStore } from 'react';

import type {
  ClientMessage,
  FarmaciaCompra,
  FarmaciaMed,
  FarmaciaStatus,
  FarmaciaToma,
} from '../../../core/src/messages.js';
import type { MessageTransport } from '../../../core/src/transport.js';
import { Modal } from '../../../webview-ui/src/components/ui/Modal.js';
import perrosUrl from '../../musica/webview/assets/perros-corriendo.png';
import { horaDe, porTomaTexto } from '../core/botiquin.js';
import { FARMACIA_PANEL as P, FARMACIA_TABS, PANEL_AZUL, PANEL_AZUL_OSCURO } from './constants.js';
import { farmaciaStore } from './farmaciaStore.js';
import {
  alcanceTexto,
  botonSubir,
  caducidadTexto,
  estadoTomaTexto,
  filtrarMeds,
  fuenteTexto,
  leidaTexto,
  pacientes,
  quedanTexto,
  repeticionTexto,
  resumenTomas,
} from './farmaciaTexto.js';

type Send = (msg: ClientMessage) => void;

const VERDE = P.verde;
const AMBAR = P.ambar;
const ROJO = P.rojo;
const CIAN = P.cian;

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

/** "Sábado 5 de diciembre". */
function diaLargo(dia: string): string {
  const [y, m, d] = dia.split('-').map(Number);
  const nombre = DIAS[new Date(y, m - 1, d).getDay()];
  return `${nombre[0].toUpperCase()}${nombre.slice(1)} ${d} de ${MESES[m - 1]}`;
}

/** The clock moves (late intakes, "read X min ago"): the panel redraws every half minute while open. */
function useAhora(): number {
  const [ahora, setAhora] = useState(Date.now);
  useEffect(() => {
    const t = setInterval(() => setAhora(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  return ahora;
}

/**
 * The pharmacy's panel (features/farmacia): the cabinet with its filters, today's intakes and the shopping list,
 * read only (everything is marked on the phones). Its one action: upload the shopping list to the HQ list.
 */
export function FarmaciaPanel({ transport }: { transport: MessageTransport }) {
  const st = useSyncExternalStore(farmaciaStore.subscribe, farmaciaStore.get);
  const ahora = useAhora();
  if (!st.open || !st.status) return null;
  const s = st.status;
  const send: Send = (msg) => transport.send(msg);
  const porComprar = s.compras.filter((c) => !c.comprado).length;
  const atrasadas = resumenTomas(s.tomas).atrasadas;

  return (
    <Modal
      isOpen
      onClose={() => farmaciaStore.close()}
      title={<span style={{ color: P.titulo }}>Farmacia</span>}
      className="w-[min(820px,95vw)]"
    >
      <div className="max-h-[78vh] overflow-y-auto px-10 pb-8 flex flex-col gap-10 text-sm text-text">
        {s.estado === 'sinConectar' ? (
          <SinConectar />
        ) : (
          <>
            <div className="flex flex-wrap gap-6" role="tablist">
              {FARMACIA_TABS.map((t) => {
                const activa = t.id === st.tab;
                const n = t.id === 'compras' ? porComprar : t.id === 'tomas' ? atrasadas : 0;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={activa}
                    onClick={() => farmaciaStore.setTab(t.id)}
                    className="border-2 py-4 px-12 text-sm cursor-pointer flex items-center gap-8 bg-btn-bg hover:bg-btn-hover"
                    style={{
                      borderColor: activa ? PANEL_AZUL : 'transparent',
                      background: activa ? P.pestanaActiva : undefined,
                    }}
                  >
                    {t.label}
                    {n > 0 && (
                      <span
                        className="px-4 text-xs text-white"
                        style={{
                          background: t.id === 'tomas' ? AMBAR : ROJO,
                          color: t.id === 'tomas' ? P.tintaSobreAmbar : P.blanco,
                        }}
                      >
                        {n}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            <Encabezado s={s} ahora={ahora} send={send} />
            {s.estado === 'error' && (
              <p style={{ color: ROJO }}>{s.detalle ?? 'No pude leer el botiquín.'}</p>
            )}
            {s.estado === 'cargando' && <p className="text-text-muted">Leyendo el botiquín…</p>}
            {s.estado === 'ok' && st.tab === 'botiquin' && (
              <Botiquin s={s} paciente={st.paciente} caducidad={st.caducidad} />
            )}
            {s.estado === 'ok' && st.tab === 'tomas' && <Tomas s={s} ahora={ahora} />}
            {s.estado === 'ok' && st.tab === 'compras' && (
              <Compras s={s} send={send} subiendo={st.subiendo} />
            )}
          </>
        )}
      </div>
    </Modal>
  );
}

function Encabezado({ s, ahora, send }: { s: FarmaciaStatus; ahora: number; send: Send }) {
  const ok = s.estado === 'ok';
  const partes = [
    fuenteTexto(s),
    leidaTexto(s.leida, ahora),
    s.ultimoCambio ? `último cambio ${horaDe(Date.parse(s.ultimoCambio))}` : '',
  ].filter(Boolean);
  return (
    <div className="flex items-center justify-between gap-8 text-xs text-text-muted">
      <span className="flex items-center gap-8">
        <span
          className="inline-block w-10 h-10"
          style={{ background: ok ? VERDE : s.estado === 'error' ? ROJO : AMBAR }}
        />
        {partes.join(' · ')}
      </span>
      <button
        type="button"
        className="cursor-pointer hover:text-text"
        onClick={() => send({ type: 'refreshFarmacia' })}
      >
        Actualizar
      </button>
    </div>
  );
}

// ── Not connected ───────────────────────────────────────────────────────────

function SinConectar() {
  return (
    <div className="flex flex-col items-center gap-12 py-24 text-center">
      <CruzApagada />
      <span className="text-lg" style={{ color: P.titulo }}>
        Sin conectar
      </span>
      <p className="text-text-muted max-w-[560px]">
        La farmacia todavía no lee el botiquín de la app. Cuando haya un emulador de Firestore o
        datos de ejemplo configurados, aquí salen las medicinas, las tomas de hoy y lo que hay que
        comprar.
      </p>
      <p className="text-xs text-text-muted max-w-[560px]">
        Solo lectura: la oficina nunca escribe en la app, y lo personal de otro miembro del hogar
        nunca llega aquí.
      </p>
    </div>
  );
}

/** The big cross, switched off (drawn on a 9x9 grid). */
function CruzApagada() {
  return (
    <svg width={72} height={72} viewBox="0 0 9 9" shapeRendering="crispEdges" aria-hidden>
      <rect x={0} y={0} width={9} height={9} fill={P.vacio} />
      <path d="M3 1h3v7H3zM1 3h7v3H1z" fill={P.cruzApagada} />
      <path d="M3 1h3v1H3z" fill={P.cruzBrillo} />
    </svg>
  );
}

// ── The cabinet ─────────────────────────────────────────────────────────────

const COLOR_PACIENTE: Record<string, string> = { dueno: P.dueno, casa: P.casa };
const ROSA = P.rosa;

// Pet name -> dog drawing index (sprite sheet); real pets and the demo pets share the drawings
const PERRO_POR_NOMBRE: Record<string, number> = { Hunter: 0, Tango: 1, Rocky: 0, Luna: 1 };

function Avatar({ m }: { m: Pick<FarmaciaMed, 'paciente' | 'estante' | 'mascota'> }) {
  const perro = m.mascota ? (PERRO_POR_NOMBRE[m.paciente] ?? -1) : -1;
  if (perro >= 0)
    return (
      <span
        className="farmacia-perro inline-block w-28 h-28 shrink-0"
        title={m.paciente}
        style={{
          backgroundImage: `url(${perrosUrl})`,
          backgroundSize: '112px 56px',
          backgroundPositionY: `${-28 * perro}px`,
          imageRendering: 'pixelated',
        }}
      />
    );
  const color =
    m.estante === 'dueno'
      ? COLOR_PACIENTE.dueno
      : m.estante === 'casa' && m.paciente !== 'Casa'
        ? ROSA
        : m.mascota
          ? P.mascota
          : COLOR_PACIENTE.casa;
  return (
    <span
      className="inline-flex w-28 h-28 shrink-0 items-center justify-center text-xs"
      style={{ background: color, color: P.tintaAvatar }}
    >
      {m.paciente.slice(0, 1).toUpperCase()}
    </span>
  );
}

/** The dogs walk in place while the pointer is over them. */
const PERRO_CSS = `
@keyframes farmacia-perro-paso { from { background-position-x: 0 } to { background-position-x: -112px } }
.farmacia-fila:hover .farmacia-perro { animation: farmacia-perro-paso 0.6s steps(4) infinite; }
`;

/** A little bottle in the medicine's color (the same each time, by its id). */
function Frasquito({ m }: { m: FarmaciaMed }) {
  const colores = [
    P.frasco1,
    P.rosa,
    P.ambar,
    P.frasco4,
    P.palomita,
    P.frasco6,
    P.frasco7,
    P.frasco8,
  ];
  let h = 0;
  for (const ch of m.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const c =
    m.caducidad === 'caducado' || m.caducidad === 'pronto'
      ? P.frascoBlanco
      : colores[h % colores.length];
  return (
    <svg
      width={22}
      height={30}
      viewBox="0 0 11 15"
      shapeRendering="crispEdges"
      aria-hidden
      className="shrink-0"
    >
      <rect x={3} y={0} width={5} height={2} fill={P.frascoBlanco} />
      <rect x={1} y={3} width={9} height={11} fill={c} />
      <rect x={3} y={6} width={5} height={4} fill={P.etiqueta} />
    </svg>
  );
}

function Hora({ h, color = CIAN }: { h: string; color?: string }) {
  return (
    <span
      className="px-6 py-2 text-xs border"
      style={{ color, borderColor: P.horaBorde, background: P.horaFondo }}
    >
      {h}
    </span>
  );
}

/** Ten blocks for how full it is (red when it runs out). */
function Barra({ m }: { m: FarmaciaMed }) {
  if (m.nivel === undefined) return <span className="text-xs text-text-muted">sin cuenta</span>;
  const llenos = Math.max(m.cantidad && m.cantidad > 0 ? 1 : 0, Math.round(m.nivel * 10));
  const color = m.bajo ? P.barraBaja : P.barra;
  return (
    <span className="flex gap-2" aria-label={`${Math.round(m.nivel * 100)} %`}>
      {Array.from({ length: 10 }, (_, i) => (
        <span
          key={i}
          className="inline-block w-10 h-10"
          style={{ background: i < llenos ? color : P.vacio }}
        />
      ))}
    </span>
  );
}

function Botiquin({
  s,
  paciente,
  caducidad,
}: {
  s: FarmaciaStatus;
  paciente: string | null;
  caducidad: 'todas' | 'pronto' | 'caducadas';
}) {
  const meds = filtrarMeds(s.meds, paciente, caducidad);
  const chip = (activo: boolean, texto: string, onClick: () => void, color?: string) => (
    <button
      key={texto}
      type="button"
      onClick={onClick}
      className="border-2 py-2 px-10 text-xs cursor-pointer bg-btn-bg hover:bg-btn-hover"
      style={{ borderColor: activo ? PANEL_AZUL : 'transparent', color }}
    >
      {texto}
    </button>
  );
  const prontas = s.meds.filter((m) => m.caducidad === 'pronto').length;
  const caducadas = s.meds.filter((m) => m.caducidad === 'caducado').length;
  return (
    <div className="flex flex-col gap-10">
      <style>{PERRO_CSS}</style>
      <div className="flex flex-wrap gap-6">
        {chip(paciente === null, `Todos · ${s.meds.length}`, () => farmaciaStore.setPaciente(null))}
        {pacientes(s.meds).map((p) =>
          chip(paciente === p, p, () => farmaciaStore.setPaciente(paciente === p ? null : p)),
        )}
        <span className="w-12" />
        {chip(
          caducidad === 'pronto',
          `Caduca pronto · ${prontas}`,
          () => farmaciaStore.setCaducidad(caducidad === 'pronto' ? 'todas' : 'pronto'),
          AMBAR,
        )}
        {chip(
          caducidad === 'caducadas',
          `Caducadas · ${caducadas}`,
          () => farmaciaStore.setCaducidad(caducidad === 'caducadas' ? 'todas' : 'caducadas'),
          ROJO,
        )}
      </div>
      <p className="text-xs text-text-muted">
        Aquí sale lo compartido{s.dueno ? ` y lo personal de ${s.dueno}` : ''}. Lo personal de otro
        miembro del hogar no llega a la oficina.
      </p>
      {meds.length === 0 && (
        <p className="text-text-muted py-12 text-center">Nada con ese filtro.</p>
      )}
      {meds.map((m) => (
        <FilaMed key={m.id} m={m} hoy={s.hoy} />
      ))}
    </div>
  );
}

function FilaMed({ m, hoy }: { m: FarmaciaMed; hoy: string }) {
  const sub = [
    m.dosis,
    m.porToma !== undefined && m.porToma !== 1
      ? `${porTomaTexto(m.porToma, m.unidad)} por toma`
      : '',
  ]
    .filter(Boolean)
    .join(' · ');
  const rep = repeticionTexto(m, hoy);
  const colorCad = m.caducidad === 'caducado' ? ROJO : m.caducidad === 'pronto' ? AMBAR : VERDE;
  const quedan = [quedanTexto(m).toLowerCase(), m.bajo ? 'se está acabando' : '']
    .filter(Boolean)
    .join(' · ');
  return (
    <div
      className="farmacia-fila grid gap-10 items-center border-2 border-border bg-bg-dark px-12 py-10"
      style={{
        gridTemplateColumns: '28px minmax(0,1.6fr) minmax(0,1fr) minmax(0,0.8fr) minmax(0,1.3fr)',
      }}
    >
      <Frasquito m={m} />
      <div className="flex flex-col gap-4 min-w-0">
        <span className="text-text">{m.nombre}</span>
        {sub && <span className="text-xs text-text-muted">{sub}</span>}
        <span className="flex flex-wrap items-center gap-4 text-xs text-text-muted">
          {m.caja ? (
            <span>caja: el detalle vive en su teléfono</span>
          ) : m.horarios.length && m.enTratamiento ? (
            m.horarios.map((h) => <Hora key={h} h={h} />)
          ) : (
            <span>
              {m.enTratamiento === false && m.horarios.length ? 'sin tomar ahora' : 'sin horario'}
            </span>
          )}
          {rep && <span className="ml-4">{rep}</span>}
        </span>
      </div>
      <span className="flex items-center gap-8 min-w-0">
        <Avatar m={m} />
        <span className="truncate">{m.paciente}</span>
        {m.personal && (
          <span className="text-2xs" style={{ color: P.personal }}>
            personal
          </span>
        )}
      </span>
      <span className="flex flex-col gap-4 text-xs">
        <span className="text-text">{m.caduca}</span>
        <span style={{ color: colorCad }}>
          {caducidadTexto(m)
            .replace(/^Caduca \d.*$/, 'vigente')
            .toLowerCase()}
        </span>
      </span>
      <span className="flex flex-col gap-4 text-xs text-text-muted">
        <Barra m={m} />
        {quedan && <span>{quedan}</span>}
        {alcanceTexto(m) && (
          <span
            style={{ color: m.alcanzaDias !== undefined && m.alcanzaDias <= 3 ? AMBAR : undefined }}
          >
            {alcanceTexto(m).toLowerCase()}
          </span>
        )}
      </span>
    </div>
  );
}

// ── Today's intakes ─────────────────────────────────────────────────────────

function Tomas({ s, ahora }: { s: FarmaciaStatus; ahora: number }) {
  const r = resumenTomas(s.tomas);
  const ya = horaDe(ahora);
  const hoyEs = s.hoy;
  const pasadas = s.tomas.filter((t) => (t.hora ?? t.tomadaA ?? '99:99') <= ya);
  const futuras = s.tomas.filter((t) => (t.hora ?? t.tomadaA ?? '99:99') > ya);
  const proxima = futuras.find((t) => t.estado === 'pendiente')?.hora;
  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center justify-between gap-8">
        <span className="text-base text-text">{diaLargo(hoyEs)}</span>
        <span className="flex items-center gap-8 text-xs text-text-muted">
          {r.hechas} de {r.total} tomadas
          <span className="flex gap-3">
            {Array.from({ length: r.total }, (_, i) => (
              <span
                key={i}
                className="inline-block w-20 h-10"
                style={{ background: i < r.hechas ? PANEL_AZUL : P.vacio }}
              />
            ))}
          </span>
        </span>
      </div>
      {s.tomas.length === 0 && (
        <p className="text-text-muted py-12 text-center">Hoy no toca nada.</p>
      )}
      {pasadas.map((t) => (
        <FilaToma key={t.clave} t={t} />
      ))}
      {s.tomas.length > 0 && (
        <div className="flex items-center gap-8 text-xs" style={{ color: ROSA }}>
          <span className="flex-1 h-2" style={{ background: ROSA }} />
          ahora · {ya}
          <span className="flex-1 h-2" style={{ background: ROSA }} />
        </div>
      )}
      {futuras.map((t) => (
        <FilaToma key={t.clave} t={t} />
      ))}
      <div className="flex justify-between gap-8 border-t-2 border-dashed border-border pt-8 text-xs text-text-muted">
        <span>Se marcan en la app del teléfono. Aquí solo se ven.</span>
        {proxima && <span style={{ color: CIAN }}>Próxima: {proxima}</span>}
      </div>
    </div>
  );
}

function Palomita({ estado }: { estado: FarmaciaToma['estado'] }) {
  if (estado === 'hecha')
    return (
      <svg width={24} height={24} viewBox="0 0 8 8" shapeRendering="crispEdges" aria-label="hecha">
        <rect width={8} height={8} fill={P.palomita} />
        <path d="M1 4h1v1H1zM2 5h1v1H2zM3 4h1v1H3zM4 3h1v1H4zM5 2h1v1H5z" fill={P.tintaPalomita} />
      </svg>
    );
  if (estado === 'atrasada')
    return (
      <svg
        width={24}
        height={24}
        viewBox="0 0 8 8"
        shapeRendering="crispEdges"
        aria-label="sin marcar"
        className="farmacia-late"
      >
        <rect width={8} height={8} fill={AMBAR} />
        <path d="M3 1h2v4H3zM3 6h2v1H3z" fill={P.tintaAviso} />
      </svg>
    );
  return (
    <span
      className="inline-block w-24 h-24 border-2"
      style={{ borderColor: P.pendiente }}
      aria-label="pendiente"
    />
  );
}

function FilaToma({ t }: { t: FarmaciaToma }) {
  const color = t.estado === 'hecha' ? VERDE : t.estado === 'atrasada' ? AMBAR : P.pendiente;
  const hora = t.hora ?? t.tomadaA ?? '--:--';
  const sub = [
    t.paciente,
    t.porToma && t.porToma !== '1' ? t.porToma : '',
    t.hora ? '' : 'sin horario',
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <div
      className="grid items-center gap-12 bg-bg-dark px-12 py-10"
      style={{ gridTemplateColumns: '90px 28px 1fr auto', borderLeft: `4px solid ${color}` }}
    >
      <span
        className="text-lg tracking-wider"
        style={{
          color: t.estado === 'hecha' ? P.horaHecha : t.estado === 'atrasada' ? AMBAR : CIAN,
        }}
      >
        {hora}
      </span>
      <Palomita estado={t.estado} />
      <span className="flex flex-col gap-2 min-w-0">
        <span className="text-text">{t.dosis ? `${t.nombre} ${t.dosis}` : t.nombre}</span>
        <span className="text-xs text-text-muted">{sub}</span>
      </span>
      <span
        className="text-xs"
        style={{
          color: t.estado === 'hecha' ? VERDE : t.estado === 'atrasada' ? AMBAR : P.apagado,
        }}
      >
        {estadoTomaTexto(t)}
      </span>
    </div>
  );
}

// ── Shopping ────────────────────────────────────────────────────────────────

const GRUPOS: { motivo: FarmaciaCompra['motivo']; titulo: string; color: string }[] = [
  { motivo: 'seAcaba', titulo: 'Se está acabando', color: ROJO },
  { motivo: 'caduca', titulo: 'Caduca pronto', color: AMBAR },
  { motivo: 'caducado', titulo: 'Ya caducó', color: P.caducado },
  { motivo: 'aMano', titulo: 'Anotado a mano', color: P.frascoBlanco },
];

function Compras({ s, send, subiendo }: { s: FarmaciaStatus; send: Send; subiendo: boolean }) {
  const boton = botonSubir(s, subiendo);
  return (
    <div className="flex flex-col gap-8">
      {s.compras.length === 0 && (
        <p className="text-text-muted py-12 text-center">No hay nada que comprar.</p>
      )}
      {GRUPOS.map((g) => {
        const filas = s.compras.filter((c) => c.motivo === g.motivo);
        if (filas.length === 0) return null;
        return (
          <div key={g.motivo} className="flex flex-col gap-6">
            <span className="text-xs mt-6" style={{ color: g.color }}>
              {g.titulo}
            </span>
            {filas.map((c) => (
              <FilaCompra key={c.id} c={c} color={g.color} />
            ))}
          </div>
        );
      })}
      <div className="flex flex-wrap items-center justify-between gap-10 border-t-2 border-dashed border-border pt-10 text-xs text-text-muted">
        <span className="max-w-[440px]">
          La arma la app del teléfono: lo que se acaba, lo que caduca y lo que anotan a mano. Aquí
          solo se ve; el botón la sube a tu Lista del HQ sin repetir lo que ya está.
        </span>
        <button
          type="button"
          disabled={!boton.puede}
          title={boton.motivo}
          onClick={() => {
            farmaciaStore.setSubiendo(true);
            send({ type: 'subirFarmaciaCompras' });
          }}
          className="border-2 py-6 px-14 text-sm"
          style={{
            background: boton.puede ? PANEL_AZUL_OSCURO : P.botonApagado,
            borderColor: boton.puede ? P.dueno : P.pendiente,
            color: boton.puede ? P.blanco : P.apagado,
            cursor: boton.puede ? 'pointer' : 'default',
          }}
        >
          {boton.texto}
        </button>
      </div>
      {s.aviso && (
        <p className="text-xs text-right" style={{ color: CIAN }}>
          {s.aviso}
        </p>
      )}
    </div>
  );
}

function FilaCompra({ c, color }: { c: FarmaciaCompra; color: string }) {
  return (
    <div
      className="grid items-center gap-12 border-2 border-border bg-bg-dark px-12 py-8"
      style={{ gridTemplateColumns: '22px 1fr auto', opacity: c.comprado ? 0.55 : 1 }}
    >
      <span
        className="inline-block w-20 h-20 border-2"
        style={{ borderColor: P.casilla, background: c.comprado ? P.casillaComprada : undefined }}
      />
      <span className="flex flex-col gap-2 min-w-0">
        <span
          className="text-text"
          style={{ textDecoration: c.comprado ? 'line-through' : undefined }}
        >
          {c.nombre}
        </span>
        {c.detalle && <span className="text-xs text-text-muted">{c.detalle}</span>}
      </span>
      <span className="flex flex-col items-end gap-2 text-xs">
        {c.nota && <span style={{ color: c.comprado ? P.apagado : color }}>{c.nota}</span>}
        {c.enLista && !c.comprado && <span style={{ color: CIAN }}>en la Lista del HQ</span>}
      </span>
    </div>
  );
}
