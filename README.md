# Spring Boot AI Module TestKit

面向 AI coding agent 的 Spring Boot 模块测试技能包。

它不是 AI JUnit 生成器，也不是新的测试框架。它的目标是让 AI 按固定流程完成两类工作：首次接入时先分析项目、建立测试基座并跑通 1 条真实业务基础用例；后续维护时持续补充正常/异常场景用例，并把遇到过的问题沉淀成长期回归资产。

```text
首次接入：onboard -> analyze -> 人工评审 -> mock-create -> test-create -> execute
持续补充：analyze gap -> 人工评审 -> test-create -> execute -> feedback

旁路增强：metadata-create
```

`metadata-create` 不属于最小可运行闭环的必经步骤。它用于补充 operation、fixture、assertion、DTO、enum、case catalog 等元数据，让静态工作台展示更详细的用例说明和测试报告信息。

## 适合什么场景

如果你只是想让 AI 快速写几条 Mockito 单元测试，这个项目不是最短路径。

它更适合下面这类 Spring Boot 项目：

- 业务链路较长，测试涉及 API 入口、数据库状态、外部依赖、事件或任务 driver，而不只是调用单个 service。
- 团队已经在使用 AI coding agent，但不希望每次都生成一套风格不同、难评审、难维护的测试代码。
- 你希望先让 AI 分析“测什么、为什么测、成功标准是什么”，再生成测试基座和用例。
- 你希望持续沉淀 P0 API smoke、长链路场景、正常路径和异常路径，让遇到过的问题在后续开发阶段被提前拦截。
- 你希望新增测试主要沉淀为 YAML，并能通过静态 HTML 工作台查看用例、报告和失败详情。

## 和直接让 AI 写测试有什么不同

| 直接让 AI 写集成测试 | 使用本项目 |
| --- | --- |
| 测试逻辑、数据准备、Mock、断言混在大量 Java 测试代码里 | 复用统一测试底座，用 YAML 描述业务用例，测试代码与用例分离 |
| 每次生成风格可能不同，目录、Mock、断言方式不稳定 | 通过技能链统一分析、接线、用例生成、执行和报告结构 |
| 评审者需要阅读测试代码，才能判断用例是否合理 | 评审重点转为分析矩阵和 YAML 断言，工作台可视化查看用例与报告 |
| 容易停留在接口返回码检查，复杂业务链路质量不可控 | 支持响应断言、数据库断言、外部依赖 stub/fake/driver，重点验证真实业务结果 |
| 更偏向一次性生成测试，问题不一定会沉淀为长期回归资产 | 持续沉淀正常/异常场景，形成“问题复现 -> 用例沉淀 -> 修复验证 -> 后续回归拦截”的闭环 |

本项目的核心价值不是“让 AI 多写测试”，而是把 AI 从一次性代码生成，约束到一套可评审、可执行、可持续回归的工程流程里。测试底座长期复用，新增用例主要新增 YAML；遇到过的问题会沉淀为长期回归资产，后续同类问题在开发阶段就能被提前发现。

## 快速开始

当前仓库没有安装器。直接复制技能目录到你的 AI Agent 技能根目录：

```powershell
Copy-Item -Recurse starter-kit\skills\* <agent-skill-root>\
```

```bash
cp -R starter-kit/skills/* <agent-skill-root>/
```

复制后应看到这些 sibling 技能目录：

```text
<agent-skill-root>/
├─ module-test-onboard/
├─ module-test-analyze/
├─ module-mock-create/
├─ module-test-create/
├─ module-test-metadata-create/
├─ module-test-execute/
└─ module-test-shared/
```

在目标 Spring Boot 项目中，对 agent 说：

```text
使用 module-test-onboard 为当前 Spring Boot 模块接入模块测试。
这是全新项目首次接入，请先分析项目并生成分析评审文档。
我审核确认后，再生成最小测试基座和 1 条真实业务基础用例，并执行验证。
metadata-create 先作为可选增强，不作为最小闭环阻塞条件。
```

可选地，先运行 doctor 检查目标项目是否具备基本接入条件：

```powershell
starter-kit\tools\doctor.ps1 -Target <spring-boot-project-root>
```

```bash
starter-kit/tools/doctor.sh <spring-boot-project-root>
```

生成资产后，可选运行 validator 检查 YAML、caseId、目录结构、metadata 引用，以及 P0 场景是否覆盖分析阶段确认的场景契约：

```powershell
starter-kit\tools\validate.ps1 -Target <spring-boot-project-root>
```

```bash
starter-kit/tools/validate.sh <spring-boot-project-root>
```

Bash 版 validator 需要可用的 `python3` 或 `python`。Windows 用户优先使用 PowerShell 版；只有在 Bash / WSL 环境可用时再使用 `.sh`。

更完整的首次上手步骤见：[快速开始](docs/guides/quick-start.md)。可直接复制的不同场景提示词见：[提示词示例](docs/guides/prompt-examples.md)。

## 两条使用链路

本项目分为两种使用方式：全新项目首次接入，以及测试基座已存在后的持续补充。

### 1. 全新项目首次接入

第一次使用时，首要任务不是生成大量用例，而是先把项目分析清楚，并建立可复用的测试基座。

```text
onboard -> analyze -> 人工评审 -> mock-create -> test-create -> execute
```

首轮目标：

- 分析整个项目或目标模块的入口、核心场景、外部依赖、baseline 数据和风险点。
- 生成分析矩阵和接入评审文档，先由人工确认“测什么、为什么测、成功标准是什么”。
- 评审通过后，生成模块测试基座，包括 runner、registry、fixture、stub、driver、baseline、suite 和报告能力。
- 只生成 1 条真实业务基础用例，用它验证测试基座、真实入口接线、执行命令和报告输出是否正确。

首次接入的验收重点是：真实业务入口能通过测试基座跑通，而不是用例数量多。仅验证 runner 的自检用例只能说明通用基座可运行，不能代表首次接入已经达标。

首次接入的详细步骤见：[全新项目首次接入](docs/guides/first-onboarding.md)。

### 2. 持续补充和维护用例

测试基座跑通后，后续进入持续维护阶段。此时不需要每次重建基座，而是围绕新增功能、缺失场景、异常路径、历史问题持续补充用例。

```text
analyze gap -> 人工评审 -> test-create -> execute -> feedback
```

持续维护阶段的目标：

- 分析还缺哪些 API smoke、长链路 scenario、正常路径或异常路径。
- 将待补充用例先落到分析文档，明确业务路径、输入、依赖、断言和预期结果。
- 人工审核通过后，再生成或修复 YAML 用例。
- 执行测试，查看报告，修复测试资产、环境、接线或业务代码问题。
- 遇到过的问题优先补成可复现用例，让它沉淀为长期回归资产。

持续维护的验收重点是：用例是否补准、断言是否有效、失败是否能定位、问题是否能回归拦截。

已有基座后的增量维护见：[持续补充和维护用例](docs/guides/continuous-case-maintenance.md)。

### metadata-create 的位置

`metadata-create` 是旁路增强能力，不是两条主链路的必经步骤。

它可以在测试基座和 YAML 用例已有后执行，用来补充 operation、fixture、assertion、DTO、enum、case catalog 等元数据，让静态工作台展示更完整的用例说明和测试报告信息。

两条主链路和 metadata 旁路的关系见：[AI 工作流](docs/guides/ai-workflow.md)。

## 人工评审重点

首轮重点评审两件事：

- **分析矩阵**：确认 AI 找到的模块入口、核心场景、依赖、数据准备方式和风险点是否正确。如果这里理解错了，后面的用例大概率也会跑偏。
- **用例断言**：确认 YAML case 里的断言是否能证明业务结果。不要只看 HTTP 状态码，还要看返回字段、数据库结果、外部依赖调用结果或事件结果等关键证据。

metadata 是推荐的可选增强步骤。生成后，静态工作台可以基于 metadata 展示更详细的用例说明、operation 信息、fixture 信息、断言信息和测试报告内容。

详细审核清单和常见拒绝原因见：[人工评审指南](docs/guides/human-review-guide.md)。

## 会生成什么

目标 Spring Boot 项目中通常会形成这些测试资产：

```text
<spring-boot-project-root>/
├─ src/
│  └─ test/
│     ├─ java/
│     │  └─ .../
│     │     └─ moduletest/
│     │        ├─ engine/
│     │        ├─ boot/
│     │        ├─ report/
│     │        ├─ project/
│     │        │  ├─ registry/
│     │        │  ├─ baseline/
│     │        │  ├─ fixture/
│     │        │  ├─ stub/
│     │        │  └─ driver/
│     │        └─ suite/
│     └─ resources/
│        ├─ moduletest/
│        │  ├─ baseline/
│        │  ├─ metadata/
│        │  └─ cases/
│        └─ case-workbench/
└─ doc/
   └─ temp/
      ├─ test-analysis/
      ├─ test-metadata/
      └─ test-reports/
```

关键边界是：YAML case 是主要用例资产；Java 测试基座和接线代码应相对稳定；metadata 用于增强可视化和评审，不应成为最小执行链路的硬依赖。

各目录用途和核心/可选边界见：[生成资产结构](docs/guides/generated-structure.md)。

## Workbench 和报告

Workbench 是随技能包提供的本地静态 HTML 用例工作台，入口在：

```text
starter-kit/skills/module-test-shared/workbench/index.html
```

它主要用于：

- 查看 YAML / JSON 用例列表和详情。
- 按目录、接口、场景浏览用例。
- 查看 metadata 增强后的 operation、fixture、assertion 等说明。
- 查看测试运行记录、用例结果和失败详情。

Workbench 不需要后端服务。没有 metadata 时也能基础浏览；有 metadata 时展示信息更完整。

Workbench 内置校验只用于浏览阶段的基础 YAML 结构提示，不替代发布级 validator。接入验收、发布前检查和 P0 长链路 Scenario 的 `scenarioContract` / `sourceEvidence` 闭环，以 `starter-kit/tools/validate.*` 和人工评审为准。

打开方式和报告查看路径见：[快速开始](docs/guides/quick-start.md)。

## Doctor 和 Validator

`starter-kit/tools/doctor.*` 用于检查目标 Spring Boot 项目的基础接入条件，例如 Java、Maven/Gradle、Spring Boot 入口、测试目录和可能的测试命令。

`starter-kit/tools/validate.*` 用于检查已生成资产的一致性，例如 YAML 是否存在、`caseId` 是否重复、case 目录是否符合基本形态、metadata JSON 是否可解析。metadata catalog 存在时，validator 会校验 operation/action 引用是否能在 catalog 中找到；catalog 缺失时只输出 warning，不把 metadata 变成最小闭环硬依赖。对 P0 长链路 Scenario，它还会检查 YAML 是否有 `scenarioVariant`、关键 DB 断言，以及是否覆盖分析矩阵中的 `scenarioContract`、`prepareActions`、`stepDbAsserts`、`finalDbAsserts` 和 `sourceEvidence`。

这些工具不是安装器，也不会重写用户项目。它们适合在接入前后做快速检查，把明显问题先暴露出来。

工具脚本说明见：[starter-kit/tools/README.md](starter-kit/tools/README.md)。

## 示例和文档状态

当前示例和文档仍在首版收敛阶段：

- `starter-kit/skills/module-test-shared/examples/`：技能库内的中性化参考示例，用于理解结构和最佳实践。
- `examples/`：后续放置可下载、可运行的最小 Demo 和复杂参考 Demo；当前不应理解为已完成的可运行示例集合。
- `docs/`：中文文档入口，首批页面以最小上手说明和参考索引为主，仍在补齐中。

当前中文文档入口见：[docs/README.md](docs/README.md)。

## 发布边界

首版公开发布应只包含开源交付目录和根入口文件：`starter-kit/`、`docs/`、`examples/`、`README.md`、`LICENSE`、`CONTRIBUTING.md`、`CHANGELOG.md` 和 `.gitignore`。

`project-design/` 是本地设计与过程产物，不属于开源发布目录。`.tmp-*` 目录只用于本地 validator 验证，也不应进入发布包。

发布包必须包含 `starter-kit/tools/doctor.*` 和 `starter-kit/tools/validate.*`。如果 release 包按 Git tracked 文件生成，发布前需要确认这些工具脚本已经纳入版本控制。

## 第三方组件

`starter-kit/skills/module-test-shared/workbench/vendor/js-yaml.min.js` 是随本地静态 Workbench 分发的 `js-yaml` 3.13.1 浏览器构建，用于在浏览器内解析 YAML。来源项目为 `https://github.com/nodeca/js-yaml`，许可证为 MIT。

## 限制

- 首次接入比直接要求 AI 生成 JUnit 更重。
- 当业务 Oracle、风险优先级和预期结果不明确时，仍需要人工确认。
- YAML、registry、Java 支撑代码和 metadata 之间可能漂移，需要 validator 和人工评审共同约束。
- 本项目不替代 JUnit、Testcontainers、WireMock 或 Spring Boot test utilities 等底层测试基础设施。
- Doctor 和 validator 只做自动化闸口检查，不覆盖完整技能规范。

## 贡献方式

欢迎贡献，但需要守住项目边界：

- 不要随意改变技能语义、模板语义、YAML DSL 含义、生成目录契约或能力表达。
- 示例应保持中性，避免私有业务领域假设。
- validator 规则应优先保证可解释、可复现，并且能回到可评审资产。
- README 和 docs 应优先保证中文表达清晰、流程准确、示例中性。

## 路线图

近期工作重点是降低首次使用门槛，同时不改变核心技能语义：

- 保持 README 和 docs 入口清晰。
- 补齐 quick-start 和 human-review 文档。
- 稳定中性示例。
- 谨慎扩展 doctor / validator 检查。
- 只有在 merge 和 dry-run 行为明确后，再补安装辅助脚本。
