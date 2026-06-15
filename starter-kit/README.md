# Starter Kit

标准可交付技能包目录：

```text
starter-kit/skills/
```

将该目录下的技能目录复制或映射到目标 AI Agent 实际加载技能目录的根目录 `<agent-skill-root>`：

```powershell
Copy-Item -Recurse starter-kit\skills\* <agent-skill-root>\
```

复制后应得到 `<agent-skill-root>/module-test-analyze`、`<agent-skill-root>/module-test-shared` 等 sibling 技能目录，而不是 `<agent-skill-root>/skills/module-test-*`；除非该 Agent 的加载根本身就是其父目录。

完整复制 `starter-kit/` 时，还可以使用可选工具目录：

```text
starter-kit/tools/
```

`tools/` 只做 doctor 和 validator 辅助检查，不替代技能规范，也不会自动修改目标项目。

可选命令：

```powershell
starter-kit\tools\doctor.ps1 -Target <project-root>
starter-kit\tools\validate.ps1 -Target <project-root>
```

不同 Agent 可以直接消费 `starter-kit/skills/`，也可以按各自的技能加载约定做适配。
该交付包保持 tool-neutral，不绑定 `.cursor`、特定 IDE、特定插件或单一 Agent 产品。
