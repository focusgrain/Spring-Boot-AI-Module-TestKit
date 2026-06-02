# 模块测试技能强制阅读入口

所有模块测试相关技能在开始执行前，必须先读本文件，再按技能类型读取最小必需材料。

## 阅读策略

1. 不要一次性读取所有 sibling skill。先读取当前触发技能的 `SKILL.md`，再读取本文件列出的共享材料。
2. 共享 `specs/` 是契约真源；各技能 `SKILL.md` 只描述职责边界、输入输出和阶段动作。
3. 如果技能文件与共享规范冲突，优先按 `specs/` 执行；只有当前用户明确要求的工作范围可以收窄读取和输出范围。
4. 增量维护时优先读取已有矩阵、YAML 和 metadata，再决定是否需要读取源码、framework 或模板。

## 通用最小阅读集

所有技能都必须先读：

1. `README.md`
2. `specs/case-organization-spec.md`
3. `specs/generation-checklist.md`

按任务需要追加：

1. 涉及 YAML 编写或修复：读 `specs/yaml-case-spec.md`、`specs/case-authoring-guide.md`。
2. 涉及 operation、fixture、registry 或 mock 接线：读 `specs/operation-spec.md`、`specs/fixture-action-spec.md`、`specs/registry-spec.md`。
3. 涉及 baseline：读 `specs/baseline-initialization-spec.md`。
4. 涉及执行或报告：读 `specs/reporting-spec.md`、`specs/assertion-spec.md`。
5. 涉及工作台或 metadata：读 `specs/workbench-spec.md`、`specs/metadata-spec.md`。
6. 涉及框架骨架生成：读 `specs/standard-framework.md` 和 `framework/package/README.md`。

## 按技能补充阅读

### `module-test-analyze`

继续阅读：

1. `specs/fixture-action-spec.md`
2. `specs/operation-spec.md`
3. `specs/case-authoring-guide.md`

如果执行 `execution-feedback-analysis`，继续阅读：

1. `specs/reporting-spec.md`
2. `specs/assertion-spec.md`

### `module-mock-create`

继续阅读：

1. `specs/fixture-action-spec.md`
2. `specs/operation-spec.md`
3. `specs/runtime-variable-spec.md`
4. `specs/registry-spec.md`
5. `framework/README.md`
6. `framework/package/README.md`
7. `framework/package/engine/`
8. `framework/package/boot/`
9. `framework/package/report/`
10. `framework/package/suite/`
11. `templates/baseline/README.md`

### `module-test-create`

继续阅读：

1. `specs/fixture-action-spec.md`
2. `specs/operation-spec.md`
3. `specs/assertion-spec.md`
4. `specs/runtime-variable-spec.md`
5. `specs/case-authoring-guide.md`
6. `specs/registry-spec.md`
7. `framework/package/README.md`
8. `framework/package/suite/`
9. `templates/api-case.yaml`
10. `templates/scenario-case.yaml`

### `module-test-metadata-create`

继续阅读：

1. `specs/metadata-spec.md`
2. `specs/workbench-spec.md`
3. `specs/case-organization-spec.md`
4. `examples/reference-usage.md`

### `module-test-execute`

继续阅读：

1. `specs/assertion-spec.md`
2. `specs/reporting-spec.md`
3. `examples/reference-usage.md`

## 阅读优先级

共享材料内部如果出现冲突，按下面顺序解释：

`specs/ -> framework/ -> examples/ -> templates/`

其中：

- `framework/package/` 是共享代码真源
- `specs/reporting-spec.md` 是结构化测试报告契约真源
- `examples/` 仅用于示例，不得反向提升为共享默认依赖要求
- 生成期模板占位符以根 `README.md` 的 `${camelCase}` 约定为准；运行期 Spring/YAML `${...}` 变量不按生成期占位符处理
