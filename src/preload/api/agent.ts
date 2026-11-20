import { ipcRenderer } from 'electron'
import { IPC } from '../../shared/ipc'
import type { AgentEvent, ActiveStream } from '../../shared/types/agents'

const agentApi = {
  // to main -> 发送对话
  send: (conversationId: string, text: string): Promise<void> =>
    ipcRenderer.invoke(IPC.agent.send, conversationId, text),
  // to main -> 中断对话
  abort: (conversationId: string): Promise<void> =>
    ipcRenderer.invoke(IPC.agent.abort, conversationId),
  // from main -> 监听对话事件
  onEvent: (callback: (event: AgentEvent) => void): (() => void) => {
    const listener = (_event: Electron.IpcRendererEvent, payload: AgentEvent): void => {
      callback(payload)
    }
    ipcRenderer.on(IPC.agent.event, listener)
    return (): void => {
      ipcRenderer.removeListener(IPC.agent.event, listener)
    }
  },
  // to main -> 获取对话快照
  snapshot: (conversationId: string): Promise<ActiveStream | null> =>
    ipcRenderer.invoke(IPC.agent.snapshot, conversationId)
}

export default agentApi
