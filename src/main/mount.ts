import { say } from '../core'
import { IPC } from '../shared/ipc'

/**
 * 事件注册中心
 */
export default function mount(ipcMain: Electron.IpcMain): void {
  // 测试连通性
  ipcMain.on(IPC.ping, () => console.log('pong'))
  // 发送对话
  ipcMain.handle(IPC.agent.say, async (event, content: string) => {
    const wc = event.sender
    for await (const token of say(content)) {
      if (wc.isDestroyed()) break
      wc.send(IPC.agent.token, token)
    }
    return { ok: true }
  })
}
// 渲染 → 主，不等结果：  ipcRenderer.send   ↔  ipcMain.on
// 渲染 → 主，等结果：    ipcRenderer.invoke ↔  ipcMain.handle
// 主 → 渲染：            webContents.send   ↔  ipcRenderer.on
