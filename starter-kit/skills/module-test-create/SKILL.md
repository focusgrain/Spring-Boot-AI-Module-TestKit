---
name: module-test-create
description: 面向任意 SpringBoot 项目，基于分析矩阵和测试适配层，按标准目录生成或增量补充 YAML 用例、suite 入口和必要 registry 接线。用于首次落地可执行 smoke 和首条长场景，也用于消费 module-test-analyze 标记的未实现/部分实现缺口。
---

# module-test-create

## 1. 目标

本技能把分析产物和测试适配层转换为：

1. 标准目录下的 YAML case 文件。
2. suite 入口。
3. 必要的 operation / fixture 接线补充。
4. 工作台可展示的用例组织信息。

本技能不负责判断应该补哪些用例；缺口判断由 `module-test-analyze` 完成。本技能只消费矩阵中已经明确的目标 case。

## 2. 必读材料

执行前必须先读取：

1. `../module-test-shared/MANDATORY-READING.md`

重点遵守：

1. `specs/case-organization-spec.md`
2. `specs/yaml-case-spec.md`
3. `specs/registry-spec.md`
4. `templates/api-case.yaml`
5. `templates/scenario-case.yaml`

矩阵增量字段取值以 `specs/case-organization-spec.md` 为准；本技能只消费这些字段，不重新判定缺口。

## 3. 输入要求

优先读取：

1. `doc/temp/test-analysis/02-场景组织矩阵.md`
2. `doc/temp/test-analysis/03-API用例组织矩阵.md`
3. `doc/temp/test-analysis/04-依赖、基线与生成前确认项.md`
4. 已生成的 registry / fixture / stub / driver。
5. 已有 YAML case。

如果矩阵缺失，必须先补齐分析，不应自由发挥生成目录。

增量生成时读取 `specs/case-organization-spec.md` 定义的矩阵增量字段。

生成 YAML 前必须回读目标 case 涉及的入口、DTO、核心业务代码、状态/金额/事件/数据库落点，以及现有 operation、fixture、stub、driver 和 assertion 能力。

生成 P0 Scenario 前还必须读取对应结构化 Scenario Implementation Contract。若缺少契约、`status` 不是 `ready`，或契约中 required operation/action/stub/driver/assertion 尚未实现，不得生成最终 YAML；应先回到 `module-test-analyze` 或 `module-mock-create`。

## 4. 目录生成规则

API case 必须写入：

```text
src/test/resources/moduletest/cases/api/<EntryClass>/<entryMethod>/<caseNature>/<case-file>.yaml
```

Scenario case 必须写入：

```text
src/test/resources/moduletest/cases/scenario/<businessDomain>/<businessFlow>/<caseNature>/<case-file>.yaml
```

生成 Scenario 目录前必须校验 `businessFlow` 粒度：

1. `businessFlow` 必须来自分析矩阵，表示稳定业务能力或主业务流程。
2. 如果 `businessFlow` 包含成功/失败/边界、幂等、重复提交、非法状态、权限/归属失败、输入类型、状态枚举、异常原因或断言目标等变体语义，不得直接生成目录。
3. 发现上述问题时，应回到 `module-test-analyze` 修正矩阵：保留稳定 `businessFlow`，把差异写入 `caseNature`、`scenarioVariant`、case 文件名、title、tags 或断言。
4. `module-test-create` 不自行发明或拆分新的 `businessFlow`；只消费已经归一化后的矩阵。

默认不生成聚合大文件，例如 `xxx-api-cases.yaml`、`xxx-scenario-cases.yaml`。

## 5. 首批生成策略

新项目首批生成按人工确认程度分级：

1. 默认 quickstart 目标是 1 条真实业务基础用例，优先生成已人工确认的 P0 API smoke；若首批目标是长链路，则生成 1 条 P0 Scenario。项目复杂度允许时可以同时生成 1 条 API smoke 和 1 条 Scenario。
2. 业务 Oracle、baseline、fixture、stub、driver 和执行环境未确认时，不生成强断言业务 YAML；必须回到分析矩阵或 `04-依赖、基线与生成前确认项.md` 补齐候选接线方案和人工确认项。
3. 只有用户明确只允许通用自检，或本地证据无法支撑任何真实业务入口接线时，才生成 1 条基础验证用例，用于验证 runner、registry、suite、YAML 装载、基础断言和 report。该用例不能作为真实业务接入达标结论。
4. 只生成支撑当前已确认目标运行的最小 fixture/stub/registry。

首批跑通前，不铺开大量 P1/P2 或边界用例。

首批 API smoke 的完整性要求：

1. API case 可以是单个被测 operation，但不代表 `prepare.actions[]` 可以为空。
2. 只要分析矩阵或源码显示该 API 依赖业务前置实体，YAML 必须通过 fixture action 在 `prepare.actions[]` 中显式准备合法业务起点，并通过 `saveAs` 变量供 request、capture 和 assertions 引用。
3. baseline 只能提供系统级稳定预置数据；不得把 case 专属的钱包、账户、订单、批次、地址、余额、策略、能力或归属关系写入 baseline 来隐藏前置准备。
4. 如果当前缺少 fixture action，先回到 `module-mock-create` 补齐；不得生成“空 prepare + 单 API step”的表层业务用例。

## 6. 增量生成策略

已有 moduletest 项目中，默认只生成或补充矩阵中满足以下条件的条目：

1. `是否实现=否` 或 `是否实现=部分实现`。
2. 优先 `建议批次=P0-now`。
3. `gapType` 明确为 `missing-success / missing-failure / missing-edge / missing-assertion` 之一。

生成前必须检查：

1. 目标 YAML 路径是否已存在。
2. `caseId` 是否已在现有 YAML 或 `case-catalog.json` 中存在。
3. operation、fixture action、assertion 能力是否已注册。
4. 目标条目是否仍符合 API / Scenario 目录规范。

处理规则：

1. 目标 YAML 不存在且 `caseId` 不重复时，新建 YAML。
2. 目标 YAML 已存在或 `caseId` 已存在时，不新增重复 case；报告冲突，或在用户明确要求时更新已有 YAML。
3. `gapType=missing-assertion` 时，优先补已有 YAML 的断言或步骤，不新建相似 case。
4. 生成后提示应将矩阵 `是否实现` 更新为 `是`，并运行 `module-test-metadata-create` 刷新 metadata。
5. 不因为增量生成而重建 suite、registry 或工作台基础结构，除非缺失项阻塞执行。

## 7. 真实场景设计门槛

生成或修复 case 时必须满足：

1. case 必须覆盖矩阵中的真实业务意图、`expectedOutcome`、`riskPoint` 和关键断言。
2. 前置数据只创建真实业务场景所需的合法起点，不替代被测业务动作。
3. steps 必须走顶层 operation 或 driver，不通过内部 service/repository 绕开真实入口。
4. assertions / finalAssert 必须最小充分：覆盖关键返回、状态、金额、流水、任务、事件或幂等结果；不增加无关噪声断言。
5. 不允许为了跑通而降级场景、改弱断言、跳过核心步骤或选择 Plan B。
6. 生成前必须复核矩阵中的源码证据链；若入口、DTO、业务分支、关键表/状态字段、外部依赖或事件落点无法对应到源码，不得生成 YAML。
7. 必须按矩阵区分 baseline、fixture、prepare、step；发现 prepare 会替代正式业务动作时，先回到分析或补齐 fixture/operation 能力。
8. 源码证据链不得替代业务 Oracle。断言预期必须优先来自需求、接口契约、设计文档、分析矩阵、领域不变量；源码现状只能说明当前实现行为。
9. 当源码现状与明确业务预期冲突时，必须按明确业务预期编写断言；执行失败时归类为业务代码 Bug 风险，不得为了通过而改按源码现状断言。
10. 当业务预期没有明确来源、只能由 AI 根据经验判断时，不得静默裁决；必须标记 `manual-confirm` 或回到 `module-test-analyze` 补齐依据。
11. 仅用于记录历史兼容行为或现状保护的 case，必须在 title/tags/reviewNotes 中显式标识为 `characterization`，不得伪装成业务正确性测试。
12. 对创建、启动、提交、审批、转账、归集、批次、任务等复杂 API，必须检查 YAML 是否体现完整业务起点准备。若 `prepare.actions[]` 为空，但 case 又依赖业务实体前置，应判定为 `部分实现` 或生成失败，而不是执行通过。
13. 复杂 API smoke 的“跑通”不能只看接口返回成功；必须能从 YAML 中看见前置准备、被测动作、变量捕获和关键业务断言的闭环。
14. P0 Scenario 必须逐项覆盖 Scenario Implementation Contract：`prepare.actions[]` 对应 Prepare Contract，`steps[]` 对应 Step Contract，step/final 断言对应 Step Contract 和 Final Assertion Contract，operation/action/stub/driver 对应 Registry Coverage。
15. 若 YAML 与契约不一致，优先修正 YAML 或补齐 registry，不得修改契约来迁就弱用例。

缺少 fixture、stub、driver、operation 或 assertion 能力时，先调用对应技能补齐：

1. 缺 operation / fixture / stub / driver / baseline 接线：使用 `module-mock-create`。
2. 缺矩阵缺口或场景判断：回到 `module-test-analyze`。
3. 缺 metadata/catalog 约束：使用 `module-test-metadata-create`。
4. 能力未补齐前，不生成假可执行 YAML；如果当前目标是首次 quickstart 的真实业务基础用例，不能改用通用自检规避真实业务接线缺口。

生成后必须形成执行闭环：

1. 新建或修改 YAML 后，运行 `module-test-metadata-create` 或等效流程刷新 metadata/catalog。
2. 如 `starter-kit/tools/validate.*` 可用，运行 validator 检查 YAML 结构、caseId、operation/action 注册和 metadata 引用；不可用时执行同等人工检查。
3. 至少执行目标 case 或最小相关 suite；无法执行时说明阻塞原因和缺失能力。
4. 执行失败必须区分业务代码 Bug、测试资产缺陷、baseline/fixture/stub 问题和环境问题。
5. 通过后提示回写矩阵 `是否实现=是`；断言补齐类 case 需要同时说明已补的必须断言。
6. 不得把“YAML 已生成”当作用例完成标准；完成标准是 YAML 可被 metadata 识别，并经过目标执行验证或明确记录阻塞项。
7. 若测试通过但断言依据仅来自源码现状，不能标记为业务正确性已验证；必须改为 `characterization` 或补充业务 Oracle 后重新判断。

## 8. API case 要求

API case 适合：

1. smoke。
2. 少量关键边界。
3. 参数校验。
4. 顶层入口行为确认。

必须包含或可由 catalog 推导：

1. `caseNature`
2. `entryClass`
3. `entryMethod`
4. `operation`

单个 API YAML 文件建议 1 到 5 条 case。

## 9. Scenario case 要求

Scenario case 适合：

1. 主业务长链路。
2. 多步编排。
3. 事件驱动闭环。
4. 高价值业务状态验证。

必须包含或可由 catalog 推导：

1. `caseNature`
2. `businessDomain`
3. `businessFlow`
4. `scenarioVariant`
5. `primaryOperation`
6. `coveredOperations`

单个 Scenario YAML 文件建议 1 到 3 条完整场景。

## 10. Suite 规则

suite 必须支持多个 YAML 文件。

默认推荐：

1. 直接按目录装载，例如 `loadDynamicTestsFromDirectory("moduletest/cases/api")`。
2. 目录装载应成为新项目默认策略，避免 AI 继续回退到手工维护平铺文件清单。

首次 quickstart 或本轮只确认少量目标 case 时，suite 范围必须与当前已确认目标一致：

1. 若目标目录下已经存在历史 case、样例 case、未确认 case 或未注册 operation/action 的 case，不得用全目录扫描把它们一起纳入首批执行。
2. 首批最小 smoke suite 可以使用文件列表，只指向本轮生成并已完成 registry/fixture/baseline 接线的 1 到 2 个 YAML。
3. 只有当目录内所有 YAML 的 operation、fixture action、driver 和 baseline 均已注册并通过结构校验时，才能使用全目录扫描。
4. 发现 suite 扫描范围大于本轮确认范围时，应先收窄 suite 或补齐被扫描 case 的接线能力，不得把未注册历史 case 的失败归类为当前业务用例失败。

仅在以下情况下退回文件列表：

1. 项目 runner 尚未实现目录扫描。
2. 需要临时控制非常小的一组样板 case。
3. 首次接入阶段只验证本轮确认的最小真实业务用例，且目标目录下存在其他未确认或未接线 case。

退回文件列表时，才使用 `List<String> CASE_FILES` 并调用 `loadDynamicTests(CASE_FILES)`。

所有执行过滤能力应继续跨文件生效：

1. `moduletest.caseIds`
2. `moduletest.tags`
3. `moduletest.priorities`
4. `moduletest.types`
5. `moduletest.operations`

## 11. 工作台输出

生成模块测试基础时必须复制：

```text
../module-test-shared/workbench/
```

到：

```text
src/test/resources/case-workbench/
```

并从模板生成：

```text
src/test/resources/case-workbench/workbench-manifest.json
```

manifest 不再手工列出所有标准 YAML 和 metadata 文件。标准文件由报告框架扫描 `moduletest/cases` 和 `moduletest/metadata` 后写入 `workbench-data.js`。

默认报告索引必须是：

```text
../../../../doc/temp/test-reports/workbench-index.js
```

## 12. 自检

输出前按下面 10 项做最终门禁，细节以共享 `specs/` 为准：

1. YAML 路径、`caseId`、`caseNature`、`businessFlow` / `scenarioVariant` 符合 `case-organization-spec.md`，且没有新增重复 case。
2. case 引用的 operation、fixture action、stub、driver 和 assertion 能力已注册；缺能力时已回流到对应技能或记录阻塞。
3. API smoke 若依赖业务前置实体，已通过 `prepare.actions[]` 显式调用 fixture action；没有把 case 专属实体塞进 baseline。
4. P0 Scenario 已逐项覆盖结构化 Scenario Implementation Contract，没有退化为单 operation、空 prepare 或仅 `code=0` 的表层用例。
5. request、capture、step assertions 和 finalAssert 均能追溯到分析矩阵、源码证据链和业务 Oracle。
6. suite 范围只包含本轮已确认并已接线的 case；首批执行不会扫入未确认历史/样例 case。
7. metadata/catalog 已刷新或明确记录待刷新原因，工作台不会使用过期索引。
8. 已运行 `starter-kit/tools/validate.*` 或执行等效人工结构校验。
9. 已执行目标 case 或最小相关 suite；无法执行时已记录具体阻塞。
10. 执行结果已区分业务代码问题、测试资产问题、baseline/fixture/stub 问题和环境问题。
