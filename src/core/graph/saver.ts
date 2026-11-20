import type { SqliteSaver } from '@langchain/langgraph-checkpoint-sqlite'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'

/**
 * LangGraph 的 checkpointer：对话状态的唯一权威存储。
 *
 * 这个消息体系里「历史」不再是一张消息表，而是图状态快照：
 * 每跑完一个 super-step，LangGraph 就把整份 state（含 messages 数组）写进
 * `checkpoints` / `writes` 两张表。想「回到某一步重新生成」，靠的就是这些快照。
 *
 * 两个依赖都是 `await import()` 动态加载的，不能写成顶层 import：
 * - `better-sqlite3` 是原生模块，只能按 Electron 的 ABI 编译，纯 Node 下加载会直接崩；
 * - core 的其余部分要能脱离 Electron 单独跑（`pnpm test` 走的是纯 Node）。
 * 所以把它们的解析推迟到「真的要打开存储」那一刻。
 *
 * 装完依赖后必须跑 `electron-builder install-app-deps`（postinstall 已包含），
 * 它才会按 Electron 的 ABI 编译；单独 `pnpm rebuild` 编出来的是系统 Node 的 ABI。
 */

/** better-sqlite3 连接里我们只用到 close() */
interface ClosableDb {
  close(): void
}

let db: ClosableDb | null = null
let saver: SqliteSaver | null = null

/** 打开会话状态库并返回 checkpointer。进程内只开一次 */
export async function openCheckpointStore(dbPath: string): Promise<SqliteSaver> {
  if (saver !== null) return saver

  const { default: Database } = await import('better-sqlite3')
  const { SqliteSaver: SqliteSaverImpl } = await import('@langchain/langgraph-checkpoint-sqlite')

  mkdirSync(dirname(dbPath), { recursive: true })
  const instance = new Database(dbPath)
  // WAL：读写不互斥，主进程流式写入时不挡渲染层查询
  instance.pragma('journal_mode = WAL')
  instance.pragma('busy_timeout = 5000')

  db = instance
  saver = new SqliteSaverImpl(instance)
  return saver
}

/** 取 checkpointer。没初始化就抛错，避免拿到半个系统 */
export function getCheckpointStore(): SqliteSaver {
  if (saver === null)
    throw new Error('会话状态库尚未初始化：请先在 main 中调用 openCheckpointStore()')
  return saver
}

export function closeCheckpointStore(): void {
  if (db === null) return
  db.close()
  db = null
  saver = null
}
