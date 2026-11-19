import { IPC } from '../shared/ipc'
import { getRepository } from '../core/db'
import { dialog } from 'electron'
import type { NewMessageInput } from '../shared/types/messages'
import { sendMessage } from '../core'
import { BrowserWindow } from 'electron'
import type { AgentEvent } from '../shared/types/agents'

// 渲染 → 主，不等结果：  ipcRenderer.send   ↔  ipcMain.on
// 渲染 → 主，等结果：    ipcRenderer.invoke ↔  ipcMain.handle
// 主 → 渲染：            webContents.send   ↔  ipcRenderer.on

const running = new Map<string, AbortController>()

/**
 * 事件注册中心
 */
export default function mount(ipcMain: Electron.IpcMain): void {
  // 测试连通性
  ipcMain.on(IPC.ping, () => console.log('pong'))
  /** ====================  Agent  ==================== */
  // 发送对话
  ipcMain.handle(IPC.agent.send, async (_event, conversationId: unknown, text: unknown) => {
    if (typeof conversationId !== 'string' || conversationId.trim() === '') {
      throw new Error('agent.send: conversationId 必须是非空字符串')
    }
    if (typeof text !== 'string' || text.trim() === '') {
      throw new Error('agent.send: text 必须是非空字符串')
    }
    // 同一对话不允许并发：两条流交错落库会让 seq 乱掉
    if (running.has(conversationId)) {
      throw new Error('该对话正在生成中，请先停止')
    }
    const controller = new AbortController()
    running.set(conversationId, controller)

    try {
      return await sendMessage(conversationId, text, broadcast, controller.signal)
    } finally {
      // 成功、失败、中断都必须清理，否则这个对话永远发不出下一条
      running.delete(conversationId)
    }
  })
  ipcMain.handle(IPC.agent.abort, (_event, conversationId: unknown) => {
    if (typeof conversationId !== 'string') {
      throw new Error('agent.abort: conversationId 必须是字符串')
    }
    // 没有正在跑的流就算了，不报错
    running.get(conversationId)?.abort()
  })
  /** ====================  归属  ==================== */
  // 归属
  ipcMain.handle(IPC.session.scope.list, () => getRepository().listScopes())

  /** ====================  工作区  ==================== */
  // 工作区
  ipcMain.handle(IPC.session.workspace.list, () => getRepository().listWorkspaces())
  ipcMain.handle(IPC.session.workspace.create, (_event, path: unknown) => {
    if (typeof path !== 'string' || path.trim() === '') {
      throw new Error('workspace.create: path 必须是非空字符串')
    }
    return getRepository().createWorkspace(path)
  })

  ipcMain.handle(IPC.session.workspace.expand, (_event, id: string, open: boolean) => {
    return getRepository().setWorkspaceOpen(id, open)
  })

  /** ====================  对话  ==================== */
  // 对话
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
  /** ====================  工具  ==================== */
  // 选目录
  ipcMain.handle(IPC.dialog.pickDirectory, async () => {
    const result = await dialog.showOpenDialog({
      properties: ['openDirectory', 'createDirectory']
    })
    if (result.canceled || result.filePaths.length === 0) return null
    return result.filePaths[0]
  })
}

/**
 * 把 core 推出来的事件转发给所有渲染进程。
 * 用 getAllWindows() 而不是把窗口实例传进 mount()，
 * 因为 main/index.ts 里 mount(ipcMain) 在 createWindow() 之前调用，那时还没有窗口。
 */
function broadcast(event: AgentEvent): void {
  for (const win of BrowserWindow.getAllWindows()) {
    win.webContents.send(IPC.agent.event, event)
  }
}
