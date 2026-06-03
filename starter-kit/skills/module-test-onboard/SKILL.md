---
name: module-test-onboard
description: 面向首次接入 Spring Boot 模块测试的统一编排入口，串联 analyze、mock-create、test-create、metadata-create 和 execute，以 starter-kit/skills 为跨 Agent 交付根，优先落地最小可运行闭环。
---

# module-test-onboard

## 1. 定位

本技能是新项目或新模块首次接入模块测试技能链的统一入口。它只负责编排和验收，不替代任何下游技能的职责。

标准交付根是：

```text
starter-kit/skills/
```

该目录应复制或映射到目标 AI Agent 的技能目录。不同 Agent 可以按自身技能加载约定做适配，但本技能包不得绑定 `.cursor`、特定 IDE、特定插件或单一 Agent 产品。

首次接入的目标是形成最小可运行闭环：

1. 1 条 P0 API smoke。
2. 1 条 P0 长链路 Scenario。
3. 支撑它们运行的最小 operation、fixture、stub、baseline、driver、suite、metadata、workbench 和结构化 report 能力。

## 2. 触发场景

出现以下情况时使用本技能：

1. 用户要求“首次接入模块测试”“给这个 Spring Boot 模块生成 moduletest”“跑通最小模块测试闭环”。
2. 项目中同时尚无 `src/test/resources/moduletest/cases` 和 `doc/temp/test-analysis`，默认按首次接入处理；已有任一资产时仍按 `module-test-analyze` 增量规则处理。
3. 项目已有零散测试资产，但用户希望按标准技能链重新收敛为可评审、可执行、可追踪的模块测试资产。
4. 用户不知道应先调用哪个技能，需要一个统一入口串联分析、基座、用例、metadata 和执行。

不适用场景：

1. 只要求分析缺口时，直接使用 `module-test-analyze`。
2. 只要求补某个 operation、fixture、stub、driver 或 baseline 时，直接使用 `module-mock-create`。
3. 只要求根据已有矩阵生成或修复 YAML 时，直接使用 `module-test-create`。
4. 只要求刷新 catalog 或检查矩阵/YAML 一致性时，直接使用 `module-test-metadata-create`。
5. 只要求执行已有 case、读取报告或分类失败时，直接使用 `module-test-execute`。

## 3. 必读材料

执行前必须先读取：

1. `../module-test-shared/MANDATORY-READING.md`
2. `../module-test-analyze/SKILL.md`
3. `../module-mock-create/SKILL.md`
4. `../module-test-create/SKILL.md`
5. `../module-test-metadata-create/SKILL.md`
6. `../module-test-execute/SKILL.md`

阅读策略说明：本技能作为 orchestrator/onboarding 编排入口，为理解首次接入的完整默认调用步骤流程，可以预读上述下游 sibling skill；该例外仅适用于本技能，不推广到普通技能。普通技能仍必须遵守 `../module-test-shared/MANDATORY-READING.md` 的最小必要阅读策略。

共享规范只读取完成当前阶段所需的最小集合。不得修改 `module-test-shared` 的 framework、templates、examples、schemas、tools 或共享规范来绕过项目接入问题。

## 4. 输入

开始前至少确认或读取：

1. 目标 Spring Boot 启动模块。
2. 目标业务模块、包路径和用户指定的优先业务流程。
3. 顶层 Feign Client、Controller、事件 consumer、scheduler 或可由 driver 适配的入口。
4. 目标模块相关业务代码、DTO、枚举、关键表、状态字段、金额字段、事件落点和外部依赖。
5. migration、Flyway、Liquibase、初始化 SQL、部署初始化脚本或既有 baseline 数据。
6. 现有测试代码、测试资源、mock/stub 实现、测试配置和可用执行命令。
7. 若已存在 moduletest 资产，读取 `doc/temp/test-analysis/**`、`src/test/resources/moduletest/cases/**`、`src/test/resources/moduletest/metadata/**` 和最近执行报告。

用户输入不足时，先基于源码做最小可证据化分析；无法从源码确认的业务预期必须进入人工确认项，不得由 AI 静默裁决。

## 5. 执行阶段

### 5.1 阶段 A：分析接入边界

调用或按 `module-test-analyze` 的模式选择规则执行；首次接入时为 `initial-bootstrap`。

职责边界：

1. 识别顶层被测入口，不把内部 service/repository 当作正式入口。
2. 输出完整 5 份分析产物。
3. 明确 1 条 P0 API smoke 和 1 条 P0 长链路 Scenario。
4. 明确目标目录、caseId、operationId、前置数据策略、依赖策略和人工确认项。
5. 对每条可生成 case 给出源码证据链、业务 Oracle 来源、关键断言和风险点。

交接产物：

1. `doc/temp/test-analysis/00-测试接入总览.md`
2. `doc/temp/test-analysis/01-顶层入口矩阵.md`
3. `doc/temp/test-analysis/02-场景组织矩阵.md`
4. `doc/temp/test-analysis/03-API用例组织矩阵.md`
5. `doc/temp/test-analysis/04-依赖、基线与生成前确认项.md`

### 5.2 阶段 B：补齐测试基座和接线

调用或按 `module-mock-create` 执行。

职责边界：

1. 消费 `01` 和 `04`，补齐测试基座、operation、fixture、stub、driver、baseline、suite 和 report。
2. 优先复用共享 framework/package，不重新发明 runner、report model 或 base test。
3. 只补首批 P0 目标所需能力。
4. 对无法自动接线的能力输出 `manual-confirm` 原因。

交接产物：

1. `src/test/java/.../moduletest/boot/**`
2. `src/test/java/.../moduletest/engine/**`
3. `src/test/java/.../moduletest/report/**`
4. `src/test/java/.../moduletest/project/registry/**`
5. `src/test/java/.../moduletest/project/fixture/**`
6. `src/test/java/.../moduletest/project/stub/**`
7. `src/test/java/.../moduletest/project/driver/**`
8. `src/test/java/.../moduletest/suite/**`
9. `src/test/resources/moduletest/baseline/**`
10. 最小可执行所需测试配置。

### 5.3 阶段 C：生成首批 YAML 用例

调用或按 `module-test-create` 执行。

职责边界：

1. 只消费分析矩阵中已明确的目标 case。
2. 首批只生成 1 条 P0 API smoke 和 1 条 P0 长链路 Scenario。
3. YAML steps 必须走顶层 operation 或 driver，不绕过真实入口。
4. 前置数据只构造合法业务起点，不替代被测业务动作。
5. 断言必须最小充分，并标明业务 Oracle 来源。

交接产物：

1. `src/test/resources/moduletest/cases/api/<EntryClass>/<entryMethod>/<caseNature>/<case-file>.yaml`
2. `src/test/resources/moduletest/cases/scenario/<businessDomain>/<businessFlow>/<caseNature>/<case-file>.yaml`
3. 必要的 suite 入口或目录扫描配置。
4. `src/test/resources/case-workbench/**`

### 5.4 阶段 D：刷新 metadata 和工作台索引

调用或按 `module-test-metadata-create` 执行。

职责边界：

1. 生成可选 metadata、catalog 和 review report。
2. 校验分析矩阵与 YAML 的一致性。
3. 记录推断项、缺失项、重复 caseId、未注册 operation 或路径不一致问题。
4. metadata 不得成为测试执行主链路依赖。

交接产物：

1. `src/test/resources/moduletest/metadata/project-manifest.json`
2. `src/test/resources/moduletest/metadata/operation-catalog.json`
3. `src/test/resources/moduletest/metadata/fixture-action-catalog.json`
4. `src/test/resources/moduletest/metadata/assertion-catalog.json`
5. `src/test/resources/moduletest/metadata/enum-catalog.json`
6. `src/test/resources/moduletest/metadata/case-catalog.json`
7. `src/test/resources/moduletest/metadata/dto-schema/**`
8. `doc/temp/test-metadata/metadata-review-report.md`

### 5.5 阶段 E：执行最小闭环

调用或按 `module-test-execute` 执行。

职责边界：

1. 先做结构校验，再对齐环境和 baseline。
2. 先执行 P0 API smoke，再执行 P0 长链路 Scenario。
3. 读取真实结构化报告，不用 Markdown 替代原始报告。
4. 对失败分类为结构、环境、baseline、适配层、fixture/stub、case/assertion 或业务代码问题。
5. 只有满足报告规范时，才维护业务 Bug 台账。
6. 执行反馈可回流到 `module-test-analyze` 做 `execution-feedback-analysis`。

交接产物：

1. `doc/temp/test-reports/runs/<runId>/run-summary.js`
2. `doc/temp/test-reports/runs/<runId>/environment.js`
3. `doc/temp/test-reports/runs/<runId>/cases/**`
4. `doc/temp/test-reports/workbench-index.js`
5. 执行总结、失败分类、下一步修复建议和必要的业务 Bug 台账变更。

## 6. 成功档位

首次接入按 L1/L2/L3 三档报告进度：

| 档位 | 达成标准 | 必须产物 | 用户价值 |
| --- | --- | --- | --- |
| L1 | 完成分析接入边界 | `doc/temp/test-analysis/00-04` | 看见 AI 对入口、场景、依赖、baseline、缺口和首批目标的理解 |
| L2 | 完成测试资产生成 | 测试基座、最小 YAML、metadata、workbench | 看见可评审、可索引、可准备执行的测试资产 |
| L3 | 完成真实执行闭环 | 目标 case 通过或失败被结构化分类，生成真实 report | 看见执行结果、问题归类和下一步闭环路径 |

报告口径：

1. 已达 L1 但 L2 阻塞时，说明缺少哪些接线能力或人工确认项。
2. 已达 L2 但 L3 阻塞时，说明是结构、环境、baseline、适配层、fixture/stub、case/assertion 还是业务代码问题。
3. 未达 L3 不等于整体失败；必须说明当前档位、阻塞点、证据和下一步。
4. 不得在未真实执行时声称 L3 达成。

## 7. 首批最小生成范围

首次接入只允许生成：

1. 1 条 P0 API smoke。
2. 1 条 P0 长链路 Scenario。
3. 支撑上述两条 case 的最小 operation。
4. 支撑上述两条 case 的最小 fixture action。
5. 支撑上述两条 case 的最小 stub/fake。
6. 必需 baseline 初始化。
7. 必需事件、任务或异步 driver。
8. 必需 suite、report、metadata 和 workbench 资产。

首批完成前不得铺开：

1. 大量 P1/P2。
2. 大量边界、失败、幂等、权限、兼容路径。
3. 与首批目标无关的 registry、fixture、stub、driver 或 baseline。
4. 为了展示数量而生成的重复 YAML。

## 8. 失败降级口径

遇到阻塞时按以下方式降级，而不是绕过规范：

1. 分析证据不足：停在 L1，输出人工确认项和需要补充的源码/需求/接口契约。
2. operation、fixture、stub、driver、baseline 或 assertion 能力不足：停在 L1 或 L2，转交 `module-mock-create` 补齐，不生成假可执行 YAML。
3. 矩阵与 YAML 不一致：停在 L2，转交 `module-test-metadata-create` 输出一致性报告，不静默修正或伪造 catalog。
4. 环境或依赖不可运行：停在 L2，记录环境阻塞和最小复现命令，不伪造执行结果。
5. 执行失败：停在 L3 之前或 L3 分类完成状态，按 `module-test-execute` 分类；不能独立断定时进入待人工确认。
6. 源码现状与明确业务预期冲突：按业务预期保留断言或进入人工确认；不得为了通过而改成源码现状。
7. 业务 Oracle 不明确：标记 `manual-confirm`，不得静默生成强断言。

## 9. 禁止事项

1. 禁止绑定 `.cursor`、特定 IDE、特定插件或单一 Agent 产品。
2. 禁止把 `starter-kit/skills` 之外的目录作为标准交付根。
3. 禁止修改 `module-test-shared` 的共享 framework、templates、examples、schemas 或 tools 来适配单个项目。
4. 禁止跳过分析矩阵直接生成 YAML。
5. 禁止用内部 service/repository 替代 Feign、Controller、Event driver 或 Scheduler driver 等正式被测入口。
6. 禁止用弱断言、降级场景、跳过核心步骤或 Plan B 换取执行通过。
7. 禁止把系统 baseline 写入 case `prepare`。
8. 禁止首次接入时批量铺开 P1/P2 或大量边界用例。
9. 禁止伪造 metadata、catalog、workbench 数据或执行报告。
10. 禁止把测试资产、fixture、stub、baseline、环境或适配层问题登记为业务代码 Bug。
11. 禁止覆盖已有无关测试资产；发现并行改动时只在目标范围内顺着现状补充。

## 10. 自检清单

输出最终总结前至少确认：

1. 是否明确说明标准交付根是 `starter-kit/skills/`，且没有绑定 `.cursor`。
2. 是否读取了必需技能说明和共享必读材料。
3. 是否完成或明确阻塞 `module-test-analyze` 的 5 份分析产物。
4. 是否至少识别 1 条 P0 API smoke 和 1 条 P0 长链路 Scenario。
5. 是否给出每条首批 case 的源码证据链、业务 Oracle 来源、风险点和关键断言。
6. 是否区分 baseline、fixture、prepare 和 step。
7. 是否没有把内部 service/repository 当作正式被测入口。
8. 是否只生成首批最小范围所需的接线和 YAML。
9. 是否已刷新或明确阻塞 metadata/catalog。
10. 是否已执行目标 case 或明确记录无法执行的具体原因。
11. 是否生成真实结构化报告或明确说明未达 L3 的阻塞点。
12. 是否按规范分类执行失败，没有把所有失败都归为业务代码 Bug。
13. 是否说明当前达到 L1/L2/L3 哪一档，以及下一步缺口。
14. 是否未修改共享框架、templates、examples、schemas、tools 或无关项目文件。

## 11. 最终汇报格式

最终回复必须包含：

1. 当前达到的成功档位：L1、L2 或 L3。
2. 本次完成的阶段和关键产物路径。
3. 未完成项、阻塞原因和下一步所属技能。
4. 首批目标 case：P0 API smoke 和 P0 长链路 Scenario。
5. 执行结果和 report 路径；未执行时说明具体原因。
6. 修改过的文件路径。
