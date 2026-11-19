import { sessionApi, agentApi } from '@renderer/lib/ipc'
import { applyAgentEvent } from '@renderer/lib/chat'
import type { ChatMessage } from '@shared/types/messages'
import { useEffect, useRef, useState } from 'react'

export interface UseChatResult {
  /** 当前对话的消息，按 seq 升序 */
  messages: ChatMessage[]
  /** 首次加载 / 切换对话时为 true */
  isLoading: boolean
  /** 发送中（Composer 用它切按钮形态） */
  isSending: boolean
  error: string | null
  /** 发一条用户消息，真正的回复通过 agent 事件推回来 */
  send: (text: string) => Promise<void>
  /** 停止当前对话的生成 */
  abort: () => Promise<void>
}

/**
 * 单个对话的状态编排：加载历史、订阅事件、发送、中断。
 * 「事件怎么改消息列表」的规则在 lib/chat.ts 的 applyAgentEvent 里，这里只做转发。
 */
export function useChat(conversationId: string | null): UseChatResult {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSending, setIsSending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  /** 记录当前对话，供异步回调判断「自己是否已经过期」 */
  const currentIdRef = useRef(conversationId)

  useEffect(() => {
    currentIdRef.current = conversationId
  }, [conversationId])

  /** ============ 一、加载历史 ============ */
  useEffect(() => {
    let cancelled = false

    async function load(): Promise<void> {
      setMessages([])
      // 切换对话时把发送态也清掉：上一个对话的流可能还在跑，
      // 它的 finally 会因为 currentIdRef 不匹配而跳过，这里的重置就是兜底
      setIsSending(false)

      if (conversationId == null) {
        setIsLoading(false)
        return
      }

      setIsLoading(true)
      setError(null)

      try {
        const res = await sessionApi.listMessages(conversationId)
        if (cancelled) return
        setMessages(res)
        setError(null)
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

  /** ============ 二、订阅 agent 事件 ============ */
  useEffect(() => {
    // 挂载即订阅，不能等到 send 里才订阅：
    // user-message 在 appendMessage 之后立刻推送，晚一步就漏了
    const off = agentApi.onEvent((event) => {
      // 不是当前对话的事件一律丢弃（另一个对话的流可能还在跑）
      if (event.conversationId !== conversationId) return
      setMessages((prev) => applyAgentEvent(prev, event))
    })

    // 返回的取消订阅函数直接交给 effect 的 cleanup
    return off
  }, [conversationId])

  /** ============ 三、发送 ============ */
  async function send(text: string): Promise<void> {
    if (conversationId === null) return
    const targetId = conversationId

    setIsSending(true)
    setError(null)

    try {
      // 流结束后才 resolve，中间过程全靠事件推
      await agentApi.send(targetId, text)
    } catch {
      // 错误已经通过 assistant-end 事件显示在气泡里了，
      // 这里再弹一条横幅是重复的。catch 保留是为了吞掉 rejection。
    } finally {
      // 切走了就别动新对话的发送态
      if (currentIdRef.current === targetId) setIsSending(false)
    }
  }

  async function abort(): Promise<void> {
    if (conversationId === null) return
    await agentApi.abort(conversationId)
    // 注意：这里不 setIsSending(false)
  }

  return {
    messages,
    isLoading,
    isSending,
    error,
    send,
    abort
  }
}
