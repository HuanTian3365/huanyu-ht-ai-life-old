import { HumanMessage, SystemMessage } from '@langchain/core/messages'
import type { ChatMessage } from '@shared/types/messages'
import { getRepository } from '@core/db'
import { getModel } from '@core/llm/model'
import { estimateHistoryTokens, estimateTokens } from '@core/llm/tokens'

/**
 * 摘要提示词。第一人称——第三人称产出「对话记录」，第一人称才产出「记忆」。
 * 只保留会影响后续对话的事实，不复述原话。
 */
const SUMMARY_SYSTEM_PROMPT = [
  '你正在整理自己的记忆。把给定的对话压缩成一段第一人称的备忘，供你之后继续和对方聊天时参考。',
  '只保留会影响后续对话的事实：对方是谁、说过什么、已经答应了什么、进行到哪一步、还有哪些没做完。',
  '不要复述原话，不要加评论，不要写「用户」「助手」这类第三人称称呼。控制在 400 字以内。'
].join('\n')

export interface CompactionOutcome {
  /** 是否真的压了 */
  compacted: boolean
  summary: string | null
  cursor: number | null
  summaryTokens: number | null
}

/** 把一条消息压成纯文本，喂给摘要模型 */
function toPlainText(message: ChatMessage): string {
  const parts: string[] = []
  for (const block of message.content) {
    if (block.type === 'text') parts.push(block.text)
    else if (block.type === 'tool-call') parts.push(`[调用工具 ${block.name} ${block.arguments}]`)
    else if (block.type === 'error') parts.push(`[错误 ${block.message}]`)
    // reasoning 不进摘要：它只影响单轮，不构成记忆
  }
  if (parts.length === 0) return ''
  return `${message.role}: ${parts.join(' ')}`
}

/**
 * 压力检测 + 压缩。
 *
 * 触发：未摘要部分的估算 token 超过 triggerTokens。
 * 保留：从最后一条往前累计，攒够 keepTokens 就停，更早的才压。
 * 原文**不删**，只把 cursor 推进到被压的最后一条 seq；之后 buildContext 按 cursor 过滤。
 */
export async function maybeCompact(
  conversationId: string,
  history: readonly ChatMessage[],
  triggerTokens: number,
  keepTokens: number
): Promise<CompactionOutcome> {
  const repo = getRepository()
  const current = await repo.getConversationSummary(conversationId)
  const cursor = current.cursor ?? 0
  const pending = history.filter((message) => message.seq > cursor)

  if (pending.length === 0) {
    return {
      compacted: false,
      summary: current.summary,
      cursor: current.cursor,
      summaryTokens: current.tokens
    }
  }
  if (estimateHistoryTokens(pending) <= triggerTokens) {
    return {
      compacted: false,
      summary: current.summary,
      cursor: current.cursor,
      summaryTokens: current.tokens
    }
  }

  // 从后往前攒够保留预算，切点之前的就是要压的
  let kept = 0
  let cutIndex = pending.length
  for (let i = pending.length - 1; i >= 0; i -= 1) {
    const message = pending[i]
    if (message === undefined) break
    kept += estimateHistoryTokens([message])
    if (kept >= keepTokens) {
      cutIndex = i
      break
    }
    cutIndex = i
  }

  const toCompact = pending.slice(0, cutIndex)
  if (toCompact.length === 0) {
    return {
      compacted: false,
      summary: current.summary,
      cursor: current.cursor,
      summaryTokens: current.tokens
    }
  }

  const transcript = toCompact
    .map(toPlainText)
    .filter((line) => line !== '')
    .join('\n')

  const model = await getModel()
  const response = await model.invoke([
    new SystemMessage(SUMMARY_SYSTEM_PROMPT),
    new HumanMessage(
      [
        current.summary !== null ? `【之前的记忆】\n${current.summary}` : '【之前的记忆】\n（无）',
        `【需要并入记忆的新对话】\n${transcript}`
      ].join('\n\n')
    )
  ])

  const summary =
    typeof response.content === 'string'
      ? response.content
      : response.content
          .filter((block) => block.type === 'text')
          .map((block) => (block.type === 'text' ? block.text : ''))
          .join('\n')

  const trimmed = summary.trim()
  if (trimmed === '') {
    return {
      compacted: false,
      summary: current.summary,
      cursor: current.cursor,
      summaryTokens: current.tokens
    }
  }

  const lastCompactedSeq = toCompact[toCompact.length - 1]?.seq ?? cursor
  const summaryTokens = estimateTokens(trimmed)
  await repo.updateConversationSummary(conversationId, {
    summary: trimmed,
    cursor: lastCompactedSeq,
    tokens: summaryTokens
  })

  return { compacted: true, summary: trimmed, cursor: lastCompactedSeq, summaryTokens }
}
