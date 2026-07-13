import { fireEvent, render, screen } from "@testing-library/react";
import React from "react";
import { describe, expect, it, vi } from "vitest";

import { CareerWorkspace } from "./workspace";

describe("CareerWorkspace", () => {
  it("fills the demo data and submits a valid analysis", () => {
    const onAnalyze = vi.fn();
    render(<CareerWorkspace state={{}} isLoading={false} onAnalyze={onAnalyze} />);

    fireEvent.click(screen.getByRole("button", { name: "填入示例" }));
    fireEvent.click(screen.getByRole("button", { name: "开始智能分析" }));

    expect(onAnalyze).toHaveBeenCalledTimes(1);
    expect(onAnalyze.mock.calls[0][0].resumeText).toContain("智能知识库");
    expect(onAnalyze.mock.calls[0][0].jobDescription).toContain("AI 应用开发实习生");
  });

  it("shows explainable result sections when analysis is complete", () => {
    render(
      <CareerWorkspace
        isLoading={false}
        onAnalyze={vi.fn()}
        state={{
          reportStatus: "complete",
          reportSummary: "你的工程实践与岗位高度相关。",
          completedNodes: ["analyze_job", "finalize_report"],
          jobProfile: {
            title: "AI 应用开发实习生",
            summary: "负责 Agent 应用开发",
            requirements: [
              { id: "r1", category: "skill", description: "TypeScript", weight: 10, mustHave: true },
            ],
          },
          candidateProfile: {
            summary: "有 AI 应用工程经验",
            evidence: [
              { id: "e1", statement: "构建 RAG 应用", sourceQuote: "使用 TypeScript 构建 RAG 问答应用", skills: ["TypeScript"] },
            ],
          },
          scoreBreakdown: {
            total: 86,
            items: [
              { requirementId: "r1", level: "strong", normalizedWeight: 100, coefficient: 1, points: 100, evidenceIds: ["e1"], explanation: "简历有直接证据" },
            ],
          },
          resumeRewrites: [
            { section: "项目经历", original: "构建问答应用", rewritten: "基于 LangGraph 构建可追踪的 RAG 应用", reason: "突出岗位关键词" },
          ],
          interviewQuestions: [
            { question: "如何评估 RAG 效果？", focus: "评测能力", answerFramework: ["指标", "数据集", "结果"], evidenceIds: ["e1"] },
          ],
        }}
      />,
    );

    expect(screen.getByText("86")).toBeInTheDocument();
    expect(screen.getByText("TypeScript")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "面试题库" }));
    expect(screen.getByText("如何评估 RAG 效果？")).toBeInTheDocument();
  });
});
