# Registry 规范

## 1. 目标

本规范定义项目适配层中 registry 的组织方式，约束 `operation registry` 与 `fixture action registry` 的命名、职责、映射边界和返回值。

## 2. Registry 分类

模块测试中，项目适配层至少包含两类 registry：

1. `operation registry`
2. `fixture action registry`

必要时可以扩展：

1. `assertion extension registry`
2. `stub client registry`

但 operation 与 fixture action 必须先稳定。

## 3. Operation Registry

### 3.1 职责

`operation registry` 维护：

```text
operationId -> ModuleTestOperation
```

它回答：

- case 中的 `operation` 到底如何执行。
- 执行时走哪个顶层入口。
- `request.dtoType` 和 `request.body` 如何转换。

### 3.2 命名

推荐类名：

- `ProjectModuleCaseRegistry`
- `XxxModuleCaseRegistry`

推荐内部字段：

```java
private final Map<String, ModuleTestOperation> operations = new LinkedHashMap<>();
private final Map<String, ModuleTestFixtureAction> fixtureActions = new LinkedHashMap<>();
```

### 3.3 operationId

推荐格式：

```text
{project}.{domain}.{action}
{project}.event.{eventAction}
```

示例：

- `resource.create`
- `workflow.confirm`
- `resource.event.created.consume`

要求：

1. 使用小写点路径。
2. 不直接使用 Java 类名。
3. 具备稳定业务语义。

### 3.4 顶层入口约束

operation 映射必须遵守：

1. 优先调用顶层 `Feign Client`。
2. 没有 Feign 时调用 `Controller`。
3. 事件、任务或调度入口通过项目 driver 适配。
4. 禁止调用内部 `AppService`、`DomainService`、`Repository` 作为正式被测入口。

### 3.5 Request 校验约束

如果 operation 需要请求体：

1. 应校验 `dtoType`。
2. 应把 `body` 转成对应 DTO。
3. 应在 runtime 中保留 `request`。

## 4. Fixture Action Registry

### 4.1 职责

`fixture action registry` 维护：

```text
actionId -> ModuleTestFixtureAction
```

它回答：

- `prepare.actions` 中的 action 如何执行。
- `args` 如何解释。
- 返回结果如何写入 runtime。

### 4.2 actionId

通用 action 推荐：

- `fixture.variables`
- `fixture.sql`
- `fixture.sqlFile`
- `fixture.stubResponse`

项目业务前置 action 推荐：

```text
{project}.seed.xxx
```

示例：

- `project.seed.basicData`
- `project.seed.resourceFixture`
- `project.seed.referenceDataFixture`

### 4.3 action 返回值

action 应返回结构化对象，供 `saveAs` 写入 runtime。

要求：

1. 返回值尽量有业务语义。
2. 避免只返回布尔值或无意义字符串。
3. 返回结构应便于模板表达式引用。

推荐：

```java
Map<String, Object> result = new LinkedHashMap<>();
result.put("sourceRecordId", sourceRecordId);
result.put("tenantId", tenantId);
return result;
```

## 5. Operation 与 Action 的边界

### operation

表示正式被测动作。

### action

表示前置准备动作。

### baseline initializer

表示 suite/case 执行前的测试环境基线初始化。

baseline initializer 不属于 operation，也不属于 fixture action。它应由测试启动基座触发，用于执行系统级预置 SQL 或确认无需预置。

### 严禁混淆

禁止：

1. 用 action 执行整个主业务流。
2. 用 operation 做纯前置准备。
3. 把 baseline initializer 注册为 fixture action。
4. 通过 YAML `prepare.actions[]` 触发系统 baseline 初始化。

## 6. Registry 组织建议

推荐统一在一个 registry 类中暴露两个 map：

```java
public Map<String, ModuleTestOperation> getOperations()
public Map<String, ModuleTestFixtureAction> getFixtureActions()
```

这样便于：

1. Spring 配置统一注入。
2. runner 统一消费。
3. case 引用统一校验。

生成 registry 模板时必须保留显式注册阶段：

1. `registerOperations()` 只注册正式被测 operation。
2. `registerFixtureActions()` 只注册 prepare 可用 action。
3. 注册方法必须检查重复 ID，避免后生成的 action 覆盖先生成的 action。
4. 生成后必须逐项核对 Scenario Implementation Contract 的 Registry Coverage，不能只生成空 map。

## 7. AI 生成硬约束

1. 不允许生成未注册的 `operationId`。
2. 不允许生成未注册的 `actionId`。
3. 不允许让 operation 指向内部 service/repository。
4. 不允许让 action 承担主业务流。
5. 不允许把 baseline initializer 放入 fixture action registry。
6. 生成 case 前必须先核对 registry。
7. 首次 quickstart 若已识别并确认真实业务目标，registry 至少要支撑 1 条真实业务基础 case 的 operation 和必要 fixture action；通用自检 operation 不能替代真实业务 operation。
8. Registry Coverage 中 `status=required` 的 operation/action/stub/driver/assertion 未落地时，不得继续生成或执行 P0 Scenario。
