import {
  cooldownTimesPerWeekLabel,
  normalizeCooldownTimesPerWeek,
} from "../../entities/routines";
import type { Gateways } from "../../gateways/gateways";
import { changed, unchanged, type InteractorResult } from "../interactor";

// As a user
// When I schedule an auxiliary exercise a number of times a week
// Then it shows every day with how many are left this week, until I have
//   checked it off that many times; New week starts the count over
export function setCooldownTimesPerWeek(
  gateways: Gateways,
  input: { cooldownId: string; timesPerWeek: string | number },
): InteractorResult {
  const exercise = gateways.routines
    .cooldowns()
    .find((item) => item.id === input.cooldownId);
  const timesPerWeek = normalizeCooldownTimesPerWeek(input.timesPerWeek);
  if (!exercise || !timesPerWeek) return unchanged();
  exercise.timesPerWeek = timesPerWeek;
  return changed({
    toast: `${exercise.label}: ${cooldownTimesPerWeekLabel(timesPerWeek).toLowerCase()}.`,
  });
}
