// A question this turn's needs_you linked is not named again at its end (issue #928). The developer wrote about
// something else while Q4 was open; the agent answered, and its needs_you pointed at Q4 (questions: ["Q4"]), so the
// developer has just been told Q4 is waiting. The turn end still said "Q4 is still open: if their message answered it,
// call record_answer", the agent could only write a short "still waiting" line, and Paseo showed that line in place of
// the real answer. A question the turn did not link is still named (invariant 280), and "card" still goes once
// needs_you replaced it (invariant 432, tests/no-record-answer-loop.test.ts).
import test from "node:test";
import assert from "node:assert/strict";
import { turnEndDecision } from "../shared/turn-checks.mjs";
// @ts-expect-error plain JS hook, generated into hook-source.ts
import { stopDecision } from "../server/agent-hook.mjs";
import { turnEndCheck } from "../server/turn-end";

const T0 = Date.parse("2026-12-01T09:00:00.000Z");
const base = { trigger: "event" as const, role: "main" as const, root: true, nudgeOn: true, changed: false, synced: false, needsYouCalled: true, askedElsewhere: false, bookkeeping: false, developerTurn: true, due: [], receipt: {}, now: T0 };

test("a question the turn's needs_you linked is not named; one it didn't link still is", () => {
  const linked = turnEndDecision({ ...base, stillOpen: ["Q4"], linked: ["Q4"] });
  assert.deepEqual(linked.stillOpen, []);
  assert.equal(linked.any, false, "nothing to say, so the agent's answer stays the last message");
  assert.deepEqual(turnEndDecision({ ...base, stillOpen: ["Q4", "Q5"], linked: ["Q4"] }).stillOpen, ["Q5"], "invariant 280: an unlinked open question is still named");
  assert.deepEqual(turnEndDecision({ ...base, stillOpen: ["Q4"], linked: [] }).stillOpen, ["Q4"], "a needs_you that linked nothing doesn't silence the question");
  assert.deepEqual(turnEndDecision({ ...base, stillOpen: ["Q4", "card"], linked: ["Q4"] }).stillOpen, [], "card goes too: needs_you replaced it (invariant 432)");
});

test("the Stop hook reads the linked questions from this turn's needs_you record only", () => {
  const facts = { workspace: { id: "w-acme" }, contributor: false, root: true, brief: { enable_inbox: true, enable_brief_nudge: true }, agentId: "a1",
    turn: { startedAt: T0 }, synced: null, due: [], receipt: {}, now: T0 + 60_000, replied: { at: T0, ids: ["Q4"] } };
  const thisTurn = stopDecision({ ...facts, called: { at: T0 + 1, turnId: "t2", call: { kind: "decision", ask: "Waiting on your answer to Q4" }, questionIds: ["Q4"] } });
  assert.deepEqual(thisTurn.stillOpen, []);
  assert.equal(thisTurn.any, false, "no Stop continuation");
  const earlier = stopDecision({ ...facts, called: { at: T0 - 120_000, turnId: "t1", call: { kind: "decision", ask: "Waiting on your answer to Q4" }, questionIds: ["Q4"] } });
  assert.deepEqual(earlier.stillOpen, ["Q4"], "an earlier turn's needs_you says nothing about this one");
  const legacy = stopDecision({ ...facts, called: { at: T0 + 1, turnId: "t2", call: { kind: "done", ask: "Nothing needed." } } });
  assert.deepEqual(legacy.stillOpen, ["Q4"], "a record without questionIds linked nothing");
});

test("the turn-end event says the same as the Stop hook", () => {
  const items = [{ type: "user_message", text: "Unrelated: why is the banner blue?" }, { type: "assistant_message", text: "It follows the theme." }];
  const input = { provider: "opencode", entry: { role: "main" as const, workspaceId: "w-acme" }, items, startedAt: T0, syncedAt: null, needsYouAt: T0 + 1, nudge: true, receipt: {}, now: T0 + 60_000, stillOpen: ["Q4"] };
  assert.equal(turnEndCheck({ ...input, needsYouQuestionIds: ["Q4"] }).text, null);
  assert.match(turnEndCheck({ ...input, needsYouQuestionIds: [] }).text ?? "", /Q4 is still open/);
  assert.match(turnEndCheck({ ...input, needsYouAt: T0 - 120_000, needsYouQuestionIds: ["Q4"] }).text ?? "", /Q4 is still open/, "an earlier turn's needs_you");
});
