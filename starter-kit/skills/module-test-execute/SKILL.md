---
name: module-test-execute
description: 面向任意 SpringBoot 项目，按固定节奏或增量维护范围校验结构、执行模块测试、读取结构化报告，维护真实业务代码 Bug 台账，并输出基于真实执行结果的问题清单和可回流到 module-test-analyze 的用例缺口反馈。
---

# module-test-execute

## 1. 目标

本技能负责把已经生成的模块测试真正跑起来，并沉淀真实执行结果：

1. 执行前结构合规检查。
2. 环境对齐。
3. smoke 执行。
4. 首条长链路 scenario 执行。
5. 结构化报告读取。
6. 问题分类和下一步修复建议。
7. 增量用例执行后的缺口反馈。
8. 真实业务代码 Bug 的增量台账维护。

## 2. 必读材料

执行前必须先读取：

1. `../module-test-shared/MANDATORY-READING.md`

重点遵守：

1. `specs/case-organization-spec.md`
2. `specs/reporting-spec.md`
3. `specs/assertion-spec.md`

执行反馈中的矩阵字段名称和取值以 `specs/case-organization-spec.md` 为准；本技能只建议，不直接改矩阵。
业务 Bug 台账路径、字段、状态和禁止登记范围以 `specs/reporting-spec.md` 为准。

## 3. 执行节奏

1. 先检查用例目录结构。
2. 再检查 suite 指向的 YAML 文件是否存在。
3. 再对齐运行环境和 baseline。
4. 先跑 API smoke。
5. 再跑首条 P0 长链路场景。
6. 根据失败类型推进修复。

已有 moduletest 项目可按维护范围执行：

| 模式 | 用途 |
| --- | --- |
| `changed-cases` | 只跑本次新增或修改 case |
| `gap-p0` | 跑本轮新增的 P0 缺口 case |
| `failed-rerun` | 只重跑上次失败 case |
| `impact-regression` | 按 operation / businessFlow 跑受影响场景 |

维护执行模式不改变 runner 协议，只改变选择 case 的范围和输出总结口径。

## 3.1 命令执行规则

执行命令必须以目标项目实际构建方式为准。生成或运行命令前先确认当前 shell、工作目录、父子模块关系和 Maven/Gradle profile。

Maven 多模块项目中，如果使用 `-pl <target-module> -am` 并同时用 `-Dtest=<TestClass>` 定向执行，必须处理上游模块没有该测试类的问题：

1. 优先使用目标模块可执行的最小命令。
2. 需要 `-am` 构建依赖模块时，添加 `-Dsurefire.failIfNoSpecifiedTests=false`，避免上游模块因没有指定测试类失败。
3. 在 PowerShell 中，包含点号、等号或通配符的 `-D...` 参数应整体加引号，例如 `'-Dtest=com.example.moduletest.suite.ApiSmokeSuiteTest'`。
4. 不同 shell 的转义方式不同，不能把某个 shell 的命令原样当作通用命令。

每次真实执行都必须保留可追溯日志：

1. 控制台输出可以摘要，但必须记录完整命令。
2. 长命令或重跑命令应把完整日志保存到 `doc/temp/test-reports/manual-run-logs/` 或项目约定的临时报告目录。
3. 执行超时时，记录已运行时长、当前阶段和最后可见日志，不得直接推断测试通过或失败类型。
4. 执行失败后先读取 surefire/gradle 原始报告和结构化 report，再分类失败原因。

## 4. 结构校验

执行前至少校验：

1. API case 是否位于 `api/<EntryClass>/<entryMethod>/<success|failure|edge>/`。
2. Scenario case 是否位于 `scenario/<businessDomain>/<businessFlow>/<success|failure|edge>/`。
3. `caseNature` 是否合法。
4. suite 中列出的 YAML 文件是否存在。
5. operation 是否已注册。
6. fixture action 是否已注册。
7. 若存在 `case-catalog.json`，则校验其与 YAML 的 `caseId`、`filePath` 是否一致；若不存在，只记录 metadata 缺失，不阻塞执行。
8. 当前 suite 的扫描范围是否只包含本轮要执行且已经完成接线的 case；首次 quickstart 不得让未确认、未注册或历史残留 case 混入最小执行范围。
9. P0 Scenario 是否存在 Scenario Implementation Contract，且 YAML 的 prepare、steps、step assertions 和 finalAssert 覆盖契约中的 required 项。

如 `starter-kit/tools/validate.*` 可用，应先运行 validator 辅助完成上述结构校验；不可用时按本节逐项人工检查。

结构校验失败时，优先修结构，不直接进入业务失败分析。

## 5. 报告要求

原始结构化报告必须自动生成到：

```text
doc/temp/test-reports/runs/<runId>/
```

包括：

1. `run-summary.js`
2. `environment.js`
3. `cases/<suite>/<caseType>/<caseId>.js`
4. `workbench-index.js`

Markdown 只能做总结，不能替代真实执行报告。

## 6. 失败分类

至少区分：

1. 结构规范问题。
2. 环境问题。
3. baseline 问题。
4. 适配层问题。
5. fixture / stub 问题。
6. case / assertion 问题。
7. 业务代码问题。
8. 工作台索引或展示问题。

## 7. 业务 Bug 台账维护

失败分类后，按 `specs/reporting-spec.md` 的业务 Bug 台账契约判断是否登记。

登记条件：

1. 失败已被分类为业务代码问题。
2. 有真实结构化报告、失败堆栈、业务断言或源码依据。
3. 已排除测试资产、适配层、结构和环境问题。

维护规则：

1. 台账路径、字段、状态和处理方式只使用 `reporting-spec.md` 的定义。
2. 同一问题已存在时，更新状态、处理方式、修复/规避说明或复测 runId，不新增重复条目。
3. 不能独立断定为业务代码 Bug 的失败，写入待人工确认项，不进入业务 Bug 台账。
4. 非业务代码问题只能写入执行总结或普通问题清单，不得进入业务 Bug 台账。

## 8. 输出要求

每次执行后至少整理：

1. 当前执行范围。
2. 最新 runId。
3. 报告路径。
4. 通过数量。
5. 失败数量。
6. 每个失败 case 的失败阶段和分类。
7. 需要修复的文件或配置。
8. 工作台是否能加载最新报告。
9. Scenario 失败是否违反 Scenario Implementation Contract。
10. 哪些失败属于 case / fixture / assertion 问题。
11. 哪些失败说明业务代码问题。
12. 哪些失败提示应回到 `module-test-analyze` 补场景或补断言。
13. 建议更新的矩阵项，例如 `是否实现=部分实现`、`gapType=missing-assertion`、`gapType=stale-case`。
14. 本次新增业务 Bug 数。
15. 本次更新业务 Bug 数。
16. 未登记为业务 Bug 的失败及原因。
17. 业务 Bug 台账文件路径。

## 9. 禁止事项

1. 禁止在没有真实执行的情况下伪造 run 结果。
2. 禁止把 Markdown 当作原始报告。
3. 禁止绕开共享报告目录约定。
4. 禁止忽略结构校验直接分析业务失败。
5. 禁止直接修改分析矩阵；执行反馈只输出建议，由 `module-test-analyze` 负责矩阵调整。
6. 禁止把测试用例、断言、fixture、stub、baseline、适配层或环境问题登记为业务代码 Bug。
