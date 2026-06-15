# YAML Case 规范

## 1. 目标

YAML case 是模块测试的唯一执行事实源。分析矩阵、metadata 和工作台都只能约束或展示 case，不能替代 YAML 中的真实步骤和断言。

## 2. 顶层结构

```yaml
suite: project-api
cases:
  - caseId: API-RESOURCE-CREATE-SUCCESS-001
    title: 创建资源成功
    type: api
    priority: P0
    caseNature: success
    tags: []
    prepare:
      actions:
        - action: project.seed.businessFixture
          saveAs: fixture
          args: {}
    request:
      dtoType: ResourceCreateRequest
      body:
        resourceRef: "${fixture.resourceRef}"
    assertions:
      response:
        - path: code
          equals: "0"
      db:
        - table: demo_resource
          where: "resource_ref = '${fixture.resourceRef}'"
          count: 1
          checks:
            - column: status
              equals: CREATED
```

API case 必须包含：

1. `operation`
2. `entryClass`
3. `entryMethod`
4. `request`
5. `assertions`

Scenario case 必须包含：

1. `businessDomain`
2. `businessFlow`
3. `scenarioVariant`
4. `primaryOperation`
5. `coveredOperations`
6. `steps`
7. `finalAssert`

## 3. prepare

`prepare.actions` 只用于变量、业务合法前置、stub 响应和小范围测试数据准备。

对 `operationComplexity=business-command` 或 `scenario-node` 的 operation，除非 operation catalog 明确 `allowEmptyPrepare=true`，否则 `prepare.actions` 不得为空。若 catalog 给出 `requiredFixtureActions`，`prepare.actions` 必须至少命中其中一个 action。

禁止在 `prepare` 中：

1. 初始化系统级 baseline。
2. 代替正式业务 step。
3. 调用内部 service/repository。
4. 为了跑通 case 绕开真实业务入口。

## 4. steps 与 request

每个正式业务动作必须通过已注册 operation 执行。

1. request 必须接近真实 DTO 或接口请求体。
2. Scenario step 顺序必须符合真实业务流程。
3. 缺少 operation、fixture、stub、driver 时，先补对应接线能力，再生成或修复 YAML。

## 5. assertions 与 finalAssert

断言必须最小充分：

1. 每个关键 step 至少断言调用成功和关键返回值。
2. 高价值业务流程必须断言关键数据库事实、状态、金额、流水、任务、事件或幂等结果。
3. P0 Scenario 的关键 step 必须有 DB 断言，或在分析契约中说明该 step 的 DB 事实由 `finalAssert` 统一覆盖。
4. `finalAssert` 只验证场景最终业务终态，且 P0 Scenario 不得只有响应 `code=0`。
5. 不得增加与 `expectedOutcome`、`riskPoint`、关键断言无关的噪声断言。
6. 不得伪造 runner 未支持的断言结构。

## 6. 可执行性

生成或修改 YAML 前必须确认：

1. `caseId` 不重复。
2. 目标路径符合用例组织规范。
3. 引用的 operation、fixture action、stub、driver 和 assertion 能力已存在。
4. 无法满足真实场景时，不降级生成弱 case；应先调用对应技能补齐能力或报告阻塞项。
