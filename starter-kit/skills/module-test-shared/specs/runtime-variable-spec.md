# Runtime Variable 规范

## 1. 目标

本规范定义模块测试运行时变量的来源、作用域和引用方式。

## 2. 模板表达式

当前统一使用：

```text
${...}
```

注意：本规范中的 `${...}` 是 case 执行期变量，不等同于共享模板中的生成期占位符。生成器必须按白名单区分两者。

## 3. 当前支持的表达式类型

### 3.1 直接变量路径

```text
${sourceRecord.recordId}
```

### 3.2 随机 requestId

```text
${random.requestId:prefix}
```

### 3.3 随机地址或标识

```text
${random.reference:seed}
```

## 4. Runtime 变量来源

### 4.1 case 基础上下文

例如：

- `caseId`

### 4.2 prepare action 的 `saveAs`

例如：

```yaml
- action: project.seed.userFixture
  saveAs: sourceRecord
```

则可引用：

```text
${sourceRecord.recordId}
```

### 4.3 request

operation 执行时，当前请求体会进入 runtime。

常见引用：

```text
${request.xxx}
```

### 4.4 response

operation 执行完成后，当前响应会进入 runtime。

常见引用：

```text
${response.code}
${response.result.resourceId}
```

### 4.5 capture 结果

例如：

```yaml
capture:
  - from: result.resourceId
    as: resourceId
```

则后续可引用：

```text
${resourceId}
```

### 4.6 step 快照

scenario 中，step 执行后会进入 `steps` 作用域。

常见引用：

```text
${steps.createResource.response.result.resourceId}
```

是否直接在 case 中使用该路径，应根据可读性决定。复杂路径建议通过 `capture` 暴露为短变量。

## 5. 命名建议

### 5.1 `saveAs`

建议使用业务对象名：

- `sourceRecord`
- `targetRecord`
- `resourceFixture`
- `metadata`

### 5.2 capture 别名

建议使用简洁的结果变量名：

- `resourceId`
- `taskId`
- `sourceRef`

避免：

- `result1`
- `tmpValue`
- `stepOutput`

## 6. 作用域建议

### 6.1 全局 runtime

prepare 与顶层 capture 默认进入全局 runtime。

### 6.2 step 内结果

每个 step 的 request/response 也会进入 step 快照。

## 7. AI 生成硬约束

1. 不允许使用未定义变量路径。
2. `saveAs` 与 `capture.as` 命名应有业务含义。
3. 不应过度依赖复杂 `steps.xxx.xxx` 路径，优先通过 capture 暴露关键变量。
4. 模板表达式必须严格符合 `${...}` 语法。

## 8. 64 位 ID 安全

通道 ID、资源类型 ID、资源容器 ID、批次 ID、任务 ID 等可能超过 JavaScript 安全整数上限。涉及这些字段时：

1. 不得经过普通 JavaScript `Number` 读写回路。
2. 工作台、Node 脚本或其他 JS 工具编辑 YAML 前必须保证大整数保护。
3. 无法保证精度时，优先避免在 JS 工具中编辑该字段，或使用字符串形式保存。
