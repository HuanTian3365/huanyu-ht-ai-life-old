import { IPC } from '../shared/ipc'
import registerAgentIpc from './ipc/agent'
import registerDialogIpc from './ipc/dialog'
import registerSessionIpc from './ipc/session'

// 渲染 → 主，不等结果：  ipcRenderer.send   ↔  ipcMain.on
// 渲染 → 主，等结果：    ipcRenderer.invoke ↔  ipcMain.handle
// 主 → 渲染：            webContents.send   ↔  ipcRenderer.on

/**
 * 事件注册中心。
 * 只负责把各领域的 handler 挂上去，具体实现都在 ipc/ 下，一个领域一个文件。
 */
export default function mount(ipcMain: Electron.IpcMain): void {
  // 测试连通性
  ipcMain.on(IPC.ping, () => console.log('pong'))

  registerAgentIpc(ipcMain)
  registerSessionIpc(ipcMain)
  registerDialogIpc(ipcMain)
}
