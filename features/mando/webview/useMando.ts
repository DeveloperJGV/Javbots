import { useEffect } from 'react';

import type { MessageTransport } from '../../../core/src/transport.js';
import { mandoStore } from './mandoStore.js';
import { seguirMensaje } from './personajes/agentesOficina.js';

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
        if (msg.taller && JSON.stringify(msg.taller.aparatos) !== JSON.stringify(antes?.aparatos))
          office?.refreshFurniture();
      }),
    [transport, office],
  );
}
