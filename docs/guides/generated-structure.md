# 生成资产结构

本文说明技能链接入到用户 Spring Boot 项目后，通常会生成哪些目录，以及每类目录的用途。

## 1. 目标结构

```text
<spring-boot-project-root>/
├─ src/
│  └─ test/
│     ├─ java/
│     │  └─ .../
│     │     └─ moduletest/
│     │        ├─ engine/
│     │        ├─ boot/
│     │        ├─ report/
│     │        ├─ project/
│     │        │  ├─ registry/
│     │        │  ├─ baseline/
│     │        │  ├─ fixture/
│     │        │  ├─ stub/
│     │        │  └─ driver/
│     │        └─ suite/
│     └─ resources/
│        ├─ moduletest/
│        │  ├─ baseline/
│        │  ├─ metadata/
│        │  └─ cases/
│        └─ case-workbench/
└─ doc/
   └─ temp/
      ├─ test-analysis/
      ├─ test-metadata/
      └─ test-reports/
```

## 2. Java 测试基座

`src/test/java/.../moduletest/` 是测试执行和项目接线代码。

- `engine/`：YAML case 执行、步骤处理和断言执行等基础能力。
- `boot/`：模块测试启动、上下文和基础测试类。
- `report/`：结构化报告模型、写盘和运行索引能力。
- `suite/`：装载多个 YAML 文件并暴露 JUnit 执行入口。
- `project/registry/`：登记 operation 和 fixture action，让 YAML 能引用真实入口和准备动作。
- `project/baseline/`：接入系统级测试环境基线初始化。
- `project/fixture/`：项目特有前置准备动作。
- `project/stub/`：外部依赖 stub/fake。
- `project/driver/`：事件、任务、异步入口等非 HTTP 入口适配。

这些目录属于最小闭环核心。首次接入时只应生成支撑首批真实业务基础用例所需的最小内容；只验证 runner 的自检用例不能替代真实业务 operation、fixture、stub/fake 或 driver 接线。

## 3. 测试资源

`src/test/resources/moduletest/` 存放可执行测试资源。

- `cases/`：YAML case，主要用例资产，也是执行事实源。API case 按 `api/<EntryClass>/<entryMethod>/<caseNature>/` 组织；Scenario case 按 `scenario/<businessDomain>/<businessFlow>/<caseNature>/` 组织。
- `baseline/`：系统启动必须存在的测试基线数据。它与具体 case 解耦，不应写进 case `prepare`。
- `metadata/`：operation、fixture、assertion、DTO、enum、case catalog 等元数据。它用于工作台展示、增量生成和结构校验增强，不是最小执行链路的硬依赖。

最小闭环核心是 `cases/` 和必要 `baseline/`。`metadata/` 属于可选增强。

## 4. 工作台

`src/test/resources/case-workbench/` 存放静态 HTML 工作台资源。

它用于浏览 YAML、metadata 和执行报告，帮助人工按目录、接口、场景和运行结果查看资产。工作台是评审辅助入口，不改变 YAML case 的执行事实源。

## 5. 临时文档和报告

`doc/temp/` 存放过程产物，不是长期业务代码。

- `test-analysis/`：分析矩阵和生成前确认项。首次接入通常包括测试接入总览、顶层入口矩阵、场景组织矩阵、API 用例组织矩阵、依赖与基线确认项。
- `test-metadata/`：metadata 生成或一致性检查后的 review report。
- `test-reports/`：真实执行报告、运行索引、单 case 结果和失败分类材料。

`test-analysis/` 是生成前人工评审的核心材料。`test-reports/` 是执行闭环证据。`test-metadata/` 是可选增强产生的临时评审材料。

## 6. 核心与可选边界

最小闭环核心：

- 分析矩阵：`doc/temp/test-analysis/`
- Java 测试基座和项目接线：`src/test/java/.../moduletest/`
- YAML case：`src/test/resources/moduletest/cases/`
- 必要 baseline：`src/test/resources/moduletest/baseline/`
- 真实执行报告：`doc/temp/test-reports/`

可选增强或辅助：

- metadata catalog：`src/test/resources/moduletest/metadata/`
- metadata review：`doc/temp/test-metadata/`
- 静态工作台：`src/test/resources/case-workbench/`

判断一轮接入是否有效时，优先看分析矩阵是否通过人工确认、首批 YAML 是否能映射到真实 operation、必要 baseline 和接线是否齐备、执行报告是否真实生成。metadata 和 workbench 可以提升评审体验，但不应替代这些核心判断。
