import { useEffect } from 'react';

import type { MessageTransport } from '../../../core/src/transport.js';
import { farmaciaStore } from './farmaciaStore.js';

/**
 * The pharmacy room (features/farmacia), fed from the server into farmaciaStore. Called by App from the start: the
 * room's furniture needs the status before the panel is ever opened.
 */
export function useFarmacia(transport: MessageTransport): void {
  useEffect(
    () =>
      transport.onMessage((msg) => {
        if (msg.type === 'farmaciaStatus') farmaciaStore.setStatus(msg);
      }),
    [transport],
  );
}
