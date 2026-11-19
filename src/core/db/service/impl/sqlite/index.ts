import { randomUUID } from 'node:crypto'
import { realpath, stat } from 'node:fs/promises'
import { basename } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import type { DbRepository } from '@core/db/service/types'
import { toConversation, toMessage, toScope, toWorkspace } from './converter'
import type { Row } from './converter'

/**
 * 基于 node:sqlite 的存储实现。
 * 行 → 领域对象的转换全在 converter.ts，这里只写 SQL 和业务规则。
 */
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
    /** ====================  归属  ==================== */
    async listScopes() {
      const rows = db.prepare('SELECT * FROM hy_scope ORDER BY sort_index ASC').all()
      return rows.map((r) => toScope(r as Row))
    },

    /** ====================  工作区  ==================== */
    async listWorkspaces() {
      const rows = db
        .prepare('SELECT * FROM hy_workspace ORDER BY scope_id ASC, sort_index ASC')
        .all()
      return rows.map((r) => toWorkspace(r as Row))
    },

    async createWorkspace(inputPath) {
      const real = await realpath(inputPath)
      if (!(await stat(real)).isDirectory()) throw new Error(`不是目录：${real}`)

      const existing = db.prepare('SELECT * FROM hy_workspace WHERE path = ?').get(real) as
        Row | undefined
      if (existing !== undefined) return toWorkspace(existing)

      const scopeId = 'admin'
      // 只统计普通工作区，虚拟分组的 sort_index 不参与
      const { n: sortIndex } = db
        .prepare(
          'SELECT COALESCE(MAX(sort_index), -1) + 1 AS n FROM hy_workspace WHERE scope_id = ? AND default_flag = 0'
        )
        .get(scopeId) as { n: number }

      const now = Date.now()
      const id = randomUUID()
      const title = basename(real) || real

      db.prepare(
        `INSERT INTO hy_workspace(id, scope_id, title, path, default_flag, open_status, sort_index, created_at, updated_at)
     VALUES (?, ?, ?, ?, 0, 1, ?, ?, ?)`
      ).run(id, scopeId, title, real, sortIndex, now, now)

      // 回查一次交给 toWorkspace，以后加字段不会再漏
      return toWorkspace(db.prepare('SELECT * FROM hy_workspace WHERE id = ?').get(id) as Row)
    },

    async setWorkspaceOpen(id, open) {
      db.prepare('UPDATE hy_workspace SET open_status = ? WHERE id = ?').run(open ? 1 : 0, id)
    },

    /** ====================  对话  ==================== */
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
    },

    async updateConversationTitle(id, title) {
      // 顺手更新 updated_at：标题变了说明对话有新内容，侧栏排序会用到
      db.prepare('UPDATE hy_conversation SET title = ?, updated_at = ? WHERE id = ?').run(
        title,
        Date.now(),
        id
      )
    },

    /** ====================  消息  ==================== */
    async listMessages(conversationId: string) {
      const rows = db
        .prepare('SELECT * FROM hy_message WHERE conversation_id = ? ORDER BY seq ASC')
        .all(conversationId)
      return rows.map((r) => toMessage(r as Row))
    },

    async appendMessage(conversationId: string, input) {
      const now = Date.now()
      const id = input.id || randomUUID()
      db.prepare(
        `
      INSERT INTO hy_message (id, conversation_id, seq, role, content, status, tool_call_id, metadata, created_at)
      VALUES (?, ?, (SELECT COALESCE(MAX(seq), 0) + 1 FROM hy_message WHERE conversation_id = ?), ?, ?, ?, ?, ?, ?)
      `
      ).run(
        id,
        conversationId,
        conversationId,
        input.role,
        JSON.stringify(input.content),
        input.status ?? 'done',
        input.toolCallId ?? null,
        input.metadata == null ? null : JSON.stringify(input.metadata),
        now
      )
      db.prepare('UPDATE hy_conversation SET updated_at = ? WHERE id = ?').run(now, conversationId)
      return toMessage(db.prepare('SELECT * FROM hy_message WHERE id = ?').get(id) as Row)
    }
  }
}
