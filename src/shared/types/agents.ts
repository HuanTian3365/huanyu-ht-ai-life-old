import type { ChatMessage } from './messages'

export type AgentEvent =
  | /** 用户发送消息 */ { type: 'user-message'; conversationId: string; message: ChatMessage }
  | /** Agent开始调用 */ { type: 'assistant-start'; conversationId: string; messageId: string }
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
      message: ChatMessage
    }
  | /** 标题事件 */ { type: 'title'; conversationId: string; title: string }
