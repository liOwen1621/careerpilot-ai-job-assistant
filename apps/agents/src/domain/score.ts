import { tool } from "@langchain/core/tools";
import { z } from "zod";

import {
  JobRequirementSchema,
  RequirementMatchSchema,
  type JobRequirement,
  type MatchLevel,
  type RequirementMatch,
} from "./schemas.js";

const MATCH_COEFFICIENTS: Record<MatchLevel, number> = {
  strong: 1,
  partial: 0.6,
  weak: 0.25,
  missing: 0,
};

export type ScoreItem = {
  requirementId: string;
  level: MatchLevel;
  normalizedWeight: number;
  coefficient: number;
  points: number;
  evidenceIds: string[];
  explanation: string;
};

export type ScoreBreakdown = {
  total: number;
  items: ScoreItem[];
};

export class ScoreInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ScoreInputError";
  }
}

function round(value: number, digits = 2): number {
  const factor = 10 ** digits;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function missingMatch(requirementId: string): RequirementMatch {
  return {
    requirementId,
    level: "missing",
    evidenceIds: [],
    explanation: "简历中没有找到可引用的相关证据。",
    confidence: 1,
  };
}

export function calculateMatchScore(
  requirements: JobRequirement[],
  matches: RequirementMatch[],
): ScoreBreakdown {
  if (requirements.length === 0) {
    throw new ScoreInputError("At least one job requirement is required.");
  }
  if (requirements.some((requirement) => requirement.weight <= 0)) {
    throw new ScoreInputError("Requirement weights must be positive.");
  }

  const matchByRequirement = new Map(
    matches.map((match) => [match.requirementId, match]),
  );
  const totalWeight = requirements.reduce(
    (total, requirement) => total + requirement.weight,
    0,
  );
  let rawTotal = 0;
  const items = requirements.map((requirement): ScoreItem => {
    const currentMatch =
      matchByRequirement.get(requirement.id) ?? missingMatch(requirement.id);
    if (
      currentMatch.level === "strong" &&
      currentMatch.evidenceIds.length === 0
    ) {
      throw new ScoreInputError(
        `Strong match ${requirement.id} must cite resume evidence.`,
      );
    }

    const normalizedWeight = (requirement.weight / totalWeight) * 100;
    const coefficient = MATCH_COEFFICIENTS[currentMatch.level];
    const rawPoints = normalizedWeight * coefficient;
    rawTotal += rawPoints;
    return {
      requirementId: requirement.id,
      level: currentMatch.level,
      normalizedWeight: round(normalizedWeight),
      coefficient,
      points: round(rawPoints),
      evidenceIds: currentMatch.evidenceIds,
      explanation: currentMatch.explanation,
    };
  });
  return {
    total: Math.min(100, Math.max(0, Math.round(rawTotal))),
    items,
  };
}

export const calculateMatchScoreTool = tool(
  async ({ requirements, matches }) =>
    calculateMatchScore(requirements, matches),
  {
    name: "calculate_match_score",
    description:
      "根据岗位要求权重和简历证据匹配等级，确定性计算可解释的 0 到 100 匹配分。",
    schema: z.object({
      requirements: z.array(JobRequirementSchema).min(1),
      matches: z.array(RequirementMatchSchema),
    }),
  },
);
