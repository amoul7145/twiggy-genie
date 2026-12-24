import test from "node:test";
import assert from "node:assert/strict";
import { violations } from "../lib/safety.ts";
import { statusAt } from "../lib/status.ts";

const dish = (veg_type: "veg" | "egg" | "nonveg", jain_friendly: boolean, allergens: string[] = []) =>
  ({ veg_type, jain_friendly, allergens });

test("'nuts' blocks peanut and tree_nut", () => {
  assert.equal(violations(dish("veg", true, ["peanut", "tree_nut"]), "veg", ["nuts"]).length, 2);
});
test("diets are enforced", () => {
  assert.ok(violations(dish("egg", false), "veg", []).length);
  assert.ok(violations(dish("veg", false), "jain", []).length);
  assert.equal(violations(dish("egg", false), "eggetarian", []).length, 0);
});
test("order status follows the order's age", () => {
  assert.equal(statusAt(10, false), "PLACED");
  assert.equal(statusAt(400, false), "DELIVERED");
  assert.equal(statusAt(10, true), "CANCELLED");
});
