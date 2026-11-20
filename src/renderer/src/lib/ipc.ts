/**
 * window.api 的薄封装。
 * 组件与 hook 一律通过这里访问主进程，不直接碰 window.api。
 */

import type { AgentEvent } from '@shared/types/agents'
import type { NewMessageInput } from '@shared/types/messages'

export const sessionApi = {
  listScopes: () => window.api.scope.list(),
  listWorkspaces: () => window.api.workspace.list(),
  createWorkspace: (path: string) => window.api.workspace.create(path),
  setWorkspaceExpand: (id: string, open: boolean) => window.api.workspace.expand(id, open),
  listConversations: () => window.api.conversation.list(),
  createConversation: (workspaceId: string | null) => window.api.conversation.create(workspaceId),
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
