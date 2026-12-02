import { useState } from 'react';

import type { FrascoFecha } from '../../../core/src/messages.js';
import { Button } from '../../../webview-ui/src/components/ui/Button.js';
import { TEXTO_MAX } from './constants.js';
import { cardClass, inputClass, type TabProps } from './FrascoComun.js';
import { diasHasta, fechaCorta, nuevoId } from './frascoText.js';

const REPITE_LABEL: Record<FrascoFecha['repite'], string> = {
  anual: 'cada año',
  mensual: 'cada mes',
  no: 'una vez',
};

/** Special days: the ones read from the calendar wait to be confirmed (only confirmed ones give reminders). */
export function FrascoFechas({ status, send, ahora }: TabProps) {
  const [que, setQue] = useState('');
  const [fecha, setFecha] = useState('');
  const [repite, setRepite] = useState<FrascoFecha['repite']>('anual');
  const [borrando, setBorrando] = useState<string | null>(null);
  const fechas = [...status.data.fechas].sort(
    (a, b) =>
      Number(a.confirmada) - Number(b.confirmada) ||
      (diasHasta(a, status.hoy) ?? 1e9) - (diasHasta(b, status.hoy) ?? 1e9),
  );
  const save = (f: FrascoFecha) =>
    send({ type: 'saveFrascoFecha', fecha: { ...f, actualizado: ahora() } });

  return (
    <div className="flex flex-col gap-8">
      {fechas.length === 0 && <p className="text-text-muted">Sin fechas importantes todavía.</p>}
      <ul className="flex flex-col gap-4">
        {fechas.map((f) => {
          const dias = diasHasta(f, status.hoy);
          return (
            <li key={f.id} className={cardClass}>
              <span className="flex flex-wrap items-baseline gap-8">
                <span className="text-base">{f.que}</span>
                <span className="text-text-muted">
                  {fechaCorta(f.fecha)} · {REPITE_LABEL[f.repite]}
                </span>
                {dias !== null && (
                  <span className="text-accent-bright">
                    {dias === 0 ? 'hoy' : dias === 1 ? 'mañana' : `en ${dias} días`}
                  </span>
                )}
                {f.origen === 'calendario' && (
                  <span className="text-text-muted">del calendario</span>
                )}
              </span>
              {f.nota && <span>{f.nota}</span>}
              <span className="flex flex-wrap items-center gap-8">
                {!f.confirmada && (
                  <>
                    <span className="text-status-permission">
                      ¿La cuento como fecha importante?
                    </span>
                    <Button
                      size="sm"
                      variant="accent"
                      onClick={() => save({ ...f, confirmada: true })}
                    >
                      Confirmar
                    </Button>
                  </>
                )}
                {borrando === f.id ? (
                  <>
                    <span>¿La quito?</span>
                    <Button
                      size="sm"
                      variant="accent"
                      onClick={() => {
                        send({ type: 'deleteFrascoFecha', id: f.id });
                        setBorrando(null);
                      }}
                    >
                      Sí, quitar
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setBorrando(null)}>
                      No
                    </Button>
                  </>
                ) : (
                  <Button size="sm" variant="ghost" onClick={() => setBorrando(f.id)}>
                    Quitar
                  </Button>
                )}
              </span>
            </li>
          );
        })}
      </ul>

      <form
        className="flex flex-wrap gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!que.trim() || !fecha) return;
          save({
            id: nuevoId('f'),
            que: que.trim(),
            fecha,
            repite,
            confirmada: true,
            origen: 'manual',
            eventoId: null,
            nota: null,
          });
          setQue('');
          setFecha('');
        }}
      >
        <input
          className={`flex-1 min-w-[160px] ${inputClass}`}
          placeholder="Qué (ej. aniversario)"
          maxLength={TEXTO_MAX}
          value={que}
          onChange={(e) => setQue(e.target.value)}
        />
        <input
          type="date"
          className={inputClass}
          value={fecha}
          onChange={(e) => setFecha(e.target.value)}
        />
        <select
          className={inputClass}
          value={repite}
          onChange={(e) => setRepite(e.target.value as FrascoFecha['repite'])}
        >
          {(Object.keys(REPITE_LABEL) as FrascoFecha['repite'][]).map((r) => (
            <option key={r} value={r}>
              {REPITE_LABEL[r]}
            </option>
          ))}
        </select>
        <Button
          size="sm"
          type="submit"
          variant={que.trim() && fecha ? 'accent' : 'disabled'}
          disabled={!que.trim() || !fecha}
        >
          Agregar
        </Button>
      </form>
    </div>
  );
}
