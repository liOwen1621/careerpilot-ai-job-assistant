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

function normalizeText(value: string): string {
  return value.replace(/\r\n?/g, "\n").trim();
}

function isInvalidLength(value: string): boolean {
  return value.length < MIN_INPUT_CHARS || value.length > MAX_INPUT_CHARS;
}

export function normalizeCareerInput(input: CareerInput): CareerInput {
  const normalized = {
    resumeText: normalizeText(input.resumeText),
    jobDescription: normalizeText(input.jobDescription),
  };
  const fields = (Object.keys(normalized) as CareerInputField[]).filter(
    (field) => isInvalidLength(normalized[field]),
  );

  if (fields.length > 0) {
    throw new CareerInputError(fields);
  }

  return normalized;
}
