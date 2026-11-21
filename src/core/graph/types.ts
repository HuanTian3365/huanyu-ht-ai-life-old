import type BetterSqlite3 from 'better-sqlite3'

/**
 * 数据库连接类型（core 侧）。
 *
 * core 不开库、也不持有连接：连接由 main 打开后通过 `openCheckpointStore(database)` 传进来。
 * 这里只借 better-sqlite3 的类型别名，与 `main/database/types.ts` 是同一个东西。
 */
export type Database = BetterSqlite3.Database
