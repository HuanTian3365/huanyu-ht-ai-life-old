import type { ActiveStream, AgentEvent } from '@shared/types/agents'
import type { ChatMessage } from '@shared/types/messages'

/**
 * 把增量文本拼到已有 content 上。
 * 单独写一个函数而不是内联断言，是因为 content 可能是空数组，
 * 直接 (content[0] as {text:string}).text 在空数组上会抛错。
 */
function appendDelta(content: ChatMessage['content'], delta: string): ChatMessage['content'] {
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
export function applyAgentEvent(messages: ChatMessage[], event: AgentEvent): ChatMessage[] {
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
      // 标题由 useSessionList 负责，这里不处理
      return messages
  }
}

/**
 * 把「正在生成中的一轮」做成占位消息接到历史末尾。
 * id 必须用 main 侧那个 messageId，后续 delta 才能接上。
 */
export function applySnapshot(messages: ChatMessage[], snapshot: ActiveStream): ChatMessage[] {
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
