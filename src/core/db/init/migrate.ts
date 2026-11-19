// 初始化数据库文件

import { DatabaseSync } from 'node:sqlite'
import { DDL, SCHEMA_VERSION } from './sql'
import { DEFAULT_SCOPE } from './data'

/**
 * 数据库迁移
 * 把数据库文件从旧版本升级到新版本
 */
export default function migrate(db: DatabaseSync): void {
  // 执行建表语句
  db.exec(DDL)

  // 版本校验
  const version = db.prepare(`SELECT value FROM hy_meta WHERE key = 'schema_version'`).get() as
    { value: string } | undefined

  if (version === undefined) {
    db.prepare(`INSERT INTO hy_meta(key, value) VALUES('schema_version', ?)`).run(
      String(SCHEMA_VERSION)
    )
  }

  // 初始化归属表
  const now = Date.now()
  const insertScope = db.prepare(
    `INSERT INTO hy_scope(id, label, sort_index, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(id) DO NOTHING`
  )
  for (const [id, label, addFlag] of DEFAULT_SCOPE) {
    insertScope.run(id, label, addFlag, now, now)
  }

  // 初始化工作区
  const insertVirtual = db.prepare(`
  INSERT INTO hy_workspace
    (id, scope_id, title, path, default_flag, open_status, sort_index, created_at, updated_at)
  VALUES (?, ?, '未分组', NULL, 1, 1, 0, ?, ?)
  ON CONFLICT (id) DO NOTHING
`)

  for (const [scopeId] of DEFAULT_SCOPE) {
    insertVirtual.run(`${scopeId}:ungrouped`, scopeId, now, now)
  }
}
