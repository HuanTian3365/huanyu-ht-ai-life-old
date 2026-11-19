import type { DatabaseSync } from 'node:sqlite'

/**
 * 组内新对话的 sort_index
 * 取当前最小值 -1，插到最前；
 * 空组为 0 */
export function nextConversationSortIndex(db: DatabaseSync, workspaceId: string | null): number {
  const sql =
    workspaceId === null
      ? 'SELECT COALESCE(MIN(sort_index) - 1, 0) AS n FROM hy_conversation WHERE workspace_id IS NULL'
      : 'SELECT COALESCE(MIN(sort_index) - 1, 0) AS n FROM hy_conversation WHERE workspace_id = ?'
  const stmt = db.prepare(sql)
  const row = (workspaceId === null ? stmt.get() : stmt.get(workspaceId)) as { n: number }
  return row.n
}
