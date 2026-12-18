import { useEffect } from 'react';

import type { MessageTransport } from '../../../core/src/transport.js';
import { isaacDisfraces } from '../../../webview-ui/src/office/isaac/isaacVestido.js';
import { officeToken } from '../../../webview-ui/src/officeToken.js';
import { leerCortinillas } from './cortinillasCatalogo.js';
import { estudioStore } from './estudioStore.js';

/**
 * The video studio (features/estudio), fed from the server into estudioStore. Called by App from the start: the
 * room's furniture needs the status before the panel is ever opened.
 *
 * Every status that arrives (the first one and each refresh) also reads the catalog's curtains for Isaac's wardrobe:
 * his daily costume rotates through the game families that already have curtains there.
 */
export function useEstudio(transport: MessageTransport): void {
  useEffect(() => {
    estudioStore.setSender((msg) => transport.send(msg));
    let vivo = true;
    const off = transport.onMessage((msg) => {
      if (msg.type !== 'estudioStatus') return;
      estudioStore.setStatus(msg);
      void leerCortinillas(officeToken()).then((nombres) => {
        if (vivo && nombres) isaacDisfraces.setCortinillas(nombres);
      });
    });
    return () => {
      vivo = false;
      off();
      estudioStore.setSender(undefined);
    };
  }, [transport]);
}
