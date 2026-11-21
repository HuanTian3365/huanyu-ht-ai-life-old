import { BrowserWindow } from 'electron'
import { IPC } from '../../../shared/ipc'
import type { AgentEvent } from '../../../shared/types/agents'
import type { ContentBlock } from '../../../shared/types/messages'
import { sendMessage } from '../../../core/export'

/** 正在生成中的对话 → 它的 AbortController */
const running = new Map<string, AbortController>()

/** 正在生成中的一轮 → 已生成的内容。assistant-start 建、assistant-end 删 */
interface LiveStream {
  conversationId: string
  blocks: ContentBlock[]
}
const live = new Map<string, LiveStream>()

/** 把一段 delta 追加到最后一个 text block 上 */
function appendDeltaText(blocks: ContentBlock[], text: string): ContentBlock[] {
  const last = blocks[blocks.length - 1]
  if (last !== undefined && last.type === 'text') {
    return [...blocks.slice(0, -1), { type: 'text', text: last.text + text }]
  }
  return [...blocks, { type: 'text', text }]
}

/** 把一段思考追加到开头的 reasoning block 上（思考永远排在正文上面） */
function appendReasoningText(blocks: ContentBlock[], text: string): ContentBlock[] {
  const first = blocks[0]
  if (first !== undefined && first.type === 'reasoning') {
    return [{ type: 'reasoning', text: first.text + text }, ...blocks.slice(1)]
  }
  return [{ type: 'reasoning', text }, ...blocks]
}

/**
 * 把 core 推出来的事件转发给所有渲染进程。
 * 用 getAllWindows() 而不是把窗口实例传进 mount()，
 * 因为 main/index.ts 里 mount(ipcMain) 在 createWindow() 之前调用，那时还没有窗口。
 */
function broadcast(event: AgentEvent): void {
  switch (event.type) {
    case 'assistant-start':
      live.set(event.conversationId, {
        conversationId: event.conversationId,
        blocks: []
      })
      break
    case 'assistant-delta': {
      // 一个会话同时只有一轮：running 挡住了并发，这里不用再靠消息 id 区分
      const current = live.get(event.conversationId)
      if (current !== undefined) current.blocks = appendDeltaText(current.blocks, event.text)
      break
    }
    case 'reasoning-delta': {
      const current = live.get(event.conversationId)
      if (current !== undefined) current.blocks = appendReasoningText(current.blocks, event.text)
      break
    }
    case 'tool-start': {
      // 工具调用也记进快照：切回对话时占位气泡要能重建出同样的一块
      const current = live.get(event.conversationId)
      if (current !== undefined) {
        current.blocks = [
          ...current.blocks,
          {
            type: 'tool',
            id: event.id,
            name: event.name,
            args: event.args,
            result: null,
            status: 'running'
          }
        ]
      }
      break
    }
    case 'tool-end': {
      const current = live.get(event.conversationId)
      if (current !== undefined) {
        current.blocks = current.blocks.map((block) =>
          block.type === 'tool' && block.id === event.id
            ? { ...block, result: event.result, status: event.status }
            : block
        )
      }
      break
    }
    case 'assistant-end':
      live.delete(event.conversationId)
      break
    default:
      break
  }

  for (const win of BrowserWindow.getAllWindows()) {
    win.webContents.send(IPC.agent.event, event)
  }
}

export default function registerAgentIpc(ipcMain: Electron.IpcMain): void {
  // 发送对话：流结束后才返回，中间过程靠 agent:event 推送
  ipcMain.handle(IPC.agent.send, async (_event, conversationId: unknown, text: unknown) => {
    if (typeof conversationId !== 'string' || conversationId.trim() === '') {
      throw new Error('agent.send: conversationId 必须是非空字符串')
    }
    if (typeof text !== 'string' || text.trim() === '') {
      throw new Error('agent.send: text 必须是非空字符串')
    }
    // 同一对话不允许并发：两条流交错落库会把消息顺序搅乱
    if (running.has(conversationId)) {
      throw new Error('该对话正在生成中，请先停止')
    }
    const controller = new AbortController()
    running.set(conversationId, controller)

    try {
      return await sendMessage(conversationId, text, broadcast, controller.signal)
    } finally {
      // 成功、失败、中断都必须清理，否则这个对话永远发不出下一条
      running.delete(conversationId)
    }
  })

  ipcMain.handle(IPC.agent.abort, (_event, conversationId: unknown) => {
    if (typeof conversationId !== 'string') {
      throw new Error('agent.abort: conversationId 必须是字符串')
    }
    // 没有正在跑的流就算了，不报错
    running.get(conversationId)?.abort()
  })

  ipcMain.handle(IPC.agent.snapshot, (_event, conversationId: unknown) => {
    if (typeof conversationId !== 'string' || conversationId.trim() === '') {
      throw new Error('agent.snapshot: conversationId 必须是非空字符串')
    }
    // 流已经结束就不给快照：那一轮已经落库，客户端重读历史就能拿到，
    // 再补一条占位会变成永远填不上的空气泡
    return running.has(conversationId) ? (live.get(conversationId) ?? null) : null
  })
}
