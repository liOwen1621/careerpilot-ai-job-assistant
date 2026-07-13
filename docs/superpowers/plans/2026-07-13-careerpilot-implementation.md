# CareerPilot 实施计划

日期：2026-07-13

## 原则

- 从现有开源模板派生独立 monorepo，不修改 CLI 生成器本体。
- 领域行为严格遵循 Red-Green-Refactor：先写测试并确认因功能缺失而失败，再写最小实现。
- 配置、样式和模板复制属于脚手架机械工作；用安装、类型检查和构建验证。
- DeepSeek 使用正式模型 `deepseek-v4-flash`，不使用即将停用的 `deepseek-chat` 别名。
- LLM 依赖通过接口注入，自动化测试不消耗真实 API。

## Task 1：组装独立 monorepo

### 文件

- 根目录：`package.json`、`turbo.json`、`tsconfig.json`、`langgraph.json`、`.gitignore`、`.env.example`
- 前端：`apps/web/**`
- Agent：`apps/agents/package.json`、`apps/agents/tsconfig.json`、`apps/agents/src/**`

### 操作

1. 从 `templates/monorepo` 复制工作区骨架。
2. 从 `templates/nextjs` 复制 Next.js 前端。
3. 从 `templates/monorepo/apps/agents` 复制 Agent 包配置。
4. 清除原项目名称、作者占位和 LangChain 示例身份。
5. 增加统一的 `test`、`typecheck`、`lint`、`build` 脚本。
6. 增加 `.env.example`，仅声明 `DEEPSEEK_API_KEY`、DeepSeek Base URL 和模型名。
7. 安装依赖并运行空项目类型检查/构建，记录模板基线问题。

### 验证

```powershell
pnpm install
pnpm typecheck
pnpm build
```

## Task 2：定义领域 Schema 与输入校验

### RED

新增：

- `apps/agents/src/domain/schemas.test.ts`
- `apps/agents/src/domain/validation.test.ts`

测试行为：

- 接受完整简历和 JD。
- 拒绝纯空白、过短和超长输入。
- `JobProfile`、`CandidateProfile`、`RequirementMatch`、`ResumeRewrite`、`InterviewQuestion` 接受合法样例。
- Schema 拒绝缺失证据、非法匹配级别和越界权重。

运行测试并确认因实现缺失而失败。

### GREEN

新增：

- `apps/agents/src/domain/schemas.ts`
- `apps/agents/src/domain/validation.ts`

实现最小 Zod Schema、类型导出和输入规范化函数，使测试通过。

### REFACTOR

统一字符限制和错误码命名，保持测试全绿。

## Task 3：实现可解释评分工具

### RED

新增 `apps/agents/src/domain/score.test.ts`，覆盖：

- strong/partial/weak/missing 系数。
- 权重自动归一化。
- 空数组、单要求、小数权重和极端权重。
- 分数始终在 0–100。
- 每项返回可展示的分项分数。
- strong 匹配没有引用证据时降级或拒绝。

确认测试因 `calculateMatchScore` 不存在而失败。

### GREEN

新增 `apps/agents/src/domain/score.ts`，实现最小纯函数和 LangChain `tool` 包装。

### REFACTOR

拆分系数常量与归一化逻辑，保持纯函数可独立测试。

## Task 4：实现 DeepSeek 客户端与结构化调用边界

### RED

新增：

- `apps/agents/src/llm/structured-output.test.ts`
- `apps/agents/src/llm/deepseek.test.ts`

覆盖：

- 缺少 API Key 时返回安全配置错误。
- 客户端使用 `https://api.deepseek.com` 和 `deepseek-v4-flash`。
- 思考模式显式关闭。
- JSON 首次合法时直接返回。
- 首次 Schema 不合法时携带校验反馈重试一次。
- 第二次仍不合法时返回带节点名的可展示错误。
- 错误内容不泄漏 API Key。

### GREEN

新增：

- `apps/agents/src/llm/deepseek.ts`
- `apps/agents/src/llm/structured-output.ts`
- `apps/agents/src/llm/types.ts`

使用 OpenAI 兼容 API，实现可注入客户端和一次纠正重试。

### REFACTOR

集中模型参数、错误映射和日志脱敏。

## Task 5：实现 LangGraph 节点和并行工作流

### RED

新增：

- `apps/agents/src/career/state.test.ts`
- `apps/agents/src/career/graph.test.ts`
- `apps/agents/src/career/nodes.test.ts`

使用固定响应的假模型服务，验证：

- 输入校验先执行。
- 岗位解析与简历证据提取处于同一并行 superstep。
- 两个分支汇合后才执行要求—证据映射。
- 评分工具在生成改写与面试题前执行。
- 改写与面试题并行执行。
- 最终状态包含完整报告和节点状态。
- 任一并行分支失败时不生成伪完整报告。
- 可重试错误只重试失败调用一次。

### GREEN

新增：

- `apps/agents/src/career/state.ts`
- `apps/agents/src/career/prompts.ts`
- `apps/agents/src/career/nodes.ts`
- `apps/agents/src/career/graph.ts`
- `apps/agents/src/career/services.ts`
- `apps/agents/src/career/index.ts`

按设计图组装 `StateGraph`，通过独立状态字段避免并行写冲突。

### REFACTOR

缩短节点函数，提示词与业务逻辑分离，输出字段名称与前端一致。

## Task 6：建立前端领域类型和演示数据

### RED

新增：

- `apps/web/src/lib/career/validation.test.ts`
- `apps/web/src/lib/career/sample.test.ts`

覆盖示例完整性、前端即时校验和 Agent 输入格式。

### GREEN

新增：

- `apps/web/src/lib/career/types.ts`
- `apps/web/src/lib/career/validation.ts`
- `apps/web/src/lib/career/sample.ts`

实现与 Graph 状态对齐的前端类型、校验和一套中文 AI 应用开发示例。

## Task 7：实现分屏工作台与结果组件

### RED

配置 Vitest、Testing Library 与 jsdom，新增组件测试：

- `apps/web/src/components/career/input-panel.test.tsx`
- `apps/web/src/components/career/graph-progress.test.tsx`
- `apps/web/src/components/career/result-tabs.test.tsx`
- `apps/web/src/components/career/copy-button.test.tsx`

覆盖示例填充、空输入阻止提交、执行进度、标签切换、复制成功和复制失败。

### GREEN

新增：

- `apps/web/src/components/career/input-panel.tsx`
- `apps/web/src/components/career/graph-progress.tsx`
- `apps/web/src/components/career/match-overview.tsx`
- `apps/web/src/components/career/evidence-matrix.tsx`
- `apps/web/src/components/career/resume-rewrite.tsx`
- `apps/web/src/components/career/interview-kit.tsx`
- `apps/web/src/components/career/followup-chat.tsx`
- `apps/web/src/components/career/copy-button.tsx`
- `apps/web/src/components/career/workspace.tsx`

修改：

- `apps/web/src/app/page.tsx`
- `apps/web/src/app/layout.tsx`
- `apps/web/src/app/globals.css`
- `apps/web/src/providers/Stream.tsx`

实现 D1 明亮专业风格和 B 分屏布局，复用现有 LangGraph `useStream` 通信层。

### REFACTOR

把领域呈现与 Stream 状态适配分离，检查键盘操作和窄屏布局。

## Task 8：实现追问与失败重试

### RED

新增 Graph 和组件测试，覆盖：

- 报告完成前禁止追问。
- 追问调用带入当前报告和线程消息。
- 失败节点显示错误且保留输入。
- 点击重试重新提交相同输入。

### GREEN

连接 `FollowupChat`、线程状态和重试动作，保持 DeepSeek Key 仅在服务端。

## Task 9：文档、视觉验收与最终审查

### 文档

- 新增根 `README.md`、架构图、启动步骤、环境变量说明、限制和路线图。
- 增加真实运行截图，不使用草图冒充成品。
- 基于实际完成内容生成简历项目描述和面试讲解提纲。

### 自动验证

```powershell
pnpm test
pnpm lint
pnpm typecheck
pnpm build
```

### 真实验证

1. 使用用户的 `DEEPSEEK_API_KEY` 启动 web 与 agents。
2. 载入示例，完成一次端到端分析。
3. 验证三个结果标签、复制、追问和失败重试。
4. 检查桌面与窄屏界面并保存截图。
5. 请求独立代码审查，修复 Critical 和 Important 问题。

## 完成后的提交建议

1. `chore: scaffold CareerPilot monorepo`
2. `feat: add career analysis domain model and scoring`
3. `feat: add DeepSeek structured analysis workflow`
4. `feat: build CareerPilot split workspace`
5. `test: cover retries and follow-up workflow`
6. `docs: add setup guide and project showcase`

