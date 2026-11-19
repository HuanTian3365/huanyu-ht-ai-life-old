import { sessionApi, agentApi } from '@renderer/lib/ipc'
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
 * 把增量文本拼到已有 content 上。
 * 单独写一个函数而不是内联断言，是因为 content 可能是空数组，
 * 直接 (content[0] as {text:string}).text 在空数组上会抛错。
 */
function appendDelta(content: ChatMessage['content'], delta: string): ChatMessage['content'] {
  const first = content[0]
  if (first !== undefined && first.type === 'text') {
    return [{ type: 'text', text: first.text + delta }]
  }
  return [{ type: 'text', text: delta }]
}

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

      switch (event.type) {
        case 'user-message':
          // 去重：切对话时 listMessages 可能已经拉到了这条，
          // 事件晚到就会重复 append
          setMessages((prev) =>
            prev.some((m) => m.id === event.message.id) ? prev : [...prev, event.message]
          )
          break

        case 'assistant-start':
          setMessages((prev) => [
            ...prev,
            {
              id: event.messageId,
              conversationId: event.conversationId,
              // 占位消息还没落库，拿不到真 seq。
              // 用最大值垫底，任何按 seq 排序的地方它都排最后；
              // assistant-end 会用库里那条整条替换，seq 自动归位。
              seq: Number.MAX_SAFE_INTEGER,
              role: 'assistant',
              content: [{ type: 'text', text: '' }],
              status: 'done',
              toolCallId: null,
              metadata: null,
              createdAt: Date.now()
            }
          ])
          break

        case 'assistant-delta':
          setMessages((prev) =>
            prev.map((m) =>
              m.id === event.messageId ? { ...m, content: appendDelta(m.content, event.text) } : m
            )
          )
          break

        case 'assistant-end':
          setMessages((prev) => {
            // 找到占位消息就整条替换成库里的真身（含真 seq / metadata）
            const exists = prev.some((m) => m.id === event.messageId)
            if (exists) {
              return prev.map((m) => (m.id === event.messageId ? event.message : m))
            }
            // 找不到说明中途切走又切回来了，占位消息已经被 listMessages 覆盖掉。
            // 直接追加，保证最终能看到这条消息。
            return [...prev, event.message]
          })
          break

        case 'title':
          // 标题由 useSessionList 负责，这里不处理
          break
      }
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
