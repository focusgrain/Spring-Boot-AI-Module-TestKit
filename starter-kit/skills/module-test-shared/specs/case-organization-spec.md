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
cases/api/OrderClient/create/success/order-create-success.yaml
cases/api/OrderClient/create/failure/order-create-invalid-param.yaml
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
cases/scenario/order/create-pay/success/order-create-pay-success.yaml
cases/scenario/order/cancel/failure/order-cancel-paid-order.yaml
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
cases/scenario/order/create/success/order-create-success.yaml
cases/scenario/order/create/failure/order-create-invalid-status.yaml
cases/scenario/order/create/edge/order-create-idempotent-repeat.yaml

不推荐：
cases/scenario/order/create-success/success/...
cases/scenario/order/create-invalid-status/failure/...
cases/scenario/order/create-idempotent/edge/...
```

## 5. 组织字段

API case 推荐字段：

```yaml
caseNature: success
entryClass: OrderClient
entryMethod: create
```

Scenario case 推荐字段：

```yaml
caseNature: success
businessDomain: order
businessFlow: create-pay
scenarioVariant: normal
primaryOperation: order.create
coveredOperations:
  - order.create
  - payment.pay
```

如果当前 runner 模型暂不保留未知字段，则这些信息必须生成到 `metadata/case-catalog.json`，不能阻塞测试执行。

## 6. 命名规则

目录命名：

1. `EntryClass` 使用真实顶层入口类名，例如 `OrderClient`。
2. `entryMethod` 使用真实 Java 方法名，例如 `create`。
3. `businessDomain`、`businessFlow`、文件名使用 lower-kebab-case。
4. `businessFlow` 命名应使用业务能力动词或稳定流程名，例如 `create`、`cancel`、`approve`、`settle`、`transfer`；不要把 `success`、`failure`、`edge`、`idempotent`、`invalid-*`、`duplicate-*`、`*-not-found`、`*-token`、状态枚举或具体断言目标写入 `businessFlow`。
5. 如果需要表达上述差异，优先写入 `scenarioVariant`、case 文件名、title、tags 或断言说明。

caseId 命名：

```text
API-<DOMAIN>-<METHOD>-<NATURE>-NNN
SCN-<DOMAIN>-<FLOW>-<NATURE>-NNN
```

示例：

```text
API-ORDER-CREATE-SUCCESS-001
API-USER-QUERY-EDGE-001
SCN-ORDER-CREATE-PAY-SUCCESS-001
```

## 7. 新项目首批生成规则

全新项目或模块首批只生成最小可执行集合：

1. 一条 P0 API smoke case。
2. 一条 P0 长链路 Scenario case。
3. 支撑这两条 case 的最小 registry、fixture、stub 和 baseline。

首批 smoke 和首条长场景跑通前，不应铺开大量 API 边界用例。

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

判定规则：

1. YAML 存在且路径、caseId 与矩阵匹配：`是否实现=是`。
2. 业务需要但没有 YAML：`是否实现=否`。
3. YAML 存在但步骤、断言或覆盖面不足：`是否实现=部分实现`，通常标记 `gapType=missing-assertion`。
4. YAML 存在但矩阵未登记：补登记或写入待确认项，不得忽略。
5. `stale-case` 和 `duplicate-risk` 只用于标记维护风险，不直接作为新建 YAML 的目标。
