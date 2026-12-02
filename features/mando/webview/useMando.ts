import { useEffect } from 'react';

import type { MessageTransport } from '../../../core/src/transport.js';
import { mandoStore } from './mandoStore.js';

/** The HQ floor (features/mando), fed from the server into mandoStore: the guide's name, sent when the page opens. */
export function useMando(transport: MessageTransport): void {
  useEffect(
    () =>
      transport.onMessage((msg) => {
        if (msg.type === 'mandoStatus') mandoStore.setStatus(msg);
      }),
    [transport],
  );
}
