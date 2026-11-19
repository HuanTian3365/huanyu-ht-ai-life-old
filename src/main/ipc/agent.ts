import { BrowserWindow } from 'electron'
import { IPC } from '../../shared/ipc'
import type { AgentEvent } from '../../shared/types/agents'
import { sendMessage } from '../../core'

/** 正在生成中的对话 → 它的 AbortController */
const running = new Map<string, AbortController>()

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

export default function registerAgentIpc(ipcMain: Electron.IpcMain): void {
  // 发送对话：流结束后才返回，中间过程靠 agent:event 推送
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
}
