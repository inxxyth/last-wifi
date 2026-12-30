import assert from "node:assert/strict";
import { test } from "node:test";
import { rankResources } from "../src/import/resources.ts";

test("ranking counts each question once and keeps shared blockers explicit", () => {
  const resources = [
    { id: "readings", status: "required", notes: "", questionIds: ["q1", "q2", "q2"] },
    { id: "chart", status: "required", notes: "", questionIds: ["q2"] },
    { id: "extra", status: "optional", notes: "", questionIds: ["q1"] },
  ];
  assert.deepEqual(rankResources(resources, ["q1", "q2"]).map(({ resource, affected, unlocked }) =>
    [resource.id, affected, unlocked]), [["readings", 2, 1], ["chart", 1, 0]]);
  resources[0].notes = "13 °C";
  assert.equal(rankResources(resources, ["q1", "q2"])[0].unlocked, 1);
});
