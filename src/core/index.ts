import type { Database } from './graph/types'
import { closeCheckpointStore, openCheckpointStore } from './graph/saver'
import { registerBuiltinTools } from './tools'

/** 初始化 core */
export function initCore(deps: { database: Database }): void {
  // checkpoint初始化
  openCheckpointStore(deps.database)
  // 内置工具
  registerBuiltinTools()
}

/** 释放 core 持有的引用 */
export function disposeCore(): void {
  closeCheckpointStore()
}
