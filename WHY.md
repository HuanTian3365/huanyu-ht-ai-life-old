# 项目遗弃原因

- 遗弃日期：2026-12-06
- 测试环境：Windows 11 专业版 10.0.26300（Build 26300）｜Node v24.17.0｜pnpm 11.8.0｜Electron ^44.7.2｜React ^19.3.0｜TypeScript ^5.9.3｜better-sqlite3 12.11.1｜@langchain/langgraph ^1.7.5

## 原目标

做一个独立桌面 AI 角色应用「幻雨」：Electron + React + TypeScript，承载对话、流式输出、工具调用与本地 SQLite 持久化。

## 实验结果

### 可行的部分

- 2026-11-08 `dd1628a init: first init` 起，至 2026-11-23 `0caebf0`（合并 PR #1 `langchain_streamline`）止，共 94 个提交、190 个受版本控制的文件；工作树干净（`git status --short` 无输出）。
- 5 个远程分支保留：`main`、`dev`、`access_langchain`、`langchain_streamline`、`langchain_streamline_bak`；`.git` 随目录整体保留。
- 旧仓库 `docs/` 的内容已并入新仓库 `docs/98-旧体系文档/`，此后只作只读参考：该目录现存 83 份 Markdown，其中 19 份与旧仓库 `docs/` 的 29 份同名；旧仓库另有 10 份（`待实现/` 6 份、`讨论/` 4 份）未按原名保留。

### 不可行的部分

- 旧仓库的提交基线被新仓库取代：新仓库 `ai-personal-agent` 于 2026-11-23 初始化，初始提交 `3f680fb` 与旧仓库 `langchain_streamline` 分支末提交 `4865062` 高度一致——160 个同名文件中 153 个逐字节相同，7 个不同（`.gitignore`、`src/core/agent/loop.ts`、`src/main/ipc/impl/agent.ts`、`src/preload/api/agent.ts`、`MessageBlockReasoning.tsx`、`TurnItem.tsx`、`useTurns.ts`）；旧仓库多出的 30 个文件全部是 `docs/` 与 `AGENTS.md`，新仓库没有新增文件。
- 新仓库在同一基线上继续改造，旧仓库不再接收提交：新仓库第三条提交 `ff12e6a` 为「删除彻底清除V1版本的事件体系以及消息体系,转而使用对话轮概念体系」。同名标识（`hy_message`、`AgentEvent`、`hy_checkpoints`）在当前仓库仍存在，但已是后续重做的新实现；旧的双向转换 `toLangchain` 只在一句注释里被提到「不再有」。
- 旧仓库自 2026-11-23 00:54 之后无任何提交（截至 2026-12-06 核查）。

> **推测（未查证）**：弃用的直接原因是在 LangGraph 迁移完成后整体转向「对话轮」体系，旧仓库的代码与文档不再是开发基线；是否另有仓库层面的原因（历史整理、分支收敛）未查证。

## 替代方案评估

| 方案 | 是否满足原目标 | 说明 |
|---|---|---|
| 在旧仓库上继续改 | 否 | 实际未采用：新仓库承接同一基线继续开发，旧仓库停在合并提交上 |
| 新开仓库、旧仓库归档只读 | 是 | 现采用：代码与 `.git` 整体保留，旧文档并入 `docs/98-旧体系文档/` |
| 直接删除旧仓库 | 否 | 旧实现与旧文档仍有查证价值（新仓库 `docs/98-旧体系文档/README.md` 明确引用它）；未采用 |

## 结论

旧仓库的代码基线已由新仓库 `ai-personal-agent` 承接并继续演进，旧仓库自 2026-11-23 起停止提交；仓库整体归档保留，只作迁移前旧实现与旧文档的只读参考。
