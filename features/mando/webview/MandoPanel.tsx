import { useEffect, useSyncExternalStore } from 'react';

import type { ClientMessage } from '../../../core/src/messages.js';
import type { MessageTransport } from '../../../core/src/transport.js';
import { Button } from '../../../webview-ui/src/components/ui/Button.js';
import { Modal } from '../../../webview-ui/src/components/ui/Modal.js';
import { TableroVista } from '../../conexiones/webview/TableroVista.js';
import { abrirAgenda } from './abrirAgenda.js';
import { CandadoBarra } from './CandadoBarra.js';
import { MANDO_AGENDA_BUTTON, MANDO_SOON_TITLE, MANDO_TABS } from './constants.js';
import { MandoCanalVista } from './MandoCanalVista.js';
import { MandoListaVista } from './MandoListaVista.js';
import { MandoProyectosVista } from './MandoProyectosVista.js';
import { MandoQueVieneVista } from './MandoQueVieneVista.js';
import { mandoStore } from './mandoStore.js';
import { MandoTallerVista } from './MandoTallerVista.js';

/** Widths of the placeholder rows on an empty tab (a list that hasn't arrived yet). */
const PLACEHOLDER_ROWS = ['w-3/4', 'w-1/2', 'w-2/3'];

/**
 * The HQ panel (features/mando): one tab per part of the floor (the list, what's coming, projects, the workshop, the
 * connections board, the helpers' channel). What's coming and the channel carry the "sin censura" lock. A button opens the agenda's own panel.
 * Opens from the guide or from a part's main piece, on that part's tab (a device in the workshop opens its page).
 * A part that isn't built yet says on its tab what it will hold.
 */
export function MandoPanel({ transport }: { transport: MessageTransport }) {
  const {
    guia,
    open,
    tab,
    lista,
    queViene,
    proyectos,
    taller,
    aparato,
    enviando,
    canal,
    ayudantes,
    candado,
    candadoHasta,
    esperaHasta,
    revelados,
  } = useSyncExternalStore(mandoStore.subscribe, mandoStore.get, mandoStore.get);
  // The list is read again each time its tab shows.
  const verLista = open && tab === 'lista';
  useEffect(() => {
    if (verLista) transport.send({ type: 'refreshMando' });
  }, [verLista, transport]);
  // And what's coming, each time its tab shows
  const verQueViene = open && tab === 'queViene';
  useEffect(() => {
    if (verQueViene) transport.send({ type: 'refreshMandoQueViene' });
  }, [verQueViene, transport]);
  // And the projects, from disk, each time their tab shows
  const verProyectos = open && tab === 'proyectos';
  useEffect(() => {
    if (verProyectos) transport.send({ type: 'refreshMandoProyectos' });
  }, [verProyectos, transport]);
  // And the workshop's file (and the list, to know which ideas are in it), each time its tab shows
  const verTaller = open && tab === 'taller';
  useEffect(() => {
    if (verTaller) transport.send({ type: 'refreshMandoTaller' });
  }, [verTaller, transport]);
  // And the connections board checks everything again each time its tab shows
  const verConexiones = open && tab === 'conexiones';
  useEffect(() => {
    if (verConexiones) transport.send({ type: 'revisarConexiones' });
  }, [verConexiones, transport]);
  if (!open) return null;
  const current = MANDO_TABS.find((t) => t.id === tab) ?? MANDO_TABS[0];
  const send = (msg: ClientMessage) => {
    mandoStore.sent();
    transport.send(msg);
  };

  return (
    <Modal isOpen onClose={() => mandoStore.close()} title={guia} className="w-[min(640px,94vw)]">
      <div className="max-h-[75vh] overflow-y-auto px-10 pb-6 flex flex-col gap-8 text-sm text-text">
        <div className="flex flex-wrap gap-4" role="tablist">
          {MANDO_TABS.map((t) => (
            <Button
              key={t.id}
              size="sm"
              role="tab"
              aria-selected={t.id === current.id}
              variant={t.id === current.id ? 'active' : 'default'}
              onClick={() => mandoStore.setTab(t.id)}
            >
              {t.label}
            </Button>
          ))}
          {/* The agenda has its own panel (features/agenda): a button, not a tab */}
          <Button
            size="sm"
            className="ml-auto"
            aria-label={MANDO_AGENDA_BUTTON.aria}
            onClick={abrirAgenda}
          >
            {MANDO_AGENDA_BUTTON.label}
          </Button>
        </div>

        {current.id === 'lista' ? (
          <section
            role="tabpanel"
            aria-label={current.label}
            className="flex flex-col gap-6 border-2 border-border p-8 bg-bg-dark"
          >
            <MandoListaVista lista={lista} send={send} enviando={enviando} />
          </section>
        ) : current.id === 'queViene' ? (
          <section
            role="tabpanel"
            aria-label={current.label}
            className="flex flex-col gap-6 border-2 border-border p-8 bg-bg-dark"
          >
            <CandadoBarra
              candado={candado}
              hasta={candadoHasta}
              esperaHasta={esperaHasta}
              send={(m) => transport.send(m)}
            />
            <MandoQueVieneVista
              qv={queViene}
              send={(m) => transport.send(m)}
              revelados={revelados}
            />
          </section>
        ) : current.id === 'proyectos' ? (
          <section
            role="tabpanel"
            aria-label={current.label}
            className="flex flex-col gap-6 border-2 border-border p-8 bg-bg-dark"
          >
            <MandoProyectosVista pr={proyectos} lista={lista} send={(m) => transport.send(m)} />
          </section>
        ) : current.id === 'taller' ? (
          <section
            role="tabpanel"
            aria-label={current.label}
            className="flex flex-col gap-6 border-2 border-border p-8 bg-bg-dark"
          >
            <MandoTallerVista
              taller={taller}
              lista={lista}
              aparato={aparato}
              send={(m) => transport.send(m)}
            />
          </section>
        ) : current.id === 'conexiones' ? (
          <section
            role="tabpanel"
            aria-label={current.label}
            className="flex flex-col gap-6 border-2 border-border p-8 bg-bg-dark"
          >
            <TableroVista send={(m) => transport.send(m)} />
          </section>
        ) : current.id === 'canal' ? (
          <section
            role="tabpanel"
            aria-label={current.label}
            className="flex flex-col gap-6 border-2 border-border p-8 bg-bg-dark"
          >
            <CandadoBarra
              candado={candado}
              hasta={candadoHasta}
              esperaHasta={esperaHasta}
              send={(m) => transport.send(m)}
            />
            <MandoCanalVista
              canal={canal}
              ayudantes={ayudantes}
              conClave={candado?.configurado === true}
              abierto={candado?.abierto === true}
              hasta={candadoHasta}
              send={(m) => transport.send(m)}
            />
          </section>
        ) : (
          <section
            role="tabpanel"
            aria-label={current.label}
            className="flex flex-col gap-6 border-2 border-border p-8 bg-bg-dark"
          >
            <div className="flex items-baseline justify-between gap-8">
              <span className="text-lg text-accent-bright">{current.label}</span>
              <span className="text-xs text-text-muted uppercase">{MANDO_SOON_TITLE}</span>
            </div>
            <div className="flex flex-col gap-4" aria-hidden>
              {PLACEHOLDER_ROWS.map((w, i) => (
                <div key={i} className="flex items-center gap-4">
                  <span className="w-8 h-8 border-2 border-border shrink-0" />
                  <span className={`h-4 bg-border ${w}`} />
                </div>
              ))}
            </div>
            <p className="text-text-muted">{current.soon}</p>
          </section>
        )}
      </div>
    </Modal>
  );
}
