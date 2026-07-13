import { describe, expect, it } from "vitest";

import { SAMPLE_JOB_DESCRIPTION, SAMPLE_RESUME } from "./sample";
import { validateCareerInput } from "./validation";

describe("validateCareerInput", () => {
  it("accepts the built-in demo content", () => {
    expect(
      validateCareerInput({
        resumeText: SAMPLE_RESUME,
        jobDescription: SAMPLE_JOB_DESCRIPTION,
      }),
    ).toEqual({});
  });

  it("returns a field-level error for short content", () => {
    expect(
      validateCareerInput({ resumeText: "太短", jobDescription: "也太短" }),
    ).toEqual({
      resumeText: "请粘贴至少 50 个字符的简历内容",
      jobDescription: "请粘贴至少 50 个字符的岗位描述",
    });
  });
});
