import { useEffect } from 'react';

import type { MessageTransport } from '../../../core/src/transport.js';
import { mandoStore } from './mandoStore.js';
import { seguirMensaje } from './personajes/agentesOficina.js';

/** The HQ floor (features/mando), fed from the server into mandoStore: the guide's name, sent when the page opens, and this office's agents (for the guide's helpers). */
export function useMando(transport: MessageTransport): void {
  useEffect(
    () =>
      transport.onMessage((msg) => {
        if (msg.type === 'mandoStatus') mandoStore.setStatus(msg);
        // The HQ's helpers follow this office's agents, which the page only keeps on the ground floor
        else seguirMensaje(msg);
      }),
    [transport],
  );
}
