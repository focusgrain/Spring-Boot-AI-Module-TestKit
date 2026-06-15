# 文档

这里是 Spring Boot AI Module TestKit 的文档入口。

首批 docs 保持最小化：根目录 `README.md` 负责说明项目定位和快速开始，本目录只提供导航、轻量指南和参考说明。

## 从这里开始

- [快速开始](guides/quick-start.md)：复制或映射 `starter-kit/skills`，运行可选 doctor 检查，并让 agent 完成首次接入最小闭环。
- [全新项目首次接入](guides/first-onboarding.md)：先分析项目或目标模块，人工确认后生成测试基座，并用 1 条真实业务基础用例验证基座。
- [持续补充和维护用例](guides/continuous-case-maintenance.md)：已有基座后，持续分析缺口、补 YAML、执行测试并沉淀回归用例。
- [提示词示例](guides/prompt-examples.md)：不同场景下可以直接复制给 Agent 的提示词。
- [AI 工作流](guides/ai-workflow.md)：理解首次接入、持续补充和 metadata 旁路增强的关系。
- [人工评审指南](guides/human-review-guide.md)：评审分析矩阵和用例断言。
- [生成结构](guides/generated-structure.md)：查看目标 Spring Boot 项目中预期生成的目录和资产。

## 当前结构

```text
docs/
  README.md
  guides/
```

- `guides/`：面向接入、提示词、评审、工作流和生成结构的任务型文档。

后续当内容足够多时，可以再增加 `getting-started/`、`concepts/`、`workflows/`、`examples/`、`contributing/` 等目录。当前阶段先保持入口清晰，不做大规模目录重组。

## 重要边界

权威技能行为定义在 `starter-kit/skills/`。docs 只负责解释和导航工作流，不应随意改变技能语义、模板语义、YAML DSL 含义、生成目录契约、限制条件或能力表达。
