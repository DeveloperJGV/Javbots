import { useState } from 'react';

import type { ClientMessage, MandoLista, MandoTarea } from '../../../core/src/messages.js';
import { Button } from '../../../webview-ui/src/components/ui/Button.js';
import { officeToken } from '../../../webview-ui/src/officeToken.js';
import { textoRepeticion } from '../core/repeticion.js';
import { agrupar } from '../core/tareas.js';
import { HoraDigital } from './HoraDigital.js';
import {
  type Borrador,
  borradorDe,
  borradorVacio,
  diasEntre,
  entradaDe,
  etiquetaOrigen,
  MAX_CADA,
  textoFecha,
  UNIDADES,
  type UnidadRepeticion,
} from './mandoTexto.js';

type Send = (msg: ClientMessage) => void;

const inputClass = 'py-2 px-4 bg-bg-dark border-2 border-border rounded-none text-text';
const labelClass = 'flex flex-col gap-2 text-xs text-text-muted';

/** The form of a new task, and of one being edited. */
function TareaForm({
  inicial,
  boton,
  onEnviar,
  onCancelar,
  enviando,
}: {
  inicial: Borrador;
  boton: string;
  onEnviar: (b: Borrador) => string | undefined;
  onCancelar?: () => void;
  enviando: boolean;
}) {
  const [b, setB] = useState(inicial);
  const [mas, setMas] = useState(!!(inicial.due || inicial.h || inicial.unidad || inicial.notas));
  const [error, setError] = useState<string>();
  const set = (p: Partial<Borrador>) => {
    setB({ ...b, ...p });
    setError(undefined);
  };
  const enviar = () => {
    const e = onEnviar(b);
    if (e) setError(e);
    else if (!onCancelar) {
      setB(borradorVacio());
      setMas(false);
    }
  };

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(ev) => {
        ev.preventDefault();
        enviar();
      }}
    >
      <div className="flex gap-4">
        <input
          className={`${inputClass} flex-1 min-w-0`}
          placeholder="¿Qué hay que hacer?"
          aria-label="Título"
          maxLength={200}
          value={b.titulo}
          onChange={(e) => set({ titulo: e.target.value })}
        />
        <Button type="submit" size="sm" variant="accent" disabled={enviando}>
          {boton}
        </Button>
        {onCancelar ? (
          <Button type="button" size="sm" variant="ghost" onClick={onCancelar}>
            Cancelar
          </Button>
        ) : null}
      </div>
      {mas ? (
        <div className="flex flex-col gap-6">
          <div className="flex flex-wrap gap-8 items-end">
            <label className={labelClass}>
              Fecha
              <input
                type="date"
                className={inputClass}
                value={b.due}
                onChange={(e) => set({ due: e.target.value, ...(e.target.value ? {} : { h: '' }) })}
              />
            </label>
            <label className={labelClass}>
              Hora (24 h)
              <input
                className={`${inputClass} w-[7ch] tabular-nums`}
                placeholder="09:30"
                inputMode="numeric"
                maxLength={5}
                disabled={!b.due}
                value={b.h}
                onChange={(e) => set({ h: e.target.value })}
              />
            </label>
            <label className={labelClass}>
              Se repite
              <select
                className={inputClass}
                value={b.unidad}
                onChange={(e) => set({ unidad: e.target.value as UnidadRepeticion })}
              >
                {UNIDADES.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.label}
                  </option>
                ))}
              </select>
            </label>
            {b.unidad && b.unidad !== 'a' ? (
              <label className={labelClass}>
                Cada
                <input
                  type="number"
                  min={1}
                  max={MAX_CADA}
                  className={`${inputClass} w-[7ch]`}
                  value={b.cada}
                  onChange={(e) => set({ cada: e.target.value })}
                />
              </label>
            ) : null}
          </div>
          <label className={labelClass}>
            Notas
            <textarea
              className={`${inputClass} min-h-[4em]`}
              maxLength={4000}
              value={b.notas}
              onChange={(e) => set({ notas: e.target.value })}
            />
          </label>
        </div>
      ) : (
        <button
          type="button"
          className="self-start text-xs text-text-muted hover:text-text bg-transparent border-none cursor-pointer p-0"
          onClick={() => setMas(true)}
        >
          + fecha, hora, repetición o notas
        </button>
      )}
      {error ? <p className="text-warning text-xs">{error}</p> : null}
    </form>
  );
}

/** One task: its box, title, day, hour and repeat; edit and delete (after a confirmation). */
function Fila({
  t,
  hoy,
  send,
  enviando,
}: {
  t: MandoTarea;
  hoy: string;
  send: Send;
  enviando: boolean;
}) {
  const [editando, setEditando] = useState(false);
  const [borrando, setBorrando] = useState(false);

  if (editando)
    return (
      <li className="border-2 border-accent p-6 bg-bg">
        <TareaForm
          inicial={borradorDe(t)}
          boton="Guardar"
          enviando={enviando}
          onCancelar={() => setEditando(false)}
          onEnviar={(b) => {
            const { entrada, error } = entradaDe(b);
            if (!entrada) return error;
            send({
              type: 'editarMandoTarea',
              taskId: t.taskId,
              updated: t.updated,
              tarea: entrada,
            });
            setEditando(false);
            return undefined;
          }}
        />
      </li>
    );

  const vencida = !t.hecha && !!t.due && t.due < hoy;
  let fecha = '';
  if (t.due) {
    fecha = textoFecha(t.due, hoy);
    if (vencida) {
      const n = diasEntre(t.due, hoy);
      if (n > 1) fecha += ` · hace ${n} días`;
    }
  }
  const origen = etiquetaOrigen(t.origen);

  return (
    <li className="flex items-start gap-6 py-4 px-4 border-b-2 border-border/40 hover:bg-bg">
      <button
        type="button"
        role="checkbox"
        aria-checked={t.hecha}
        aria-label={t.hecha ? `Despalomear ${t.titulo}` : `Palomear ${t.titulo}`}
        disabled={enviando}
        onClick={() =>
          send({
            type: 'palomearMandoTarea',
            taskId: t.taskId,
            updated: t.updated,
            hecha: !t.hecha,
          })
        }
        className={`mt-1 w-14 h-14 shrink-0 border-2 rounded-none cursor-pointer flex items-center justify-center text-2xs leading-none text-white ${t.hecha ? 'bg-accent border-accent' : 'bg-transparent border-text-muted hover:border-accent-bright'}`}
      >
        {t.hecha ? 'x' : ''}
      </button>
      <div className="flex-1 min-w-0 flex flex-col gap-1">
        <span className={t.hecha ? 'line-through text-text-muted' : ''}>{t.titulo}</span>
        {t.due || t.h || t.r || origen ? (
          <span className="flex flex-wrap items-center gap-x-6 text-xs">
            {t.due ? (
              <span className={`tabular-nums ${vencida ? 'text-danger' : 'text-text-muted'}`}>
                {fecha}
              </span>
            ) : null}
            {t.h ? (
              t.hecha ? (
                <span className="tabular-nums text-text-muted">{t.h}</span>
              ) : (
                <HoraDigital hora={t.h} />
              )
            ) : null}
            {t.r ? <span className="text-text-muted">{textoRepeticion(t.r)}</span> : null}
            {origen ? <span className="text-accent-bright">{origen}</span> : null}
          </span>
        ) : null}
        {t.notas ? (
          <span className="text-xs text-text-muted whitespace-pre-line line-clamp-2">
            {t.notas}
          </span>
        ) : null}
        {borrando ? (
          <span className="flex items-center gap-4 text-xs pt-2">
            <span>¿Borrar esta tarea? Se borra también en Google.</span>
            <Button
              size="sm"
              onClick={() => {
                send({ type: 'borrarMandoTarea', taskId: t.taskId, updated: t.updated });
                setBorrando(false);
              }}
            >
              Sí, borrar
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setBorrando(false)}>
              No
            </Button>
          </span>
        ) : null}
      </div>
      {!borrando ? (
        <span className="flex gap-2 shrink-0">
          {!t.hecha ? (
            <Button size="sm" variant="ghost" onClick={() => setEditando(true)}>
              Editar
            </Button>
          ) : null}
          <Button size="sm" variant="ghost" onClick={() => setBorrando(true)}>
            Borrar
          </Button>
        </span>
      ) : null}
    </li>
  );
}

function Grupo({
  titulo,
  tareas,
  tono,
  ...rest
}: {
  titulo: string;
  tareas: MandoTarea[];
  tono?: string;
  hoy: string;
  send: Send;
  enviando: boolean;
}) {
  if (!tareas.length) return null;
  return (
    <div className="flex flex-col gap-2">
      <span className={`text-xs uppercase ${tono ?? 'text-text-muted'}`}>
        {titulo} · {tareas.length}
      </span>
      <ul className="flex flex-col list-none m-0 p-0">
        {tareas.map((t) => (
          <Fila key={t.taskId} t={t} {...rest} />
        ))}
      </ul>
    </div>
  );
}

/** Why the list can't be shown, and what to do about it. */
function SinLista({ lista, send }: { lista: MandoLista; send: Send }) {
  const token = officeToken();
  const loginHref = token ? `/api/google/login?token=${encodeURIComponent(token)}` : null;
  const conectar = loginHref ? (
    <a href={loginHref} target="_blank" rel="noreferrer" className="self-start">
      <Button size="sm" variant="accent" type="button">
        Conectar Google
      </Button>
    </a>
  ) : (
    <p className="text-xs text-text-muted">
      Abre la oficina con su enlace con token para conectar Google.
    </p>
  );
  const textos: Record<string, { titulo: string; texto: string; conectar?: boolean }> = {
    cargando: {
      titulo: 'Leyendo la lista…',
      texto: 'Un momento: estoy trayendo la lista de Google Tasks.',
    },
    sinLlaves: {
      titulo: 'Google no está configurado',
      texto:
        'Faltan las llaves de Google de la oficina (google.json). La lista vive en Google Tasks; cuando estén, conecta Google aquí mismo.',
    },
    sinSesion: {
      titulo: 'Google no está conectado',
      texto:
        'La lista vive en Google Tasks, en la lista «Mando». Conecta Google (es la misma sesión de la agenda y el jardín) y aquí aparecerá.',
      conectar: true,
    },
    sinPermiso: {
      titulo: 'Falta el permiso de tus tareas',
      texto:
        'Google está conectado, pero sin permiso de Tasks. Vuelve a conectar y acepta el permiso de tus tareas.',
      conectar: true,
    },
    error: {
      titulo: 'No pude leer la lista',
      texto: lista.detalle ?? 'Google no respondió. Vuelve a intentarlo en un rato.',
    },
  };
  const t = textos[lista.estado] ?? textos.error;
  return (
    <div className="flex flex-col gap-6 border-2 border-dashed border-border p-8 items-start">
      <span className={lista.estado === 'error' ? 'text-warning' : 'text-text'}>{t.titulo}</span>
      <p className="text-text-muted m-0">{t.texto}</p>
      {t.conectar ? conectar : null}
      {lista.estado === 'error' ? (
        <Button size="sm" onClick={() => send({ type: 'refreshMando' })}>
          Reintentar
        </Button>
      ) : null}
    </div>
  );
}

const horaDe = (iso: string): string => {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

/** The list tab of the HQ panel: the Google Tasks list "Mando". */
export function MandoListaVista({
  lista,
  send,
  enviando,
}: {
  lista: MandoLista | undefined;
  send: Send;
  enviando: boolean;
}) {
  const [verHechas, setVerHechas] = useState(false);
  const l: MandoLista = lista ?? { estado: 'cargando', simulado: false, hoy: '', tareas: [] };
  const g = agrupar(l.tareas, l.hoy);
  const pendientes = g.vencidas.length + g.hoy.length + g.despues.length + g.sinFecha.length;
  const comun = { hoy: l.hoy, send, enviando };

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center gap-6 text-xs text-text-muted">
        {l.simulado ? (
          <span className="border-2 border-warning text-warning px-4 uppercase">Simulado</span>
        ) : null}
        <span className="flex-1">
          {l.estado === 'ok'
            ? `${pendientes} pendiente${pendientes === 1 ? '' : 's'}${l.sincronizada ? ` · leída a las ${horaDe(l.sincronizada)}` : ''}`
            : ''}
        </span>
        {enviando ? <span>Guardando…</span> : null}
        {l.estado === 'ok' ? (
          <Button size="sm" variant="ghost" onClick={() => send({ type: 'refreshMando' })}>
            Actualizar
          </Button>
        ) : null}
      </div>
      {l.archivo ? <p className="text-xs text-warning m-0">{l.archivo}</p> : null}
      {l.estado !== 'ok' ? (
        <SinLista lista={l} send={send} />
      ) : (
        <>
          <TareaForm
            inicial={borradorVacio()}
            boton="Agregar"
            enviando={enviando}
            onEnviar={(b) => {
              const { entrada, error } = entradaDe(b);
              if (!entrada) return error;
              send({ type: 'crearMandoTarea', tarea: entrada });
              return undefined;
            }}
          />
          {l.aviso ? (
            <p className="text-xs text-warning border-2 border-warning/60 p-4 m-0">{l.aviso}</p>
          ) : null}
          {pendientes === 0 ? (
            <p className="text-text-muted m-0 py-8 text-center">
              No hay pendientes. Escribe el primero arriba.
            </p>
          ) : null}
          <Grupo titulo="Vencidas" tono="text-danger" tareas={g.vencidas} {...comun} />
          <Grupo titulo="Hoy" tono="text-accent-bright" tareas={g.hoy} {...comun} />
          <Grupo titulo="Después" tareas={g.despues} {...comun} />
          <Grupo titulo="Sin fecha" tareas={g.sinFecha} {...comun} />
          {g.hechas.length ? (
            <div className="flex flex-col gap-2">
              <button
                type="button"
                aria-expanded={verHechas}
                className="self-start text-xs uppercase text-text-muted hover:text-text bg-transparent border-none cursor-pointer p-0"
                onClick={() => setVerHechas(!verHechas)}
              >
                {verHechas ? '▾' : '▸'} Hechas · {g.hechas.length}
              </button>
              {verHechas ? (
                <ul className="flex flex-col list-none m-0 p-0">
                  {g.hechas.map((t) => (
                    <Fila key={t.taskId} t={t} {...comun} />
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
