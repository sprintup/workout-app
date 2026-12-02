import assert from "node:assert/strict";
import { test } from "node:test";
import { addCooldownExercise } from "../../src/interactors/routines/add-cooldown-exercise";
import { deleteCooldownExercise } from "../../src/interactors/routines/delete-cooldown-exercise";
import { renameCooldownExercise } from "../../src/interactors/routines/rename-cooldown-exercise";
import { setCooldownInterval } from "../../src/interactors/routines/set-cooldown-interval";
import { setCooldownTimesPerWeek } from "../../src/interactors/routines/set-cooldown-times-per-week";
import { startNewWeek } from "../../src/interactors/week/start-new-week";
import { toggleRestDay } from "../../src/interactors/week/toggle-rest-day";
import { checkCooldownExercise } from "../../src/interactors/workout/check-cooldown-exercise";
import { checkWarmupExercise } from "../../src/interactors/workout/check-warmup-exercise";
import { cooldownRemainingThisWeek, isCooldownDue } from "../../src/services/routine-schedule";
import { createTestGateways } from "./fakes";

test("an auxiliary exercise scheduled every 2 days skips the next day and returns the day after", () => {
  const gateways = createTestGateways();
  const [core] = gateways.routines.cooldowns();
  setCooldownInterval(gateways, { cooldownId: core.id, intervalDays: 2 });

  checkCooldownExercise(gateways, {
    dayId: "monday",
    cooldownId: core.id,
    completed: true,
  });

  assert.deepEqual(core.completedDates, ["2026-10-12"]);
  assert.equal(isCooldownDue(core, "tuesday"), false);
  assert.equal(isCooldownDue(core, "wednesday"), true);
});

test("an auxiliary exercise scheduled every 3 days looks back over the previous two days", () => {
  const gateways = createTestGateways();
  const [core] = gateways.routines.cooldowns();
  setCooldownInterval(gateways, { cooldownId: core.id, intervalDays: 3 });
  checkCooldownExercise(gateways, {
    dayId: "monday",
    cooldownId: core.id,
    completed: true,
  });

  assert.equal(isCooldownDue(core, "tuesday"), false);
  assert.equal(isCooldownDue(core, "wednesday"), false);
  assert.equal(isCooldownDue(core, "thursday"), true);
});

test("unchecking an auxiliary exercise forgets that day's completion", () => {
  const gateways = createTestGateways();
  const [core] = gateways.routines.cooldowns();
  setCooldownInterval(gateways, { cooldownId: core.id, intervalDays: 2 });
  const input = { dayId: "monday" as const, cooldownId: core.id };
  checkCooldownExercise(gateways, { ...input, completed: true });
  checkCooldownExercise(gateways, { ...input, completed: false });

  assert.deepEqual(core.completedDates, []);
  assert.equal(isCooldownDue(core, "tuesday"), true);
});

test("an every-day auxiliary exercise is always due", () => {
  const gateways = createTestGateways();
  const [core] = gateways.routines.cooldowns();
  checkCooldownExercise(gateways, {
    dayId: "monday",
    cooldownId: core.id,
    completed: true,
  });
  assert.equal(isCooldownDue(core, "tuesday"), true);
});

test("setting an interval reports it and stores a whole number of days", () => {
  const gateways = createTestGateways();
  const [core] = gateways.routines.cooldowns();
  const result = setCooldownInterval(gateways, {
    cooldownId: core.id,
    intervalDays: "3",
  });
  assert.equal(result.changed, true);
  assert.equal(core.intervalDays, 3);
  assert.equal(result.toast?.message, "5 core: every 3 days.");
});

test("adding and deleting an auxiliary exercise updates every day's checklist", () => {
  const gateways = createTestGateways();
  addCooldownExercise(gateways);
  const added = gateways.routines.cooldowns().at(-1)!;
  assert.equal(added.intervalDays, 1);
  assert.equal(gateways.week.day("friday").cooldownChecklist[added.id], false);

  const result = deleteCooldownExercise(gateways, { cooldownId: added.id });
  assert.equal(result.toast?.message, "New auxiliary exercise removed from the auxiliary set.");
  assert.equal(added.id in gateways.week.day("friday").cooldownChecklist, false);
});

test("renaming keeps typed text and falls back to a numbered name when cleared", () => {
  const gateways = createTestGateways();
  const [core] = gateways.routines.cooldowns();
  renameCooldownExercise(gateways, { cooldownId: core.id, label: " Plank ", final: false });
  assert.equal(core.label, " Plank ");
  const result = renameCooldownExercise(gateways, { cooldownId: core.id, label: "  ", final: true });
  assert.equal(result.value, "Auxiliary exercise 1");
});

test("rest days keep warm-up and auxiliary checks through a reload without starting a timer", () => {
  const gateways = createTestGateways();
  toggleRestDay(gateways, { dayId: "monday" });
  const day = gateways.week.day("monday");
  for (const warmupId of Object.keys(day.preChecklist))
    checkWarmupExercise(gateways, { dayId: "monday", warmupId, completed: true });
  checkCooldownExercise(gateways, { dayId: "monday", cooldownId: "core", completed: true });
  assert.equal(day.timer.startedAt, null);

  gateways.appState.restore(gateways.appState.snapshot());

  const reloaded = gateways.week.day("monday");
  assert.equal(reloaded.rest, true);
  assert.ok(Object.values(reloaded.preChecklist).every(Boolean));
  assert.equal(reloaded.cooldownChecklist.core, true);
});

test("an auxiliary exercise scheduled 3 times a week counts down and rests once done", () => {
  const gateways = createTestGateways();
  const [core] = gateways.routines.cooldowns();
  const result = setCooldownTimesPerWeek(gateways, { cooldownId: core.id, timesPerWeek: "3" });
  assert.equal(result.toast?.message, "5 core: 3× a week.");
  assert.equal(core.timesPerWeek, 3);
  assert.equal(cooldownRemainingThisWeek(core), 3);

  for (const dayId of ["monday", "tuesday"] as const)
    checkCooldownExercise(gateways, { dayId, cooldownId: core.id, completed: true });
  assert.equal(cooldownRemainingThisWeek(core), 1);
  assert.equal(isCooldownDue(core, "wednesday"), true);

  checkCooldownExercise(gateways, { dayId: "friday", cooldownId: core.id, completed: true });
  assert.equal(cooldownRemainingThisWeek(core), 0);
  assert.equal(isCooldownDue(core, "wednesday"), false);
  assert.equal(isCooldownDue(core, "friday"), true, "a checked day keeps showing its check");

  checkCooldownExercise(gateways, { dayId: "friday", cooldownId: core.id, completed: false });
  assert.equal(isCooldownDue(core, "wednesday"), true);
});

test("choosing an every-N-days schedule replaces a times-a-week schedule", () => {
  const gateways = createTestGateways();
  const [core] = gateways.routines.cooldowns();
  setCooldownTimesPerWeek(gateways, { cooldownId: core.id, timesPerWeek: 2 });
  setCooldownInterval(gateways, { cooldownId: core.id, intervalDays: 2 });
  assert.equal(core.timesPerWeek, null);
  assert.equal(cooldownRemainingThisWeek(core), null);
});

test("a times-a-week schedule survives a reload and starts over each new week", () => {
  const gateways = createTestGateways();
  const [core] = gateways.routines.cooldowns();
  setCooldownTimesPerWeek(gateways, { cooldownId: core.id, timesPerWeek: 2 });
  checkCooldownExercise(gateways, { dayId: "monday", cooldownId: core.id, completed: true });

  gateways.appState.restore(gateways.appState.snapshot());
  const reloaded = gateways.routines.cooldowns()[0];
  assert.equal(reloaded.timesPerWeek, 2);
  assert.equal(cooldownRemainingThisWeek(reloaded), 1);

  startNewWeek(gateways);
  assert.equal(cooldownRemainingThisWeek(gateways.routines.cooldowns()[0]), 2);
});
