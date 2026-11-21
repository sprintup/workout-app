import assert from "node:assert/strict";
import { test } from "node:test";
import { checkWarmupExercise } from "../../src/interactors/workout/check-warmup-exercise";
import { increaseExerciseLoad, loadIncreasePrompt } from "../../src/interactors/workout/increase-exercise-load";
import { completeRound } from "../../src/interactors/workout/complete-round";
import { mainAssignments } from "../../src/entities/circuits";
import { addRoundExercise } from "../../src/interactors/circuits/add-round-exercise";
import { randomReplaceExercise } from "../../src/interactors/circuits/random-replace-exercise";
import { circuitTargetMuscles, targetBodyPartsForDay } from "../../src/services/targeting";
import { createTestGateways } from "./fakes";

function firstTrainingDay(gateways: ReturnType<typeof createTestGateways>) {
  const dayId = (["monday", "tuesday", "wednesday", "thursday", "friday"] as const).find(
    (id) => !gateways.week.day(id).rest,
  )!;
  return { dayId, day: gateways.week.day(dayId) };
}

test("checking off the last warm-up exercise starts the workout timer", () => {
  const gateways = createTestGateways();
  const { dayId, day } = firstTrainingDay(gateways);
  const warmupIds = Object.keys(day.preChecklist);
  gateways.clock.set("2026-10-12T18:30:00.000Z");
  for (const warmupId of warmupIds)
    checkWarmupExercise(gateways, { dayId, warmupId, completed: true });

  assert.equal(day.timer.startedAt, "2026-10-12T18:30:00.000Z");
});

test("finishing all three rounds counts toward each exercise's load progression", () => {
  const gateways = createTestGateways();
  const { dayId, day } = firstTrainingDay(gateways);
  const exerciseId = day.circuits[0].first.exerciseId;
  for (const round of [0, 1, 2])
    completeRound(gateways, { dayId, circuitIndex: 0, round, completed: true });
  assert.equal(gateways.exercises.stats(exerciseId).loadProgressCount, 1);

  completeRound(gateways, { dayId, circuitIndex: 0, round: 2, completed: false });
  assert.equal(gateways.exercises.stats(exerciseId).loadProgressCount, 0);
});

test("raising the load suggests five more and restarts the progression", () => {
  const gateways = createTestGateways();
  const { day } = firstTrainingDay(gateways);
  const exerciseId = day.circuits[0].first.exerciseId;
  const stats = gateways.exercises.stats(exerciseId);
  stats.weight = "20";
  stats.loadProgressCount = 4;

  assert.equal(loadIncreasePrompt(gateways, { exerciseId })?.suggestion, "25");
  const same = increaseExerciseLoad(gateways, { exerciseId, requestedLoad: "20" });
  assert.equal(same.toast?.tone, "error");

  increaseExerciseLoad(gateways, { exerciseId, requestedLoad: "25" });
  assert.equal(stats.weight, "25");
  assert.equal(stats.loadProgressCount, 0);
});

test("+ adds an exercise for the circuit's own target muscles", () => {
  for (const seed of [1, 7, 45, 99]) {
    const gateways = createTestGateways({ seed });
    for (const dayId of ["monday", "tuesday", "wednesday", "thursday", "friday"] as const) {
      const day = gateways.week.day(dayId);
      if (day.rest) continue;
      day.circuits.forEach((circuit, circuitIndex) => {
        if (mainAssignments(circuit).length >= 4) return;
        const muscles = circuitTargetMuscles(dayId, circuit);
        const result = addRoundExercise(gateways, { dayId, circuitIndex });
        if (result.toast?.tone === "error" || !muscles.length) return;
        const added = mainAssignments(day.circuits[circuitIndex]).at(-1)!;
        const parts = gateways.exercises.find(added.exerciseId)!.body_parts;
        assert.ok(
          parts.some((part) => muscles.includes(part)),
          `${dayId} circuit ${circuitIndex + 1} (${muscles.join(", ")}) got ${parts.join(", ")}`,
        );
      });
    }
  }
});

test("generated weeks only use exercises for the day's target muscles", () => {
  for (const seed of [1, 7, 23, 45, 99]) {
    const gateways = createTestGateways({ seed });
    for (const [dayId, day] of Object.entries(gateways.week.current().days)) {
      if (day.rest) continue;
      const targets = targetBodyPartsForDay(dayId as never);
      for (const circuit of day.circuits)
        for (const assignment of mainAssignments(circuit)) {
          const exercise = gateways.exercises.find(assignment.exerciseId)!;
          assert.ok(
            exercise.body_parts.some((part) => targets.includes(part)),
            `${dayId}: ${exercise.name} works none of ${targets.join(", ")}`,
          );
        }
    }
  }
});

test("shuffle stays on the circuit's muscles even after every exercise has been done", () => {
  const gateways = createTestGateways({ seed: 7 });
  for (const exercise of gateways.exercises.all())
    gateways.exercises.stats(exercise.id).chosenCount = 3;
  const { dayId, day } = firstTrainingDay(gateways);
  day.circuits.forEach((circuit, circuitIndex) => {
    for (let attempt = 0; attempt < 5; attempt++) {
      const muscles = circuitTargetMuscles(dayId, day.circuits[circuitIndex]);
      const picked = randomReplaceExercise(gateways, { dayId, circuitIndex, position: "second" }).value;
      if (!picked) continue;
      assert.ok(
        picked.body_parts.some((part) => muscles.includes(part)),
        `${picked.name} works none of ${muscles.join(", ")}`,
      );
    }
  });
});
