# templates

本目录提供模块测试推荐模板。

当前重点模板：

- `framework-tree.txt`
- `ProjectRegistry.java.tpl`
- `api-case.yaml`
- `scenario-case.yaml`
- `baseline/`

## 真源说明

`framework/package/` 是共享代码真源。

其中：

1. `framework/package/boot/BaseModuleCaseTest.java.tpl` 才是启动基座模板真源。
2. `templates/` 主要放目录模板、YAML 模板、catalog 模板和说明性文件。
3. 当 `templates/` 与 `framework/package/` 出现重复职责时，以 `framework/package/` 为准。

## 占位符

生成期占位符统一使用 `${camelCase}`。旧格式 `__UPPER_SNAKE__` 和 `{{mustacheName}}` 不再用于共享模板。
生成器必须按占位符白名单精确替换，避免误替换 Spring 配置占位符或 YAML 执行期变量。

注意区分：

- `${basePackage}`、`${projectName}`：生成期替换。
- `${random.requestId:demo}`：YAML case 执行期变量，保留原样。

## 新要求

模板必须体现结构化测试报告能力，尤其是：

1. `BaseModuleCaseTest` 自动写报告
2. 报告输出目录约定
3. `moduletest.report.root` 配置支持
4. 项目级 `ModuleTestReportContributor` 扩展点

Scenario YAML 模板只能作为 Scenario Implementation Contract 的落地骨架。生成器必须先从 `specs/case-organization-spec.md` 定义的 Prepare Contract、Step Contract 和 Final Assertion Contract 填充模板，不得直接保留占位符或把模板退化为单 operation smoke。
