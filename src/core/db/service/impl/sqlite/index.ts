import { randomUUID } from 'node:crypto'
import { realpath, stat } from 'node:fs/promises'
import { basename } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import type { DbRepository } from '@core/db/service/types'
import { DEFAULT_WORKSPACE_ID } from '@core/db/init/data'
import { toConversation, toGroup, toMessage, toWorkspace } from './converter'
import type { Row } from './converter'
import { nextConversationSortIndex } from './utils'

/**
 * 基于 node:sqlite 的存储实现。
 * 数据库行 → 项目对象的转换全在 converter.ts，这里只写 SQL 和业务规则。
 *
 * 列表三层：hy_workspace（工作区）→ hy_group（分组）→ hy_conversation（对话）。
 */
export function createSqliteRepository(db: DatabaseSync): DbRepository {
  return {
    async listWorkspaces() {
      const rows = db.prepare('SELECT * FROM hy_workspace ORDER BY sort_index ASC').all()
      return rows.map((r) => toWorkspace(r as Row))
    },

    async listGroups() {
      // 组内按 sort_index 排；跨工作区的先后由渲染层按工作区顺序重排，这里只保证同工作区内有序
      const rows = db
        .prepare('SELECT * FROM hy_group ORDER BY workspace_id ASC, sort_index ASC')
        .all()
      return rows.map((r) => toGroup(r as Row))
    },

    async createGroup(inputPath) {
      const real = await realpath(inputPath)
      if (!(await stat(real)).isDirectory()) throw new Error(`不是目录：${real}`)

      const existing = db.prepare('SELECT * FROM hy_group WHERE path = ?').get(real) as
        Row | undefined
      if (existing !== undefined) return toGroup(existing)

      const workspaceId = DEFAULT_WORKSPACE_ID
      // 只统计普通分组，默认分组的 sort_index 不参与
      const { n: sortIndex } = db
        .prepare(
          'SELECT COALESCE(MAX(sort_index), -1) + 1 AS n FROM hy_group WHERE workspace_id = ? AND default_flag = 0'
        )
        .get(workspaceId) as { n: number }

      const now = Date.now()
      const id = randomUUID()
      const title = basename(real) || real

      db.prepare(
        `INSERT INTO hy_group(id, workspace_id, title, path, default_flag, open_status, sort_index, created_at, updated_at)
     VALUES (?, ?, ?, ?, 0, 1, ?, ?, ?)`
      ).run(id, workspaceId, title, real, sortIndex, now, now)

      // 回查一次交给 toGroup，以后加字段不会再漏
      return toGroup(db.prepare('SELECT * FROM hy_group WHERE id = ?').get(id) as Row)
    },

    async setGroupOpen(id, open) {
      db.prepare('UPDATE hy_group SET open_status = ? WHERE id = ?').run(open ? 1 : 0, id)
    },

    async listConversations() {
      const rows = db
        .prepare('SELECT * FROM hy_conversation ORDER BY group_id ASC, sort_index ASC')
        .all()
      return rows.map((r) => toConversation(r as Row))
    },

    async createConversation(groupId) {
      // workspaceId 从所属分组继承；未分组对话落到缺省工作区
      let workspaceId: string = DEFAULT_WORKSPACE_ID
      if (groupId !== null) {
        const group = db.prepare('SELECT workspace_id FROM hy_group WHERE id = ?').get(groupId) as
          { workspace_id: string } | undefined
        if (group === undefined) throw new Error(`分组不存在：${groupId}`)
        workspaceId = group.workspace_id
      }

      const now = Date.now()
      const id = randomUUID()
      const title = '新对话'
      const sortIndex = nextConversationSortIndex(db, groupId)

      db.prepare(
        `INSERT INTO hy_conversation(id, workspace_id, group_id, title, sort_index, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).run(id, workspaceId, groupId, title, sortIndex, now, now)

      return { id, workspaceId, groupId, title, sortIndex, createdAt: now, updatedAt: now }
    },

    async updateConversationTitle(id, title) {
      // 顺手更新 updated_at：标题变了说明对话有新内容，侧栏排序会用到
      db.prepare('UPDATE hy_conversation SET title = ?, updated_at = ? WHERE id = ?').run(
        title,
        Date.now(),
        id
      )
    },

    async listMessages(conversationId) {
      const rows = db
        .prepare('SELECT * FROM hy_message WHERE conversation_id = ? ORDER BY seq ASC')
        .all(conversationId)
      return rows.map((r) => toMessage(r as Row))
    },

    async appendMessage(conversationId, input) {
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
    },
    async getConversationSummary(conversationId) {
      const row = db
        .prepare('SELECT summary, summary_cursor, summary_tokens FROM hy_conversation WHERE id = ?')
        .get(conversationId) as
        | { summary: string | null; summary_cursor: number | null; summary_tokens: number | null }
        | undefined
      if (row === undefined) return { summary: null, cursor: null, tokens: null }
      return {
        summary: row.summary ?? null,
        cursor: row.summary_cursor ?? null,
        tokens: row.summary_tokens ?? null
      }
    },

    async updateConversationSummary(id, input) {
      db.prepare(
        'UPDATE hy_conversation SET summary = ?, summary_cursor = ?, summary_tokens = ?, updated_at = ? WHERE id = ?'
      ).run(input.summary, input.cursor, input.tokens, Date.now(), id)
    }
  }
}
