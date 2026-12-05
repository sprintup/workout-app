import { saveSetTypesToFavorites } from "../../services/favorites";
import { normalizeSetType, setTypeLabel } from "../../entities/set-types";
import type { Gateways } from "../../gateways/gateways";
import { assignmentFor } from "../../services/circuit-editing";
import type { AssignmentContext } from "../../types";
import { changed, unchanged, type InteractorResult } from "../interactor";

// As a user
// When I change an exercise in a circuit to straight, drop or pyramid sets
// Then its card shows the load for the set I'm on: drop sets start at the
//   entered load and back off by its step each round, pyramid sets start
//   there and add the step, and straight sets keep the one load; a favorite
//   the circuit matches saves the new set type too
export function setAssignmentSetType(
  gateways: Gateways,
  input: AssignmentContext & { setType: string },
): InteractorResult {
  if (input.position === "optionalActivator") return unchanged();
  const assignment = assignmentFor(input);
  if (!assignment) return unchanged();
  const setType = normalizeSetType(input.setType);
  if (normalizeSetType(assignment.setType) === setType) return unchanged();
  if (setType === "straight") delete assignment.setType;
  else assignment.setType = setType;
  const circuit = gateways.week.day(input.dayId).circuits[input.circuitIndex];
  const favorites = saveSetTypesToFavorites(input.dayId, circuit);
  const name = gateways.exercises.find(assignment.exerciseId)?.name || "Exercise";
  const saved = favorites.length
    ? ` Saved to favorite "${favorites.join('", "')}".`
    : "";
  return changed({
    refresh: ["all", "favorite-results"],
    toast: `${name}: ${setTypeLabel(setType).toLowerCase()}.${saved}`,
  });
}
