import type { VisitingPet } from '../../core/src/messages.js';

/** Longest pet id accepted (the page drops longer ones too: MAX_PET_ID_LENGTH). */
const MAX_ID_LENGTH = 128;
/** A building has a handful of pets; a bigger list is a broken file, not a pack of dogs. */
const MAX_VISITORS = 16;

/**
 * The building's pets as another floor sees them: the placed pets of the ground floor's layout, checked one by
 * one (a bad entry is skipped, not the whole list). Empty when the layout is missing or has none.
 */
export function visitingPetsFrom(groundLayout: unknown): VisitingPet[] {
  if (!groundLayout || typeof groundLayout !== 'object') return [];
  const pets = (groundLayout as { pets?: unknown }).pets;
  if (!Array.isArray(pets)) return [];
  const out: VisitingPet[] = [];
  const seen = new Set<string>();
  for (const p of pets) {
    if (!p || typeof p !== 'object') continue;
    const { id, petType } = p as { id?: unknown; petType?: unknown };
    if (typeof id !== 'string' || id.length === 0 || id.length > MAX_ID_LENGTH) continue;
    if (typeof petType !== 'number' || !Number.isInteger(petType) || petType < 0) continue;
    if (seen.has(id)) continue;
    seen.add(id);
    out.push({ id, petType });
    if (out.length >= MAX_VISITORS) break;
  }
  return out;
}
