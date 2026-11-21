/**
 * window.api 的薄封装。
 * 组件与 hook 一律通过这里访问主进程，不直接碰 window.api。
 *
 * 会话域按列表三层分组：工作区 → 分组 → 对话。
 * 消息只有「读」这一条（`listMessages`）：写入由 core 的对话图负责，
 * 渲染层没有追加入口。
 */

import type { AgentEvent } from '@shared/types/agents'
import { CreateGroupInput } from '@shared/types/conversationRealize'

export const conversationApi = {
  listWorkspaces: () => window.api.workspace.list(),
  listGroups: () => window.api.group.list(),
  createGroup: (input: CreateGroupInput) => window.api.group.create(input),
  setGroupExpand: (id: string, open: boolean) => window.api.group.expand(id, open),
  listConversations: () => window.api.conversation.list(),
  createConversation: (groupId: string | null) => window.api.conversation.create(groupId),
  listMessages: (conversationId: string) => window.api.conversation.message.list(conversationId),
  getConversation: (id: string) => window.api.conversation.info(id)
}

export const dialogApi = {
  pickDirectory: () => window.api.dialog.pickDirectory()
}
export const agentApi = {
  send: (conversationId: string, text: string) => window.api.agent.send(conversationId, text),
  abort: (conversationId: string) => window.api.agent.abort(conversationId),
  onEvent: (callback: (event: AgentEvent) => void) => window.api.agent.onEvent(callback),
  snapshot: (conversationId: string) => window.api.agent.snapshot(conversationId)
}
