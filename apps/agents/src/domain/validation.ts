export const MIN_INPUT_CHARS = 60;
export const MAX_INPUT_CHARS = 24_000;

export type CareerInput = {
  resumeText: string;
  jobDescription: string;
};

export type CareerInputField = keyof CareerInput;

export class CareerInputError extends Error {
  readonly fields: CareerInputField[];

  constructor(fields: CareerInputField[]) {
    super("简历和岗位描述需要包含足够的信息后才能分析。");
    this.name = "CareerInputError";
    this.fields = fields;
  }
}

const RuntimeCareerInputSchema = z.object({
  resumeText: z.string(),
  jobDescription: z.string(),
});

function normalizeText(value: string): string {
  return value.replace(/\r\n?/g, "\n").trim();
}

function isInvalidLength(value: string): boolean {
  return value.length < MIN_INPUT_CHARS || value.length > MAX_INPUT_CHARS;
}

export function normalizeCareerInput(input: unknown): CareerInput {
  const parsed = RuntimeCareerInputSchema.safeParse(input);
  if (!parsed.success) {
    const fields = parsed.error.issues.flatMap((issue): CareerInputField[] => {
      const field = issue.path[0];
      if (field === "resumeText" || field === "jobDescription") {
        return [field];
      }
      return ["resumeText", "jobDescription"];
    });
    throw new CareerInputError([...new Set(fields)]);
  }

  const normalized = {
    resumeText: normalizeText(parsed.data.resumeText),
    jobDescription: normalizeText(parsed.data.jobDescription),
  };
  const fields = (Object.keys(normalized) as CareerInputField[]).filter(
    (field) => isInvalidLength(normalized[field]),
  );

  if (fields.length > 0) {
    throw new CareerInputError(fields);
  }

  return normalized;
}
import { z } from "zod";
