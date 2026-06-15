# 快速开始

这篇文档只覆盖最小上手路径：复制技能、让 AI 完成首次接入、人工审核、生成后执行，并查看工作台和报告。

## 1. 复制技能

当前使用复制方式接入。把 `starter-kit/skills` 下的技能目录复制到你的 AI Agent 技能根目录：

```powershell
Copy-Item -Recurse starter-kit\skills\* <agent-skill-root>\
```

```bash
cp -R starter-kit/skills/* <agent-skill-root>/
```

复制后，技能根目录下应能看到这些 sibling 目录：

```text
module-test-onboard/
module-test-analyze/
module-mock-create/
module-test-create/
module-test-metadata-create/
module-test-execute/
module-test-shared/
```

## 2. 可选：先运行 doctor

如果你保留了完整 `starter-kit/`，可以先用 doctor 检查目标 Spring Boot 项目的基础接入条件：

```powershell
starter-kit\tools\doctor.ps1 -Target <spring-boot-project-root>
```

```bash
starter-kit/tools/doctor.sh <spring-boot-project-root>
```

doctor 只做检查和报告，用来提前发现 Java、Maven/Gradle、Spring Boot 启动类、入口候选、测试目录和测试命令等基础问题。

## 3. 给 Agent 的首次接入 prompt

在目标 Spring Boot 项目中，对 Agent 说：

```text
使用 module-test-onboard 为当前 Spring Boot 项目或目标模块接入模块测试。
这是全新项目首次接入，请先分析项目并生成 doc/temp/test-analysis/ 下的分析评审文档。
在我确认前不要生成测试代码或 YAML。
确认后再生成最小测试基座和 1 条真实业务基础用例，并执行验证。
metadata-create 先作为可选增强，不作为最小闭环阻塞条件。
```

如果你已经知道目标模块、优先入口或业务流程，把这些信息追加到 prompt 里。

## 4. 先人工审核，再生成

首次接入的关键审核对象是分析评审文档，而不是最后才看一堆测试代码。

重点看：

- `doc/temp/test-analysis/00-测试接入总览.md`：目标模块、首批范围、风险和后续技能衔接是否正确。
- `doc/temp/test-analysis/01-顶层入口矩阵.md`：是否使用 Feign、Controller、Event driver、Scheduler driver 等顶层入口，而不是内部 service/repository。
- `doc/temp/test-analysis/02-场景组织矩阵.md` 和 `03-API用例组织矩阵.md`：每条 case 是否说清楚测什么、为什么测、预期结果是什么。
- `doc/temp/test-analysis/04-依赖、基线与生成前确认项.md`：baseline、fixture、stub、driver、业务 Oracle 是否需要你确认。

确认后，再让 Agent 继续生成最小基座和 1 条真实业务基础用例。

如果 Agent 只识别到入口，却没有继续分析 operation registry、fixture、stub/fake、driver、baseline、suite 和报告接线，说明分析还没有达到生成基座的要求。此时应要求它继续阅读目标模块、sibling 模块、接口文档、实现类、Mapper、已有测试和测试配置，直到能给出可落地的最小真实业务接线方案。

## 5. 生成后执行

生成完成后，不要马上假定测试可以直接跑。先让 Agent 使用 `module-test-execute` 做执行前检查，并整理需要你提供或确认的测试环境信息。

不同项目依赖不同，常见需要准备：

- 测试数据库连接信息，以及已经初始化好的系统级 baseline / 预置 SQL。
- Redis、MQ、对象存储、搜索引擎等测试环境地址或替代 stub/fake 策略。
- Spring test profile、`application-*.properties` / `application-*.yml`、环境变量和启动参数。
- 可执行测试命令，例如 Maven / Gradle 命令、指定 suite 或指定 case 的执行方式。
- 外部依赖哪些可以复用开发环境，哪些必须单独提供测试环境或 fake 实现。

Agent 会根据源码、配置、已有测试和分析文档判断哪些信息可以从项目中读取，哪些必须由你提供。无法确认的内容应写入 `doc/temp/test-analysis/04-依赖、基线与生成前确认项.md` 或执行总结，不要用猜测配置强行执行。

环境确认后，让 Agent 使用 `module-test-execute` 执行刚生成的真实业务基础用例。执行成功时，应看到结构化报告输出到：

```text
doc/temp/test-reports/runs/<runId>/
```

如果执行失败，让 Agent 按结构、环境、baseline、适配层、fixture/stub、case/assertion、业务代码问题分类，不要直接把失败都当成业务 Bug。

## 6. 可选：运行 validator

生成 YAML、metadata 或工作台索引后，可以运行 validator 做一致性检查：

```powershell
starter-kit\tools\validate.ps1 -Target <spring-boot-project-root>
```

```bash
starter-kit/tools/validate.sh <spring-boot-project-root>
```

Bash 版需要可用的 `python3` 或 `python`。Windows 用户优先使用 PowerShell 版；只有在 Bash / WSL 环境可用时再使用 `.sh`。

validator 检查 YAML 是否存在、`caseId` 是否重复、目录结构是否大体符合规范、metadata JSON 是否可解析。metadata catalog 存在时，会校验 operation/action 引用是否能解析；catalog 缺失时只输出 warning，不把 metadata 变成最小闭环硬依赖。对 P0 长链路 Scenario，还会检查 YAML 是否有 `scenarioVariant`、关键 DB 断言，并与 `doc/temp/test-analysis/02-场景组织矩阵.md` 中的 `scenarioContract` 对齐。

如果 P0 Scenario 缺少分析矩阵、`scenarioContract.status=ready`、`prepareActions`、`stepDbAsserts`、`finalDbAsserts` 或 `sourceEvidence`，应回到 `module-test-analyze` 补齐分析结论，不能直接改弱 YAML 绕过检查。

## 7. 查看 workbench 和 report

先至少跑过一遍测试用例，让 `doc/temp/test-reports/` 下产生真实报告。然后打开静态工作台查看用例和报告。

工作台资源会随生成资产进入目标项目，通常入口是：

```text
src/test/resources/case-workbench/index.html
```

用 Chrome / Edge 直接双击 `index.html` 打开即可。打开后，根据页面按钮选择或导入目标项目目录、用例目录或报告目录。

Workbench 内置检查只做基础 YAML 结构提示，不能替代 `starter-kit/tools/validate.*`。发布、接入验收和 P0 长链路 Scenario 闭环检查，以 validator 和人工评审为准。

报告通常在：

```text
doc/temp/test-reports/
```

如果报告视图没有数据，先确认是否已经真实执行过用例，并且 `doc/temp/test-reports/runs/<runId>/` 与 `doc/temp/test-reports/workbench-index.js` 已生成。

metadata-create 可以补充 operation、fixture、assertion、DTO、enum、case catalog 等信息，让工作台展示更完整。它是可选旁路增强，不是最小闭环的阻塞条件；没有 metadata 时，也应先保证分析、基座、真实业务基础用例和执行报告能跑通。

通用自检用例只能验证 runner、YAML 装载和报告能力。它可以作为临时排障手段，但不能替代真实业务基础用例，也不能作为首次接入达标结论。
