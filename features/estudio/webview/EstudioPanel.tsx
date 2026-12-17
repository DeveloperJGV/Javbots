import { useSyncExternalStore } from 'react';

import type {
  EstudioEtapa,
  EstudioPendiente,
  EstudioStatus,
  EstudioTrabajo,
} from '../../../core/src/messages.js';
import { Button } from '../../../webview-ui/src/components/ui/Button.js';
import { Modal } from '../../../webview-ui/src/components/ui/Modal.js';
import { CatalogoTab } from './CatalogoTab.js';
import { BARRA_EN_CURSO, BARRA_LISTO, BARRA_PEDIDO, DIGITO, LUZ_TIBIA, NEON } from './constants.js';
import { estudioStore } from './estudioStore.js';
import { ETAPA_TEXTO, horaLeida, nombreCorto, resumen } from './estudioText.js';

const ETAPAS: readonly EstudioEtapa[] = ['enCurso', 'pedido', 'listo'];
const COLOR_ETAPA: Readonly<Record<EstudioEtapa, string>> = {
  enCurso: BARRA_EN_CURSO,
  pedido: BARRA_PEDIDO,
  listo: BARRA_LISTO,
};

/** A number with its label, like the studio's counters. */
function Cifra({ n, texto }: { n: number | string; texto: string }) {
  return (
    <div className="flex flex-col items-center px-8 py-4 bg-bg-dark border-2 border-border min-w-[88px]">
      <span className="text-2xl" style={{ color: DIGITO }}>
        {n}
      </span>
      <span className="text-xs text-text-muted">{texto}</span>
    </div>
  );
}

function Pendiente({ p }: { p: EstudioPendiente }) {
  return (
    <li className="flex items-start justify-between gap-8 py-2">
      <span className="flex-1">{p.texto}</span>
      {p.subido ? (
        <span className="text-xs text-status-success whitespace-nowrap">En la Lista</span>
      ) : (
        <Button size="sm" onClick={() => estudioStore.subir(p.clave)}>
          Subir a la Lista
        </Button>
      )}
    </li>
  );
}

function Trabajo({ t, actual }: { t: EstudioTrabajo; actual: boolean }) {
  return (
    <li
      className="flex items-baseline justify-between gap-8 py-2 px-6"
      style={actual ? { borderLeft: `3px solid ${NEON}` } : { borderLeft: '3px solid transparent' }}
    >
      <span className="flex-1">
        {nombreCorto(t.carpeta)}
        <span className="text-xs text-text-muted"> · {t.carpeta.slice(0, 10)}</span>
      </span>
      {t.videos ? (
        <span className="text-xs whitespace-nowrap">
          {t.videos} {t.videos === 1 ? 'video' : 'videos'}
        </span>
      ) : null}
      {t.totalPreguntas ? (
        <span className="text-xs text-status-permission whitespace-nowrap">
          {t.totalPreguntas} {t.totalPreguntas === 1 ? 'pregunta' : 'preguntas'}
        </span>
      ) : null}
    </li>
  );
}

function SinCarpeta({ status }: { status: EstudioStatus }) {
  return (
    <div className="flex flex-col gap-6">
      <p className="text-status-permission">
        {status.estado === 'falta'
          ? `No encuentro la carpeta del proyecto (${status.carpeta ?? ''}).`
          : 'El estudio todavía no sabe qué proyecto leer.'}
      </p>
      <ol className="list-decimal pl-20 flex flex-col gap-4 text-text-muted">
        <li>
          Abre <code>~/.pixel-agents/estudio.json</code> (créalo si no existe).
        </li>
        <li>
          Pon la ruta de tu proyecto de videos:{' '}
          <code>{'{ "ajustes": { "carpeta": "…", "rotulo": "Estudio" } }'}</code>. Si guardas tus
          grabaciones aparte, agrega <code>"grabaciones": "…"</code>.
        </li>
        <li>
          Lee los encargos de <code>ia/encargos</code> y los videos de <code>salida</code> (se
          cambian con <code>"encargos"</code> y <code>"salida"</code>). Solo lee: nunca escribe en
          tu proyecto.
        </li>
        <li>Vuelve aquí y da clic en Actualizar.</li>
      </ol>
    </div>
  );
}

function Trabajos({ status }: { status: EstudioStatus }) {
  const r = resumen(status);
  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-wrap gap-6">
        <Cifra n={status.videos} texto="videos terminados" />
        <Cifra n={r.porEtapa.enCurso + r.porEtapa.pedido} texto="encargos abiertos" />
        <Cifra
          n={r.grabaciones ?? '--'}
          texto={
            status.grabaciones?.estado === 'falta'
              ? 'no encuentro las grabaciones'
              : r.grabaciones === undefined
                ? 'grabaciones (sin carpeta)'
                : 'grabaciones sin usar'
          }
        />
        <Cifra n={r.preguntas ?? 0} texto="preguntas abiertas" />
      </div>
      {r.enCurso && (
        <p>
          <span style={{ color: NEON }}>● </span>
          Ahora: <strong>{nombreCorto(r.enCurso.carpeta)}</strong> (
          {ETAPA_TEXTO[r.enCurso.etapa].toLowerCase()})
        </p>
      )}
      {status.trabajos.length === 0 && (
        <p className="text-text-muted">
          No hay encargos en la carpeta todavía. Cuando haya uno (un ENCARGO.md en su carpeta),
          aparece aquí.
        </p>
      )}
      {ETAPAS.map((e) => {
        const lista = status.trabajos.filter((t) => t.etapa === e);
        if (!lista.length) return null;
        return (
          <section key={e} className="flex flex-col gap-2">
            <h3 className="text-base" style={{ color: COLOR_ETAPA[e] }}>
              {ETAPA_TEXTO[e]} ({lista.length})
            </h3>
            <ul className="flex flex-col">
              {lista.map((t) => (
                <Trabajo key={t.clave} t={t} actual={t.clave === status.enCurso} />
              ))}
            </ul>
          </section>
        );
      })}
      {status.salidas.length > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className="text-base text-text-muted">Videos por carpeta de salida</h3>
          <ul className="flex flex-col text-xs">
            {status.salidas.map((s) => (
              <li key={s.carpeta} className="flex justify-between gap-8 py-1">
                <span>{s.carpeta === '.' ? '(sueltos)' : s.carpeta}</span>
                <span>{s.videos}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Pendientes({ status }: { status: EstudioStatus }) {
  const conPreguntas = status.trabajos.filter((t) => t.preguntas.length);
  return (
    <div className="flex flex-col gap-10">
      {conPreguntas.length === 0 && !status.plan?.pendientes.length && (
        <p className="text-text-muted">
          Nada abierto: ni preguntas sin contestar ni pendientes del plan.
        </p>
      )}
      {conPreguntas.map((t) => (
        <section key={t.clave} className="flex flex-col gap-2">
          <h3 className="text-base">
            Preguntas de {nombreCorto(t.carpeta)}
            {t.totalPreguntas > t.preguntas.length && (
              <span className="text-xs text-text-muted">
                {' '}
                (se ven {t.preguntas.length} de {t.totalPreguntas})
              </span>
            )}
          </h3>
          <ul className="flex flex-col">
            {t.preguntas.map((p) => (
              <Pendiente key={p.clave} p={p} />
            ))}
          </ul>
        </section>
      ))}
      {status.plan && (
        <section className="flex flex-col gap-2">
          <h3 className="text-base">
            Plan ({status.plan.archivo})
            {status.plan.total > status.plan.pendientes.length && (
              <span className="text-xs text-text-muted">
                {' '}
                (se ven {status.plan.pendientes.length} de {status.plan.total})
              </span>
            )}
          </h3>
          {status.plan.pendientes.length ? (
            <ul className="flex flex-col">
              {status.plan.pendientes.map((p) => (
                <Pendiente key={p.clave} p={p} />
              ))}
            </ul>
          ) : (
            <p className="text-text-muted text-xs">Sin casillas abiertas.</p>
          )}
        </section>
      )}
    </div>
  );
}

/**
 * The video studio's panel (features/estudio): read only, no AI. The stages with their work, the finished videos,
 * the unused recordings and the open questions and plan items, each with "Subir a la Lista". It reads the project
 * when it opens and on "Actualizar".
 */
export function EstudioPanel() {
  const { status, open, tab, lectura } = useSyncExternalStore(
    estudioStore.subscribe,
    estudioStore.get,
    estudioStore.get,
  );
  if (!open || !status) return null;
  const listo = status.estado === 'ok';
  const hora = horaLeida(status.leida);
  const r = resumen(status);
  const titulo = status.canal ? `${status.rotulo} · ${status.canal}` : status.rotulo;

  return (
    <Modal
      isOpen
      onClose={() => estudioStore.close()}
      title={titulo}
      className="w-[min(720px,94vw)]"
    >
      <div
        data-estudio-scroll
        className="max-h-[75vh] overflow-y-auto px-10 pb-6 flex flex-col gap-8 text-sm text-text"
        style={{ borderTop: `2px solid ${NEON}` }}
      >
        <div className="flex flex-wrap items-baseline justify-between gap-8 pt-6">
          <span className="text-text-muted text-xs">
            {status.estado === 'cargando'
              ? 'Leyendo el proyecto…'
              : hora
                ? `Leído a las ${hora}${status.carpeta ? ` · ${status.carpeta}` : ''}`
                : ''}
          </span>
          <span className="text-xs" style={{ color: r.enMarcha ? LUZ_TIBIA : undefined }}>
            {listo
              ? r.enMarcha
                ? 'Luz prendida: hay trabajo'
                : 'Luz apagada: nada en marcha'
              : ''}
          </span>
        </div>
        {status.aviso && <p className="text-status-permission">{status.aviso}</p>}
        {status.recortado && (
          <p className="text-xs text-text-muted">
            La carpeta es grande: se leyó hasta el límite y puede faltar algo.
          </p>
        )}

        <div className="flex flex-wrap gap-4" role="tablist">
          <Button
            size="sm"
            role="tab"
            aria-selected={tab === 'catalogo'}
            variant={tab === 'catalogo' ? 'active' : 'default'}
            onClick={() => estudioStore.setTab('catalogo')}
          >
            Catálogo
          </Button>
          <Button
            size="sm"
            role="tab"
            aria-selected={tab === 'trabajo'}
            variant={tab === 'trabajo' ? 'active' : 'default'}
            onClick={() => estudioStore.setTab('trabajo')}
          >
            Videos
          </Button>
          <Button
            size="sm"
            role="tab"
            aria-selected={tab === 'pendientes'}
            variant={tab === 'pendientes' ? 'active' : 'default'}
            onClick={() => estudioStore.setTab('pendientes')}
          >
            Pendientes
            {r.preguntas || status.plan?.total
              ? ` (${(r.preguntas ?? 0) + (status.plan?.total ?? 0)})`
              : ''}
          </Button>
        </div>
        {tab === 'catalogo' && <CatalogoTab version={lectura} />}
        {tab !== 'catalogo' && (status.estado === 'sinAjustes' || status.estado === 'falta') && (
          <SinCarpeta status={status} />
        )}
        {listo && tab === 'trabajo' && <Trabajos status={status} />}
        {listo && tab === 'pendientes' && <Pendientes status={status} />}

        <button
          type="button"
          className="underline text-xs text-text-muted self-start"
          onClick={() => estudioStore.actualizar()}
        >
          Actualizar
        </button>
      </div>
    </Modal>
  );
}
