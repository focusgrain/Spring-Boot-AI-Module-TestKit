# 参考使用方式

面对一个新项目时，推荐顺序：

1. 先读取 `specs/standard-framework.md`
2. 再读取 `specs/yaml-case-spec.md`
3. 再读取 `specs/generation-checklist.md`
4. 先完成 `00-04` 五份分析文档，尤其是 `02-场景组织矩阵.md` 和 `03-API用例组织矩阵.md`
5. 参考 `templates/framework-tree.txt`
6. 先落 1 条 `api-case.yaml`
7. 再落 1 条 `scenario-case.yaml`

分析文档阶段不要只给目录和路径，至少要让后续 AI 和人工评审都能回答：

1. 这条 case 在测什么
2. 为什么要测
3. 成功标准是什么
4. 它后续应落到哪个 YAML 路径和哪个基座实现目标

不要一开始就：

1. 重写 engine
2. 铺满大量接口 case
3. 把主数据写死在 Java 测试中

示例边界：

1. `examples/asset-module-demo/` 只用于观察项目适配层、suite 和 case 的落地方式。
2. 新项目必须从 `framework/package/` 和 `templates/` 生成自己的通用骨架，不能把示例域命名作为默认依赖。
