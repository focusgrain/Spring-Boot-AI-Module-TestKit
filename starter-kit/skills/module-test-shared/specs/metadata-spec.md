# Metadata 规范

## 1. 定位

metadata 是模块测试体系的可选增强层，不属于测试执行主链路。

它服务于：

1. 静态 HTML 工作台展示。
2. 用例字段提示和可编辑辅助。
3. DTO、枚举、operation、fixture action 的说明。
4. AI 生成 case 时的约束输入。
5. 用例目录、接口视图、场景视图的结构化索引。

它不服务于：

1. runner 执行前置依赖。
2. 测试结果裁决。
3. 替代 YAML case 事实源。

## 2. 基本原则

1. YAML case 文件仍是唯一执行事实源。
2. metadata 缺失时，case 必须仍可执行。
3. metadata 只能描述代码中已经存在的能力。
4. 推断项必须显式标记，并进入 review report。
5. 工作台可以依赖 metadata 增强展示，但不能依赖 metadata 才能打开。

## 3. 标准文件集合

建议至少包含：

1. `project-manifest.json`
2. `operation-catalog.json`
3. `fixture-action-catalog.json`
4. `assertion-catalog.json`
5. `enum-catalog.json`
6. `case-catalog.json`
7. `dto-schema/*.json`
8. `metadata-review-report.md`

命名边界：

1. `project-manifest.json` 属于 `moduletest/metadata/`，描述项目 metadata 根信息。
2. `workbench-manifest.json` 属于 `case-workbench/`，描述静态工作台入口和报告索引。
3. 两者职责不同，不能混用，也不能互相替代。

## 4. 通用字段

catalog 条目建议统一包含：

1. `id`
2. `displayName`
3. `source`
4. `status`
5. `confidence`
6. `notes`

`status` 仅允许：

1. `confirmed`
2. `inferred`
3. `deprecated`

`confidence` 建议允许：

1. `high`
2. `medium`
3. `low`

## 5. Case Catalog

`case-catalog.json` 是从 YAML case、operation registry 和项目分析结果派生出的用例索引。

它必须放在：

```text
src/test/resources/moduletest/metadata/case-catalog.json
```

最小结构：

```json
{
  "version": "1.0.0",
  "generatedAt": "${generatedAt}",
  "cases": []
}
```

每个 case 条目建议包含：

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
15. `scenarioVariant`
16. `suite`

要求：

1. API case 的 `entryClass`、`entryMethod`、`entryOperation` 必须尽量从 operation registry 或 YAML 确认。
2. Scenario case 的 `primaryOperation` 和 `coveredOperations` 必须尽量从 steps 推导。
3. 无法确认的字段可以推断，但必须在 review report 中说明。
4. catalog 不得反向修改 runner 执行协议。

## 6. 与源码的一致性

metadata 至少应能回溯：

1. operation -> registry
2. fixture action -> registry
3. assertion -> runner
4. enum -> 枚举类
5. dto -> DTO 类
6. case -> YAML 文件路径

## 7. 工作台消费约定

工作台消费 metadata 时应分级工作：

1. 无 metadata：按 YAML 和路径推导基础视图。
2. 部分 metadata：增强 operation/action/dto 提示。
3. 完整 metadata：启用 case catalog、接口视图、场景视图和更强结构校验。

### 7.1 Operation Catalog 复杂业务校验

`operation-catalog.json` 可以为复杂业务 operation 增加可选结构字段。缺少这些字段时，metadata 和 validator 必须保持兼容，不得让既有 catalog 失败。

可选字段：

1. `operationComplexity`：`simple-query | business-command | scenario-node | event-driver | scheduler-driver`。
2. `businessPrerequisites`：数组，描述需要的业务起点。
3. `requiredFixtureActions`：数组，列出生成 YAML 前应存在或使用的 fixture action。
4. `minimumScenarioChain`：数组，描述复杂场景建议链路。
5. `allowEmptyPrepare`：boolean，省略时默认只有 `simple-query` 可为空。

当 catalog 标记某个 operation 的 `requiredFixtureActions` 非空，或 `operationComplexity` 为 `business-command` / `scenario-node` 且 `allowEmptyPrepare` 不是 `true` 时，YAML case 的 `prepare.actions` 不得为空。
如果 `requiredFixtureActions` 非空，`prepare.actions` 应至少包含其中一个 action。

该校验用于识别复杂业务 API 被退化生成为 `prepare.actions: []` 加单 API step，且业务前置数据被隐藏到 baseline 的情况。
工具无法完整解析 YAML 时可以采用保守扫描，但不得破坏既有 caseId、operation、fixture action 和 JSON 基本校验。

`module-test-metadata-create` 生成 operation catalog 时必须尽量为每个 operation 输出上述复杂业务字段。无法确认复杂度时，默认不得把会写业务状态的命令类入口标成 `simple-query`；应使用 `business-command` 或 `scenario-node` 并进入 review report。

## 8. Review Report

`metadata-review-report.md` 至少列出：

1. 自动确认项。
2. 推断项。
3. 待人工确认项。
4. 缺失项。
5. 风险说明。
6. case catalog 与 YAML 不一致的条目。
