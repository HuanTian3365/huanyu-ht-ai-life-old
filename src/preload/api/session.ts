import { ipcRenderer } from 'electron'
import { IPC } from '../../shared/ipc'
import type { Conversation, Group, Workspace } from '../../shared/types/db'
import type { ChatMessage, NewMessageInput } from '../../shared/types/messages'

/**
 * 会话域的三个子域，对应列表三层：工作区 → 分组 → 对话。
 * 保持扁平的 { workspace, group, conversation } 结构，
 * 由 mount.ts 展开进 api，渲染层的 window.api.workspace 等路径不变。
 */
const sessionApi = {
  workspace: {
    list: (): Promise<Workspace[]> => ipcRenderer.invoke(IPC.session.workspace.list)
  },
  group: {
    list: (): Promise<Group[]> => ipcRenderer.invoke(IPC.session.group.list),
    create: (path: string): Promise<Group> => ipcRenderer.invoke(IPC.session.group.create, path),
    expand: (id: string, open: boolean): Promise<void> =>
      ipcRenderer.invoke(IPC.session.group.expand, id, open)
  },
  conversation: {
    list: (): Promise<Conversation[]> => ipcRenderer.invoke(IPC.session.conversation.list),
    create: (groupId: string | null): Promise<Conversation> =>
      ipcRenderer.invoke(IPC.session.conversation.create, groupId),
    message: {
      list: (conversationId: string): Promise<ChatMessage[]> =>
        ipcRenderer.invoke(IPC.session.conversation.message.list, conversationId),
      append: (conversationId: string, input: NewMessageInput): Promise<ChatMessage> =>
        ipcRenderer.invoke(IPC.session.conversation.message.append, conversationId, input)
    }
  }
}

export default sessionApi
