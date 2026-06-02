# framework/package

这是共享模块测试框架的可复制真源目录。

## 目录职责

- `engine/`：执行器、runtime、模板解析
- `boot/`：base test、baseline、server、stub registry
- `report/`：run/case 报告模型、writer、contributor、manager
- `suite/`：标准 suite 模板

## 使用规则

1. 新项目优先复用本目录，不从零设计
2. 结构化报告能力必须从这里复制
3. 项目特有诊断通过 `ModuleTestReportContributor` 扩展
4. 项目特有业务概念不得直接修改共享 report model 顶层字段
5. 本目录下带生成期占位符的 Java 文件必须先替换 `${basePackage}` 等变量再进入项目编译
6. `__stubRegistry` 是历史兼容的运行期内部变量键，不属于生成期占位符；新模板不要新增 `__UPPER_SNAKE__` 占位符
