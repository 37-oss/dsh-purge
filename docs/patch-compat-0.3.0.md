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

## 验收

```sh
DSH_HOME=<tmp home> DSH_BASE=<aiBase> node bin/dsh-purge.js --apply
node bin/dsh-purge.js --status | grep "补丁 "   # 67/86 已清洗, 0 待清洗
node scripts/patch-compat.mjs <aiBase>          # {"pattern_found":62,"applied":4,"missing_file":12,"optional":8}
npm test                                        # 16/16 pass
```

revert 已在 0.3.0-rc.4 副本上单宿主验证（`core.revertAll(aiBase)`，回滚后无 `[dsh-purge]` 标记）。

## 未完成 / 下一步

- **desktop（0.3.0-rc.4 安装包）**：已下载 `dsh-latest-windows-x64.exe`（文件版本 0.3.0-rc.4），尚未解包核对 `desktop-shell` 相关补丁（#45 #46 #82 #83 #84）。当前 `desktop-shell` 映射仍指向本机 0.2.0-rc.2 桌面。
- **WSL**：WSL 无外网，直接把 `dsh-030` 拷进 `~/dsh-030` 用 `node node_modules/@deepseek-ai/dsh/lib/bin.js --version` 跑通（输出 0.3.0-rc.4）；完整 `dsh web` 启动与插件加载未测。
