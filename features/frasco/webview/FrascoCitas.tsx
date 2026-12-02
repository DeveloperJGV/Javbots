import { useState } from 'react';

import type { FrascoCita, FrascoSalidaPreview } from '../../../core/src/messages.js';
import { Button } from '../../../webview-ui/src/components/ui/Button.js';
import { ESTRELLAS_MAX, NOTA_MAX } from './constants.js';
import { cardClass, inputClass, type TabProps } from './FrascoComun.js';
import { frascoStore } from './frascoStore.js';
import {
  citasOrdenadas,
  ESTADO_CITA_LABEL,
  estrellasTexto,
  fechaCorta,
  pasarCita,
  previewDe,
  puedeCrearSalida,
} from './frascoText.js';

/** The calendar text the server prepared, word for word: nothing is created until "Sí, crearla". */
function ConfirmarSalida({
  preview,
  onYes,
  onNo,
}: {
  preview: FrascoSalidaPreview;
  onYes: () => void;
  onNo: () => void;
}) {
  return (
    <div className="flex flex-col gap-4 border-2 border-accent p-6">
      <span>¿Creo este evento en el calendario «{preview.calendario}»?</span>
      <span className="text-lg text-accent-bright">{preview.texto}</span>
      <span className="text-text-muted">
        {fechaCorta(preview.fecha)}
        {preview.hora ? ` · ${preview.hora}` : ' · todo el día'}
      </span>
      <span className="flex gap-8">
        <Button size="sm" variant="accent" onClick={onYes}>
          Sí, crearla
        </Button>
        <Button size="sm" onClick={onNo}>
          No
        </Button>
      </span>
    </div>
  );
}

/** One date and the step it is on, with the buttons that move it along. */
function Cita({
  cita,
  status,
  send,
  ahora,
  preview,
  pidiendo,
  setPidiendo,
}: TabProps & {
  cita: FrascoCita;
  preview?: FrascoSalidaPreview;
  pidiendo: boolean;
  setPidiendo: (v: boolean) => void;
}) {
  const [fecha, setFecha] = useState(cita.fecha ?? '');
  const [hora, setHora] = useState(cita.hora ?? '');
  const [estrellas, setEstrellas] = useState(cita.estrellas ?? 0);
  const [nota, setNota] = useState(cita.nota ?? '');
  const save = (next: FrascoCita) => send({ type: 'saveFrascoCita', cita: next });
  const pasar = (estado: FrascoCita['estado'], cambios: Partial<FrascoCita> = {}) =>
    save(pasarCita(cita, estado, ahora(), cambios));
  const anio = status.hoy.slice(0, 4);
  const shown = pidiendo ? previewDe(preview, cita.id) : undefined;

  return (
    <li className={cardClass}>
      <span className="flex flex-wrap items-baseline gap-8">
        <span className="text-base">{cita.titulo}</span>
        <span className="text-accent-bright">{ESTADO_CITA_LABEL[cita.estado]}</span>
        {cita.fecha && (
          <span className="text-text-muted">
            {fechaCorta(cita.fecha, anio)}
            {cita.hora ? ` · ${cita.hora}` : ''}
          </span>
        )}
        {cita.lugar && <span className="text-text-muted">{cita.lugar}</span>}
        {cita.eventoId && <span className="text-status-success">en el calendario</span>}
      </span>

      {(cita.estado === 'propuesta' || cita.estado === 'aprobada') && (
        <span className="flex flex-wrap items-center gap-4">
          <input
            type="date"
            className={inputClass}
            value={fecha}
            onChange={(e) => setFecha(e.target.value)}
          />
          <input
            type="time"
            className={inputClass}
            value={hora}
            onChange={(e) => setHora(e.target.value)}
          />
          {cita.estado === 'propuesta' ? (
            <Button
              size="sm"
              variant="accent"
              onClick={() => pasar('aprobada', { fecha: fecha || null, hora: hora || null })}
            >
              Aprobar
            </Button>
          ) : (
            (fecha !== (cita.fecha ?? '') || hora !== (cita.hora ?? '')) &&
            !cita.eventoId && (
              <Button
                size="sm"
                onClick={() =>
                  save({ ...cita, fecha: fecha || null, hora: hora || null, actualizado: ahora() })
                }
              >
                Guardar fecha
              </Button>
            )
          )}
        </span>
      )}

      {puedeCrearSalida(cita) &&
        (shown ? (
          <ConfirmarSalida
            preview={shown}
            onYes={() => {
              send({ type: 'createFrascoSalida', citaId: cita.id, texto: shown.texto });
              frascoStore.clearPreview();
              setPidiendo(false);
            }}
            onNo={() => {
              frascoStore.clearPreview();
              setPidiendo(false);
            }}
          />
        ) : pidiendo ? (
          <span className="text-text-muted">Preparando el texto…</span>
        ) : (
          <Button
            size="sm"
            className="self-start"
            onClick={() => {
              frascoStore.clearPreview();
              setPidiendo(true);
              send({ type: 'previewFrascoSalida', citaId: cita.id });
            }}
          >
            Ponerla en el calendario…
          </Button>
        ))}

      {cita.estado === 'aprobada' && (
        <Button size="sm" className="self-start" onClick={() => pasar('hecha')}>
          Ya fuimos
        </Button>
      )}

      {cita.estado === 'hecha' && (
        <span className="flex flex-col gap-4">
          <span className="flex gap-2" role="radiogroup" aria-label="Estrellas">
            {Array.from({ length: ESTRELLAS_MAX }, (_, i) => i + 1).map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={estrellas === n}
                aria-label={`${n} estrellas`}
                className={`text-xl cursor-pointer ${n <= estrellas ? 'text-accent-bright' : 'text-text-muted'}`}
                onClick={() => setEstrellas(n)}
              >
                {n <= estrellas ? '★' : '☆'}
              </button>
            ))}
          </span>
          <textarea
            className={inputClass}
            rows={2}
            maxLength={NOTA_MAX}
            placeholder="¿Qué tal estuvo?"
            value={nota}
            onChange={(e) => setNota(e.target.value)}
          />
          <Button
            size="sm"
            className="self-start"
            variant={estrellas ? 'accent' : 'disabled'}
            disabled={!estrellas}
            onClick={() => pasar('calificada', { estrellas, nota: nota.trim() || null })}
          >
            Calificar
          </Button>
        </span>
      )}

      {cita.estado === 'calificada' && (
        <span className="flex flex-col gap-2">
          <span className="text-accent-bright">
            {estrellasTexto(cita.estrellas, ESTRELLAS_MAX)}
          </span>
          {cita.nota && <span>{cita.nota}</span>}
        </span>
      )}

      {(cita.estado === 'propuesta' || cita.estado === 'aprobada') && (
        <Button size="sm" variant="ghost" className="self-start" onClick={() => pasar('cancelada')}>
          Cancelar cita
        </Button>
      )}
    </li>
  );
}

/** The dates: proposed → approved (with its calendar event, only after a yes) → done → rated. */
export function FrascoCitas({
  status,
  send,
  ahora,
  preview,
}: TabProps & { preview?: FrascoSalidaPreview }) {
  const [pidiendo, setPidiendo] = useState<string | null>(null);
  const [verCanceladas, setVerCanceladas] = useState(false);
  const citas = citasOrdenadas(status.data.citas).filter(
    (c) => verCanceladas || c.estado !== 'cancelada',
  );
  const canceladas = status.data.citas.filter((c) => c.estado === 'cancelada').length;

  return (
    <div className="flex flex-col gap-8">
      {citas.length === 0 && (
        <p className="text-text-muted">
          Sin citas todavía. Saca un papelito en Ideas y propónlo como cita.
        </p>
      )}
      <ul className="flex flex-col gap-4">
        {citas.map((c) => (
          <Cita
            key={c.id}
            cita={c}
            status={status}
            send={send}
            ahora={ahora}
            preview={preview}
            pidiendo={pidiendo === c.id}
            setPidiendo={(v) => setPidiendo(v ? c.id : null)}
          />
        ))}
      </ul>
      {canceladas > 0 && (
        <button
          type="button"
          className="underline text-text-muted self-start"
          onClick={() => setVerCanceladas(!verCanceladas)}
        >
          {verCanceladas ? 'Ocultar canceladas' : `Ver canceladas (${canceladas})`}
        </button>
      )}
    </div>
  );
}
