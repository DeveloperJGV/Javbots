/**
 * Floors with a lock at their elevator button: a feature that guards a floor (features/mando, the HQ in the basement)
 * says here whether its lock is closed or open, and the elevator plate draws a padlock next to that button. Only
 * what's shown: going to the floor is still the floor's own business. Without an entry, no padlock.
 */

export type FloorLock = 'cerrado' | 'abierto';

let locks: Readonly<Record<string, FloorLock>> = {};
const listeners = new Set<() => void>();

export const floorLocksStore = {
  get: (): Readonly<Record<string, FloorLock>> => locks,
  subscribe(f: () => void): () => void {
    listeners.add(f);
    return () => listeners.delete(f);
  },
};

/** Sets (or, with null, takes away) the padlock of a floor's button. */
export function setFloorLock(floorId: string, lock: FloorLock | null): void {
  if ((locks[floorId] ?? null) === lock) return;
  const next = { ...locks };
  if (lock) next[floorId] = lock;
  else delete next[floorId];
  locks = next;
  for (const f of listeners) f();
}
