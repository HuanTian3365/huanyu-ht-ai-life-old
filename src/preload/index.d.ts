import { ElectronAPI } from '@electron-toolkit/preload'

export interface ChatApi {
  send(text: string): Promise<{ ok: boolean; reply?: string; error?: string }>
  abort(): void
  history(): Promise<StoredEvent[]>
  onToken(cb: (chunk: string) => void): () => void
}

export interface Api {
  say: (text: string) => Promise<string>
  chat: ChatApi
}

declare global {
  interface Window {
    electron: ElectronAPI
    api: Api
  }
}
