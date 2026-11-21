import type BetterSqlite3 from 'better-sqlite3'
import { closeCheckpointStore, openCheckpointStore } from './graph/saver'

/** 初始化 core */
export function initCore(deps: { database: BetterSqlite3.Database }): void {
  // checkpoint初始化
  openCheckpointStore(deps.database)
}

/** 释放 core 持有的引用 */
export function disposeCore(): void {
  closeCheckpointStore()
}
