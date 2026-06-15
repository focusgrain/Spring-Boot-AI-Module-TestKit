# examples

本目录用于放置“项目如何在共享标准框架上落地”的完整样例。

## 当前样例

- `sample-module-demo/`
  样例域模块测试样例，用于观察项目适配层、suite 和 case 的完整落地方式。

## 使用原则

1. 示例不是共享实现真源。
2. 共享 `engine/boot/suite` 实现仍应来自 `framework/package/`。
3. `examples/` 重点展示：
   - 项目适配层如何组织
   - suite 如何接线
   - case 如何落位
4. 不要直接把示例中的样例域命名原样复制到新项目。
5. 示例中的领域类名、依赖、表名、operation id 和 fixture action id 只用于参考，不得视为共享模板默认值。