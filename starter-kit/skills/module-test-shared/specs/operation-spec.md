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
operation: orderAppService.createOrder
```

正确示例：

```yaml
operation: order.create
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
order.create
order.cancel
```

特点：

1. 对应顶层 Feign / Controller。
2. 通常需要 `request.dtoType + request.body`。

### 5.2 事件型 operation

示例：

```text
order.event.created.consume
```

特点：

1. 对应消息消费或事件入口。
2. `args` 往往比 `request` 更常见。

### 5.3 任务驱动型 operation

示例：

```text
order.task.timeout.scan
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
