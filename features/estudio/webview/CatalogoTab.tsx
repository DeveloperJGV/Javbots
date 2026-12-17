import { useCallback, useEffect, useRef, useState } from 'react';

import { officeToken } from '../../../webview-ui/src/officeToken.js';
import {
  agruparCatalogo,
  type CatalogoRespuesta,
  type CatalogoVideo,
  duracionTexto,
  formaVideo,
  pesoTexto,
} from '../core/catalogo.js';
import { catalogoUrl, miniaturaUrl, videoUrl } from './catalogoUrls.js';

const reducido = (): boolean =>
  typeof window !== 'undefined' &&
  !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

type Carga =
  | { estado: 'cargando' }
  | { estado: 'error'; texto: string }
  | { estado: 'listo'; datos: CatalogoRespuesta };

/** The nearest ancestor that scrolls (the panel's body): where the grid's place is saved and restored. */
const desplazable = (el: HTMLElement | null): HTMLElement | null =>
  el?.closest<HTMLElement>('[data-estudio-scroll]') ?? null;

function Tarjeta({
  v,
  token,
  onAbrir,
}: {
  v: CatalogoVideo;
  token: string | null;
  onAbrir: (v: CatalogoVideo) => void;
}) {
  const [sinImagen, setSinImagen] = useState(false);
  const forma = formaVideo(v);
  const dur = duracionTexto(v.duracion);
  const detalle = [dur, v.ancho && v.alto ? `${v.ancho}×${v.alto}` : '', pesoTexto(v.peso)]
    .filter(Boolean)
    .join(' · ');
  const hayImagen = v.miniatura && !sinImagen;
  return (
    <li>
      <button
        type="button"
        disabled={!v.existe}
        onClick={() => onAbrir(v)}
        aria-label={`${v.nombre}${dur ? `, ${dur}` : ''}${v.existe ? '' : ', el archivo ya no está'}`}
        className={`group w-full flex flex-col gap-2 p-3 text-left bg-bg-dark border-2 border-border rounded-none ${
          v.existe
            ? `cursor-pointer hover:border-accent-bright focus-visible:outline-2 focus-visible:outline-accent-bright focus-visible:outline-offset-2 ${
                reducido() ? '' : 'transition-transform hover:-translate-y-0.5'
              }`
            : 'cursor-default opacity-60'
        }`}
      >
        <span
          className="relative flex items-center justify-center w-full bg-black overflow-hidden"
          style={{ aspectRatio: '16 / 9' }}
        >
          {hayImagen ? (
            <img
              src={miniaturaUrl(v.id, token)}
              alt={`Miniatura de ${v.nombre}`}
              loading="lazy"
              onError={() => setSinImagen(true)}
              className="max-w-full max-h-full object-contain"
              style={{ imageRendering: 'auto' }}
            />
          ) : (
            <span className="text-xs text-text-muted px-4 text-center">
              {v.existe ? 'Sin miniatura' : 'Falta el archivo'}
            </span>
          )}
          {dur && v.existe && (
            <span className="absolute right-1 bottom-1 px-2 text-xs bg-black/80 text-text">
              {dur}
            </span>
          )}
          {v.existe && (
            <span
              aria-hidden="true"
              className={`absolute inset-0 flex items-center justify-center text-3xl text-text opacity-0 group-hover:opacity-90 group-focus-visible:opacity-90 ${
                reducido() ? '' : 'transition-opacity'
              }`}
              style={{ textShadow: '2px 2px 0 var(--color-bg-dark)' }}
            >
              ▶
            </span>
          )}
        </span>
        <span className="text-sm text-text break-words" style={{ overflowWrap: 'anywhere' }}>
          {v.nombre}
        </span>
        <span className="text-xs text-text-muted">
          {v.existe
            ? [v.grupo, detalle].filter(Boolean).join(' · ')
            : 'El archivo ya no está en la carpeta.'}
          {v.existe && forma === 'vertical' ? ' · vertical' : ''}
        </span>
      </button>
    </li>
  );
}

function Reproductor({
  v,
  token,
  onVolver,
}: {
  v: CatalogoVideo;
  token: string | null;
  onVolver: () => void;
}) {
  const volver = useRef<HTMLButtonElement>(null);
  const [fallo, setFallo] = useState(false);
  useEffect(() => {
    volver.current?.focus();
  }, []);
  const forma = formaVideo(v);
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-6">
        <button
          ref={volver}
          type="button"
          onClick={onVolver}
          className="px-8 py-1 text-sm bg-btn-bg hover:bg-btn-hover border-2 border-transparent rounded-none cursor-pointer focus-visible:outline-2 focus-visible:outline-accent-bright"
        >
          ← Regresar
        </button>
        <span className="text-xs text-text-muted">Esc también regresa</span>
      </div>
      <h3 className="text-base text-text break-words" style={{ overflowWrap: 'anywhere' }}>
        {v.nombre}
      </h3>
      <div className="flex justify-center bg-black border-2 border-border">
        {/* preload="none": a 4K file is not touched until the clic that opened this */}
        <video
          key={v.id}
          src={videoUrl(v.id, token)}
          poster={v.miniatura ? miniaturaUrl(v.id, token) : undefined}
          controls
          autoPlay={!reducido()}
          preload="none"
          playsInline
          onError={() => setFallo(true)}
          aria-label={`Video: ${v.nombre}`}
          className="max-w-full"
          style={{
            maxHeight: '60vh',
            aspectRatio:
              forma === 'vertical' ? '9 / 16' : forma === 'cuadrado' ? '1 / 1' : '16 / 9',
          }}
        />
      </div>
      {fallo && (
        <p className="text-status-permission text-sm">
          No se pudo reproducir. Puede que el navegador no entienda este formato, o que el archivo
          ya no esté.
        </p>
      )}
      <p className="text-xs text-text-muted">
        {[
          v.seccion,
          v.grupo,
          duracionTexto(v.duracion),
          v.ancho && v.alto ? `${v.ancho}×${v.alto}` : '',
          pesoTexto(v.peso),
        ]
          .filter(Boolean)
          .join(' · ')}
      </p>
    </div>
  );
}

/**
 * The catalog of finished videos (features/estudio): a grid by section, and a click plays the video right there.
 * Everything comes from the server by id (the page never names a file); the thumbnails load lazily and the videos
 * only start loading after the click.
 */
export function CatalogoTab({ version }: { version: number }) {
  const token = officeToken();
  const [carga, setCarga] = useState<Carga>({ estado: 'cargando' });
  const [abierto, setAbierto] = useState<CatalogoVideo | null>(null);
  const raiz = useRef<HTMLDivElement>(null);
  const lugar = useRef(0);

  useEffect(() => {
    const ctl = new AbortController();
    setCarga((c) => (c.estado === 'listo' ? c : { estado: 'cargando' }));
    fetch(catalogoUrl(), {
      signal: ctl.signal,
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
      .then(async (r) => {
        if (r.status === 401) throw new Error('Esta página no tiene la llave de la oficina.');
        if (!r.ok) throw new Error('No pude leer el catálogo.');
        return (await r.json()) as CatalogoRespuesta;
      })
      .then((datos) => setCarga({ estado: 'listo', datos }))
      .catch((e: Error) => {
        if (ctl.signal.aborted) return;
        setCarga({ estado: 'error', texto: e.message || 'No pude leer el catálogo.' });
      });
    return () => ctl.abort();
  }, [token, version]);

  const abrir = useCallback((v: CatalogoVideo) => {
    const s = desplazable(raiz.current);
    lugar.current = s?.scrollTop ?? 0;
    setAbierto(v);
  }, []);
  const volver = useCallback(() => setAbierto(null), []);

  // Back to the grid at the same point
  useEffect(() => {
    if (abierto) return;
    const s = desplazable(raiz.current);
    if (s && lugar.current) s.scrollTop = lugar.current;
  }, [abierto]);

  // Esc goes back to the grid, not out of the panel
  useEffect(() => {
    if (!abierto) return;
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      e.preventDefault();
      setAbierto(null);
    };
    window.addEventListener('keydown', alTeclear, true);
    return () => window.removeEventListener('keydown', alTeclear, true);
  }, [abierto]);

  let cuerpo;
  if (carga.estado === 'cargando') cuerpo = <p className="text-text-muted">Leyendo el catálogo…</p>;
  else if (carga.estado === 'error')
    cuerpo = <p className="text-status-permission">{carga.texto}</p>;
  else if (carga.datos.estado === 'sinAjustes')
    cuerpo = (
      <div className="flex flex-col gap-6">
        <p className="text-status-permission">El catálogo todavía no sabe qué carpeta mostrar.</p>
        <ol className="list-decimal pl-20 flex flex-col gap-4 text-text-muted">
          <li>
            Abre <code>~/.pixel-agents/estudio.json</code> (créalo si no existe).
          </li>
          <li>
            Pon la ruta absoluta de tus videos terminados:{' '}
            <code>{'{ "ajustes": { "terminados": "…" } }'}</code>. Esa carpeta debe tener un{' '}
            <code>catalogo.json</code>.
          </li>
          <li>Vuelve aquí y da clic en Actualizar.</li>
        </ol>
      </div>
    );
  else if (carga.datos.estado === 'falta')
    cuerpo = (
      <p className="text-status-permission">
        No encuentro el <code>catalogo.json</code> en la carpeta de videos terminados, o no se puede
        leer. Revisa la ruta de <code>terminados</code> en <code>estudio.json</code>.
      </p>
    );
  else if (!carga.datos.videos.length)
    cuerpo = <p className="text-text-muted">El catálogo está vacío.</p>;
  else {
    const grupos = agruparCatalogo(carga.datos.videos);
    cuerpo = (
      <>
        <div hidden={!!abierto} className="flex flex-col gap-10">
          {grupos.map((g) => (
            <section key={g.seccion} aria-label={g.seccion} className="flex flex-col gap-4">
              <h3 className="text-sm text-accent-bright">
                {g.seccion} <span className="text-text-muted">({g.videos.length})</span>
              </h3>
              <ul
                className="grid gap-6 list-none p-0 m-0"
                style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))' }}
              >
                {g.videos.map((v) => (
                  <Tarjeta key={v.id} v={v} token={token} onAbrir={abrir} />
                ))}
              </ul>
            </section>
          ))}
        </div>
        {abierto && <Reproductor v={abierto} token={token} onVolver={volver} />}
      </>
    );
  }
  return (
    <div ref={raiz} className="flex flex-col gap-6">
      {cuerpo}
    </div>
  );
}
