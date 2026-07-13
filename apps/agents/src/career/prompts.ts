import type {
  CandidateProfile,
  JobProfile,
  RequirementMatch,
} from "../domain/schemas.js";

const JSON_RULE =
  "只返回符合给定结构的 JSON 对象，不要使用 Markdown，不要补充未在原文出现的事实。";

export function jobAnalysisPrompt(jobDescription: string): string {
  return `${JSON_RULE}\n分析以下岗位 JD，提取岗位标题、摘要和按重要性加权的要求。要求 ID 使用 req-1、req-2 格式，权重为 1 到 100 的正数。category 只能是 skill、experience、education、responsibility、other。\n输出结构（字段不得改名或省略）：\n{"title":"岗位标题","summary":"岗位摘要","requirements":[{"id":"req-1","category":"skill","description":"要求描述","weight":100,"mustHave":true}]}\n\n岗位 JD：\n${jobDescription}`;
}

export function resumeEvidencePrompt(resumeText: string): string {
  return `${JSON_RULE}\n从以下简历中提取可引用的能力证据。每条 sourceQuote 必须逐字来自简历，证据 ID 使用 ev-1、ev-2 格式。\n输出结构（字段不得改名或省略）：\n{"summary":"候选人摘要","evidence":[{"id":"ev-1","statement":"该原文能证明的能力","sourceQuote":"逐字引用的简历原文","skills":["技能"]}]}\n\n简历：\n${resumeText}`;
}

export function requirementMappingPrompt(
  jobProfile: JobProfile,
  candidateProfile: CandidateProfile,
): string {
  return `${JSON_RULE}\n把每项岗位要求映射到候选人证据。每个 requirementId 必须且只能出现一次。level 只能是 strong、partial、weak、missing。strong 必须引用 evidenceIds；没有证据时使用 missing。\n输出结构（字段不得改名或省略）：\n{"matches":[{"requirementId":"req-1","level":"strong","evidenceIds":["ev-1"],"explanation":"匹配说明","confidence":0.9}]}\n\n岗位画像：\n${JSON.stringify(jobProfile)}\n\n候选人证据：\n${JSON.stringify(candidateProfile)}`;
}

export function resumeTailoringPrompt(
  resumeText: string,
  jobProfile: JobProfile,
  matches: RequirementMatch[],
): string {
  return `${JSON_RULE}\n针对目标岗位改写最值得优化的简历表述。每项必须保留逐字来自简历的原文 original，给出 rewritten 和 reason；不得捏造数字、职责或技术。\n输出结构（字段不得改名或省略）：\n{"rewrites":[{"section":"简历章节","original":"逐字引用的简历原文","rewritten":"建议写法","reason":"修改理由"}]}\n\n简历：\n${resumeText}\n\n岗位画像：\n${JSON.stringify(jobProfile)}\n\n匹配结果：\n${JSON.stringify(matches)}`;
}

export function interviewKitPrompt(
  jobProfile: JobProfile,
  candidateProfile: CandidateProfile,
  matches: RequirementMatch[],
): string {
  return `${JSON_RULE}\n生成恰好 6 道定制面试题，覆盖优势验证、能力缺口和项目深挖。每题至少包含 3 个回答框架要点；evidenceIds 只能引用已有证据，没有可用证据时使用空数组。\n输出结构（字段不得改名或省略）：\n{"questions":[{"question":"面试问题","focus":"考察点","answerFramework":["要点1","要点2","要点3"],"evidenceIds":["ev-1"]}]}\n\n岗位画像：\n${JSON.stringify(jobProfile)}\n\n候选人证据：\n${JSON.stringify(candidateProfile)}\n\n匹配结果：\n${JSON.stringify(matches)}`;
}

export function followupPrompt(
  reportContext: unknown,
  question: string,
  history: unknown[],
): string {
  return `${JSON_RULE}\n你是求职辅导助手。只基于当前分析报告回答用户追问；如果报告没有相关证据，要明确说明缺少依据。返回 {"answer":"..."}。\n\n当前报告：\n${JSON.stringify(reportContext)}\n\n历史追问：\n${JSON.stringify(history)}\n\n本次问题：\n${question}`;
}
