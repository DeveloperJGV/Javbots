import { Button } from '../../../webview-ui/src/components/ui/Button.js';
import { cardClass, type TabProps } from './FrascoComun.js';
import { avisosOrdenados, fechaCorta } from './frascoText.js';

const TIPO_LABEL: Record<string, string> = {
  cita: 'Toca cita',
  detallito: 'Detallito',
  fecha: 'Fecha importante',
  resumen: 'Resumen',
};

/** The reminders the office worked out: the unseen first, each one marked seen with a click. */
export function FrascoAvisos({ status, send }: TabProps) {
  const avisos = avisosOrdenados(status.data.avisos);
  return (
    <div className="flex flex-col gap-4">
      {avisos.length === 0 && <p className="text-text-muted">Sin avisos.</p>}
      <ul className="flex flex-col gap-4">
        {avisos.map((a) => (
          <li key={a.id} className={`${cardClass} ${a.visto ? 'opacity-60' : ''}`}>
            <span className="flex flex-wrap items-baseline gap-8">
              <span className="text-accent-bright">{TIPO_LABEL[a.tipo] ?? a.tipo}</span>
              <span className="text-text-muted">{fechaCorta(a.cuando)}</span>
            </span>
            <span>{a.texto}</span>
            {!a.visto && (
              <Button
                size="sm"
                className="self-start"
                onClick={() => send({ type: 'seenFrascoAviso', id: a.id })}
              >
                Visto
              </Button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
