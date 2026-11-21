import { randomUUID } from 'node:crypto'
import { realpath, stat } from 'node:fs/promises'
import { basename } from 'node:path'
import type { DatabaseRepository } from '../../types'
import { DEFAULT_WORKSPACE_ID } from '../../../init/data'
import type { Database } from '../../../types'
import { toConversation, toGroup, toWorkspace } from './converter'
import type { Row } from './converter'
import { nextConversationSortIndex } from './utils'

/**
 * 基于 better-sqlite3 的存储实现。
 * 数据库行 → 项目对象的转换全在 converter.ts，这里只写 SQL 和业务规则。
 *
 * 列表三层：hy_workspace（工作区）→ hy_group（分组）→ hy_conversation（对话）。
 */
export function createSqliteRepository(database: Database): DatabaseRepository {
  return {
    async listWorkspaces() {
      const rows = database.prepare('SELECT * FROM hy_workspace ORDER BY sort_index ASC').all()
      return rows.map((r) => toWorkspace(r as Row))
    },

    async listGroups() {
      // 组内按 sort_index 排；跨工作区的先后由渲染层按工作区顺序重排，这里只保证同工作区内有序
      const rows = database
        .prepare('SELECT * FROM hy_group ORDER BY workspace_id ASC, sort_index ASC')
        .all()
      return rows.map((r) => toGroup(r as Row))
    },

    async createGroup(inputPath) {
      const real = await realpath(inputPath)
      if (!(await stat(real)).isDirectory()) throw new Error(`不是目录：${real}`)

      const existing = database.prepare('SELECT * FROM hy_group WHERE path = ?').get(real) as
        Row | undefined
      if (existing !== undefined) return toGroup(existing)

      const workspaceId = DEFAULT_WORKSPACE_ID
      // 只统计普通分组，默认分组的 sort_index 不参与
      const { n: sortIndex } = database
        .prepare(
          'SELECT COALESCE(MAX(sort_index), -1) + 1 AS n FROM hy_group WHERE workspace_id = ? AND default_flag = 0'
        )
        .get(workspaceId) as { n: number }

      const now = Date.now()
      const id = randomUUID()
      const title = basename(real) || real

      database
        .prepare(
          `INSERT INTO hy_group(id, workspace_id, title, path, default_flag, open_status, sort_index, created_at, updated_at)
     VALUES (?, ?, ?, ?, 0, 1, ?, ?, ?)`
        )
        .run(id, workspaceId, title, real, sortIndex, now, now)

      // 回查一次交给 toGroup，以后加字段不会再漏
      return toGroup(database.prepare('SELECT * FROM hy_group WHERE id = ?').get(id) as Row)
    },

    async setGroupOpen(id, open) {
      database.prepare('UPDATE hy_group SET open_status = ? WHERE id = ?').run(open ? 1 : 0, id)
    },

    async listConversations() {
      const rows = database
        .prepare('SELECT * FROM hy_conversation ORDER BY group_id ASC, sort_index ASC')
        .all()
      return rows.map((r) => toConversation(r as Row))
    },

    async createConversation(groupId) {
      // workspaceId 从所属分组继承；未分组对话落到缺省工作区
      let workspaceId: string = DEFAULT_WORKSPACE_ID
      if (groupId !== null) {
        const group = database
          .prepare('SELECT workspace_id FROM hy_group WHERE id = ?')
          .get(groupId) as { workspace_id: string } | undefined
        if (group === undefined) throw new Error(`分组不存在：${groupId}`)
        workspaceId = group.workspace_id
      }

      const now = Date.now()
      const id = randomUUID()
      const title = '新对话'
      const sortIndex = nextConversationSortIndex(database, groupId)

      database
        .prepare(
          `INSERT INTO hy_conversation(id, workspace_id, group_id, title, sort_index, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .run(id, workspaceId, groupId, title, sortIndex, now, now)

      return { id, workspaceId, groupId, title, sortIndex, createdAt: now, updatedAt: now }
    },

    async updateConversationTitle(id, title) {
      // 顺手更新 updated_at：标题变了说明对话有新内容，侧栏排序会用到
      database
        .prepare('UPDATE hy_conversation SET title = ?, updated_at = ? WHERE id = ?')
        .run(title, Date.now(), id)
    },

    async getConversationSummary(conversationId) {
      const row = database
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
      database
        .prepare(
          'UPDATE hy_conversation SET summary = ?, summary_cursor = ?, summary_tokens = ?, updated_at = ? WHERE id = ?'
        )
        .run(input.summary, input.cursor, input.tokens, Date.now(), id)
    }
  }
}
