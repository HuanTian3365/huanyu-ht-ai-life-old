import { conversationApi } from '@renderer/lib/ipc'
import { useEffect, useState } from 'react'
import type { TurnMessage } from '@shared/types/newMessages'

export interface UseTurnsResult {
  /** 当前对话的历史轮 */
  turns: TurnMessage[]
  /** 对话标题 */
  title: string
  /** 第一次加载、或刚切换对话时为 true */
  isLoading: boolean
  /** 读历史失败时的错误 */
  error: string | null
}

/**
 * 只负责「读历史轮」。
 *
 * 发送与流式那套还没接到轮结构上，这里不做——等发送链路改造时再补。
 */
export function useTurns(conversationId: string | null): UseTurnsResult {
  const [turns, setTurns] = useState<TurnMessage[]>([])
  const [title, setTitle] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // 切换对话时自动重载消息列表以及当前对话信息
  useEffect(() => {
    let cancelled = false

    async function load(): Promise<void> {
      setTurns([])
      setTitle('')
      setError(null)

      if (conversationId === null) {
        setIsLoading(false)
        return
      }

      setIsLoading(true)
      try {
        const [list, info] = await Promise.all([
          conversationApi.listMessages(conversationId),
          conversationApi.getConversation(conversationId)
        ])
        if (cancelled) return
        setTurns(list)
        setTitle(info?.title ?? '')
      } catch (err) {
        if (cancelled) return
        setError(err instanceof Error ? err.message : String(err))
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [conversationId])

  return { turns, title, isLoading, error }
}
