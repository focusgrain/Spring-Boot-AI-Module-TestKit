# Springboot AI Module Test

Springboot AI Module Test 是面向 AI coding agent 的 Spring Boot 模块测试技能包。

它不是让 AI 直接生成一堆一次性的 JUnit 测试代码，而是通过结构化流程把测试生成约束为可评审、可执行、可追踪、可长期维护的 YAML 测试资产。

核心流程：

```text
analyze -> mock-create -> test-create -> metadata-create -> execute -> feedback
```

## 仓库结构

- `starter-kit/skills/`：跨 Agent 工具可复用的技能包目录。
- `docs/`：面向使用者和维护者的中文文档。
- `examples/`：最小示例和复杂领域参考示例。
- `schemas/`：YAML、metadata、workbench 等资产的校验 schema。
- `tools/`：安装、doctor 和校验工具。
- `benchmarks/`：与直接 AI 生成 JUnit 等方案的对比材料。
- `project-design/`：开发过程产物目录，已通过 `.gitignore` 排除，不作为开源交付内容。

## 定位

本项目不是新的测试框架，也不是 JUnit、Testcontainers、WireMock、Karate 或 BDD 工具的替代品。

更准确的定位是：

> 面向 AI coding agent 的 Spring Boot 模块测试生成治理技能包。

它强调：

- 本地优先，不依赖云平台。
- 人工评审分析矩阵和 YAML 测试资产。
- 明确区分 baseline、fixture、stub、driver、operation 和 assertion。
- 通过结构化报告把执行失败回流为测试缺口或业务问题线索。
- 尽量减少 AI 自由发挥，降低生成测试资产的长期维护风险。
