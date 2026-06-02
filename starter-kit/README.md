# Starter Kit

标准可交付技能包目录：

```text
starter-kit/skills/
```

将该目录复制或映射到目标 AI Agent 的技能目录：

```powershell
Copy-Item -Recurse starter-kit\skills <agent-skill-root>\
```

不同 Agent 可以直接消费 `starter-kit/skills/`，也可以按各自的技能加载约定做适配。
该交付包保持 tool-neutral，不绑定 `.cursor`、特定 IDE、特定插件或单一 Agent 产品。
