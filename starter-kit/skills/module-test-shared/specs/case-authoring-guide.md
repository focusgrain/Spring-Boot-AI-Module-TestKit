# Case 编写指南

## 1. 目标

本指南用于告诉 AI 和人工：在统一 YAML 规范下，如何真正编写“可维护、可执行”的 case。

## 2. 何时写 API case

优先用于：

1. 顶层接口 smoke
2. 少量关键边界用例
3. 新项目第一批最小验证

不建议一开始就为所有接口铺满大量细碎 case。

## 3. 何时写 Scenario case

优先用于：

1. 主业务长链路
2. 一套前置支撑多步调用
3. 对真实业务价值更高的流程

新项目建议先落：

1. 1 条 smoke API case
2. 1 条 P0 长 scenario case

## 4. 如何写 prepare

prepare 的目标是让 case 到达真实业务场景的合法起点，不是替代被测流程。

### 4.1 先分清 3 类前置

1. 变量准备
2. 技术预置
3. 业务合法前置

在写 `prepare` 前，必须先排除系统级 baseline 数据。系统真实运行本来就必需存在的数据，例如字典、币种、链、权限、规则模板、工作流预置、审批配置、系统参数，不应写入 case `prepare`，应交给测试环境 baseline 初始化阶段。

### 4.2 推荐组合

优先组合：

1. `fixture.variables`
2. `fixture.sql / sqlFile`
3. `project.seed.*`
4. `fixture.stubResponse`

### 4.3 不推荐写法

1. 用一个 fixture 完成整个业务流程
2. 把本应属于 `steps` 的动作提前放到 `prepare`
3. 直接暴露实现类名和方法名
4. 把系统级预置 SQL 或 baseline initializer 放到 `prepare`
5. 在每条 case 里重复初始化真实系统启动必需数据
6. 为了避开复杂依赖而改成无法覆盖原场景的弱前置

## 5. 如何写 request

### 5.1 原则

1. 使用对象结构
2. 接近真实接口请求体
3. 需要复用的数据通过模板表达式引用

### 5.2 推荐写法

```yaml
request:
  dtoType: OrderCreateRequest
  body:
    requestId: ${random.requestId:prepare}
    amount: 10
```

## 6. 如何写 steps

### 6.1 一个 step 只表达一个正式动作

不建议把多个业务动作混在一个 step 里。

每个正式动作必须走顶层 operation 或 driver。缺少 operation、fixture、stub 或 driver 时，先补接线能力，不要改用内部 service/repository 或删减步骤。

### 6.2 step 顺序应符合业务理解顺序

例如：

1. 创建钱包
2. 初始化钱包
3. 入账
4. 预冻结
5. 提币确认

## 7. 如何写 capture

只 capture 后续真正需要复用的关键值。

推荐 capture：

- `flowId`
- `taskId`
- `walletId`

不推荐 capture 一堆无业务意义字段。

## 8. 如何写 assertions

断言只验证当前 case 的业务目标和风险点，必须最小充分。

### 8.1 先写响应断言

每个关键步骤至少确认：

1. 调用是否成功
2. 关键返回值

### 8.2 再写 DB 断言

对高价值步骤补：

1. 关键业务表记录
2. 状态字段
3. 数量字段
4. 金额、流水、任务、事件和幂等结果

### 8.3 不建议

1. 什么都不断言
2. 一次写大量无关紧要断言
3. 在 runner 未支持时自造断言结构
4. 为了让 case 通过而删除关键断言或弱化预期

## 9. 64 位 ID 安全

这是编写 case 时必须牢记的约束。

1. 链 ID、币种 ID、钱包 ID、批次 ID、任务 ID 等可能超过 JavaScript 安全整数上限。
2. 这类值不能经过普通 JS `Number` 的读写回路，否则会发生精度丢失。
3. 如果工作台、Node 脚本或其他 JS 工具需要处理这类 YAML，必须先做大整数保护。
4. 当无法保证工具链精度时，优先避免在 JS 工具中编辑这类字段。

## 10. 新项目推荐节奏

### 第一轮

1. 1 条 smoke API case
2. 1 条 P0 长场景

### 第二轮

1. 扩更多 P0 场景
2. 再补少量关键接口 smoke

### 第三轮

1. 扩展 P1 / P2
2. 再补接口边界 case

## 11. AI 生成硬约束

1. 先选场景，不先铺大量接口。
2. 先写最小可执行 case，不先写很多不可跑 case。
3. 先复用现有 action / operation，不乱造新 ID。
4. 先保证 case 可读，再追求数量。
5. 不为了跑通而降级真实场景、跳过核心步骤或选择 Plan B。
6. shared skill 不输出任何项目私有依赖建议；项目私有约束只留在项目自身代码库或专用模板中。

## 12. 分析矩阵可读性要求

`module-test-analyze` 输出的 `02-场景组织矩阵.md` 和 `03-API用例组织矩阵.md` 不能只做机器约束清单，还必须让人工评审能快速看懂。

至少做到：

1. 每条 scenario 都有一句话摘要，说明在测什么业务闭环。
2. 每条 API case 都有一句话摘要，说明在测什么规则。
3. 每条矩阵项都能回答“为什么要测”和“成功标准是什么”。
4. 评审者在不打开 YAML 的情况下，也能初步判断 case 是否合理、是否重复、是否缺少关键风险覆盖。
