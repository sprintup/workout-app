import assert from "node:assert/strict";
import { test } from "node:test";
import { toggleFavoriteCircuit } from "../../src/interactors/favorites/toggle-favorite-circuit";
import { setAssignmentReps } from "../../src/interactors/workout/set-assignment-reps";
import { appliedFavorite } from "../../src/services/favorites";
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
