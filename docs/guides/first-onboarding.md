# 全新项目首次接入

这篇文档只讲全新项目或全新模块第一次接入模块测试。目标不是首轮生成大量用例，而是先建立可信的测试基座，并用 1 条真实业务基础用例验证它能跑通。

## 目标

首次接入只做五件事：

1. 完整分析项目或目标模块。
2. 生成分析评审文档。
3. 人工确认分析结论和生成前确认项。
4. 生成最小测试代码基座。
5. 只跑 1 条真实业务基础用例，验证基座、真实入口接线、执行命令和报告输出。

## 1. 先完整分析项目或目标模块

使用 `module-test-onboard` 作为入口，让它先进入分析阶段。分析时应识别：

- Spring Boot 启动模块。
- 顶层被测入口：Feign、Controller、Event driver、Scheduler driver 等。
- 核心业务场景和高风险路径。
- 外部依赖、baseline 数据、fixture、stub、driver 需求。
- 已有测试资产和可用测试命令。
- 目标模块的 sibling 模块、接口文档、实现类、Mapper、已有测试和测试配置。

不要让 Agent 一开始就生成 YAML 或 Java 测试基座。分析没确认前，后续生成很容易偏离真实业务目标。

## 2. 生成分析评审文档

首次接入应先产出：

```text
doc/temp/test-analysis/00-测试接入总览.md
doc/temp/test-analysis/01-顶层入口矩阵.md
doc/temp/test-analysis/02-场景组织矩阵.md
doc/temp/test-analysis/03-API用例组织矩阵.md
doc/temp/test-analysis/04-依赖、基线与生成前确认项.md
```

这些文档要说明：测哪些入口、覆盖哪个基础场景、需要哪些前置数据和依赖处理、预期结果依据是什么、哪些内容必须人工确认。P0 长链路 Scenario 还应在 `02-场景组织矩阵.md` 中形成结构化 `scenarioContract`，明确 `prepareActions`、步骤 operation、关键 DB 断言、最终业务状态断言和 `sourceEvidence`。

## 3. 人工确认

确认重点：

- 入口是否是顶层入口，而不是内部 service/repository。
- 真实业务基础用例是否真的能证明测试基座和真实入口接线可用。
- baseline、fixture、prepare、step 的职责是否分清。
- P0 长链路 Scenario 是否已有 `scenarioContract.status=ready`，且源码证据链覆盖入口、DTO、业务分支、DB 落点和 Oracle 来源。
- 关键断言是否有业务依据，不能只检查 HTTP 状态码。
- 外部依赖、数据库状态、事件或任务 driver 是否有可落地策略。
- `04-依赖、基线与生成前确认项.md` 中的阻塞项是否已经处理。

没有确认业务 Oracle 或依赖策略时，不要继续生成强断言用例。但 Agent 不能只因为“没有项目设计文档”就停止分析；它应先从本地接口文档、源码、Mapper、已有测试、配置和历史测试资产中提取候选 Oracle、候选 DB 断言和接线方案，再把仍需人工确认的问题列出来。

## 4. 生成测试代码基座

人工确认后，再让 Agent 使用 `module-mock-create` 补齐最小测试基座。通常会生成或补齐：

- `src/test/java/.../moduletest/engine/`
- `src/test/java/.../moduletest/boot/`
- `src/test/java/.../moduletest/report/`
- `src/test/java/.../moduletest/project/registry/`
- `src/test/java/.../moduletest/project/fixture/`
- `src/test/java/.../moduletest/project/stub/`
- `src/test/java/.../moduletest/project/driver/`
- `src/test/java/.../moduletest/suite/`
- `src/test/resources/moduletest/baseline/`
- `src/test/resources/moduletest/cases/`

范围只覆盖真实业务基础用例所需的 operation、fixture、stub、driver、baseline、suite 和报告能力。

## 5. 只跑 1 条真实业务基础测试用例

基座生成后，让 Agent 使用 `module-test-create` 只生成 1 条真实业务基础测试用例，再使用 `module-test-execute` 执行它。

这条用例的目的不是覆盖业务全量，而是验证：

- 测试基座能编译。
- operation 或 driver 能接到真实顶层入口。
- baseline、fixture、stub 能支撑执行。
- YAML 能被 suite 装载。
- 断言能工作。
- 结构化报告能生成。

如果只能生成通用自检用例，说明当前最多验证了 runner 和报告框架，不能证明目标模块的测试基座已经接入真实业务入口。应继续补齐真实业务 operation、fixture、stub/fake、driver 或环境配置后再验收。

如果已经识别真实入口，但没有生成真实业务 operation、fixture、stub/fake、driver 或 YAML，结论只能是 L1/L2 阻塞，不能用通用自检通过作为首次接入达标结论。

通过后，再进入持续维护阶段补正常、异常、边界和历史问题回归用例。

## 6. 首轮不要做的事

首次接入不要铺开：

- 大量 API 边界用例。
- 大量 P1/P2 场景。
- 完整异常矩阵。
- 全量回归。
- 为展示数量而生成的重复 YAML。

metadata-create 可以在基础闭环后补充 catalog 和工作台展示信息，但不是首次最小闭环的前置条件。
