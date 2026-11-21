import type { Database } from './graph/types'
import { bindCoreDatabase } from './database-port'
import type { CoreDatabase } from './database-port'
import { closeCheckpointStore, openCheckpointStore } from './graph/saver'
import { registerBuiltinTools } from './tools'

/**
 * core 启动所需的全部外部依赖。
 *
 * core 不开库、也不认识 better-sqlite3：连接与仓储都由 main 打开后交过来，
 * 这里只负责把它们接到 core 内部的各个部件上。
 */
export interface CoreDeps {
  /** 数据库连接：checkpoint 表挂在同一个连接上 */
  database: Database
  /** 侧边栏仓储：core 只用它改对话标题 */
  repository: CoreDatabase
}

/**
 * 初始化 core。
 *
 * **这是 core 唯一的启动入口。** main 开完库只需要调这一次：
 * 不用知道 core 内部要绑数据库端口、要开 checkpointer、要注册内置工具，
 * 也不用知道这三件事的先后顺序。core 的初始化细节一律留在 core 内部。
 */
export function initCore(deps: CoreDeps): void {
  // 数据库端口：core 只拿到「改对话标题」这一件事
  bindCoreDatabase(deps.repository)
  // checkpoint 存储：对话消息的唯一权威存储，必须接在同一个连接上
  openCheckpointStore(deps.database)
  // 内置工具
  registerBuiltinTools()
}

/**
 * 释放 core 持有的引用。
 *
 * **不关连接**：连接归 main（`closeDatabase`），这里只把 core 内部的引用置空，
 * 避免重复 close 同一个连接。
 */
export function disposeCore(): void {
  closeCheckpointStore()
}
