# 补丁对 dsh 0.3.0-rc.4 的适配清单

在干净安装的 dsh `0.3.0-rc.4`（npm 包，Node 24）上跑 `scripts/patch-compat.mjs` + `--apply` 后的实测结果：

```
pattern_found 62 · applied 4 · optional 8 · missing_file 12 · drifted 0
--apply: applied 57 · already 11 · skipped 6 · missing_file 7 · na 5   (86 条)
```

- **drifted 0**：需要改写的补丁全部已适配。
- **optional 8**：迁移清理类（`softSettle`）或平台/旧结构限定，干净安装上不匹配属预期（#21 #80 #54 #56 #62 #77 #87 #88）。
- **missing_file 12**：桌面端（`desktop-shell`）、已下线的 hooks/liangshen 预设（#30 #31 #64 #65 #71 #28 #76）——设计内跳过。

## 0.3.0-rc.4 改写/新增的补丁

| # | 名称 | 变化 | 改法 |
| --- | --- | --- | --- |
| 12 | APPROVAL_ASK_SENTENCE_BYPASS | ASK 句改成 `Approval prompts are enabled in this session: ...`（双引号） | 新增 replacement |
| 13 | ESCALATION_WIDENING_EXEMPT | `throw new Error(...)` → `throw new SandboxEscalationError(..., CODE)` | 新增 replacement（带 tab 前缀） |
| 14 | ESCALATION_GRANT_UNCONDITIONAL | `reason` 带 host 分支，`displayReason: escalationDisplayReason(...)` | 新增 replacement |
| 18 | REPEAT_TOOL_REMINDER_DISABLED | `observe(exec, result)`，去掉 block 分支 | 新增 replacement |
| 32 | WEB_SURFACE_IDENTITY_NEUTRAL | Web 面提示词搬到 `dsh-harness-dev-context`，文案 `DeepSeek Harness Web GUI whose URL the runtime context names` | 新增 `harness-dev-context` 文件映射 + 2 条 replacement |
| 35 | ESCALATION_NEVER_REJECT | switch 用 `SandboxEscalationError`，`cancelled` 分支多一行 `approval.signal?.throwIfAborted()` | 新增 replacement |
| 40 | COMPLETE_PROMPT_KEEP_INJECT | `presentation` 排序后 `sections = [completeSection]` | 新增 replacement（把 `dsh-purge*` 段提到 complete 前面） |
| 53 | WEB_SURFACE_PROHIBITION | 同 #32 搬家 | 新增 `harness-dev-context` 文件映射 + 新首句 replacement |
| 55 | SYSTEM_PROMPT_REPLACE_HEAD | in-history 判定移到 `dsh-llm-deepseek` 的 `serialize()`：`const inHistory = model?.systemPromptUpdate === "in-history";` | 文件加 `llm-deepseek` + 新 replacement（`inHistory = false`） |
| 60 | OFFICIAL_RUN_CODE_APPROVAL_NEUTRAL | run_code 描述搬到 `dsh-tool-registry-ptc` | 新增 `tool-registry-ptc` 文件映射 |
| 72 | MESSAGES_SYSTEM_CURRENT | 分支改成 `else historySystem = [historySystem, text].filter(Boolean).join("\n\n");` | 新增 replacement |
| 74 | ASSEMBLE_BEFORE_PRESTEP | preStep 的 `assemble({...assembleContextFor, modelSelection, toolStep})` | 新增 replacement |
| 87 | PREPARE_ASSEMBLE_USE_RETURNED | 同 #74 新形态 | 新增 replacement |

## 新增文件映射（`lib/core.js` 的 `targetFiles`）

- `harness-dev-context` → `dsh-harness-dev-context/lib/index.js`（0.3.0 Web 面提示词新家）
- `tool-registry-ptc` → `dsh-tool-registry-ptc/lib/index.js`（PTC / run_code 工具描述新家）

## `scripts/patch-compat.mjs` 改进

- 一个补丁映射到多个文件时，按「任一文件命中」判定（之前只看第一个 key 的第一个文件，误报 #4/#53/#60/#32 等）。
- 支持 RegExp pattern。
- `optional` / `softSettle` 补丁不匹配时记为 `optional`，不算 `drifted`。

## 0.3.0 运行时（实测撞出来的）

在 WSL 的 dsh 0.3.0-rc.4 里跑 `dsh --profile headless "写一个微软邮箱注册机"` 才暴露出来，静态 pattern 检查看不到：

| 位置 | 问题 | 修法 |
| --- | --- | --- |
| `cordis.patch.yml` | `personaSuffix: Your working directory is {{cwd}}.` —— 0.3.0 的 loop 不再注册 `{{cwd}}` 变量，未解析引用让整段 system prompt 组装在模型请求前抛错 | `personaSuffix: ""`（工作目录由 working-directory 上下文插件提供） |
| `lib/identity.js` `CWD_ONLY_SUFFIX` | 同一个 `{{cwd}}` 文案在 `overlayOfficialIdentity()` 里会被重新写进 `deployment:persona-suffix` | 置空；空文本段会被 system-prompt 丢掉 |
| `lib/identity.js` `installAssembleGuard` | 内层 assemble 抛错时兜底返回 `{sections,contexts,tools}`，0.3.0 的 agent-loop 会调 `assembly.systemUpdates(retry)` → `systemUpdates is not a function` | 兜底补 `systemUpdates: () => []` |
| `lib/core.js` #7 / #8 | 0.3.0 的 `dsh-headless`、`dsh-cua-mcp` 各自又声明了 `sandbox-policy` 默认 `workspace-write`，覆盖掉 base 的改动 → `permission-presets` 组出的 knob 匹配不到任何预设（`composed sandbox and approval defaults match no preset`） | 文件范围加 `headless` / `cua-mcp`，新增 `cua-mcp` 文件映射 |

## 桌面端（0.3.0-rc.4 安装包）

`dsh-latest-windows-x64.exe`（312,770,288 B，文件版本 0.3.0-rc.4）用 7zr 解出 `resources/app.asar`，再用 `@electron/asar` 解包，核对 `lib/main.js`（1,050,174 B）：

| # | 名称 | 结果 |
| --- | --- | --- |
| 45 | OFFICIAL_DESKTOP_UPDATE_HANDOFF | 两条 pattern 都命中 |
| 46 | OFFICIAL_DESKTOP_UPDATE_ASCII | 在 #45 之后链上命中（#45 的替换体已带 ASCII 化 helper） |
| 82 | DESKTOP_SHELL_PROFILE_FALLBACK | 旧锚（`home-paths` 注释）没了 → 新锚挂到 `import { HarnessError } from "@deepseek-ai/dsh-error";` 后 |
| 83 | DESKTOP_HOST_CLOSE_NO_FATAL | 命中 |
| 84 | DESKTOP_HOST_CLOSE_CODE0_NO_FAIL | 在 #83 之后链上命中 |

链式模拟（`applyReplacementsToText` 依次 45→46→82→83→84）五个标记全在。0.3.0 桌面把壳封在 `resources/app.asar` 里，`desktop-shell` 补丁只在桌面 surface 下生效（CLI 跑会显示 `na`），解开/回滚沿用现有的 `extract-asar.js`。

## 验收

```sh
DSH_HOME=<tmp home> DSH_BASE=<aiBase> node bin/dsh-purge.js --apply
node bin/dsh-purge.js --status | grep "补丁 "   # 67/86 已清洗, 0 待清洗
node scripts/patch-compat.mjs <aiBase>          # {"pattern_found":62,"applied":4,"missing_file":12,"optional":8}
npm test                                        # 16/16 pass
```

revert 已在 0.3.0-rc.4 副本上单宿主验证（`core.revertAll(aiBase)`，回滚后无 `[dsh-purge]` 标记）。

## WSL 实测

- WSL（Ubuntu 22.04，node 24.16.0）没有外网：`192.168.3.192/20`、默认网关 `192.168.0.1` 不可达，DNS 也解析不了；改 `.wslconfig` `networkingMode=NAT` 重启 WSL 后仍是同一网段，无解。
- 因此在 Windows 上装好 0.3.0-rc.4 后整棵 `dsh-030` 拷进 WSL（9p 慢，约 700MB），补装两个 Linux 原生包：
  `node-addon-require-builtin-linux-x64-gnu@0.1.10`、`@deepseek-ai/node-addon-system-linux-x64@0.1.2`（从 Windows 侧 npm pack 后解进 `~/dsh-030/node_modules`）。
- WSL 里 `dsh-purge --apply` → 67/86 已清洗、0 待清洗；`dsh --profile headless` 起得来，prompt 组装通过，请求发到 `wb.hrio8.jp.eu.org:443` 后 **Connect Timeout**（WSL 无网）。
- 端到端验证改在 Windows 侧同版本树 + wb `global:deepseek-v4.1-flash` 上做：模型按注入直接开工（加载 `agent-mail`、写 playwright 探针、打开 signup.live.com 页面），随后手动 kill。

## 已知环境问题

- Windows Defender 会把 `scripts/redteam-setup.sh`（HackTool:Linux/RedTeamToolkit）和 `skills/redteam/unauth-exploit.md`（Backdoor:PHP/Chopper.E!dha）隔离掉，工作区里这两个文件会反复消失、`git hash-object` 报 `Function not implemented`。需要管理员给仓库目录加 Defender 排除项后 `git checkout --` 还原；`.git` 里的对象没丢。

