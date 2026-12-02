import { useEffect } from 'react';

import type { MessageTransport } from '../../../core/src/transport.js';
import { frascoStore } from './frascoStore.js';

/**
 * The date jar (features/frasco), fed from the server into frascoStore. Called by App from the start: the server
 * sends the status once when the page opens, and the jar and the countdown need it before the panel is ever opened.
 */
export function useFrasco(transport: MessageTransport): void {
  useEffect(
    () =>
      transport.onMessage((msg) => {
        if (msg.type === 'frascoStatus') frascoStore.setStatus(msg);
      }),
    [transport],
  );
}
