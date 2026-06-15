---
name: module-test-analyze
description: 面向任意 SpringBoot 项目，分析模块测试接入边界和增量用例缺口。用于新项目首次 moduletest 接入，也用于已有 moduletest 项目分析还缺哪些场景/API 用例、指定新增功能/接口/事件需要补哪些测试、根据执行失败反推缺失断言或异常场景，并输出可供 mock/create/metadata/execute 消费的矩阵。
---

# module-test-analyze

## 1. 目标

本技能用于把一个新项目或新模块分析成后续技能可直接落地的测试接入设计，也用于已有模块测试资产的增量用例缺口分析。

重点不是罗列接口，而是输出稳定、可执行、可校验的生成约束：

1. 顶层入口矩阵。
2. 场景组织矩阵。
3. API 用例组织矩阵。
4. 目标目录树和命名规则。
5. 首批生成清单或增量缺口清单。
6. 依赖、baseline 和生成前确认项。

这些产物必须同时满足两个目标：

1. 能直接驱动后续 `mock-create / create / metadata-create / execute`。
2. 便于人工评审每条 case “在测什么、属于什么场景、为什么需要它、成功标准是什么、是否已经实现”。

## 2. 工作模式

执行前先判断工作模式。除非用户明确指定，按下面规则自动选择：

| 模式 | 触发场景 | 输出行为 |
| --- | --- | --- |
| `initial-bootstrap` | 新项目、新模块、无 `src/test/resources/moduletest/cases` 且无 `doc/temp/test-analysis` | 保持现有完整 5 份文档输出 |
| `incremental-gap-analysis` | 已有 moduletest，用户问“还缺哪些用例”“补哪些场景”“测试覆盖还缺什么” | 主要更新 `02-场景组织矩阵.md` / `03-API用例组织矩阵.md` |
| `feature-impact-analysis` | 用户指定新增功能、接口、事件、scheduler 或业务流 | 只分析相关入口和业务流，补矩阵缺口 |
| `execution-feedback-analysis` | 用户提供执行失败、报告路径或要求根据失败反推用例 | 标记缺失断言、缺失异常场景、过期 case |

默认规则：

1. 存在 `src/test/resources/moduletest/cases` 或 `doc/temp/test-analysis` 时，默认使用增量模式。
2. 用户说“缺哪些用例”“补哪些场景”“某接口需要补哪些测试”时，使用 `incremental-gap-analysis` 或 `feature-impact-analysis`。
3. 增量模式不重写 5 份文档，除非用户明确要求全量重建。
4. 增量模式不生成 YAML、不修改已有 case，除非用户明确要求进入用例生成或修复。

## 3. 必读材料

执行前必须先读取：

1. `../module-test-shared/MANDATORY-READING.md`

并按其中针对 `module-test-analyze` 的要求继续读取最小必要共享规范。

重点必须遵守：

1. `specs/case-organization-spec.md`
2. `specs/yaml-case-spec.md`
3. `specs/operation-spec.md`

增量矩阵字段和取值以 `specs/case-organization-spec.md` 的“增量矩阵字段”为准，本技能只负责判定并写入矩阵。

## 4. 分析输入

至少分析：

1. SpringBoot 启动模块。
2. 顶层 Feign Client。
3. Controller。
4. 事件 consumer / scheduler 等可作为测试入口的驱动点。
5. 目标模块相关业务代码。
6. 外部依赖接口。
7. 已有测试代码和测试资源。
8. migration、Flyway、Liquibase、初始化 SQL、部署初始化脚本。
9. 数据库关键表和配置。
10. 多模块项目中与启动模块相邻的 client/api、app/controller、service/impl、mapper、doc、test、resources 等 sibling 模块；不得只分析启动模块后判定缺少业务入口或业务 Oracle。

即使用户只给出很短的需求，也必须按上述输入范围主动补足分析上下文。不能因为用户没有在 prompt 中点名 sibling 模块、接口文档、Mapper、已有测试或配置，就把入口识别、业务 Oracle、fixture、stub、driver 和 DB 断言目标全部标成无法分析。

增量模式优先读取：

1. `doc/temp/test-analysis/01-顶层入口矩阵.md`
2. `doc/temp/test-analysis/02-场景组织矩阵.md`
3. `doc/temp/test-analysis/03-API用例组织矩阵.md`
4. `doc/temp/test-analysis/04-依赖、基线与生成前确认项.md`
5. `src/test/resources/moduletest/cases/**`
6. `src/test/resources/moduletest/metadata/case-catalog.json`
7. `src/test/resources/moduletest/metadata/operation-catalog.json`
8. 用户指定的新增功能、接口、事件或业务流源码
9. 必要时读取最近执行报告 `doc/temp/test-reports/runs/**`
10. `execution-feedback-analysis` 可读取 `doc/temp/test-reports/business-bug-tracker.md` 或 `doc/temp/test-reports/business-bugs/*.md`

增量模式如果用户指定了功能、接口或事件，只分析相关入口和业务流，不做无边界全量扩散。

被测入口必须优先使用：

1. Feign Client。
2. 没有 Feign 时使用 Controller。
3. 事件类入口使用项目测试 driver 适配。

禁止把内部 `AppService`、`DomainService`、`Repository` 当作正式被测入口。

## 5. 标准输出目录

所有分析产物输出到：

```text
doc/temp/test-analysis/
```

`initial-bootstrap` 必须输出 5 个文件：

1. `00-测试接入总览.md`
2. `01-顶层入口矩阵.md`
3. `02-场景组织矩阵.md`
4. `03-API用例组织矩阵.md`
5. `04-依赖、基线与生成前确认项.md`

旧的“接口用例清单”“场景清单”“依赖清单”“前置数据策略”“人工确认项”“baseline SQL 策略”等散文件不再作为默认产物，必须合并进上述矩阵和确认项文档。

增量模式默认只更新受影响文档，不要求补齐或重写全部 5 个文件。

增量模式输出规则：

1. 只分析 Scenario 时，只更新 `02-场景组织矩阵.md`。
2. 只分析接口/API case 时，只更新 `03-API用例组织矩阵.md`。
3. 发现未登记 operation 时，更新 `01-顶层入口矩阵.md`。
4. 发现缺 fixture、stub、baseline、driver 时，更新 `04-依赖、基线与生成前确认项.md`。
5. YAML 存在且路径匹配时，矩阵标记 `是否实现=是`。
6. 业务需要但 YAML 不存在时，矩阵标记 `是否实现=否`。
7. YAML 存在但步骤或断言明显不足时，矩阵标记 `是否实现=部分实现`，`gapType=missing-assertion`。
8. YAML 存在但矩阵无登记时，补登记或输出待确认项。

`execution-feedback-analysis` 规则：

1. 可以读取业务 Bug 台账识别业务风险和防回归缺口。
2. 不负责登记或修改业务 Bug 台账；台账由 `module-test-execute` 维护。
3. 业务 Bug 已修复但缺少防回归用例时，在 `02` 或 `03` 补缺口，标记 `是否实现=否`，`gapType=missing-success` 或 `missing-failure`。
4. 业务 Bug 对应 case 已存在但断言不足时，标记 `是否实现=部分实现`，`gapType=missing-assertion`。
5. 不把测试代码、fixture、stub、baseline、断言不合理或环境问题当作业务风险缺口。

## 6. 输出要求

### 6.1 `00-测试接入总览.md`

至少包含：

1. 目标模块和测试目标。
2. 顶层入口类型概览。
3. 任务识别结论：`taskMode`、目标启动模块、已有 moduletest 资产、当前阶段边界、是否允许生成真实业务 case、必须读取的 sibling 范围、最小执行命令线索。
4. 首批落地策略：识别候选 P0 API smoke、P0 长链路 scenario 和基础验证用例；默认 quickstart 目标是 1 条真实业务基础用例。业务 Oracle 或环境未确认时，先输出候选真实业务接线、候选断言和人工确认项；只有用户明确只允许通用自检，或本地证据无法支撑任何真实业务入口接线时，才以基础验证用例验证通用测试基座。
5. 预计测试代码结构。
6. 预计 case 目录结构。
7. 关键风险。
8. 后续技能消费方式。

### 6.2 `01-顶层入口矩阵.md`

按表格输出：

1. 入口类。
2. 方法名。
3. 入口类型：Feign / Controller / Event / Scheduler / Driver。
4. operationId 建议。
5. DTO / 参数类型。
6. 是否作为正式被测入口。
7. 建议测试类型：api / scenario / both / skip。
8. source 文件路径。
9. 待确认项。
10. `mockCreateAction`：registry / driver / skip / manual-confirm。

要求：

1. `mockCreateAction` 必须明确指出该入口后续应如何落到测试基座。
2. 若入口不能直接自动接线，必须写明 `manual-confirm` 原因，避免 `mock-create` 二次猜测。
3. 对已确认为正式被测入口的候选 P0 目标，不得只写 `manual-confirm`；必须同时给出 operation registry 目标、需要的 fixture/stub/driver/baseline、DTO/request 线索和最小断言目标。仍需人工确认的内容写在待确认项中。

### 6.3 `02-场景组织矩阵.md`

按表格输出：

1. 业务域 `businessDomain`。
2. 业务流 `businessFlow`。
3. `scenarioVariant`：同一业务流下的用例变体，例如正常路径、幂等、重复提交、非法状态、权限/归属失败、外部依赖失败等。
4. 场景标题。
5. `scenarioSummary`：一句话说明这个场景在测什么。
6. `businessGoal`：业务目的。
7. `triggerCondition`：触发条件或入口条件。
8. 用例性质 `success/failure/edge`。
9. `primaryOperation`。
10. `coveredOperations`。
11. 优先级。
12. 目标 YAML 文件路径。
13. 建议 caseId。
14. 是否首批生成。
15. 前置数据策略。
16. `expectedOutcome`：预期业务结果。
17. `riskPoint`：为什么要测，风险点在哪里。
18. 关键断言。
19. 源码证据链 `sourceEvidence`：`entry=...; dto=...; branch=...; db=...; oracle=...`。
20. 契约状态 `contractStatus`：`ready / blocked / manual-confirm`。
21. 增量字段：`reviewNotes`、`是否实现`、`实现来源`、`gapType`、`建议批次`。

Scenario 以业务流为主维度，不按单个接口、用例变体、断言目标或异常原因拆目录。

要求：

1. 不能只写路径、operation 和优先级，必须让评审者看出场景意图。
2. `scenarioSummary` 和 `expectedOutcome` 必须可直接指导 YAML `title`、`steps` 和核心断言。
3. `riskPoint` 必须帮助后续决定哪些 case 保留在首批、哪些可以后置。
4. 增量模式必须按共享规范填充增量字段，让 `module-test-create` 能筛选缺口。
5. 每条待生成场景必须能追溯到源码证据：被测入口、关键 DTO、核心业务分支、关键表/状态字段、外部依赖或事件落点。
6. 前置数据策略必须明确区分 baseline、fixture、prepare 和 step 产生的数据；prepare 只能构造真实业务起点，不能替代被测动作。
7. 关键断言必须区分“必须断言”和“不应额外断言”的范围；缺少断言能力时，不得标记为可直接生成，必须进入 `04-依赖、基线与生成前确认项.md`。
8. 关键断言必须标明业务 Oracle 来源：需求/接口契约/设计文档/矩阵预期/领域不变量/源码现状。源码现状只能作为实现证据，不能单独作为业务正确性依据。
9. 若发现源码现状与明确业务预期或领域不变量冲突，必须记录 `codeBehavior`、`expectedBusinessBehavior`、`conflict=是`、`decision`，并进入待确认项或业务 Bug 风险，不得把错误实现当成预期结果。
10. `businessFlow` 必须表示稳定业务能力或主流程；不得包含 `success/failure/edge`、幂等、重复提交、非法状态、权限失败、具体数据类型、状态枚举、异常原因或断言目标等变体语义。
11. 同一业务能力下的正常、失败、边界、幂等、重复提交、不同输入类型、外部依赖失败等差异，必须归入同一 `businessFlow`，通过 `caseNature`、`scenarioVariant`、case 文件名、title、tags 和断言区分。
12. 只有业务目标、参与角色、主流程阶段、状态机路径、核心数据生命周期或最终业务终态明显不同，才允许拆成新的 `businessFlow`。
13. 首批候选 Scenario 必须把“测试基座如何接线”写清楚：需要注册哪些 operation、哪些 fixture action、哪些 stub/fake、哪些事件或任务 driver、哪些 baseline 或环境配置、哪些 DB 表/字段作为断言目标。不能只写业务标题和 manual-confirm。
14. 首批或 P0 Scenario 必须输出 `specs/case-organization-spec.md` 定义的结构化 Scenario Implementation Contract，包括 Registry Coverage、Prepare Contract、Step Contract 和 Final Assertion Contract。
15. 如果无法写出上述契约，说明当前还不是可生成状态；应进入 `04-依赖、基线与生成前确认项.md`，不得把该场景交给 `module-test-create`。

### 6.4 `03-API用例组织矩阵.md`

按表格输出：

1. 入口类 `entryClass`。
2. 方法名 `entryMethod`。
3. operationId。
4. DTO。
5. `caseSummary`：一句话说明这条 case 在测什么。
6. `ruleUnderTest`：验证的规则或校验点。
7. `inputVariant`：本条 case 的输入变体。
8. 用例性质 `success/failure/edge`。
9. 优先级。
10. 目标 YAML 文件路径。
11. 建议 caseId。
12. 是否首批生成。
13. `expectedResult`：预期返回或状态变化。
14. `riskPoint`：为什么要保留这条。
15. 关键请求字段。
16. 关键断言。
17. 增量字段：`reviewNotes`、`是否实现`、`实现来源`、`gapType`、`建议批次`。

API 用例以接口类和方法为主维度。

要求：

1. 同一个接口下的多个 case 必须通过 `ruleUnderTest` 和 `inputVariant` 区分，而不是只靠文件名或 success/failure。
2. `caseSummary` 和 `expectedResult` 必须足以让评审者在不打开 YAML 的情况下理解 case 意图。
3. 增量模式必须按共享规范填充增量字段，让 `module-test-create` 能筛选缺口。
4. 每条待生成 API case 必须能追溯到源码证据：入口方法、DTO 字段、参数校验/权限/归属/幂等等规则来源、关键返回或状态变化。
5. 若 `ruleUnderTest` 或 `expectedResult` 只能靠推测得出，必须标记 `manual-confirm` 或补充待确认项，不得交给 `module-test-create` 直接生成。
6. `expectedResult` 必须标明业务 Oracle 来源；不得仅因源码当前返回某个结果，就把该结果写成业务正确预期。
7. 若 AI 只能基于经验判断业务合理性，必须把判断写入 `reviewNotes` 并标记 `manual-confirm`，不能静默决定断言。
8. 首批候选 API smoke 必须给出 operation registry 目标、DTO/request 样例来源、fixture/stub 需求、响应断言和必要 DB 断言目标。不能只列出接口名后交给 `mock-create` 二次猜测。
9. 对创建、启动、提交、审批、转账、归集、批次、任务等会依赖业务前置实体的 API smoke，必须把“合法业务起点”写清楚：哪些是系统 baseline，哪些必须由 fixture action 在 YAML `prepare.actions[]` 中准备，哪些由被测 step 产生。API case 不等于无前置；如果缺少 fixture 方案，不得标记为可直接生成。
10. 如果某个 API smoke 的前置数据包括钱包、账户、订单、批次、地址、余额、策略、能力开关、归属关系等业务实体，这些数据默认属于业务 fixture 或场景共享前置，不得写成系统 baseline，除非它们确实是所有 case 共用的稳定系统预置数据。

### 6.5 `04-依赖、基线与生成前确认项.md`

至少包含：

1. 外部依赖清单。
2. stub/fake/真实接入策略。
3. 系统 baseline 数据。
4. 业务合法前置数据。
5. 禁止写入 case `prepare` 的数据。
6. 推荐 fixture action。
7. `implementationTarget`：baseline / fixture / stub / env-config / manual-confirm。
8. baseline SQL 来源、顺序、幂等策略。
9. 生成前必须人工确认的问题。

要求：

1. 每项依赖或前置至少要能落到一个明确实现目标，减少 `mock-create` 的推断空间。
2. 若无法直接落地，必须标记 `manual-confirm` 并给出原因。
3. 对阻塞真实场景生成的缺口，必须明确后续动作：补 operation、补 fixture、补 stub、补 driver、补 assertion、补 baseline 或人工确认。
4. 缺少上述能力时，不得建议用降级场景、弱断言、内部 service/repository 调用或 Plan B 代替真实测试路径。
5. 对首批真实业务目标，`04` 必须形成 mock-create 可消费的最小接线清单：operationId、目标入口、fixture action、stub/fake、driver、baseline、环境配置、断言能力和仍需人工确认的问题。
6. 对复杂业务目标，必须给出 `prepare.actions[]` 设计草案：actionId、输入参数、saveAs 返回变量、后续 request/断言如何引用。不能只把业务前置写进 baseline SQL 后让 YAML `prepare` 为空。
7. baseline 只承载系统运行必需的稳定预置数据；case 专属或场景专属的合法业务起点必须进入 fixture action。若分析产物把业务实体前置放入 baseline，应标记为待修正，不得交给 `module-test-create` 直接生成。

### 6.6 可生成性判定

矩阵中标记为可交给 `module-test-create` 的条目，必须同时满足：

1. 有明确真实业务起点、被测入口和预期业务终态。
2. 有源码证据链支撑场景、规则和断言，不依赖 AI 猜测。
3. baseline、fixture、prepare、step 的职责边界清楚。
4. operation、fixture、stub、driver、assertion 能力已存在，或在 `04` 中给出明确补齐动作。
5. 必须断言和不应额外断言的范围清楚。
6. 业务 Oracle 来源清楚；若源码现状与业务预期冲突，已明确按业务预期生成、登记业务 Bug 风险，或进入 `manual-confirm`。
7. 若目标 case 依赖业务前置实体，已明确至少一个 fixture action 可准备合法起点，并明确 YAML `prepare.actions[]` 需要引用该 action；否则只能进入能力补齐项。
8. P0 Scenario 的结构化 `scenarioContract.status=ready`，且 `sourceEvidence` 覆盖入口、DTO、业务分支、DB 落点和 Oracle 来源。

不满足任一条件时，只能输出为生成前确认项或能力补齐项，不得标记为可直接生成 YAML。

若条目暂不可直接生成 YAML，但已经识别真实顶层入口，仍必须保留为“候选真实业务目标”，并补齐 operation / fixture / stub / driver / baseline 的候选接线动作和人工确认问题。不得直接用通用自检覆盖这些候选目标。

## 7. 缺口判定标准

应补 Scenario：

1. 跨多个 operation。
2. 涉及事件驱动闭环。
3. 涉及资金、状态机、审批、任务、批次、异步补偿。
4. 需要验证数据库事实和业务终态。
5. 需要覆盖成功、失败、幂等、重复投递、乱序等业务流程。

应补 API case：

1. 顶层接口 smoke。
2. 参数校验。
3. 权限或归属校验。
4. 查询过滤、分页、空结果。
5. 单接口幂等或兼容路径。

不建议补：

1. 纯 getter/setter 或无业务分支薄包装。
2. 已被高价值 Scenario 完整覆盖且无独立规则的接口。
3. 只能通过内部 service/repository 触发的路径。

## 8. 自检清单

`initial-bootstrap` 输出前至少确认：

1. 是否识别了顶层入口。
2. 是否至少识别 1 条 P0 长链路场景。
3. 是否至少识别 1 条关键 API smoke。
4. 是否给出了目标目录和文件名。
5. 是否给出了 caseId 建议。
6. 是否区分 baseline、fixture、prepare。
7. 是否没有把内部 service/repository 当作被测入口。
8. 是否输出完整 5 份文档。
9. 场景矩阵和 API 矩阵是否都具备“摘要 + 风险点 + 预期结果”，能支撑人工评审。
10. `01` 与 `04` 是否已经给出足够信息供 `mock-create` 落基座，而不需要大量二次猜测。
11. 每条首批待生成 case 是否具备源码证据链、真实业务起点、关键数据落点和最终业务终态。
12. 是否明确区分 baseline、fixture、prepare、step，且没有让 prepare 替代正式业务动作。
13. 是否为关键断言标明业务 Oracle 来源，且没有把源码现状直接等同于业务正确性。
14. 若已识别真实业务入口，是否至少形成 1 个可供人工确认的真实业务基础用例接线方案，而不是只输出通用自检。

增量模式输出前至少确认：

1. 是否读取已有 YAML 和 `case-catalog.json`。
2. 是否核对矩阵 `是否实现` 与真实文件路径。
3. 是否避免重复新增已有 `caseId` 或目标路径。
4. 是否区分未实现、部分实现、断言不足、过期 case。
5. 是否只更新用户要求范围内的矩阵。
6. 是否把普通接口边界和业务 Scenario 分开。
7. 是否给出 `gapType`、优先级、目标路径和建议 `caseId`。
8. 是否说明哪些缺口应优先交给 `module-test-create`。
9. `是否实现=否` 或 `部分实现` 的条目是否具备可生成性判定；不具备时是否进入 `04` 的补齐或人工确认项。
10. `missing-assertion` 是否已经说明必须补哪些断言，以及哪些无关断言不应追加。
11. 源码现状与业务预期冲突时，是否已记录冲突、依据、处理决策和人工确认项。
12. 是否检查 `businessFlow` 粒度，避免把用例变体、异常原因、幂等分支、输入类型或断言目标拆成顶层场景目录。

## 9. 与后续技能的衔接

后续技能必须直接消费本技能产物：

1. `module-mock-create` 消费顶层入口矩阵、依赖策略、baseline 策略。
2. `module-test-create` 消费场景组织矩阵和 API 用例组织矩阵；增量生成时优先消费 `是否实现=否` 或 `是否实现=部分实现`，且 `建议批次=P0-now` 的条目。
3. `module-test-metadata-create` 消费矩阵、registry、YAML，生成 catalog，并校验矩阵与 YAML 一致性。
4. `module-test-execute` 消费首批生成清单、增量缺口清单和结构校验规则；执行反馈可回到本技能做 `execution-feedback-analysis`。
