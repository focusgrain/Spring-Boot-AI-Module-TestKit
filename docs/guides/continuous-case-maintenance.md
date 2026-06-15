# 持续补充和维护用例

这篇文档只讲已有模块测试基座后的增量维护。目标是持续补齐缺口、修复失效用例、沉淀正常/异常场景和历史问题回归用例。

## 前提

开始前应已经具备：

- `doc/temp/test-analysis/` 下的分析文档。
- `src/test/java/.../moduletest/` 下的测试基座。
- `src/test/resources/moduletest/cases/` 下的 YAML 用例目录。
- 可执行的 suite 或单 case 执行方式。
- `doc/temp/test-reports/` 下的历史报告，或至少知道上次执行状态。

已有基座后，不要每次重建基座。只有分析发现新增 operation、fixture、stub、driver、baseline 能力缺口时，才用 `module-mock-create` 做最小补齐。

## 1. 先分析缺口

使用 `module-test-analyze` 做增量分析。常见触发场景：

- 新增接口、事件、任务或业务流程。
- 已有 YAML 覆盖不足。
- 某条用例只有返回码断言，缺少业务状态断言。
- 执行失败暴露出缺失异常场景。
- 线上或联调问题需要沉淀成回归用例。

增量分析只围绕目标范围，不做无边界全量重写。

## 2. 先落文档，再审核

缺口应先写入分析文档，通常更新：

- `doc/temp/test-analysis/02-场景组织矩阵.md`
- `doc/temp/test-analysis/03-API用例组织矩阵.md`
- `doc/temp/test-analysis/04-依赖、基线与生成前确认项.md`

人工审核时确认：

- 缺口是否真实存在。
- 应补正常、异常、边界、幂等、重复提交、外部依赖失败，还是历史问题回归。
- 目标 YAML 路径和 `caseId` 是否会重复。
- 断言是否最小充分。
- 缺少的 operation、fixture、stub、driver、baseline 是否已经有补齐动作。

审核通过后，再生成或修复 YAML。

## 3. 生成或修复 YAML

使用 `module-test-create` 消费矩阵中的未实现或部分实现条目。

处理原则：

- 新缺口没有 YAML 时，新建对应 YAML。
- 已有 YAML 断言不足时，优先修复已有用例，不新增相似重复用例。
- 已有 `caseId` 或目标路径冲突时，先解决冲突。
- 缺 operation、fixture、stub、driver、baseline 时，先最小补齐基座能力。
- 不为通过执行而降级场景、跳过核心步骤或改弱断言。

新增用例主要沉淀到 YAML，测试基座保持相对稳定。

## 4. 执行测试并修复问题

使用 `module-test-execute` 执行本次新增或修改范围。可按需要选择：

- 只跑本次变更 case。
- 只跑新增 P0 缺口 case。
- 重跑上次失败 case。
- 按 operation 或 businessFlow 做影响回归。

失败后先分类：

- 结构规范问题。
- 环境问题。
- baseline 问题。
- 适配层问题。
- fixture / stub 问题。
- case / assertion 问题。
- 业务代码问题。
- 工作台索引或展示问题。

只有排除测试资产、环境、适配层和断言问题后，才把失败沉淀为业务代码问题。

## 5. 沉淀长期回归资产

持续维护阶段重点补三类资产：

- 正常路径：关键 API smoke、核心长链路、重要状态流转。
- 异常路径：非法状态、权限或归属失败、重复提交、幂等、外部依赖失败、事件或任务失败。
- 历史问题回归：曾经发生过的问题，修复前先补可复现用例，修复后保留为长期回归用例。

执行反馈可以回到 `module-test-analyze`，把缺失断言、过期 case、异常场景缺口写回矩阵，再进入下一轮审核、生成和执行。

## 6. 可选检查和查看

生成或修复 YAML 后，可以运行：

```powershell
starter-kit\tools\validate.ps1 -Target <spring-boot-project-root>
```

```bash
starter-kit/tools/validate.sh <spring-boot-project-root>
```

执行后查看：

```text
doc/temp/test-reports/
src/test/resources/case-workbench/
```

metadata-create 可用于刷新 catalog、增强工作台展示和一致性检查。它是维护阶段的增强能力，不应替代缺口分析、人工审核和真实执行。
