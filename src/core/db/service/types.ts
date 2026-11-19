import type { Conversation, Scope, Workspace } from '../../../shared/types/db'
import type { ChatMessage, NewMessageInput } from '../../../shared/types/messages'

/**
 * 存储层唯一对外契约。
 * 上层只依赖这个接口，将来换 Postgres 只换实现，调用方一行不动。
 */
export interface DbRepository {
  /** ====================  归属  ==================== */
  /** 列出所有归属 */
  listScopes(): Promise<Scope[]>
  /** ====================  工作区  ==================== */
  /** 列出所有工作区 */
  listWorkspaces(): Promise<Workspace[]>
  /** 登记目录为工作区。目录必须存在；同目录重复登记原样返回已有记录 */
  createWorkspace(path: string): Promise<Workspace>
  /** 设置工作区展开状态 */
  setWorkspaceOpen(id: string, open: boolean): Promise<void>
  /** ====================  对话  ==================== */
  /** 全部对话，按组内手动顺序返回 */
  listConversations(): Promise<Conversation[]>
  /** workspaceId 为 null 表示未分组 */
  createConversation(workspaceId: string | null): Promise<Conversation>
  /** 更新对话标题 */
  updateConversationTitle(id: string, title: string): Promise<void>
  /** ====================  消息  ==================== */
  /** 按 seq 升序返回某对话的全部消息 */
  listMessages(conversationId: string): Promise<ChatMessage[]>
  /** 追加一条消息，返回落库后的完整记录（含 id / seq / createdAt） */
  appendMessage(conversationId: string, input: NewMessageInput): Promise<ChatMessage>
}
