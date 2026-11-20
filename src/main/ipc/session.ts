import { IPC } from '../../shared/ipc'
import { getRepository, listConversationMessages } from '../../core'
import type { NewMessageInput } from '../../shared/types/messages'

export default function registerSessionIpc(ipcMain: Electron.IpcMain): void {
  ipcMain.handle(IPC.session.workspace.list, () => getRepository().listWorkspaces())

  ipcMain.handle(IPC.session.group.list, () => getRepository().listGroups())

  ipcMain.handle(IPC.session.group.create, (_event, path: unknown) => {
    if (typeof path !== 'string' || path.trim() === '') {
      throw new Error('group.create: path 必须是非空字符串')
    }
    return getRepository().createGroup(path)
  })

  ipcMain.handle(IPC.session.group.expand, (_event, id: string, open: boolean) =>
    getRepository().setGroupOpen(id, open)
  )

  ipcMain.handle(IPC.session.conversation.list, () => getRepository().listConversations())

  ipcMain.handle(IPC.session.conversation.create, (_event, groupId: unknown) => {
    if (groupId !== null && typeof groupId !== 'string') {
      throw new Error('conversation.create: groupId 必须是字符串或 null')
    }
    return getRepository().createConversation(groupId)
  })

  // 历史消息来自 LangGraph 的 checkpoint，不再读 hy_message
  ipcMain.handle(IPC.session.conversation.message.list, (_event, conversationId: string) =>
    listConversationMessages(conversationId)
  )

  ipcMain.handle(
    IPC.session.conversation.message.append,
    (_event, conversationId: string, input: NewMessageInput) =>
      getRepository().appendMessage(conversationId, input)
  )
}
