import type { ChatMessage } from '@shared/types/messages'

/** 人格设定。现在还是空的，属于「然后才是幻雨」的阶段 */
// const PERSONA = ''

/** 摘要消息的固定 id，方便识别 */
export const SUMMARY_MESSAGE_ID = 'compacted-summary'

export interface ContextSummary {
  text: string
  cursor: number | null
}

/**
 * 构建上下文。
 *
 * - 有摘要：把摘要做成一条 `role: 'user'` 的 `<compacted-summary>` 消息放在最前面
 * - 有 cursor：`seq <= cursor` 的消息不再进上下文（原文仍在库里，随时可回滚重跑）
 */
export function buildContext(history: ChatMessage[], summary?: ContextSummary): ChatMessage[] {
  const cursor = summary?.cursor ?? null
  const visible = cursor === null ? history : history.filter((message) => message.seq > cursor)

  if (summary === undefined || summary.text.trim() === '') return visible

  const summaryMessage: ChatMessage = {
    id: SUMMARY_MESSAGE_ID,
    conversationId: visible[0]?.conversationId ?? '',
    seq: Number.MIN_SAFE_INTEGER,
    role: 'user',
    content: [{ type: 'text', text: `<compacted-summary>\n${summary.text}\n</compacted-summary>` }],
    status: 'done',
    toolCallId: null,
    metadata: null,
    createdAt: 0
  }

  return [summaryMessage, ...visible]
}
