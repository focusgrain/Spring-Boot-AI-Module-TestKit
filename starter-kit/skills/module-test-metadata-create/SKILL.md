---
name: module-test-metadata-create
description: 面向任意 SpringBoot 项目，生成或增量刷新模块测试工作台使用的可选项目 metadata，包括 operation、fixture action、assertion、enum、DTO schema 和 case-catalog；同时校验分析矩阵与 YAML 的一致性。metadata 不参与测试执行主链路。
---

# module-test-metadata-create

## 1. 目标

本技能生成模块测试的可选 metadata，用于：

1. 静态 HTML 工作台展示。
2. 用例字段提示和编辑辅助。
3. AI 后续补充 case 时的约束输入。
4. 目录视图、接口视图、场景视图的结构化索引。
5. 增量补充 case 后的矩阵/YAML 一致性校验。

metadata 缺失或错误时，不得影响 runner 执行。

## 2. 必读材料

执行前必须先读取：

1. `../module-test-shared/MANDATORY-READING.md`

重点遵守：

1. `specs/metadata-spec.md`
2. `specs/case-organization-spec.md`
3. `specs/workbench-spec.md`

矩阵增量字段取值以 `specs/case-organization-spec.md` 为准；本技能只做一致性报告，不反向决定是否补 case。

## 3. 输入

优先读取：

1. `module-test-analyze` 的 5 份分析产物。
2. `module-mock-create` 生成的 registry / fixture / driver / stub。
3. `module-test-create` 生成的 YAML case。
4. DTO、枚举、顶层入口和 runner assertion 实现。

增量刷新时仍输出完整 catalog，但重点报告本次变更 YAML、矩阵缺口字段和一致性问题。

## 4. 标准输出

机器可读 metadata 输出到：

```text
src/test/resources/moduletest/metadata/
```

人工 review 报告输出到：

```text
doc/temp/test-metadata/
```

至少生成：

1. `project-manifest.json`
2. `operation-catalog.json`
3. `fixture-action-catalog.json`
4. `assertion-catalog.json`
5. `enum-catalog.json`
6. `case-catalog.json`
7. `dto-schema/`
8. `metadata-review-report.md`

`operation-catalog.json` 的 operation 条目必须尽量包含：

1. `operationComplexity`
2. `businessPrerequisites`
3. `requiredFixtureActions`
4. `minimumScenarioChain`
5. `allowEmptyPrepare`

对创建、启动、提交、审批、转账、归集、批次、任务、事件消费等会改变业务状态或依赖领域实体的入口，默认不得标记为 `simple-query`，也不得省略 `requiredFixtureActions` 后让 YAML 合法地空 `prepare`。确实允许空前置时，必须显式写 `allowEmptyPrepare=true` 并在 `metadata-review-report.md` 说明依据。

## 5. Case Catalog 要求

`case-catalog.json` 是本技能新增核心产物。

每条 case 至少尽量包含：

1. `caseId`
2. `title`
3. `type`
4. `caseNature`
5. `priority`
6. `tags`
7. `filePath`
8. `entryClass`
9. `entryMethod`
10. `entryOperation`
11. `primaryOperation`
12. `coveredOperations`
13. `businessDomain`
14. `businessFlow`
15. `suite`
16. `scenarioVariant`

推导规则：

1. 优先读取 YAML 显式字段。
2. 其次读取分析矩阵。
3. 再从文件路径推导。
4. 最后从 tags/operation 推断。

推断项必须进入 `metadata-review-report.md`。

## 6. 增量一致性校验

生成或刷新 `case-catalog.json` 时，必须对照分析矩阵和 YAML：

1. 检查矩阵中 `是否实现=是` 的条目，目标 YAML 文件是否真实存在。
2. 检查 YAML 已存在但未登记到 `02-场景组织矩阵.md` 或 `03-API用例组织矩阵.md` 的条目。
3. 检查 `caseId` 是否重复。
4. 检查 YAML 路径是否符合矩阵中的目标路径和目录规范。
5. 检查 YAML 引用的 operation 是否已注册。
6. 检查 `是否实现=部分实现` 的条目是否仍有 `gapType=missing-assertion` 或明确 review 说明。

上述问题必须写入 `metadata-review-report.md`，不得静默修正矩阵或 YAML。

## 7. 禁止事项

1. 不得伪造未注册 operation。
2. 不得伪造未实现 fixture action。
3. 不得声明 runner 未支持的 assertion 能力。
4. 不得为了工作台反向修改 runner 执行协议。
5. 不得把 metadata 设计成测试执行前置依赖。
6. 不得为了让一致性校验通过而伪造 YAML、operation 或矩阵实现状态。

## 8. 自检

输出前至少确认：

1. metadata 完全独立于测试执行。
2. operation/action 可回溯到代码注册点。
3. DTO/enum 可回溯到源码。
4. case-catalog 与 YAML caseId、路径一致。
5. 推断项均进入 review report。
6. 工作台缺少 metadata 时仍能降级展示。
7. 矩阵标记 `是否实现=是` 但 YAML 缺失的条目已进入 review report。
8. YAML 存在但矩阵未登记的条目已进入 review report。
