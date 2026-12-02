"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const exerciseDataScript = fs.readFileSync(
  path.join(root, "exercise-data.js"),
  "utf8",
);
const equipmentExerciseDataScript = fs.readFileSync(
  path.join(root, "equipment-exercises.js"),
  "utf8",
);
const appScript = fs.readFileSync(path.join(root, "app.js"), "utf8");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const styles = fs.readFileSync(path.join(root, "styles.css"), "utf8");

function elementStub() {
  const listeners = {};
  const controls = {};
  return {
    _listeners: listeners,
    addEventListener(type, callback) {
      listeners[type] ||= [];
      listeners[type].push(callback);
    },
    appendChild() {},
    click() {},
    close() {
      this.open = false;
    },
    focus() {},
    reportValidity() {
      return true;
    },
    reset() {},
    remove() {},
    setAttribute(name, value) {
      this[name] = String(value);
    },
    setSelectionRange() {},
    showModal() {
      this.open = true;
    },
    style: {},
    classList: { toggle() {} },
    className: "",
    dataset: {},
    files: [],
    hidden: false,
    innerHTML: "",
    textContent: "",
    value: "",
    elements: new Proxy(controls, {
      get(target, property) {
        if (!(property in target)) target[property] = elementStubNameControl();
        return target[property];
      },
    }),
  };
}

function elementStubNameControl() {
  return { checked: false, focus() {}, value: "" };
}

function launchApp(storedState = null) {
  const elements = new Map();
  const documentListeners = {};
  const context = {
    Blob,
    URL,
    Intl,
    Math,
    Date,
    JSON,
    Map,
    Set,
    console,
    clearTimeout,
    setTimeout,
    confirm: () => true,
    prompt: () => "Test favorite circuit",
    FormData: class FakeFormData {
      constructor(form) {
        this.data = form._formData || new Map();
      }
      get(name) {
        return this.data.get(name) ?? null;
      }
    },
    localStorage: {
      getItem() {
        return storedState;
      },
      setItem() {},
    },
    document: {
      body: elementStub(),
      _listeners: documentListeners,
      addEventListener(type, callback) {
        documentListeners[type] ||= [];
        documentListeners[type].push(callback);
      },
      createElement() {
        return elementStub();
      },
      getElementById(id) {
        if (!elements.has(id)) elements.set(id, elementStub());
        return elements.get(id);
      },
    },
  };
  context.window = context;
  context.__elements = elements;

  vm.createContext(context);
  vm.runInContext(exerciseDataScript, context, {
    filename: "exercise-data.js",
  });
  vm.runInContext(equipmentExerciseDataScript, context, {
    filename: "equipment-exercises.js",
  });
  vm.runInContext(appScript, context, { filename: "app.js" });
  return context;
}

function clickAction(app, action, dataset = {}) {
  const target = {
    dataset: { action, ...dataset },
    closest(selector) {
      return selector === "[data-action]" ? this : null;
    },
  };
  app.document._listeners.click[0]({ target });
}

function changeAction(app, action, dataset, checked) {
  const target = {
    checked,
    dataset: { action, ...dataset },
    closest(selector) {
      return selector === `[data-action="${action}"]` ? this : null;
    },
  };
  app.document._listeners.change[0]({ target });
}

function changeExerciseEffectiveness(app, exerciseId, value) {
  const target = {
    value,
    dataset: { exerciseSetting: "effectivenessScore", exerciseId },
  };
  app.document._listeners.change[0]({ target });
}

function changeDayTarget(app, day, target) {
  const cycleId = app.Basement45.getState().week.days[day].cycleId;
  app.document._listeners.change[0]({
    target: {
      value: target,
      dataset: { cycleSetting: "target", cycleId },
      closest() {
        return null;
      },
    },
  });
}

function changeDayCycle(app, day, cycleId) {
  app.document._listeners.change[0]({
    target: {
      value: cycleId,
      dataset: { dayCycleSelect: "true", day },
    },
  });
}

function changeSplitWeekStart(app, day) {
  const splitWeekStart = app.__elements.get("split-week-start");
  splitWeekStart.value = day;
  app.document._listeners.change[0]({
    target: {
      id: "split-week-start",
      value: day,
      dataset: {},
    },
  });
}

function changeSplitEntry(app, index, cycleId) {
  app.document._listeners.change[0]({
    target: {
      value: cycleId,
      dataset: { splitEntryIndex: String(index) },
    },
  });
}

function changeCycleDraftBodyPart(app, bodyPart, checked) {
  app.document._listeners.change[0]({
    target: {
      checked,
      dataset: { cycleDraftBodyPart: bodyPart },
    },
  });
}

function changeCycleDesignation(app, cycleId, designation) {
  app.document._listeners.change[0]({
    target: {
      value: designation,
      dataset: { cycleSetting: "designation", cycleId },
    },
  });
}

function selectView(app, view) {
  const target = {
    dataset: { view },
    closest(selector) {
      return selector === "[data-view]" ? this : null;
    },
  };
  app.document._listeners.click[0]({ target });
}

function isExpectedEquipmentFree(exercise) {
  const equipmentLabel = String(exercise.equipment_label || "").toLowerCase();
  const onlyBodyWeight =
    exercise.equipment_varieties.length > 0 &&
    exercise.equipment_varieties.every(
      (item) => item.toLowerCase() === "body weight",
    );
  return Boolean(
    onlyBodyWeight ||
    equipmentLabel.includes("body weight or") ||
    equipmentLabel.includes("bodyweight or"),
  );
}

function inputSetting(app, dataset, value) {
  app.document._listeners.input[0]({
    target: { dataset, value, id: "" },
  });
}

async function main() {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const app = launchApp();
    assert.equal(
      app.EXERCISE_SOURCE.length,
      201,
      "all spreadsheet exercises should be imported",
    );
    assert.ok(
      app.Basement45.exercises.length > 300,
      "the equipment expansion should add a comprehensive catalog",
    );
    assert.deepEqual(
      Array.from(app.Basement45.validateWeek()),
      [],
      "generated week should pass every validation",
    );

    const state = app.Basement45.getState();
    assert.equal(state.circuitRepBudget, 30);
    const catalog = app.Basement45.exercises;
    const catalogById = new Map(
      catalog.map((exercise) => [exercise.id, exercise]),
    );
    assert.equal(
      new Set(catalog.map((exercise) => exercise.id)).size,
      catalog.length,
      "catalog IDs should be unique",
    );
    assert.ok(
      catalog.every((exercise) => exercise.equipment_varieties.length > 0),
    );
    assert.ok(state.equipmentCatalog.includes("FT"));
    assert.ok(state.equipmentCatalog.includes("Smith machine"));
    assert.equal(
      new Set(
        state.equipmentCatalog.map((equipment) => equipment.toLowerCase()),
      ).size,
      state.equipmentCatalog.length,
      "the master equipment list should not contain duplicate names",
    );
    assert.ok(
      catalog.every((exercise) => exercise.body_parts.length > 0),
      "every exercise should list its worked body parts",
    );
    assert.ok(
      catalog.some((exercise) => exercise.body_parts.includes("Abs/core")),
      "the canonical muscle list should include Abs/core",
    );
    assert.ok(
      catalog.every((exercise) => !exercise.body_parts.includes("Core")),
      "legacy Core values should normalize to Abs/core",
    );
    assert.ok(
      catalog.every(
        (exercise) =>
          exercise.always_locked ||
          exercise.instruction_url ||
          exercise.id.startsWith("pt-exercise-"),
      ),
    );
    assert.ok(
      catalog.every(
        (exercise) =>
          exercise.effectiveness_score >= 1 &&
          exercise.effectiveness_score <= 5,
      ),
    );
    assert.ok(
      catalog.every(
        (exercise) =>
          !("difficulty_score" in exercise) &&
          !("setup_difficulty" in exercise),
      ),
    );
    assert.ok(
      catalog.filter((exercise) =>
        exercise.equipment_varieties.includes("Physio ball"),
      ).length >= 7,
      "the available equipment catalog should include the physio-ball exercise set",
    );
    const smithExercises = catalog.filter((exercise) =>
      exercise.equipment_varieties.includes("Smith machine"),
    );
    assert.ok(
      smithExercises.length >= 26,
      "the Smith machine should have a comprehensive exercise set",
    );
    const smithSquat = catalogById.get("smith-machine-back-squat");
    const smithCalfRaise = catalogById.get("smith-machine-standing-calf-raise");
    assert.ok(smithSquat);
    assert.ok(smithSquat.body_parts.includes("Quadriceps"));
    assert.ok(smithSquat.equipment_varieties.includes("Smith machine"));
    assert.ok(smithCalfRaise);
    assert.ok(smithCalfRaise.body_parts.includes("Calves"));
    assert.ok(smithCalfRaise.equipment_varieties.includes("Smith machine"));
    assert.equal(
      catalog.find((exercise) => exercise.id === "kettlebell-swing").custom,
      false,
    );
    const days = Object.values(state.week.days);
    assert.equal(days.length, 7);
    assert.ok(days.every((day) => day.circuits.length === 3));
    assert.equal(state.cycles.length, 4);
    assert.equal(state.weekStartCycleId, state.cycles[0].id);
    assert.equal(state.nextCycleId, state.cycles[3].id);
    assert.deepEqual({ ...state.week.cycleOverrides }, {});
    assert.ok(
      Object.values(state.week.days).every((day) => day.rest === false),
    );
    assert.ok(
      state.cycles.every(
        (cycle) =>
          Array.isArray(cycle.bodyParts) && cycle.bodyParts.length === 0,
      ),
    );
    assert.ok(
      Object.values(state.exerciseState).every(
        (settings) => settings.loadBasis === "total",
      ),
    );
    assert.deepEqual(
      Array.from(state.cycles, (cycle) => cycle.target),
      ["legs", "shoulders_rotator", "push", "pull"],
    );
    assert.deepEqual(
      Array.from(Object.values(state.week.days), (day) => day.cycleId),
      [
        state.cycles[0].id,
        state.cycles[1].id,
        state.cycles[2].id,
        state.cycles[3].id,
        state.cycles[0].id,
        state.cycles[1].id,
        state.cycles[2].id,
      ],
    );

    const assignments = days.flatMap((day) =>
      day.circuits.flatMap((circuit) => [
        circuit.first,
        circuit.second,
        ...circuit.extras,
      ]),
    );
    assert.ok(assignments.length >= 42 && assignments.length <= 84);
    const strictlyUniqueAssignments = assignments.filter(
      (assignment) => !assignment.cycleLock && !assignment.rotationRepeat,
    );
    assert.equal(
      new Set(
        strictlyUniqueAssignments.map((assignment) => assignment.exerciseId),
      ).size,
      strictlyUniqueAssignments.length,
    );
    assert.ok(
      days.every((day) =>
        day.circuits.every((circuit) => !("bridge" in circuit)),
      ),
    );
    assert.ok(
      days.every((day) =>
        day.circuits.every(
          (circuit) =>
            circuit.optionalActivator &&
            catalogById.get(circuit.optionalActivator.exerciseId)
              ?.total_body_activator,
        ),
      ),
      "each circuit should have one eligible optional activator stored outside its round exercises",
    );
    assert.ok(
      days.every((day) =>
        day.circuits.every(
          (circuit) =>
            ![circuit.first, circuit.second, ...circuit.extras].some(
              (assignment) =>
                assignment.exerciseId === circuit.optionalActivator.exerciseId,
            ),
        ),
      ),
    );
    assert.ok(
      days.every(
        (day) =>
          day.timer.durationMs === 45 * 60 * 1000 &&
          day.timer.elapsedMs === 0 &&
          day.timer.startedAt === null,
      ),
    );
    assert.ok(
      assignments.every(
        (assignment) => !Object.hasOwn(assignment, "setupScore"),
      ),
      "generated assignments should not contain setup scores",
    );
    assert.ok(
      days.every((day) =>
        day.circuits.every((circuit) =>
          [2, 3].includes(2 + circuit.extras.length),
        ),
      ),
      "generated circuits should use either two or three exercises",
    );
    assert.ok(
      days.every((day) =>
        day.circuits.every((circuit) => {
          const circuitAssignments = [
            circuit.first,
            circuit.second,
            ...circuit.extras,
          ];
          const sideUnits = circuitAssignments.reduce(
            (total, assignment) =>
              total +
              (catalogById.get(assignment.exerciseId).unilateral ? 2 : 1),
            0,
          );
          const totalReps = circuitAssignments.reduce(
            (total, assignment) =>
              total +
              Number(assignment.reps) *
                (assignment.repBasis === "per_side" ? 2 : 1),
            0,
          );
          return (
            sideUnits === 3 &&
            totalReps === 30 &&
            circuitAssignments.every(
              (assignment) =>
                assignment.repBasis ===
                (catalogById.get(assignment.exerciseId).unilateral
                  ? "per_side"
                  : "total"),
            )
          );
        }),
      ),
      "generated circuits should contain three side-units totaling 30 reps per round",
    );

    const chosenCount = Object.values(state.exerciseState).reduce(
      (sum, item) => sum + item.chosenCount,
      0,
    );
    assert.equal(
      chosenCount,
      assignments.length,
      "each generated exercise should be counted once",
    );

    assert.ok(
      [1, 2, 3].every(
        (number) =>
          catalogById.get(`pt-exercise-${number}`).always_locked === false,
      ),
    );
    assert.ok(
      state.week.days.tuesday.circuits.some(
        (circuit) =>
          circuit.first.exerciseId === "shoulder-exercise-placeholder" ||
          circuit.second.exerciseId === "shoulder-exercise-placeholder",
      ),
    );
  }

  const cycleLockApp = launchApp();
  const transitionFixture = (equipment) => ({
    equipment_varieties: equipment,
    bench_position: "none",
    pulley_height: "none",
    attachment: null,
  });
  assert.ok(
    cycleLockApp.Basement45.transitionCost(
      transitionFixture(["Dumbbells"]),
      transitionFixture(["Kettlebell"]),
    ) <
      cycleLockApp.Basement45.transitionCost(
        transitionFixture(["Dumbbells"]),
        transitionFixture(["Dumbbells"]),
      ),
    "generation compatibility should prefer independent equipment setups",
  );
  const cycleLockState = cycleLockApp.Basement45.getState();
  assert.equal(
    cycleLockState.week.days.monday.cycleId,
    cycleLockState.week.days.friday.cycleId,
  );
  const lockedExerciseId =
    cycleLockState.week.days.monday.circuits[0].first.exerciseId;
  assert.notEqual(
    lockedExerciseId,
    cycleLockState.week.days.friday.circuits[0].first.exerciseId,
    "unlocked positions should be freshly generated for repeated cycle occurrences",
  );
  clickAction(cycleLockApp, "toggle-lock", {
    day: "monday",
    circuit: "0",
    position: "first",
  });
  const afterCycleLock = cycleLockApp.Basement45.getState();
  assert.equal(
    afterCycleLock.week.days.friday.circuits[0].first.exerciseId,
    lockedExerciseId,
    "locking an exercise should propagate it to a later occurrence of that cycle",
  );
  assert.ok(
    afterCycleLock.cycles[0].lockedAssignments.some(
      (lock) =>
        lock.circuitIndex === 0 &&
        lock.position === "first" &&
        lock.assignment.exerciseId === lockedExerciseId,
    ),
  );
  const expectedNextCycleId = afterCycleLock.nextCycleId;
  cycleLockApp.__elements.get("new-week-button")._listeners.click[0]();
  const continuedCycleState = cycleLockApp.Basement45.getState();
  assert.equal(continuedCycleState.weekStartCycleId, expectedNextCycleId);
  const nextLockedOccurrence = Object.values(
    continuedCycleState.week.days,
  ).find((day) => day.cycleId === afterCycleLock.cycles[0].id);
  assert.equal(
    nextLockedOccurrence.circuits[0].first.exerciseId,
    lockedExerciseId,
    "cycle locks should continue across calendar-week boundaries",
  );

  const cycleSelectorApp = launchApp();
  let cycleSelectorState = cycleSelectorApp.Basement45.getState();
  const selectableCycles = cycleSelectorState.cycles;
  const initialWorkoutHtml =
    cycleSelectorApp.__elements.get("workout-view").innerHTML;
  assert.ok(initialWorkoutHtml.includes('data-day-cycle-select="true"'));
  const initialCycleSelectorHtml = initialWorkoutHtml.match(
    /<label class="day-cycle-selector">[\s\S]*?<\/label>/,
  )[0];
  assert.equal(
    (initialCycleSelectorHtml.match(/<option value=/g) || []).length,
    selectableCycles.length,
    "the workout selector should list every training cycle",
  );
  assert.ok(
    initialCycleSelectorHtml.includes(
      `<option value="${selectableCycles[0].id}" selected>`,
    ),
    "the scheduled cycle should be selected by default",
  );
  changeDayCycle(cycleSelectorApp, "monday", selectableCycles[2].id);
  cycleSelectorState = cycleSelectorApp.Basement45.getState();
  assert.equal(
    cycleSelectorState.week.days.monday.cycleId,
    selectableCycles[2].id,
  );
  assert.equal(
    cycleSelectorState.week.days.tuesday.cycleId,
    selectableCycles[3].id,
  );
  assert.equal(
    cycleSelectorState.week.days.wednesday.cycleId,
    selectableCycles[0].id,
  );
  assert.equal(
    cycleSelectorState.week.cycleOverrides.monday,
    selectableCycles[2].id,
    "a selected day cycle should be saved as the sequence anchor",
  );

  clickAction(cycleSelectorApp, "add-rest-cycle");
  cycleSelectorState = cycleSelectorApp.Basement45.getState();
  const selectorRestCycle = cycleSelectorState.cycles.at(-1);
  changeDayCycle(cycleSelectorApp, "monday", selectableCycles[3].id);
  cycleSelectorState = cycleSelectorApp.Basement45.getState();
  assert.equal(
    cycleSelectorState.week.days.monday.cycleId,
    selectableCycles[3].id,
  );
  assert.equal(cycleSelectorState.week.days.tuesday.restSource, "rotation");
  assert.equal(
    cycleSelectorState.week.days.tuesday.cycleId,
    selectorRestCycle.id,
  );
  assert.equal(
    cycleSelectorState.week.days.wednesday.cycleId,
    selectableCycles[0].id,
  );
  const reloadedCycleSelectorApp = launchApp(
    JSON.stringify(cycleSelectorState),
  );
  const reloadedCycleSelectorState =
    reloadedCycleSelectorApp.Basement45.getState();
  assert.equal(
    reloadedCycleSelectorState.week.days.monday.cycleId,
    selectableCycles[3].id,
  );
  assert.equal(
    reloadedCycleSelectorState.week.days.tuesday.restSource,
    "rotation",
    "the day selector should continue into a scheduled rest after reload",
  );

  selectView(cycleSelectorApp, "tuesday");
  const scheduledRestSelectorHtml =
    cycleSelectorApp.__elements.get("workout-view").innerHTML;
  assert.ok(scheduledRestSelectorHtml.includes('data-day-cycle-select="true"'));
  assert.ok(
    scheduledRestSelectorHtml.includes(
      `<option value="${selectorRestCycle.id}" selected>`,
    ),
    "a scheduled rest entry should be selected in the rest-day cycle picker",
  );
  changeDayCycle(cycleSelectorApp, "tuesday", selectableCycles[0].id);
  cycleSelectorState = cycleSelectorApp.Basement45.getState();
  assert.equal(cycleSelectorState.week.days.tuesday.rest, false);
  assert.equal(
    cycleSelectorState.week.days.tuesday.cycleId,
    selectableCycles[0].id,
    "choosing a workout cycle on a scheduled rest day should train that cycle",
  );
  assert.equal(
    cycleSelectorState.week.days.wednesday.cycleId,
    selectableCycles[1].id,
    "the rotation should continue after a rest-day cycle override",
  );

  const splitApp = launchApp();
  selectView(splitApp, "settings");
  clickAction(splitApp, "open-split-dialog");
  assert.equal(splitApp.__elements.get("split-dialog").open, true);
  assert.equal(splitApp.__elements.get("split-week-start").value, "monday");
  const splitOptionsHtml = splitApp.__elements.get("split-options").innerHTML;
  assert.ok(splitOptionsHtml.includes('data-action="select-split"'));
  assert.ok(splitOptionsHtml.includes("is-selected"));
  assert.ok(html.includes('data-action="apply-selected-split"'));
  assert.match(
    html,
    /class="button button-primary"[\s\S]*?data-action="add-cycle-definition"/,
  );
  assert.ok(html.includes("Add split"));
  assert.ok(html.includes("Begin week on"));
  assert.ok(
    html.indexOf("Begin week on") < html.indexOf('id="split-options"'),
    "the calendar mapping should appear above the split list",
  );
  assert.equal(splitOptionsHtml.includes("<small>MON</small>"), false);
  assert.ok(splitOptionsHtml.includes("<small>Day 1</small>"));
  for (const splitName of [
    "ULPPL",
    "PPL",
    "Bro split",
    "Full body",
    "High-frequency full body",
    "6-day upper / lower",
    "4-day upper / lower + delts",
  ]) {
    assert.ok(splitOptionsHtml.includes(splitName));
  }
  assert.equal(
    (splitOptionsHtml.match(/data-action="edit-split"/g) || []).length,
    7,
    "every supplied split template should have an editor",
  );

  clickAction(splitApp, "toggle-cycle-manager");
  const cycleManagerHtml = splitApp.__elements.get(
    "split-cycle-manager",
  ).innerHTML;
  for (const muscle of ["Biceps", "Chest", "Quadriceps", "Shoulders"]) {
    assert.ok(
      cycleManagerHtml.includes(`<span>${muscle}</span>`),
      `the cycle library should expose ${muscle} membership`,
    );
  }
  assert.ok(cycleManagerHtml.includes('data-action="edit-cycle-definition"'));
  clickAction(splitApp, "add-cycle-definition");
  inputSetting(splitApp, { cycleDraftName: "true" }, "Chest and shoulders");
  changeCycleDraftBodyPart(splitApp, "Chest", true);
  changeCycleDraftBodyPart(splitApp, "Shoulders", true);
  clickAction(splitApp, "save-cycle-definition");
  let splitState = splitApp.Basement45.getState();
  assert.equal(splitState.customCycles.length, 1);
  assert.equal(splitState.customCycles[0].name, "Chest and shoulders");
  assert.deepEqual(Array.from(splitState.customCycles[0].bodyParts), [
    "Chest",
    "Shoulders",
  ]);

  const customCycleId = splitState.customCycles[0].id;
  clickAction(splitApp, "edit-split", { splitId: "ulppl" });
  let splitEditorHtml = splitApp.__elements.get("split-editor").innerHTML;
  assert.ok(splitEditorHtml.includes("ULPPL custom"));
  assert.equal(
    (splitEditorHtml.match(/data-split-entry-index=/g) || []).length,
    7,
  );
  assert.ok(splitEditorHtml.includes('data-action="edit-cycle-definition"'));
  inputSetting(splitApp, { splitDraftName: "true" }, "My ULPPL");
  changeSplitEntry(splitApp, 0, customCycleId);
  clickAction(splitApp, "add-split-day");
  clickAction(splitApp, "move-split-day", {
    entryIndex: "0",
    direction: "1",
  });
  clickAction(splitApp, "remove-split-day", { entryIndex: "7" });
  clickAction(splitApp, "save-custom-split");
  splitState = splitApp.Basement45.getState();
  assert.equal(splitState.customSplits.length, 1);
  assert.equal(splitState.customSplits[0].name, "My ULPPL");
  assert.deepEqual(Array.from(splitState.customSplits[0].entries), [
    "upper",
    customCycleId,
    "lower",
    "rest",
    "push",
    "pull",
    "legs",
  ]);
  const customSplitId = splitState.customSplits[0].id;
  assert.ok(
    splitApp.__elements
      .get("split-options")
      .innerHTML.includes(
        `data-split-id="${customSplitId}" aria-pressed="true"`,
      ),
  );
  changeSplitWeekStart(splitApp, "wednesday");
  clickAction(splitApp, "apply-selected-split");
  splitState = splitApp.Basement45.getState();
  assert.equal(splitState.activeSplitId, customSplitId);
  assert.equal(splitState.splitWeekStartDay, "wednesday");
  assert.deepEqual(
    Array.from(splitState.cycles, (cycle) =>
      cycle.kind === "rest" ? "Rest" : cycle.designation,
    ),
    [
      "Upper body",
      "Chest and shoulders",
      "Lower body",
      "Rest",
      "Push",
      "Pull",
      "Legs",
    ],
  );
  assert.equal(splitState.week.days.monday.cycleId, splitState.cycles[5].id);
  assert.equal(splitState.week.days.tuesday.cycleId, splitState.cycles[6].id);
  assert.equal(splitState.week.days.wednesday.cycleId, splitState.cycles[0].id);
  assert.ok(
    splitApp.__elements.get("settings-view").innerHTML.includes("My ULPPL"),
    "settings should identify the applied custom split",
  );
  selectView(splitApp, "thursday");
  const customCycleWorkoutHtml =
    splitApp.__elements.get("workout-view").innerHTML;
  assert.equal(
    (customCycleWorkoutHtml.match(/data-day-target-muscle=/g) || []).length,
    2,
    "the day summary should show the complete configured muscle list",
  );
  for (const muscle of ["Chest", "Shoulders"]) {
    assert.ok(
      customCycleWorkoutHtml.includes(`data-day-target-muscle="${muscle}"`),
    );
  }
  const customCycleDay = splitState.week.days.thursday;
  customCycleDay.circuits.forEach((circuit, circuitIndex) => {
    const assignments = [circuit.first, circuit.second, ...circuit.extras];
    const expectedCircuitMuscles = ["Chest", "Shoulders"].filter((part) =>
      assignments.some((assignment) =>
        splitApp.Basement45.exercises
          .find((exercise) => exercise.id === assignment.exerciseId)
          .body_parts.includes(part),
      ),
    );
    assert.ok(expectedCircuitMuscles.length > 0);
    for (const muscle of expectedCircuitMuscles) {
      assert.ok(
        customCycleWorkoutHtml.includes(
          `data-circuit-muscle="${circuitIndex}:${muscle}"`,
        ),
        `circuit ${circuitIndex + 1} should list its ${muscle} subset`,
      );
    }
  });
  assert.equal(
    customCycleWorkoutHtml.includes(
      "training focused on the selected target muscles",
    ),
    false,
  );
  selectView(splitApp, "settings");
  const reloadedCustomSplitApp = launchApp(JSON.stringify(splitState));
  assert.equal(
    reloadedCustomSplitApp.Basement45.getState().customSplits[0].name,
    "My ULPPL",
  );
  assert.equal(
    reloadedCustomSplitApp.Basement45.getState().customCycles[0].name,
    "Chest and shoulders",
  );

  const splitExpectations = [
    {
      id: "ulppl",
      entries: [
        "Rest",
        "Upper body",
        "Lower body",
        "Rest",
        "Push",
        "Pull",
        "Legs",
      ],
    },
    {
      id: "ppl",
      entries: ["Push", "Pull", "Legs", "Push", "Pull", "Legs", "Rest"],
    },
    {
      id: "bro",
      entries: ["Rest", "Chest", "Back", "Legs", "Arms", "Delts", "Rest"],
    },
    {
      id: "full_body",
      entries: [
        "Rest",
        "Full body",
        "Rest",
        "Full body",
        "Rest",
        "Full body",
        "Rest",
      ],
    },
    {
      id: "high_frequency_full_body",
      entries: [
        "Rest",
        "Full body",
        "Full body",
        "Full body",
        "Full body",
        "Full body",
        "Rest",
      ],
    },
    {
      id: "six_day_upper_lower",
      entries: [
        "Rest",
        "Upper body",
        "Lower body",
        "Upper body",
        "Lower body",
        "Upper body",
        "Lower body",
      ],
    },
    {
      id: "four_day_upper_lower_delts",
      entries: [
        "Rest",
        "Upper body",
        "Lower body",
        "Rest",
        "Upper body",
        "Lower body",
        "Arms / delts",
      ],
    },
  ];
  for (const [index, expectation] of splitExpectations.entries()) {
    clickAction(splitApp, "open-split-dialog");
    clickAction(splitApp, "select-split", { splitId: expectation.id });
    const selectedSplitHtml =
      splitApp.__elements.get("split-options").innerHTML;
    assert.ok(
      selectedSplitHtml.includes(
        `data-split-id="${expectation.id}" aria-pressed="true"`,
      ),
      `${expectation.id} should be visibly selected before it is applied`,
    );
    const beginDay = index === 0 ? "wednesday" : "monday";
    changeSplitWeekStart(splitApp, beginDay);
    clickAction(splitApp, "apply-selected-split");
    splitState = splitApp.Basement45.getState();
    assert.equal(splitState.activeSplitId, expectation.id);
    assert.equal(splitState.splitWeekStartDay, beginDay);
    assert.deepEqual(
      Array.from(splitState.cycles, (cycle) =>
        cycle.kind === "rest" ? "Rest" : cycle.designation,
      ),
      expectation.entries,
    );
    if (index === 0) {
      assert.equal(splitState.weekStartCycleId, splitState.cycles[5].id);
      assert.equal(
        splitState.week.days.monday.cycleId,
        splitState.cycles[5].id,
      );
      assert.equal(
        splitState.week.days.tuesday.cycleId,
        splitState.cycles[6].id,
      );
      assert.equal(splitState.week.days.wednesday.rest, true);
      assert.equal(
        splitState.week.days.wednesday.cycleId,
        splitState.cycles[0].id,
      );
    }
    assert.deepEqual(Array.from(splitApp.Basement45.validateWeek()), []);
  }
  const appliedSplitSettingsHtml =
    splitApp.__elements.get("settings-view").innerHTML;
  assert.ok(appliedSplitSettingsHtml.includes("Current split"));
  assert.ok(appliedSplitSettingsHtml.includes("4-day upper / lower + delts"));
  assert.ok(appliedSplitSettingsHtml.includes(">+ Edit splits</button>"));
  const reloadedSplitApp = launchApp(
    JSON.stringify(splitApp.Basement45.getState()),
  );
  assert.equal(
    reloadedSplitApp.Basement45.getState().activeSplitId,
    "four_day_upper_lower_delts",
  );
  assert.equal(
    reloadedSplitApp.Basement45.getState().splitWeekStartDay,
    "monday",
  );
  assert.deepEqual(Array.from(reloadedSplitApp.Basement45.validateWeek()), []);

  const designationApp = launchApp();
  const designationCycleId = designationApp.Basement45.getState().cycles[0].id;
  changeCycleDesignation(designationApp, designationCycleId, "Arms");
  const armsCycle = designationApp.Basement45.getState().cycles[0];
  assert.equal(armsCycle.designation, "Arms");
  assert.equal(armsCycle.target, "custom");
  assert.deepEqual(Array.from(armsCycle.bodyParts), [
    "Biceps",
    "Triceps",
    "Forearms",
    "Grip",
  ]);
  assert.deepEqual(Array.from(designationApp.Basement45.validateWeek()), []);

  const cycleSettingsApp = launchApp();
  const firstCycleId = cycleSettingsApp.Basement45.getState().cycles[0].id;
  inputSetting(
    cycleSettingsApp,
    { cycleSetting: "name", cycleId: firstCycleId },
    "Upper strength",
  );
  assert.equal(
    cycleSettingsApp.Basement45.getState().cycles[0].name,
    "Upper strength",
  );
  assert.ok(
    cycleSettingsApp.__elements
      .get("day-tabs")
      .innerHTML.includes("Upper strength"),
  );
  clickAction(cycleSettingsApp, "add-cycle");
  let managedCycles = cycleSettingsApp.Basement45.getState().cycles;
  assert.equal(managedCycles.length, 5);
  const addedCycleId = managedCycles[4].id;
  clickAction(cycleSettingsApp, "move-cycle", {
    cycleId: addedCycleId,
    direction: "-1",
  });
  managedCycles = cycleSettingsApp.Basement45.getState().cycles;
  assert.equal(managedCycles[3].id, addedCycleId);
  clickAction(cycleSettingsApp, "delete-cycle", { cycleId: addedCycleId });
  assert.equal(cycleSettingsApp.Basement45.getState().cycles.length, 4);

  clickAction(cycleSettingsApp, "add-rest-cycle");
  let rotationRestState = cycleSettingsApp.Basement45.getState();
  assert.equal(rotationRestState.cycles.length, 5);
  const rotationRestCycle = rotationRestState.cycles[4];
  assert.equal(rotationRestCycle.kind, "rest");
  assert.equal(rotationRestState.week.days.friday.rest, true);
  assert.equal(rotationRestState.week.days.friday.restSource, "rotation");
  assert.equal(
    rotationRestState.week.days.friday.cycleId,
    rotationRestCycle.id,
  );
  assert.deepEqual(
    [...rotationRestState.week.restDayIds],
    [],
    "a rotation rest entry must not become a calendar rest override",
  );
  selectView(cycleSettingsApp, "friday");
  const rotationRestHtml =
    cycleSettingsApp.__elements.get("workout-view").innerHTML;
  assert.ok(rotationRestHtml.includes("Scheduled recovery"));
  assert.ok(rotationRestHtml.includes('data-view="settings"'));
  assert.ok(
    rotationRestHtml.includes('data-action="daily-check"') &&
      rotationRestHtml.includes('data-action="cooldown-check"'),
    "rest days should still show the warm-up and auxiliary set",
  );
  assert.ok(rotationRestHtml.includes('data-day-cycle-select="true"'));
  assert.equal(
    rotationRestHtml.includes('data-action="toggle-rest-day"'),
    false,
  );

  const reloadedRotationRestApp = launchApp(JSON.stringify(rotationRestState));
  const reloadedRotationRestState =
    reloadedRotationRestApp.Basement45.getState();
  assert.equal(
    reloadedRotationRestState.week.days.friday.restSource,
    "rotation",
  );
  assert.equal(
    reloadedRotationRestState.week.days.friday.cycleId,
    rotationRestCycle.id,
    "scheduled rest entries should retain their rotation position after reload",
  );
  assert.deepEqual([...reloadedRotationRestState.week.restDayIds], []);

  clickAction(cycleSettingsApp, "toggle-rest-day", { day: "thursday" });
  rotationRestState = cycleSettingsApp.Basement45.getState();
  assert.equal(rotationRestState.week.days.thursday.restSource, "calendar");
  assert.equal(rotationRestState.week.days.friday.rest, false);
  assert.equal(rotationRestState.week.days.saturday.restSource, "rotation");
  assert.deepEqual([...rotationRestState.week.restDayIds], ["thursday"]);
  clickAction(cycleSettingsApp, "toggle-rest-day", { day: "thursday" });
  rotationRestState = cycleSettingsApp.Basement45.getState();
  assert.equal(rotationRestState.week.days.friday.restSource, "rotation");
  assert.deepEqual([...rotationRestState.week.restDayIds], []);

  clickAction(cycleSettingsApp, "move-cycle", {
    cycleId: rotationRestCycle.id,
    direction: "-1",
  });
  rotationRestState = cycleSettingsApp.Basement45.getState();
  assert.equal(rotationRestState.cycles[3].id, rotationRestCycle.id);
  assert.equal(rotationRestState.week.days.thursday.restSource, "rotation");
  clickAction(cycleSettingsApp, "delete-cycle", {
    cycleId: rotationRestCycle.id,
  });
  assert.equal(cycleSettingsApp.Basement45.getState().cycles.length, 4);
  assert.equal(
    Object.values(cycleSettingsApp.Basement45.getState().week.days).some(
      (day) => day.restSource === "rotation",
    ),
    false,
  );

  selectView(cycleSettingsApp, "settings");
  cycleSettingsApp.document._listeners.change[0]({
    target: {
      id: "circuit-rep-budget",
      value: "36",
      dataset: {},
      closest() {
        return null;
      },
    },
  });
  const adjustedBudgetState = cycleSettingsApp.Basement45.getState();
  const adjustedCatalog = new Map(
    cycleSettingsApp.Basement45.exercises.map((exercise) => [
      exercise.id,
      exercise,
    ]),
  );
  assert.equal(adjustedBudgetState.circuitRepBudget, 36);
  assert.ok(
    Object.values(adjustedBudgetState.week.days)
      .flatMap((day) => day.circuits)
      .every(
        (circuit) =>
          [circuit.first, circuit.second, ...circuit.extras].reduce(
            (total, assignment) =>
              total +
              Number(assignment.reps) *
                (assignment.repBasis === "per_side" ? 2 : 1),
            0,
          ) === 36,
      ),
    "changing the rep budget should recalculate every current circuit",
  );
  let cycleSettingsHtml =
    cycleSettingsApp.__elements.get("settings-view").innerHTML;
  assert.ok(cycleSettingsHtml.includes('id="circuit-rep-budget"'));
  assert.equal(
    (cycleSettingsHtml.match(/data-warmup-setting="label"/g) || []).length,
    3,
    "settings should list the three default warm-up exercises",
  );
  clickAction(cycleSettingsApp, "toggle-body-part-coverage");
  cycleSettingsHtml =
    cycleSettingsApp.__elements.get("settings-view").innerHTML;
  assert.ok(
    cycleSettingsHtml.includes(
      'data-body-part-coverage="Shoulders"><span>Shoulders</span><strong>2</strong>',
    ),
    "body-part coverage should count every cycle that targets shoulders",
  );
  assert.ok(
    cycleSettingsHtml.includes(
      'data-body-part-coverage="Abs/core"><span>Abs/core</span><strong>0</strong>',
    ),
    "the shared Abs/core auxiliary exercise should not be counted as a cycle target",
  );
  assert.equal(
    (cycleSettingsHtml.match(/class="settings-section-divider"/g) || []).length,
    3,
  );
  assert.ok(
    cycleSettingsHtml.indexOf("cooldown-settings-panel") <
      cycleSettingsHtml.indexOf('id="cardio-goal"'),
    "cardio settings should follow the auxiliary set settings",
  );
  assert.ok(
    cycleSettingsHtml.indexOf("warmup-settings-panel") <
      cycleSettingsHtml.indexOf("cycle-section-heading") &&
      cycleSettingsHtml.indexOf("cycle-section-heading") <
        cycleSettingsHtml.indexOf("cycle-sequence-summary") &&
      cycleSettingsHtml.indexOf("cycle-sequence-summary") <
        cycleSettingsHtml.indexOf("cooldown-settings-panel"),
    "warm-up settings should precede cycles and auxiliary settings should follow them",
  );
  assert.equal(cycleSettingsHtml.includes("cycle-settings-grid"), false);
  assert.equal(cycleSettingsHtml.includes('data-action="add-cycle"'), false);
  assert.equal(
    cycleSettingsHtml.includes('data-action="add-rest-cycle"'),
    false,
  );
  assert.ok(cycleSettingsHtml.includes(">+ Edit splits</button>"));
  clickAction(cycleSettingsApp, "add-warmup-exercise");
  let warmups = cycleSettingsApp.Basement45.getState().warmupExercises;
  assert.equal(warmups.length, 4);
  const addedWarmupId = warmups[3].id;
  inputSetting(
    cycleSettingsApp,
    { warmupSetting: "label", warmupId: addedWarmupId },
    "Band shoulder warm-up",
  );
  warmups = cycleSettingsApp.Basement45.getState().warmupExercises;
  assert.equal(warmups[3].label, "Band shoulder warm-up");
  clickAction(cycleSettingsApp, "move-warmup-exercise", {
    warmupId: addedWarmupId,
    direction: "-1",
  });
  assert.equal(
    cycleSettingsApp.Basement45.getState().warmupExercises[2].id,
    addedWarmupId,
    "warm-up exercises should be reorderable without changing their IDs",
  );
  selectView(cycleSettingsApp, "monday");
  const customWarmupWorkoutHtml =
    cycleSettingsApp.__elements.get("workout-view").innerHTML;
  assert.ok(customWarmupWorkoutHtml.includes("Band shoulder warm-up"));
  assert.equal(
    (customWarmupWorkoutHtml.match(/data-action="daily-check"/g) || []).length,
    4,
  );
  selectView(cycleSettingsApp, "settings");
  clickAction(cycleSettingsApp, "delete-warmup-exercise", {
    warmupId: addedWarmupId,
  });
  assert.equal(
    cycleSettingsApp.Basement45.getState().warmupExercises.length,
    3,
  );
  assert.equal(
    Object.hasOwn(
      cycleSettingsApp.Basement45.getState().week.days.monday.preChecklist,
      addedWarmupId,
    ),
    false,
    "deleting a warm-up should remove its completion state from workout days",
  );

  let cooldowns = cycleSettingsApp.Basement45.getState().cooldownExercises;
  assert.deepEqual(
    Array.from(cooldowns, (exercise) => exercise.label),
    ["5 core"],
    "5 core should be the only default cool-down exercise",
  );
  clickAction(cycleSettingsApp, "add-cooldown-exercise");
  clickAction(cycleSettingsApp, "add-cooldown-exercise");
  cooldowns = cycleSettingsApp.Basement45.getState().cooldownExercises;
  assert.equal(cooldowns.length, 3);
  assert.equal(cooldowns[0].id, "core");
  const firstCooldownId = cooldowns[1].id;
  const secondCooldownId = cooldowns[2].id;
  inputSetting(
    cycleSettingsApp,
    { cooldownSetting: "label", cooldownId: firstCooldownId },
    "Hip flexor stretch",
  );
  inputSetting(
    cycleSettingsApp,
    { cooldownSetting: "label", cooldownId: secondCooldownId },
    "Slow breathing",
  );
  clickAction(cycleSettingsApp, "move-cooldown-exercise", {
    cooldownId: secondCooldownId,
    direction: "-1",
  });
  cooldowns = cycleSettingsApp.Basement45.getState().cooldownExercises;
  assert.deepEqual(
    Array.from(cooldowns, (exercise) => exercise.id),
    ["core", secondCooldownId, firstCooldownId],
    "cool-down exercises should be reorderable",
  );
  selectView(cycleSettingsApp, "monday");
  const cooldownWorkoutHtml =
    cycleSettingsApp.__elements.get("workout-view").innerHTML;
  assert.equal(
    (cooldownWorkoutHtml.match(/data-action="cooldown-check"/g) || []).length,
    3,
  );
  assert.ok(
    cooldownWorkoutHtml.indexOf("Slow breathing") <
      cooldownWorkoutHtml.indexOf("Hip flexor stretch"),
    "the workout should use the configured cool-down order",
  );
  changeAction(
    cycleSettingsApp,
    "cooldown-check",
    { day: "monday", item: "core" },
    true,
  );
  changeAction(
    cycleSettingsApp,
    "cooldown-check",
    { day: "monday", item: secondCooldownId },
    true,
  );
  changeAction(
    cycleSettingsApp,
    "cooldown-check",
    { day: "monday", item: firstCooldownId },
    true,
  );
  assert.ok(
    cycleSettingsApp.__elements
      .get("workout-view")
      .innerHTML.includes("cooldown-routine is-complete"),
    "the cool-down pane should complete when every configured item is checked",
  );
  const changeCooldownInterval = (cooldownId, value) =>
    cycleSettingsApp.document._listeners.change[0]({
      target: {
        dataset: { cooldownSetting: "intervalDays", cooldownId },
        value,
        closest: () => null,
      },
    });
  const cooldownIdsShownOn = (day) => {
    selectView(cycleSettingsApp, day);
    return Array.from(
      cycleSettingsApp.__elements
        .get("workout-view")
        .innerHTML.matchAll(/data-action="cooldown-check" data-day="[^"]+" data-item="([^"]+)"/g),
      (match) => match[1],
    );
  };
  const cooldownDays = cycleSettingsApp.Basement45.getState().week.days;
  if (["tuesday", "wednesday", "thursday"].every((day) => !cooldownDays[day].rest)) {
    changeCooldownInterval(secondCooldownId, "2");
    assert.equal(
      cycleSettingsApp.Basement45.getState().cooldownExercises.find(
        (exercise) => exercise.id === secondCooldownId,
      ).intervalDays,
      2,
    );
    assert.ok(
      !cooldownIdsShownOn("tuesday").includes(secondCooldownId),
      "an every-2-days cool-down done Monday should be hidden Tuesday",
    );
    assert.ok(
      cooldownIdsShownOn("tuesday").includes("core"),
      "every-day cool-downs should always be shown",
    );
    assert.ok(
      cooldownIdsShownOn("wednesday").includes(secondCooldownId),
      "an every-2-days cool-down done Monday should return Wednesday",
    );
    changeCooldownInterval(secondCooldownId, "3");
    assert.ok(!cooldownIdsShownOn("wednesday").includes(secondCooldownId));
    assert.ok(cooldownIdsShownOn("thursday").includes(secondCooldownId));
    changeCooldownInterval(secondCooldownId, "1");
    assert.ok(cooldownIdsShownOn("tuesday").includes(secondCooldownId));
  }
  selectView(cycleSettingsApp, "settings");
  clickAction(cycleSettingsApp, "delete-cooldown-exercise", {
    cooldownId: firstCooldownId,
  });
  assert.equal(
    Object.hasOwn(
      cycleSettingsApp.Basement45.getState().week.days.monday.cooldownChecklist,
      firstCooldownId,
    ),
    false,
  );

  // Start the week on this week's Monday so every day is scheduled.
  const cardioSeedState = launchApp().Basement45.getState();
  const thisMonday = new Date();
  thisMonday.setDate(thisMonday.getDate() - ((thisMonday.getDay() + 6) % 7));
  thisMonday.setHours(6, 0, 0, 0);
  cardioSeedState.weekStartedAt = thisMonday.toISOString();
  cardioSeedState.week.startedAt = thisMonday.toISOString();
  const cardioApp = launchApp(JSON.stringify(cardioSeedState));
  selectView(cardioApp, "monday");
  const cardioWorkoutHtml = () =>
    cardioApp.__elements.get("workout-view").innerHTML;
  assert.ok(
    cardioWorkoutHtml().indexOf("cooldown-routine") > 0 &&
      cardioWorkoutHtml().indexOf("cooldown-routine") <
        cardioWorkoutHtml().indexOf("cardio-routine"),
    "the cardio row should follow the auxiliary set",
  );
  assert.ok(cardioWorkoutHtml().includes('data-cardio-remaining="monday">150 min'));
  assert.ok(cardioWorkoutHtml().includes('data-cardio-minutes="monday" value="30"'));
  cardioApp.document._listeners.change[0]({
    target: { value: "45", dataset: { cardioMinutes: "monday" }, closest: () => null },
  });
  changeAction(cardioApp, "complete-cardio", { day: "monday" }, true);
  assert.ok(
    cardioWorkoutHtml().includes('data-cardio-remaining="monday">105 min'),
    "checking off cardio should count the adjusted minutes",
  );
  for (const day of ["tuesday", "wednesday", "thursday"])
    changeAction(cardioApp, "complete-cardio", { day }, true);
  const cardioWeek = cardioApp.Basement45.getState().cardioWeek;
  assert.deepEqual(
    ["monday", "tuesday", "wednesday", "thursday"].map(
      (day) => cardioWeek[day].plannedMinutes,
    ),
    [45, 30, 30, 30],
  );
  cardioApp.document._listeners.change[0]({
    target: { value: "15", dataset: { cardioMinutes: "friday" }, closest: () => null },
  });
  changeAction(cardioApp, "complete-cardio", { day: "friday" }, true);
  selectView(cardioApp, "saturday");
  assert.ok(
    cardioWorkoutHtml().includes('data-cardio-medal="saturday"'),
    "the day after the cardio goal is met should show a gold medal instead of a checkbox",
  );
  assert.ok(!cardioWorkoutHtml().includes('data-action="complete-cardio"'));

  const interactionApp = launchApp();
  const workoutHtml = interactionApp.__elements.get("workout-view").innerHTML;
  assert.ok(html.includes("Your rotation. Your domain. Keep moving."));
  assert.ok(!html.includes("Five days. Three circuits. Done."));
  assert.ok(html.includes("Not connected · basement-45-workouts.json"));
  assert.equal(
    interactionApp.__elements.get("timer-display").textContent,
    "45:00",
  );
  assert.ok(html.includes('data-action="adjust-workout-timer"'));
  assert.ok(workoutHtml.includes("Target muscles"));
  assert.equal((workoutHtml.match(/data-day-target-muscle=/g) || []).length, 5);
  assert.equal(
    (workoutHtml.match(/class="circuit-muscle-list"/g) || []).length,
    3,
  );
  assert.ok(
    workoutHtml.includes('data-action="toggle-rest-day" data-day="monday"'),
    "the active training day should expose its rest control in the workout header",
  );
  assert.ok(
    !interactionApp.__elements
      .get("day-tabs")
      .innerHTML.includes('data-action="toggle-rest-day"'),
    "rest controls should not appear in the sidebar",
  );
  clickAction(interactionApp, "toggle-workout-timer");
  assert.equal(
    interactionApp.Basement45.getState().week.days.monday.timer.startedAt,
    null,
  );
  assert.equal(
    (workoutHtml.match(/data-action="complete-round"/g) || []).length,
    9,
  );
  assert.equal(
    (workoutHtml.match(/data-action="toggle-optional-activator-pane"/g) || [])
      .length,
    3,
  );
  assert.equal(
    (workoutHtml.match(/data-action="complete-optional-activator"/g) || [])
      .length,
    0,
  );
  assert.equal(
    (workoutHtml.match(/data-action="complete-bridge"/g) || []).length,
    0,
  );
  assert.equal((workoutHtml.match(/Total Body activator/g) || []).length, 0);
  assert.ok(!workoutHtml.includes("Between rounds"));
  assert.equal(
    (workoutHtml.match(/data-action="daily-check"/g) || []).length,
    3,
  );
  assert.equal(
    (workoutHtml.match(/data-action="core-check"/g) || []).length,
    0,
  );
  assert.equal(
    (workoutHtml.match(/data-action="cardio-check"/g) || []).length,
    0,
  );
  assert.equal(
    (workoutHtml.match(/data-action="cooldown-check"/g) || []).length,
    1,
    "5 core should be the default cool-down checklist item",
  );
  assert.ok(workoutHtml.includes("5 core"));
  assert.ok(!workoutHtml.includes("20 minutes cardio"));
  assert.ok(
    (workoutHtml.match(/data-action="random-replace"/g) || []).length > 0,
  );
  assert.ok((workoutHtml.match(/class="exercise-note"/g) || []).length > 0);
  assert.equal(
    (workoutHtml.match(/class="equipment-needed"/g) || []).length,
    0,
  );
  assert.equal((workoutHtml.match(/class="slot-label"/g) || []).length, 0);
  assert.ok(!workoutHtml.includes("Target Movement"));
  assert.ok(!workoutHtml.includes("Round exercise"));
  assert.ok(!workoutHtml.includes(">View demo"));
  assert.ok(!workoutHtml.includes("Both sides"));
  assert.ok(!workoutHtml.includes("Shoulder aware"));
  assert.ok(
    (workoutHtml.match(/class="exercise-demo-link"/g) || []).length > 0,
  );
  assert.ok(
    (workoutHtml.match(/data-action="set-preference"/g) || []).length > 0,
  );
  assert.ok(
    (workoutHtml.match(/data-action="toggle-hide-workout"/g) || []).length > 0,
  );
  assert.ok(
    (workoutHtml.match(/data-action="edit-workout-exercise"/g) || []).length >
      0,
  );
  assert.ok(
    (workoutHtml.match(/data-action="toggle-favorite-circuit"/g) || [])
      .length === 3,
  );
  assert.equal(
    (workoutHtml.match(/class="circuit-total-score"/g) || []).length,
    0,
  );
  assert.equal(
    (workoutHtml.match(/class="circuit-rep-total"/g) || []).length,
    3,
  );
  assert.equal((workoutHtml.match(/is-off-target/g) || []).length, 0);
  assert.equal((workoutHtml.match(/is-rep-goal/g) || []).length, 3);
  assert.ok(workoutHtml.includes("30 reps / round"));
  assert.ok(
    (workoutHtml.match(/data-assignment-setting="reps"/g) || []).length > 0,
  );
  assert.ok(
    (workoutHtml.match(/data-assignment-setting="repBasis"/g) || []).length > 0,
  );
  assert.ok(workoutHtml.includes(">one-side</option>"));
  assert.ok(workoutHtml.includes(">two-side</option>"));
  assert.ok(
    workoutHtml.includes("basis-one-side") ||
      workoutHtml.includes("basis-two-side"),
  );
  assert.ok(
    workoutHtml.includes("basis-total") || workoutHtml.includes("basis-each"),
  );
  assert.ok(!workoutHtml.includes('data-assignment-setting="setupScore"'));
  assert.ok(!workoutHtml.includes("Exercise score"));
  assert.ok(!workoutHtml.includes("Total score"));
  assert.ok(!workoutHtml.includes("Focused ·"));
  assert.ok(!workoutHtml.includes("Standard ·"));
  assert.ok(
    workoutHtml.includes(">2 exercises</span>") ||
      workoutHtml.includes(">3 exercises</span>"),
  );
  assert.ok(
    (workoutHtml.match(/data-exercise-setting="effectivenessScore"/g) || [])
      .length > 0,
  );
  assert.ok((workoutHtml.match(/data-setting="loadBasis"/g) || []).length > 0);
  const firstExerciseTopline = workoutHtml.indexOf(
    '<div class="exercise-topline">',
  );
  const firstExerciseTools = workoutHtml.indexOf(
    '<span class="exercise-tools">',
    firstExerciseTopline,
  );
  const firstExerciseTitle = workoutHtml.indexOf(
    '<h3 class="exercise-name">',
    firstExerciseTopline,
  );
  const firstEffectiveness = workoutHtml.indexOf(
    '<label class="effectiveness-score effectiveness-score-field">',
    firstExerciseTools,
  );
  assert.ok(
    firstExerciseTopline >= 0 &&
      firstExerciseTools > firstExerciseTopline &&
      firstEffectiveness > firstExerciseTools &&
      firstExerciseTitle > firstExerciseTools,
    "effectiveness and exercise actions should occupy the first row before the title row",
  );
  assert.equal(
    (workoutHtml.match(/class="exercise-divider"/g) || []).length,
    (workoutHtml.match(/class="exercise-item/g) || []).length - 3,
    "each circuit should render an HR only between its exercises",
  );
  assert.ok(
    (workoutHtml.match(/class="load-progress-mark /g) || []).length > 0,
  );
  assert.ok(!workoutHtml.includes("transition-divider"));
  assert.ok(!html.includes('name="difficultyScore"'));
  assert.ok(!html.includes('name="setupDifficulty"'));
  assert.ok(html.includes('id="replace-body-part"'));
  assert.ok(html.includes('id="replace-equipment"'));
  assert.ok(html.includes('id="replace-sides"'));
  assert.ok(html.includes('data-action="add-exercise-from-replacement"'));
  assert.ok(html.includes('id="exercise-body-part-options"'));
  assert.ok(html.includes('id="exercise-equipment-options"'));
  assert.ok(html.includes('id="exercise-form-error"'));
  assert.ok(html.includes('id="replace-dialog-message"'));
  assert.ok(html.includes('id="exercise-dialog-message"'));
  assert.ok(!html.includes("Primary setup"));
  assert.ok(!html.includes('name="equipment"'));
  assert.ok(html.includes('name="bothSides" /> Two-sided</label'));
  assert.ok(
    !html.includes("Two-sided exercise (listed reps apply to each side)"),
  );
  assert.ok(html.includes('id="equipment-dialog"'));
  assert.ok(html.includes('id="equipment-form"'));
  assert.ok(!html.includes('textarea name="bodyParts"'));
  assert.ok(!html.includes('textarea name="equipmentVarieties"'));
  assert.ok(!html.includes("Compatible movement"));
  assert.ok(!html.includes("Quick transition"));
  assert.ok(!html.includes("Eligible exercises with easy transitions"));
  assert.ok(!workoutHtml.includes(">Neutral<"));
  assert.ok(
    workoutHtml.indexOf('class="round-checks"') <
      workoutHtml.indexOf('class="exercise-cycle"'),
    "the sticky round controls should come before the cycle exercises",
  );
  assert.ok(!workoutHtml.includes("circuit-sticky-progress"));
  assert.match(styles, /\.sidebar\s*{[^}]*position:\s*sticky/s);
  assert.match(
    styles,
    /\.circuit-grid\s*{[^}]*grid-template-columns:\s*repeat\(3, minmax\(0, 1fr\)\)/s,
  );
  assert.match(styles, /\.round-checks\s*{[^}]*position:\s*sticky/s);
  assert.match(
    styles,
    /\.pre-routine:not\(\.is-complete\)\s*{[^}]*position:\s*sticky/s,
  );
  assert.match(
    styles,
    /\.round-checks\s*{[^}]*background:\s*rgb\(215 222 217/s,
  );
  assert.match(
    styles,
    /\.round-check\.is-overdue:not\(:has\(input:checked\)\)/,
  );
  assert.match(styles, /\.compact-field\.has-recommended-weight/);
  assert.doesNotMatch(styles, /\.exercise-score-row\s*{/);
  assert.doesNotMatch(styles, /\.exercise-total-score\s*{/);
  assert.match(styles, /\.circuit-scaling\s*{[^}]*flex-wrap:\s*nowrap/s);
  assert.match(styles, /\.replace-option\s*{[^}]*min-height:\s*76px/s);
  assert.match(styles, /\.library-list\s*{[^}]*overflow-y:\s*auto/s);

  interactionApp.document._listeners.change[0]({
    target: {
      value: "17",
      dataset: {
        assignmentSetting: "reps",
        day: "monday",
        circuit: "0",
        position: "first",
      },
      closest() {
        return null;
      },
    },
  });
  assert.equal(
    interactionApp.Basement45.getState().week.days.monday.circuits[0].first
      .reps,
    "17",
  );
  const offTargetWorkoutHtml =
    interactionApp.__elements.get("workout-view").innerHTML;
  assert.ok(offTargetWorkoutHtml.includes("circuit-rep-total is-off-target"));
  assert.equal((offTargetWorkoutHtml.match(/is-rep-goal/g) || []).length, 2);
  const firstRepBasis =
    interactionApp.Basement45.getState().week.days.monday.circuits[0].first
      .repBasis;
  const changedRepBasis = firstRepBasis === "per_side" ? "total" : "per_side";
  interactionApp.document._listeners.change[0]({
    target: {
      value: changedRepBasis,
      dataset: {
        assignmentSetting: "repBasis",
        day: "monday",
        circuit: "0",
        position: "first",
      },
      closest() {
        return null;
      },
    },
  });
  const changedRepAssignment =
    interactionApp.Basement45.getState().week.days.monday.circuits[0].first;
  assert.equal(changedRepAssignment.reps, "17");
  assert.equal(changedRepAssignment.repBasis, changedRepBasis);
  assert.deepEqual(
    Array.from(interactionApp.Basement45.validateWeek()),
    [],
    "manual rep edits should remain valid even when they exceed the generation budget",
  );

  const equipmentEligibilityApp = launchApp();
  const targetMusclesByDay = {
    monday: ["Quadriceps", "Hamstrings", "Glutes", "Hips", "Calves"],
    tuesday: ["Shoulders", "Rotator cuff"],
    wednesday: ["Chest", "Shoulders", "Triceps"],
    thursday: ["Back", "Lats", "Biceps", "Forearms", "Grip", "Traps"],
    friday: ["Quadriceps", "Hamstrings", "Glutes", "Hips", "Calves"],
    saturday: ["Shoulders", "Rotator cuff"],
    sunday: ["Chest", "Shoulders", "Triceps"],
  };
  for (const [dayId, targetMuscles] of Object.entries(targetMusclesByDay)) {
    clickAction(equipmentEligibilityApp, "replace", {
      day: dayId,
      circuit: "0",
      position: "first",
    });
    const targetMuscleHtml = equipmentEligibilityApp.__elements.get(
      "replacement-target-muscles",
    ).innerHTML;
    for (const muscle of targetMuscles) {
      assert.ok(targetMuscleHtml.includes(`>${muscle}</span>`));
    }
    assert.ok(
      equipmentEligibilityApp.__elements
        .get("replace-equipment")
        .innerHTML.includes('<option value="FT">FT</option>'),
    );
    equipmentEligibilityApp.document._listeners.change[0]({
      target: {
        id: "replace-equipment",
        value: "FT",
        dataset: {},
        closest() {
          return null;
        },
      },
    });
    const resultHtml =
      equipmentEligibilityApp.__elements.get("replace-results").innerHTML;
    const ftIds = [
      ...new Set(
        [...resultHtml.matchAll(/data-exercise-id="([^"]+)"/g)].map(
          (match) => match[1],
        ),
      ),
    ];
    assert.ok(
      ftIds.length > 0,
      `${dayId} eligibility should include FT exercises for its target muscles`,
    );
    const eligibilityState = equipmentEligibilityApp.Basement45.getState();
    const currentId =
      eligibilityState.week.days[dayId].circuits[0].first.exerciseId;
    const usedIds = new Set(
      Object.values(eligibilityState.week.days).flatMap((day) =>
        day.circuits.flatMap((circuit) => [
          circuit.first.exerciseId,
          circuit.second.exerciseId,
          ...circuit.extras.map((assignment) => assignment.exerciseId),
          circuit.optionalActivator?.exerciseId,
        ]),
      ),
    );
    usedIds.delete(currentId);
    // The swap list keeps a circuit on its own muscles: the day's target
    // muscles that the circuit's exercises work.
    const eligibilityCircuit = eligibilityState.week.days[dayId].circuits[0];
    const circuitWorked = new Set(
      [
        eligibilityCircuit.first,
        eligibilityCircuit.second,
        ...eligibilityCircuit.extras,
      ].flatMap(
        (assignment) =>
          [...equipmentEligibilityApp.Basement45.exercises].find(
            (exercise) => exercise.id === assignment.exerciseId,
          )?.body_parts || [],
      ),
    );
    const circuitMuscles = targetMuscles.filter((part) =>
      circuitWorked.has(part),
    );
    const expectedFtIds = [...equipmentEligibilityApp.Basement45.exercises]
      .filter(
        (exercise) =>
          exercise.id !== currentId &&
          !usedIds.has(exercise.id) &&
          !eligibilityState.hiddenExerciseIds.includes(exercise.id) &&
          !eligibilityState.deletedExerciseIds.includes(exercise.id) &&
          exercise.equipment_varieties.includes("Functional trainer") &&
          exercise.body_parts.some((part) => circuitMuscles.includes(part)),
      )
      .map((exercise) => exercise.id)
      .sort();
    assert.deepEqual(
      ftIds.slice().sort(),
      expectedFtIds,
      `${dayId} should list every unused FT exercise matching at least one of the circuit's muscles`,
    );
    assert.ok(resultHtml.includes("<em>Muscles</em>"));
    assert.ok(resultHtml.includes("<em>Equipment</em>"));
    assert.ok(
      ftIds.every((id) => {
        const exercise = equipmentEligibilityApp.Basement45.exercises.find(
          (item) => item.id === id,
        );
        return (
          exercise.equipment_varieties.includes("Functional trainer") &&
          exercise.body_parts.some((part) => targetMuscles.includes(part))
        );
      }),
    );
  }

  clickAction(interactionApp, "toggle-optional-activator-pane", {
    day: "monday",
    circuit: "0",
  });
  const expandedActivatorHtml =
    interactionApp.__elements.get("workout-view").innerHTML;
  assert.equal(
    (expandedActivatorHtml.match(/class="optional-activator-content"/g) || [])
      .length,
    1,
  );
  assert.equal(
    (expandedActivatorHtml.match(/class="exercise-item activator-item/g) || [])
      .length,
    1,
  );
  assert.equal(
    (
      expandedActivatorHtml.match(
        /data-action="complete-optional-activator"/g,
      ) || []
    ).length,
    1,
  );
  assert.ok(!expandedActivatorHtml.includes("Independent of circuit score"));
  changeAction(
    interactionApp,
    "complete-optional-activator",
    { day: "monday", circuit: "0" },
    true,
  );
  assert.equal(
    interactionApp.Basement45.getState().week.days.monday.circuits[0]
      .optionalActivatorCompleted,
    true,
  );
  assert.equal(
    interactionApp.Basement45.getState().week.days.monday.circuits[0].roundsCompleted.every(
      Boolean,
    ),
    false,
  );
  assert.ok(
    interactionApp.__elements
      .get("workout-view")
      .innerHTML.includes("optional-activator-panel is-complete is-expanded"),
  );
  assert.ok(expandedActivatorHtml.includes("<strong>Warm-up set</strong>"));
  assert.ok(!expandedActivatorHtml.includes("Optional total-body activator"));

  // Drop sets: the entered load is set 1 and each later set backs off by the step.
  const setTypeCircuits =
    interactionApp.Basement45.getState().week.days.monday.circuits;
  const circuitZeroIds = new Set(
    [setTypeCircuits[0].first, setTypeCircuits[0].second, ...setTypeCircuits[0].extras]
      .map((assignment) => assignment.exerciseId),
  );
  const setTypePosition = ["first", "second"].find(
    (position) => !circuitZeroIds.has(setTypeCircuits[2][position].exerciseId),
  );
  assert.ok(setTypePosition);
  const setTypeExerciseId = setTypeCircuits[2][setTypePosition].exerciseId;
  const priorSetTypeWeight =
    interactionApp.Basement45.getState().exerciseState[setTypeExerciseId]?.weight ?? "";
  assert.ok(
    !interactionApp.__elements.get("workout-view").innerHTML.includes("set-load-summary"),
    "straight sets should not show a per-set load",
  );
  const changeSetType = (value) =>
    interactionApp.document._listeners.change[0]({
      target: {
        dataset: {
          assignmentSetting: "setType",
          day: "monday",
          circuit: "2",
          position: setTypePosition,
        },
        value,
        closest: () => null,
      },
    });
  assert.ok(
    interactionApp.__elements.get("workout-view").innerHTML.includes('data-assignment-setting="setType"'),
    "every exercise card should offer a set type",
  );
  changeSetType("drop");
  inputSetting(interactionApp, { setting: "weight", exerciseId: setTypeExerciseId }, "50");
  inputSetting(interactionApp, { setting: "setStep", exerciseId: setTypeExerciseId }, "10");
  clickAction(interactionApp, "toggle-optional-activator-pane", { day: "monday", circuit: "0" });
  clickAction(interactionApp, "toggle-optional-activator-pane", { day: "monday", circuit: "0" });
  const dropSetHtml = interactionApp.__elements.get("workout-view").innerHTML;
  assert.equal((dropSetHtml.match(/class="exercise-item set-type-drop/g) || []).length, 1);
  assert.ok(dropSetHtml.includes('<span class="set-type-badge">↓ Drop sets</span>'));
  assert.ok(dropSetHtml.includes("<strong>50 lb</strong><em>set 1 of 3</em>"));
  assert.ok(dropSetHtml.includes("<b>50</b> → <span>40</span> → <span>30</span>"));
  changeSetType("straight");
  inputSetting(interactionApp, { setting: "weight", exerciseId: setTypeExerciseId }, priorSetTypeWeight);

  const scoredCircuit =
    interactionApp.Basement45.getState().week.days.monday.circuits[0];
  const scoredExerciseId = scoredCircuit.first.exerciseId;
  const priorEffectiveness = interactionApp.Basement45.exercises.find(
    (exercise) => exercise.id === scoredExerciseId,
  ).effectiveness_score;
  const updatedEffectiveness = priorEffectiveness === 5 ? 4 : 5;
  changeExerciseEffectiveness(
    interactionApp,
    scoredExerciseId,
    String(updatedEffectiveness),
  );
  assert.equal(
    interactionApp.Basement45.exercises.find(
      (exercise) => exercise.id === scoredExerciseId,
    ).effectiveness_score,
    updatedEffectiveness,
    "effectiveness should be editable directly on a workout card",
  );
  assert.equal(
    interactionApp.Basement45.getState().exerciseEdits[scoredExerciseId]
      .effectivenessScore,
    updatedEffectiveness,
  );
  assert.ok(
    !interactionApp.__elements
      .get("workout-view")
      .innerHTML.includes("Total score"),
  );

  const favoriteOriginalIds = [
    interactionApp.Basement45.getState().week.days.monday.circuits[0].first
      .exerciseId,
    interactionApp.Basement45.getState().week.days.monday.circuits[0].second
      .exerciseId,
    ...interactionApp.Basement45.getState().week.days.monday.circuits[0].extras.map(
      (assignment) => assignment.exerciseId,
    ),
  ];
  clickAction(interactionApp, "toggle-favorite-circuit", {
    day: "monday",
    circuit: "0",
  });
  const favoriteId =
    interactionApp.Basement45.getState().favoriteCircuits[0].id;
  assert.ok(favoriteId);
  assert.equal(
    interactionApp.Basement45.getState().favoriteCircuits[0].name,
    "Test favorite circuit",
  );
  assert.ok(
    !Object.hasOwn(
      interactionApp.Basement45.getState().favoriteCircuits[0].assignments[0],
      "setupScore",
    ),
  );
  assert.equal(
    interactionApp.Basement45.getState().favoriteCircuits[0].assignments[0]
      .reps,
    "17",
  );
  assert.equal(
    interactionApp.Basement45.getState().favoriteCircuits[0].assignments[0]
      .repBasis,
    changedRepBasis,
  );
  clickAction(interactionApp, "delete-circuit-exercise", {
    day: "monday",
    circuit: "0",
    position: "extra-0",
  });
  assert.ok(
    [
      interactionApp.Basement45.getState().week.days.monday.circuits[0].first,
      interactionApp.Basement45.getState().week.days.monday.circuits[0].second,
      ...interactionApp.Basement45.getState().week.days.monday.circuits[0]
        .extras,
    ].every((assignment) => !Object.hasOwn(assignment, "setupScore")),
    "changing circuit composition should not add setup scores",
  );
  const favoriteOverlap = Object.entries(
    interactionApp.Basement45.getState().week.days,
  )
    .filter(([dayId, day]) => dayId !== "monday" && !day.rest)
    .flatMap(([dayId, day]) =>
      day.circuits.flatMap((circuit, circuitIndex) => [
        { dayId, circuitIndex, position: "first", assignment: circuit.first },
        {
          dayId,
          circuitIndex,
          position: "second",
          assignment: circuit.second,
        },
        ...circuit.extras.map((assignment, extraIndex) => ({
          dayId,
          circuitIndex,
          position: `extra-${extraIndex}`,
          assignment,
        })),
      ]),
    )
    .find(
      ({ assignment }) =>
        !assignment.fixed &&
        !assignment.locked &&
        assignment.exerciseId !== favoriteOriginalIds[0],
    );
  assert.ok(favoriteOverlap);
  clickAction(interactionApp, "replace", {
    day: favoriteOverlap.dayId,
    circuit: String(favoriteOverlap.circuitIndex),
    position: favoriteOverlap.position,
  });
  interactionApp.document._listeners.change[0]({
    target: {
      id: "show-all-replacements",
      checked: true,
      closest() {
        return null;
      },
    },
  });
  clickAction(interactionApp, "choose-replacement", {
    exerciseId: favoriteOriginalIds[0],
  });
  clickAction(interactionApp, "open-favorite-circuits", {
    day: "monday",
    circuit: "0",
  });
  assert.ok(
    interactionApp.__elements
      .get("favorite-results")
      .innerHTML.includes("Use circuit"),
  );
  assert.ok(
    !interactionApp.__elements
      .get("favorite-results")
      .innerHTML.includes("Total score"),
  );
  const favoriteUseButton = interactionApp.__elements
    .get("favorite-results")
    .innerHTML.match(
      new RegExp(
        `<button[^>]+data-action="apply-favorite-circuit"[^>]+data-favorite-id="${favoriteId}"[^>]*>`,
      ),
    )?.[0];
  assert.ok(favoriteUseButton);
  assert.ok(
    !favoriteUseButton.includes("disabled"),
    "favorites should remain applicable when an exercise is already used elsewhere",
  );
  clickAction(interactionApp, "apply-favorite-circuit", { favoriteId });
  const favoriteRestoredCircuit =
    interactionApp.Basement45.getState().week.days.monday.circuits[0];
  assert.deepEqual(
    [
      favoriteRestoredCircuit.first.exerciseId,
      favoriteRestoredCircuit.second.exerciseId,
      ...favoriteRestoredCircuit.extras.map(
        (assignment) => assignment.exerciseId,
      ),
    ],
    favoriteOriginalIds,
  );
  assert.ok(
    !Object.hasOwn(favoriteRestoredCircuit.first, "setupScore"),
    "favorites should not restore removed setup scores",
  );
  assert.equal(favoriteRestoredCircuit.first.reps, "17");
  assert.equal(favoriteRestoredCircuit.first.repBasis, changedRepBasis);
  assert.equal(
    favoriteRestoredCircuit.first.rotationRepeat,
    true,
    "a favorite should mark cross-circuit exercise reuse as intentional",
  );
  assert.equal(
    (() => {
      const overlapCircuit =
        interactionApp.Basement45.getState().week.days[favoriteOverlap.dayId]
          .circuits[favoriteOverlap.circuitIndex];
      return favoriteOverlap.position.startsWith("extra-")
        ? overlapCircuit.extras[Number(favoriteOverlap.position.split("-")[1])]
            .exerciseId
        : overlapCircuit[favoriteOverlap.position].exerciseId;
    })(),
    favoriteOriginalIds[0],
    "applying a favorite should not alter the exercise already used elsewhere",
  );
  assert.deepEqual(Array.from(interactionApp.Basement45.validateWeek()), []);
  changeAction(
    interactionApp,
    "complete-round",
    { day: "monday", circuit: "0", round: "0" },
    true,
  );
  changeAction(
    interactionApp,
    "daily-check",
    { day: "monday", item: "stretch" },
    true,
  );
  changeAction(
    interactionApp,
    "cooldown-check",
    { day: "monday", item: "core" },
    true,
  );
  assert.equal(
    interactionApp.Basement45.getState().week.days.monday.circuits[0]
      .roundsCompleted[0],
    true,
  );
  assert.equal(
    interactionApp.Basement45.getState().week.days.monday.preChecklist.stretch,
    true,
  );
  assert.equal(
    interactionApp.Basement45.getState().week.days.monday.cooldownChecklist
      .core,
    true,
  );
  assert.ok(
    interactionApp.__elements
      .get("workout-view")
      .innerHTML.includes("cooldown-routine is-complete"),
    "the default cool-down should complete as soon as 5 core is checked",
  );
  changeAction(
    interactionApp,
    "daily-check",
    { day: "monday", item: "pushups" },
    true,
  );
  changeAction(
    interactionApp,
    "daily-check",
    { day: "monday", item: "pullups" },
    true,
  );
  assert.ok(
    interactionApp.__elements
      .get("workout-view")
      .innerHTML.includes("pre-routine is-complete"),
    "the Before Circuits pane should immediately complete after its final checkbox",
  );
  assert.ok(
    interactionApp.Basement45.getState().week.days.monday.timer.startedAt,
    "the workout timer should automatically start when the final warm-up item is checked",
  );
  clickAction(interactionApp, "toggle-workout-timer");
  assert.equal(
    interactionApp.Basement45.getState().week.days.monday.timer.startedAt,
    null,
  );
  clickAction(interactionApp, "adjust-workout-timer", { minutes: "5" });
  assert.equal(
    interactionApp.Basement45.getState().week.days.monday.timer.durationMs,
    50 * 60 * 1000,
  );
  clickAction(interactionApp, "toggle-workout-timer");
  clickAction(interactionApp, "adjust-workout-timer", { minutes: "5" });
  assert.equal(
    interactionApp.Basement45.getState().week.days.monday.timer.durationMs,
    50 * 60 * 1000,
    "a running timer should have to be paused before adjustment",
  );
  clickAction(interactionApp, "toggle-workout-timer");
  clickAction(interactionApp, "reset-workout-timer");
  assert.deepEqual(
    interactionApp.Basement45.getState().week.days.monday.timer,
    { durationMs: 50 * 60 * 1000, elapsedMs: 0, startedAt: null },
    "reset should preserve the selected duration",
  );
  assert.equal(
    interactionApp.__elements.get("timer-display").textContent,
    "50:00",
  );
  changeAction(
    interactionApp,
    "complete-round",
    { day: "monday", circuit: "0", round: "1" },
    true,
  );
  changeAction(
    interactionApp,
    "complete-round",
    { day: "monday", circuit: "0", round: "2" },
    true,
  );
  assert.ok(
    interactionApp.__elements
      .get("workout-view")
      .innerHTML.includes('class="circuit-card is-complete"'),
    "a circuit should receive the completed-pane class once all three rounds are done",
  );
  for (const assignment of [
    interactionApp.Basement45.getState().week.days.monday.circuits[0].first,
    interactionApp.Basement45.getState().week.days.monday.circuits[0].second,
    ...interactionApp.Basement45.getState().week.days.monday.circuits[0].extras,
  ]) {
    assert.equal(
      interactionApp.Basement45.getState().exerciseState[assignment.exerciseId]
        .loadProgressCount,
      1,
    );
  }

  const noteExerciseId =
    interactionApp.Basement45.getState().week.days.monday.circuits[0].first
      .exerciseId;
  clickAction(interactionApp, "edit-workout-exercise", {
    exerciseId: noteExerciseId,
  });
  assert.ok(
    interactionApp.__elements
      .get("exercise-dialog-title")
      .textContent.startsWith("Edit "),
  );
  clickAction(interactionApp, "close-exercise-dialog");
  inputSetting(
    interactionApp,
    { setting: "notes", exerciseId: noteExerciseId },
    "Keep the tempo controlled",
  );
  inputSetting(
    interactionApp,
    { setting: "measureType", exerciseId: noteExerciseId },
    "seconds",
  );
  inputSetting(
    interactionApp,
    { setting: "weight", exerciseId: noteExerciseId },
    "25",
  );
  inputSetting(
    interactionApp,
    { setting: "loadBasis", exerciseId: noteExerciseId },
    "each",
  );
  assert.equal(
    interactionApp.Basement45.getState().exerciseState[noteExerciseId].notes,
    "Keep the tempo controlled",
  );
  assert.equal(
    interactionApp.Basement45.getState().exerciseState[noteExerciseId]
      .measureType,
    "seconds",
  );
  assert.equal(
    interactionApp.Basement45.getState().exerciseState[noteExerciseId].weight,
    "25",
  );
  assert.equal(
    interactionApp.Basement45.getState().exerciseState[noteExerciseId]
      .loadBasis,
    "each",
  );
  assert.ok(
    interactionApp.__elements
      .get("workout-view")
      .innerHTML.includes(
        `load-basis-select basis-each" data-setting="loadBasis" data-exercise-id="${noteExerciseId}"`,
      ),
    "changing the load basis should apply the distinct each-side color class",
  );
  const scoreOf = (exerciseId) =>
    interactionApp.Basement45.exercises.find(
      (exercise) => exercise.id === exerciseId,
    ).effectiveness_score;
  const noteSpot = { day: "monday", circuit: "0", position: "first" };
  const noteRatingKey = `monday:0:${noteExerciseId}`;
  changeExerciseEffectiveness(interactionApp, noteExerciseId, "2");
  const effectivenessBeforeThumbUp = scoreOf(noteExerciseId);
  clickAction(interactionApp, "set-preference", {
    exerciseId: noteExerciseId,
    ...noteSpot,
    value: "1",
  });
  const effectivenessAfterThumbUp = scoreOf(noteExerciseId);
  assert.equal(
    effectivenessAfterThumbUp,
    effectivenessBeforeThumbUp + 1,
    "thumbs-up should raise effectiveness by one",
  );
  assert.equal(
    interactionApp.Basement45.getState().exerciseRatings[noteRatingKey]
      .direction,
    1,
  );
  assert.match(
    interactionApp.__elements.get("workout-view").innerHTML,
    new RegExp(
      `class="feedback-button active" type="button" data-action="set-preference" data-exercise-id="${noteExerciseId}" data-day="monday" data-circuit="0"`,
    ),
    "the thumb should be highlighted for this appearance of the exercise",
  );
  clickAction(interactionApp, "set-preference", {
    exerciseId: noteExerciseId,
    ...noteSpot,
    value: "1",
  });
  assert.equal(
    scoreOf(noteExerciseId),
    effectivenessBeforeThumbUp,
    "clicking the highlighted thumbs-up again should undo it",
  );
  assert.equal(
    interactionApp.Basement45.getState().exerciseRatings[noteRatingKey],
    undefined,
  );
  clickAction(interactionApp, "set-preference", {
    exerciseId: noteExerciseId,
    ...noteSpot,
    value: "1",
  });
  clickAction(interactionApp, "set-preference", {
    exerciseId: noteExerciseId,
    ...noteSpot,
    value: "-1",
  });
  assert.equal(
    scoreOf(noteExerciseId),
    effectivenessBeforeThumbUp - 1,
    "selecting the opposite thumb should switch around the unrated score instead of stacking",
  );
  clickAction(interactionApp, "set-preference", {
    exerciseId: noteExerciseId,
    ...noteSpot,
    value: "-1",
  });
  assert.equal(scoreOf(noteExerciseId), effectivenessBeforeThumbUp);
  const manualEffectivenessAfterVote = 3;
  clickAction(interactionApp, "set-preference", {
    exerciseId: noteExerciseId,
    ...noteSpot,
    value: "1",
  });
  changeExerciseEffectiveness(
    interactionApp,
    noteExerciseId,
    String(manualEffectivenessAfterVote),
  );
  assert.equal(
    scoreOf(noteExerciseId),
    manualEffectivenessAfterVote,
    "effectiveness should remain manually editable after feedback",
  );
  assert.equal(
    interactionApp.Basement45.getState().exerciseRatings[noteRatingKey],
    undefined,
    "manual effectiveness edits should become the new unrated score",
  );
  clickAction(interactionApp, "set-preference", {
    exerciseId: noteExerciseId,
    ...noteSpot,
    value: "1",
  });
  const savedEffectivenessScore = manualEffectivenessAfterVote + 1;
  assert.equal(scoreOf(noteExerciseId), savedEffectivenessScore);
  const thumbDownExerciseId =
    interactionApp.Basement45.getState().week.days.monday.circuits[0].second
      .exerciseId;
  const effectivenessBeforeThumbDown = scoreOf(thumbDownExerciseId);
  clickAction(interactionApp, "set-preference", {
    exerciseId: thumbDownExerciseId,
    day: "monday",
    circuit: "0",
    position: "second",
    value: "-1",
  });
  assert.equal(
    scoreOf(thumbDownExerciseId),
    Math.max(1, effectivenessBeforeThumbDown - 1),
    "thumbs-down should lower effectiveness by one, capped at one",
  );
  clickAction(interactionApp, "set-preference", {
    exerciseId: thumbDownExerciseId,
    day: "monday",
    circuit: "0",
    position: "second",
    value: "-1",
  });
  assert.equal(
    scoreOf(thumbDownExerciseId),
    effectivenessBeforeThumbDown,
    "clicking the highlighted thumbs-down again should restore the original score",
  );
  assert.ok(
    interactionApp.__elements
      .get("workout-view")
      .innerHTML.includes("has-recommended-weight"),
  );
  clickAction(interactionApp, "toggle-hide-workout", {
    exerciseId: noteExerciseId,
    day: "monday",
    circuit: "0",
    position: "first",
  });
  assert.ok(
    interactionApp.Basement45.getState().hiddenExerciseIds.includes(
      noteExerciseId,
    ),
  );
  const hiddenExerciseReplacementId =
    interactionApp.Basement45.getState().week.days.monday.circuits[0].first
      .exerciseId;
  assert.notEqual(
    hiddenExerciseReplacementId,
    noteExerciseId,
    "hiding a workout exercise should immediately replace it",
  );
  assert.ok(
    !interactionApp.Basement45.getState().hiddenExerciseIds.includes(
      hiddenExerciseReplacementId,
    ),
  );
  clickAction(interactionApp, "toggle-hide-library", {
    exerciseId: noteExerciseId,
  });
  assert.ok(
    !interactionApp.Basement45.getState().hiddenExerciseIds.includes(
      noteExerciseId,
    ),
  );

  const exerciseLookup = new Map(
    interactionApp.Basement45.exercises.map((exercise) => [
      exercise.id,
      exercise,
    ]),
  );
  assert.ok(
    exerciseLookup
      .get("cable-y-raise")
      .equipment_varieties.includes("D-handles"),
  );
  assert.ok(
    exerciseLookup
      .get("kettlebell-swing")
      .equipment_varieties.includes("Kettlebell"),
  );
  const mondayCircuit =
    interactionApp.Basement45.getState().week.days.monday.circuits[0];
  const beforeOrder = [
    mondayCircuit.first,
    mondayCircuit.second,
    ...mondayCircuit.extras,
  ].map((assignment) => assignment.exerciseId);
  let moveIndex = -1;
  for (let index = 0; index < beforeOrder.length - 1; index += 1) {
    const reordered = beforeOrder.slice();
    [reordered[index], reordered[index + 1]] = [
      reordered[index + 1],
      reordered[index],
    ];
    const valid = reordered.every(
      (id, itemIndex) =>
        itemIndex === 0 ||
        !(
          exerciseLookup.get(reordered[itemIndex - 1]).unilateral &&
          exerciseLookup.get(id).unilateral
        ),
    );
    if (valid) {
      moveIndex = index;
      break;
    }
  }
  assert.ok(moveIndex >= 0);
  const movePosition =
    moveIndex === 0
      ? "first"
      : moveIndex === 1
        ? "second"
        : `extra-${moveIndex - 2}`;
  clickAction(interactionApp, "move-exercise", {
    day: "monday",
    circuit: "0",
    position: movePosition,
    direction: "1",
  });
  const afterOrderCircuit =
    interactionApp.Basement45.getState().week.days.monday.circuits[0];
  const afterOrder = [
    afterOrderCircuit.first,
    afterOrderCircuit.second,
    ...afterOrderCircuit.extras,
  ].map((assignment) => assignment.exerciseId);
  assert.notDeepEqual(afterOrder, beforeOrder);
  assert.deepEqual(Array.from(interactionApp.Basement45.validateWeek()), []);

  let randomChanged = false;
  for (const dayId of [
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
  ]) {
    for (
      let circuitIndex = 0;
      circuitIndex < 3 && !randomChanged;
      circuitIndex += 1
    ) {
      for (const position of ["first", "second"]) {
        const before =
          interactionApp.Basement45.getState().week.days[dayId].circuits[
            circuitIndex
          ][position];
        if (before.locked) continue;
        clickAction(interactionApp, "random-replace", {
          day: dayId,
          circuit: String(circuitIndex),
          position,
        });
        const after =
          interactionApp.Basement45.getState().week.days[dayId].circuits[
            circuitIndex
          ][position];
        if (after.exerciseId !== before.exerciseId) {
          randomChanged = true;
          break;
        }
      }
    }
    if (randomChanged) break;
  }
  assert.equal(
    randomChanged,
    true,
    "the random eligible replacement action should change an exercise",
  );
  assert.deepEqual(Array.from(interactionApp.Basement45.validateWeek()), []);

  clickAction(interactionApp, "replace", {
    day: "monday",
    circuit: "1",
    position: "first",
  });
  interactionApp.document._listeners.change[0]({
    target: {
      id: "show-all-replacements",
      checked: true,
      dataset: {},
      closest() {
        return null;
      },
    },
  });
  const hideableReplacementHtml =
    interactionApp.__elements.get("replace-results").innerHTML;
  assert.ok(hideableReplacementHtml.includes('data-action="hide-replacement"'));
  const hideableReplacementIds = [
    ...hideableReplacementHtml.matchAll(/data-exercise-id="([^"]+)"/g),
  ].map((match) => match[1]);
  assert.ok(hideableReplacementIds.length > 0);
  assert.ok(
    interactionApp.__elements
      .get("replace-body-part")
      .innerHTML.includes("All body parts"),
  );
  assert.ok(
    interactionApp.__elements
      .get("replace-equipment")
      .innerHTML.includes("All equipment"),
  );
  const filterExercise = interactionApp.Basement45.exercises.find(
    (exercise) => exercise.id === hideableReplacementIds[0],
  );
  interactionApp.document._listeners.change[0]({
    target: {
      id: "replace-body-part",
      value: filterExercise.body_parts[0],
      dataset: {},
      closest() {
        return null;
      },
    },
  });
  const bodyFilteredIds = [
    ...interactionApp.__elements
      .get("replace-results")
      .innerHTML.matchAll(/data-exercise-id="([^"]+)"/g),
  ].map((match) => match[1]);
  assert.ok(bodyFilteredIds.length > 0);
  assert.ok(
    bodyFilteredIds.every((id) =>
      interactionApp.Basement45.exercises
        .find((exercise) => exercise.id === id)
        .body_parts.includes(filterExercise.body_parts[0]),
    ),
  );
  interactionApp.document._listeners.change[0]({
    target: {
      id: "replace-body-part",
      value: "all",
      dataset: {},
      closest() {
        return null;
      },
    },
  });
  interactionApp.document._listeners.change[0]({
    target: {
      id: "replace-equipment",
      value: filterExercise.equipment_varieties[0],
      dataset: {},
      closest() {
        return null;
      },
    },
  });
  const equipmentFilteredIds = [
    ...interactionApp.__elements
      .get("replace-results")
      .innerHTML.matchAll(/data-exercise-id="([^"]+)"/g),
  ].map((match) => match[1]);
  assert.ok(equipmentFilteredIds.length > 0);
  assert.ok(
    equipmentFilteredIds.every((id) =>
      interactionApp.Basement45.exercises
        .find((exercise) => exercise.id === id)
        .equipment_varieties.includes(filterExercise.equipment_varieties[0]),
    ),
  );
  interactionApp.document._listeners.change[0]({
    target: {
      id: "replace-equipment",
      value: "all",
      dataset: {},
      closest() {
        return null;
      },
    },
  });
  const selectedSideType =
    filterExercise.unilateral ||
    /both sides|per side|\/ side/i.test(
      `${filterExercise.name} ${filterExercise.default_reps}`,
    )
      ? "two_side"
      : "one_side";
  interactionApp.document._listeners.change[0]({
    target: {
      id: "replace-sides",
      value: selectedSideType,
      dataset: {},
      closest() {
        return null;
      },
    },
  });
  const sideFilteredHtml =
    interactionApp.__elements.get("replace-results").innerHTML;
  const sideFilteredIds = [
    ...sideFilteredHtml.matchAll(/data-exercise-id="([^"]+)"/g),
  ].map((match) => match[1]);
  assert.ok(sideFilteredIds.length > 0);
  assert.ok(
    sideFilteredIds.every((id) => {
      const exercise = interactionApp.Basement45.exercises.find(
        (item) => item.id === id,
      );
      const isTwoSide = Boolean(
        exercise.unilateral ||
        /both sides|per side|\/ side/i.test(
          `${exercise.name} ${exercise.default_reps}`,
        ),
      );
      return selectedSideType === "two_side" ? isTwoSide : !isTwoSide;
    }),
    "the replacement side filter should return only the selected side type",
  );
  assert.ok(
    sideFilteredHtml.includes(
      selectedSideType === "two_side" ? "Two-side" : "One-side",
    ),
  );
  interactionApp.document._listeners.change[0]({
    target: {
      id: "replace-sides",
      value: "all",
      dataset: {},
      closest() {
        return null;
      },
    },
  });
  const hiddenReplacementId = hideableReplacementIds[0];
  clickAction(interactionApp, "hide-replacement", {
    exerciseId: hiddenReplacementId,
  });
  assert.ok(
    interactionApp.Basement45.getState().hiddenExerciseIds.includes(
      hiddenReplacementId,
    ),
  );
  assert.ok(
    !interactionApp.__elements
      .get("replace-results")
      .innerHTML.includes(`data-exercise-id="${hiddenReplacementId}"`),
  );
  clickAction(interactionApp, "toggle-hide-library", {
    exerciseId: hiddenReplacementId,
  });
  assert.ok(
    !interactionApp.Basement45.getState().hiddenExerciseIds.includes(
      hiddenReplacementId,
    ),
  );
  clickAction(interactionApp, "choose-replacement", {
    exerciseId: hideableReplacementIds[0],
  });
  assert.deepEqual(Array.from(interactionApp.Basement45.validateWeek()), []);

  const deleteTarget = Object.entries(
    interactionApp.Basement45.getState().week.days,
  )
    .flatMap(([dayId, day]) =>
      day.circuits.map((circuit, circuitIndex) => ({
        dayId,
        circuitIndex,
        circuit,
      })),
    )
    .find(
      ({ circuit }) =>
        circuit.extras.length > 0 &&
        !circuit.extras[circuit.extras.length - 1].locked,
    );
  assert.ok(deleteTarget, "a generated circuit should have a removable extra");
  const deleteCircuitBefore = deleteTarget.circuit;
  const deleteCountBefore = 2 + deleteCircuitBefore.extras.length;
  clickAction(interactionApp, "delete-circuit-exercise", {
    day: deleteTarget.dayId,
    circuit: String(deleteTarget.circuitIndex),
    position: `extra-${deleteCircuitBefore.extras.length - 1}`,
  });
  assert.equal(
    2 +
      interactionApp.Basement45.getState().week.days[deleteTarget.dayId]
        .circuits[deleteTarget.circuitIndex].extras.length,
    deleteCountBefore - 1,
  );
  assert.deepEqual(Array.from(interactionApp.Basement45.validateWeek()), []);

  const addTarget = Object.entries(
    interactionApp.Basement45.getState().week.days,
  )
    .flatMap(([dayId, day]) =>
      day.circuits.map((circuit, circuitIndex) => ({
        dayId,
        circuitIndex,
        circuit,
      })),
    )
    .find(({ circuit }) => circuit.extras.length < 2);
  assert.ok(addTarget, "a generated circuit should allow an added exercise");
  const addCountBefore = addTarget.circuit.extras.length;
  clickAction(interactionApp, "add-round-exercise", {
    day: addTarget.dayId,
    circuit: String(addTarget.circuitIndex),
  });
  assert.equal(
    interactionApp.Basement45.getState().week.days[addTarget.dayId].circuits[
      addTarget.circuitIndex
    ].extras.length,
    addCountBefore + 1,
  );
  assert.deepEqual(Array.from(interactionApp.Basement45.validateWeek()), []);
  const automaticAddReload = launchApp(
    JSON.stringify(interactionApp.Basement45.getState()),
  );
  assert.deepEqual(
    Array.from(automaticAddReload.Basement45.validateWeek()),
    [],
  );
  clickAction(interactionApp, "remove-round-exercise", {
    day: addTarget.dayId,
    circuit: String(addTarget.circuitIndex),
  });
  assert.equal(
    interactionApp.Basement45.getState().week.days[addTarget.dayId].circuits[
      addTarget.circuitIndex
    ].extras.length,
    addCountBefore,
  );

  clickAction(interactionApp, "replace", {
    day: "monday",
    circuit: "0",
    position: "first",
  });
  interactionApp.document._listeners.change[0]({
    target: {
      id: "show-all-replacements",
      checked: false,
      closest() {
        return null;
      },
    },
  });
  const replacementHtml =
    interactionApp.__elements.get("replace-results").innerHTML;
  assert.ok(replacementHtml.includes('class="replace-option"'));
  assert.ok(replacementHtml.includes('data-action="choose-replacement"'));
  assert.ok(
    !replacementHtml.includes('data-exercise-id="decline-dumbbell-press"'),
  );
  interactionApp.document._listeners.change[0]({
    target: {
      id: "show-all-replacements",
      checked: true,
      closest() {
        return null;
      },
    },
  });
  const allReplacementHtml =
    interactionApp.__elements.get("replace-results").innerHTML;
  assert.ok(
    interactionApp.__elements
      .get("replace-description")
      .textContent.includes("including exercises already scheduled this week"),
  );
  const allReplacementIds = [
    ...new Set(
      [...allReplacementHtml.matchAll(/data-exercise-id="([^"]+)"/g)].map(
        (match) => match[1],
      ),
    ),
  ];
  const currentReplacementExerciseId =
    interactionApp.Basement45.getState().week.days.monday.circuits[0].first
      .exerciseId;
  const activeLibraryIds = Array.from(interactionApp.Basement45.exercises)
    .filter(
      (exercise) =>
        exercise.id !== currentReplacementExerciseId &&
        !interactionApp.Basement45.getState().hiddenExerciseIds.includes(
          exercise.id,
        ) &&
        !interactionApp.Basement45.getState().deletedExerciseIds.includes(
          exercise.id,
        ),
    )
    .map((exercise) => exercise.id)
    .sort();
  assert.deepEqual(
    allReplacementIds.slice().sort(),
    activeLibraryIds,
    `show all should expose every active library exercise except the current exercise; missing: ${activeLibraryIds.filter((id) => !allReplacementIds.includes(id)).join(", ")}; unexpected: ${allReplacementIds.filter((id) => !activeLibraryIds.includes(id)).join(", ")}`,
  );
  const scheduledExerciseIds = new Set(
    Object.values(interactionApp.Basement45.getState().week.days).flatMap(
      (day) =>
        day.circuits.flatMap((circuit) => [
          circuit.first.exerciseId,
          circuit.second.exerciseId,
          ...circuit.extras.map((assignment) => assignment.exerciseId),
          circuit.optionalActivator?.exerciseId,
        ]),
    ),
  );
  const scheduledElsewhereId = [...scheduledExerciseIds].find(
    (exerciseId) => exerciseId && exerciseId !== currentReplacementExerciseId,
  );
  assert.ok(allReplacementIds.includes(scheduledElsewhereId));
  const replacementId = allReplacementIds.find(
    (exerciseId) =>
      !scheduledExerciseIds.has(exerciseId) &&
      !replacementHtml.includes(`data-exercise-id="${exerciseId}"`),
  );
  assert.ok(
    replacementId,
    "show all should expose at least one available library exercise",
  );
  const replacementExercise = interactionApp.Basement45.exercises.find(
    (exercise) => exercise.id === replacementId,
  );
  const smithAliasCase = [
    ["smith-machine-bench-press", "smith machine barbel bench pres"],
    [
      "smith-machine-incline-bench-press",
      "incline smith machine barbel bench pres",
    ],
    [
      "smith-machine-decline-bench-press",
      "decline smith machine barbel bench pres",
    ],
  ].find(([exerciseId]) => exerciseId !== currentReplacementExerciseId);
  interactionApp.document._listeners.input[0]({
    target: {
      id: "replace-search",
      value: smithAliasCase[1],
      dataset: {},
    },
  });
  assert.ok(
    interactionApp.__elements
      .get("replace-results")
      .innerHTML.includes(`data-exercise-id="${smithAliasCase[0]}"`),
    "replacement fuzzy search should match exercise aliases",
  );
  const fuzzyQuery = replacementExercise.name
    .split(/\s+/)
    .slice(0, 3)
    .map((word) => (word.length > 3 ? word.slice(0, -1) : word))
    .join(" ");
  interactionApp.document._listeners.input[0]({
    target: {
      id: "replace-search",
      value: fuzzyQuery,
      dataset: {},
    },
  });
  const fuzzyReplacementHtml =
    interactionApp.__elements.get("replace-results").innerHTML;
  assert.ok(
    fuzzyReplacementHtml.includes(`data-exercise-id="${replacementId}"`),
    "replacement search should tolerate partial words and small misspellings",
  );
  clickAction(interactionApp, "choose-replacement", {
    exerciseId: replacementId,
  });
  assert.equal(
    interactionApp.Basement45.getState().week.days.monday.circuits[0].first
      .exerciseId,
    replacementId,
  );
  assert.equal(
    interactionApp.Basement45.getState().week.days.monday.circuits[0].first
      .manualOverride,
    true,
  );
  assert.deepEqual(Array.from(interactionApp.Basement45.validateWeek()), []);
  const manualOverrideReload = launchApp(
    JSON.stringify(interactionApp.Basement45.getState()),
  );
  assert.deepEqual(
    Array.from(manualOverrideReload.Basement45.validateWeek()),
    [],
  );

  const customForm = interactionApp.__elements.get("exercise-form");
  clickAction(interactionApp, "replace", {
    day: "monday",
    circuit: "0",
    position: "first",
  });
  clickAction(interactionApp, "add-exercise-from-replacement");
  assert.equal(interactionApp.__elements.get("exercise-dialog").open, true);
  assert.ok(
    (
      interactionApp.__elements
        .get("exercise-body-part-options")
        .innerHTML.match(/name="bodyParts"/g) || []
    ).length >= 17,
    "the exercise detail form should show a multi-select checkbox for every body part",
  );
  customForm._formData = new Map([
    ["name", "Test supported row"],
    ["aliases", "Supported dumbbell row\nChest-supported DB row"],
    ["category", "Back and Lats"],
    ["bodyParts", "Back\nLats\nBiceps"],
    ["equipment", "Adjustable dumbbell + bench"],
    ["equipmentVarieties", "Dumbbells\nBench\nD-handles"],
    ["movementPattern", "pull"],
    ["movementRole", "compound"],
    ["forceType", "pull"],
    ["defaultReps", "10"],
    ["measureType", "reps"],
    ["defaultLoad", "35"],
    ["loadBasis", "each"],
    ["instructionUrl", ""],
    ["totalBodyActivator", "on"],
    ["bothSides", "on"],
    ["effectivenessScore", "5"],
  ]);
  customForm._listeners.submit[0]({
    preventDefault() {},
    currentTarget: customForm,
  });
  assert.equal(interactionApp.Basement45.getState().customExercises.length, 1);
  assert.equal(
    interactionApp.__elements.get("replace-dialog").open,
    true,
    "saving from the swap should return to the swap",
  );
  assert.equal(
    interactionApp.__elements.get("replace-search").value,
    "Test supported row",
    "the returned swap should focus the newly added exercise",
  );
  assert.equal(
    interactionApp.__elements.get("replace-dialog-message").textContent,
    "Test supported row added and ready to use as the replacement.",
    "messages produced after adding from the swap should render inside the active dialog",
  );
  assert.equal(
    interactionApp.__elements.get("replace-dialog-message").hidden,
    false,
  );
  assert.ok(
    interactionApp.__elements
      .get("replace-results")
      .innerHTML.includes('data-exercise-id="test-supported-row"'),
    "an exercise added from the swap should be immediately available to use",
  );
  assert.deepEqual(
    Array.from(
      interactionApp.Basement45.exercises.find(
        (exercise) => exercise.id === "test-supported-row",
      ).aliases,
    ),
    ["Supported dumbbell row", "Chest-supported DB row"],
  );
  interactionApp.document._listeners.input[0]({
    target: {
      id: "replace-search",
      value: "chest suported db ro",
      dataset: {},
    },
  });
  assert.ok(
    interactionApp.__elements
      .get("replace-results")
      .innerHTML.includes('data-exercise-id="test-supported-row"'),
    "newly saved aliases should be searchable in the active swap",
  );
  assert.deepEqual(
    Array.from(
      interactionApp.Basement45.exercises.find(
        (exercise) => exercise.id === "test-supported-row",
      ).equipment_varieties,
    ),
    ["Bench", "D-handles", "Dumbbells"],
  );
  assert.equal(
    interactionApp.Basement45.exercises.find(
      (exercise) => exercise.id === "test-supported-row",
    ).equipment_label,
    "Bench + D-handles + Dumbbells",
    "the equipment selector should be the source of the displayed setup",
  );
  assert.deepEqual(
    Array.from(
      interactionApp.Basement45.exercises.find(
        (exercise) => exercise.id === "test-supported-row",
      ).body_parts,
    ),
    ["Back", "Lats", "Biceps"],
  );
  assert.equal(
    interactionApp.Basement45.exercises.find(
      (exercise) => exercise.id === "test-supported-row",
    ).total_body_activator,
    true,
  );
  assert.equal(
    interactionApp.Basement45.exercises.find(
      (exercise) => exercise.id === "test-supported-row",
    ).unilateral,
    true,
  );
  assert.equal(
    interactionApp.Basement45.exercises.find(
      (exercise) => exercise.id === "test-supported-row",
    ).effectiveness_score,
    5,
  );
  assert.equal(
    interactionApp.Basement45.getState().exerciseState["test-supported-row"]
      .weight,
    "35",
  );
  assert.equal(
    interactionApp.Basement45.getState().exerciseState["test-supported-row"]
      .loadBasis,
    "each",
  );
  const resumedReplacementId = interactionApp.__elements
    .get("replace-results")
    .innerHTML.match(/data-exercise-id="([^"]+)"/)?.[1];
  assert.ok(resumedReplacementId);
  clickAction(interactionApp, "choose-replacement", {
    exerciseId: resumedReplacementId,
  });
  assert.deepEqual(Array.from(interactionApp.Basement45.validateWeek()), []);

  clickAction(interactionApp, "edit-library", {
    exerciseId: "flat-dumbbell-bench-press",
  });
  customForm._formData = new Map([
    ["name", "Flat dumbbell bench press — edited"],
    ["category", "Chest"],
    ["equipment", "Adjustable dumbbells + bench"],
    ["equipmentVarieties", "Dumbbells\nBench\nD-handles"],
    ["movementPattern", "push"],
    ["movementRole", "compound"],
    ["forceType", "push"],
    ["defaultReps", "8"],
    ["instructionUrl", ""],
    ["notes", "User-edited library note"],
  ]);
  customForm._listeners.submit[0]({
    preventDefault() {},
    currentTarget: customForm,
  });
  assert.equal(
    interactionApp.Basement45.exercises.find(
      (exercise) => exercise.id === "flat-dumbbell-bench-press",
    ).name,
    "Flat dumbbell bench press — edited",
  );
  assert.ok(
    interactionApp.Basement45.getState().exerciseEdits[
      "flat-dumbbell-bench-press"
    ],
  );
  assert.ok(
    interactionApp.Basement45.exercises
      .find((exercise) => exercise.id === "flat-dumbbell-bench-press")
      .equipment_varieties.includes("D-handles"),
  );

  clickAction(interactionApp, "toggle-hide-library", {
    exerciseId: "test-supported-row",
  });
  assert.deepEqual(interactionApp.Basement45.getState().hiddenExerciseIds, [
    "test-supported-row",
  ]);
  clickAction(interactionApp, "delete-library", {
    exerciseId: "test-supported-row",
  });
  assert.deepEqual(interactionApp.Basement45.getState().deletedExerciseIds, [
    "test-supported-row",
  ]);
  const customReloadApp = launchApp(
    JSON.stringify(interactionApp.Basement45.getState()),
  );
  assert.equal(customReloadApp.Basement45.getState().customExercises.length, 1);
  assert.deepEqual(customReloadApp.Basement45.getState().deletedExerciseIds, [
    "test-supported-row",
  ]);
  assert.ok(
    customReloadApp.Basement45.exercises
      .find((exercise) => exercise.id === "flat-dumbbell-bench-press")
      .equipment_varieties.includes("D-handles"),
  );

  const formErrorApp = launchApp();
  clickAction(formErrorApp, "open-add-exercise");
  const bodyWeightForm = formErrorApp.__elements.get("exercise-form");
  bodyWeightForm._formData = new Map([
    ["name", "Test no-equipment press"],
    ["category", "Chest"],
    ["bodyParts", "Chest\nTriceps"],
    ["movementPattern", "push"],
    ["movementRole", "compound"],
    ["forceType", "push"],
    ["defaultReps", "10"],
    ["measureType", "reps"],
    ["effectivenessScore", "3"],
  ]);
  bodyWeightForm._listeners.submit[0]({
    preventDefault() {},
    currentTarget: bodyWeightForm,
  });
  const bodyWeightExercise = formErrorApp.Basement45.exercises.find(
    (exercise) => exercise.id === "test-no-equipment-press",
  );
  assert.deepEqual(Array.from(bodyWeightExercise.equipment_varieties), [
    "Body weight",
  ]);
  assert.equal(bodyWeightExercise.equipment_label, "Body weight");
  clickAction(formErrorApp, "open-add-exercise");
  bodyWeightForm._formData = new Map([
    ["name", "Test no-equipment press"],
    ["category", "Chest"],
  ]);
  bodyWeightForm._listeners.submit[0]({
    preventDefault() {},
    currentTarget: bodyWeightForm,
  });
  assert.equal(
    formErrorApp.__elements.get("exercise-form-error").textContent,
    "An exercise with that name already exists.",
    "exercise form errors should be visible inside the active dialog",
  );
  assert.equal(
    formErrorApp.__elements.get("exercise-form-error").hidden,
    false,
  );

  interactionApp.document._listeners.click[0]({
    target: {
      dataset: { view: "library" },
      closest(selector) {
        return selector === "[data-view]" ? this : null;
      },
    },
  });
  const fullLibraryHtml =
    interactionApp.__elements.get("library-view").innerHTML;
  assert.ok(fullLibraryHtml.includes(">One-sided</span>"));
  assert.ok(fullLibraryHtml.includes(">Two-sided</span>"));
  assert.ok(fullLibraryHtml.includes("side-count one-sided"));
  assert.ok(fullLibraryHtml.includes("side-count two-sided"));
  assert.ok(!fullLibraryHtml.includes(">Both sides</span>"));
  interactionApp.document._listeners.change[0]({
    target: {
      id: "library-equipment",
      value: "D-handles",
      dataset: {},
      closest() {
        return null;
      },
    },
  });
  const dHandleLibraryHtml =
    interactionApp.__elements.get("library-view").innerHTML;
  assert.ok(dHandleLibraryHtml.includes("Cable Y raise"));
  assert.ok(!dHandleLibraryHtml.includes("Back extension machine side bend"));
  assert.ok(!dHandleLibraryHtml.includes('data-setting="measureType"'));
  assert.ok(!dHandleLibraryHtml.includes('data-setting="reps"'));
  assert.ok(!dHandleLibraryHtml.includes('data-setting="weight"'));
  assert.ok(!dHandleLibraryHtml.includes('data-setting="loadBasis"'));
  assert.ok(dHandleLibraryHtml.includes('class="library-actions"'));
  assert.ok(
    !dHandleLibraryHtml.includes('data-action="toggle-activator-library"'),
  );
  const currentLibraryTotal =
    interactionApp.Basement45.exercises.length -
    interactionApp.Basement45.getState().deletedExerciseIds.length;
  assert.ok(
    interactionApp.__elements
      .get("day-tabs")
      .innerHTML.includes(`${currentLibraryTotal} total exercises`),
    "the library tab should show the current total catalog size",
  );
  assert.ok(
    dHandleLibraryHtml.includes(
      `of <strong>${currentLibraryTotal}</strong> exercises showing`,
    ),
  );
  assert.ok(dHandleLibraryHtml.includes('data-action="open-equipment-dialog"'));
  assert.ok(dHandleLibraryHtml.includes(">Edit equipment</button>"));
  assert.ok(!dHandleLibraryHtml.includes("spreadsheet exercises"));
  assert.ok(!dHandleLibraryHtml.includes("equipment additions"));
  interactionApp.document._listeners.change[0]({
    target: {
      id: "library-equipment",
      value: "all",
      dataset: {},
      closest() {
        return null;
      },
    },
  });
  interactionApp.document._listeners.input[0]({
    target: {
      id: "library-search",
      value: "smith machine barbel bench pres",
      selectionStart: 31,
      dataset: {},
    },
  });
  assert.ok(
    interactionApp.__elements
      .get("library-view")
      .innerHTML.includes("Smith machine bench press"),
    "library fuzzy search should match exercise aliases",
  );
  interactionApp.document._listeners.input[0]({
    target: {
      id: "library-search",
      value: "",
      selectionStart: 0,
      dataset: {},
    },
  });
  interactionApp.document._listeners.change[0]({
    target: {
      id: "library-equipment",
      value: "Smith machine",
      dataset: {},
      closest() {
        return null;
      },
    },
  });
  const smithLibraryHtml =
    interactionApp.__elements.get("library-view").innerHTML;
  assert.ok(smithLibraryHtml.includes("Smith machine back squat"));
  assert.ok(smithLibraryHtml.includes("Smith machine front squat"));
  assert.ok(smithLibraryHtml.includes("Smith machine standing calf raise"));
  assert.ok(!smithLibraryHtml.includes("Cable Y raise"));
  interactionApp.document._listeners.change[0]({
    target: {
      id: "library-sort",
      value: "equipment",
      dataset: {},
      closest() {
        return null;
      },
    },
  });
  assert.ok(
    interactionApp.__elements
      .get("library-view")
      .innerHTML.includes('<option value="equipment" selected>'),
  );
  assert.equal(
    customReloadApp.Basement45.exercises.find(
      (exercise) => exercise.id === "flat-dumbbell-bench-press",
    ).name,
    "Flat dumbbell bench press — edited",
  );

  clickAction(interactionApp, "open-equipment-dialog");
  const equipmentForm = interactionApp.__elements.get("equipment-form");
  assert.equal(interactionApp.__elements.get("equipment-dialog").open, true);
  assert.ok(
    interactionApp.__elements
      .get("equipment-catalog-list")
      .innerHTML.includes("FT"),
  );
  equipmentForm._formData = new Map([["equipmentName", "Landmine attachment"]]);
  equipmentForm._listeners.submit[0]({
    preventDefault() {},
    currentTarget: equipmentForm,
  });
  assert.ok(
    interactionApp.Basement45.getState().equipmentCatalog.includes(
      "Landmine attachment",
    ),
  );
  const equipmentCount =
    interactionApp.Basement45.getState().equipmentCatalog.length;
  equipmentForm._formData = new Map([
    ["equipmentName", "  landmine attachment  "],
  ]);
  equipmentForm._listeners.submit[0]({
    preventDefault() {},
    currentTarget: equipmentForm,
  });
  assert.equal(
    interactionApp.Basement45.getState().equipmentCatalog.length,
    equipmentCount,
    "equipment names should be deduplicated case-insensitively",
  );
  equipmentForm._formData = new Map([["equipmentName", "smitch machine"]]);
  equipmentForm._listeners.submit[0]({
    preventDefault() {},
    currentTarget: equipmentForm,
  });
  assert.equal(
    interactionApp.Basement45.getState().equipmentCatalog.length,
    equipmentCount,
    "Smith machine aliases and common misspellings should not create duplicates",
  );

  selectView(interactionApp, "settings");
  const settingsHtml = interactionApp.__elements.get("settings-view").innerHTML;
  assert.equal((settingsHtml.match(/data-cycle-card=/g) || []).length, 0);
  assert.equal(settingsHtml.includes('data-action="add-cycle"'), false);
  assert.ok(settingsHtml.includes('data-action="open-split-dialog"'));
  assert.ok(settingsHtml.includes(">+ Edit splits</button>"));
  assert.ok(settingsHtml.includes("Current split"));
  assert.equal(settingsHtml.includes('data-action="move-cycle"'), false);
  assert.equal(settingsHtml.includes('data-action="delete-cycle"'), false);
  assert.ok(settingsHtml.includes('data-action="toggle-body-part-coverage"'));
  assert.ok(settingsHtml.includes('data-action="add-warmup-exercise"'));
  assert.ok(settingsHtml.includes('data-action="move-warmup-exercise"'));
  assert.ok(settingsHtml.includes('data-action="add-cooldown-exercise"'));
  assert.equal(
    (settingsHtml.match(/data-cooldown-setting="label"/g) || []).length,
    1,
    "5 core should appear as the default editable cool-down exercise",
  );
  assert.ok(settingsHtml.includes('value="5 core"'));
  assert.equal(
    (settingsHtml.match(/data-action="delete-warmup-exercise"/g) || []).length,
    3,
  );
  assert.ok(!settingsHtml.includes("Include this day"));
  assert.ok(!settingsHtml.includes("Arms &amp; upper"));
  assert.equal(
    (settingsHtml.match(/data-cycle-setting="designation"/g) || []).length,
    0,
    "cycle editing should live inside the split manager",
  );
  assert.equal(settingsHtml.includes('data-cycle-setting="target"'), false);
  const mondayIdsBeforeTargetChange =
    interactionApp.Basement45.getState().week.days.monday.circuits.flatMap(
      (circuit) => [
        circuit.first.exerciseId,
        circuit.second.exerciseId,
        ...circuit.extras.map((assignment) => assignment.exerciseId),
      ],
    );
  changeDayTarget(interactionApp, "monday", "total_body");
  const targetedState = interactionApp.Basement45.getState();
  assert.equal(
    targetedState.cycles.find(
      (cycle) => cycle.id === targetedState.week.days.monday.cycleId,
    ).target,
    "total_body",
    interactionApp.__elements.get("toast").textContent,
  );
  assert.equal(targetedState.week.days.monday.target, "total_body");
  const targetedMondayAssignments =
    targetedState.week.days.monday.circuits.flatMap((circuit) => [
      circuit.first,
      circuit.second,
      ...circuit.extras,
    ]);
  assert.notDeepEqual(
    targetedMondayAssignments.map((assignment) => assignment.exerciseId),
    mondayIdsBeforeTargetChange,
    "changing a target should immediately rebuild that day",
  );
  assert.ok(
    targetedMondayAssignments.every((assignment) => {
      const exercise = interactionApp.Basement45.exercises.find(
        (item) => item.id === assignment.exerciseId,
      );
      return (
        exercise.total_body_activator ||
        exercise.movement_role === "total_body" ||
        (exercise.movement_role === "compound" &&
          exercise.force_type !== "other")
      );
    }),
    "a Total Body day should only contain exercises from the Total Body qualification pool",
  );
  assert.deepEqual(Array.from(interactionApp.Basement45.validateWeek()), []);

  const noEquipmentApp = launchApp();
  const noEquipmentCycleId =
    noEquipmentApp.Basement45.getState().week.days.saturday.cycleId;
  changeCycleDesignation(
    noEquipmentApp,
    noEquipmentCycleId,
    "Total Body - No Equipment",
  );
  const noEquipmentState = noEquipmentApp.Basement45.getState();
  assert.equal(
    noEquipmentState.cycles.find(
      (cycle) => cycle.id === noEquipmentState.week.days.saturday.cycleId,
    ).target,
    "total_body_no_equipment",
    noEquipmentApp.__elements.get("toast").textContent,
  );
  assert.equal(
    noEquipmentState.week.days.saturday.target,
    "total_body_no_equipment",
  );
  for (const circuit of noEquipmentState.week.days.saturday.circuits) {
    for (const assignment of [
      circuit.first,
      circuit.second,
      ...circuit.extras,
      circuit.optionalActivator,
    ]) {
      const exercise = noEquipmentApp.Basement45.exercises.find(
        (item) => item.id === assignment.exerciseId,
      );
      assert.equal(
        isExpectedEquipmentFree(exercise),
        true,
        `${exercise.name} should not require equipment in the no-equipment target`,
      );
    }
  }
  assert.deepEqual(Array.from(noEquipmentApp.Basement45.validateWeek()), []);
  const selectedSaturdayBodyParts = [
    "Abs/core",
    "Chest",
    "Quadriceps",
    "Hamstrings",
    "Glutes",
    "Hips",
    "Full body",
  ];
  const settingsCardStub = {
    querySelectorAll() {
      return selectedSaturdayBodyParts.map((part) => ({
        dataset: { cycleBodyPart: part },
      }));
    },
  };
  const saturdayCycleId =
    noEquipmentApp.Basement45.getState().week.days.saturday.cycleId;
  const applyBodyPartsButton = {
    dataset: {
      action: "apply-cycle-body-parts",
      cycleId: saturdayCycleId,
    },
    closest(selector) {
      if (selector === "[data-action]") return this;
      if (selector === ".settings-card") return settingsCardStub;
      return null;
    },
  };
  noEquipmentApp.document._listeners.click[0]({ target: applyBodyPartsButton });
  const bodyPartState = noEquipmentApp.Basement45.getState();
  assert.deepEqual(
    Array.from(
      bodyPartState.cycles.find((cycle) => cycle.id === saturdayCycleId)
        .bodyParts,
    ),
    selectedSaturdayBodyParts,
  );
  assert.ok(
    bodyPartState.week.days.saturday.circuits
      .flatMap((circuit) => [circuit.first, circuit.second, ...circuit.extras])
      .every((assignment) => {
        const exercise = noEquipmentApp.Basement45.exercises.find(
          (item) => item.id === assignment.exerciseId,
        );
        return exercise.body_parts.some((part) =>
          selectedSaturdayBodyParts.includes(part),
        );
      }),
    "day body-part settings should constrain every generated round exercise",
  );
  assert.deepEqual(Array.from(noEquipmentApp.Basement45.validateWeek()), []);
  const scheduleBeforeRest = interactionApp.Basement45.getState();
  clickAction(interactionApp, "toggle-rest-day", { day: "tuesday" });
  const restedSchedule = interactionApp.Basement45.getState();
  assert.equal(restedSchedule.week.days.tuesday.rest, true);
  assert.equal(restedSchedule.week.days.tuesday.circuits.length, 0);
  assert.equal(
    restedSchedule.week.days.wednesday.cycleId,
    scheduleBeforeRest.week.days.tuesday.cycleId,
    "a rest day should defer the pending cycle to the next calendar day",
  );
  assert.ok(
    interactionApp.__elements
      .get("day-tabs")
      .innerHTML.includes('data-view="tuesday"'),
    "rest days should remain visible in the sidebar",
  );
  selectView(interactionApp, "tuesday");
  const restDayHtml = interactionApp.__elements.get("workout-view").innerHTML;
  assert.ok(
    restDayHtml.includes("Train today instead"),
    "a rest day should expose its Train control at the top of the day",
  );
  assert.ok(
    restDayHtml.includes('data-day-cycle-select="true"'),
    "calendar rest days should retain the rotation selector",
  );
  assert.equal(
    (restDayHtml.match(/data-action="toggle-rest-day"/g) || []).length,
    1,
    "the rest-day toggle should not be repeated inside the recovery pane",
  );
  clickAction(interactionApp, "toggle-rest-day", { day: "tuesday" });
  const restoredSchedule = interactionApp.Basement45.getState();
  assert.equal(restoredSchedule.week.days.tuesday.rest, false);
  assert.equal(
    [
      "monday",
      "tuesday",
      "wednesday",
      "thursday",
      "friday",
      "saturday",
      "sunday",
    ]
      .map((dayId) => restoredSchedule.week.days[dayId].cycleId)
      .join("|"),
    [
      "monday",
      "tuesday",
      "wednesday",
      "thursday",
      "friday",
      "saturday",
      "sunday",
    ]
      .map((dayId) => scheduleBeforeRest.week.days[dayId].cycleId)
      .join("|"),
    "removing a rest day should shift the cycle sequence back",
  );
  const guardedRestApp = launchApp();
  changeAction(
    guardedRestApp,
    "complete-round",
    { day: "monday", circuit: "0", round: "0" },
    true,
  );
  guardedRestApp.confirm = () => false;
  clickAction(guardedRestApp, "toggle-rest-day", { day: "monday" });
  assert.equal(
    guardedRestApp.Basement45.getState().week.days.monday.rest,
    false,
    "declining the progress warning should leave the cycle schedule unchanged",
  );
  assert.ok(
    interactionApp.__elements
      .get("day-tabs")
      .innerHTML.includes('data-view="saturday"'),
  );
  changeDayTarget(interactionApp, "saturday", "legs");
  assert.equal(
    interactionApp.Basement45.getState().cycles.find(
      (cycle) =>
        cycle.id ===
        interactionApp.Basement45.getState().week.days.saturday.cycleId,
    ).target,
    "legs",
    interactionApp.__elements.get("toast").textContent,
  );
  assert.equal(
    interactionApp.Basement45.getState().week.days.saturday.target,
    "legs",
  );
  assert.deepEqual(Array.from(interactionApp.Basement45.validateWeek()), []);

  const hiddenFromNextWeek =
    interactionApp.Basement45.getState().week.days.friday.circuits[2].first
      .exerciseId;
  clickAction(interactionApp, "toggle-hide-library", {
    exerciseId: hiddenFromNextWeek,
  });
  interactionApp.__elements.get("new-week-button")._listeners.click[0]();
  const nextWeekIds = Object.values(
    interactionApp.Basement45.getState().week.days,
  ).flatMap((day) =>
    day.circuits.flatMap((circuit) => [
      circuit.first.exerciseId,
      circuit.second.exerciseId,
      ...circuit.extras.map((assignment) => assignment.exerciseId),
    ]),
  );
  assert.ok(
    !nextWeekIds.includes(hiddenFromNextWeek),
    "hidden exercises must not be recommended",
  );

  let directFileContents = "";
  const directFileHandle = {
    name: "workouts.json",
    async queryPermission() {
      return "granted";
    },
    async requestPermission() {
      return "granted";
    },
    async createWritable() {
      return {
        async write(value) {
          directFileContents = value;
        },
        async close() {},
      };
    },
  };
  interactionApp.showSaveFilePicker = async () => directFileHandle;
  await interactionApp.__elements.get("save-button")._listeners.click[0]();
  const directFilePayload = JSON.parse(directFileContents);
  assert.equal(directFilePayload.app, "Basement 45");
  assert.ok(
    interactionApp.__elements
      .get("file-status")
      .textContent.includes("workouts.json"),
  );
  assert.deepEqual(
    { ...directFilePayload.appState.exerciseRatings },
    {},
    "starting a new week should clear thumbs so every exercise can be rated again",
  );
  assert.equal(
    directFilePayload.appState.exerciseState[noteExerciseId].notes,
    "Keep the tempo controlled",
    "personal save files should retain exercise notes",
  );
  assert.equal(
    directFilePayload.appState.exerciseEdits[noteExerciseId].effectivenessScore,
    savedEffectivenessScore,
    "personal save files should retain effectiveness overrides",
  );
  assert.equal(
    Object.hasOwn(directFilePayload, "exerciseLibrary"),
    false,
    "personal save files should not duplicate the built-in exercise catalog",
  );
  assert.ok(
    directFilePayload.appState.cycles.every((cycle) =>
      Array.isArray(cycle.lockedAssignments),
    ),
    "personal save files should retain cycle-locked exercises",
  );
  assert.equal(
    JSON.stringify(
      directFilePayload.appState.cycles.map((cycle) => cycle.lockedAssignments),
    ),
    JSON.stringify(
      interactionApp.Basement45.getState().cycles.map(
        (cycle) => cycle.lockedAssignments,
      ),
    ),
    "personal save files should preserve every locked exercise assignment",
  );
  assert.deepEqual(
    directFilePayload.appState.hiddenExerciseIds,
    interactionApp.Basement45.getState().hiddenExerciseIds,
    "personal save files should retain hidden exercises",
  );
  assert.deepEqual(
    directFilePayload.appState.deletedExerciseIds,
    interactionApp.Basement45.getState().deletedExerciseIds,
    "personal save files should retain deleted exercises",
  );
  assert.equal(
    interactionApp.__elements.get("save-state").hidden,
    true,
    "saving should clear the unsaved-changes marker",
  );
  const savedFileContents = directFileContents;
  clickAction(interactionApp, "add-warmup-exercise");
  assert.equal(
    interactionApp.__elements.get("save-state").hidden,
    false,
    "a change after saving should show the unsaved-changes marker",
  );
  await new Promise((resolve) => setTimeout(resolve, 900));
  assert.equal(
    directFileContents,
    savedFileContents,
    "changes should only reach the workout file when Save is pressed",
  );
  await interactionApp.__elements.get("save-button")._listeners.click[0]();
  assert.notEqual(directFileContents, savedFileContents);
  assert.equal(interactionApp.__elements.get("save-state").hidden, true);
  const personalReloadApp = launchApp();
  await personalReloadApp.__elements.get("load-input")._listeners.change[0]({
    target: {
      files: [
        {
          name: "personal-data.json",
          async text() {
            return directFileContents;
          },
        },
      ],
    },
  });
  assert.equal(
    personalReloadApp.Basement45.getState().exerciseState[noteExerciseId].notes,
    "Keep the tempo controlled",
  );
  assert.equal(
    personalReloadApp.Basement45.exercises.find(
      (exercise) => exercise.id === noteExerciseId,
    ).effectiveness_score,
    savedEffectivenessScore,
    "personal JSON should reload effectiveness overrides without an embedded catalog",
  );
  assert.deepEqual(
    Array.from(personalReloadApp.Basement45.getState().hiddenExerciseIds),
    Array.from(directFilePayload.appState.hiddenExerciseIds),
  );
  assert.deepEqual(Array.from(personalReloadApp.Basement45.validateWeek()), []);

  let roundTripState;
  for (let sequence = 0; sequence < 10; sequence += 1) {
    const multiWeekApp = launchApp();
    for (let week = 2; week <= 15; week += 1) {
      const expectedWeekStartCycleId =
        multiWeekApp.Basement45.getState().nextCycleId;
      const newWeekButton = multiWeekApp.__elements.get("new-week-button");
      newWeekButton._listeners.click[0]();
      const current = multiWeekApp.Basement45.getState();
      assert.equal(
        current.weekNumber,
        week,
        multiWeekApp.__elements.get("toast").textContent,
      );
      assert.equal(current.weekStartCycleId, expectedWeekStartCycleId);
      assert.deepEqual(Array.from(current.week.restDayIds), []);
      assert.ok(
        Object.values(current.week.days).every((day) =>
          day.circuits.every(
            (circuit) =>
              circuit.roundsCompleted.every((round) => !round) &&
              !circuit.optionalActivatorCompleted &&
              Boolean(circuit.optionalActivator) &&
              !circuit.completionCredited,
          ),
        ),
        "a new week should have blank round checkmarks",
      );
      assert.deepEqual(Array.from(multiWeekApp.Basement45.validateWeek()), []);
    }
    roundTripState = multiWeekApp.Basement45.getState();
  }

  const reloadedApp = launchApp(JSON.stringify(roundTripState));
  assert.deepEqual(Array.from(reloadedApp.Basement45.validateWeek()), []);
  assert.equal(
    reloadedApp.Basement45.getState().weekNumber,
    15,
    "local JSON state should survive a reload",
  );

  const separateCoreState = JSON.parse(JSON.stringify(roundTripState));
  delete separateCoreState.cooldownExercises;
  for (const [dayId, day] of Object.entries(separateCoreState.week.days)) {
    delete day.cooldownChecklist;
    day.coreCompleted = dayId === "monday";
  }
  const migratedCoreApp = launchApp(JSON.stringify(separateCoreState));
  const migratedCoreState = migratedCoreApp.Basement45.getState();
  assert.equal(migratedCoreState.cooldownExercises[0].id, "core");
  assert.equal(migratedCoreState.cooldownExercises[0].label, "5 core");
  assert.equal(
    migratedCoreState.week.days.monday.cooldownChecklist.core,
    true,
    "the former standalone Core completion should migrate into the cool-down checklist",
  );
  assert.equal(
    Object.hasOwn(migratedCoreState.week.days.monday, "coreCompleted"),
    false,
  );

  const duplicateCoreState = JSON.parse(JSON.stringify(roundTripState));
  duplicateCoreState.cooldownExercises = [
    { id: "core", label: "Core complete" },
    { id: "cooldown-1", label: "5 core" },
  ];
  for (const [dayId, day] of Object.entries(duplicateCoreState.week.days)) {
    day.cooldownChecklist = {
      core: false,
      "cooldown-1": dayId === "monday",
    };
  }
  const deduplicatedCoreApp = launchApp(JSON.stringify(duplicateCoreState));
  const deduplicatedCoreState = deduplicatedCoreApp.Basement45.getState();
  assert.deepEqual(
    Array.from(deduplicatedCoreState.cooldownExercises, (exercise) => ({
      id: exercise.id,
      label: exercise.label,
    })),
    [{ id: "core", label: "5 core" }],
    "Core complete and 5 core should collapse into one 5 core cool-down",
  );
  assert.equal(
    deduplicatedCoreState.week.days.monday.cooldownChecklist.core,
    true,
    "deduplicating the core cool-down should preserve completion",
  );

  const retiredTargetState = JSON.parse(JSON.stringify(roundTripState));
  retiredTargetState.cycles.unshift({
    id: "retired-arms-cycle",
    name: "Retired upper cycle",
    target: "arms_upper",
    bodyParts: [],
    description: "Legacy Arms & upper cycle",
    circuitExerciseCounts: [2, 2, 2],
    lockedAssignments: [],
  });
  retiredTargetState.weekStartCycleId = "retired-arms-cycle";
  retiredTargetState.week.startCycleId = "retired-arms-cycle";
  const retiredTargetApp = launchApp(JSON.stringify(retiredTargetState));
  const migratedTargetState = retiredTargetApp.Basement45.getState();
  assert.equal(migratedTargetState.weekNumber, retiredTargetState.weekNumber);
  assert.equal(migratedTargetState.cycles.length, 4);
  assert.ok(
    migratedTargetState.cycles.every((cycle) => cycle.target !== "arms_upper"),
    "legacy Arms & upper cycles should be removed from current v18 state",
  );
  assert.deepEqual(Array.from(retiredTargetApp.Basement45.validateWeek()), []);

  const overdueState = JSON.parse(JSON.stringify(roundTripState));
  overdueState.week.days.monday.preChecklist = {
    stretch: true,
    pushups: true,
    pullups: true,
  };
  overdueState.week.days.monday.timer = {
    durationMs: 45 * 60 * 1000,
    elapsedMs: 5 * 60 * 1000,
    startedAt: null,
  };
  const overdueApp = launchApp(JSON.stringify(overdueState));
  assert.equal(overdueApp.__elements.get("timer-toggle").textContent, "Resume");
  assert.equal(
    (
      overdueApp.__elements
        .get("workout-view")
        .innerHTML.match(/class="round-check is-overdue"/g) || []
    ).length,
    1,
    "only the first unchecked round should be overdue at the five-minute deadline",
  );

  const scaledDeadlineState = JSON.parse(JSON.stringify(overdueState));
  scaledDeadlineState.week.days.monday.timer = {
    durationMs: 90 * 60 * 1000,
    elapsedMs: 5 * 60 * 1000,
    startedAt: null,
  };
  const scaledDeadlineApp = launchApp(JSON.stringify(scaledDeadlineState));
  assert.equal(
    (
      scaledDeadlineApp.__elements
        .get("workout-view")
        .innerHTML.match(/class="round-check is-overdue"/g) || []
    ).length,
    0,
    "round deadlines should scale when more workout time is added",
  );

  const timerApp = launchApp();
  for (const item of ["stretch", "pushups", "pullups"]) {
    changeAction(timerApp, "daily-check", { day: "monday", item }, true);
  }
  assert.ok(
    timerApp.Basement45.getState().week.days.monday.timer.startedAt,
    "finishing the warm-up should start the circuit timer without another click",
  );
  for (let circuit = 0; circuit < 3; circuit += 1) {
    for (let round = 0; round < 3; round += 1) {
      changeAction(
        timerApp,
        "complete-round",
        { day: "monday", circuit: String(circuit), round: String(round) },
        true,
      );
    }
  }
  assert.equal(
    timerApp.Basement45.getState().week.days.monday.timer.startedAt,
    null,
  );
  assert.ok(
    timerApp.__elements
      .get("workout-view")
      .innerHTML.includes("3 of 3 circuits complete"),
  );

  const loadProgressState = timerApp.Basement45.getState();
  const progressedExerciseId =
    loadProgressState.week.days.monday.circuits[0].first.exerciseId;
  loadProgressState.exerciseState[progressedExerciseId].weight = "25";
  loadProgressState.exerciseState[progressedExerciseId].loadProgressCount = 4;
  const loadProgressApp = launchApp(JSON.stringify(loadProgressState));
  assert.ok(
    loadProgressApp.__elements
      .get("workout-view")
      .innerHTML.includes('data-action="increase-load"'),
  );
  assert.equal(
    (
      loadProgressApp.__elements
        .get("workout-view")
        .innerHTML.match(/load-progress-mark is-complete/g) || []
    ).length >= 4,
    true,
  );
  loadProgressApp.prompt = () => "30";
  clickAction(loadProgressApp, "increase-load", {
    exerciseId: progressedExerciseId,
  });
  assert.equal(
    loadProgressApp.Basement45.getState().exerciseState[progressedExerciseId]
      .weight,
    "30",
  );
  assert.equal(
    loadProgressApp.Basement45.getState().exerciseState[progressedExerciseId]
      .loadProgressCount,
    0,
  );
  assert.ok(
    !loadProgressApp.__elements
      .get("workout-view")
      .innerHTML.includes('data-action="increase-load"'),
  );

  const legacyState = JSON.parse(JSON.stringify(roundTripState));
  legacyState.version = 17;
  const freshFromLegacyApp = launchApp(JSON.stringify(legacyState));
  assert.equal(freshFromLegacyApp.Basement45.getState().version, 19);
  assert.equal(
    freshFromLegacyApp.Basement45.getState().weekNumber,
    legacyState.weekNumber,
    "an app update should normalize and retain older browser-local progress",
  );
  assert.equal(freshFromLegacyApp.Basement45.getState().cycles.length, 4);
  assert.deepEqual(
    Array.from(freshFromLegacyApp.Basement45.validateWeek()),
    [],
  );

  const migratedLegacyFileApp = launchApp();
  await migratedLegacyFileApp.__elements
    .get("load-input")
    ._listeners.change[0]({
      target: {
        files: [
          {
            name: "legacy-v17.json",
            async text() {
              return JSON.stringify({
                app: "Basement 45",
                schemaVersion: 17,
                appState: legacyState,
              });
            },
          },
        ],
      },
    });
  assert.deepEqual(
    Array.from(migratedLegacyFileApp.Basement45.validateWeek()),
    [],
    "older personal JSON should migrate against the current built-in catalog",
  );

  const portableApp = launchApp();
  const portableState = portableApp.Basement45.getState();
  await portableApp.__elements.get("load-input")._listeners.change[0]({
    target: {
      files: [
        {
          name: "portable-save.json",
          async text() {
            return JSON.stringify({
              app: "Basement 45",
              schemaVersion: 18,
              appState: portableState,
              exerciseLibrary: [
                {
                  id: "portable-missing-exercise",
                  name: "Portable missing exercise",
                  primary_body_part: "Core",
                  equipment_label: "Physio ball + body weight",
                  equipment_varieties: ["Physio ball", "Body weight"],
                  movement_pattern: "isometric",
                  movement_role: "bridge",
                  force_type: "isometric",
                  default_reps: "30 sec",
                  unilateral: false,
                  difficulty_score: 2,
                  setup_difficulty: 1,
                  effectiveness_score: 4,
                },
              ],
            });
          },
        },
      ],
    },
  });
  assert.ok(
    portableApp.Basement45.exercises.some(
      (exercise) => exercise.id === "portable-missing-exercise",
    ),
  );

  console.log(
    "Smoke test passed randomized starts, 140 continuous cycle weeks, rest-day shifting, cross-week continuation, cycle locks and management, target/body-part generation, replacement filters and fuzzy search, personal-data-only and legacy portable JSON handling, circuit favorites, effectiveness scoring and reversible feedback, expandable optional activators, rep/load basis and progression, master equipment, equipment varieties, automatic/adjustable workout timing, direct-file save, editing, and settings.",
  );
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
