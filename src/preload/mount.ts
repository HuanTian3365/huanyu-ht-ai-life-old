import { ipcRenderer } from 'electron'
import { IPC } from '../shared/ipc'

const api = {
  ping: () => ipcRenderer.send(IPC.ping),
  say: (text: string) => ipcRenderer.invoke(IPC.agent.say, text),
  onToken: (cb: (token: string) => void) => {
    const listener = (_e: unknown, token: string): void => cb(token)
    ipcRenderer.on(IPC.agent.token, listener)
    return (): void => {
      ipcRenderer.removeListener(IPC.agent.token, listener)
    }
  }
}
export default api
