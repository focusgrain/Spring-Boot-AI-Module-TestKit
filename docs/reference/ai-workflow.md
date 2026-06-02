# AI 工作流

规划中的核心工作流：

```text
analyze -> mock-create -> test-create -> metadata-create -> execute -> feedback
```

这个工作流优先生成可由人工评审的中间产物，而不是直接生成大量 JUnit 测试文件。

各阶段职责：

- `module-test-analyze`：识别业务入口、场景、API 用例和依赖缺口，输出分析矩阵。
- `module-mock-create`：落地测试基座、operation、fixture、stub、driver、baseline 和报告能力。
- `module-test-create`：基于矩阵和测试基座生成 YAML case。
- `module-test-metadata-create`：生成或刷新 metadata 和 case catalog。
- `module-test-execute`：执行测试、读取结构化报告、分类失败并输出可回流的缺口建议。
