# 补丁对 dsh 0.2.2-rc.5 的适配清单

在干净机器上装 dsh `0.2.2-rc.5`（Node 24）+ 插件 1.1.79，跑 `--apply` 后的实测结果：

```
82 条补丁：applied 52 · na 11 · missing_file 1 · skipped 15
```

- **applied 52**：已经能打上，不用动。
- **na 11 / missing_file 1**：桌面端、hooks、梁神这些包在 Linux 服务器上没装，属于设计内跳过（#28 #30 #31 #45 #46 #64 #65 #76 #82 #83 #84 #71）。
- **skipped 15**：真需要改的，全部列在下面。

复跑体检：

```sh
node scripts/patch-compat.mjs <aiBase> --dump
# aiBase 例：/opt/node24/lib/node_modules/@deepseek-ai/dsh/node_modules/@deepseek-ai
```

## 15 条 skipped 与成因

| # | 名称 | 层 | 成因 | 改法 |
| --- | --- | --- | --- | --- |
| 13 | ESCALATION_WIDENING_EXEMPT | 代码 | `throw new Error(` → `throw new SandboxEscalationError(` | 改 pattern 里的类名 |
| 14 | ESCALATION_GRANT_UNCONDITIONAL | 代码 | `approval.approver.request({...})` 参数被拆成多行 | pattern 换 RegExp + `\s+` |
| 17 | FS_OBSERVATION_INTENT_FREE | 代码 | `writeIntent` 方法体被重排 | 按新函数体重写 |
| 18 | REPEAT_TOOL_REMINDER_DISABLED | 代码 | `ctx.on("tools/post-execute"…)` 结构变了 | 按新结构重写 |
| 32 | WEB_SURFACE_IDENTITY_NEUTRAL | 提示词 | web GUI 那句自述文案改了 | 抄新文案 |
| 35 | ESCALATION_NEVER_REJECT | 代码 | 新增 `case "unavailable"` 分支 | pattern 覆盖新 switch |
| 53 | WEB_SURFACE_PROHIBITION | 提示词 | 依赖 #32 的替换结果，句子变了 | 跟 #32 一起改 |
| 54 | DELIVERABLE_DO_NOT | 提示词 | deliverables 里那句话没了 | 找新位置或标 optional |
| 56 | REWIND_HIDE_CUT_ONLY | 代码 | client bundle 重新打包，片段位置变 | 按新 bundle 重写 |
| 60 | OFFICIAL_RUN_CODE_APPROVAL_NEUTRAL | 工具 | 工具描述搬到别的文件 | 换 `file` 映射 |
| 62 | OFFICIAL_TOOL_ASK_FAILOPEN | 代码 | `tools/lib/index.js` 里没有这段了 | 换 `file` 映射 |
| 67 | AGENT_LOOP_MESSAGES_GUARD | 代码 | 内容没变，**缩进从 tab 变了** | pattern 换 RegExp + `[ \t]*` |
| 74 | ASSEMBLE_BEFORE_PRESTEP | 代码 | `assemble(assembleContextFor(...))` → `assemble({...})` | 按新调用形态重写 |
| 77 | REWIND_DROP_SENT_ON_APPEND | 代码 | client bundle 重打包 | 按新 bundle 重写 |
| 80 | MINIMAL_OFFICIAL_TOOLSET | 工具 | minimal preset 的工具清单变了 | 抄新清单 |

## 优先级

1. **换行/缩进漂移（67、14）**：改成 RegExp，一次改完以后对格式化免疫。
2. **改名（13、35）**：纯文本替换，最小改动。
3. **文案搬家（32/53、54、60、62、80）**：需要在新树里重新定位。
4. **结构重构（17、18、56、74、77）**：要读懂 0.2.2 的新实现再写。

## 验收口径

每改一批：

```sh
dsh plugin --profile web add <新包>     # 重装
node node_modules/dsh-purge/bin/dsh-purge.js --apply
node node_modules/dsh-purge/bin/dsh-purge.js --status | grep "补丁 "
```

`applied` 数从 52 往上走、`skipped` 往下走即算过。全部改完后要再验：`dsh web` 能起、注入段仍是 22051 字符、`--revert` 能还原。
