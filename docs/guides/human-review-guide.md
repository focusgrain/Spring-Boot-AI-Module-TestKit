# 人工评审指南

本文只说明首批接入时人工要审什么。重点放在两类产物：分析矩阵和用例断言。

人工评审的目标不是替 AI 重写测试，也不是检查所有 Java 支撑代码细节，而是在生成和执行前确认：测什么、为什么测、成功标准是什么。

## 1. 评审分析矩阵

分析矩阵决定后续测试资产是否会跑偏。首批接入时优先看 `doc/temp/test-analysis/` 下的几类信息：

- 顶层入口是否正确：优先是 Feign Client、Controller、事件 driver 或 scheduler driver，不应把内部 service、repository 当成正式被测入口。
- 首批范围是否收敛：首次接入先用 1 条真实业务基础用例验证测试基座，不要铺开大量 P1/P2 或边界用例。
- 真实业务接线是否成立：如果已经识别顶层入口，分析矩阵应能说明 operation、fixture、stub/fake、driver、baseline 和 DB 断言目标如何落地，不能只停留在接口清单或 runner 自检。
- 场景意图是否清楚：每条待生成 case 应说明业务目标、触发条件、预期业务结果和风险点；P0 长链路 Scenario 还应有 `scenarioContract.status=ready`。
- 场景契约是否可落地：`scenarioContract` 中的 `prepareActions`、步骤 operation、关键 DB 断言、最终业务状态断言和 `sourceEvidence` 是否能逐项对应到后续 YAML。
- API 用例是否有独立价值：不要只因为存在接口就生成 case；应说明规则、输入变体、预期结果和保留原因。
- 依赖和数据边界是否清楚：baseline、fixture、stub、driver、case prepare 和正式业务 step 的职责不能混在一起。
- 业务 Oracle 来源是否明确：预期结果应来自需求、接口契约、设计文档、领域不变量或已确认的矩阵预期；源码现状只能作为实现证据。

## 2. 评审用例断言

YAML case 生成后，人工重点看断言是否足以证明业务结果。

首版断言审核只看两类：

- response 断言：是否覆盖顶层结果码和关键返回字段。
- db 断言：是否覆盖关键业务表、记录数量和关键状态字段。

评审时不要只看“接口返回成功”。一条有效 case 至少应能回答：

- 成功或失败的业务结果是什么。
- 哪些字段、状态、金额、流水、任务或事件落点能证明这个结果。
- 断言是否最小充分，没有为了显得完整而加入无关字段。
- 断言预期是否有业务依据，而不是 AI 按源码当前行为猜出来。
- SQL 片段式 db 断言是否只用于可信测试资产，表名、条件和字段是否可审计。

## 3. 辅助材料怎么看

metadata、workbench 和 report 都是辅助材料。

- metadata/catalog 可帮助工作台展示 operation、fixture、assertion、DTO、enum 和 case 信息。
- workbench 可帮助按目录、接口、场景和执行结果浏览用例。
- report 可帮助查看真实执行结果、失败阶段和失败分类。

`metadata-create` 是可选旁路增强，不是最小闭环的阻塞条件。没有 metadata 时，仍应能基于分析矩阵、YAML case 和真实执行结果完成首批评审。

## 4. 审核清单

- 分析矩阵是否明确首批 1 条真实业务基础用例，以及它如何验证测试基座、真实入口接线、执行命令和报告输出。
- P0 长链路 Scenario 是否有可执行的场景契约，而不是只有 caseId、路径或自然语言描述。
- 每条 case 是否能说明“测什么、为什么测、成功标准是什么”。
- 被测入口是否是顶层入口或 driver，而不是内部 service/repository。
- 前置数据是否只构造合法业务起点，没有替代正式业务动作。
- baseline 是否只放系统级测试环境基线，没有写进 case prepare。
- fixture 是否只做准备动作，没有变成业务 step。
- stub/fake 是否只模拟外部依赖，没有遮蔽被测模块核心行为。
- response/db 断言是否覆盖关键业务结果，而不只是返回码。
- 断言预期是否有业务 Oracle 来源。
- 业务预期不明确时，是否进入人工确认，而不是由 AI 静默裁决。

## 5. 常见拒绝原因

- 分析矩阵把内部 service 或 repository 当成正式被测入口。
- 首批范围过大，一次生成大量边界、异常或低优先级用例。
- 场景矩阵只有路径和 caseId，看不出业务目标、风险点和预期结果。
- API 用例只是接口清单，没有规则、输入变体和保留理由。
- prepare 替代了正式业务 step，导致 case 没有真正验证业务入口。
- baseline、fixture、stub、driver 的职责混乱。
- 断言只检查 HTTP 状态码或通用 code，没有验证关键业务状态。
- 断言预期只来自源码现状，缺少业务 Oracle。
- 为了跑通而改弱断言、跳过核心步骤或降级场景。
- 把环境、fixture、stub、baseline 或 assertion 问题误登记为业务代码问题。
