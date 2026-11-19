import { sessionApi, agentApi } from '@renderer/lib/ipc'
import { applyAgentEvent } from '@renderer/lib/agentEvent'
import type { ChatMessage } from '@shared/types/messages'
import { useEffect, useRef, useState } from 'react'

export interface UseChatResult {
  /** 当前对话的消息，按顺序排好 */
  messages: ChatMessage[]
  /** 第一次加载、或者刚切换对话时为 true */
  isLoading: boolean
  /** 正在发送（输入框按钮据此在「发送」和「停止」之间切换） */
  isSending: boolean
  error: string | null
  /** 发一条消息。回复不从这里返回，而是通过事件一条条推过来 */
  send: (text: string) => Promise<void>
  /** 停止当前对话的生成 */
  abort: () => Promise<void>
}

/**
 * 一个对话的全部状态：消息列表、发送中、错误、发送、停止。
 * 事件怎么改消息列表，写在 lib/agentEvent.ts 里，这里只负责订阅和转发。
 */
export function useChat(conversationId: string | null): UseChatResult {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSending, setIsSending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  /** 记下当前是哪个对话，异步操作回来后用它判断用户有没有切走 */
  const currentIdRef = useRef(conversationId)

  useEffect(() => {
    currentIdRef.current = conversationId
  }, [conversationId])

  useEffect(() => {
    let cancelled = false

    async function load(): Promise<void> {
      setMessages([])
      // 切换对话时把发送状态清掉。
      // 上一个对话可能还在生成，但它结束时不会去动新对话的状态，所以这里要手动清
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

  useEffect(() => {
    // 一进来就订阅，不能等发送时才订阅：
    // 用户消息一存库就立刻推过来了，晚一步就收不到
    const off = agentApi.onEvent((event) => {
      // 别的对话发来的事件直接忽略（另一个对话可能还在生成）
      if (event.conversationId !== conversationId) return
      setMessages((prev) => applyAgentEvent(prev, event))
    })

    // 返回的函数会在组件卸载时调用，用来取消订阅
    return off
  }, [conversationId])

  async function send(text: string): Promise<void> {
    if (conversationId === null) return
    const targetId = conversationId

    setIsSending(true)
    setError(null)

    try {
      // 等模型全部说完才返回，中间的内容靠事件一条条推过来
      await agentApi.send(targetId, text)
    } catch {
      // 出错了不用管：错误消息已经通过事件显示在气泡里了，
      // 这里再弹一条就重复了。catch 留着是为了不让它变成未处理的错误
    } finally {
      // 用户已经切走了，别去改新对话的状态
      if (currentIdRef.current === targetId) setIsSending(false)
    }
  }

  async function abort(): Promise<void> {
    if (conversationId === null) return
    await agentApi.abort(conversationId)
    // 这里不关发送状态，等真正停下来再关（见 send 的 finally）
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
