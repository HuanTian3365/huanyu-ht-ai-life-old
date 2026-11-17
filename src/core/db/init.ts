// 初始化数据库文件

import { DatabaseSync } from 'node:sqlite'
import { DDL, SCHEMA_VERSION } from './sql'
import { DEFAULT_SCOPE } from './data'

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
  for (const [id, label, sortIndex] of DEFAULT_SCOPE) {
    insertScope.run(id, label, sortIndex, now, now)
  }
}
