import type { Conversation, Group, Workspace } from '@shared/types/conversationList'

/**
 * 存储层唯一对外契约。
 * 上层只依赖这个接口，将来换 Postgres 只换实现，调用方一行不动。
 */
export interface DatabaseRepository {
  /** 列出所有工作区（第一层） */
  listWorkspaces(): Promise<Workspace[]>
  /** 列出所有分组（第二层） */
  listGroups(): Promise<Group[]>
  /** 登记目录为分组。目录必须存在；同目录重复登记原样返回已有记录 */
  createGroup(path: string): Promise<Group>
  /** 设置分组展开状态 */
  setGroupOpen(id: string, open: boolean): Promise<void>
  /** 全部对话（第三层），按组内手动顺序返回 */
  listConversations(): Promise<Conversation[]>
  /** groupId 为 null 表示未分组，落在缺省工作区的默认分组里 */
  createConversation(groupId: string | null): Promise<Conversation>
  /** 更新对话标题 */
  updateConversationTitle(id: string, title: string): Promise<void>
  /** 读某对话的摘要状态（v5 建表时就有这三个字段，一直没用） */
  getConversationSummary(conversationId: string): Promise<{
    summary: string | null
    cursor: number | null
    tokens: number | null
  }>
  /** 写摘要状态；cursor 是「已压到哪条 message.seq」 */
  updateConversationSummary(
    id: string,
    input: { summary: string; cursor: number; tokens: number }
  ): Promise<void>
}
