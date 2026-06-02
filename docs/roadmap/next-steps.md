# 下一步待办

根据 `project-design/AI_MODULE_TEST_OPEN_SOURCE_CONTEXT.md` 中的规划，当前已经完成了初始仓库结构和 tool-neutral `starter-kit/skills` 目录。后续工作建议按下面顺序推进。

## P0-0：变更回审与基线固化

1. 固化本次修复铁律：修复不能改变原有技能语义、组织结构、限制条件、模板表达和示例表达。
2. 建立可审核基线，后续所有修改必须能通过 diff 审核。
3. 回审上一轮触碰过的技能、framework、templates、specs 和 examples。
4. 对无法确认是否改变语义的改动，标记为待人工确认。

详见 `docs/roadmap/change-review-rules.md`。

## P0：交付包整理

1. 继续收敛 `starter-kit/skills`，确认所有技能均不依赖特定 Agent 工具目录。
2. 补全 `module-test-onboard` 的细节，使其能稳定串联已有技能链。
3. 清理不适合外部发布的内部语义、私有包名、私有依赖和领域残留。
4. 明确 `starter-kit/skills` 是用户实际复制或映射的交付根。

## P0：共享框架清理

1. 统一模板占位符。
2. 修复 Java 模板中的乱码、破损字符串和不可编译片段。
3. 确保 `framework/package` 是可复用的通用真源。
4. 将复杂领域示例与通用框架严格隔离，避免示例污染技能生成结果。

## P0：最小示例

1. 实现 `examples/minimal-order-demo`。
2. 使用 Spring Boot + H2。
3. 覆盖订单、支付、库存的简单主流程。
4. 提供 1 条 API smoke。
5. 提供 1 条 P0 长链路 scenario。
6. 覆盖 DB assertion、外部 client stub 和结构化报告样例。

## P0：Validators

1. 校验 YAML 语法。
2. 校验 `caseId` 唯一性。
3. 校验 API 和 scenario case 目录规范。
4. 校验 YAML 引用的 operation/action 是否已注册。
5. 校验是否存在只有 response code、缺少业务状态断言的弱 case。
6. 校验 prepare 是否疑似替代正式业务 step。

## P1：安装和 doctor 工具

1. 实现 `tools/install.ps1` 和 `tools/install.sh`。
2. 支持 dry-run、merge 和不静默覆盖。
3. 实现 `tools/doctor.ps1` 和 `tools/doctor.sh`。
4. 检查 Java、Maven/Gradle、Spring Boot 启动类、Controller/Feign、测试目录和基本测试命令。

## P1：中文文档

1. 完成中文 Quick Start。
2. 完成人工评审指南。
3. 完成 YAML case 编写指南。
4. 完成生成结构说明。
5. 完成 Troubleshooting 和 FAQ。
6. 根目录保留英文 `README.md`，同时维护中文 `README-zh.md`。

## P1：Benchmark

1. 设计直接 AI 生成 JUnit 与技能链生成 YAML 的对比场景。
2. 对比可运行率、人工评审成本、测试代码增长、断言质量和失败定位效率。
3. 形成第一份小型 benchmark 报告，用于说明项目差异化价值。
