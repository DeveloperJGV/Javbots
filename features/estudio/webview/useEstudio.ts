import { useEffect } from 'react';

import type { MessageTransport } from '../../../core/src/transport.js';
import { estudioStore } from './estudioStore.js';

/**
 * The video studio (features/estudio), fed from the server into estudioStore. Called by App from the start: the
 * room's furniture needs the status before the panel is ever opened.
 */
export function useEstudio(transport: MessageTransport): void {
  useEffect(() => {
    estudioStore.setSender((msg) => transport.send(msg));
    const off = transport.onMessage((msg) => {
      if (msg.type === 'estudioStatus') estudioStore.setStatus(msg);
    });
    return () => {
      off();
      estudioStore.setSender(undefined);
    };
  }, [transport]);
}
