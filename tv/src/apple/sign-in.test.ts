import assert from "node:assert/strict";
import { test } from "node:test";
import { waitForApproval } from "./sign-in.ts";

/** Answers each check in turn, and records how long it waited before each. */
async function run(...answers: (string | Error)[]) {
  const waits: number[] = [];
  const outcome = await waitForApproval(
    5,
    async () => {
      const answer = answers.shift();
      if (answer === undefined) throw new Error("Checked too often");
      if (answer instanceof Error) throw answer;
      return answer;
    },
    async (seconds) => void waits.push(seconds),
  );
  return { outcome, waits, unused: answers.length };
}

test("keeps checking until the phone approves", async () => {
  assert.deepEqual(await run("pending", "pending", "signed_in"), {
    outcome: "signed_in",
    waits: [5, 5, 5],
    unused: 0,
  });
});

test("checks less often when asked to", async () => {
  const { waits } = await run("slow_down", "pending", "signed_in");
  assert.deepEqual(waits, [5, 10, 10]);
});

test("stops when the code can no longer work", async () => {
  for (const status of ["expired", "denied", "no_family"]) {
    const { outcome, unused } = await run(status, "signed_in");
    assert.equal(outcome, status);
    assert.equal(unused, 1);
  }
});

test("rides out a short network fault, and gives up on a long one", async () => {
  const fault = new Error("offline");
  assert.equal(
    (await run(fault, fault, "pending", fault, fault, "signed_in")).outcome,
    "signed_in",
  );
  assert.equal(
    (await run(fault, fault, fault, fault, fault)).outcome,
    "unavailable",
  );
});
