# baseline templates

本目录提供测试环境 baseline 初始化的最小模板。

使用方式：

1. 复制 `framework/package/boot/ModuleTestBaselineInitializer.java.tpl` 到项目 `src/test/java/.../moduletest/boot/ModuleTestBaselineInitializer.java`。
2. 在项目测试配置类中注册该 initializer bean，并提供项目自己的 `ModuleTestBaselineExecutor`。
3. 复制 `001-baseline-sample.sql.tpl` 到 `src/test/resources/moduletest/baseline/`，并替换为用户确认过的真实系统预置 SQL。
4. 复制 `application-moduletest-baseline.properties.tpl` 中需要的配置项到 `src/test/resources/application-moduletest.properties`。

注意：

1. baseline SQL 只放系统级稳定预置数据。
2. case 级和场景级数据仍放在 YAML `prepare.actions[]` 或 `project.seed.*`。
3. 未发现预置 SQL 时，必须向用户确认是否确实无需 baseline。
4. 用户确认需要但仓库没有 SQL 时，必须等待用户提供脚本路径或初始化方式。
5. 模板中的 `${schema}` 是生成期占位符；复制到项目后必须替换为项目确认过的测试环境命名空间，或由项目初始化脚本自行处理。
