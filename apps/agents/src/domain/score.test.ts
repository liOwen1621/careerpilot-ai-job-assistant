import assert from "node:assert/strict";
import test from "node:test";

import type { JobRequirement, RequirementMatch } from "./schemas.js";
import { ScoreInputError, calculateMatchScore } from "./score.js";

function requirement(id: string, weight: number): JobRequirement {
  return {
    id,
    category: "skill",
    description: `岗位要求 ${id}`,
    weight,
    mustHave: false,
  };
}

function match(
  requirementId: string,
  level: RequirementMatch["level"],
  evidenceIds: string[] = level === "missing" ? [] : [`ev-${requirementId}`],
): RequirementMatch {
  return {
    requirementId,
    level,
    evidenceIds,
    explanation: `${level} match`,
    confidence: 0.9,
  };
}

test("calculateMatchScore applies the four documented match coefficients", () => {
  const requirements = [
    requirement("strong", 25),
    requirement("partial", 25),
    requirement("weak", 25),
    requirement("missing", 25),
  ];
  const matches = [
    match("strong", "strong"),
    match("partial", "partial"),
    match("weak", "weak"),
    match("missing", "missing"),
  ];

  const result = calculateMatchScore(requirements, matches);

  assert.equal(result.total, 46);
  assert.deepEqual(
    result.items.map((item) => item.coefficient),
    [1, 0.6, 0.25, 0],
  );
});

test("calculateMatchScore normalizes arbitrary positive weights to 100", () => {
  const result = calculateMatchScore(
    [requirement("a", 1), requirement("b", 3)],
    [match("a", "strong"), match("b", "missing")],
  );

  assert.equal(result.total, 25);
  assert.deepEqual(
    result.items.map((item) => item.normalizedWeight),
    [25, 75],
  );
});

test("calculateMatchScore treats an unmapped requirement as missing", () => {
  const result = calculateMatchScore(
    [requirement("mapped", 50), requirement("unmapped", 50)],
    [match("mapped", "strong")],
  );

  assert.equal(result.total, 50);
  assert.equal(result.items[1]?.level, "missing");
  assert.equal(result.items[1]?.points, 0);
});

test("calculateMatchScore rejects an empty requirement list", () => {
  assert.throws(() => calculateMatchScore([], []), ScoreInputError);
});

test("calculateMatchScore rejects non-positive requirement weights", () => {
  assert.throws(
    () =>
      calculateMatchScore(
        [requirement("invalid", 0)],
        [match("invalid", "strong")],
      ),
    ScoreInputError,
  );
});

test("calculateMatchScore rejects a strong match with no cited evidence", () => {
  assert.throws(
    () =>
      calculateMatchScore(
        [requirement("agent", 100)],
        [match("agent", "strong", [])],
      ),
    ScoreInputError,
  );
});

test("calculateMatchScore caps rounded totals inside the 0 to 100 range", () => {
  const result = calculateMatchScore(
    [requirement("only", 0.1)],
    [match("only", "strong")],
  );

  assert.equal(result.total, 100);
  assert.equal(result.items[0]?.points, 100);
});

test("calculateMatchScore rounds only after summing full-precision contributions", () => {
  const requirements = Array.from({ length: 300 }, (_, index) =>
    requirement(`req-${index}`, 1),
  );
  const matches = requirements.map((item) => match(item.id, "strong"));

  const result = calculateMatchScore(requirements, matches);

  assert.equal(result.total, 100);
});
