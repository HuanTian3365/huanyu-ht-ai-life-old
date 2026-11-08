import { contextBridge, ipcRenderer, IpcRendererEvent } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'
import { IPC } from '../shared/ipc';

// 这里定义要暴露给渲染进程（页面）的自定义 API。
// ⚠️ 每加一个方法，就等于给页面多开一道通往主进程能力的门，
//    所以只暴露真正需要的、参数受控的方法（权限最小化）。
// 现在它是空的：界面端还什么都没有被授权。
// 典型写法（将来会用到）：
//   const api = {
//     say: (text: string) => ipcRenderer.invoke('say', text)   // 名字是唯一纽带
//   }
const api = {
  say: (text: string): Promise<string> => ipcRenderer.invoke('say', text),
  chat: {
    send: (text: string): Promise<{ ok: boolean; reply?: string; error?: string }> =>
      ipcRenderer.invoke(IPC.chatSend, text),

    abort: (): void => ipcRenderer.send(IPC.chatAbort),

    history: () => ipcRenderer.invoke(IPC.chatHistory),

    /** 返回取消订阅函数 —— React useEffect 必须靠它清理 */
    onToken: (cb: (chunk: string) => void): (() => void) => {
      const listener = (_e: IpcRendererEvent, chunk: string): void => cb(chunk)
      ipcRenderer.on(IPC.chatToken, listener)
      return () => ipcRenderer.removeListener(IPC.chatToken, listener)
    }
  }
}

// 只有在开启「上下文隔离」（contextIsolation，Electron 12+ 默认开启）时，
// 才需要通过 contextBridge 把 API 挂到页面的 window 上。
// 如果关掉隔离（不安全，不推荐），页面和 preload 共享同一个全局对象，直接赋值即可。
if (process.contextIsolated) {
  try {
    // electronAPI 是 @electron-toolkit/preload 提供的通用工具集，
    // 里面有 ipcRenderer、process.versions、webFrame 等，模板用它省事。
    // 注意：它有意暴露了原始 ipcRenderer，等于给了一道较宽的门；
    // 将来做权限收紧时，可能要把这个换成自己筛过的方法。
    contextBridge.exposeInMainWorld('electron', electronAPI)
    // 自定义 API 单独挂在一个命名空间下，避免和 'electron' 混在一起。
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    // 常见原因：同一个 key 被重复暴露（例如热更新时 preload 被执行了两次）。
    console.error(error)
  }
} else {
  // @ts-ignore （类型声明写在 src/preload/index.d.ts 里）
  window.electron = electronAPI
  // @ts-ignore （类型声明写在 src/preload/index.d.ts 里）
  window.api = api
}
