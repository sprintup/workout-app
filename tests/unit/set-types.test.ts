import { replaceExercise } from "../../src/interactors/circuits/replace-exercise";
import { defaultReplacementQuery, replacementOptions } from "../../src/services/replacement";
import assert from "node:assert/strict";
import { test } from "node:test";
import { currentRoundIndex, normalizeSetStep, roundLoads } from "../../src/entities/set-types";
import { setAssignmentSetType } from "../../src/interactors/workout/set-assignment-set-type";
import { normalizeState } from "../../src/services/normalize-state";
import { setExerciseSetStep } from "../../src/interactors/workout/set-exercise-set-step";
import { createTestGateways } from "./fakes";

test("straight sets keep the load, drop sets back off and pyramid sets build up", () => {
  assert.deepEqual(roundLoads("50", 5, "straight"), [50, 50, 50]);
  assert.deepEqual(roundLoads("50", 5, "drop"), [50, 45, 40]);
  assert.deepEqual(roundLoads("42.5 lb", 2.5, "pyramid"), [42.5, 45, 47.5]);
});

test("drop sets stop at zero and a load that isn't a number has no set loads", () => {
  assert.deepEqual(roundLoads("8", 5, "drop"), [8, 3, 0]);
  assert.equal(roundLoads("blue band", 5, "drop"), null);
  assert.equal(roundLoads("", 5, "pyramid"), null);
});

test("the set being worked on is the first unchecked round", () => {
  assert.equal(currentRoundIndex([false, false, false]), 0);
  assert.equal(currentRoundIndex([true, false, false]), 1);
  assert.equal(currentRoundIndex([true, true, true]), null);
});

test("a step that isn't a positive number falls back to 5", () => {
  assert.equal(normalizeSetStep("2.5"), 2.5);
  assert.equal(normalizeSetStep("-3"), 5);
  assert.equal(normalizeSetStep("abc"), 5);
});

function trainingDay(gateways) {
  return (["monday", "tuesday", "wednesday"] as const).find(
    (id) => !gateways.week.day(id).rest,
  )!;
}

test("each exercise starts as straight sets and keeps its own set type and step through a reload", () => {
  const gateways = createTestGateways();
  const dayId = trainingDay(gateways);
  const circuit = () => gateways.week.day(dayId).circuits[0];
  assert.equal(circuit().first.setType, undefined);

  const exerciseId = circuit().first.exerciseId;
  const result = setAssignmentSetType(gateways, {
    dayId,
    circuitIndex: 0,
    position: "first",
    setType: "drop",
  });
  const name = gateways.exercises.find(exerciseId)!.name;
  assert.equal(result.toast?.message, `${name}: drop sets.`);
  assert.equal(circuit().second.setType, undefined, "only that exercise changes");
  assert.equal(gateways.exercises.stats(exerciseId).setStep, 5);
  setExerciseSetStep(gateways, { exerciseId, value: "10" });
  assert.equal(setExerciseSetStep(gateways, { exerciseId, value: "" }).changed, false);

  gateways.appState.restore(gateways.appState.snapshot());
  assert.equal(circuit().first.setType, "drop");
  assert.equal(circuit().second.setType, undefined);
  assert.equal(gateways.exercises.stats(exerciseId).setStep, 10);

  setAssignmentSetType(gateways, { dayId, circuitIndex: 0, position: "first", setType: "straight" });
  assert.equal("setType" in circuit().first, false);
});

test("the warm-up set has no set type", () => {
  const gateways = createTestGateways();
  const dayId = trainingDay(gateways);
  const result = setAssignmentSetType(gateways, {
    dayId,
    circuitIndex: 0,
    position: "optionalActivator",
    setType: "drop",
  });
  assert.equal(result.changed, false);
});

test("a set type saved on a whole circuit moves onto each of its exercises", () => {
  const gateways = createTestGateways();
  const dayId = trainingDay(gateways);
  const saved = gateways.appState.snapshot();
  (saved.week.days[dayId].circuits[0] as any).setType = "pyramid";
  const normalized = normalizeState(saved);
  const circuit = normalized.week.days[dayId].circuits[0];
  assert.equal((circuit as any).setType, undefined);
  assert.equal(circuit.first.setType, "pyramid");
  assert.equal(circuit.second.setType, "pyramid");
});

test("the warm-up set can be any exercise, not just a total-body one, and keeps it through a reload", () => {
  const gateways = createTestGateways();
  const dayId = trainingDay(gateways);
  const context = { dayId, circuitIndex: 0, position: "optionalActivator" as const, mode: "replace" as const };
  const choice = replacementOptions(defaultReplacementQuery(context))
    .map((option) => option.exercise)
    .find((exercise) => !exercise.total_body_activator);
  assert.ok(choice, "the warm-up picker should list exercises that aren't total-body");

  const result = replaceExercise(gateways, { target: context, exerciseId: choice!.id, showAll: false });
  assert.equal(result.changed, true);
  gateways.appState.restore(gateways.appState.snapshot());
  assert.equal(gateways.week.day(dayId).circuits[0].optionalActivator!.exerciseId, choice!.id);
});
