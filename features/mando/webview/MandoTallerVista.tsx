import { useRef, useState } from 'react';

import type {
  ClientMessage,
  MandoLista,
  MandoTaller,
  MandoTallerAparato,
  MandoTallerIdea,
} from '../../../core/src/messages.js';
import { Button } from '../../../webview-ui/src/components/ui/Button.js';
import { officeToken } from '../../../webview-ui/src/officeToken.js';
import { filtrarAparatos, TALLER_ESTADOS, TALLER_TIPOS } from '../core/taller.js';
import {
  TALLER_ESTADO_LABEL,
  TALLER_ICON_SCALE,
  TALLER_PHOTO_BYTES_MAX,
  TALLER_PHOTO_PATH,
  TALLER_TIPO_LABEL,
} from './constants.js';
import { mandoStore } from './mandoStore.js';
import { fotoUrl, iconoUrl } from './tallerArte.js';

type Send = (msg: ClientMessage) => void;

const inputClass = 'py-2 px-4 bg-bg-dark border-2 border-border rounded-none text-text';
const labelClass = 'flex flex-col gap-2 text-xs text-text-muted';

const tipoTexto = (t: string) => TALLER_TIPO_LABEL[t] ?? t;
const estadoTexto = (e: string) => TALLER_ESTADO_LABEL[e] ?? e;

/** The photo, or the pixel drawing of its kind when it has none. */
function Imagen({ a, lado }: { a: MandoTallerAparato; lado: number }) {
  const estilo = { width: lado, height: lado };
  if (a.foto)
    return (
      <img
        src={fotoUrl(a.id, a.foto, officeToken())}
        alt=""
        loading="lazy"
        style={estilo}
        className="shrink-0 object-cover border-2 border-border bg-bg-dark"
      />
    );
  return (
    <img
      src={iconoUrl(a.tipo, TALLER_ICON_SCALE)}
      alt=""
      style={{ ...estilo, imageRendering: 'pixelated' }}
      className="shrink-0 border-2 border-border bg-bg-dark p-2"
    />
  );
}

interface Borrador {
  id?: string;
  nombre: string;
  tipo: string;
  estado: string;
  donde: string;
  notas: string;
}

const vacio: Borrador = { nombre: '', tipo: 'otro', estado: 'por-probar', donde: '', notas: '' };

/** Add or change a device. */
function Formulario({
  inicial,
  send,
  onListo,
}: {
  inicial: Borrador;
  send: Send;
  onListo: () => void;
}) {
  const [b, setB] = useState(inicial);
  const cambia = (k: keyof Borrador) => (e: { target: { value: string } }) =>
    setB({ ...b, [k]: e.target.value });
  const guardar = () => {
    if (!b.nombre.trim()) return;
    send({ type: 'guardarMandoAparato', aparato: { ...b, nombre: b.nombre.trim() } });
    onListo();
  };
  return (
    <form
      className="flex flex-col gap-6 border-2 border-border bg-bg p-6"
      onSubmit={(e) => {
        e.preventDefault();
        guardar();
      }}
    >
      <span className="text-accent-bright">{b.id ? 'Cambiar aparato' : 'Nuevo aparato'}</span>
      <label className={labelClass}>
        Nombre
        <input className={inputClass} value={b.nombre} onChange={cambia('nombre')} autoFocus />
      </label>
      <div className="flex flex-wrap gap-6">
        <label className={labelClass}>
          Tipo
          <select className={inputClass} value={b.tipo} onChange={cambia('tipo')}>
            {TALLER_TIPOS.map((t) => (
              <option key={t} value={t}>
                {tipoTexto(t)}
              </option>
            ))}
          </select>
        </label>
        <label className={labelClass}>
          Estado
          <select className={inputClass} value={b.estado} onChange={cambia('estado')}>
            {TALLER_ESTADOS.map((e) => (
              <option key={e} value={e}>
                {estadoTexto(e)}
              </option>
            ))}
          </select>
        </label>
        <label className={`${labelClass} flex-1 min-w-[160px]`}>
          Dónde está
          <input className={inputClass} value={b.donde} onChange={cambia('donde')} />
        </label>
      </div>
      <label className={labelClass}>
        Notas
        <textarea
          className={`${inputClass} min-h-[96px]`}
          value={b.notas}
          onChange={cambia('notas')}
        />
      </label>
      <div className="flex gap-4 justify-end">
        <Button size="sm" variant="ghost" type="button" onClick={onListo}>
          Cancelar
        </Button>
        <Button size="sm" variant={b.nombre.trim() ? 'accent' : 'disabled'} type="submit">
          Guardar
        </Button>
      </div>
    </form>
  );
}

/** One idea: convert it into a task of the list, change it or remove it. */
function Idea({
  a,
  i,
  puede,
  soloLectura,
  send,
}: {
  a: MandoTallerAparato;
  i: MandoTallerIdea;
  puede: boolean;
  soloLectura: boolean;
  send: Send;
}) {
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState(i.texto);
  if (editando)
    return (
      <li className="flex items-center gap-4">
        <input
          className={`${inputClass} flex-1 min-w-0`}
          value={texto}
          aria-label="Idea"
          onChange={(e) => setTexto(e.target.value)}
          autoFocus
        />
        <Button
          size="sm"
          variant="accent"
          onClick={() => {
            if (texto.trim())
              send({ type: 'guardarMandoIdea', aparatoId: a.id, ideaId: i.id, texto });
            setEditando(false);
          }}
        >
          Guardar
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setEditando(false)}>
          Cancelar
        </Button>
      </li>
    );
  return (
    <li className="flex items-center gap-6 py-3 px-4 bg-bg border-l-4 border-accent">
      <span className={`flex-1 min-w-0 ${i.subida ? 'text-text-muted' : 'text-text'}`}>
        {i.texto}
      </span>
      {i.subida ? (
        <span className="shrink-0 text-xs text-accent-bright px-4 whitespace-nowrap">
          En la Lista
        </span>
      ) : (
        <Button
          size="sm"
          variant={puede ? 'default' : 'disabled'}
          disabled={!puede}
          title={puede ? undefined : 'La Lista no está disponible: revisa la pestaña Lista.'}
          className="shrink-0 whitespace-nowrap"
          onClick={() => send({ type: 'subirMandoIdea', aparatoId: a.id, ideaId: i.id })}
        >
          Convertir en tarea
        </Button>
      )}
      {soloLectura ? null : (
        <>
          <Button size="sm" variant="ghost" onClick={() => setEditando(true)}>
            Cambiar
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => send({ type: 'borrarMandoIdea', aparatoId: a.id, ideaId: i.id })}
          >
            Quitar
          </Button>
        </>
      )}
    </li>
  );
}

/** A device's page: its photo, its data and its ideas. */
function Aparato({
  a,
  puede,
  soloLectura,
  send,
}: {
  a: MandoTallerAparato;
  puede: boolean;
  soloLectura: boolean;
  send: Send;
}) {
  const [editando, setEditando] = useState(false);
  const [borrar, setBorrar] = useState(false);
  const [idea, setIdea] = useState('');
  const [fotoError, setFotoError] = useState<string>();
  const archivo = useRef<HTMLInputElement>(null);

  const subirFoto = async (f: File | undefined) => {
    setFotoError(undefined);
    if (!f) return;
    if (f.size > TALLER_PHOTO_BYTES_MAX) return setFotoError('La foto pasa de 5 MB.');
    const token = officeToken();
    try {
      const r = await fetch(`${TALLER_PHOTO_PATH}${encodeURIComponent(a.id)}`, {
        method: 'POST',
        headers: token
          ? { 'Content-Type': f.type, Authorization: `Bearer ${token}` }
          : { 'Content-Type': f.type },
        body: f,
      });
      if (!r.ok) setFotoError('No pude subir la foto: tiene que ser JPG, PNG o WEBP.');
    } catch {
      setFotoError('No pude subir la foto.');
    }
  };

  if (editando)
    return (
      <Formulario
        inicial={{
          id: a.id,
          nombre: a.nombre,
          tipo: a.tipo,
          estado: a.estado,
          donde: a.donde,
          notas: a.notas,
        }}
        send={send}
        onListo={() => setEditando(false)}
      />
    );

  return (
    <div className="flex flex-col gap-8">
      <div className="flex gap-8 items-start">
        <Imagen a={a} lado={128} />
        <div className="flex-1 min-w-0 flex flex-col gap-3">
          <span className="text-lg text-accent-bright">{a.nombre}</span>
          <span className="text-xs text-text-muted">
            {tipoTexto(a.tipo)} · {estadoTexto(a.estado)}
            {a.donde ? ` · ${a.donde}` : ''}
          </span>
          {soloLectura ? null : (
            <div className="flex flex-wrap gap-4">
              <Button size="sm" onClick={() => setEditando(true)}>
                Cambiar
              </Button>
              <Button size="sm" onClick={() => archivo.current?.click()}>
                {a.foto ? 'Cambiar foto' : 'Poner foto'}
              </Button>
              {a.foto ? (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => send({ type: 'quitarMandoFoto', id: a.id })}
                >
                  Quitar foto
                </Button>
              ) : null}
              {borrar ? (
                <>
                  <Button
                    size="sm"
                    variant="accent"
                    onClick={() => {
                      send({ type: 'borrarMandoAparato', id: a.id });
                      mandoStore.verAparato(undefined);
                    }}
                  >
                    Sí, quitarlo
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setBorrar(false)}>
                    No
                  </Button>
                </>
              ) : (
                <Button size="sm" variant="ghost" onClick={() => setBorrar(true)}>
                  Quitar del taller
                </Button>
              )}
              <input
                ref={archivo}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  void subirFoto(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </div>
          )}
          {fotoError ? <span className="text-xs text-warning">{fotoError}</span> : null}
        </div>
      </div>

      {a.notas ? (
        <p className="m-0 whitespace-pre-line text-text-muted text-xs leading-relaxed">{a.notas}</p>
      ) : null}

      <div className="flex flex-col gap-4">
        <span className="text-xs uppercase text-text-muted">Ideas · {a.ideas.length}</span>
        {a.ideas.length ? (
          <ul className="flex flex-col gap-2 list-none m-0 p-0">
            {a.ideas.map((i) => (
              <Idea key={i.id} a={a} i={i} puede={puede} soloLectura={soloLectura} send={send} />
            ))}
          </ul>
        ) : (
          <p className="text-text-muted m-0">Todavía no hay ideas para este aparato.</p>
        )}
        {soloLectura ? null : (
          <form
            className="flex gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (!idea.trim()) return;
              send({ type: 'guardarMandoIdea', aparatoId: a.id, texto: idea });
              setIdea('');
            }}
          >
            <input
              className={`${inputClass} flex-1 min-w-0`}
              placeholder="¿Qué se podría hacer con él?"
              aria-label="Nueva idea"
              value={idea}
              onChange={(e) => setIdea(e.target.value)}
            />
            <Button size="sm" type="submit" variant={idea.trim() ? 'default' : 'disabled'}>
              Agregar idea
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}

/**
 * The workshop tab of the HQ panel: the owner's devices (searchable, filtered by kind and state), each with its page
 * of ideas; an idea can become a task of the list. The file is kept by the server; a broken one is only shown.
 */
export function MandoTallerVista({
  taller,
  lista,
  aparato,
  send,
}: {
  taller: MandoTaller | undefined;
  lista: MandoLista | undefined;
  aparato: string | undefined;
  send: Send;
}) {
  const [texto, setTexto] = useState('');
  const [tipo, setTipo] = useState('');
  const [estado, setEstado] = useState('');
  const [nuevo, setNuevo] = useState(false);

  if (!taller) return <p className="text-text-muted m-0">Leyendo…</p>;
  const puede = lista?.estado === 'ok';
  const abierto = aparato ? taller.aparatos.find((a) => a.id === aparato) : undefined;
  const visibles = filtrarAparatos(taller.aparatos, { texto, tipo, estado });

  const aviso = taller.aviso ? (
    <p className="m-0 border-l-4 border-accent bg-bg px-4 py-2 text-text" role="status">
      {taller.aviso}
    </p>
  ) : null;
  const soloLectura =
    taller.estado === 'roto' ? (
      <p className="m-0 text-warning text-xs" role="alert">
        taller.json está dañado: no lo toco. Arréglalo a mano (o muévelo) y vuelve a abrir el
        Taller.
      </p>
    ) : taller.estado === 'versionMayor' ? (
      <p className="m-0 text-warning text-xs" role="alert">
        taller.json es de una versión más nueva de la oficina: aquí solo se puede ver.
      </p>
    ) : null;

  if (abierto)
    return (
      <div className="flex flex-col gap-8">
        <div className="flex items-center gap-6">
          <Button size="sm" variant="ghost" onClick={() => mandoStore.verAparato(undefined)}>
            ‹ Todos los aparatos
          </Button>
        </div>
        {soloLectura}
        {aviso}
        <Aparato
          key={abierto.id}
          a={abierto}
          puede={puede}
          soloLectura={taller.soloLectura}
          send={send}
        />
      </div>
    );

  const hayFiltro = Boolean(texto.trim() || tipo || estado);
  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center gap-6 text-xs text-text-muted">
        <span className="flex-1">
          {taller.aparatos.length === 1 ? '1 aparato' : `${taller.aparatos.length} aparatos`}
          {hayFiltro ? ` · ${visibles.length} a la vista` : ''}
        </span>
        <Button size="sm" variant="ghost" onClick={() => send({ type: 'refreshMandoTaller' })}>
          Actualizar
        </Button>
        {taller.soloLectura ? null : (
          <Button size="sm" variant="accent" onClick={() => setNuevo(true)}>
            Agregar aparato
          </Button>
        )}
      </div>
      {soloLectura}
      {aviso}
      {nuevo ? <Formulario inicial={vacio} send={send} onListo={() => setNuevo(false)} /> : null}

      {taller.aparatos.length === 0 ? (
        taller.estado === 'roto' ? null : (
          <div className="flex flex-col gap-4 border-2 border-dashed border-border p-8 items-center text-center">
            <img
              src={iconoUrl('otro', TALLER_ICON_SCALE)}
              alt=""
              style={{ width: 48, height: 48, imageRendering: 'pixelated' }}
            />
            <span className="text-text">El taller está vacío.</span>
            <span className="text-text-muted text-xs max-w-[420px]">
              Agrega los aparatos que tienes guardados: con su foto, dónde están y qué se podría
              hacer con cada uno. Los que esperan prueba van al banco; los demás, al estante.
            </span>
          </div>
        )
      ) : (
        <>
          <div className="flex flex-wrap gap-4">
            <input
              className={`${inputClass} flex-1 min-w-[180px]`}
              type="search"
              placeholder="Buscar por nombre, tipo, notas o ideas"
              aria-label="Buscar en el taller"
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
            />
            <select
              className={inputClass}
              aria-label="Tipo"
              value={tipo}
              onChange={(e) => setTipo(e.target.value)}
            >
              <option value="">Todos los tipos</option>
              {TALLER_TIPOS.map((t) => (
                <option key={t} value={t}>
                  {tipoTexto(t)}
                </option>
              ))}
            </select>
            <select
              className={inputClass}
              aria-label="Estado"
              value={estado}
              onChange={(e) => setEstado(e.target.value)}
            >
              <option value="">Todos los estados</option>
              {TALLER_ESTADOS.map((e) => (
                <option key={e} value={e}>
                  {estadoTexto(e)}
                </option>
              ))}
            </select>
          </div>
          {visibles.length ? (
            <ul className="grid grid-cols-2 gap-4 list-none m-0 p-0">
              {visibles.map((a) => (
                <li key={a.id}>
                  <button
                    type="button"
                    onClick={() => mandoStore.verAparato(a.id)}
                    className="w-full flex items-center gap-6 p-4 bg-bg border-2 border-border hover:border-accent text-left cursor-pointer"
                  >
                    <Imagen a={a} lado={48} />
                    <span className="flex-1 min-w-0 flex flex-col leading-tight gap-1">
                      <span className="text-text truncate" title={a.nombre}>
                        {a.nombre}
                      </span>
                      <span className="text-xs text-text-muted">
                        {tipoTexto(a.tipo)} · {estadoTexto(a.estado)}
                        {a.ideas.length
                          ? ` · ${a.ideas.length} ${a.ideas.length === 1 ? 'idea' : 'ideas'}`
                          : ''}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-text-muted m-0">Nada coincide con la búsqueda.</p>
          )}
        </>
      )}
    </div>
  );
}
