# 提示词示例

本文提供常见场景下的提示词表达示例。它们只帮助用户说清意图，具体执行步骤和约束由 `starter-kit/skills/` 中的技能定义负责。

`metadata-create` 是旁路增强，不是最小闭环必选步骤。除首次接入统一入口外，生成 YAML、补接线、执行测试前，都应先有分析矩阵或明确的人工审核结论。

## 1. 全新项目首次接入

适用场景：项目或模块第一次接入模块测试，还没有稳定的 `moduletest` 测试基座。

```text
使用 module-test-onboard 为当前 Spring Boot 项目或目标模块接入模块测试。
这是全新项目首次接入，请先分析项目并生成分析评审文档。
我确认前不要生成测试代码或 YAML。
确认后再生成最小测试基座和 1 条真实业务基础用例，并执行验证。
metadata-create 先作为可选增强。
```

## 2. 首次接入审核通过后继续生成基座

适用场景：你已经审核了 `doc/temp/test-analysis/` 下的分析评审文档，允许 Agent 继续生成最小测试基座。

```text
我已确认 doc/temp/test-analysis/ 下的分析评审文档。
请继续生成最小测试基座和 1 条真实业务基础用例。
执行前先检查测试环境，执行后读取真实报告并分类问题。
metadata-create 可以在基础闭环跑通后再做。
```

## 3. 已有基座后分析用例缺口

适用场景：项目已有 `moduletest` 测试基座和部分 YAML，用于分析还缺哪些用例。

```text
使用 module-test-analyze 做增量用例缺口分析。

当前项目已经有 moduletest 测试基座，请不要重建基座，不要生成 YAML，也不要修改已有测试代码。

请读取：
1. doc/temp/test-analysis/ 下已有分析文档。
2. src/test/resources/moduletest/cases/ 下已有 YAML 用例。
3. src/test/resources/moduletest/metadata/ 下已有 metadata。
4. 最近的 doc/temp/test-reports/ 执行报告。

请分析还缺哪些 API smoke、长链路 scenario、正常路径、异常路径或历史问题回归用例，并把缺口更新到对应分析矩阵中。

输出时请明确每个缺口：
1. 为什么需要补。
2. 对应业务入口和业务路径。
3. 预期结果和断言依据。
4. 需要补齐的 operation、fixture、stub、driver 或 baseline。
5. 是否需要我人工确认。
```

## 4. 指定功能影响分析

适用场景：新增接口、事件、任务或业务流程后，只想分析相关范围需要补哪些测试。

```text
使用 module-test-analyze 做 feature-impact-analysis。

本次只分析以下新增或变更范围，不要做无边界全量扩散：

目标功能：
<填写功能名称或业务流程>

相关入口：
<填写 Controller / Feign / Event / Scheduler / driver 入口，未知则请从源码识别>

相关源码路径：
<填写包名、类名或文件路径>

请输出本功能影响到的 API smoke、长链路 scenario、正常路径、异常路径和必要回归用例缺口。

只更新受影响的分析矩阵和生成前确认项，不要直接生成 YAML。
```

## 5. 根据执行失败反推缺口

适用场景：已有测试执行失败，需要判断是测试资产问题、环境问题，还是缺少用例/断言。

```text
使用 module-test-analyze 做 execution-feedback-analysis。

请读取以下执行报告：
<填写 doc/temp/test-reports/runs/<runId>/ 路径>

请不要直接修改 YAML 或测试代码。先分析失败原因，并判断是否存在：
1. 缺少断言。
2. 缺少异常场景。
3. case 已过期。
4. baseline、fixture、stub、driver 或环境问题。
5. 真实业务代码问题。

如果需要补用例或补断言，请把缺口写回分析矩阵，并标明业务依据、目标路径、预期断言和需要人工确认的内容。
```

## 6. 补齐测试基座能力缺口

适用场景：分析矩阵已经指出缺少 operation、fixture、stub、driver 或 baseline，需要最小补齐接线。

```text
使用 module-mock-create 补齐测试基座能力缺口。

请只消费 doc/temp/test-analysis/ 中已经人工确认的缺口，不要重建整个测试基座。

本次需要补齐：
<填写 operation / fixture / stub / driver / baseline 缺口>

要求：
1. 只做支撑目标用例执行所需的最小接线。
2. 不覆盖已有无关 registry、fixture、stub、driver 或 baseline。
3. operation 必须映射顶层入口或 driver，不要直接指向内部 service/repository。
4. fixture 只做前置准备，不替代正式业务 step。
5. 无法自动接线的内容请写入 manual-confirm 原因。

完成后请回读生成产物，确认 registry、YAML 目标和 suite 之间引用一致。
```

## 7. 生成或修复 YAML 用例

适用场景：分析矩阵已经审核通过，需要根据缺口生成或修复 YAML 用例。

```text
使用 module-test-create 根据已审核矩阵生成或修复 YAML 用例。

请只处理以下目标 case：
<填写矩阵中的 caseId、业务路径或目标条目>

要求：
1. 只消费已审核的分析矩阵，不自由扩展新场景。
2. 已有 YAML 断言不足时，优先修复已有用例，不新增相似重复用例。
3. 缺 operation、fixture、stub、driver 或 baseline 时，先停下来说明缺口，不要生成假可执行 YAML。
4. 前置数据只构造合法业务起点，不替代正式业务动作。
5. 断言必须覆盖关键业务结果，不要只检查返回码。

生成后请列出新增或修改的 YAML 路径、caseId、覆盖场景和仍需人工确认的内容。
```

## 8. 执行新增或修改用例

适用场景：本轮新增或修复了 YAML，需要执行验证。

```text
使用 module-test-execute 执行本次新增或修改的用例。

执行范围：
<填写 changed-cases / gap-p0 / 指定 caseId / 指定 suite>

执行前请先检查：
1. YAML 目录结构和 suite 引用。
2. operation 和 fixture action 是否已注册。
3. 测试数据库、baseline、Redis、MQ、外部依赖、profile 和测试命令是否可用。
4. metadata 缺失时只记录，不要阻塞执行。

请执行真实测试命令，读取真实结构化报告，并按结构、环境、baseline、适配层、fixture/stub、case/assertion、业务代码问题分类。

不要伪造通过结果，不要用 Markdown 总结替代真实 report。
```

## 9. 重跑上次失败用例

适用场景：已经修复测试资产、环境或业务代码，需要确认上次失败是否解决。

```text
使用 module-test-execute 重跑上次失败用例。

请读取上次执行报告：
<填写 doc/temp/test-reports/runs/<runId>/ 路径>

只重跑上次失败 case，不要扩大执行范围。

请确认：
1. 本次修复了哪些文件或配置。
2. 失败原因是否已经变化。
3. 是否仍属于结构、环境、baseline、fixture/stub、case/assertion 或业务代码问题。
4. 是否需要回流到 module-test-analyze 补缺口或补断言。

请输出新的 report 路径和对比结论。
```

## 10. 刷新 metadata 和工作台展示

适用场景：测试基座和 YAML 已有，需要增强工作台展示、catalog 或一致性检查。

```text
使用 module-test-metadata-create 刷新 metadata 和工作台展示信息。

这是旁路增强任务，不是最小执行闭环的阻塞条件。

请基于现有测试基座和 YAML 生成或刷新：
1. operation catalog。
2. fixture action catalog。
3. assertion catalog。
4. DTO / enum metadata。
5. case catalog。
6. metadata review report。

请校验分析矩阵、YAML、registry 和 metadata 中的 operation/action/caseId 是否一致。

不要反向修改 runner 执行协议；不要因为 metadata 缺失阻塞已有 YAML 执行。
```

## 11. 查看报告并分类失败

适用场景：已经有执行报告，需要 Agent 给出下一步修复建议。

```text
使用 module-test-execute 读取并分析执行报告。

报告路径：
<填写 doc/temp/test-reports/runs/<runId>/ 路径>

请先读取真实 report，不要只根据控制台日志判断。

请输出：
1. 本次执行范围。
2. 通过、失败和跳过的 case。
3. 每个失败 case 的失败阶段。
4. 失败分类：结构、环境、baseline、适配层、fixture/stub、case/assertion、业务代码问题。
5. 下一步修复建议和需要我确认的内容。

只有排除测试资产、环境、baseline、fixture/stub、适配层和断言问题后，才建议登记为业务代码问题。
```

## 12. 将真实问题沉淀为回归用例

适用场景：开发、联调、测试或线上发现过问题，希望先补可复现用例，再修复代码并长期回归。

```text
请按“问题复现 -> 用例沉淀 -> 修复验证 -> 后续回归拦截”的流程处理这个问题。

问题描述：
<填写问题现象、触发条件、影响范围>

已知证据：
<填写接口、日志、数据库状态、报告、复现步骤或相关代码路径>

请先使用 module-test-analyze 分析这个问题应该补充哪类回归用例，不要直接生成 YAML。

请输出：
1. 问题对应的业务入口和业务路径。
2. 应补正常路径、异常路径还是历史问题回归 case。
3. 复现所需输入、baseline、fixture、stub、driver 和环境条件。
4. 能证明问题复现和修复成功的关键断言。
5. 需要我人工确认的业务预期。

人工确认后，再使用 module-test-create 生成 YAML，并使用 module-test-execute 执行验证。
```
