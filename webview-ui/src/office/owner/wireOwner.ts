import { OWNER_LEAVE_FAILSAFE_MS } from '../../constants.js';
import { setBeforeLeave } from '../../offices.js';
import type { OfficeState } from '../engine/officeState.js';

/**
 * Changing floor (or building) waits for the owner and the pets to walk out (office/owner, office/pets): the
 * elevator asks here before the
 * page goes. The page goes anyway after a moment, so a hidden tab (no frames running) never gets stuck.
 */
export function wireOwnerLeave(getOfficeState: () => OfficeState): void {
  setBeforeLeave((go) => {
    let went = false;
    const once = () => {
      if (went) return;
      went = true;
      go();
    };
    window.setTimeout(once, OWNER_LEAVE_FAILSAFE_MS);
    // The owner and the pets (office/pets) leave together: the page goes when both are out
    let waiting = 2;
    const oneOut = () => {
      waiting -= 1;
      if (waiting === 0) once();
    };
    const os = getOfficeState();
    os.ownerLeave(oneOut);
    os.petsLeave(oneOut);
  });
}
