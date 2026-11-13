import { ipcRenderer } from 'electron'
import { IPC } from '../shared/ipc'

const api = {
  ping: () => ipcRenderer.send(IPC.ping)
}
export default api
