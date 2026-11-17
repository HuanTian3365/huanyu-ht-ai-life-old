import { ipcRenderer } from 'electron'
import { IPC } from '../shared/ipc'
import type { Conversation, Scope, Workspace } from '../shared/types/db'
import type { ChatMessage, NewMessageInput } from '../shared/types/messages'

const api = {
  ping: () => ipcRenderer.send(IPC.ping),
  say: (text: string): Promise<{ ok: boolean }> => ipcRenderer.invoke(IPC.agent.say, text),
  onToken: (cb: (token: string) => void) => {
    const listener = (_e: unknown, token: string): void => cb(token)
    ipcRenderer.on(IPC.agent.token, listener)
    return (): void => {
      ipcRenderer.removeListener(IPC.agent.token, listener)
    }
  },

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
  },
  dialog: {
    pickDirectory: (): Promise<string | null> => ipcRenderer.invoke(IPC.dialog.pickDirectory)
  }
}
export default api
