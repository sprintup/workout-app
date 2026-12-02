// Favorite circuit names: just the exercises, each shortened so the whole
// list fits on one title line.

const TITLE_LENGTH = 48;
const MIN_NAME_LENGTH = 12;

function shorten(name: string, limit: number): string {
  const text = String(name || "").trim();
  if (text.length <= limit) return text;
  const cut = text.slice(0, limit - 1);
  const atWord = cut.replace(/\s+\S*$/, "");
  return `${(atWord.length >= limit / 2 ? atWord : cut).trimEnd()}…`;
}

export function favoriteNameFromExercises(names: string[]): string {
  const list = names.filter(Boolean);
  if (!list.length) return "Favorite circuit";
  const limit = Math.max(MIN_NAME_LENGTH, Math.floor(TITLE_LENGTH / list.length));
  return list.map((name) => shorten(name, limit)).join(" + ");
}

/**
 * Names saved before favorites were named after their exercises looked like
 * "Push Circuit 2 — Bench press + Fly". Those become the exercise list; a
 * name the user typed after the prefix keeps that text.
 */
export function migrateFavoriteName(name: string, exerciseNames: string[]): string {
  const match = /^.+? Circuit \d+ — (.+)$/.exec(String(name || ""));
  if (!match) return name;
  const rest = match[1].trim();
  return rest === exerciseNames.slice(0, 2).join(" + ")
    ? favoriteNameFromExercises(exerciseNames)
    : rest;
}
