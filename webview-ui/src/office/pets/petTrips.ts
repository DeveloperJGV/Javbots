import {
  ELEVATOR_STEP_SEC,
  ELEVATOR_WAIT_MAX_SEC,
  OWNER_COVER_WAIT_SEC,
  PET_ARRIVE_FIRST_DELAY_SEC,
  PET_ARRIVE_STAGGER_SEC,
  PET_DOOR_WAIT_MAX_SEC,
  PET_ENTER_MAX_TILES,
  PET_ENTER_MIN_TILES,
  PET_GREET_FOLLOW_SEC,
  PET_HURRY_MULT,
  PET_LEAVE_MAX_SEC,
  PET_TRIP_FADE_SEC,
  PET_WANDER_PAUSE_MAX_SEC,
  PET_WANDER_PAUSE_MIN_SEC,
} from '../../constants.js';
import { cabinPoint, type ElevatorCar } from '../elevator/elevatorCar.js';
import { movePetAlongPath, updateIdleAnimation, updateWalkAnimation } from '../engine/petEntity.js';
import { findPath } from '../layout/tileMap.js';
import { ownerExitTile } from '../owner/ownerPresence.js';
import type { Character, OfficeLayout, Pet, TileType } from '../types.js';
import { Direction, PetState, TILE_SIZE } from '../types.js';

/**
 * The building's pets ride the elevator with the page (office/pets/README.md):
 * - Arriving on a floor, they wait out of sight by the elevator, come out one by one a moment after the owner,
 *   fade in and trot to him (or walk in a few tiles when he is not there); then they roam as always (petEntity.ts).
 * - Leaving for another floor, they run to the elevator, wait at the door facing it until the owner steps in, and
 *   fade out with him. The page changes floor once every pet is gone.
 * With an elevator piece on the floor (office/elevator) there is no fade: they come with the owner in the cabin and
 * step out once he did, and leaving they step in behind him before the doors close.
 * Only the choreography lives here: the free roaming is still petEntity's FSM, untouched.
 */

interface Tile {
  col: number;
  row: number;
}

/** What a trip needs from the office each frame (the owner's world plus the owner himself). */
export interface PetTripWorld {
  layout: OfficeLayout;
  tileMap: TileType[][];
  blockedTiles: Set<string>;
  walkableTiles: Tile[];
  /** Whether a tile is hidden on screen (behind the elevator plate); absent = never. */
  covered?(tile: Tile): boolean;
  /** Whether `covered` can answer yet; absent = always. */
  coverReady?(): boolean;
  /** The owner's character on this floor, or null. */
  owner: Character | null;
  /** The floor's elevator, or null (then they fade by the door as before). */
  elevator?: ElevatorCar | null;
  /** Whether the owner is still in the cabin (arriving) or not in it yet (leaving). */
  ownerInCabin?: boolean;
}

export const PetTripPhase = {
  /** Out of sight by the elevator, waiting for its turn to come out. */
  WAIT: 'wait',
  /** Fading in at the elevator door. */
  FADE_IN: 'fadeIn',
  /** Running to the elevator: the page is changing floor. */
  LEAVE: 'leave',
  /** At the elevator door, facing it, waiting for the owner. */
  DOOR: 'door',
  /** Fading out at (or on the way to) the door. */
  FADE_OUT: 'fadeOut',
  /** Gone with the elevator: not drawn until the page changes (or in the cabin, behind its doors). */
  GONE: 'gone',
  /** Arriving in the cabin, behind the doors, until they open and the owner is out. */
  CABIN: 'cabin',
  /** Stepping out of the cabin, or into it. */
  STEP_OUT: 'stepOut',
  STEP_IN: 'stepIn',
} as const;
export type PetTripPhase = (typeof PetTripPhase)[keyof typeof PetTripPhase];

interface Trip {
  phase: PetTripPhase;
  /** Seconds into the phase (negative in WAIT: time left before coming out). */
  sec: number;
  /** Its place in the cabin. */
  slot?: number;
  /** Where a step in or out of the cabin starts and ends (world px). */
  from?: { x: number; y: number };
  to?: { x: number; y: number };
}

const holdId = (pet: Pet) => `pet:${pet.id}`;

/** A step between the door tile and the cabin: true once there. */
function stepAlong(pet: Pet, trip: Trip, dt: number): boolean {
  trip.sec += dt;
  const t = Math.min(1, trip.sec / ELEVATOR_STEP_SEC);
  const from = trip.from!;
  const to = trip.to!;
  pet.x = from.x + (to.x - from.x) * t;
  pet.y = from.y + (to.y - from.y) * t;
  pet.state = PetState.WALK;
  updateWalkAnimation(pet, dt);
  return t >= 1;
}

function randomRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function placeAt(pet: Pet, tile: Tile): void {
  pet.tileCol = tile.col;
  pet.tileRow = tile.row;
  pet.x = tile.col * TILE_SIZE + TILE_SIZE / 2;
  pet.y = tile.row * TILE_SIZE + TILE_SIZE / 2;
  pet.path = [];
  pet.moveProgress = 0;
}

function settle(pet: Pet): void {
  pet.state = PetState.IDLE;
  pet.followTargetId = null;
  pet.frame = 0;
  pet.frameTimer = 0;
  pet.wanderTimer = randomRange(PET_WANDER_PAUSE_MIN_SEC, PET_WANDER_PAUSE_MAX_SEC);
}

/** Whether the owner is on the floor and not on his way out of sight. */
function ownerHere(world: PetTripWorld): boolean {
  const owner = world.owner;
  return owner !== null && owner.matrixEffect !== 'despawn';
}

export class PetTrips {
  private trips = new Map<string, Trip>();
  /** The page may not know yet where the elevator plate is: the pets wait for it, briefly (like the owner). */
  private coverWaitSec = 0;
  private ready = false;
  private leaveDone: Array<() => void> = [];
  /**
   * The door of the trip under way, picked once so every pet uses the same one: with no elevator piece it is the
   * first tile the page's controls leave in view, which moves when the view does (fit to window, zoom).
   */
  private door: Tile | null | undefined;

  private doorOf(world: PetTripWorld): Tile | null {
    if (this.door === undefined) this.door = ownerExitTile(world);
    return this.door;
  }

  /** The phase of a pet's trip, or null when it roams freely. */
  phaseOf(petId: string): PetTripPhase | null {
    return this.trips.get(petId)?.phase ?? null;
  }

  /** These pets came with the page: they hide by the elevator (or ride in its cabin) and come out one by one. */
  arrive(pets: readonly Pet[]): void {
    this.door = undefined;
    pets.forEach((pet, i) => {
      this.trips.set(pet.id, {
        phase: PetTripPhase.WAIT,
        sec: -(PET_ARRIVE_FIRST_DELAY_SEC + i * PET_ARRIVE_STAGGER_SEC),
        slot: i + 1,
      });
      pet.alpha = 0;
      pet.path = [];
      pet.moveProgress = 0;
      settle(pet);
    });
  }

  /**
   * The page is about to show another floor: every pet runs to the elevator and `done` runs once all are gone
   * (right away without pets). A pet still waiting to come out simply stays out of sight.
   */
  leave(pets: readonly Pet[], done: () => void): void {
    this.leaveDone.push(done);
    this.door = undefined;
    for (const pet of pets) {
      const trip = this.trips.get(pet.id);
      if (trip?.phase === PetTripPhase.GONE || trip?.phase === PetTripPhase.LEAVE) continue;
      if (trip?.phase === PetTripPhase.DOOR || trip?.phase === PetTripPhase.FADE_OUT) continue;
      if (trip?.phase === PetTripPhase.STEP_IN) continue;
      if (trip?.phase === PetTripPhase.CABIN) {
        // Never got out: it rides back
        trip.phase = PetTripPhase.GONE;
        continue;
      }
      if (!trip || trip.phase !== PetTripPhase.WAIT) {
        const slot = pets.indexOf(pet) + 1;
        this.trips.set(pet.id, { phase: PetTripPhase.LEAVE, sec: -1, slot });
        pet.followTargetId = null;
        continue;
      }
      this.trips.set(pet.id, { phase: PetTripPhase.GONE, sec: 0 });
      pet.alpha = 0;
    }
    this.checkDone(pets);
  }

  /** Once a frame, before the pets move. */
  tick(dt: number, world: PetTripWorld): void {
    if (this.ready) return;
    if (world.coverReady && !world.coverReady() && this.coverWaitSec < OWNER_COVER_WAIT_SEC) {
      this.coverWaitSec += dt;
      return;
    }
    this.ready = true;
  }

  /** One frame of a pet's trip. False when it has none: its own FSM runs instead. */
  update(pet: Pet, dt: number, world: PetTripWorld): boolean {
    const trip = this.trips.get(pet.id);
    if (!trip) return false;
    switch (trip.phase) {
      case PetTripPhase.WAIT: {
        if (!this.ready) return true;
        const car = world.elevator;
        if (car) {
          // It rides in the cabin, behind the doors, until they open and the owner is out
          const at = cabinPoint(car.spot, trip.slot ?? 1);
          pet.x = at.x;
          pet.y = at.y;
          pet.dir = Direction.DOWN;
          pet.alpha = undefined;
          car.hold(holdId(pet));
          trip.phase = PetTripPhase.CABIN;
          trip.sec = -((trip.slot ?? 1) - 1) * PET_ARRIVE_STAGGER_SEC;
          return true;
        }
        trip.sec += dt;
        if (trip.sec < 0) return true;
        const door = this.doorOf(world);
        if (!door) {
          // Nowhere to come out: it is simply here
          this.trips.delete(pet.id);
          pet.alpha = undefined;
          return false;
        }
        placeAt(pet, door);
        pet.dir = Direction.DOWN;
        // The part of this frame past its turn already counts toward the fade
        trip.phase = PetTripPhase.FADE_IN;
        pet.alpha = Math.min(1, trip.sec / PET_TRIP_FADE_SEC);
        return true;
      }
      case PetTripPhase.CABIN: {
        updateIdleAnimation(pet, dt);
        const car = world.elevator;
        const door = this.doorOf(world);
        if (!car || !door) {
          trip.phase = PetTripPhase.WAIT;
          trip.sec = 0;
          return true;
        }
        if (!car.isOpen() || world.ownerInCabin) return true;
        trip.sec += dt;
        if (trip.sec < 0) return true;
        trip.phase = PetTripPhase.STEP_OUT;
        trip.sec = 0;
        trip.from = { x: pet.x, y: pet.y };
        trip.to = {
          x: door.col * TILE_SIZE + TILE_SIZE / 2,
          y: door.row * TILE_SIZE + TILE_SIZE / 2,
        };
        pet.dir = Direction.DOWN;
        return true;
      }
      case PetTripPhase.STEP_OUT: {
        if (!stepAlong(pet, trip, dt)) return true;
        const door = this.doorOf(world)!;
        placeAt(pet, door);
        world.elevator?.release(holdId(pet));
        this.trips.delete(pet.id);
        this.comeIn(pet, world);
        return true;
      }
      case PetTripPhase.STEP_IN: {
        if (!stepAlong(pet, trip, dt)) return true;
        pet.state = PetState.IDLE;
        pet.dir = Direction.DOWN;
        world.elevator?.release(holdId(pet));
        trip.phase = PetTripPhase.GONE;
        return true;
      }
      case PetTripPhase.FADE_IN: {
        trip.sec += dt;
        updateIdleAnimation(pet, dt);
        if (trip.sec < PET_TRIP_FADE_SEC) {
          pet.alpha = trip.sec / PET_TRIP_FADE_SEC;
          return true;
        }
        pet.alpha = undefined;
        this.trips.delete(pet.id);
        this.comeIn(pet, world);
        return true;
      }
      case PetTripPhase.LEAVE: {
        if (trip.sec < 0) {
          trip.sec = 0;
          this.headForDoor(pet, world);
        }
        trip.sec += dt;
        const maxSec = world.elevator ? ELEVATOR_WAIT_MAX_SEC : PET_LEAVE_MAX_SEC;
        if (pet.path.length > 0 && trip.sec < maxSec) {
          updateWalkAnimation(pet, dt);
          movePetAlongPath(pet, dt, PET_HURRY_MULT);
          return true;
        }
        if (pet.path.length === 0 && pet.moveProgress === 0) {
          // At the door: it faces the elevator and waits for the owner
          pet.state = PetState.IDLE;
          pet.dir = Direction.UP;
          trip.phase = PetTripPhase.DOOR;
        } else {
          trip.phase = PetTripPhase.FADE_OUT;
        }
        trip.sec = 0;
        return true;
      }
      case PetTripPhase.DOOR: {
        trip.sec += dt;
        updateIdleAnimation(pet, dt);
        const car = world.elevator;
        if (car) {
          // Calls the elevator and steps in behind the owner once the doors are open
          car.hold(holdId(pet));
          const ownerFirst = ownerHere(world) && !world.ownerInCabin;
          if (trip.sec < ELEVATOR_WAIT_MAX_SEC && (!car.isOpen() || ownerFirst)) return true;
          if (car.isOpen()) {
            trip.phase = PetTripPhase.STEP_IN;
            trip.sec = 0;
            trip.from = { x: pet.x, y: pet.y };
            trip.to = cabinPoint(car.spot, trip.slot ?? 1);
            pet.dir = Direction.UP;
            return true;
          }
          car.release(holdId(pet));
        }
        if (ownerHere(world) && trip.sec < PET_DOOR_WAIT_MAX_SEC) return true;
        trip.phase = PetTripPhase.FADE_OUT;
        trip.sec = 0;
        return true;
      }
      case PetTripPhase.FADE_OUT: {
        trip.sec += dt;
        pet.alpha = Math.max(0, 1 - trip.sec / PET_TRIP_FADE_SEC);
        if (trip.sec >= PET_TRIP_FADE_SEC) {
          trip.phase = PetTripPhase.GONE;
          pet.alpha = 0;
        }
        return true;
      }
      case PetTripPhase.GONE:
        return true;
    }
  }

  /** After every pet moved this frame: a pending leave finishes once all of them are gone. */
  checkDone(pets: readonly Pet[]): void {
    if (this.leaveDone.length === 0) return;
    if (pets.some((p) => this.trips.get(p.id)?.phase !== PetTripPhase.GONE)) return;
    for (const done of this.leaveDone.splice(0)) done();
  }

  /** Just out of the elevator: to the owner when he is here, else a few tiles in. */
  private comeIn(pet: Pet, world: PetTripWorld): void {
    settle(pet);
    if (ownerHere(world)) {
      pet.state = PetState.FOLLOW;
      pet.followTargetId = world.owner!.id;
      pet.followDuration = 0;
      pet.followRecalcTimer = 0;
      pet.followDurationLimit = PET_GREET_FOLLOW_SEC;
      return;
    }
    const covered = world.covered;
    const options = world.walkableTiles.filter((t) => {
      const d = Math.abs(t.col - pet.tileCol) + Math.abs(t.row - pet.tileRow);
      return d >= PET_ENTER_MIN_TILES && d <= PET_ENTER_MAX_TILES && !(covered && covered(t));
    });
    const to = options[Math.floor(Math.random() * options.length)];
    if (!to) return;
    const path = findPath(
      pet.tileCol,
      pet.tileRow,
      to.col,
      to.row,
      world.tileMap,
      world.blockedTiles,
    );
    if (path.length === 0) return;
    pet.state = PetState.WALK;
    pet.path = path;
    pet.moveProgress = 0;
  }

  /** Starts the run to the elevator door, finishing the step under way first. */
  private headForDoor(pet: Pet, world: PetTripWorld): void {
    const door = this.doorOf(world);
    const midStep = pet.path.length > 0 && pet.moveProgress > 0;
    const from = midStep ? pet.path[0] : { col: pet.tileCol, row: pet.tileRow };
    const path =
      door && (from.col !== door.col || from.row !== door.row)
        ? findPath(from.col, from.row, door.col, door.row, world.tileMap, world.blockedTiles)
        : [];
    pet.path = midStep ? [from, ...path] : path;
    if (!midStep) pet.moveProgress = 0;
    pet.state = pet.path.length > 0 ? PetState.WALK : PetState.IDLE;
  }
}
