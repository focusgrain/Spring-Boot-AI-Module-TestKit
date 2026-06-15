# Fixture Action 规范

## 1. 目标

本规范定义 `prepare.actions[]` 的语义、分类、字段约定和代码映射关系。

## 2. 基本结构

```yaml
prepare:
  actions:
    - action: xxx
      saveAs: xxx
      args: {}
```

字段顺序固定：

1. `action`
2. `saveAs`
3. `args`

## 3. 字段语义

### 3.1 `action`

表示 fixture 动作 ID。

要求：

1. 必须是字符串。
2. 必须能在项目 fixture action registry 中找到对应实现。
3. 不允许写 Java 类名或方法名。

错误示例：

```yaml
action: com.example.ResourceBuilder.prepareData
```

正确示例：

```yaml
action: project.seed.resourceFixture
```

### 3.2 `saveAs`

表示将当前 action 执行结果保存到 runtime 中的变量名。

要求：

1. 可选。
2. 若填写，使用简单变量名。
3. 不建议使用点路径。

### 3.3 `args`

表示传递给当前 fixture action 的参数对象。

要求：

1. 必须使用对象结构。
2. 不使用字符串化 JSON。
3. 支持模板表达式。

## 4. action 分类

### 4.1 `fixture.variables`

向 runtime 写入静态变量，不落库，不调用业务入口。

```yaml
- action: fixture.variables
  saveAs: user
  args:
    id: 1001
```

### 4.2 `fixture.sql`

执行 YAML 中直接定义的 SQL 语句，适合极简支撑数据。

```yaml
- action: fixture.sql
  args:
    statements:
      - "delete from demo_table where id = 1"
      - "insert into demo_table(id, status) values (1, 'INIT')"
```

### 4.3 `fixture.sqlFile`

执行 classpath SQL 文件，适合场景级小范围数据准备。

```yaml
- action: fixture.sqlFile
  args:
    resource: moduletest/sql/demo-prepare.sql
```

### 4.4 `fixture.stubResponse`

配置外部依赖 stub/fake 返回。

```yaml
- action: fixture.stubResponse
  args:
    client: dependencyClient
    method: submit
    response:
      code: "0"
      result:
        requestId: ${random.requestId:stub}
```

### 4.5 `project.seed.*`

表示项目特有的业务前置 fixture，由项目 registry 提供实现。

命名建议：

```text
project.seed.basicData
project.seed.resourceFixture
project.seed.userFixture
```

## 5. 映射关系

```text
YAML action
  -> registry actionId
  -> FixtureAction 实现
  -> 实际执行逻辑
```

case 文件中只写 `actionId`，不直接暴露 Java 类名和方法名。

## 6. `saveAs` 与 runtime

```yaml
- action: project.seed.resourceFixture
  saveAs: resource
  args:
    userId: ${user.id}
```

后续可以引用：

```yaml
resourceId: ${resource.resourceId}
```

## 7. 设计边界

fixture action 允许做：

1. 前置数据准备。
2. 支撑元数据同步。
3. 外部依赖 stub 配置。
4. 事件驱动准备。
5. 场景级小范围 SQL 准备。

fixture action 不应做：

1. 替代被测主流程。
2. 在 prepare 阶段直接执行整个业务链路。
3. 把本应放在 scenario steps 中的动作提前执行。
4. 触发系统级 baseline 初始化。
5. 承载全系统预置 SQL。

## 8. AI 生成硬约束

1. 不允许在 YAML 中写类名加方法名形式的 action。
2. 不允许创建未注册 action。
3. 不允许把大段业务流程塞进 fixture。
4. 不允许把系统级 baseline 初始化放入 `prepare.actions[]`。
5. 优先使用 `fixture.variables/sql/sqlFile/stubResponse + project.seed.*` 模型。
