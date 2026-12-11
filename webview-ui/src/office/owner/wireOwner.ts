import { ELEVATOR_LEAVE_FAILSAFE_MS, OWNER_LEAVE_FAILSAFE_MS } from '../../constants.js';
import { setBeforeLeave } from '../../offices.js';
import type { OfficeState } from '../engine/officeState.js';

/**
 * Changing floor (or building) waits for the owner and the pets to walk out (office/owner, office/pets): the
 * elevator asks here before the
 * page goes. The page goes anyway after a moment, so a hidden tab (no frames running) never gets stuck.
 */
export function wireOwnerLeave(getOfficeState: () => OfficeState): void {
  setBeforeLeave((go, toFloor) => {
    let went = false;
    const once = () => {
      if (went) return;
      went = true;
      go();
    };
    // No frames run in a hidden tab: nobody would walk anywhere
    if (document.hidden) {
      once();
      return;
    }
    const os = getOfficeState();
    // A ride in the elevator (office/elevator) takes longer than a fade by the corner
    const byElevator = os.elevatorLeavingTo(toFloor);
    window.setTimeout(once, byElevator ? ELEVATOR_LEAVE_FAILSAFE_MS : OWNER_LEAVE_FAILSAFE_MS);
    // The owner and the pets (office/pets) leave together: the page goes when both are out
    let waiting = 2;
    const oneOut = () => {
      waiting -= 1;
      if (waiting === 0) once();
    };
    os.ownerLeave(oneOut);
    os.petsLeave(oneOut);
  });
}
