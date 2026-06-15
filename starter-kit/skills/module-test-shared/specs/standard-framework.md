# 模块测试标准框架规范

## 1. 目标

共享框架的目标是让新项目在最少定制的前提下，稳定获得：

1. 统一 YAML 用例执行能力
2. 统一 moduletest 启动骨架
3. 统一 stub/fake 管理
4. 统一结构化测试报告输出

## 2. 三层结构

### 2.1 标准框架层

长期复用，优先复制，不自由设计：

```text
moduletest/
├─ engine/
├─ boot/
├─ report/
└─ suite/
```

### 2.2 项目适配层

每个项目生成一次：

```text
moduletest/project/
├─ registry/
├─ baseline/
├─ fixture/
├─ stub/
└─ driver/
```

### 2.3 用例数据层

持续扩展：

```text
src/test/resources/moduletest/
├─ baseline/
└─ cases/
   ├─ api/
   └─ scenario/
```

## 3. 报告框架属于共享层

结构化测试报告属于共享框架能力，不属于项目自由发挥项。

共享层应统一提供：

- report model
- report writer
- run manager
- base test 写盘逻辑
- case runner 过程采集

项目层只允许补充：

- `diagnostics`
- 模块特有环境摘要
- 模块特有 fake/stub 诊断采集

## 4. 项目语义扩展规则

共享层不得写死项目语义，例如：

- `fakeDomainInvocations`
- `messageRecords`
- 具体业务模块名

统一改为：

1. 通用字段进入 report model
2. 项目特有信息进入 `diagnostics`
3. 项目特有采集通过 `ModuleTestReportContributor` 注入

## 5. 配置键规则

共享层优先使用中性前缀：

- `moduletest.report.root`
- `moduletest.db.schema`
- `moduletest.baseline.enabled`

项目前缀键允许作为兼容别名，例如：

- `<projectPrefix>.moduletest.report.root`

## 6. 严禁事项

1. 严禁新项目重复发明执行器和报告模型
2. 严禁把项目特有诊断字段直接塞进共享 report model 顶层
3. 严禁把原始测试报告交给 AI 事后拼装
4. 严禁把项目业务概念沉到共享框架代码
