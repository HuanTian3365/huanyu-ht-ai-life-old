/**
 * core 需要数据库做的那点事。
 *
 * core 不拥有连接、也不认识 better-sqlite3：main 开库后把实现绑进来，
 * core 只负责调用。
 *
 * 接口故意只开一个方法。core 除了改对话标题，不该碰业务表——侧边栏的
 * workspace / group / conversation 增删查全是 main 的事。
 */
export interface CoreDatabase {
  /** 更新对话标题 */
  updateConversationTitle(id: string, title: string): Promise<void>
}

/** 当前绑定实现 */
let port: CoreDatabase | null = null

/** 绑定实现。由 main 在 `openDatabase()` 之后调用一次 */
export function bindCoreDatabase(next: CoreDatabase): void {
  port = next
}

/** 取端口。没绑定就抛错，避免拿到半个系统 */
export function coreDatabase(): CoreDatabase {
  if (port === null) throw new Error('数据库端口未绑定：请先在 main 中调用 bindCoreDatabase()')
  return port
}
