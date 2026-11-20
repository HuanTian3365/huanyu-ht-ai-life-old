import { sessionApi, agentApi } from '@renderer/lib/ipc'
import { applyAgentEvent, applySnapshot } from '@renderer/lib/agentEvent'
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
  send: (text: string) => Promise<boolean>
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
        const [res, snap] = await Promise.all([
          sessionApi.listMessages(conversationId),
          agentApi.snapshot(conversationId)
        ])
        if (cancelled) return
        setMessages(snap === null ? res : applySnapshot(res, snap))
        // 后端还在跑 → 按钮显示「停止」而不是「发送」
        setIsSending(snap !== null)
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
      if (event.type === 'assistant-end') setIsSending(false)
    })

    // 返回的函数会在组件卸载时调用，用来取消订阅
    return off
  }, [conversationId])

  async function send(text: string): Promise<boolean> {
    if (conversationId === null) return false
    const targetId = conversationId

    setIsSending(true)
    setError(null)

    try {
      // 等模型全部说完才返回，中间的内容靠事件一条条推过来
      await agentApi.send(targetId, text)
      return true
    } catch (err) {
      // 走到这里的都是「没发出去」。模型报错时 loop 会先落一条 error 消息，
      // 气泡里已经看得到，这里再补一条顶部提示是为了 main 侧拒绝的情况
      //（例如该对话正在生成中），否则用户会看到「点了没反应」。
      if (currentIdRef.current === targetId) {
        setError(err instanceof Error ? err.message : String(err))
      }
      return false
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
