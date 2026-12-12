import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

import type { MessageTransport } from '../../../core/src/transport.js';
import { Button } from '../../../webview-ui/src/components/ui/Button.js';
import type { OfficeState } from '../../../webview-ui/src/office/engine/officeState.js';
import { overlayProjection } from '../../../webview-ui/src/office/projection.js';
import { renderDpr } from '../../../webview-ui/src/viewScale.js';
import {
  AVISO_GOOGLE_MARGEN_PX,
  AVISO_GOOGLE_SEPARACION_PX,
  AVISO_GOOGLE_TEXTOS as T,
} from './constants.js';
import { mandoStore } from './mandoStore.js';
import { fraseAvisoGoogle } from './mandoTexto.js';
import { GUIA_H } from './personajes/guia.js';
import { lugarGuia, pedirQueHable } from './personajes/vivo.js';

interface Props {
  transport: MessageTransport;
  officeState: OfficeState;
  containerRef: React.RefObject<HTMLDivElement | null>;
  zoom: number;
  panRef: React.RefObject<{ x: number; y: number }>;
}

/**
 * El globo del guía cuando toca recordar que Google sigue conectado: solo en el piso del HQ, encima de él y sin
 * salirse de la pantalla. «Desconectar» pide una confirmación y usa la desconexión de la oficina.
 */
export function GuiaAvisoGoogle({ transport, officeState, containerRef, zoom, panRef }: Props) {
  const { avisoGoogle, guia } = useSyncExternalStore(mandoStore.subscribe, mandoStore.get);
  const [confirmar, setConfirmar] = useState(false);
  const [, setCuadro] = useState(0);
  const globoRef = useRef<HTMLDivElement>(null);
  const hablado = useRef(false);

  const hay = !!avisoGoogle;
  useEffect(() => {
    if (!hay) {
      setConfirmar(false);
      hablado.current = false;
      return;
    }
    // Sigue al guía cuadro a cuadro (mover, acercar, cambiar de piso), como el globo de la letra
    let raf = 0;
    const tick = () => {
      if (!hablado.current && lugarGuia()) {
        hablado.current = true;
        pedirQueHable();
      }
      setCuadro((n) => n + 1);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [hay]);

  const el = containerRef.current;
  const cabeza = lugarGuia();
  if (!avisoGoogle || !el || !cabeza) return null;

  const rect = el.getBoundingClientRect();
  const project = overlayProjection(
    officeState.getLayout(),
    rect,
    zoom,
    panRef.current,
    renderDpr(),
  );
  // El tamaño del cuadro anterior: se vuelve a dibujar en cada cuadro
  const medio = (globoRef.current?.offsetWidth ?? 0) / 2;
  const alto = globoRef.current?.offsetHeight ?? 0;
  const m = AVISO_GOOGLE_MARGEN_PX;
  const dentro = (v: number, min: number, max: number) => Math.max(min, Math.min(v, max));
  const x = project.toScreenX(cabeza.x);
  const y = project.toScreenY(cabeza.y) - AVISO_GOOGLE_SEPARACION_PX;
  // Sin lugar encima de él (está hasta arriba), el globo sale debajo para no taparlo
  const abajo = y - alto < m;
  const pies = project.toScreenY(cabeza.y + GUIA_H) + AVISO_GOOGLE_SEPARACION_PX;

  const left = dentro(x, medio + m, rect.width - medio - m);
  // La colita escalonada apunta al guía aunque el globo se recorra para no salirse
  const colita = (
    <div
      className={`flex items-center ${abajo ? 'flex-col-reverse' : 'flex-col'}`}
      style={{ transform: `translateX(${dentro(x - left, 12 - medio, medio - 12)}px)` }}
    >
      <div className="bg-border w-12 h-3" />
      <div className="bg-border w-8 h-3" />
      <div className="bg-border w-4 h-3" />
    </div>
  );

  return (
    <div
      ref={globoRef}
      data-guia-aviso-google
      role="dialog"
      aria-label={guia}
      className={`absolute z-10 flex items-center ${abajo ? 'flex-col-reverse' : 'flex-col'}`}
      style={{
        left,
        top: abajo ? dentro(pies, m, rect.height - alto - m) : dentro(y, alto + m, rect.height - m),
        transform: abajo ? 'translateX(-50%)' : 'translate(-50%, -100%)',
        width: 'max-content',
      }}
    >
      <div className="flex flex-col gap-4 bg-bg text-text text-xs border-2 border-border shadow-pixel py-6 px-8 text-center leading-snug">
        <p className="m-0">
          {confirmar ? T.confirmar : fraseAvisoGoogle(avisoGoogle.desde, new Date())}
        </p>
        <div className="flex justify-center gap-8">
          {confirmar ? (
            <>
              <Button
                size="sm"
                onClick={() => {
                  // Primero se da por atendido: con Google simulado no hay nada que desconectar
                  transport.send({ type: 'seguirMandoAvisoGoogle' });
                  transport.send({ type: 'disconnectGoogle' });
                }}
              >
                {T.si}
              </Button>
              <Button size="sm" onClick={() => setConfirmar(false)}>
                {T.no}
              </Button>
            </>
          ) : (
            <>
              <Button size="sm" onClick={() => transport.send({ type: 'seguirMandoAvisoGoogle' })}>
                {T.sigue}
              </Button>
              <Button size="sm" onClick={() => setConfirmar(true)}>
                {T.desconectar}
              </Button>
            </>
          )}
        </div>
      </div>
      {colita}
    </div>
  );
}
