# 结构化测试报告规范

## 1. 目标

模块测试执行后，必须自动产出可机器消费的原始测试报告，供：

- 工作台展示
- 历史回放
- 问题复现
- 二次生成 Markdown 总结

原始测试报告必须由测试执行链路自动生成，不能由 AI 事后编造。

## 2. 报告根目录

默认输出：

`<moduleRoot>/doc/temp/test-reports/`

允许通过配置覆盖：

- `moduletest.report.root`
- `moduletest.module.root`
- `<projectPrefix>.moduletest.report.root`（兼容别名）
- `<projectPrefix>.moduletest.module.root`（兼容别名）

其中：

- `moduletest.report.root` 用于直接指定报告根目录
- `moduletest.module.root` 用于在非标准启动方式下显式指定模块根目录，再按标准相对路径推导报告目录

## 3. 标准目录结构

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

其中：

- `<runId>` 必须可回显执行时间
- `<suite>` 使用 suite 显示名或类名
- `<caseType>` 取 `api` / `scenario`
- `<caseId>` 使用 YAML caseId

Report files are JavaScript wrappers, not bare JSON files. This lets the
static workbench load reports with `<script>` from a double-clicked `file://`
HTML page. Machine consumers can extract the JSON payload from the wrapper.

```js
window.MODULE_TEST_WORKBENCH_REPORTS = window.MODULE_TEST_WORKBENCH_REPORTS || [];
window.MODULE_TEST_WORKBENCH_REPORTS.push({
  "path": "runs/<runId>/cases/<suite>/<caseType>/<caseId>.js",
  "kind": "case-detail",
  "data": {}
});
```

Report index format:

```js
window.MODULE_TEST_WORKBENCH_REPORT_INDEX = {
  "generatedAt": "...",
  "reportRoot": "...",
  "files": []
};
```

Report index 保留历史 run 是预期行为；`files` 可以包含多个 run 的 summary、environment 和 case detail。消费端不得把 `files` 中跨 run 的 case detail 总数解释为最新 suite 的执行范围。当前执行范围必须以最新 `run-summary.js` 的 `totalCases` / `caseResults` 为准；当缺少 summary 时，才可退化为同一 `runId` 下已加载的 case detail 数量。


## 4. 报告模型最小要求

### 4.1 run-summary.js

至少包含：

- `runId`
- `module`
- `suiteName`
- `caseFile`
- `startedAt`
- `finishedAt`
- `durationMs`
- `status`
- `totalCases`
- `passedCases`
- `failedCases`
- `caseResults`

### 4.2 environment.js

至少包含：

- `module`
- `suiteName`
- `caseFile`
- `reportRoot`
- `generatedAt`
- `activeProfiles`
- `reportStructure`

项目特有环境信息可追加，但不得覆盖通用字段。

默认报告不得暴露本机用户名、主机名或完整本地路径；`reportRoot` 可以只写入报告目录名。只有在本地诊断明确需要时，才允许通过 `moduletest.report.exposeEnvironmentDetails=true` 暴露完整环境明细。

### 4.3 case detail js

至少包含：

- `caseId`
- `title`
- `type`
- `priority`
- `tags`
- `status`
- `stage`
- `startedAt`
- `finishedAt`
- `durationMs`
- `caseFile`
- `caseFingerprint`
- `prepareActions`
- `steps`
- `finalAssertions`
- `runtimeSnapshot`
- `runtimeSummary`
- `stubInvocations`
- `diagnostics`
- `error`

## 5. diagnostics 扩展槽

`diagnostics` 是项目层扩展诊断槽位，用于承载项目特定信息，例如：

- fake 调用轨迹
- 消息采集结果
- 审批实例号
- 额外链路诊断

共享层只定义 `diagnostics` 容器，不定义项目特定键名。

## 6. 扩展点

项目层通过 `ModuleTestReportContributor` 扩展报告，允许：

1. reset case state
2. contribute environment
3. contribute case

项目层不得绕开共享 writer 自行写独立报告结构。

## 7. Markdown 报告关系

`module-test-execute` 可以继续生成：

- 执行进展 Markdown
- 问题清单 Markdown

但这些 Markdown 必须建立在结构化报告之上，不能替代原始报告。

## 8. 业务 Bug 台账

业务 Bug 台账是人工可审查的增量归档，不是原始结构化报告，也不替代 `runs/<runId>/`。

默认使用单文件：

```text
doc/temp/test-reports/business-bug-tracker.md
```

模块规模较大时，可以按固定子模块拆分：

```text
doc/temp/test-reports/business-bugs/<submodule>.md
```

登记前置条件：

1. 必须存在真实执行结果和可追溯 `runId`。
2. 必须已经排除结构、环境、baseline、适配层、fixture、stub、case 和 assertion 问题。
3. 必须能基于结构化报告、失败堆栈、业务断言和源码判断为业务代码 Bug。

禁止登记：

1. 测试用例写错。
2. 断言不合理。
3. fixture、stub 或 baseline 缺陷。
4. 本地环境或外部依赖不可用。
5. 尚未确认是否为业务代码问题的失败。

每条记录至少包含：

| 字段 | 说明 |
| --- | --- |
| `bugId` | 稳定编号，建议 `BUG-<DOMAIN>-NNN` |
| `发现日期` | 首次确认日期 |
| `来源 runId` | 发现问题的执行批次 |
| `关联 caseId` | 触发问题的用例 |
| `业务域/子模块` | 业务归属 |
| `问题现象` | 用户可理解的失败表现 |
| `判定依据` | 为什么认定为业务代码 Bug |
| `影响范围` | 影响的业务规则、流程或数据 |
| `状态` | `open / fixed / verified / deferred / accepted-risk / not-reproducible` |
| `处理方式` | `code-fix / config-fix / data-fix / workaround / defer / accept-risk` |
| `修复/规避说明` | 修复、规避或暂缓原因 |
| `关联提交或文件` | commit、PR 或关键文件 |
| `复测 runId` | 修复后复测执行批次，可为空 |
| `reviewNotes` | 用户沟通或人工审查备注 |

同一业务 Bug 重复出现时，只更新已有记录的状态、复测信息和说明，不新增重复条目。
