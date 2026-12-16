import { Fragment, useEffect, useRef, useState } from 'react';

import type { ClientMessage, MandoCanal } from '../../../core/src/messages.js';
import { Button } from '../../../webview-ui/src/components/ui/Button.js';
import { diaCdmx, horaCdmx } from './canalTexto.js';
import { CANAL_COLOR } from './constants.js';

type Send = (msg: ClientMessage) => void;

/** Cada ayudante de su lado: el alto a la izquierda y el de ruedas a la derecha. */
const LADO = { a: 'items-start', b: 'items-end' } as const;

/** El candado vencido por el reloj de la página: si el servidor se cayó, los textos se quitan igual. */
function useVencido(hasta: number | undefined): boolean {
  const [vencido, setVencido] = useState(false);
  useEffect(() => {
    setVencido(false);
    if (hasta === undefined) return;
    const t = setTimeout(() => setVencido(true), Math.max(0, hasta - Date.now()));
    return () => clearTimeout(t);
  }, [hasta]);
  return vencido;
}

/**
 * La plática de los dos ayudantes: una burbuja por mensaje, la más nueva abajo. Solo se lee. El texto llega del
 * servidor solo con el candado abierto y «ocultar textos» apagado; sin eso, cada burbuja dice quién y cuándo. Sin
 * clave en el candado el interruptor queda bloqueado.
 */
export function MandoCanalVista({
  canal,
  ayudantes,
  conClave,
  abierto,
  hasta,
  send,
}: {
  canal: MandoCanal | undefined;
  ayudantes: { a: string; b: string };
  conClave: boolean;
  abierto: boolean;
  hasta: number | undefined;
  send: Send;
}) {
  const vencido = useVencido(abierto ? hasta : undefined);
  const lista = useRef<HTMLDivElement>(null);
  const ultimo = canal?.mensajes.at(-1)?.ts;
  const conTexto = canal?.mensajes.at(-1)?.texto !== undefined;
  // Al abrir, al llegar uno nuevo y al cambiar de alto las burbujas: hasta abajo
  useEffect(() => {
    if (lista.current) lista.current.scrollTop = lista.current.scrollHeight;
  }, [ultimo, conTexto]);

  if (!canal) return <p className="text-text-muted">Esta oficina no lee el canal.</p>;
  const { mensajes } = canal;
  const ocultarTextos = !conClave || canal.ocultarTextos;
  const puede = conClave && abierto && !vencido;
  return (
    <>
      <div className="flex flex-wrap items-center gap-6">
        <Button
          size="sm"
          role="switch"
          aria-checked={ocultarTextos}
          variant={!conClave ? 'disabled' : ocultarTextos ? 'active' : 'default'}
          disabled={ocultarTextos && !puede}
          onClick={() => send({ type: 'ocultarMandoCanal', ocultar: !ocultarTextos })}
        >
          Ocultar textos: {ocultarTextos ? 'sí' : 'no'}
        </Button>
        <span className="text-xs text-text-muted">
          {!conClave
            ? 'Primero ponle una clave al candado, aquí arriba. Sin clave no se ven los textos.'
            : ocultarTextos
              ? puede
                ? 'Mientras esté prendido, nadie ve los textos.'
                : 'Para apagarlo, primero abre el candado.'
              : puede
                ? 'Los textos se ven solo en esta página, con el candado abierto.'
                : 'Los textos se ven al abrir el candado.'}
        </span>
      </div>
      {mensajes.length === 0 ? (
        <p className="text-text-muted">
          {canal.hay
            ? 'Todavía no hay mensajes.'
            : 'En esta máquina todavía no hay canal: aparece solo con el primer mensaje.'}
        </p>
      ) : (
        <div
          ref={lista}
          role="log"
          aria-label="Plática de los ayudantes"
          tabIndex={0}
          className="flex flex-col gap-6 max-h-[45vh] overflow-y-auto pr-4"
        >
          {mensajes.map((m, i) => {
            const color = CANAL_COLOR[m.de];
            const dia = diaCdmx(m.ts);
            const texto = puede ? m.texto : undefined;
            return (
              <Fragment key={`${m.ts}-${m.de}-${i}`}>
                {(i === 0 || diaCdmx(mensajes[i - 1].ts) !== dia) && (
                  <div className="text-xs text-text-muted text-center">{dia}</div>
                )}
                <div className={`flex flex-col gap-2 ${LADO[m.de]}`}>
                  <div className="flex items-baseline gap-4 text-xs">
                    <span style={{ color: color.nombre }}>{ayudantes[m.de]}</span>
                    <span className="text-text-muted">{horaCdmx(m.ts)}</span>
                  </div>
                  <div
                    className="border-2 px-6 py-3 max-w-[85%] whitespace-pre-wrap break-words"
                    style={{ borderColor: color.orilla, backgroundColor: color.fondo }}
                  >
                    {texto === undefined ? (
                      <span className="text-text-muted">Texto oculto</span>
                    ) : (
                      texto
                    )}
                    {texto !== undefined && m.cortado && (
                      <span className="text-text-muted"> (recortado: es más largo)</span>
                    )}
                  </div>
                </div>
              </Fragment>
            );
          })}
        </div>
      )}
      <p className="text-xs text-text-muted">Hora de la Ciudad de México. Solo lectura.</p>
    </>
  );
}
