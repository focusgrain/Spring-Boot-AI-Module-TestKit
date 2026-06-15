# 用例组织规范

## 1. 目标

本规范定义任意项目或模块的标准用例组织方式，保证 AI 生成的 YAML 用例具备稳定目录、命名、展示和校验规则。

核心原则：

1. YAML case 文件是唯一执行事实源。
2. metadata 和 catalog 只作为工作台展示、AI 生成和结构校验的增强层。
3. API 用例按接口入口组织。
4. Scenario 用例按业务域和业务流组织。
5. 工作台必须支持目录视图、接口视图、场景视图和运行结果视图。

## 2. 标准根目录

```text
src/test/resources/moduletest/cases/
```

顶层目录：

```text
cases/
|-- api/
`-- scenario/
```

除非 runner、metadata 和工作台规范同步升级，不得新增其他顶层 case 类型目录。

## 3. API 用例目录

标准目录：

```text
cases/api/<EntryClass>/<entryMethod>/<caseNature>/<case-file>.yaml
```

示例：

```text
cases/api/ResourceClient/create/success/resource-create-success.yaml
cases/api/ResourceClient/create/failure/resource-create-invalid-param.yaml
cases/api/UserClient/query/edge/user-query-empty.yaml
```

规则：

1. 一个 API YAML 文件通常只覆盖一个 operation 和一种 `caseNature`。
2. 单个 API 文件建议 1 到 5 条 case。
3. 不再默认生成 `xxx-api-cases.yaml` 聚合大文件。
4. `operation` 必须映射到已注册的顶层 operation。

## 4. Scenario 用例目录

标准目录：

```text
cases/scenario/<businessDomain>/<businessFlow>/<caseNature>/<case-file>.yaml
```

示例：

```text
cases/scenario/resource/create-confirm/success/resource-create-confirm-success.yaml
cases/scenario/resource/archive/failure/resource-archive-locked-resource.yaml
cases/scenario/user/register/edge/user-register-duplicate.yaml
```

规则：

1. 一个 Scenario YAML 文件通常只覆盖一个业务流和一种 `caseNature`。
2. 单个 Scenario 文件建议 1 到 3 条完整场景。
3. Scenario 可以跨多个 operation，必须记录 `primaryOperation` 和 `coveredOperations`。
4. `businessFlow` 表示稳定业务能力或主业务流程，不表示单个接口、单个断言目标、输入变体、异常原因、幂等分支、数据类型、状态枚举或执行结果。
5. 同一业务能力下的成功、失败、边界、幂等、重复提交、权限/归属校验、非法状态、不同输入类型等差异，应通过 `caseNature`、`scenarioVariant`、case 文件名、title、tags 和断言表达，不应拆成多个 `businessFlow`。
6. 只有当业务目标、参与角色、主流程阶段、状态机路径、核心数据生命周期或最终业务终态明显不同，才允许拆成新的 `businessFlow`。

通用粒度示例：

```text
推荐：
cases/scenario/resource/create/success/resource-create-success.yaml
cases/scenario/resource/create/failure/resource-create-invalid-status.yaml
cases/scenario/resource/create/edge/resource-create-idempotent-repeat.yaml

不推荐：
cases/scenario/resource/create-success/success/...
cases/scenario/resource/create-invalid-status/failure/...
cases/scenario/resource/create-idempotent/edge/...
```

## 5. 组织字段

API case 推荐字段：

```yaml
caseNature: success
entryClass: ResourceClient
entryMethod: create
```

Scenario case 推荐字段：

```yaml
caseNature: success
businessDomain: resource
businessFlow: create-confirm
scenarioVariant: normal
primaryOperation: resource.create
coveredOperations:
  - resource.create
  - workflow.confirm
```

`scenarioVariant` 是 YAML 主事实源字段，用于表达同一业务流下的正常、幂等、重复提交、非法状态、权限/归属失败、外部依赖失败等变体。metadata/case-catalog.json 应同步保留该字段，不能反向替代 YAML。

## 6. 命名规则

目录命名：

1. `EntryClass` 使用真实顶层入口类名，例如 `ResourceClient`。
2. `entryMethod` 使用真实 Java 方法名，例如 `create`。
3. `businessDomain`、`businessFlow`、文件名使用 lower-kebab-case。
4. `businessFlow` 命名应使用业务能力动词或稳定流程名，例如 `create`、`archive`、`approve`、`confirm`、`sync`；不要把 `success`、`failure`、`edge`、`idempotent`、`invalid-*`、`duplicate-*`、`*-not-found`、`*-token`、状态枚举或具体断言目标写入 `businessFlow`。
5. 如果需要表达上述差异，优先写入 `scenarioVariant`、case 文件名、title、tags 或断言说明。

caseId 命名：

```text
API-<DOMAIN>-<METHOD>-<NATURE>-NNN
SCN-<DOMAIN>-<FLOW>-<NATURE>-NNN
```

示例：

```text
API-RESOURCE-CREATE-SUCCESS-001
API-USER-QUERY-EDGE-001
SCN-RESOURCE-CREATE-CONFIRM-SUCCESS-001
```

## 7. 新项目首批生成规则

全新项目或模块首批只生成最小可执行集合，并按人工确认程度分级：

1. 默认 quickstart 目标是至少一条真实业务基础 case：优先 P0 API smoke，或用户确认的 P0 长链路 Scenario。项目复杂度允许时可以同时生成一条 API smoke 和一条 Scenario。
2. 业务 Oracle、baseline、fixture、stub、driver 和执行环境未确认时，不生成强断言业务 YAML；必须先输出候选真实业务目标、候选接线方案和人工确认项。
3. 只有用户明确只允许通用自检，或本地证据无法支撑任何真实业务入口接线时，才生成一条基础验证 case，用于验证 runner、registry、suite、YAML 装载、基础断言和 report。该 case 不能作为真实业务接入达标结论。
4. 支撑当前已确认目标的最小 registry、fixture、stub 和 baseline。

真实业务基础 case 跑通前，不应铺开大量 API 边界用例。通用自检只能作为临时自检或排障路径。

## 7A. Scenario Implementation Contract

每条准备生成的 P0 Scenario 必须先形成实现契约。契约可以写在 `02-场景组织矩阵.md` 的展开段落中，也可以写入同目录补充小节，但必须能被后续技能直接消费。

契约至少包含四部分：

1. `Registry Coverage`：列出需要的 operation、fixture action、stub、driver 和 assertion。`status=required` 的能力未实现时，不得生成最终 YAML，只能转入 `module-mock-create` 或人工确认。
2. `Prepare Contract`：列出进入第一步正式业务动作前必须存在的数据，说明来源是 baseline、fixture、stub 还是环境。prepare 只构造合法业务起点和外部依赖条件，不得执行待验证的主业务步骤；case 专属业务实体不得隐藏在 baseline。
3. `Step Contract`：列出每个正式业务步骤的 `stepId`、`operationId`、request 来源、capture、响应断言和 DB 断言。每个 step 只能表达一个正式业务动作，必须走 operation 或 driver，不走内部 service/repository。
4. `Final Assertion Contract`：列出场景最终业务终态和业务 Oracle 来源。finalAssert 只验证最终业务终态，不能只断言最后一次响应 `code=0`。

为便于后续技能和 validator 消费，P0 Scenario 的契约必须包含下面的结构化块；字段值使用逗号分隔，不写不确定内容，未确认内容放入 `manualConfirm`：

```yaml
scenarioContract:
  caseId: SCN-RESOURCE-CREATE-SUCCESS-001
  status: ready
  operations: resource.create, workflow.confirm
  fixtureActions: resource.seed.validResource
  stubs: workflowClient.confirm
  drivers: ""
  prepareActions: resource.seed.validResource
  stepOperations: create:resource.create, confirm:workflow.confirm
  stepDbAsserts: create:resource.status, confirm:workflow.status
  finalDbAsserts: resource.status, workflow.status
  oracleSource: requirement, interface-contract
  sourceEvidence: entry=ResourceClient#create; dto=ResourceCreateRequest; branch=ResourceService#create; db=resource_table.status; oracle=design-doc
  manualConfirm: ""
```

规则：

1. `status=ready` 才能交给 `module-test-create` 生成最终 YAML；否则只能进入补齐或人工确认。
2. `operations`、`fixtureActions`、`prepareActions`、`stepOperations`、`stepDbAsserts` 和 `finalDbAsserts` 必须与后续 YAML 可逐项对应。
3. `sourceEvidence` 至少覆盖入口、DTO、核心业务分支、DB 落点和 Oracle 来源；缺项时不得标记 `ready`。
4. API smoke 不要求使用 `scenarioContract`，但复杂 API 的前置和断言仍必须在 API 矩阵中写清楚。

技能职责：

1. `module-test-analyze` 负责发现并输出契约，不能只写“需要前置数据”或“需要 DB 断言”。
2. `module-mock-create` 负责实现 Registry Coverage 中缺失的 operation、fixture action、stub、driver、baseline 和 suite/report 接线。
3. `module-test-create` 负责逐项消费契约并生成 YAML：`prepare.actions[]` 覆盖 Prepare Contract，`steps[]` 覆盖 Step Contract，step assertions 和 finalAssert 覆盖必须断言。
4. `module-test-execute` 负责按契约定位问题：registry/action 缺失属于测试资产问题；stub/baseline/fixture 不满足契约属于测试资产或环境问题；operation 响应或 DB 事实不符合业务 Oracle 属于业务代码 Bug 风险；契约缺少必要断言则回流分析为 `missing-assertion`。

P0 Scenario 没有 Scenario Implementation Contract 时，不生成最终 YAML；发现 registry、fixture、stub、driver 或 assertion 能力缺失时，先补能力，不改弱场景。API smoke 可以简化，但不能替代已经识别出的 P0 长链路 Scenario。

## 8. 工作台视图要求

工作台必须支持：

1. 目录视图：按真实文件路径浏览。
2. 接口视图：`entryClass -> entryMethod -> caseNature`。
3. 场景视图：`businessDomain -> businessFlow -> caseNature`。
4. 运行结果视图：保留 run/case report，并能按 `caseId` 跳回用例。

优先使用 `metadata/case-catalog.json` 构建视图。缺少 catalog 时，工作台必须从 YAML 字段、tag、operation 和文件路径推导降级视图。

## 9. 结构校验

生成和执行技能至少校验：

1. API case 是否位于 `cases/api/<EntryClass>/<entryMethod>/<success|failure|edge>/`。
2. Scenario case 是否位于 `cases/scenario/<businessDomain>/<businessFlow>/<success|failure|edge>/`。
3. `caseNature` 是否为 `success`、`failure` 或 `edge`。
4. API `operation` 是否存在于 operation registry。
5. Scenario `coveredOperations` 是否存在于 operation registry。
6. 系统 baseline 初始化是否没有写入 case `prepare`。

## 10. 增量矩阵字段

`02-场景组织矩阵.md` 和 `03-API用例组织矩阵.md` 在增量维护场景必须追加以下字段：

| 字段 | 取值/说明 |
| --- | --- |
| `是否实现` | `是`、`否`、`部分实现` |
| `实现来源` | YAML 路径、legacy test、fixture-only、未实现 |
| `gapType` | `missing-success`、`missing-failure`、`missing-edge`、`missing-assertion`、`stale-case`、`duplicate-risk` |
| `建议批次` | `P0-now`、`P1-next`、`backlog` |
| `reviewNotes` | 评审备注，可为空 |
| `sourceEvidence` | `entry=...; dto=...; branch=...; db=...; oracle=...`，用于说明源码证据链 |
| `contractStatus` | `ready`、`blocked`、`manual-confirm` |

判定规则：

1. YAML 存在且路径、caseId 与矩阵匹配：`是否实现=是`。
2. 业务需要但没有 YAML：`是否实现=否`。
3. YAML 存在但步骤、断言或覆盖面不足：`是否实现=部分实现`，通常标记 `gapType=missing-assertion`。
4. YAML 存在但矩阵未登记：补登记或写入待确认项，不得忽略。
5. `stale-case` 和 `duplicate-risk` 只用于标记维护风险，不直接作为新建 YAML 的目标。
