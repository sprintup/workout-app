import { normalizeSetStep } from "../../entities/set-types";
import type { Gateways } from "../../gateways/gateways";
import { changed, unchanged, type InteractorResult } from "../interactor";

export interface SetExerciseSetStepInput {
  exerciseId: string;
  value: string;
}

// As a user
// When I set how much an exercise's load changes between drop or pyramid sets
// Then that step is saved with the exercise and its set loads follow it
export function setExerciseSetStep(
  gateways: Gateways,
  input: SetExerciseSetStepInput,
): InteractorResult {
  // Leave a field being cleared or typed ("", "2.") alone until it is a number.
  if (!(Number(input.value) > 0)) return unchanged();
  const stats = gateways.exercises.stats(input.exerciseId);
  const setStep = normalizeSetStep(input.value);
  if (stats.setStep === setStep) return unchanged();
  stats.setStep = setStep;
  return changed();
}
