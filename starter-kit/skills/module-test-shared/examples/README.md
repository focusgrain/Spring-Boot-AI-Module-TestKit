# examples

本目录用于放置“项目如何在共享标准框架上落地”的完整样例。

## 当前样例

- `asset-module-demo/`
  资产域模块测试样例，用于观察项目适配层、suite 和 case 的完整落地方式。

## 使用原则

1. 示例不是第二份通用代码真源。
2. 通用 `engine/boot/suite` 以 `framework/package/` 为准。
3. `examples/` 重点用于说明：
   - 项目适配层如何组织
   - suite 如何接线
   - case 如何落地
4. 不要直接把示例中的业务命名原样复制到新项目。
5. 示例中的领域类名、依赖、表名、operation id 和 fixture action id 只代表参考业务，不得反向要求共享模板默认依赖这些内容。
