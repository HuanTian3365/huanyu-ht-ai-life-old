/** 对话列表-消息类型 */
export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  time: string
}

/** 对话状态
 * - input: 输入中
 * - send: 发送中
 */
export type ChatSendStatus = 'input' | 'send'
