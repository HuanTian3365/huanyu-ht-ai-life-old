import { ipcRenderer } from 'electron'
import { IPC } from '@shared/ipc'
import type { Conversation, Group, Workspace } from '@shared/types/conversationDefinition'
import type { MessageView } from '@shared/types/messages'
import type { CreateGroupInput } from '@shared/types/conversationRealize'

/**
 * 会话域的三个子域，对应列表三层：工作区 → 分组 → 对话。
 * 保持扁平的 { workspace, group, conversation } 结构，
 * 由 mount.ts 展开进 api，渲染层的 window.api.workspace 等路径不变。
 */
const conversationApi = {
  workspace: {
    list: (): Promise<Workspace[]> => ipcRenderer.invoke(IPC.workspace.list)
  },
  group: {
    list: (): Promise<Group[]> => ipcRenderer.invoke(IPC.group.list),
    create: (input: CreateGroupInput): Promise<Group> =>
      ipcRenderer.invoke(IPC.group.create, input),
    expand: (id: string, open: boolean): Promise<void> =>
      ipcRenderer.invoke(IPC.group.expand, id, open)
  },
  conversation: {
    list: (): Promise<Conversation[]> => ipcRenderer.invoke(IPC.conversation.list),
    create: (groupId: string | null): Promise<Conversation> =>
      ipcRenderer.invoke(IPC.conversation.create, groupId),
    info: (id: string): Promise<Conversation | null> =>
      ipcRenderer.invoke(IPC.conversation.info, id),
    message: {
      /** 只读：消息存在 LangGraph 的 checkpoint 里，由 core 写入 */
      list: (conversationId: string): Promise<MessageView[]> =>
        ipcRenderer.invoke(IPC.conversation.message.list, conversationId)
    }
  }
}

export default conversationApi
