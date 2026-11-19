import type { Conversation, Scope, Workspace } from '@shared/types/db'
import type { ChatMessage, MessageMetadata } from '@shared/types/messages'
import { parseBlocksFromText } from '@core/message/blocks'

/** node:sqlite 的行是 unknown 系类型，统一别名后逐字段断言 */
export type Row = Record<string, unknown>

/** 转换行数据为 Scope */
export function toScope(row: Row): Scope {
  return {
    id: row.id as Scope['id'],
    label: row.label as string,
    sortIndex: row.sort_index as number
  }
}

/** 转换行数据为 Workspace */
export function toWorkspace(row: Row): Workspace {
  return {
    id: row.id as string,
    scopeId: row.scope_id as Workspace['scopeId'],
    title: row.title as string,
    path: (row.path ?? null) as string | null,
    defaultFlag: !!row.default_flag,
    openStatus: !!row.open_status,
    sortIndex: row.sort_index as number,
    createdAt: row.created_at as number,
    updatedAt: row.updated_at as number
  }
}

/** 转换行数据为 Conversation */
export function toConversation(row: Row): Conversation {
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

/** 转换行数据为 ChatMessage。content 是 JSON 文本，交给 parseBlocksFromText 解码 */
export function toMessage(row: Row): ChatMessage {
  return {
    id: row.id as string,
    conversationId: row.conversation_id as string,
    seq: row.seq as number,
    role: row.role as ChatMessage['role'],
    content: parseBlocksFromText(row.content as string),
    status: row.status as ChatMessage['status'],
    toolCallId: (row.tool_call_id ?? null) as string | null,
    metadata: (row.metadata
      ? (JSON.parse(row.metadata as string) as MessageMetadata)
      : null) as MessageMetadata | null,
    createdAt: row.created_at as number
  }
}
