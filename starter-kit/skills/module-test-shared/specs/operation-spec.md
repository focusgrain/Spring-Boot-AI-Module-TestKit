# Operation 规范

## 1. 目标

本规范定义 case 中 `operation` 的语义、适用位置、代码映射关系和顶层入口约束。

## 2. 适用位置

`operation` 只允许出现在：

1. `api` case 顶层。
2. `scenario` case 的 `steps[].operation`。

## 3. 基本语义

`operation` 表示一个可执行的被测动作入口。

要求：

1. 必须是字符串 ID。
2. 必须能在项目 operation registry 中找到。
3. 不允许直接写 Java 方法签名。

错误示例：

```yaml
operation: resourceAppService.createResource
```

正确示例：

```yaml
operation: resource.create
```

## 4. 顶层入口规则

所有 operation 都必须遵守：

1. 优先映射到顶层 `Feign Client`。
2. 没有 Feign 时映射到 `Controller`。
3. 不允许把内部 `AppService / DomainService / Repository` 作为被测入口。

## 5. operation 分类

### 5.1 顶层接口型 operation

示例：

```text
resource.create
resource.archive
```

特点：

1. 对应顶层 Feign / Controller。
2. 通常需要 `request.dtoType + request.body`。

### 5.2 事件型 operation

示例：

```text
resource.event.created.consume
```

特点：

1. 对应消息消费或事件入口。
2. `args` 往往比 `request` 更常见。

### 5.3 任务驱动型 operation

示例：

```text
resource.task.timeout.scan
```

特点：

1. 多用于补充场景链路驱动。
2. 不是对外业务接口，但仍是测试中的正式被测入口。

## 6. 与代码的映射关系

```text
YAML operation
  -> OperationRegistry 中的 operationId
  -> ModuleTestOperation 实现
  -> 顶层入口调用或驱动逻辑
```

case 文件中永远只写 `operationId`，不暴露实现类名。

## 7. `request` 与 `args` 边界

接口型 operation 优先使用：

```text
request.dtoType
request.body
```

事件型或驱动型 operation 可以优先使用：

```text
args
```

如果项目对事件输入也定义了 DTO，也允许使用 `request`。

## 8. `dtoType` 约束

如果 operation 需要 `request`：

1. `dtoType` 应与 operation 对应 DTO 匹配。
2. `body` 必须满足 DTO 的对象结构。

不允许：

1. 随意编造 `dtoType`。
2. 在没有 request 的 operation 上强行套 request。

## 9. AI 生成硬约束

1. 不允许生成未注册 operation。
2. 不允许让 operation 直接指向内部 service。
3. 不允许把不同类型 operation 混用同一种输入结构。
4. 生成前必须先核对 operation registry。

## 10. Operation Catalog 复杂业务字段

`operation-catalog.json` 的每个 operation 条目可以增加以下可选字段。既有 catalog 不包含这些字段时仍然有效。

1. `operationComplexity`：取值为 `simple-query`、`business-command`、`scenario-node`、`event-driver`、`scheduler-driver`。
2. `businessPrerequisites`：数组，描述 operation 有意义执行前必须存在的业务起点。
3. `requiredFixtureActions`：数组，列出生成 YAML 前应存在并使用的 fixture action ID。
4. `minimumScenarioChain`：数组，描述复杂场景建议的最小业务链路。
5. `allowEmptyPrepare`：boolean。省略时默认只有 `simple-query` 允许空 `prepare.actions`。

推荐语义：

1. `simple-query`：只读查询或轻量读取类操作，可显式使用 `allowEmptyPrepare: true`。
2. `business-command`：会改变业务状态或依赖领域实体的命令，通常应要求 fixture action。
3. `scenario-node`：更适合作为复杂场景链路中节点的 operation，通常应要求 fixture action 或前序 step。
4. `event-driver`：消息或事件入口。
5. `scheduler-driver`：定时任务入口。

对 `business-command` 和 `scenario-node`，除非显式设置 `allowEmptyPrepare: true`，否则空 `prepare.actions` 应视为错误结构。
如果 `requiredFixtureActions` 非空，生成的 YAML 必须在 `prepare.actions` 中至少包含其中一个 action ID。
validator 会消费这些字段：复杂 operation 空 `prepare.actions` 输出 FAIL；`requiredFixtureActions` 非空但未命中任何 `prepare.actions[].action` 输出 FAIL。
业务前置数据不应只隐藏在 baseline SQL 中；baseline 只提供全局稳定状态，单用例业务起点应通过 fixture action 或 scenario step 显式表达。

示例：

```json
{
  "id": "sweep.batch.create",
  "displayName": "Create sweep batch",
  "operationComplexity": "business-command",
  "businessPrerequisites": [
    "eligible client accounts exist",
    "sweep rules exist"
  ],
  "requiredFixtureActions": [
    "sweep.seed.clientAccount",
    "sweep.seed.sweepRule"
  ],
  "minimumScenarioChain": [
    "sweep.client.prepare",
    "sweep.batch.create"
  ],
  "allowEmptyPrepare": false
}
```
