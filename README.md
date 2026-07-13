# CareerPilot · AI 求职决策助手

CareerPilot 是一个面向 AI 应用开发岗位的可解释求职分析工作台。用户粘贴简历与岗位描述后，系统会拆解岗位要求、抽取简历原文证据、逐项匹配并按固定规则计算 0–100 分，随后生成针对性简历改写和 6 道面试题。

> 项目基于 LangChain 的 `create-agent-chat-app` 脚手架二次开发。核心业务图、DeepSeek 结构化输出、确定性评分、失败恢复、工作台 UI 与测试均为本项目新增实现。

## 核心亮点

- **LangGraph 并行工作流**：岗位拆解与简历证据抽取并行执行；简历改写与面试题生成并行执行。
- **可解释证据链**：每个匹配结论引用简历原文，不允许模型虚构经历或数字。
- **确定性评分**：模型只判断 `strong / partial / weak / missing`，最终分数由 TypeScript 规则函数计算。
- **可靠结构化输出**：DeepSeek JSON 模式 + Zod 校验；语义不合法时携带校验反馈重试一次。
- **真实失败状态**：节点错误、运行进度和失败后重试均进入图状态，前端可观察、可恢复。
- **求职工作台**：输入、图执行进度、证据矩阵、改写对照和面试题集中在一个响应式页面中。

## 系统架构

```mermaid
flowchart LR
    A[粘贴简历与 JD] --> B[校验输入]
    B --> C[拆解岗位要求]
    B --> D[抽取简历证据]
    C --> E[要求与证据映射]
    D --> E
    E --> F[确定性评分工具]
    F --> G[简历针对性改写]
    F --> H[生成 6 道面试题]
    G --> I[可解释分析报告]
    H --> I
```

## 技术栈

- Next.js 15、React 19、TypeScript、Tailwind CSS
- LangGraph.js、LangChain、DeepSeek API
- Zod、Vitest、Node Test Runner、Turbo、pnpm workspace

## 本地运行

要求：Node.js 20+、pnpm 11+。

```bash
pnpm install
cp .env.example .env
```

编辑 `.env`，填入自己的 DeepSeek Key：

```dotenv
DEEPSEEK_API_KEY=sk-your-key
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_MODEL=deepseek-v4-flash
NEXT_PUBLIC_API_URL=http://localhost:2024
NEXT_PUBLIC_ASSISTANT_ID=career-pilot
```

同时启动 Web 与 LangGraph：

```bash
pnpm dev
```

打开 [http://localhost:3000](http://localhost:3000)，点击“填入示例”即可体验。DeepSeek Key 只由后端读取，不会发送到浏览器。

## 质量验证

```bash
pnpm test
pnpm typecheck
pnpm build
```

当前包含 54 个自动化测试，覆盖输入边界、评分算法、JSON 重试、提示词字段契约、证据引用完整性、并行图执行、失败恢复、线程追问与核心页面行为。

## 简历写法（请按真实参与程度使用）

**CareerPilot｜AI 求职决策助手**  
基于 Next.js、LangGraph 与 DeepSeek 构建多阶段 AI 工作流，并行完成 JD 拆解和简历证据抽取；使用 Zod 约束结构化输出和原文引用，通过确定性加权算法生成可解释岗位匹配分；实现节点级错误恢复、线程内报告追问、流式进度工作台、简历改写和面试题生成，编写 54 个自动化测试并通过生产构建。

## 当前边界

首版只支持纯文本粘贴，不宣称已实现 PDF 解析、岗位爬虫、账号系统或数据库。模型建议仅用于辅助决策，投递前请人工复核。
