import { conversationApi, agentApi } from '@renderer/lib/ipc'
import { useEffect, useRef, useState } from 'react'
import type { MessageView } from '@shared/types/messages'
import type { ActiveStream, AgentEvent } from '@shared/types/agents'

export interface UseChatResult {
  /** 当前对话的消息，按顺序排好 */
  messages: MessageView[]
  /** 第一次加载、或者刚切换对话时为 true */
  isLoading: boolean
  /** 发生状态 true:发送中 false:等待输入 */
  isSending: boolean
  /** 错误信息 */
  error: string | null
  /** 发一条消息。回复不从这里返回，而是通过事件一条条推过来 */
  send: (text: string) => Promise<boolean>
  /** 停止当前对话的生成 */
  abort: () => Promise<void>
}

/** 一个对话的全部状态：消息列表、发送中、错误、发送、停止 */
export function useChat(conversationId: string | null): UseChatResult {
  // 消息列表|加载状态|发送中|错误
  const [messages, setMessages] = useState<MessageView[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSending, setIsSending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  /** 当前对话,异步操作后判断用户是否切对话 */
  const currentIdRef = useRef(conversationId)

  // 监听会话ID变动
  useEffect(() => {
    currentIdRef.current = conversationId
  }, [conversationId])

  // 切换对话时重新加载
  useEffect(() => {
    let cancelled = false
    // 加载历史消息记录
    async function load(): Promise<void> {
      setMessages([])
      // 切换对话时把发送状态清掉,上一个对话可能还在生成，但它结束时不会去动新对话的状态，所以这里要手动清
      setIsSending(false)

      if (conversationId == null) {
        setIsLoading(false)
        return
      }

      setIsLoading(true)
      setError(null)

      try {
        const [res, snap] = await Promise.all([
          conversationApi.listMessages(conversationId),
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

  // 订阅Agent输出
  useEffect(() => {
    const off = agentApi.onEvent((event) => {
      // 别的对话发来的事件直接忽略（另一个对话可能还在生成）
      if (event.conversationId !== conversationId) return
      setMessages((prev) => applyAgentEvent(prev, event))
      if (event.type === 'assistant-end') setIsSending(false)
    })

    // 返回的函数会在组件卸载时调用，用来取消订阅
    return off
  }, [conversationId])

  // 发送消息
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

  // 中断对话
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

/**
 * 把增量文本拼到已有 content 上。
 * 单独写一个函数而不是内联断言，是因为 content 可能是空数组，
 * 直接 (content[0] as {text:string}).text 在空数组上会抛错。
 */
function appendDelta(content: MessageView['content'], delta: string): MessageView['content'] {
  const last = content[content.length - 1]
  if (last !== undefined && last.type === 'text') {
    return [...content.slice(0, -1), { type: 'text', text: last.text + delta }]
  }
  return [...content, { type: 'text', text: delta }]
}

/**
 * 把一条 agent 事件应用到消息数组上，返回新数组。
 *
 * 纯函数：不读 state、不调 setState，可以脱离 React 单独验证。
 * 所有「事件怎么改列表」的规则都收在这里，useChat 只负责订阅和过滤。
 */
function applyAgentEvent(messages: MessageView[], event: AgentEvent): MessageView[] {
  switch (event.type) {
    case 'user-message':
      // 去重：切对话时 listMessages 可能已经拉到了这条，事件晚到就会重复 append
      return messages.some((m) => m.id === event.message.id)
        ? messages
        : [...messages, event.message]

    case 'assistant-start':
      return [
        ...messages,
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
      ]

    case 'assistant-delta':
      return messages.map((m) =>
        m.id === event.messageId ? { ...m, content: appendDelta(m.content, event.text) } : m
      )

    case 'assistant-end': {
      // 找到占位消息就整条替换成库里的真身（含真 seq / metadata）
      const exists = messages.some((m) => m.id === event.messageId)
      if (exists) {
        return messages.map((m) => (m.id === event.messageId ? event.message : m))
      }
      // 找不到说明中途切走又切回来了，占位消息已经被 listMessages 覆盖掉。
      // 直接追加，保证最终能看到这条消息。
      return [...messages, event.message]
    }
    case 'tool-start':
      // 工具开始执行：暂不改列表，结果到达时由 tool-end 追加
      // TODO(后期): 在对应 tool-call block 旁显示「执行中」
      return messages

    case 'tool-end':
      // 与 user-message 同理去重：刷新后重新拉过库就不重复追加
      return messages.some((m) => m.id === event.message.id)
        ? messages
        : [...messages, event.message]
    case 'title':
      // 标题由 useConversationList 负责，这里不处理
      return messages
  }
}

/**
 * 把「正在生成中的一轮」做成占位消息接到历史末尾。
 * id 必须用 main 侧那个 messageId，后续 delta 才能接上。
 */
function applySnapshot(messages: MessageView[], snapshot: ActiveStream): MessageView[] {
  if (messages.some((m) => m.id === snapshot.messageId)) return messages
  return [
    ...messages,
    {
      id: snapshot.messageId,
      conversationId: snapshot.conversationId,
      seq: Number.MAX_SAFE_INTEGER,
      role: 'assistant',
      content: snapshot.blocks,
      status: 'done',
      toolCallId: null,
      metadata: null,
      createdAt: snapshot.startedAt
    }
  ]
}
