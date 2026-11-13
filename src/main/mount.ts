import { IPC } from '../shared/ipc'

/**
 * 事件注册中心
 */
export default function mount(ipcMain: Electron.IpcMain): void {
  ipcMain.on(IPC.ping, () => console.log('pong'))
}
// 渲染 → 主，不等结果：  ipcRenderer.send   ↔  ipcMain.on
// 渲染 → 主，等结果：    ipcRenderer.invoke ↔  ipcMain.handle
// 主 → 渲染：            webContents.send   ↔  ipcRenderer.on
