import type { MessageView, ContentBlock } from './messages'

/** Agent事件 */
export type AgentEvent =
  | /** 用户发送消息 */ {
      type: 'user-message'
      conversationId: string
      message: MessageView
    }
  | /** Agent开始调用 */ {
      type: 'assistant-start'
      conversationId: string
      messageId: string
    }
  | /** Agent回推流式 */ {
      type: 'assistant-delta'
      conversationId: string
      messageId: string
      text: string
    }
  | /** Agent结束输出 */ {
      type: 'assistant-end'
      conversationId: string
      messageId: string
      message: MessageView
    }
  | /** 标题事件 */ {
      type: 'title'
      conversationId: string
      title: string
    }
  | /** 开始执行一个工具调用 */ {
      type: 'tool-start'
      conversationId: string
      toolCallId: string
      name: string
    }
  | /** 一个工具调用结束，message 是落库后的 tool 消息 */ {
      type: 'tool-end'
      conversationId: string
      toolCallId: string
      message: MessageView
    }

/** 正在生成中的一轮的快照（进程内，应用重启即失效） */
export interface ActiveStream {
  conversationId: string
  /** 必须等于 core 生成的 assistantId，占位消息靠它接住后续 delta */
  messageId: string
  blocks: ContentBlock[]
  startedAt: number
}
