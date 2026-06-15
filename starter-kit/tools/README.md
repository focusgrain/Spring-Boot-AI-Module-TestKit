# starter-kit tools

本目录放置随 `starter-kit` 一起交付的可选工具。

工具只做检查和报告，不替代技能规范，不自动修改目标项目。

## doctor

检查目标 Spring Boot 项目是否具备模块测试接入基础条件。

```powershell
starter-kit\tools\doctor.ps1 -Target <project-root>
```

```bash
starter-kit/tools/doctor.sh <project-root>
```

检查范围：

- Java 是否可用。
- Maven / Gradle 或 wrapper 是否存在。
- 是否能发现 Spring Boot 启动类。
- 是否能发现 Controller / Feign / event consumer / scheduled task 候选。
- 测试目录是否存在。
- 是否能推断基本测试命令。

当目标目录位于 Maven 多模块项目内时，doctor 会同时扫描父 POM 中声明的 sibling modules，用于发现启动模块之外的 Feign / Controller / event / scheduled 候选入口。构建工具和测试命令仍以传入的 target 目录为准。

## validate

检查目标项目已生成的 moduletest 资产是否满足基础结构约束。

```powershell
starter-kit\tools\validate.ps1 -Target <project-root>
```

```bash
starter-kit/tools/validate.sh <project-root>
```

检查范围：

- YAML case 文件是否存在。
- `caseId` 是否重复。
- API / scenario 目录是否大体符合规范。
- metadata operation catalog 存在时，YAML 引用的 `operation` 是否能在 catalog 中找到。
- metadata fixture action catalog 存在时，YAML 引用的 `prepare.actions[].action` 是否能在 catalog 中找到。
- metadata JSON 是否可解析。
- P0 Scenario 是否有 `scenarioVariant` 和关键 DB 断言。
- P0 Scenario 是否覆盖分析矩阵中的 `scenarioContract`、`prepareActions`、`stepDbAsserts`、`finalDbAsserts` 和 `sourceEvidence`。

metadata catalog 缺失时，validator 只输出 warning；它不会把 `metadata-create` 变成最小闭环硬依赖。

validator 只是技能闸口的自动化辅助。发现问题后，应回到对应技能修复，而不是绕过规范。

PowerShell 版本使用系统 PowerShell JSON 解析能力。bash 版本需要 `python3` 或 `python` 用于 JSON catalog 解析。
