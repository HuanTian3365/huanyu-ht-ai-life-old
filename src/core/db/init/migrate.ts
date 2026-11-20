// 初始化数据库文件

import { DatabaseSync } from 'node:sqlite'
import { DDL, SCHEMA_VERSION } from './sql'
import { DEFAULT_WORKSPACE } from './data'

/**
 * 读库里记录的 schema 版本。
 * 全新库还没有 hy_meta 表，按「无版本」处理。
 */
function readSchemaVersion(db: DatabaseSync): number | undefined {
  try {
    const row = db.prepare(`SELECT value FROM hy_meta WHERE key = 'schema_version'`).get() as
      { value: string } | undefined
    if (row === undefined) return undefined
    const parsed = Number.parseInt(row.value, 10)
    return Number.isNaN(parsed) ? undefined : parsed
  } catch {
    // hy_meta 还不存在 = 全新库
    return undefined
  }
}

/**
 * 删掉全部业务表。
 *
 * 按外键依赖逆序删（先子表后父表），这样不必关 PRAGMA foreign_keys
 * ——那个 PRAGMA 在事务里是 no-op，混用容易踩坑。
 *
 * 注意：这是**连数据一起**的重建，开发阶段的刻意取舍。
 */
function dropAllTables(db: DatabaseSync): void {
  db.exec(`
DROP TABLE IF EXISTS hy_message;
DROP TABLE IF EXISTS hy_conversation;
DROP TABLE IF EXISTS hy_group;
DROP TABLE IF EXISTS hy_workspace;
DROP TABLE IF EXISTS hy_meta;
`)
}

/**
 * 数据库迁移。
 *
 * 开发阶段的策略：**SCHEMA_VERSION 一变就删表重建**，不写增量 ALTER。
 *
 * 理由（设计文档「数据模型一次到位」）：SQLite 的 ALTER TABLE 能力有限
 * （不能改列类型、不能加 CHECK），每改一次结构都要删库重建。与其维护一堆
 * 迁移脚本，不如直接重建，保证库里结构永远和 DDL 一致。
 *
 * 代价：版本号一改，旧对话全部丢失。上线前必须换成分版本迁移。
 */
export default function migrate(db: DatabaseSync): void {
  const storedVersion = readSchemaVersion(db)

  if (storedVersion !== undefined && storedVersion !== SCHEMA_VERSION) {
    console.warn(
      `[db] schema 版本不一致（库内 ${storedVersion}，代码 ${SCHEMA_VERSION}）：删除全部表并重建，旧数据不再保留`
    )
    dropAllTables(db)
  }

  // 建表语句都是 IF NOT EXISTS，重建后照常执行
  db.exec(DDL)

  // 版本号：全新库没有记录，或刚被重建（表被清空），都要写入当前版本；
  // 注意重建后不能走 UPDATE——那张表已经被 DROP 重建过，里面是空的。
  if (storedVersion !== SCHEMA_VERSION) {
    db.prepare(
      `INSERT INTO hy_meta(key, value) VALUES('schema_version', ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`
    ).run(String(SCHEMA_VERSION))
  }

  const now = Date.now()

  // 初始化工作区
  const insertWorkspace = db.prepare(
    `INSERT INTO hy_workspace(id, title, sort_index, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(id) DO NOTHING`
  )
  for (const [id, title, sortIndex] of DEFAULT_WORKSPACE) {
    insertWorkspace.run(id, title, sortIndex, now, now)
  }

  // 初始化默认分组：每个工作区一条，收该工作区下未分组的对话
  const insertDefaultGroup = db.prepare(`
  INSERT INTO hy_group
    (id, workspace_id, title, path, default_flag, open_status, sort_index, created_at, updated_at)
  VALUES (?, ?, '未分组', NULL, 1, 1, 0, ?, ?)
  ON CONFLICT (id) DO NOTHING
`)

  for (const [workspaceId] of DEFAULT_WORKSPACE) {
    insertDefaultGroup.run(`${workspaceId}:ungrouped`, workspaceId, now, now)
  }
}
