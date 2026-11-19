import { ipcRenderer } from 'electron'
import { IPC } from '../../shared/ipc'
import type { Conversation, Scope, Workspace } from '../../shared/types/db'
import type { ChatMessage, NewMessageInput } from '../../shared/types/messages'

/**
 * 会话域的三个子域。
 * 保持扁平的 { scope, workspace, conversation } 结构，
 * 由 mount.ts 展开进 api，渲染层的 window.api.scope 等路径不变。
 */
const sessionApi = {
  scope: {
    list: (): Promise<Scope[]> => ipcRenderer.invoke(IPC.session.scope.list)
  },
  workspace: {
    list: (): Promise<Workspace[]> => ipcRenderer.invoke(IPC.session.workspace.list),
    create: (path: string): Promise<Workspace> =>
      ipcRenderer.invoke(IPC.session.workspace.create, path),
    expand: (id: string, open: boolean): Promise<void> =>
      ipcRenderer.invoke(IPC.session.workspace.expand, id, open)
  },
  conversation: {
    list: (): Promise<Conversation[]> => ipcRenderer.invoke(IPC.session.conversation.list),
    create: (workspaceId: string | null): Promise<Conversation> =>
      ipcRenderer.invoke(IPC.session.conversation.create, workspaceId),
    message: {
      list: (conversationId: string): Promise<ChatMessage[]> =>
        ipcRenderer.invoke(IPC.session.conversation.message.list, conversationId),
      append: (conversationId: string, input: NewMessageInput): Promise<ChatMessage> =>
        ipcRenderer.invoke(IPC.session.conversation.message.append, conversationId, input)
    }
  }
}

export default sessionApi
