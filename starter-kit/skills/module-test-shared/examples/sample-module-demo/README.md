# sample-module-demo

这个目录是一个领域化示例，用来演示共享模块测试框架如何在真实业务模块中落地。它保留了样例域命名、依赖和 case 结构，便于参考，但这些内容不是通用 Spring Boot 项目的默认前提。

## 边界说明

1. 这里出现的类名、客户端、仓储、DTO、事件和依赖都属于示例工程语义。
2. 共享 skill 在新项目中只能复用其组织方式、装载方式、工作台方式和报告方式，不能直接假设这些样例域依赖存在。
3. 新项目应从 `framework/package/` 和 `templates/` 起步；`examples/` 只用于理解最终落地形态。
4. 示例中的 `SAMPLE-REF-*`、`SAMPLE-ENTITY-*`、`displayRef`、`categoryCode`、`channel` 等值均为合成占位命名，只用于展示参数组织、准备动作、调用步骤和断言写法，不代表任何真实项目对象。

## Validator 使用边界

本目录不是 `starter-kit/tools/validate.*` 的直接 target。validator 固定检查目标 Spring Boot 项目根目录下的 `src/test/resources/moduletest/cases`、`src/test/resources/moduletest/metadata` 和 `doc/temp/test-analysis/`。

如需用本示例辅助验证 validator，应先映射到一个目标项目根：

- 将 `resources/cases/**` 复制到 `<target>/src/test/resources/moduletest/cases/**`。
- 将 `resources/metadata/**` 复制到 `<target>/src/test/resources/moduletest/metadata/**`。
- 在 `<target>/doc/temp/test-analysis/02-场景组织矩阵.md` 写入对应 P0 Scenario 的 `scenarioContract`、`prepareActions`、`stepDbAsserts`、`finalDbAsserts` 和 `sourceEvidence`。

缺少上述分析契约时，validator 对 P0 Scenario 报错是正确行为。

## 目录说明

### `java/project/`

项目适配层示例，通常包括：

- `registry`
- `driver`
- `fixture`
- `stub`

### `java/boot/`

测试启动与注入示例，通常包括：

- `SampleModuleTestConfiguration`
- `BaseSampleModuleCaseTest`

### `java/suite/`

suite 入口示例，通常包括：

- smoke suite
- api suite
- scenario suite

### `resources/cases/`

目录化 YAML case 示例：

- `resources/cases/api/SampleOperationClient/prepareSampleOperation/success/`
- `resources/cases/scenario/sample-flow/cancel-sample-operation/success/`

### `resources/metadata/`

workbench 和索引所需的 metadata 示例：

- `project-manifest.json`
- `operation-catalog.json`
- `fixture-action-catalog.json`
- `assertion-catalog.json`
- `enum-catalog.json`
- `case-catalog.json`
- `dto-schema/`
- `metadata-review-report.md`

## 推荐阅读顺序

1. `framework/package/`
2. `java/project/`
3. `java/boot/`
4. `java/suite/`
5. `resources/cases/`
6. `resources/metadata/`

## 使用建议

阅读该示例时，重点看以下内容是否可以迁移：

1. case 如何按目录拆分，而不是放在一个大 YAML 文件中。
2. suite 如何按目录或多文件装载，而不是硬编码平铺文件清单。
3. metadata 和 `case-catalog.json` 如何支撑 workbench 的目录、接口和场景视图。
4. report 如何自动回写 workbench 数据，而不是依赖手工 DTO 或结果摘要。
