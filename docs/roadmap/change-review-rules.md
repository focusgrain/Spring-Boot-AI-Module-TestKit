# 技能库修复铁律与审核清单

## 1. 铁律

在修复、清理、开源化整理、模板调整、规范补全和示例维护过程中，必须严格保持原有技能库能力。

除非用户明确要求变更能力，否则禁止因为“优化”“统一”“中性化”“开源化”“更易读”“更规范”等理由改变：

1. 原有技能语义。
2. 原有组织结构。
3. 原有限制条件。
4. 原有模板表达。
5. 原有示例表达。
6. 原有输入输出路径。
7. 原有执行顺序。
8. 原有禁止事项。
9. 原有 case、metadata、report、workbench 契约。

修复只能修正明确问题，不能借修复引入新语义。

## 2. 允许修改的情况

只有以下情况可以修改：

1. 修复明确乱码，且不得改变原意。
2. 修复明显错别字，且不得改变约束强度。
3. 修复破损路径，且不得改变目录契约。
4. 修复明显不可解析的 JSON/YAML，且不得改变字段语义。
5. 修复明显不可编译的模板片段，且不得改变调用链、类职责和接口边界。
6. 增加说明性文档，但不得覆盖或改写原规则。
7. 增加审核清单、风险说明或待确认项。

不确定是否改变语义时，必须先停下来标记为“待人工确认”，不得自行裁决。

## 3. 禁止修改的情况

禁止以下行为：

1. 为了中性化而移除既有示例目录。
2. 为了统一占位符而改写模板表达。
3. 为了更好读而重排技能章节导致执行顺序变化。
4. 为了开源化而删除限制条件或弱化禁止事项。
5. 为了跑通而改弱断言。
6. 为了减少私有语义而改变 case 示例业务含义。
7. 为了规范化而改变 YAML、metadata、report 或 workbench 字段契约。
8. 在没有原始基线 diff 的情况下做大范围重写。

## 4. 修改前检查

每次修改前必须确认：

1. 本次修改目标是什么明确问题。
2. 修改范围是否最小。
3. 是否触碰技能、模板、spec、framework、examples。
4. 是否可能改变能力、流程、路径或契约。
5. 是否有可对照的原始基线或备份。
6. 是否能通过 diff 审核。

如果不能回答这些问题，先不要修改。

## 5. 修改后审核

每次修改后至少检查：

1. 是否只改了预期文件。
2. 是否保留原目录结构。
3. 是否保留原字段名称。
4. 是否保留原模板变量。
5. 是否保留原技能输入输出。
6. 是否保留原执行阶段。
7. 是否保留原禁止事项和约束强度。
8. 是否没有把示例语义提升为共享默认依赖。
9. 是否没有把共享规范改成某个项目专用规范。
10. 是否没有为了可读性新增未经确认的规则。

## 6. 子 Agent 任务必须附带的约束

后续启动任何子 Agent 处理本项目时，任务说明必须包含以下约束：

```text
铁律：本任务只能修复明确问题，必须严格保持原有技能和模板示例表达。
禁止因为优化、统一、中性化、开源化、更易读或更规范而改变原有语义、组织结构、限制条件、模板表达、示例表达、输入输出路径、执行顺序和契约。
不确定是否改变语义时，停止修改并标记为待人工确认。
不要 revert 其他人的修改；如果发现并行改动，必须在自己的写入范围内顺着现状处理。
结束时必须列出修改文件，并说明每个修改是否只属于纠错、补说明或待确认。
```

## 7. 当前待回审重点

上一轮已触碰过以下高风险区域，后续应优先人工回审：

1. `starter-kit/skills/module-test-onboard/SKILL.md`
2. `starter-kit/README.md`
3. `starter-kit/skills/module-test-shared/framework/**`
4. `starter-kit/skills/module-test-shared/templates/**`
5. `starter-kit/skills/module-test-shared/specs/assertion-spec.md`
6. `starter-kit/skills/module-test-shared/specs/baseline-initialization-spec.md`
7. `starter-kit/skills/module-test-shared/specs/registry-spec.md`
8. `starter-kit/skills/module-test-shared/specs/runtime-variable-spec.md`
9. `starter-kit/skills/module-test-shared/examples/README.md`
10. `starter-kit/skills/module-test-shared/examples/reference-usage.md`

回审标准不是“文档是否更好”，而是“是否与原能力完全一致”。
