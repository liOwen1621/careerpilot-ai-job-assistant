import { fireEvent, render, screen } from "@testing-library/react";
import React from "react";
import { describe, expect, it, vi } from "vitest";

import { CareerWorkspace } from "./workspace";

describe("CareerWorkspace", () => {
  it("fills the demo data and submits a valid analysis", () => {
    const onAnalyze = vi.fn();
    render(<CareerWorkspace state={{}} isLoading={false} onAnalyze={onAnalyze} onFollowup={vi.fn()} />);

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
        onFollowup={vi.fn()}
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

  it("retries the same input and identifies the failed node", () => {
    const onAnalyze = vi.fn();
    render(
      <CareerWorkspace
        isLoading={false}
        onAnalyze={onAnalyze}
        onFollowup={vi.fn()}
        state={{ reportStatus: "failed", nodeErrors: { analyze_job: "模型请求失败" } }}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "填入示例" }));
    fireEvent.click(screen.getByRole("button", { name: "重试失败节点" }));

    expect(screen.getByText(/analyze_job/)).toBeInTheDocument();
    expect(onAnalyze).toHaveBeenCalledTimes(1);
  });

  it("submits an in-thread follow-up after the report completes", () => {
    const onFollowup = vi.fn();
    render(
      <CareerWorkspace
        isLoading={false}
        onAnalyze={vi.fn()}
        onFollowup={onFollowup}
        state={{ reportStatus: "complete", scoreBreakdown: { total: 70, items: [] } }}
      />,
    );

    fireEvent.change(screen.getByLabelText("追问当前报告"), {
      target: { value: "怎么回答项目难点？" },
    });
    fireEvent.click(screen.getByRole("button", { name: "发送追问" }));

    expect(onFollowup).toHaveBeenCalledWith("怎么回答项目难点？");
  });

  it("shows a manual-copy fallback when the clipboard rejects", async () => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: vi.fn().mockRejectedValue(new Error("denied")) },
    });
    render(
      <CareerWorkspace
        isLoading={false}
        onAnalyze={vi.fn()}
        onFollowup={vi.fn()}
        state={{
          reportStatus: "complete",
          scoreBreakdown: { total: 70, items: [] },
          resumeRewrites: [
            { section: "项目", original: "原文", rewritten: "改写内容", reason: "更清晰" },
          ],
        }}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "复制" }));

    expect(await screen.findByText("复制失败，请手动选择文本复制")).toBeInTheDocument();
  });
});
