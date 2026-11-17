import { ChatMessage } from '@shared/types/messages'

export interface UseChatResult {
  /** 当前对话的消息，按 seq 升序 */
  messages: ChatMessage[]
  /** 首次加载 / 切换对话时为 true */
  isLoading: boolean
  /** 发送中（Composer 用它切按钮形态） */
  isSending: boolean
  error: string | null
  /** 发一条用户消息：落库 + 本地追加。V0.1 不调模型，B3 再接 */
  send: (text: string) => Promise<void>
}

export function useChat(conversationId: string | null): UseChatResult {}
