import { normalizeSetType } from "../entities/set-types";
import { gateways } from "../gateways/registry";
import { mainAssignments } from "../entities/circuits";
import { assignmentRepBasis, assignmentReps } from "./reps";


export function favoriteSignature(circuit) {
  return mainAssignments(circuit)
    .map(
      (assignment) =>
        `${assignment.exerciseId}:${assignmentReps(assignment)}:${assignmentRepBasis(assignment)}`,
    )
    .join("|");
}


/**
 * Favorites saved from any circuit of the day's cycle, the one completed
 * longest ago first and the most recently completed last; ones never
 * completed come first, in the order they were saved.
 */
export function favoritesForDay(dayId) {
  const cycleId = gateways.week.current().days[dayId]?.cycleId;
  const favorites = gateways.favorites
    .all()
    .filter((favorite) => favorite.cycleId === cycleId);
  const completedAt = (favorite) =>
    favorite.lastCompletedAt ? Date.parse(favorite.lastCompletedAt) || 0 : 0;
  // Array.prototype.sort is stable, so ties keep their saved order.
  return favorites.sort((a, b) => completedAt(a) - completedAt(b));
}


/**
 * Saves the circuit's exercise set types to every favorite of the day's cycle
 * that the circuit matches, and returns the names of the favorites changed.
 */
export function saveSetTypesToFavorites(dayId, circuit): string[] {
  const signature = favoriteSignature(circuit);
  const matching = new Set(
    favoritesForDay(dayId)
      .filter((favorite) => favorite.signature === signature)
      .map((favorite) => favorite.id),
  );
  if (!matching.size) return [];
  const assignments = mainAssignments(circuit);
  const names: string[] = [];
  gateways.favorites.replaceAll(
    gateways.favorites.all().map((favorite) => {
      if (!matching.has(favorite.id)) return favorite;
      names.push(favorite.name);
      return {
        ...favorite,
        assignments: favorite.assignments.map((saved, index) => {
          const { setType: _previous, ...rest } = saved;
          const setType = normalizeSetType(assignments[index]?.setType);
          return setType === "straight" ? rest : { ...rest, setType };
        }),
      };
    }),
  );
  return names;
}


/**
 * Records (or, when a finished circuit is reopened, undoes) a completion on
 * every favorite of the day's cycle that this circuit matches.
 */
export function recordFavoriteCompletion(dayId, circuit, completed: boolean) {
  const signature = favoriteSignature(circuit);
  const matching = new Set(
    favoritesForDay(dayId)
      .filter((favorite) => favorite.signature === signature)
      .map((favorite) => favorite.id),
  );
  if (!matching.size) return;
  const now = gateways.clock.nowIso();
  gateways.favorites.replaceAll(
    gateways.favorites.all().map((favorite) => {
      if (!matching.has(favorite.id)) return favorite;
      if (completed)
        return {
          ...favorite,
          previousCompletedAt: favorite.lastCompletedAt ?? null,
          lastCompletedAt: now,
        };
      return {
        ...favorite,
        lastCompletedAt: favorite.previousCompletedAt ?? null,
        previousCompletedAt: null,
      };
    }),
  );
}


/** The day's favorite whose exercises and reps match this circuit, if any. */
export function appliedFavorite(dayId, circuit) {
  if (!circuit) return null;
  const signature = favoriteSignature(circuit);
  return (
    favoritesForDay(dayId).find(
      (favorite) => favorite.signature === signature,
    ) || null
  );
}


/**
 * True when the circuit matches the favorite's exercises and reps but has a
 * different warm-up set or exercise set types, so starring it again resaves
 * them.
 */
export function favoriteNeedsUpdate(favorite, circuit) {
  if (!favorite || !circuit) return false;
  const circuitAssignments = mainAssignments(circuit);
  return (
    (favorite.warmup?.exerciseId ?? null) !==
      (circuit.optionalActivator?.exerciseId ?? null) ||
    favorite.assignments.some(
      (assignment, index) =>
        normalizeSetType(assignment.setType) !==
        normalizeSetType(circuitAssignments[index]?.setType),
    )
  );
}


export function isFavoriteCircuit(dayId, circuit) {
  return Boolean(appliedFavorite(dayId, circuit));
}


export function favoriteUnavailableReason(favorite, target) {
  const assignments = favorite.assignments;
  const ids = assignments.map((assignment) => assignment.exerciseId);
  if (ids.some((id) => !gateways.exercises.has(id)))
    return "An exercise is no longer in the library";
  if (ids.some((id) => gateways.exercises.isHidden(id) || gateways.exercises.isDeleted(id)))
    return "Contains a hidden or deleted exercise";
  return "";
}
