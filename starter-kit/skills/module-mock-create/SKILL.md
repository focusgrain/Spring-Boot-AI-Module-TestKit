---
name: module-mock-create
description: 面向任意 SpringBoot 项目，基于分析矩阵生成或增量补充模块测试接入骨架，包括 boot、registry、fixture、stub、driver、baseline 和结构化报告基础能力。用于首次接入，也用于 module-test-analyze 增量发现新 operation、fixture、stub、driver 缺口后的最小接线补充。
---

# module-mock-create

## 1. 目标

本技能为新项目生成模块测试适配层。重点不是堆大量 mock，而是补齐统一 moduletest 框架所需骨架：

1. 测试基座。
2. operation / fixture 注册。
3. baseline 接入。
4. 外部依赖 stub/fake。
5. 事件和任务 driver。
6. 结构化测试报告能力。
7. 多 YAML 文件 suite 支持。

已有 moduletest 项目中，本技能只补 `module-test-analyze` 增量发现的 operation、fixture、stub、driver 或 baseline 缺口，不重建完整测试基座。

## 2. 必读材料

执行前必须先读取：

1. `../module-test-shared/MANDATORY-READING.md`

重点遵守：

1. `specs/standard-framework.md`
2. `specs/case-organization-spec.md`
3. `specs/registry-spec.md`
4. `specs/reporting-spec.md`
5. `framework/package/README.md`

## 3. 输入

优先读取：

1. `doc/temp/test-analysis/01-顶层入口矩阵.md`
2. `doc/temp/test-analysis/02-场景组织矩阵.md`
3. `doc/temp/test-analysis/03-API用例组织矩阵.md`
4. `doc/temp/test-analysis/04-依赖、基线与生成前确认项.md`

首次接入时，如果 `01` 已识别真实顶层入口，必须优先消费首批 P0 API smoke / P0 Scenario 对应的接线目标，生成最小真实业务测试基座。不得在真实入口已识别的情况下只生成通用自检 registry。

如果 `01` 只有入口名、`manual-confirm` 或泛泛描述，缺少 operation、fixture、stub、driver、baseline、DB 断言目标和 suite/report 接线目标，应退回 `module-test-analyze` 补齐 sibling 扫描证据和接线方案，不得自行生成通用自检 registry 来绕过分析缺口。

增量补充时重点读取：

1. `01-顶层入口矩阵.md` 中新增或待补的 operation。
2. `04-依赖、基线与生成前确认项.md` 中新增或待补的 fixture、stub、driver、baseline。
3. P0 Scenario 的 Scenario Implementation Contract 中的 Registry Coverage。
4. 现有 registry / fixture / driver / stub 实现，避免重复注册或覆盖无关代码。

## 4. 产物结构

至少生成：

```text
src/test/java/.../moduletest/
├─ engine/
├─ boot/
├─ report/
├─ project/
│  ├─ registry/
│  ├─ baseline/
│  ├─ fixture/
│  ├─ stub/
│  └─ driver/
└─ suite/
```

以及：

```text
src/test/resources/moduletest/
├─ baseline/
├─ metadata/
└─ cases/
```

## 5. 共享框架规则

优先复用：

1. `framework/package/engine/`
2. `framework/package/boot/`
3. `framework/package/report/`
4. `framework/package/suite/`

不得为单个项目重新发明 runner、report model 或 base test。

## 6. Registry 规则

operation 注册必须：

1. 映射顶层 Feign / Controller / Event driver。
2. 使用稳定 operationId。
3. 保留足够信息供 metadata 反向生成 operation-catalog。
4. 不直接指向内部 AppService / DomainService / Repository。
5. 对复杂业务入口保留足够线索供 metadata 生成 `operationComplexity`、`businessPrerequisites`、`requiredFixtureActions`、`minimumScenarioChain` 和 `allowEmptyPrepare`。

首次 quickstart 的最小真实业务接线必须至少覆盖 1 个已确认真实业务目标：

1. 为目标 API 或 Scenario 注册对应 operation。
2. 为合法业务起点注册必要 fixture action。
3. 为外部依赖提供 stub/fake 或写明真实环境接入方式。
4. 为事件、任务或异步入口提供 driver，或在无法自动接线时写明阻塞证据。
5. 为目标 suite、report 和 workbench 保持可执行、可报告、可浏览。

通用自检 operation 只能验证通用 runner、YAML 装载和 report；它不能替代上述真实业务接线，也不能作为首次 quickstart 的业务基座达标结论。

对 P0 Scenario，必须以 Scenario Implementation Contract 的 Registry Coverage 为接线清单；不能只凭接口名临时生成 registry，也不能漏掉 fixture action、stub、driver 或断言能力。

增量注册必须：

1. 追加或修正目标 operation / fixture / driver / stub。
2. 保留已有无关接线。
3. 避免重复注册相同 operationId 或 actionId。
4. 对无法自动接线的条目回写或报告 `manual-confirm` 原因。

fixture action 注册必须：

1. 只承担前置准备。
2. 不替代正式业务 step。
3. 明确返回值，便于 `saveAs` 后续引用。
4. 覆盖分析矩阵中当前目标 case 所需的合法业务起点，例如钱包、账户、订单、批次、地址、余额、策略、能力、归属关系等项目内业务实体。
5. 对复杂业务 API smoke，必须至少生成或复用一个项目级 fixture action，让 YAML `prepare.actions[]` 能显式准备业务前置并通过 `saveAs` 输出后续 request/断言变量。不得把这些 case 专属业务实体全部写入 baseline 后让 YAML `prepare` 为空。
6. fixture action 可以调用项目仓储、SQL、测试数据构造器或受控 helper 准备合法起点，但不得调用被测顶层 operation 来替代正式业务 step。

## 7. Suite 规则

suite 必须支持多个 YAML 文件。

默认推荐：

1. 直接按目录装载，例如 `loadDynamicTestsFromDirectory("moduletest/cases/api")`。
2. `scenario` suite 同理按 `moduletest/cases/scenario` 装载。
3. 保持 `runSingleCase(Collection<String>, caseId)` 和单文件运行能力可用。

仅在目录扫描能力缺失时，才退回：

1. 使用 `List<String> CASE_FILES`。
2. 调用 `loadDynamicTests(CASE_FILES)`。

如果项目扩展了目录扫描加载器，必须保证与标准过滤参数兼容。

## 8. 报告规则

新项目必须具备结构化报告能力：

1. `report/` 包完整。
2. `BaseModuleCaseTest` 自动写报告。
3. `ModuleTestRunReportManager` 自动维护 `workbench-index.js`。
4. 项目特有诊断信息进入 `diagnostics`。
5. 不把项目业务字段硬编码进共享 report model。

## 9. Baseline 规则

系统启动必须存在的数据应进入 baseline，不进入 case `prepare`。

baseline 初始化必须：

1. 可配置开关。
2. 幂等。
3. 可审计。
4. 与业务 case 解耦。

业务 case 专属前置不得进入 baseline：

1. 为单个 case 准备的钱包、账户、订单、批次、地址、余额、归属关系、策略快照等，应由 fixture action 准备。
2. baseline SQL 不得为了让某条 API smoke 跑通而直接插入业务起点并隐藏在 YAML 之外。
3. 如果现有分析矩阵把业务前置实体列在 baseline 中，应先回到 `module-test-analyze` 或在本技能中修正为 fixture action，再生成 YAML。

## 10. 禁止事项

1. 禁止省略结构化报告能力。
2. 禁止把系统 baseline 初始化写进 YAML prepare。
3. 禁止让 operation 指向内部 service/repository。
4. 禁止把项目特有诊断字段写进共享 report model 顶层。
5. 禁止生成只支持单个大 YAML 文件的 suite。
6. 禁止在增量补充时重建或覆盖已有 registry / fixture / driver / stub 的无关实现。
7. 禁止把复杂业务 API smoke 降级成“空 prepare + 单 API step + baseline 塞满业务数据”的表层用例。
