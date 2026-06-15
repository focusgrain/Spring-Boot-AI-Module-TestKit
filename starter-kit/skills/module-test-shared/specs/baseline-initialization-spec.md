# 测试环境 Baseline 初始化规范

## 1. 目标

本规范用于区分“系统运行所需的基线预置数据”和“单个 case 的前置数据”，避免把大量系统预置 SQL 塞进 YAML `prepare.actions[]`。

baseline 初始化负责让测试数据库达到真实系统启动后的基线状态；case `prepare` 只负责当前用例或场景额外需要的数据。

## 2. 分层边界

| 类型 | 典型内容 | 推荐位置 |
| --- | --- | --- |
| 系统基线预置 | 字典、租户、系统参数、权限、参考模板、工作流预置、审核配置 | baseline 初始化阶段 |
| 场景共享前置 | 当前场景需要的参考记录、资源、策略、配置项、状态值 | `project.seed.*` 或小范围 `fixture.sqlFile` |
| 用例临时数据 | requestId、测试资源、stub 响应、临时变量 | YAML `prepare.actions[]` |

硬规则：

1. baseline initializer 属于模块测试环境启动基座，必须在 suite/case 执行前完成。
2. 禁止通过 YAML case 的 `prepare.actions[]` 触发系统 baseline 初始化。
3. `fixture.sqlFile` 只允许用于场景级或用例级小范围数据，不允许承载全系统初始化。
4. 系统真实运行本来就必须存在的数据，应优先进入 baseline，而不是散落到每条 case。

## 3. 推荐目录与代码位置

推荐 Java 位置：

```text
src/test/java/.../moduletest/boot/ModuleTestBaselineInitializer.java
```

如项目需要更细分，也可放在：

```text
src/test/java/.../moduletest/project/baseline/ModuleTestBaselineInitializer.java
```

共享模板：

```text
framework/package/boot/ModuleTestBaselineInitializer.java.tpl
```

推荐 baseline 资源位置：

```text
src/test/resources/moduletest/baseline/
src/test/resources/moduletest/sql/baseline/
```

共享 baseline 资源和配置示例：

```text
templates/baseline/001-baseline-sample.sql.tpl
templates/baseline/application-moduletest-baseline.properties.tpl
```

执行记录方式由项目适配层决定。

共享模板只负责发现 baseline 资源并交给项目 executor，不内置特定数据库方言、表结构或消息中间件。

## 4. 执行时机

baseline 初始化应发生在：

```text
Spring Boot Test Context 启动
  -> 测试 profile 加载
  -> baseline initializer 发现项目确认过的 baseline 资源
  -> 项目 executor 执行或确认 baseline 初始化
  -> baseline 完成
  -> 执行 smoke suite
  -> 执行 scenario suite
```

可选实现方式：

1. `ApplicationRunner`
2. `SmartInitializingSingleton`
3. `@BeforeAll` 基类钩子
4. JUnit extension

无论采用哪种实现，都必须保证早于 case runner，且不由 YAML case 触发。

## 5. 预置 SQL 发现与确认

AI 必须先扫描常见位置：

1. `db/`
2. `sql/`
3. `doc/sql/`
4. `src/main/resources/`
5. `src/test/resources/`
6. `migration/`
7. `flyway/`
8. `liquibase/`
9. `docker-compose*`
10. 项目 README、部署文档、CI 脚本

如果没有找到预置 SQL，不允许直接断定“不需要”，必须向用户确认：

1. 当前未发现系统预置 SQL。
2. 该模块启动或业务用例是否依赖字典、租户、权限、规则、工作流、系统参数等预置数据。
3. 如果需要，请用户提供 SQL 文件路径或初始化方式。

用户确认不需要时：

1. 在分析报告和执行报告中记录“baseline 无需初始化”。
2. baseline 阶段标记为已确认跳过。

用户确认需要但仓库未提供时：

1. 暂停生成或执行依赖该 baseline 的 case。
2. 要求用户提供 baseline 资源路径或初始化方式。
3. 禁止 AI 凭空编造系统级预置数据。

## 6. 执行安全

1. 生产库禁止自动执行 baseline SQL。
2. 预发、联调、共享库默认不执行；必须用户明确确认，且 SQL 幂等、作用域可控。
3. 专用测试环境可以自动执行，但必须由项目适配层记录资源、校验信息和执行结果。
4. 执行前必须确认清理语句不会误删真实业务数据。
5. 涉及非关系型基线时，必须使用独立 namespace、DB、topic、group 或 key prefix。

## 6.1 幂等与目标环境校验

baseline 资源必须支持重复执行。首次生成或修改 baseline 时，AI 必须按目标数据库方言选择可验证的幂等策略：

1. 可使用方言支持的 upsert、merge、replace、insert-ignore 等机制。
2. 可使用测试专用 ID / code 前缀做小范围 cleanup 后重新 insert。
3. 可使用事务内先锁定或查询再写入，但必须覆盖所有唯一约束冲突路径。
4. 不得生成“看似幂等但只覆盖部分唯一键”的 SQL。

执行前至少确认：

1. 当前连接的是用户确认的测试库、测试 schema 或测试 namespace。
2. baseline SQL 中未显式写入生产 schema。
3. SQL 使用的主键、唯一键和业务 code 不会与真实业务数据冲突。
4. 重跑同一 baseline 不会因为已存在数据失败，也不会把不属于模块测试的数据覆盖成测试值。
5. 如果无法确认表约束或目标 schema，必须把 baseline 标为待人工确认，不得静默生成强写入脚本。

## 7. 与 Fixture 的关系

baseline 负责：

1. 系统级元数据。
2. 启动必需配置。
3. 真实系统运行所需的稳定预置数据。

fixture 负责：

1. 当前 case 或场景需要的额外数据。
2. 可以由 case 清理或重建的数据。
3. stub/fake 响应配置。
4. 少量场景专属 SQL。

若某段 SQL 被多个 case 反复引用，且内容是系统级稳定数据，应提升为 baseline。
