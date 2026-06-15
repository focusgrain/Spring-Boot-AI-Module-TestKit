# 新项目生成校验清单

## 0. 通用边界

- [ ] shared skill / shared template 未写入项目私有依赖名、私有类名、私有 starter 名称
- [ ] shared 规范未要求接入某个特定公司的鉴权、观测、网关、审计实现
- [ ] 若项目存在私有依赖约束，已留在项目代码库或项目专用模板中处理，而不是写进通用 skill

## 1. 分析阶段

- [ ] 已识别顶层被测入口
- [ ] 已识别至少 1 条 P0 长链路场景
- [ ] 已识别关键接口 smoke
- [ ] 已区分外部依赖与前置数据
- [ ] 已确认 baseline SQL 策略
- [ ] 已输出 `00-测试接入总览.md`
- [ ] 已输出 `01-顶层入口矩阵.md`
- [ ] 已输出 `02-场景组织矩阵.md`
- [ ] 已输出 `03-API用例组织矩阵.md`
- [ ] 已输出 `04-依赖、基线与生成前确认项.md`
- [ ] 已确定首批 case 的目标目录、文件名和 `caseId`
- [ ] `02-场景组织矩阵.md` 已补充场景摘要、业务目标、触发条件、预期结果、风险点
- [ ] `02-场景组织矩阵.md` 已区分 `businessFlow` 和 `scenarioVariant`，未把用例变体、异常原因、幂等分支、输入类型或断言目标拆成顶层场景目录
- [ ] `03-API用例组织矩阵.md` 已补充用例摘要、被测规则、输入变体、预期结果、风险点
- [ ] `01-顶层入口矩阵.md` 已给出 `mockCreateAction`
- [ ] `04-依赖、基线与生成前确认项.md` 已给出 `implementationTarget`
- [ ] 多模块项目已读取目标启动模块的 sibling 模块、接口文档、实现类、Mapper、已有测试和测试配置
- [ ] 若已识别真实顶层入口，已至少形成 1 个真实业务基础 case 的 operation、fixture/stub/driver、baseline、DB 断言目标和人工确认项
- [ ] 对创建、启动、提交、审批、转账、归集、批次、任务等复杂业务 API，已明确合法业务起点由哪些 fixture action 准备，未把 case 专属业务实体写入 baseline

## 1.1 增量分析阶段

- [ ] 已判断工作模式：首次接入、缺口分析、功能影响分析或执行反馈分析
- [ ] 已读取已有 `02/03` 矩阵、YAML、`case-catalog.json` 和 `operation-catalog.json`
- [ ] 已按用户指定范围收窄分析边界，未无边界全量扩散
- [ ] `02/03` 已按 `case-organization-spec.md` 填充增量矩阵字段
- [ ] `是否实现=是` 的条目已核对真实 YAML 路径
- [ ] `是否实现=否` 或 `部分实现` 的条目已给出目标路径、建议 `caseId` 和 `gapType`
- [ ] 只分析 Scenario 时未强行更新 API 矩阵；只分析 API 时未强行更新 Scenario 矩阵
- [ ] 增量 Scenario 缺口已复核 `businessFlow` 粒度，同一业务能力下的正常、失败、边界、幂等和输入变体仍归入同一业务流
- [ ] 未生成 YAML，除非用户明确要求进入用例生成或修复

## 2. 框架阶段

- [ ] 已复用共享 `engine/`
- [ ] 已复用共享 `boot/`
- [ ] 已复用共享 `report/`
- [ ] 已生成 `project/registry/`
- [ ] 已生成或明确跳过 `project/baseline/`
- [ ] 已生成 `project/fixture/`
- [ ] 已生成 `project/stub/`
- [ ] 已生成 `project/driver/`
- [ ] operation 均走顶层入口，不直接指向内部 service / repository
- [ ] suite 支持多 YAML 文件或目录装载，不要求把全部 case 合并成单个大文件
- [ ] 首次 quickstart 若已确认真实业务目标，已生成支撑该目标的最小 operation、fixture/stub/driver、baseline、suite 和 report 接线
- [ ] 已为当前目标 case 的业务前置实体注册或复用项目级 fixture action，且该 action 有明确返回值供 YAML `saveAs` 引用
- [ ] 若只生成通用自检，已明确它只是 runner 自检，不代表真实业务测试基座达标

## 3. 用例阶段

- [ ] 全部 case 使用 YAML
- [ ] 已回读目标 case 涉及的入口、DTO、核心业务代码和关键数据落点
- [ ] 已识别候选 P0 API smoke 和 P0 长链路 scenario
- [ ] 每条 P0 Scenario 已形成 Scenario Implementation Contract：Registry Coverage、Prepare Contract、Step Contract、Final Assertion Contract
- [ ] quickstart 至少生成 1 条真实业务基础 case，优先 P0 API smoke，或用户确认的 P0 长链路 scenario
- [ ] 业务 Oracle 或环境未确认时，未生成强断言业务 YAML，但已保留候选真实业务目标、候选接线方案和人工确认项
- [ ] 只有用户明确只允许通用自检，或本地证据无法支撑任何真实业务入口接线时，才生成基础验证 case，并明确它不代表业务 case 已接入
- [ ] API case 位于 `api/<EntryClass>/<entryMethod>/<success|failure|edge>/`
- [ ] Scenario case 位于 `scenario/<businessDomain>/<businessFlow>/<success|failure|edge>/`
- [ ] Scenario case 的 `businessFlow` 未混入用例变体、异常原因、幂等分支、输入类型或断言目标；这些差异已通过 `caseNature`、`scenarioVariant`、文件名、title、tags 或断言表达
- [ ] case 引用的 `operation / action` 已注册
- [ ] P0 Scenario 的 required operation / fixture action / stub / driver / assertion 能力均已按 Registry Coverage 接线
- [ ] 缺 operation、fixture、stub、driver 或 assertion 能力时，已转交对应技能补齐或报告阻塞
- [ ] prepare 只创建业务合法起点，未替代正式业务 step
- [ ] 复杂业务 API case 的 `prepare.actions[]` 已显式调用 fixture action 准备合法业务起点；若为空，已确认该 API 确实不依赖任何业务前置实体
- [ ] case 专属的钱包、账户、订单、批次、地址、余额、策略、能力或归属关系未被塞进 baseline 来隐藏前置准备
- [ ] steps 走顶层 operation / driver，未绕过真实业务入口
- [ ] steps 顺序、request、capture、step assertions 与 Step Contract 一致
- [ ] assertions / finalAssert 覆盖关键业务结果，且没有无关噪声断言
- [ ] finalAssert 覆盖 Final Assertion Contract 中的最终业务终态，未退化为只断言最后响应 `code=0`
- [ ] baseline 初始化未写入 YAML `prepare`
- [ ] 已生成或明确暂缓 `metadata/case-catalog.json`；metadata 暂缓时不阻塞执行，但必须说明 operation/fixture/case 信息如何被后续 metadata-create 或 validator 追踪
- [ ] 涉及 64 位 ID 的字段已按精度安全方式保存，未经过普通 JS Number 回写

## 3.1 增量用例阶段

- [ ] 只消费矩阵中 `是否实现=否` 或 `是否实现=部分实现` 的条目
- [ ] 优先处理 `建议批次=P0-now`
- [ ] 新建前已检查目标 YAML 路径和 `caseId` 未重复
- [ ] `gapType=missing-assertion` 时优先更新已有 YAML 断言或步骤
- [ ] 生成后已提示刷新 metadata，并回写或建议回写矩阵实现状态

## 4. Metadata 阶段

- [ ] 已生成或明确暂缓 `project-manifest.json`
- [ ] 已生成或明确暂缓 `operation-catalog.json`
- [ ] 已生成或明确暂缓 `fixture-action-catalog.json`
- [ ] 已生成或明确暂缓 `assertion-catalog.json`
- [ ] 已生成或明确暂缓 `enum-catalog.json`
- [ ] 已生成或明确暂缓 `dto-schema/`
- [ ] 已生成或明确暂缓 `case-catalog.json`
- [ ] 待确认项已进入 `metadata-review-report.md`

## 5. 工作台阶段

- [ ] 已复制共享 `case-workbench/` 静态资源
- [ ] `workbench-manifest.json` 使用 `workbench-index.js`
- [ ] `workbench-data.js` 可由报告框架自动刷新
- [ ] 工作台可按目录视图展示
- [ ] 工作台可按接口视图展示
- [ ] 工作台可按场景视图展示
- [ ] 工作台可按运行结果视图展示
- [ ] 缺少 `case-catalog.json` 时具备降级展示能力
- [ ] 报告写入采用跨平台稳健策略，避免 Windows 下固定 `.tmp` 文件锁冲突导致误报失败

## 6. 执行阶段

- [ ] smoke 已可运行
- [ ] 第一条长链路场景已可运行到业务边界
- [ ] 结构化报告已自动生成
- [ ] `run-summary`、`environment`、`case detail` 已落盘
- [ ] Markdown 总结建立在结构化报告基础上
- [ ] 执行前后均完成用例目录结构合规检查
- [ ] 已区分业务代码 Bug 与测试资产问题
- [ ] 仅真实业务代码 Bug 进入 `business-bug-tracker.md`
- [ ] 未确认问题已进入待人工确认项
- [ ] 已存在业务 Bug 只更新状态，不重复登记
- [ ] 修复后已记录复测 runId，或说明暂未复测原因
