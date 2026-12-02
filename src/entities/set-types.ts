// Set types for a circuit's rounds: straight sets keep one load; drop sets
// start at the entered load and back off by a step each round; pyramid sets
// start at the entered load and add the step each round.

export type SetType = "straight" | "drop" | "pyramid";

export const SET_TYPES: { id: SetType; label: string; short: string }[] = [
  { id: "straight", label: "Straight sets", short: "Straight" },
  { id: "drop", label: "Drop sets", short: "Drop" },
  { id: "pyramid", label: "Pyramid sets", short: "Pyramid" },
];

export const DEFAULT_SET_STEP = 5;
export const MAX_SET_STEP = 500;

export function normalizeSetType(value): SetType {
  return value === "drop" || value === "pyramid" ? value : "straight";
}

export function setTypeLabel(value): string {
  const setType = normalizeSetType(value);
  return SET_TYPES.find((type) => type.id === setType)!.label;
}

/** A positive step in load units; anything else falls back to the default. */
export function normalizeSetStep(value): number {
  const numeric = Number(String(value ?? "").trim());
  if (!Number.isFinite(numeric) || numeric <= 0) return DEFAULT_SET_STEP;
  return Math.min(MAX_SET_STEP, Math.round(numeric * 100) / 100);
}

/** The number in a load field such as "45" or "42.5 lb", or null. */
export function parseLoad(value): number | null {
  const match = /-?\d+(?:\.\d+)?/.exec(String(value ?? ""));
  if (!match) return null;
  const numeric = Number(match[0]);
  return Number.isFinite(numeric) && numeric >= 0 ? numeric : null;
}

/**
 * The load for each round, or null when the load isn't a number. Drop sets
 * never go below zero.
 */
export function roundLoads(
  load,
  step,
  setType,
  rounds = 3,
): number[] | null {
  const start = parseLoad(load);
  if (start === null) return null;
  const type = normalizeSetType(setType);
  const amount = normalizeSetStep(step);
  const direction = type === "drop" ? -1 : type === "pyramid" ? 1 : 0;
  return Array.from({ length: rounds }, (_, round) =>
    Math.max(0, Math.round((start + direction * amount * round) * 100) / 100),
  );
}

/** The round being worked on: the first unchecked one, or null when all are done. */
export function currentRoundIndex(roundsCompleted: boolean[]): number | null {
  const index = roundsCompleted.findIndex((done) => !done);
  return index < 0 ? null : index;
}

export function formatLoad(value: number): string {
  return String(Math.round(value * 100) / 100);
}
