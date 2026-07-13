import type { CareerInput } from "./types";

export type CareerInputErrors = Partial<Record<keyof CareerInput, string>>;

export function validateCareerInput(input: CareerInput): CareerInputErrors {
  const errors: CareerInputErrors = {};
  if (input.resumeText.trim().length < 50) {
    errors.resumeText = "请粘贴至少 50 个字符的简历内容";
  }
  if (input.jobDescription.trim().length < 50) {
    errors.jobDescription = "请粘贴至少 50 个字符的岗位描述";
  }
  return errors;
}
