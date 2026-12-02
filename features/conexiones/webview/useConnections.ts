import { useEffect, useSyncExternalStore } from 'react';

import type { MessageTransport } from '../../../core/src/transport.js';
import { mandoStore } from '../../mando/webview/mandoStore.js';
import { type ConnectionsState, connectionsStore } from './connectionsStore.js';

/**
 * The connections board (features/conexiones), fed from the server into connectionsStore. The other office's state
 * also goes to the HQ's store, where its floor and panel read it.
 */
export function useConnections(transport: MessageTransport): ConnectionsState {
  useEffect(
    () =>
      transport.onMessage((msg) => {
        if (msg.type !== 'connectionsStatus') return;
        connectionsStore.setConnections(msg.connections, msg.tablero);
        if (msg.tablero) mandoStore.setOtraOficina(msg.tablero.otraOficina);
      }),
    [transport],
  );
  return useSyncExternalStore(connectionsStore.subscribe, connectionsStore.get);
}
