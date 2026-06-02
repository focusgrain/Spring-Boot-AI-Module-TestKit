# 生成结构

接入到用户 Spring Boot 项目后的目标结构：

```text
<agent-skill-root>/skills/
src/test/java/.../moduletest/
src/test/resources/moduletest/
src/test/resources/case-workbench/
doc/temp/test-analysis/
doc/temp/test-metadata/
doc/temp/test-reports/
```

其中：

- `src/test/java/.../moduletest/` 存放测试基座、registry、fixture、stub、driver 和 suite。
- `src/test/resources/moduletest/cases/` 存放 YAML case。
- `src/test/resources/moduletest/metadata/` 存放工作台和 AI 增量生成使用的 catalog。
- `src/test/resources/case-workbench/` 存放静态工作台资源。
- `doc/temp/` 存放分析、metadata review 和执行报告等临时产物。
