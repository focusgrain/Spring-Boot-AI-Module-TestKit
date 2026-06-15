# AI 工作流

本文说明 Spring Boot AI Module TestKit 的两条使用链路，以及 `metadata-create` 的旁路位置。

## 1. 全新项目首次接入

首次接入的目标是先分析项目或目标模块，人工确认后生成测试基座，并用 1 条真实业务基础用例验证基座能跑通。

```text
onboard -> analyze -> 人工评审 -> mock-create -> test-create -> execute
```

关键点：

- `module-test-onboard` 是首次接入统一入口。
- `module-test-analyze` 先输出分析矩阵和生成前确认项。
- 人工确认后，`module-mock-create` 生成测试基座和项目接线。
- `module-test-create` 只生成 1 条真实业务基础用例，或在项目复杂度允许时生成 1 条 API smoke 和 1 条长链路 Scenario。
- `module-test-execute` 执行真实测试命令并产出报告。

首次接入的验收重点是真实业务入口能通过测试基座跑通，不是用例数量多。通用自检用例只能说明 runner 和报告框架可用，不能替代真实业务接线。

## 2. 持续补充和维护用例

测试基座跑通后，后续围绕新增功能、缺失场景、异常路径和历史问题持续补充用例。

```text
analyze gap -> 人工评审 -> test-create -> execute -> feedback
```

关键点：

- `module-test-analyze` 做增量缺口分析。
- 缺口先落到分析文档，人工确认后再生成或修复 YAML。
- 已有基座不应每次重建；只有发现 operation、fixture、stub、driver、baseline 缺口时，才用 `module-mock-create` 最小补齐。
- `module-test-execute` 执行新增或受影响用例，并把失败分类回流到下一轮分析和修复。

持续维护的验收重点是用例是否补准、断言是否有效、失败是否能定位、历史问题是否能回归拦截。

## 3. metadata-create 旁路增强

`module-test-metadata-create` 是旁路增强，不是两条主链路的必经步骤。

它可以在测试基座和 YAML 用例已有后执行，用于生成或刷新 operation catalog、fixture action catalog、assertion catalog、DTO / enum metadata 和 case catalog，让工作台展示更完整的用例和报告信息。
