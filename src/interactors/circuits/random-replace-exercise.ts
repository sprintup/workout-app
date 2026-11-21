import type { Gateways } from "../../gateways/gateways";
import { assignmentFor } from "../../services/circuit-editing";
import {
  defaultReplacementQuery,
  replacementOptions,
  weightedRandomExercise,
} from "../../services/replacement";
import type { AssignmentContext, Exercise } from "../../types";
import { failed, unchanged, type InteractorResult } from "../interactor";
import { replaceExercise } from "./replace-exercise";

// As a user
// When I press the shuffle button on an exercise
// Then a random replacement that works the circuit's own target muscles
//   takes its place, favoring exercises I haven't done yet and higher
//   effectiveness; it never leaves the circuit's muscles
export function randomReplaceExercise(
  gateways: Gateways,
  input: AssignmentContext,
): InteractorResult<Exercise> {
  const assignment = assignmentFor(input);
  if (!assignment || assignment.locked) return unchanged();
  const target = { ...input, mode: "replace" as const };
  const eligible: Exercise[] = replacementOptions(
    defaultReplacementQuery(target),
  ).map((option) => option.exercise);
  const neverDone = eligible.filter(
    (exercise) => gateways.exercises.stats(exercise.id).chosenCount === 0,
  );
  const candidates = neverDone.length ? neverDone : eligible;
  if (!candidates.length) {
    return failed(
      "No unused replacement for this circuit's target muscles is available.",
    );
  }
  const selected = weightedRandomExercise(candidates);
  const result = replaceExercise(gateways, {
    target,
    exerciseId: selected.id,
    showAll: false,
  });
  return { ...result, value: selected };
}
