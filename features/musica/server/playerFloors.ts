import { type FloorDef, GROUND_FLOOR, sortFloorsTopDown } from '../../../core/src/offices.js';
import { isPlayerType } from '../webview/playerFloors.js';

type Layout = Record<string, unknown> | null | undefined;

/** Whether a saved (or starting) layout has a music player in it. */
export function layoutHasPlayer(layout: Layout): boolean {
  const furniture = layout?.furniture;
  if (!Array.isArray(furniture)) return false;
  return furniture.some((f) => isPlayerType((f as { type?: string } | null)?.type));
}

/**
 * The floors of a building whose layout has a music player, top floor first. `floors` are the ones besides the ground
 * floor; `layoutOf` gives each floor's layout as it would be shown. The ground floor goes with no label (the page
 * names it).
 */
export function playerFloorsOf(
  floors: readonly FloorDef[],
  layoutOf: (floor: string) => Layout,
): Array<{ floor: string; label: string }> {
  const ground: FloorDef = { id: GROUND_FLOOR, level: 0, label: '' };
  return sortFloorsTopDown([ground, ...floors])
    .filter((f) => layoutHasPlayer(layoutOf(f.id)))
    .map((f) => ({ floor: f.id, label: f.label }));
}
