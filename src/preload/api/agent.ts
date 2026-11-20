import { ipcRenderer } from 'electron'
import { IPC } from '../../shared/ipc'
import type { AgentEvent, ActiveStream } from '../../shared/types/agents'

const agentApi = {
  send: (conversationId: string, text: string): Promise<void> =>
    ipcRenderer.invoke(IPC.agent.send, conversationId, text),

  abort: (conversationId: string): Promise<void> =>
    ipcRenderer.invoke(IPC.agent.abort, conversationId),

  /**
   * 订阅 agent 事件，返回取消订阅函数。
   * 调用方必须在 useEffect 的 cleanup 里执行它，否则热更新会累积监听器。
   */
  onEvent: (callback: (event: AgentEvent) => void): (() => void) => {
    const listener = (_event: Electron.IpcRendererEvent, payload: AgentEvent): void => {
      callback(payload)
    }
    ipcRenderer.on(IPC.agent.event, listener)
    return (): void => {
      ipcRenderer.removeListener(IPC.agent.event, listener)
    }
  },

  snapshot: (conversationId: string): Promise<ActiveStream | null> =>
    ipcRenderer.invoke(IPC.agent.snapshot, conversationId)
}

export default agentApi
