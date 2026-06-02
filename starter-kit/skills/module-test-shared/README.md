# module-test-shared

静态 workbench 资源位于 `workbench/`。新项目生成模块测试基座时，必须将这些资源复制到 `src/test/resources/case-workbench/`，并基于 `templates/workbench-manifest.json.tpl` 生成 `workbench-manifest.json`。

报告框架会扫描 `src/test/resources/moduletest/cases/` 和 `src/test/resources/moduletest/metadata/`，并在 HTML 同级维护 `workbench-data.js`，使 workbench 即使通过 `file://` 直接打开，也能自动加载 case 和 metadata。

`module-test-shared` 是模块测试技能链的共享约束目录，服务于：

- `module-test-analyze`
- `module-mock-create`
- `module-test-create`
- `module-test-execute`

这里定义的内容分为四类：

1. `specs/`：跨项目通用规范
2. `framework/package/`：标准测试框架真源
3. `templates/`：推荐模板与目录约定
4. `examples/`：参考落地方式

## 通用边界

共享 skill 的默认目标是可复用于任意 Spring Boot 项目，因此：

1. `specs/`、`framework/package/`、`templates/` 只能保留跨项目通用能力，不应绑定任何公司或项目私有依赖。
2. 私有 starter、私有鉴权实现、私有观测 SDK、私有网关或审计接入，必须留在具体项目代码库或项目专用模板中处理。
3. `examples/` 允许出现领域化示例代码和依赖，但它们只用于说明落地方式，不代表共享模板的默认前提。

## 模板占位符约定

共享框架和模板统一使用 `${camelCase}` 表示生成期占位符，例如 `${basePackage}`、`${applicationClass}`、`${moduleName}`。

使用时必须先完成生成期替换，再把文件复制到项目源码或资源目录。禁止在共享模板中混用 `{{basePackage}}`、`__PROJECT_TEST_PACKAGE__` 等旧格式。

生成器应按明确的占位符白名单做精确替换，不要把所有 `${...}` 都当成生成期变量。

保留两类例外：

1. Spring 配置占位符，如 `${spring.datasource.url:}`，属于运行期配置，不是生成期占位符。
2. YAML case 运行期变量，如 `${random.requestId:demo}`，由 `ModuleTestTemplateResolver` 在执行时解析，不参与模板生成。

## 重点新增

当前共享框架已经要求生成并维护**结构化测试报告**。原始报告必须来自真实测试执行，而不是 AI 事后总结。

标准报告根目录：

`<moduleRoot>/doc/temp/test-reports/`

标准结构：

```text
doc/temp/test-reports/
└─ runs/
   └─ <runId>/
      ├─ run-summary.js
      ├─ environment.js
      └─ cases/
         └─ <suite>/
            └─ <caseType>/
               └─ <caseId>.js
```

扩展规则：

- 通用字段进入共享 report model
- 项目特有诊断信息进入 `diagnostics`
- 项目特有采集通过 `ModuleTestReportContributor` 注入

## 阅读顺序

优先阅读：

1. `MANDATORY-READING.md`
2. `specs/standard-framework.md`
3. `specs/reporting-spec.md`
4. 对应技能要求的其他 specs/framework/templates

## 原则

1. 共享框架优先复用 `framework/package/`
2. 新项目不要重复发明执行器、报告模型、suite 骨架
3. 原始测试报告必须自动生成，AI 只负责分析和总结
4. 项目语义不要硬编码进共享骨架，统一走扩展点
