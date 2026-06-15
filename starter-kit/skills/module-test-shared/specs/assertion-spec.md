# Assertion 规范

## 1. 目标

本规范定义 YAML case 中断言的写法、当前支持的断言类型和扩展边界。

## 2. 当前顶层断言结构

当前统一分为：

- `response`
- `db`

可出现在：

1. `assertions`
2. `steps[].assertions`
3. `finalAssert`

## 3. Response 断言

### 3.1 当前结构

```yaml
response:
  - path: code
    equals: "0"
```

### 3.2 字段语义

- `path`：响应对象路径。
- `equals`：期望值。

### 3.3 路径规则

使用点路径：

- `code`
- `result.flowId`
- `result.items.0.contactRef`

### 3.4 当前支持能力

当前只明确支持：

- `equals`

因此 AI 不应擅自生成：

- `notEquals`
- `contains`
- `matches`

除非项目 runner 已支持并另有明确规范。

## 4. DB 断言

### 4.1 当前结构

```yaml
db:
  - table: demo_resource
    where: "flow_id = '${flowId}'"
    count: 1
    checks:
      - column: status
        equals: SUCCESS
```

### 4.2 字段语义

- `table`：目标表名。
- `where`：查询条件。
- `count`：期望命中行数。
- `checks`：命中记录的列断言。

### 4.3 `checks[]`

当前字段：

1. `column`
2. `equals`

## 5. `where` 约束

`where` 当前写法是 SQL 条件片段。

要求：

1. 不写 `where` 关键字。
2. 允许模板表达式。
3. 应尽量可读、可定位。

正确示例：

```yaml
where: "flow_id = '${flowId}'"
```

安全说明：

1. 当前 SQL 片段模式仅用于可信测试资产。
2. 对外发布时应在 validator 中增加 table/column allowlist。
3. 后续可引入结构化 where DSL，降低 SQL 注入和数据库方言风险。

## 6. 断言建议

### 6.1 response 断言

至少应覆盖：

1. 顶层结果码。
2. 关键返回字段。

### 6.2 db 断言

至少应覆盖：

1. 关键业务表是否落记录。
2. 关键状态字段是否正确。

### 6.3 对端响应与 stub 边界

当前共享 runner 的 YAML 断言只支持被测 operation 的 `response` 和数据库 `db` 事实。外部依赖 stub 响应可以在 `prepare.actions[]` 中配置，并可通过结构化报告回看调用记录，但不能在 YAML 中伪造 `stub`、`peerResponse` 或 `externalResponse` 断言。

如果某个项目确实需要断言对端响应，必须先在 runner、report model、assertion spec 和示例 case 中补齐同一套能力；补齐前，AI 只能把该需求写入 Scenario Implementation Contract 的人工确认项或执行报告回看项。

## 7. 当前不建议擅自使用的断言类型

在没有项目明确支持前，不要自由生成：

- `cache`
- `event`
- `stub`
- `custom`

这些类型应等 runner 和规范明确后再加入。

## 8. 扩展规则

未来若要扩展新断言类型，应同时补：

1. runner 能力。
2. assertion 规范。
3. 示例 case。
4. metadata 中的 assertion catalog。

禁止只在 case 中先写新断言类型。

## 9. AI 生成硬约束

1. 只生成当前规范明确支持的断言类型。
2. 只生成当前明确支持的字段。
3. 不擅自扩展断言操作符。
4. response/db 断言应保持结构统一。
5. 不允许只断言 response code 而缺少关键业务状态或数据库事实。
