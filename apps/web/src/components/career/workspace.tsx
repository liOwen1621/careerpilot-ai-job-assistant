"use client";

import {
  ArrowRight,
  BriefcaseBusiness,
  Check,
  CheckCircle2,
  Clipboard,
  FileSearch,
  LoaderCircle,
  MessageCircle,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Target,
} from "lucide-react";
import React from "react";
import { useMemo, useState } from "react";

import { SAMPLE_JOB_DESCRIPTION, SAMPLE_RESUME } from "@/lib/career/sample";
import type {
  CareerInput,
  CareerState,
  MatchLevel,
} from "@/lib/career/types";
import {
  type CareerInputErrors,
  validateCareerInput,
} from "@/lib/career/validation";

type CareerWorkspaceProps = {
  state: Partial<CareerState>;
  isLoading: boolean;
  onAnalyze: (input: CareerInput) => void | Promise<void>;
  onFollowup: (question: string) => void | Promise<void>;
};

const progressSteps = [
  { ids: ["analyze_job"], label: "拆解岗位", detail: "提取要求与权重" },
  { ids: ["extract_resume_evidence"], label: "抽取证据", detail: "只引用简历原文" },
  { ids: ["map_requirements"], label: "逐项匹配", detail: "建立证据链" },
  { ids: ["calculate_match_score"], label: "确定性评分", detail: "规则计算 0–100" },
  { ids: ["tailor_resume", "generate_interview_kit"], label: "生成方案", detail: "改写与面试准备" },
];

const levelStyle: Record<MatchLevel, { label: string; className: string }> = {
  strong: { label: "强匹配", className: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  partial: { label: "部分匹配", className: "bg-indigo-50 text-indigo-700 ring-indigo-200" },
  weak: { label: "弱匹配", className: "bg-amber-50 text-amber-700 ring-amber-200" },
  missing: { label: "待补足", className: "bg-rose-50 text-rose-700 ring-rose-200" },
};

function CopyButton({ text }: { text: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  return (
    <span className="flex flex-col items-end gap-1">
      <button
        type="button"
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:border-indigo-300 hover:text-indigo-700"
        onClick={async () => {
          try {
            if (!navigator.clipboard) throw new Error("Clipboard unavailable");
            await navigator.clipboard.writeText(text);
            setStatus("copied");
            window.setTimeout(() => setStatus("idle"), 1200);
          } catch {
            setStatus("failed");
          }
        }}
      >
        {status === "copied" ? <Check className="size-3.5" /> : <Clipboard className="size-3.5" />}
        {status === "copied" ? "已复制" : "复制"}
      </button>
      {status === "failed" && (
        <span aria-live="polite" className="text-[11px] text-rose-600">复制失败，请手动选择文本复制</span>
      )}
    </span>
  );
}

function InputPanel({
  value,
  errors,
  isLoading,
  onChange,
  onSample,
  onSubmit,
}: {
  value: CareerInput;
  errors: CareerInputErrors;
  isLoading: boolean;
  onChange: (value: CareerInput) => void;
  onSample: () => void;
  onSubmit: () => void;
}) {
  return (
    <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_18px_55px_-35px_rgba(15,23,42,0.35)] sm:p-6">
      <div className="mb-5 flex items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-indigo-600">Analysis input</p>
          <h2 className="mt-1 text-xl font-bold text-slate-950">简历 × 岗位描述</h2>
        </div>
        <button
          type="button"
          onClick={onSample}
          className="rounded-xl bg-indigo-50 px-3 py-2 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-100"
        >
          填入示例
        </button>
      </div>

      <div className="space-y-5">
        <label className="block">
          <span className="mb-2 flex items-center justify-between text-sm font-semibold text-slate-800">
            <span className="flex items-center gap-2"><FileSearch className="size-4 text-indigo-600" />简历内容</span>
            <span className="font-normal text-slate-400">{value.resumeText.length} 字</span>
          </span>
          <textarea
            aria-label="简历内容"
            value={value.resumeText}
            onChange={(event) => onChange({ ...value, resumeText: event.target.value })}
            placeholder="粘贴你的简历正文（首版支持纯文本，避免虚假 PDF 解析）"
            className="min-h-52 w-full resize-y rounded-2xl border border-slate-200 bg-slate-50/70 p-4 text-sm leading-6 text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-100"
          />
          {errors.resumeText && <span className="mt-1 block text-xs text-rose-600">{errors.resumeText}</span>}
        </label>

        <label className="block">
          <span className="mb-2 flex items-center justify-between text-sm font-semibold text-slate-800">
            <span className="flex items-center gap-2"><BriefcaseBusiness className="size-4 text-indigo-600" />岗位描述（JD）</span>
            <span className="font-normal text-slate-400">{value.jobDescription.length} 字</span>
          </span>
          <textarea
            aria-label="岗位描述"
            value={value.jobDescription}
            onChange={(event) => onChange({ ...value, jobDescription: event.target.value })}
            placeholder="粘贴招聘页面中的岗位职责和任职要求"
            className="min-h-52 w-full resize-y rounded-2xl border border-slate-200 bg-slate-50/70 p-4 text-sm leading-6 text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-100"
          />
          {errors.jobDescription && <span className="mt-1 block text-xs text-rose-600">{errors.jobDescription}</span>}
        </label>
      </div>

      <button
        type="button"
        disabled={isLoading}
        onClick={onSubmit}
        className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl bg-indigo-600 px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-indigo-200 transition hover:bg-indigo-700 disabled:cursor-wait disabled:opacity-70"
      >
        {isLoading ? <LoaderCircle className="size-5 animate-spin" /> : <Sparkles className="size-5" />}
        {isLoading ? "AI 正在并行分析…" : "开始智能分析"}
        {!isLoading && <ArrowRight className="size-4" />}
      </button>
      <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-slate-400">
        <ShieldCheck className="size-3.5" />评分由固定规则计算，所有结论都可追溯到简历原文
      </p>
    </section>
  );
}

function GraphProgress({ completed = [], isLoading }: { completed?: string[]; isLoading: boolean }) {
  const isDone = (ids: string[]) => ids.every((id) => completed.includes(id));
  const activeIndex = Math.max(0, progressSteps.findIndex((step) => !isDone(step.ids)));
  return (
    <section className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_18px_55px_-35px_rgba(15,23,42,0.35)]">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-600">LangGraph pipeline</p>
          <h2 className="mt-1 text-lg font-bold text-slate-950">分析工作流</h2>
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-500">
          {isLoading ? "运行中" : completed.length ? "已完成" : "等待输入"}
        </span>
      </div>
      <div className="mt-5 grid gap-2 sm:grid-cols-5">
        {progressSteps.map((step, index) => {
          const done = isDone(step.ids);
          const active = isLoading && !done && index === activeIndex;
          return (
            <div key={step.ids.join("-")} className={`rounded-2xl border p-3 transition ${done ? "border-emerald-200 bg-emerald-50" : active ? "border-indigo-300 bg-indigo-50" : "border-slate-200 bg-slate-50"}`}>
              <div className={`mb-2 flex size-7 items-center justify-center rounded-full ${done ? "bg-emerald-500 text-white" : active ? "bg-indigo-600 text-white" : "bg-white text-slate-400"}`}>
                {done ? <Check className="size-4" /> : active ? <LoaderCircle className="size-4 animate-spin" /> : <span className="text-xs font-bold">{index + 1}</span>}
              </div>
              <p className="text-xs font-bold text-slate-800">{step.label}</p>
              <p className="mt-1 text-[11px] leading-4 text-slate-500">{step.detail}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function MatchResults({ state }: { state: Partial<CareerState> }) {
  const requirements = state.jobProfile?.requirements ?? [];
  const score = state.scoreBreakdown?.total ?? 0;
  const itemByRequirement = useMemo(
    () => new Map((state.scoreBreakdown?.items ?? []).map((item) => [item.requirementId, item])),
    [state.scoreBreakdown?.items],
  );
  const evidenceById = useMemo(
    () => new Map((state.candidateProfile?.evidence ?? []).map((item) => [item.id, item])),
    [state.candidateProfile?.evidence],
  );

  return (
    <div className="grid gap-4 xl:grid-cols-[0.8fr_1.2fr]">
      <section className="rounded-3xl border border-slate-200/80 bg-slate-950 p-6 text-white shadow-xl shadow-slate-200">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-indigo-300">Match score</p>
        <div className="mt-5 flex items-center gap-5">
          <div className="relative flex size-32 shrink-0 items-center justify-center rounded-full" style={{ background: `conic-gradient(#34d399 ${score * 3.6}deg, #263247 0deg)` }}>
            <div className="flex size-24 flex-col items-center justify-center rounded-full bg-slate-950">
              <span className="text-4xl font-black">{score}</span>
              <span className="text-xs text-slate-400">匹配度</span>
            </div>
          </div>
          <div>
            <h3 className="text-xl font-bold">{state.jobProfile?.title ?? "目标岗位"}</h3>
            <p className="mt-2 text-sm leading-6 text-slate-300">{state.reportSummary ?? state.candidateProfile?.summary}</p>
          </div>
        </div>
        <div className="mt-6 rounded-2xl border border-white/10 bg-white/5 p-4">
          <p className="text-xs text-slate-400">评分说明</p>
          <p className="mt-1 text-sm leading-6 text-slate-200">强匹配 100% · 部分匹配 60% · 弱匹配 25% · 缺失 0%，再按岗位权重归一化。</p>
        </div>
      </section>

      <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-[0_18px_55px_-35px_rgba(15,23,42,0.35)]">
        <div className="flex items-center gap-2"><Target className="size-5 text-indigo-600" /><h3 className="font-bold text-slate-950">岗位要求 × 简历证据</h3></div>
        <div className="mt-4 space-y-3">
          {requirements.map((requirement) => {
            const item = itemByRequirement.get(requirement.id);
            const style = levelStyle[item?.level ?? "missing"];
            const cited = item?.evidenceIds.map((id) => evidenceById.get(id)).filter(Boolean) ?? [];
            return (
              <article key={requirement.id} className="rounded-2xl border border-slate-200 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      {requirement.mustHave && <span className="rounded bg-slate-900 px-1.5 py-0.5 text-[10px] font-bold text-white">必选</span>}
                      <p className="font-semibold text-slate-900">{requirement.description}</p>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">权重 {requirement.weight} · {item?.explanation}</p>
                  </div>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-bold ring-1 ${style.className}`}>{style.label}</span>
                </div>
                {cited.map((current) => current && (
                  <blockquote key={current.id} className="mt-3 border-l-2 border-indigo-300 bg-indigo-50/60 px-3 py-2 text-xs leading-5 text-slate-600">“{current.sourceQuote}”</blockquote>
                ))}
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function ActionResults({ state }: { state: Partial<CareerState> }) {
  const [tab, setTab] = useState<"rewrite" | "interview">("rewrite");
  return (
    <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-[0_18px_55px_-35px_rgba(15,23,42,0.35)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-indigo-600">Action plan</p>
          <h3 className="mt-1 text-lg font-bold text-slate-950">把分析变成可执行方案</h3>
        </div>
        <div className="flex rounded-xl bg-slate-100 p-1">
          <button type="button" onClick={() => setTab("rewrite")} className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${tab === "rewrite" ? "bg-white text-indigo-700 shadow-sm" : "text-slate-500"}`}>简历改写</button>
          <button type="button" onClick={() => setTab("interview")} className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${tab === "interview" ? "bg-white text-indigo-700 shadow-sm" : "text-slate-500"}`}>面试题库</button>
        </div>
      </div>

      <div className="mt-5 space-y-4">
        {tab === "rewrite" && (state.resumeRewrites ?? []).map((rewrite, index) => (
          <article key={`${rewrite.section}-${index}`} className="rounded-2xl border border-slate-200 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3"><span className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700">{rewrite.section}</span><CopyButton text={rewrite.rewritten} /></div>
            <div className="mt-4 grid gap-3 lg:grid-cols-2">
              <div className="rounded-xl bg-slate-50 p-3"><p className="text-xs font-semibold text-slate-400">原文</p><p className="mt-1 text-sm leading-6 text-slate-600">{rewrite.original}</p></div>
              <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 p-3"><p className="text-xs font-semibold text-emerald-600">建议写法</p><p className="mt-1 text-sm leading-6 text-slate-800">{rewrite.rewritten}</p></div>
            </div>
            <p className="mt-3 text-xs text-slate-500">为什么这样改：{rewrite.reason}</p>
          </article>
        ))}
        {tab === "interview" && (state.interviewQuestions ?? []).map((question, index) => (
          <article key={`${question.question}-${index}`} className="rounded-2xl border border-slate-200 p-4 sm:p-5">
            <div className="flex items-start gap-3"><span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-slate-950 text-sm font-black text-white">{index + 1}</span><div><p className="font-bold text-slate-900">{question.question}</p><p className="mt-1 text-xs text-indigo-600">考察：{question.focus}</p></div></div>
            <div className="ml-11 mt-3 flex flex-wrap gap-2">{question.answerFramework.map((point) => <span key={point} className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs text-slate-600">{point}</span>)}</div>
          </article>
        ))}
      </div>
    </section>
  );
}

function FollowupChat({
  history = [],
  error,
  isLoading,
  onSubmit,
}: {
  history?: { question: string; answer: string }[];
  error?: string;
  isLoading: boolean;
  onSubmit: (question: string) => void | Promise<void>;
}) {
  const [question, setQuestion] = useState("");
  const submit = () => {
    const normalized = question.trim();
    if (!normalized || isLoading) return;
    onSubmit(normalized);
    setQuestion("");
  };

  return (
    <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-[0_18px_55px_-35px_rgba(15,23,42,0.35)]">
      <div className="flex items-center gap-2">
        <MessageCircle className="size-5 text-indigo-600" />
        <div>
          <p className="font-bold text-slate-950">继续追问当前报告</p>
          <p className="text-xs text-slate-500">回答只使用本线程的岗位、证据和分析结果</p>
        </div>
      </div>

      {history.length > 0 && (
        <div className="mt-4 max-h-80 space-y-3 overflow-y-auto rounded-2xl bg-slate-50 p-4">
          {history.map((turn, index) => (
            <div key={`${turn.question}-${index}`} className="space-y-2">
              <p className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-indigo-600 px-4 py-2.5 text-sm text-white">{turn.question}</p>
              <p className="max-w-[92%] rounded-2xl rounded-bl-md border border-slate-200 bg-white px-4 py-3 text-sm leading-6 text-slate-700">{turn.answer}</p>
            </div>
          ))}
        </div>
      )}

      {error && <p className="mt-3 text-xs text-rose-600">追问失败（followup_assistant）：{error}</p>}
      <div className="mt-4 flex gap-2">
        <input
          aria-label="追问当前报告"
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") submit();
          }}
          placeholder="例如：如何用 STAR 法回答第 2 道面试题？"
          className="min-w-0 flex-1 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none transition focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-100"
        />
        <button
          type="button"
          aria-label="发送追问"
          disabled={!question.trim() || isLoading}
          onClick={submit}
          className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-slate-950 text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {isLoading ? <LoaderCircle className="size-5 animate-spin" /> : <Send className="size-5" />}
        </button>
      </div>
    </section>
  );
}

export function CareerWorkspace({ state, isLoading, onAnalyze, onFollowup }: CareerWorkspaceProps) {
  const [input, setInput] = useState<CareerInput>({ resumeText: "", jobDescription: "" });
  const [errors, setErrors] = useState<CareerInputErrors>({});
  const hasResults = state.reportStatus === "complete" && state.scoreBreakdown;

  const submit = () => {
    const nextErrors = validateCareerInput(input);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length === 0) onAnalyze(input);
  };

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_10%_0%,#eef2ff_0,transparent_32%),radial-gradient(circle_at_92%_18%,#ecfdf5_0,transparent_25%),#f8fafc] text-slate-900">
      <header className="border-b border-slate-200/80 bg-white/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1500px] items-center justify-between px-5 py-4 sm:px-8">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-200"><Sparkles className="size-5" /></span>
            <div><p className="text-lg font-black tracking-tight">CareerPilot</p><p className="text-xs text-slate-400">AI 求职决策助手</p></div>
          </div>
          <div className="hidden items-center gap-2 text-xs font-medium text-slate-500 sm:flex"><span className="size-2 rounded-full bg-emerald-500" /> DeepSeek · LangGraph · 可解释评分</div>
        </div>
      </header>

      <div className="mx-auto max-w-[1500px] px-5 py-7 sm:px-8">
        <div className="mb-7 max-w-3xl">
          <span className="rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">面向 AI 应用开发岗位</span>
          <h1 className="mt-4 text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">让每一条求职建议，都能找到简历证据。</h1>
          <p className="mt-3 text-sm leading-6 text-slate-600 sm:text-base">粘贴简历和 JD，Agent 工作流会并行拆解岗位与候选人证据，输出可解释匹配分、针对性改写和面试准备方案。</p>
        </div>

        <div className="grid items-start gap-5 lg:grid-cols-[420px_minmax(0,1fr)]">
          <InputPanel value={input} errors={errors} isLoading={isLoading} onChange={setInput} onSample={() => { setInput({ resumeText: SAMPLE_RESUME, jobDescription: SAMPLE_JOB_DESCRIPTION }); setErrors({}); }} onSubmit={submit} />
          <div className="space-y-5">
            <GraphProgress completed={state.completedNodes} isLoading={isLoading} />
            {state.reportStatus === "failed" && (
              <section className="rounded-3xl border border-rose-200 bg-rose-50 p-6">
                <div className="flex items-center gap-2 font-bold text-rose-800"><RefreshCw className="size-5" />本次分析未完成</div>
                <div className="mt-3 space-y-2">
                  {Object.entries(state.nodeErrors ?? {}).map(([node, message]) => (
                    <p key={node} className="rounded-xl border border-rose-200 bg-white/60 px-3 py-2 text-sm text-rose-700">
                      <span className="font-mono text-xs font-bold">{node}</span>：{message}
                    </p>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={submit}
                  className="mt-4 inline-flex items-center gap-2 rounded-xl bg-rose-700 px-4 py-2 text-sm font-bold text-white transition hover:bg-rose-800"
                >
                  <RefreshCw className="size-4" />重试失败节点
                </button>
              </section>
            )}
            {!hasResults && !isLoading && state.reportStatus !== "failed" && (
              <section className="flex min-h-96 flex-col items-center justify-center rounded-3xl border border-dashed border-slate-300 bg-white/60 p-8 text-center">
                <span className="flex size-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600"><Target className="size-7" /></span>
                <h2 className="mt-4 text-lg font-bold text-slate-900">分析结果将在这里展开</h2>
                <p className="mt-2 max-w-md text-sm leading-6 text-slate-500">先用左侧示例体验完整流程。结果不是笼统评价，而是岗位要求、简历原文与评分规则的三方对应。</p>
              </section>
            )}
            {isLoading && !hasResults && (
              <section className="rounded-3xl border border-indigo-100 bg-white p-8 text-center shadow-sm">
                <LoaderCircle className="mx-auto size-9 animate-spin text-indigo-600" />
                <h2 className="mt-4 font-bold text-slate-900">正在生成可追溯分析</h2>
                <p className="mt-2 text-sm text-slate-500">岗位拆解和简历证据抽取会并行执行，请稍候。</p>
              </section>
            )}
            {hasResults && <MatchResults state={state} />}
            {hasResults && <ActionResults state={state} />}
            {hasResults && (
              <FollowupChat
                history={state.followupHistory}
                error={state.nodeErrors?.followup_assistant}
                isLoading={isLoading}
                onSubmit={onFollowup}
              />
            )}
            {hasResults && <div className="flex items-center justify-center gap-2 py-2 text-xs text-slate-400"><CheckCircle2 className="size-4 text-emerald-500" />分析完成 · 建议人工复核后再投递</div>}
          </div>
        </div>
      </div>
    </main>
  );
}
