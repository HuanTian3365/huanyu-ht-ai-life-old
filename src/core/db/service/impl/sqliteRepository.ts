import { randomUUID } from 'node:crypto'
import { realpath, stat } from 'node:fs/promises'
import { basename } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import type { Conversation, Scope, Workspace } from '../../../../shared/types/db'
import type { DbRepository } from '../types'

/** node:sqlite 的行是 unknown 系类型，统一别名后逐字段断言 */
type Row = Record<string, unknown>

/** 转换行数据为 Scope */
function toScope(row: Row): Scope {
  return {
    id: row.id as Scope['id'],
    label: row.label as string,
    sortIndex: row.sort_index as number
  }
}
/** 转换行数据为 Workspace */
function toWorkspace(row: Row): Workspace {
  return {
    id: row.id as string,
    scopeId: row.scope_id as Workspace['scopeId'],
    title: row.title as string,
    path: row.path as string,
    sortIndex: row.sort_index as number,
    createdAt: row.created_at as number,
    updatedAt: row.updated_at as number
  }
}

/** 转换行数据为 Conversation */
function toConversation(row: Row): Conversation {
  return {
    id: row.id as string,
    scopeId: row.scope_id as Conversation['scopeId'],
    workspaceId: (row.workspace_id ?? null) as string | null,
    title: row.title as string,
    sortIndex: row.sort_index as number,
    createdAt: row.created_at as number,
    updatedAt: row.updated_at as number
  }
}

export function createSqliteRepository(db: DatabaseSync): DbRepository {
  /** 组内新对话的 sort_index：取当前最小值 -1，插到最前；空组为 0 */
  function nextConversationSortIndex(workspaceId: string | null): number {
    const sql =
      workspaceId === null
        ? 'SELECT COALESCE(MIN(sort_index) - 1, 0) AS n FROM hy_conversation WHERE workspace_id IS NULL'
        : 'SELECT COALESCE(MIN(sort_index) - 1, 0) AS n FROM hy_conversation WHERE workspace_id = ?'
    const stmt = db.prepare(sql)
    const row = (workspaceId === null ? stmt.get() : stmt.get(workspaceId)) as { n: number }
    return row.n
  }

  return {
    async listScopes() {
      const rows = db.prepare('SELECT * FROM hy_scope ORDER BY sort_index ASC').all()
      return rows.map((r) => toScope(r as Row))
    },

    async listWorkspaces() {
      const rows = db
        .prepare('SELECT * FROM hy_workspace ORDER BY scope_id ASC, sort_index ASC')
        .all()
      return rows.map((r) => toWorkspace(r as Row))
    },

    async createWorkspace(inputPath) {
      const real = await realpath(inputPath) // 目录不存在会在这里抛错，正好当校验
      if (!(await stat(real)).isDirectory()) throw new Error(`不是目录：${real}`)

      const existing = db.prepare('SELECT * FROM hy_workspace WHERE path = ?').get(real) as
        Row | undefined
      if (existing !== undefined) return toWorkspace(existing)

      const scopeId = 'admin'
      const { n: sortIndex } = db
        .prepare(
          'SELECT COALESCE(MAX(sort_index), -1) + 1 AS n FROM hy_workspace WHERE scope_id = ?'
        )
        .get(scopeId) as { n: number }

      const now = Date.now()
      const id = randomUUID()
      const title = basename(real) || real // 根目录（E:\）的 basename 是空串，回落到完整路径

      db.prepare(
        `INSERT INTO hy_workspace(id, scope_id, title, path, sort_index, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).run(id, scopeId, title, real, sortIndex, now, now)

      return { id, scopeId, title, path: real, sortIndex, createdAt: now, updatedAt: now }
    },

    async listConversations() {
      const rows = db
        .prepare('SELECT * FROM hy_conversation ORDER BY workspace_id ASC, sort_index ASC')
        .all()
      return rows.map((r) => toConversation(r as Row))
    },

    async createConversation(workspaceId) {
      // scope_id 从所属工作区继承；未分组时用 admin
      let scopeId: string = 'admin'
      if (workspaceId !== null) {
        const ws = db.prepare('SELECT scope_id FROM hy_workspace WHERE id = ?').get(workspaceId) as
          { scope_id: string } | undefined
        if (ws === undefined) throw new Error(`工作区不存在：${workspaceId}`)
        scopeId = ws.scope_id
      }

      const now = Date.now()
      const id = randomUUID()
      const title = '新对话'
      const sortIndex = nextConversationSortIndex(workspaceId)

      db.prepare(
        `INSERT INTO hy_conversation(id, scope_id, workspace_id, title, sort_index, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).run(id, scopeId, workspaceId, title, sortIndex, now, now)

      return { id, scopeId, workspaceId, title, sortIndex, createdAt: now, updatedAt: now }
    }
  }
}
