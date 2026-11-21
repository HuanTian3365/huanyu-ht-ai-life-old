import { IPC } from '../../../shared/ipc'
import { getHistoryMessage } from '../../../core/export'
import { getRepository } from '../../database'

export default function registerConversationIpc(ipcMain: Electron.IpcMain): void {
  ipcMain.handle(IPC.workspace.list, () => getRepository().listWorkspaces())

  ipcMain.handle(IPC.group.list, () => getRepository().listGroups())

  ipcMain.handle(IPC.group.create, (_event, path: unknown) => {
    if (typeof path !== 'string' || path.trim() === '') {
      throw new Error('group.create: path 必须是非空字符串')
    }
    return getRepository().createGroup(path)
  })

  ipcMain.handle(IPC.group.expand, (_event, id: string, open: boolean) =>
    getRepository().setGroupOpen(id, open)
  )

  ipcMain.handle(IPC.conversation.list, () => getRepository().listConversations())

  ipcMain.handle(IPC.conversation.create, (_event, groupId: unknown) => {
    if (groupId !== null && typeof groupId !== 'string') {
      throw new Error('conversation.create: groupId 必须是字符串或 null')
    }
    return getRepository().createConversation(groupId)
  })

  // 历史消息来自 LangGraph 的 checkpoint，不再读 hy_message。
  // 也不提供「追加消息」通道：消息只由图写，渲染层不该能直接往状态里塞。
  ipcMain.handle(IPC.conversation.message.list, (_event, conversationId: string) =>
    getHistoryMessage(conversationId)
  )
  ipcMain.handle(IPC.conversation.info, (_event, conversationId: string) =>
    getRepository().getConversation(conversationId)
  )
}
