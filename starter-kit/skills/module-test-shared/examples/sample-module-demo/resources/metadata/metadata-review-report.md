# Metadata 评审报告

## 已确认

- operation 列表来自 `SampleModuleCaseRegistry`。
- fixture action 列表来自 `SampleModuleCaseRegistry`。
- assertion 类型来自 `ModuleTestCaseRunner`。
- case 根目录和 metadata 根目录来自样例目录结构。

## 推断项

- DTO schema 根据样例 case 结构推断。
- enum catalog 根据共享 YAML case 规范推断。

## 需要人工确认

- `SampleOperationPrepareDTO` 和 `SampleOperationCancelDTO` 的字段说明是否与目标项目 DTO 完全一致。
- operation 展示名称是否与目标项目术语一致。
- fixture action 参数说明是否需要更细粒度。

## 缺失项

- 真实 DTO 来源映射。
- 真实 enum 来源映射。
- 更细粒度的可编辑提示。

## 风险

- 当前 metadata 适合样例 workbench 展示，但不应被视为执行前置条件。
- DTO schema 字段说明仍属于推断结果，后续需要与目标项目源码对齐。