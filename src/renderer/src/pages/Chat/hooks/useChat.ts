import { sessionApi } from '@renderer/lib/ipc'
import type { ChatMessage } from '@shared/types/messages'
import { useEffect, useState } from 'react'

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

export function useChat(conversationId: string | null): UseChatResult {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSending, setIsSending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    // 每次 effect 执行都新建一份，各实例互不影响；cleanup 负责把旧实例标记为过期
    let cancelled = false

    async function load(): Promise<void> {
      // 先清空，避免切换对话时闪一下上一个对话的内容
      setMessages([])

      if (conversationId == null) {
        setIsLoading(false)
        return
      }

      setIsLoading(true)
      setError(null)

      try {
        const res = await sessionApi.listMessages(conversationId)
        // 请求回来时这个 effect 可能已经过期（用户已切到别的对话），丢弃结果
        if (cancelled) return
        setMessages(res)
        setError(null)
      } catch (err) {
        if (cancelled) return
        setError(err instanceof Error ? err.message : String(err))
      } finally {
        // 旧请求不该提前结束新对话的加载态
        if (!cancelled) setIsLoading(false)
      }
    }

    void load()

    return () => {
      cancelled = true
    }
  }, [conversationId])

  async function send(text: string): Promise<void> {
    if (conversationId === null) return
    setIsSending(true)
    try {
      const res = await sessionApi.appendMessage(conversationId, {
        role: 'user',
        content: [{ type: 'text', text }],
        status: 'done'
      })
      setError(null)
      // 函数式更新：闭包里的 messages 可能是旧快照，连续发送会吞掉前一条
      setMessages((prev) => [...prev, res])
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setIsSending(false)
    }
  }

  return {
    messages,
    isLoading,
    isSending,
    error,
    send
  }
}
