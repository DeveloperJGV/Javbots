import { useEffect, useState } from 'react';

import type { ClientMessage, MandoCandado } from '../../../core/src/messages.js';
import { Button } from '../../../webview-ui/src/components/ui/Button.js';

type Send = (msg: ClientMessage) => void;

/** "4:59" */
function mmss(seg: number): string {
  const s = Math.max(0, Math.ceil(seg));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Seconds left until a moment in this page's clock, ticking every second while there is one. */
function useRestante(hasta: number | undefined): number | undefined {
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => {
    if (hasta === undefined) return;
    setAhora(Date.now());
    const t = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(t);
  }, [hasta]);
  return hasta === undefined ? undefined : Math.max(0, (hasta - ahora) / 1000);
}

const SOLO_NUMEROS = (v: string): string => v.replace(/\D/g, '').slice(0, 8);

function CampoClave({
  valor,
  onChange,
  etiqueta,
  autoFocus,
}: {
  valor: string;
  onChange: (v: string) => void;
  etiqueta: string;
  autoFocus?: boolean;
}) {
  return (
    <input
      type="password"
      inputMode="numeric"
      autoComplete="off"
      aria-label={etiqueta}
      placeholder={etiqueta}
      autoFocus={autoFocus}
      value={valor}
      onChange={(e) => onChange(SOLO_NUMEROS(e.target.value))}
      className="w-112 px-4 py-1 bg-bg border-2 border-border text-text tracking-widest"
    />
  );
}

/**
 * The "sin censura" lock: everything discreet by default. The owner sets a code of 4 to 8 numbers the first time;
 * opened with it, this page alone sees the discreet rows' full text for five minutes, with a countdown and "Cerrar
 * ya". The code only goes to the server when sent and is cleared from the field right away.
 */
export function CandadoBarra({
  candado,
  hasta,
  esperaHasta,
  send,
}: {
  candado: MandoCandado | undefined;
  hasta: number | undefined;
  esperaHasta: number | undefined;
  send: Send;
}) {
  const [clave, setClave] = useState('');
  const [anterior, setAnterior] = useState('');
  const [cambiando, setCambiando] = useState(false);
  const restante = useRestante(candado?.abierto ? hasta : undefined);
  const espera = useRestante(esperaHasta);
  if (!candado) return null;

  const enviar = (msg: ClientMessage) => {
    send(msg);
    setClave('');
    setAnterior('');
  };
  const valida = /^\d{4,8}$/.test(clave);
  const esperando = (espera ?? 0) > 0;

  let cuerpo;
  if (candado.abierto) {
    cuerpo = (
      <>
        <span className="flex-1 text-text">
          <span className="text-accent-bright">Sin censura</span> · se cierra en{' '}
          <span className="tabular-nums text-accent-bright">
            {mmss(restante ?? candado.restante ?? 0)}
          </span>
        </span>
        <Button
          size="sm"
          type="button"
          variant="accent"
          onClick={() => send({ type: 'cerrarCandadoMando' })}
        >
          Cerrar ya
        </Button>
      </>
    );
  } else if (!candado.configurado || cambiando) {
    const nueva = !candado.configurado;
    cuerpo = (
      <form
        className="flex flex-1 flex-wrap items-center gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!valida) return;
          enviar({ type: 'ponerClaveMando', clave, ...(nueva ? {} : { anterior }) });
          setCambiando(false);
        }}
      >
        <span className="flex-1 min-w-[160px] text-text-muted">
          {nueva
            ? 'Todo va discreto. Pon una clave de 4 a 8 números para poder verlo completo.'
            : 'Cambiar la clave: primero la de ahora.'}
        </span>
        {!nueva && (
          <CampoClave valor={anterior} onChange={setAnterior} etiqueta="Clave de ahora" autoFocus />
        )}
        <CampoClave valor={clave} onChange={setClave} etiqueta="Clave nueva" autoFocus={nueva} />
        <Button
          size="sm"
          type="submit"
          variant={valida && !esperando ? 'accent' : 'disabled'}
          disabled={!valida || esperando}
        >
          Guardar clave
        </Button>
        {!nueva && (
          <Button size="sm" type="button" variant="ghost" onClick={() => setCambiando(false)}>
            Cancelar
          </Button>
        )}
      </form>
    );
  } else {
    cuerpo = (
      <form
        className="flex flex-1 flex-wrap items-center gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (valida && !esperando) enviar({ type: 'abrirCandadoMando', clave });
        }}
      >
        <span className="flex-1 min-w-[160px] text-text-muted">
          Discreto.{' '}
          {esperando
            ? `Espera ${mmss(espera ?? 0)} para intentar otra vez.`
            : 'Con tu clave lo ves completo 5 minutos.'}
        </span>
        <CampoClave valor={clave} onChange={setClave} etiqueta="Clave" />
        <Button
          size="sm"
          type="submit"
          variant={valida && !esperando ? 'accent' : 'disabled'}
          disabled={!valida || esperando}
        >
          Ver completo
        </Button>
        <Button size="sm" type="button" variant="ghost" onClick={() => setCambiando(true)}>
          Cambiar clave
        </Button>
      </form>
    );
  }

  return (
    <div
      className="flex flex-col gap-2 border-2 border-border px-8 py-4 bg-bg-dark"
      aria-label="Candado"
    >
      <div className="flex flex-wrap items-center gap-6">
        <span aria-hidden className={candado.abierto ? 'text-accent-bright' : 'text-text-muted'}>
          {candado.abierto ? '◇' : '◆'}
        </span>
        {cuerpo}
      </div>
      {candado.aviso && (
        <p role="status" className="text-xs text-text-muted m-0">
          {candado.aviso}
        </p>
      )}
    </div>
  );
}
