import { useState } from 'react';

import type {
  ClientMessage,
  MandoLista,
  MandoProyecto,
  MandoProyectos,
} from '../../../core/src/messages.js';
import { Button } from '../../../webview-ui/src/components/ui/Button.js';
import { PROYECTO_ITEMS_VISIBLES } from './constants.js';
import { diaLocal, horaDe, nombreNota, textoCambio } from './proyectosTexto.js';

type Send = (msg: ClientMessage) => void;

/** The upload button of an item: "En la Lista" once it is there; off while the list can't be reached. */
function Subir({
  clave,
  subido,
  puede,
  send,
}: {
  clave: string;
  subido?: boolean;
  puede: boolean;
  send: Send;
}) {
  if (subido)
    return (
      <span className="shrink-0 text-xs text-accent-bright px-4 whitespace-nowrap">
        En la Lista
      </span>
    );
  return (
    <Button
      size="sm"
      variant={puede ? 'default' : 'disabled'}
      disabled={!puede}
      title={puede ? undefined : 'La Lista no está disponible: revisa la pestaña Lista.'}
      className="shrink-0 whitespace-nowrap"
      onClick={() => send({ type: 'subirMandoPendiente', clave })}
    >
      Subir a la Lista
    </Button>
  );
}

function Proyecto({
  p,
  hoy,
  puede,
  send,
}: {
  p: MandoProyecto;
  hoy: string;
  puede: boolean;
  send: Send;
}) {
  const [todos, setTodos] = useState(false);
  const visibles = todos ? p.pendientes : p.pendientes.slice(0, PROYECTO_ITEMS_VISIBLES);
  const mas = p.total - visibles.length;
  return (
    <li className="flex flex-col gap-3 border-2 border-border bg-bg p-6">
      <div className="flex items-baseline gap-6">
        <span className="text-accent-bright truncate" title={p.carpeta}>
          {p.carpeta}
        </span>
        <span className="shrink-0 border-2 border-accent px-3 text-xs text-accent-bright">
          {p.total === 1 ? '1 pendiente' : `${p.total} pendientes`}
        </span>
        <span className="flex-1" />
        <span className="shrink-0 text-xs text-text-muted whitespace-nowrap">
          {p.plan} · {textoCambio(p.modificado, hoy)}
        </span>
      </div>
      <ul className="flex flex-col gap-2 list-none m-0 p-0">
        {visibles.map((it) => (
          <li key={it.clave} className="flex items-center gap-6 pl-4">
            <span aria-hidden className="w-6 h-6 shrink-0 border-2 border-text-muted" />
            <span className={`flex-1 min-w-0 ${it.subido ? 'text-text-muted' : 'text-text'}`}>
              {it.texto}
            </span>
            <Subir clave={it.clave} subido={it.subido} puede={puede} send={send} />
          </li>
        ))}
      </ul>
      {p.total > PROYECTO_ITEMS_VISIBLES ? (
        <Button size="sm" variant="ghost" className="self-start" onClick={() => setTodos(!todos)}>
          {todos ? 'Ver menos' : `Ver los ${p.total}`}
        </Button>
      ) : null}
      {todos && mas > 0 ? (
        <span className="text-xs text-text-muted">
          Y {mas} más que no caben aquí: están en el plan.
        </span>
      ) : null}
      {p.recortado ? (
        <span className="text-xs text-warning">El plan es muy grande: solo leí su principio.</span>
      ) : null}
    </li>
  );
}

/** A path or file name inside a sentence (the pixel font's code style is too big there). */
function Ruta({ children }: { children: string }) {
  return <span className="text-accent-bright">{children}</span>;
}

/** How to name the folders it reads (only in the local mando.json, never in the code). */
function ComoConfigurar() {
  return (
    <div className="flex flex-col gap-4 border-2 border-dashed border-border p-8">
      <span className="text-text">Aún no hay carpetas que leer</span>
      <p className="text-text-muted m-0">
        Pon en <Ruta>~/.pixel-agents/mando.json</Ruta>, dentro de <Ruta>ajustes</Ruta>, las carpetas
        donde viven tus proyectos y la de tus notas. En cada proyecto busco <Ruta>PLAN.md</Ruta>,{' '}
        <Ruta>docs/PLAN.md</Ruta> o <Ruta>ia/PLAN.md</Ruta>; de las notas, los archivos{' '}
        <Ruta>pendiente-*.md</Ruta>. Solo leo: nunca escribo en ellos.
      </p>
      <pre className="m-0 p-4 bg-bg text-xs text-text-muted overflow-x-auto">
        {`"ajustes": {
  "proyectos": ["C:/ruta/a/mis-proyectos"],
  "notas": "C:/ruta/a/mis-notas"
}`}
      </pre>
    </div>
  );
}

/** The projects tab of the HQ panel: what each project's plan still has pending, and the pending notes. */
export function MandoProyectosVista({
  pr,
  lista,
  send,
}: {
  pr: MandoProyectos | undefined;
  lista: MandoLista | undefined;
  send: Send;
}) {
  if (!pr || pr.estado === 'cargando') return <p className="text-text-muted m-0">Leyendo…</p>;
  const hoy = lista?.hoy ?? diaLocal(new Date());
  const puede = lista?.estado === 'ok';
  const conPendientes = pr.proyectos.filter((p) => p.total > 0);
  const sinPendientes = pr.proyectos.filter((p) => p.total === 0);
  const faltan = pr.raices.filter((r) => r.falta);

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center gap-6 text-xs text-text-muted">
        <span className="flex-1">
          {pr.sinAjustes
            ? 'Sin configurar'
            : `${conPendientes.length} con pendientes · ${pr.notas.length} ${pr.notas.length === 1 ? 'nota' : 'notas'}`}
          {pr.leida ? ` · leído a las ${horaDe(pr.leida)}` : ''}
        </span>
        <Button size="sm" variant="ghost" onClick={() => send({ type: 'refreshMandoProyectos' })}>
          Actualizar
        </Button>
      </div>

      {pr.aviso ? (
        <p className="m-0 border-l-4 border-accent bg-bg px-4 py-2 text-text" role="status">
          {pr.aviso}
        </p>
      ) : null}
      {pr.sinAjustes ? <ComoConfigurar /> : null}
      {faltan.length || pr.notasFalta ? (
        <p className="text-xs text-warning m-0">
          No encontré{' '}
          {[
            ...faltan.map((r) => `«${r.ruta}»`),
            ...(pr.notasFalta ? [`«${pr.notasRuta}»`] : []),
          ].join(', ')}
          . Revisa la ruta en mando.json.
        </p>
      ) : null}
      {pr.raices.some((r) => r.recortada) ? (
        <p className="text-xs text-warning m-0">Hay demasiadas carpetas: solo leí las primeras.</p>
      ) : null}

      {pr.raices.length ? (
        <div className="flex flex-col gap-4">
          <span className="text-xs uppercase text-text-muted">
            Proyectos · {conPendientes.length}
          </span>
          {conPendientes.length ? (
            <ul className="flex flex-col gap-4 list-none m-0 p-0">
              {conPendientes.map((p) => (
                <Proyecto key={p.clave} p={p} hoy={hoy} puede={puede} send={send} />
              ))}
            </ul>
          ) : (
            <p className="text-text-muted m-0">Ningún plan tiene pendientes.</p>
          )}
          {sinPendientes.length ? (
            <p className="text-xs text-text-muted m-0">
              Sin pendientes: {sinPendientes.map((p) => p.carpeta).join(', ')}.
            </p>
          ) : null}
        </div>
      ) : null}

      {pr.notasRuta ? (
        <div className="flex flex-col gap-4">
          <span className="text-xs uppercase text-text-muted">Notas · {pr.notas.length}</span>
          {pr.notas.length ? (
            <ul className="flex flex-col gap-2 list-none m-0 p-0">
              {pr.notas.map((n) => (
                <li
                  key={n.clave}
                  className="flex items-center gap-6 py-3 px-4 bg-bg border-l-4 border-border"
                >
                  <span className="flex-1 min-w-0 flex flex-col leading-tight">
                    <span className={n.subido ? 'text-text-muted' : 'text-text'}>
                      {nombreNota(n.nombre)}
                    </span>
                    <span className="text-xs text-text-muted">
                      {n.descripcion ?? 'Sin descripción'} · {textoCambio(n.modificado, hoy)}
                    </span>
                  </span>
                  <Subir clave={n.clave} subido={n.subido} puede={puede} send={send} />
                </li>
              ))}
            </ul>
          ) : !pr.notasFalta ? (
            <p className="text-text-muted m-0">No hay notas pendiente-*.md.</p>
          ) : null}
          {pr.notasRecortadas ? (
            <p className="text-xs text-warning m-0">Hay más notas: solo se ven las más nuevas.</p>
          ) : null}
        </div>
      ) : null}
      <p className="text-xs text-text-muted m-0">
        Solo se lee de los archivos: subir un pendiente lo copia a la Lista, sin cambiar el plan ni
        la nota.
      </p>
    </div>
  );
}
