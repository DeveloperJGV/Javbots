import { useEffect } from 'react';

import type { HumoStatus } from '../../../core/src/messages.js';
import type { MessageTransport } from '../../../core/src/transport.js';
import { pedirFugaz } from '../../jardin/webview/cielo.js';
import { FUGAZ_RECIENTE_MS } from './constants.js';
import { humoStore } from './humoStore.js';

/** Si lo que llegó trae algo de 5 estrellas que no estaba (o, al abrir la oficina, uno de hoy). */
export function traeFugaz(
  antes: HumoStatus | undefined,
  llega: HumoStatus,
  ahora: number,
): boolean {
  const vistos = antes && new Set(antes.records.map((r) => r.id));
  return llega.records.some(
    (r) =>
      r.stars === 5 && (vistos ? !vistos.has(r.id) : Math.abs(ahora - r.at) < FUGAZ_RECIENTE_MS),
  );
}

/** Ya, o cuando se cierre el panel: con él abierto, la fugaz pasaría detrás. */
export function conElPanelCerrado(hacer: () => void): void {
  if (!humoStore.get().open) {
    hacer();
    return;
  }
  const dejar = humoStore.subscribe(() => {
    if (humoStore.get().open) return;
    dejar();
    hacer();
  });
}

/** La bitácora de la azotea (features/humo): llega al abrir la página y cada vez que se abre su panel. */
export function useHumo(transport: MessageTransport): void {
  useEffect(
    () =>
      transport.onMessage((msg) => {
        if (msg.type !== 'humoStatus') return;
        const antes = humoStore.get().status;
        humoStore.setStatus(msg);
        if (traeFugaz(antes, msg, Date.now())) conElPanelCerrado(pedirFugaz);
      }),
    [transport],
  );
}
