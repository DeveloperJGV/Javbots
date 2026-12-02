import { useSyncExternalStore } from 'react';

import type { MessageTransport } from '../../../core/src/transport.js';
import { Button } from '../../../webview-ui/src/components/ui/Button.js';
import { Modal } from '../../../webview-ui/src/components/ui/Modal.js';
import { FRASCO_TABS } from './constants.js';
import { FrascoAvisos } from './FrascoAvisos.js';
import { FrascoCitas } from './FrascoCitas.js';
import type { Send } from './FrascoComun.js';
import { FrascoCorcho } from './FrascoCorcho.js';
import { FrascoFechas } from './FrascoFechas.js';
import { FrascoIdeas } from './FrascoIdeas.js';
import { frascoStore } from './frascoStore.js';
import { avisosSinVer, filtrarIdeas, proximaCitaFrase, proximaFechaFrase } from './frascoText.js';

const ahora = (): string => new Date().toISOString();

/**
 * The date jar's panel (features/frasco): the ideas and the slip drawn at random, the dates and their calendar
 * event (created only after the exact text is shown and confirmed), the special days, the cork board's memories and
 * the reminders. Opens from the jar, the cork board or the countdown calendar.
 */
export function FrascoPanel({ transport }: { transport: MessageTransport }) {
  const { status, open, tab, papelito, preview } = useSyncExternalStore(
    frascoStore.subscribe,
    frascoStore.get,
  );
  if (!open || !status) return null;
  const send: Send = (msg) => transport.send(msg);
  const fechaFrase = proximaFechaFrase(status.proximaFecha);
  const props = { status, send, ahora };
  const counts: Record<string, number> = {
    ideas: filtrarIdeas(status.data.ideas, 'revisar').length,
    avisos: avisosSinVer(status.data.avisos),
  };

  return (
    <Modal
      isOpen
      onClose={() => frascoStore.close()}
      title="Frasco de citas"
      className="w-[min(760px,94vw)]"
    >
      <div className="max-h-[75vh] overflow-y-auto px-10 pb-6 flex flex-col gap-8 text-sm text-text">
        <div className="flex flex-wrap items-baseline justify-between gap-8">
          <span className="text-lg text-accent-bright">{proximaCitaFrase(status.proximaCita)}</span>
          {fechaFrase && <span className="text-text-muted">{fechaFrase}</span>}
        </div>
        {status.error && <p className="text-status-error">{status.error}</p>}
        {!status.google.conectado && (
          <p className="text-status-permission">
            Sin conexión con Google: las citas no se pueden poner en el calendario
            {status.google.problema ? ` (${status.google.problema})` : ''}.
          </p>
        )}

        <div className="flex flex-wrap gap-4" role="tablist">
          {FRASCO_TABS.map((t) => (
            <Button
              key={t.id}
              size="sm"
              role="tab"
              aria-selected={t.id === tab}
              variant={t.id === tab ? 'active' : 'default'}
              onClick={() => frascoStore.setTab(t.id)}
            >
              {t.label}
              {counts[t.id] ? ` (${counts[t.id]})` : ''}
            </Button>
          ))}
        </div>

        {tab === 'ideas' && <FrascoIdeas {...props} papelito={papelito} />}
        {tab === 'citas' && <FrascoCitas {...props} preview={preview} />}
        {tab === 'fechas' && <FrascoFechas {...props} />}
        {tab === 'corcho' && <FrascoCorcho {...props} />}
        {tab === 'avisos' && <FrascoAvisos {...props} />}

        <button
          type="button"
          className="underline text-xs text-text-muted self-start"
          onClick={() => send({ type: 'refreshFrasco' })}
        >
          Actualizar
        </button>
      </div>
    </Modal>
  );
}
