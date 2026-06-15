# 静态工作台规范

## 1. 输出位置

每个模块测试工程必须复制共享静态工作台：

```text
../module-test-shared/workbench/
```

到目标模块：

```text
src/test/resources/case-workbench/
```

同时必须生成：

```text
src/test/resources/case-workbench/workbench-manifest.json
```

工作台还包含可选数据桥：

```text
src/test/resources/case-workbench/workbench-data.js
```

报告框架在写入测试报告时自动刷新该文件，使用户直接双击 `index.html` 时也能加载用例和 metadata。

## 2. Manifest 规则

`workbench-manifest.json` 只保存项目元信息和默认报告索引位置，不再作为标准 case / metadata 文件列表的事实源。

不要与 `src/test/resources/moduletest/metadata/project-manifest.json` 混淆：

1. `workbench-manifest.json` 服务静态工作台入口。
2. `project-manifest.json` 服务 metadata 描述。
3. 二者名字相近，但目录、职责和消费方都不同。

示例：

```json
{
  "projectName": "demo-domain",
  "moduleName": "demo-start",
  "files": [],
  "reportIndex": "../../../../doc/temp/test-reports/workbench-index.js"
}
```

规则：

1. `files` 只用于兼容非标准补充文件。
2. 标准 YAML case 和 metadata JSON 不需要手工写入 `files`。
3. 默认 `reportIndex` 使用 `workbench-index.js`，不再使用 `workbench-index.json`。

## 3. 数据桥扫描范围

报告框架刷新 `workbench-data.js` 时必须扫描：

```text
src/test/resources/moduletest/cases/**/*.yaml
src/test/resources/moduletest/cases/**/*.yml
src/test/resources/moduletest/metadata/**/*.json
src/test/resources/moduletest/metadata/**/*.yaml
src/test/resources/moduletest/metadata/**/*.yml
```

生成行为：

1. 在更新 report index 后自动生成。
2. report index 使用同一把跨进程文件锁。
3. 读取 manifest 中的兼容 `files`，并与扫描结果去重。
4. 可选文件缺失时跳过，不阻塞工作台打开。

## 4. 报告落盘稳健性

这是共享工作台必须具备的跨平台能力。

1. 写 `workbench-data.js`、`workbench-index.js`、`run-summary.js` 等 JS 数据文件时，先写临时文件，再替换正式文件。
2. 临时文件必须使用“每次唯一文件名”，不能长期复用固定 `*.tmp` 文件名。
3. 替换失败时要支持重试，并兼容 Windows 下文件句柄释放慢、索引器占用、浏览器映射文件未及时释放等情况。
4. 临时文件清理失败不应把已成功执行的业务 case 误判为失败；可以延后清理。

## 5. Case Catalog

推荐生成：

```text
src/test/resources/moduletest/metadata/case-catalog.json
```

它是从 YAML case 和 metadata 派生出的展示索引，不是执行事实源。

最小结构：

```json
{
  "version": "1.0.0",
  "cases": [
    {
      "caseId": "API-resource-create-success-001",
      "title": "资源创建成功",
      "type": "api",
      "caseNature": "success",
      "priority": "P0",
      "filePath": "src/test/resources/moduletest/cases/api/ResourceClient/create/success/resource-create-success.yaml",
      "entryClass": "ResourceClient",
      "entryMethod": "create",
      "entryOperation": "resource.create",
      "primaryOperation": "resource.create",
      "coveredOperations": ["resource.create"],
      "businessDomain": "resource",
      "businessFlow": "create"
    }
  ]
}
```

工作台优先使用 `case-catalog.json` 构建导航视图。缺失 catalog 时，必须从 YAML 字段、tag、operation 和文件路径推导降级视图。

## 6. 工作台视图

工作台必须支持四类视图：

1. 目录视图：按真实文件路径浏览。
2. 接口视图：按 `entryClass -> entryMethod -> caseNature -> case` 浏览。
3. 场景视图：按 `businessDomain -> businessFlow -> caseNature -> case` 浏览。
4. 运行结果视图：展示历史 run / case report，并能按 `caseId` 回到用例详情。

运行结果视图必须清楚区分“最新 run”和“历史 run”：

1. 不得删除历史 run / case report 能力，历史记录仍用于回放和排查。
2. 默认列表应按执行时间倒序展示，并突出最新 run。
3. 汇总区应展示最新 run 的 `totalCases` 或可推导的 case detail 数量，避免把跨 run 累积 case report 数误读为当前 suite 范围。
4. 按 `caseId` 聚合的历史列表必须标明每条记录所属 `runId`，并标识最新 run / 历史。

筛选条件应包含：

1. `type`
2. `priority`
3. `tag`
4. `caseNature`
5. `operation`
6. `scenarioVariant`
7. `entryClass`
8. `entryMethod`
9. `businessDomain`
10. `businessFlow`

## 7. 报告索引

报告框架必须维护：

```text
doc/temp/test-reports/workbench-index.js
```

该文件为脚本包装格式，给 `window.MODULE_TEST_WORKBENCH_REPORT_INDEX` 赋值，至少包含：

1. `generatedAt`
2. `reportRoot`
3. `files`

规则：

1. 每次写入 run 文件时自动更新。
2. 使用 JVM 锁和 `workbench-index.lock` 文件锁。
3. 在锁内重新读取旧索引。
4. 仅保留仍然存在的旧报告路径。
5. 当前 run 的 summary、environment 和 case detail 追加并去重。
6. 使用临时文件写入，再替换正式文件。

报告详情文件必须是 JS wrapper，向 `window.MODULE_TEST_WORKBENCH_REPORTS` 追加 `{ path, kind, data }`。

## 8. DB 断言展示

DB assertion 报告应包含：

1. `querySql`
2. 执行该 SQL 时的脱敏 `queryResult`

工作台按 `table + whereClause` 聚合 DB assertion，并在同一查询块下展示 SQL 和查询结果。
