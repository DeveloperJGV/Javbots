import { useEffect, useState } from 'react';

import { Checkbox } from '../../../webview-ui/src/components/ui/Checkbox.js';
import { GROUND_FLOOR_LABEL } from '../../../webview-ui/src/constants.js';
import { officesStore } from '../../../webview-ui/src/offices.js';
import { PLAYER_FLOORS_PATH } from './constants.js';
import { musicStore } from './musicStore.js';
import { isPlayerShown } from './playerFloors.js';

interface PlayerFloor {
  floor: string;
  /** Empty for the ground floor: the page names it. */
  label: string;
}

/** Settings → Música: one checkbox per floor of this building that has a music player in its layout. */
export function PlayerFloorsSettings({ token }: { token: string }) {
  const [floors, setFloors] = useState<PlayerFloor[]>([]);
  const office = officesStore.get().current;
  useEffect(() => {
    const query = new URLSearchParams({ token, office });
    let gone = false;
    fetch(`${PLAYER_FLOORS_PATH}?${query}`)
      .then((r) => (r.ok ? (r.json() as Promise<{ floors: PlayerFloor[] }>) : null))
      .then((body) => {
        if (body && !gone) setFloors(body.floors);
      })
      .catch(() => {
        // no server to ask (VS Code): no checkboxes
      });
    return () => {
      gone = true;
    };
  }, [token, office]);

  return floors.map(({ floor, label }) => (
    <Checkbox
      key={floor}
      label={`Rocola en ${label || GROUND_FLOOR_LABEL}`}
      checked={isPlayerShown(office, floor)}
      onChange={() => musicStore.setPlayerShown(office, floor, !isPlayerShown(office, floor))}
    />
  ));
}
