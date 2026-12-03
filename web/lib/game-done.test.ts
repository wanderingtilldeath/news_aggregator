import assert from "node:assert/strict";
import { doneToday, msToNextPuzzle, untilText } from "./game-done.ts";

assert.deepEqual(doneToday("2026-12-03|wordle,bee", "2026-12-03"), ["wordle", "bee"]);
assert.deepEqual(doneToday("2026-12-02|wordle", "2026-12-03"), [], "another day counts as empty");
assert.deepEqual(doneToday("", "2026-12-03"), []);
assert.equal(msToNextPuzzle(Date.UTC(2026, 11, 3, 0, 0, 0)), 86_400_000);
assert.equal(msToNextPuzzle(Date.UTC(2026, 11, 3, 18, 30, 0)), 5.5 * 3_600_000);
assert.equal(untilText(5.5 * 3_600_000), "5 h 30 min");
assert.equal(untilText(42 * 60_000), "42 min");
assert.equal(untilText(10), "1 min");
console.log("game-done: ok");
