# validators

本目录用于放置 validator 的可执行规则实现。

当前首版先由 `../validate.ps1` 和 `../validate.sh` 实现基础检查：

- YAML case 文件发现。
- `caseId` 重复检查。
- API / scenario 目录布局检查。
- operation catalog 引用检查。
- fixture action catalog 引用检查。
- metadata JSON 解析检查。

后续可以把规则拆分到本目录中，但规则语义必须继续以 `starter-kit/skills/module-test-shared/specs/` 为准，不能形成第二套规范。
