import { useState } from 'react';

import type { FrascoIdea } from '../../../core/src/messages.js';
import { Button } from '../../../webview-ui/src/components/ui/Button.js';
import { NOTA_MAX, PRECIOS, TEXTO_MAX } from './constants.js';
import { cardClass, inputClass, type TabProps } from './FrascoComun.js';
import { frascoStore } from './frascoStore.js';
import {
  citaDeIdea,
  filtrarIdeas,
  type FiltroIdeas,
  FILTROS_IDEAS,
  ideaNueva,
} from './frascoText.js';

/** The jar's slip drawn at random, big: draw another or propose it as a date. */
function Papelito({
  idea,
  onOtro,
  onProponer,
  onGuardar,
}: {
  idea: FrascoIdea;
  onOtro: () => void;
  onProponer: () => void;
  onGuardar: () => void;
}) {
  return (
    <div className="flex flex-col gap-6 border-2 border-accent p-10 bg-bg-dark shadow-pixel">
      <span className="text-text-muted">Salió del frasco:</span>
      <span className="text-2xl text-accent-bright">{idea.titulo}</span>
      <span className="text-text-muted">
        {[idea.lugar, idea.tipo, idea.precio].filter(Boolean).join(' · ')}
      </span>
      {idea.link && (
        <a className="underline self-start" href={idea.link} target="_blank" rel="noreferrer">
          Ver el video
        </a>
      )}
      <span className="flex flex-wrap gap-8">
        <Button size="md" variant="accent" className="shadow-pixel" onClick={onProponer}>
          Proponer cita
        </Button>
        <Button size="md" className="shadow-pixel" onClick={onOtro}>
          Otro
        </Button>
        <Button size="md" variant="ghost" onClick={onGuardar}>
          Regresarlo al frasco
        </Button>
      </span>
    </div>
  );
}

/** Edit one idea's fields (title, place, kind, price, note). */
function EditarIdea({
  idea,
  onSave,
  onCancel,
}: {
  idea: FrascoIdea;
  onSave: (idea: FrascoIdea) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState(idea);
  const text = (k: 'titulo' | 'lugar' | 'tipo' | 'nota', max = TEXTO_MAX) => ({
    value: draft[k] ?? '',
    maxLength: max,
    onChange: (e: { target: { value: string } }) =>
      setDraft({ ...draft, [k]: e.target.value || (k === 'titulo' ? '' : null) }),
  });
  return (
    <div className="flex flex-col gap-4">
      <input className={inputClass} placeholder="Título" {...text('titulo')} />
      <span className="flex flex-wrap gap-4">
        <input className={`flex-1 ${inputClass}`} placeholder="Lugar" {...text('lugar')} />
        <input className={`flex-1 ${inputClass}`} placeholder="Tipo" {...text('tipo')} />
        <select
          className={inputClass}
          value={draft.precio ?? ''}
          onChange={(e) => setDraft({ ...draft, precio: e.target.value || null })}
        >
          <option value="">Precio</option>
          {PRECIOS.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </span>
      <textarea className={inputClass} rows={2} placeholder="Nota" {...text('nota', NOTA_MAX)} />
      <span className="flex gap-8">
        <Button
          size="sm"
          variant={draft.titulo.trim() ? 'accent' : 'disabled'}
          disabled={!draft.titulo.trim()}
          onClick={() => onSave({ ...draft, titulo: draft.titulo.trim() })}
        >
          Guardar
        </Button>
        <Button size="sm" variant="ghost" onClick={onCancel}>
          Cancelar
        </Button>
      </span>
    </div>
  );
}

/**
 * The jar's ideas: live / to review / put away, edit and archive them, decide the doubtful ones, add one by hand,
 * and draw a slip at random.
 */
export function FrascoIdeas({ status, send, ahora, papelito }: TabProps & { papelito?: string }) {
  const [filtro, setFiltro] = useState<FiltroIdeas>('vigentes');
  const [editando, setEditando] = useState<string | null>(null);
  const [nueva, setNueva] = useState('');
  const ideas = filtrarIdeas(status.data.ideas, filtro);
  const save = (idea: FrascoIdea) =>
    send({ type: 'saveFrascoIdea', idea: { ...idea, actualizado: ahora() } });
  const sacada = papelito ? status.data.ideas.find((i) => i.id === papelito) : undefined;
  const hayPapelitos = status.data.ideas.some((i) => i.estado === 'vigente' && i.esCita === 'si');

  return (
    <div className="flex flex-col gap-8">
      {sacada ? (
        <Papelito
          idea={sacada}
          onOtro={() => {
            frascoStore.pedirPapelito();
            send({ type: 'drawFrascoPapelito', sinId: sacada.id });
          }}
          onProponer={() => {
            send({ type: 'saveFrascoCita', cita: citaDeIdea(sacada, ahora()) });
            frascoStore.clearPapelito();
            frascoStore.setTab('citas');
          }}
          onGuardar={() => frascoStore.clearPapelito()}
        />
      ) : (
        <Button
          size="lg"
          variant={hayPapelitos ? 'accent' : 'disabled'}
          disabled={!hayPapelitos}
          className="shadow-pixel self-start"
          onClick={() => {
            frascoStore.pedirPapelito();
            send({ type: 'drawFrascoPapelito' });
          }}
        >
          Sacar papelito
        </Button>
      )}

      <span className="flex flex-wrap gap-4">
        {FILTROS_IDEAS.map((f) => (
          <Button
            key={f.id}
            size="sm"
            variant={f.id === filtro ? 'active' : 'default'}
            onClick={() => setFiltro(f.id)}
          >
            {f.label} ({filtrarIdeas(status.data.ideas, f.id).length})
          </Button>
        ))}
      </span>

      {ideas.length === 0 && <p className="text-text-muted">Nada aquí todavía.</p>}
      <ul className="flex flex-col gap-4">
        {ideas.map((idea) => (
          <li key={idea.id} className={cardClass}>
            {editando === idea.id ? (
              <EditarIdea
                idea={idea}
                onCancel={() => setEditando(null)}
                onSave={(i) => {
                  save(i);
                  setEditando(null);
                }}
              />
            ) : (
              <>
                <span className="flex flex-wrap items-baseline gap-8">
                  <span className="text-base">{idea.titulo}</span>
                  <span className="text-text-muted">
                    {[idea.lugar, idea.tipo, idea.precio].filter(Boolean).join(' · ')}
                  </span>
                  {idea.estado === 'usada' && <span className="text-status-success">usada</span>}
                </span>
                {idea.porQue && <span className="text-text-muted">{idea.porQue}</span>}
                {idea.nota && <span>{idea.nota}</span>}
                <span className="flex flex-wrap items-center gap-8">
                  {idea.link && (
                    <a className="underline" href={idea.link} target="_blank" rel="noreferrer">
                      Ver
                    </a>
                  )}
                  {idea.esCita === 'revisar' && (
                    <>
                      <span className="text-status-permission">¿Es idea de cita?</span>
                      <Button
                        size="sm"
                        variant="accent"
                        onClick={() => save({ ...idea, esCita: 'si' })}
                      >
                        Sí
                      </Button>
                      <Button size="sm" onClick={() => save({ ...idea, esCita: 'no' })}>
                        No
                      </Button>
                    </>
                  )}
                  <Button size="sm" variant="ghost" onClick={() => setEditando(idea.id)}>
                    Editar
                  </Button>
                  {idea.estado === 'vigente' ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => save({ ...idea, estado: 'archivada' })}
                    >
                      Archivar
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => save({ ...idea, estado: 'vigente' })}
                    >
                      Regresar al frasco
                    </Button>
                  )}
                </span>
              </>
            )}
          </li>
        ))}
      </ul>

      <form
        className="flex flex-wrap gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!nueva.trim()) return;
          send({
            type: 'saveFrascoIdea',
            idea: ideaNueva({ titulo: nueva }, status.hoy, ahora()),
          });
          setNueva('');
        }}
      >
        <input
          className={`flex-1 min-w-[200px] ${inputClass}`}
          placeholder="Una idea a mano (ej. ir por helado al parque)"
          maxLength={TEXTO_MAX}
          value={nueva}
          onChange={(e) => setNueva(e.target.value)}
        />
        <Button
          size="sm"
          type="submit"
          variant={nueva.trim() ? 'accent' : 'disabled'}
          disabled={!nueva.trim()}
        >
          Agregar al frasco
        </Button>
      </form>
    </div>
  );
}
