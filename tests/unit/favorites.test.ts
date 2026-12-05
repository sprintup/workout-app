import assert from "node:assert/strict";
import { test } from "node:test";
import { toggleFavoriteCircuit } from "../../src/interactors/favorites/toggle-favorite-circuit";
import { setAssignmentReps } from "../../src/interactors/workout/set-assignment-reps";
import { appliedFavorite, favoriteNeedsUpdate } from "../../src/services/favorites";
import { favoriteNameFromExercises, migrateFavoriteName } from "../../src/entities/favorites";
import { setAssignmentSetType } from "../../src/interactors/workout/set-assignment-set-type";
import { applyFavoriteCircuit } from "../../src/interactors/favorites/apply-favorite-circuit";
import { createTestGateways } from "./fakes";

test("a circuit names the favorite it matches, until its exercises or reps change", () => {
  const gateways = createTestGateways();
  const dayId = (["monday", "tuesday", "wednesday", "thursday", "friday"] as const).find(
    (id) => !gateways.week.day(id).rest && gateways.week.day(id).circuits.length,
  )!;
  const circuit = () => gateways.week.day(dayId).circuits[0];
  assert.equal(appliedFavorite(dayId, circuit()), null);

  toggleFavoriteCircuit(gateways, { dayId, circuitIndex: 0, name: "Leg burner" });
  assert.equal(appliedFavorite(dayId, circuit())?.name, "Leg burner");

  const first = circuit().first;
  setAssignmentReps(gateways, {
    dayId,
    circuitIndex: 0,
    position: "first",
    reps: String(Number(first.reps || 10) + 1),
  });
  assert.equal(appliedFavorite(dayId, circuit()), null);
});

function trainingDay(gateways) {
  return (["monday", "tuesday", "wednesday", "thursday", "friday"] as const).find(
    (id) => !gateways.week.day(id).rest && gateways.week.day(id).circuits.length,
  )!;
}

test("a new favorite is named after its exercises, each shortened to fit", () => {
  assert.equal(
    favoriteNameFromExercises(["Bench press", "Single-arm cable row with a very long name"]),
    "Bench press + Single-arm cable row…",
  );
  const gateways = createTestGateways();
  const dayId = trainingDay(gateways);
  toggleFavoriteCircuit(gateways, { dayId, circuitIndex: 0 });
  const [favorite] = gateways.favorites.all();
  assert.equal(favorite.name, favoriteNameFromExercises(favorite.exerciseNames));
  assert.doesNotMatch(favorite.name, /Circuit \d/);
});

test("names saved with the old 'Cycle Circuit N —' prefix lose it", () => {
  const names = ["Goblet squat", "Split squat", "Calf raise"];
  assert.equal(
    migrateFavoriteName("Legs Circuit 2 — Goblet squat + Split squat", names),
    "Goblet squat + Split squat + Calf raise",
  );
  assert.equal(migrateFavoriteName("Legs Circuit 2 — Leg burner", names), "Leg burner");
  assert.equal(migrateFavoriteName("Leg burner", names), "Leg burner");
});

test("a favorite saves the warm-up set and set types, and starring an older one resaves them", () => {
  const gateways = createTestGateways();
  const dayId = trainingDay(gateways);
  const circuit = gateways.week.day(dayId).circuits[0];
  setAssignmentSetType(gateways, { dayId, circuitIndex: 0, position: "second", setType: "pyramid" });
  toggleFavoriteCircuit(gateways, { dayId, circuitIndex: 0, name: "Leg burner" });
  let [favorite] = gateways.favorites.all();
  assert.equal(favorite.warmup?.exerciseId, circuit.optionalActivator!.exerciseId);
  assert.equal(favorite.assignments[1].setType, "pyramid");
  assert.equal(favorite.assignments[0].setType, undefined);

  // A favorite saved before warm-up sets and set types were part of favorites.
  delete favorite.warmup;
  delete favorite.assignments[1].setType;
  assert.equal(favoriteNeedsUpdate(favorite, circuit), true);
  const result = toggleFavoriteCircuit(gateways, { dayId, circuitIndex: 0 });
  assert.match(result.toast!.message, /updated/);
  [favorite] = gateways.favorites.all();
  assert.equal(gateways.favorites.all().length, 1);
  assert.equal(favorite.name, "Leg burner");
  assert.equal(favorite.warmup?.exerciseId, circuit.optionalActivator!.exerciseId);
  assert.equal(favorite.assignments[1].setType, "pyramid");

  // Now up to date, starring removes it as before.
  toggleFavoriteCircuit(gateways, { dayId, circuitIndex: 0 });
  assert.equal(gateways.favorites.all().length, 0);
});

test("applying a favorite brings its set types and warm-up set; one without a warm-up keeps the circuit's", () => {
  const gateways = createTestGateways();
  const dayId = trainingDay(gateways);
  const circuits = gateways.week.day(dayId).circuits;
  setAssignmentSetType(gateways, { dayId, circuitIndex: 0, position: "first", setType: "drop" });
  toggleFavoriteCircuit(gateways, { dayId, circuitIndex: 0, name: "Drop circuit" });
  const [favorite] = gateways.favorites.all();
  const savedWarmupId = circuits[0].optionalActivator!.exerciseId;

  const applied = applyFavoriteCircuit(gateways, {
    favoriteId: favorite.id,
    target: { dayId, circuitIndex: 1 },
  });
  assert.equal(applied.changed, true);
  assert.equal(circuits[1].first.setType, "drop");
  assert.equal(circuits[1].second.setType, undefined);
  assert.equal(circuits[1].optionalActivator!.exerciseId, savedWarmupId);

  const keptWarmupId = circuits[2].optionalActivator!.exerciseId;
  favorite.warmup = null;
  applyFavoriteCircuit(gateways, { favoriteId: favorite.id, target: { dayId, circuitIndex: 2 } });
  assert.equal(circuits[2].optionalActivator!.exerciseId, keptWarmupId);
});

test("changing a set type in a circuit that matches a favorite saves it to that favorite", () => {
  const gateways = createTestGateways();
  const dayId = trainingDay(gateways);
  toggleFavoriteCircuit(gateways, { dayId, circuitIndex: 0, name: "Leg burner" });

  const result = setAssignmentSetType(gateways, {
    dayId,
    circuitIndex: 0,
    position: "second",
    setType: "drop",
  });
  assert.match(result.toast!.message, /Saved to favorite "Leg burner"\./);
  let [favorite] = gateways.favorites.all();
  assert.equal(favorite.assignments[1].setType, "drop");
  assert.equal(favoriteNeedsUpdate(favorite, gateways.week.day(dayId).circuits[0]), false);

  setAssignmentSetType(gateways, { dayId, circuitIndex: 0, position: "second", setType: "straight" });
  [favorite] = gateways.favorites.all();
  assert.equal("setType" in favorite.assignments[1], false);
});

test("a favorite's warm-up set stays after a reload even when another circuit uses it", () => {
  const gateways = createTestGateways();
  const dayId = trainingDay(gateways);
  const circuits = () => gateways.week.day(dayId).circuits;
  toggleFavoriteCircuit(gateways, { dayId, circuitIndex: 0, name: "Warm start" });
  const warmupId = circuits()[0].optionalActivator!.exerciseId;
  applyFavoriteCircuit(gateways, {
    favoriteId: gateways.favorites.all()[0].id,
    target: { dayId, circuitIndex: 1 },
  });
  assert.equal(circuits()[1].optionalActivator!.exerciseId, warmupId);

  gateways.appState.restore(gateways.appState.snapshot());
  assert.equal(circuits()[0].optionalActivator!.exerciseId, warmupId);
  assert.equal(circuits()[1].optionalActivator!.exerciseId, warmupId);
});
