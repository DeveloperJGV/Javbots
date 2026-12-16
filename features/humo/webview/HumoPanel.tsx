import { useEffect, useState, useSyncExternalStore } from 'react';

import type { HumoRecord, HumoStatus } from '../../../core/src/messages.js';
import type { MessageTransport } from '../../../core/src/transport.js';
import { Button } from '../../../webview-ui/src/components/ui/Button.js';
import { Modal } from '../../../webview-ui/src/components/ui/Modal.js';
import { type HumoVista, LISTA_TANDA } from './constants.js';
import { Dibujo, Estrellas } from './HumoComun.js';
import { HumoFicha } from './HumoFicha.js';
import { HumoMes } from './HumoMes.js';
import { humoStore } from './humoStore.js';
import { categoriaDe, fecha, filtrar, pesos } from './humoText.js';

const VISTAS: readonly { id: HumoVista; label: string }[] = [
  { id: 'registros', label: 'Registros' },
  { id: 'frascos', label: 'Frasquitos' },
  { id: 'mes', label: 'Del mes' },
];

/** Sin respaldo: qué es este rincón y dónde va el archivo. Nunca registros de ejemplo. */
function Vacio({ conArchivo }: { conArchivo: boolean }) {
  return (
    <div className="flex flex-col items-center gap-12 py-16 text-center">
      <div className="flex gap-12 opacity-60">
        {(['hoja', 'nube', 'flama', 'gota', 'taco'] as const).map((icon) => (
          <Dibujo key={icon} icon={icon} px={5} />
        ))}
      </div>
      <span className="text-xl text-accent-bright">La bitácora está vacía</span>
      {conArchivo ? (
        <p className="max-w-[460px] text-text-muted">
          El respaldo no trae registros todavía. En cuanto haya uno, aquí cuelga su postal.
        </p>
      ) : (
        <p className="max-w-[460px] text-text-muted">
          Pon el respaldo de la app (<span className="text-text">bitacora.json</span> y su carpeta{' '}
          <span className="text-text">fotos</span>) en{' '}
          <span className="text-text whitespace-nowrap">~/.pixel-agents/humo/</span> y aquí cuelgan
          tus postales. La oficina solo lo lee: nunca lo cambia.
        </p>
      )}
    </div>
  );
}

function Renglon({ r, status }: { r: HumoRecord; status: HumoStatus }) {
  return (
    <button
      type="button"
      className="flex items-center gap-10 w-full text-left bg-bg-dark border-2 border-border p-6 cursor-pointer hover:bg-btn-hover"
      onClick={() => humoStore.verFicha(r.id)}
    >
      <Dibujo icon={categoriaDe(status, r.category).icon} />
      <span className="flex-1 min-w-0">
        <span className="block truncate">{r.name}</span>
        <span className="block truncate text-xs text-text-muted">
          {[...new Set([fecha(r.at), r.brand, r.place].filter(Boolean))].join(' · ')}
        </span>
      </span>
      <span className="flex flex-col items-end gap-4 shrink-0">
        <Estrellas n={r.stars} />
        {r.priceCents !== undefined && (
          <span className="text-xs text-text-muted">{pesos(r.priceCents)}</span>
        )}
      </span>
    </button>
  );
}

function Lista({
  status,
  soloFrascos,
  categoria,
}: {
  status: HumoStatus;
  soloFrascos: boolean;
  categoria: string | null;
}) {
  const [hasta, setHasta] = useState(LISTA_TANDA);
  const deAqui = filtrar(status.records, soloFrascos, null);
  const lista = filtrar(deAqui, false, categoria);
  const cats = status.categories.filter((c) => deAqui.some((r) => r.category === c.id));
  return (
    <>
      {cats.length > 1 && (
        <div className="flex flex-wrap gap-4" role="group" aria-label="Filtrar por categoría">
          {[{ id: null, name: 'Todo' }, ...cats].map((c) => (
            <Button
              key={c.id ?? ''}
              size="sm"
              aria-pressed={categoria === c.id}
              variant={categoria === c.id ? 'active' : 'default'}
              onClick={() => humoStore.elegir(c.id)}
            >
              {c.name} ({filtrar(deAqui, false, c.id).length})
            </Button>
          ))}
        </div>
      )}
      {lista.length === 0 && (
        <p className="py-16 text-center text-text-muted">
          {soloFrascos
            ? 'La repisa está vacía: aquí van las flores 420 y el tabaco.'
            : 'No hay registros de esta categoría.'}
        </p>
      )}
      <div className="flex flex-col gap-4">
        {lista.slice(0, hasta).map((r) => (
          <Renglon key={r.id} r={r} status={status} />
        ))}
      </div>
      {lista.length > hasta && (
        <Button size="sm" className="self-center" onClick={() => setHasta(hasta + LISTA_TANDA)}>
          Ver más ({lista.length - hasta})
        </Button>
      )}
    </>
  );
}

/**
 * La bitácora de «Humo y Estrellas» (features/humo), de solo lectura: la lista con su filtro por categoría, la ficha
 * de cada registro y lo del mes. Se abre desde el tendedero, la repisa de frasquitos o el telescopio de la azotea.
 */
export function HumoPanel({ transport }: { transport: MessageTransport }) {
  const { status, open, vista, categoria, ficha } = useSyncExternalStore(
    humoStore.subscribe,
    humoStore.get,
  );
  // Al abrir se vuelve a leer el respaldo, por si cambió
  useEffect(() => {
    if (open) transport.send({ type: 'refreshHumo' });
  }, [open, transport]);
  if (!open) return null;

  const registro = ficha === null ? undefined : status?.records.find((r) => r.id === ficha);
  const hay = status?.state === 'listo' && status.records.length > 0;
  return (
    <Modal
      isOpen
      onClose={() => humoStore.close()}
      title="Humo y Estrellas"
      className="w-[min(720px,94vw)]"
    >
      <div className="max-h-[75vh] overflow-y-auto px-10 pb-6 flex flex-col gap-8 text-sm text-text">
        {!status && (
          <p className="py-16 text-center text-text-muted">
            Esta página no tiene permiso para ver la bitácora: ábrela con la dirección de la
            oficina.
          </p>
        )}
        {status?.state === 'error' && <p className="text-status-error">{status.error}</p>}
        {status && status.state !== 'error' && !hay && (
          <Vacio conArchivo={status.state === 'listo'} />
        )}
        {status && hay && registro && (
          <HumoFicha
            key={registro.id}
            registro={registro}
            status={status}
            volver={() => humoStore.verFicha(null)}
          />
        )}
        {status && hay && !registro && (
          <>
            <div className="flex flex-wrap gap-4" role="tablist">
              {VISTAS.map((v) => (
                <Button
                  key={v.id}
                  size="sm"
                  role="tab"
                  aria-selected={v.id === vista}
                  variant={v.id === vista ? 'active' : 'default'}
                  onClick={() => humoStore.ver(v.id)}
                >
                  {v.label}
                </Button>
              ))}
            </div>
            {vista === 'mes' ? (
              <HumoMes status={status} ver={(id) => humoStore.verFicha(id)} />
            ) : (
              <Lista
                key={`${vista}|${categoria}`}
                status={status}
                soloFrascos={vista === 'frascos'}
                categoria={categoria}
              />
            )}
            {status.skipped > 0 && (
              <p className="text-xs text-text-muted">
                {status.skipped === 1
                  ? 'Un registro del respaldo no se pudo leer.'
                  : `${status.skipped} registros del respaldo no se pudieron leer.`}
              </p>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
