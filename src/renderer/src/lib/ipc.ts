/**
 * window.api 的薄封装。
 * 组件与 hook 一律通过这里访问主进程，不直接碰 window.api。
 *
 * 会话域按列表三层分组：工作区 → 分组 → 对话。
 */

import type { AgentEvent } from '@shared/types/agents'
import type { NewMessageInput } from '@shared/types/messages'

export const sessionApi = {
  listWorkspaces: () => window.api.workspace.list(),
  listGroups: () => window.api.group.list(),
  createGroup: (path: string) => window.api.group.create(path),
  setGroupExpand: (id: string, open: boolean) => window.api.group.expand(id, open),
  listConversations: () => window.api.conversation.list(),
  createConversation: (groupId: string | null) => window.api.conversation.create(groupId),
  listMessages: (conversationId: string) => window.api.conversation.message.list(conversationId),
  appendMessage: (conversationId: string, input: NewMessageInput) =>
    window.api.conversation.message.append(conversationId, input)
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
