import { IPC } from '../../shared/ipc'
import { getRepository } from '../../core/db'
import type { NewMessageInput } from '../../shared/types/messages'

export default function registerSessionIpc(ipcMain: Electron.IpcMain): void {
  /** ====================  归属  ==================== */
  ipcMain.handle(IPC.session.scope.list, () => getRepository().listScopes())

  /** ====================  工作区  ==================== */
  ipcMain.handle(IPC.session.workspace.list, () => getRepository().listWorkspaces())

  ipcMain.handle(IPC.session.workspace.create, (_event, path: unknown) => {
    if (typeof path !== 'string' || path.trim() === '') {
      throw new Error('workspace.create: path 必须是非空字符串')
    }
    return getRepository().createWorkspace(path)
  })

  ipcMain.handle(IPC.session.workspace.expand, (_event, id: string, open: boolean) =>
    getRepository().setWorkspaceOpen(id, open)
  )

  /** ====================  对话  ==================== */
  ipcMain.handle(IPC.session.conversation.list, () => getRepository().listConversations())

  ipcMain.handle(IPC.session.conversation.create, (_event, workspaceId: unknown) => {
    if (workspaceId !== null && typeof workspaceId !== 'string') {
      throw new Error('conversation.create: workspaceId 必须是字符串或 null')
    }
    return getRepository().createConversation(workspaceId)
  })

  /** ====================  消息  ==================== */
  ipcMain.handle(IPC.session.conversation.message.list, (_event, conversationId: string) =>
    getRepository().listMessages(conversationId)
  )

  ipcMain.handle(
    IPC.session.conversation.message.append,
    (_event, conversationId: string, input: NewMessageInput) =>
      getRepository().appendMessage(conversationId, input)
  )
}
