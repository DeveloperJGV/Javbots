import { useEffect } from 'react';

import type { MandoCandado } from '../../../core/src/messages.js';
import type { MessageTransport } from '../../../core/src/transport.js';
import { type FloorLock, setFloorLock } from '../../../webview-ui/src/floorLocks.js';
import { MANDO_PISO_ID } from './constants.js';
import { mandoStore } from './mandoStore.js';
import { seguirMensaje } from './personajes/agentesOficina.js';

/** The padlock at the HQ's elevator button: none until a code is set, then closed or open for this page. */
export function candadoDelPiso(candado: MandoCandado | undefined): FloorLock | null {
  if (!candado?.configurado) return null;
  return candado.abierto ? 'abierto' : 'cerrado';
}

/**
 * The HQ floor (features/mando), fed from the server into mandoStore: the guide's name, sent when the page opens, and
 * this office's agents (for the guide's helpers). When the workshop's devices change, the room's bench and shelf are
 * drawn again (`office.refreshFurniture`).
 */
export function useMando(transport: MessageTransport, office?: { refreshFurniture(): void }): void {
  useEffect(
    () =>
      transport.onMessage((msg) => {
        if (msg.type !== 'mandoStatus') {
          // The HQ's helpers follow this office's agents, which the page only keeps on the ground floor
          seguirMensaje(msg);
          return;
        }
        const antes = mandoStore.get().taller;
        mandoStore.setStatus(msg);
        if (msg.candado) setFloorLock(MANDO_PISO_ID, candadoDelPiso(msg.candado));
        if (msg.taller && JSON.stringify(msg.taller.aparatos) !== JSON.stringify(antes?.aparatos))
          office?.refreshFurniture();
      }),
    [transport, office],
  );
}
