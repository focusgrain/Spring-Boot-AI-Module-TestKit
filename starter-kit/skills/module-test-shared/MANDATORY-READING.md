# 模块测试技能强制阅读入口

所有模块测试相关技能在开始执行前，必须先读本文件。详细规范只在需要编辑或判断对应产物时读取。

## 核心执行规则

这套技能的核心价值是让 AI 稳定生成可长期回归的 Spring Boot 模块测试资产，尤其是 P0 长链路 Scenario。

API smoke 可以简化；P0 Scenario 不允许退化成单接口 smoke。

不可破坏的五条规则：

1. 先分析，再接线，再写 YAML，再执行验证。
2. P0 Scenario 必须先有 Scenario Implementation Contract。
3. registry / fixture / stub / driver / assertion 能力缺失时，先补能力，不生成弱 YAML。
4. `prepare.actions[]` 只准备合法业务起点和外部依赖条件，不替代正式业务步骤。
5. 断言必须覆盖业务结果；P0 Scenario 不能只断言响应 `code=0`。

完成标准不能只是“文件已生成”，至少还要满足：

1. YAML 与分析契约一致。
2. registry/action/stub/driver/baseline 接线满足当前目标。
3. validator 或等效人工校验通过。
4. 目标 case 或最小 suite 已执行，或明确记录无法执行的阻塞项。

## 阅读策略

1. 不要一次性读取所有 sibling skill。
2. 先读取当前触发技能的 `SKILL.md` 和本文件。
3. 共享 `specs/` 是契约真源；各技能 `SKILL.md` 只描述职责边界、输入输出和阶段动作。
4. 如果技能文件与共享规范冲突，优先按 `specs/` 执行；只有当前用户明确要求的工作范围可以收窄读取和输出范围。
5. 增量维护时优先读取已有矩阵、YAML 和 metadata，再决定是否需要读取源码、framework 或模板。

## 通用最小阅读集

按任务需要追加：

1. 涉及 P0 Scenario：读 `specs/case-organization-spec.md` 中的 Scenario Implementation Contract。
2. 涉及 YAML 编写或修复：读 `specs/yaml-case-spec.md`。
3. 涉及 operation、fixture、registry 或 mock 接线：读 `specs/operation-spec.md`、`specs/fixture-action-spec.md`、`specs/registry-spec.md`。
4. 涉及 baseline：读 `specs/baseline-initialization-spec.md`。
5. 涉及执行或报告：读 `specs/reporting-spec.md`、`specs/assertion-spec.md`。
6. 涉及工作台或 metadata：读 `specs/workbench-spec.md`、`specs/metadata-spec.md`。
7. 涉及框架骨架生成：读 `specs/standard-framework.md` 和 `framework/package/README.md`。

## 按技能补充阅读

### `module-test-analyze`

继续阅读：

1. `specs/case-organization-spec.md`

如果执行 `execution-feedback-analysis`，继续阅读：

1. `specs/reporting-spec.md`
2. `specs/assertion-spec.md`

### `module-mock-create`

继续阅读：

1. `specs/case-organization-spec.md`
2. `specs/registry-spec.md`
3. `specs/operation-spec.md`
4. `specs/fixture-action-spec.md`
5. `specs/standard-framework.md`
6. `framework/package/README.md`

### `module-test-create`

继续阅读：

1. `specs/case-organization-spec.md`
2. `specs/yaml-case-spec.md`
3. `specs/assertion-spec.md`
4. `specs/runtime-variable-spec.md`
5. `templates/api-case.yaml`
6. `templates/scenario-case.yaml`

### `module-test-metadata-create`

继续阅读：

1. `specs/metadata-spec.md`
2. `specs/case-organization-spec.md`

### `module-test-execute`

继续阅读：

1. `specs/assertion-spec.md`
2. `specs/reporting-spec.md`
3. `specs/case-organization-spec.md`

## 阅读优先级

共享材料内部如果出现冲突，按下面顺序解释：

`specs/ -> framework/ -> examples/ -> templates/`

其中：

- `framework/package/` 是共享代码真源
- `specs/reporting-spec.md` 是结构化测试报告契约真源
- `examples/` 仅用于示例，不得反向提升为共享默认依赖要求
- 生成期模板占位符以根 `README.md` 的 `${camelCase}` 约定为准；运行期 Spring/YAML `${...}` 变量不按生成期占位符处理
