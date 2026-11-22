import { agentApi, conversationApi } from '@renderer/lib/ipc'
import { useEffect, useRef, useState } from 'react'
import type { TurnMessage } from '@shared/types/newMessages'
import { MessageEventSend } from '@shared/types/newMessageService'

export interface UseTurnsResult {
  /** 当前对话的历史轮 */
  turns: TurnMessage[]
  /** 对话标题 */
  title: string
  /** 第一次加载,或刚切换对话时为 true */
  isLoading: boolean
  /** 发送状态 true:发送中 false:等待输入 */
  isSending: boolean
  /** 回复状态,Agent是否在进行回复 */
  isReplying: boolean
  /** 读历史失败时的错误 */
  error: string | null
  /** 发送消息 */
  send: (message: MessageEventSend) => Promise<boolean>
  /** 中断消息 */
  abort: () => Promise<void>
}

/**
 * 只负责「读历史轮」。
 *
 * 发送与流式那套还没接到轮结构上，这里不做——等发送链路改造时再补。
 */
export function useTurns(conversationId: string | null): UseTurnsResult {
  /** 当前对话的历史轮 */
  const [turns, setTurns] = useState<TurnMessage[]>([])
  /** 对话标题 */
  const [title, setTitle] = useState('')
  /** 加载状态 */
  const [isLoading, setIsLoading] = useState(true)
  /** 发送状态 */
  const [isSending, setIsSending] = useState(false)
  /** 回复状态 */
  const [isReplying, setIsReplying] = useState(false)
  /** 错误信息 */
  const [error, setError] = useState<string | null>(null)
  /** 当前对话ID */
  const currentIdRef = useRef(conversationId)

  /**
   * 会话窗口监听
   *
   * 监听当前打开的会话窗口,并且拉取该会话的消息轮,且及时丢弃旧数据
   */
  useEffect(() => {
    currentIdRef.current = conversationId
    // 这次结果是否作废
    let cancelled = false
    async function load(): Promise<void> {
      // 初始化
      setTurns([])
      setTitle('')
      setError(null)
      if (conversationId === null) {
        setIsLoading(false)
        return
      }
      setIsSending(false)
      setIsLoading(true)
      // 加载数据
      try {
        const [list, info] = await Promise.all([
          // 获取消息列表
          conversationApi.listMessages(conversationId),
          // 获取会话信息
          conversationApi.getConversation(conversationId)
        ])
        if (cancelled) return
        // 设置消息列表和会话信息
        setTurns(list)
        setTitle(info?.title ?? conversationId)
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

  /** 发送消息 */
  async function send(message: MessageEventSend): Promise<boolean> {
    // 初始化
    if (conversationId === null) return false
    setIsSending(true)
    setError(null)
    // 记录调用时的会话ID
    const targetId = conversationId

    try {
      // 等模型全部说完才返回
      await agentApi.send(targetId, message)
      return true
    } catch {
      // 发送失败,模型会自动落一条错误消息,这里不用管
      return false
    }
  }
  /** 中断消息 */
  async function abort(): Promise<void> {
    if (conversationId === null) return
    await agentApi.abort(conversationId)
  }

  return { turns, title, isLoading, isSending, isReplying, error, send, abort }
}
