import { ElectronAPI } from '@electron-toolkit/preload'

export interface Api {
  ping: () => void
}

declare global {
  interface Window {
    electron: ElectronAPI
    api: Api
  }
}
