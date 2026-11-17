import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import migrate from './init'

let db: DatabaseSync | null = null

/**
 * 打开数据库并确保结构就绪。
 * 由 main 在 app.whenReady() 之后调用一次；幂等，重复调用返回同一连接。
 */
export function openDb(dbPath: string): DatabaseSync {
  if (db !== null) return db

  mkdirSync(dirname(dbPath), { recursive: true }) // DatabaseSync 只建文件，不建目录
  const instance = new DatabaseSync(dbPath)
  instance.exec('PRAGMA journal_mode = WAL')
  instance.exec('PRAGMA foreign_keys = ON')
  instance.exec('PRAGMA busy_timeout = 5000')
  migrate(instance)

  db = instance
  return db
}

/**
 * 取连接。仅供 db/ 目录内的 repository 实现使用，业务层请用 getStore()。
 * 未初始化时立刻抛错，避免半初始化状态下静默写入。
 */
export function getDb(): DatabaseSync {
  if (db === null) throw new Error('数据库尚未初始化：请先在 main 中调用 openDb()')
  return db
}

/** 关闭连接。由 main 在 will-quit 时调用；幂等 */
export function closeDb(): void {
  if (db === null) return
  db.close()
  db = null
}
