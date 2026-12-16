import { useState } from 'react';

import type { HumoRecord, HumoStatus } from '../../../core/src/messages.js';
import { Button } from '../../../webview-ui/src/components/ui/Button.js';
import { officeToken } from '../../../webview-ui/src/officeToken.js';
import { Dibujo, Estrellas } from './HumoComun.js';
import { categoriaDe, fecha, fotoUrl, pesos } from './humoText.js';

function Dato({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-8 border-b border-border py-2">
      <span className="text-text-muted">{label}</span>
      <span className="text-right break-words min-w-0">{value}</span>
    </div>
  );
}

/** La ficha de un registro: foto, estrellas, lugar, precio y reseña. Solo se lee. */
export function HumoFicha({
  registro: r,
  status,
  volver,
}: {
  registro: HumoRecord;
  status: HumoStatus;
  volver: () => void;
}) {
  const [sinFoto, setSinFoto] = useState(false);
  const cat = categoriaDe(status, r.category);
  return (
    <div className="flex flex-col gap-8">
      <Button size="sm" className="self-start" onClick={volver}>
        Volver
      </Button>
      <div className="flex flex-wrap gap-12 items-start">
        <div className="flex flex-col gap-8 w-[260px]">
          <div className="bg-bg-dark border-2 border-border p-4 h-[260px] flex items-center justify-center">
            {r.photo && !sinFoto ? (
              <img
                src={fotoUrl(r.photo, officeToken())}
                alt={`Foto de ${r.name}`}
                className="max-w-full max-h-full object-contain"
                onError={() => setSinFoto(true)}
              />
            ) : (
              <div className="flex flex-col items-center gap-8 text-text-muted">
                <Dibujo icon={cat.icon} px={10} />
                {r.photo ? 'No se encontró la foto' : 'Sin foto'}
              </div>
            )}
          </div>
          {r.review && (
            <p className="bg-bg-dark border-2 border-border p-8 whitespace-pre-wrap break-words">
              {r.review}
            </p>
          )}
        </div>
        <div className="flex-1 min-w-[240px] flex flex-col gap-4">
          <span className="text-xl text-accent-bright break-words">{r.name}</span>
          {r.brand && <span className="text-text-muted">{r.brand}</span>}
          {r.stars ? (
            <Estrellas n={r.stars} px={3} />
          ) : (
            <span className="text-text-muted">Sin calificar</span>
          )}
          <div className="flex flex-col mt-4">
            <Dato label="Categoría" value={cat.name} />
            <Dato label="Fecha" value={fecha(r.at)} />
            {r.place && <Dato label="Lugar" value={r.place} />}
            {r.priceCents !== undefined && <Dato label="Precio" value={pesos(r.priceCents)} />}
            {r.pricePerGramCents !== undefined && (
              <Dato label="Por gramo" value={pesos(r.pricePerGramCents)} />
            )}
            {r.details.map((d, i) => (
              <Dato key={i} label={d.label} value={d.value} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
