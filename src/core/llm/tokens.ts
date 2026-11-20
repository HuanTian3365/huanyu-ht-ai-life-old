import type { ChatMessage } from '@shared/types/messages'

/** CJK 字符：按 1 字符 = 1 token 保守估 */
const CJK = /[\u3000-\u9fff\uf900-\ufaff\uff00-\uffef]/

/**
 * token 估算。
 *
 * 只用启发式，但方向必须**高估**：DSH 的「4 字符 = 1 token」对中文低估 2~4 倍，
 * 结果是「以为还早」然后直接撞 overflow。中文按 1 字符 1 token 最稳。
 */
export function estimateTokens(text: string): number {
  let cjk = 0
  let other = 0
  for (const ch of text) {
    if (CJK.test(ch)) cjk += 1
    else other += 1
  }
  return cjk + Math.ceil(other / 4)
}

/** 估算一条消息：所有 block 的文本都算（reasoning 也占上下文） */
export function estimateMessageTokens(message: ChatMessage): number {
  let total = 8 // 结构性开销（role / 分隔）
  for (const block of message.content) {
    if (block.type === 'text' || block.type === 'reasoning') total += estimateTokens(block.text)
    else if (block.type === 'tool-call') {
      total += estimateTokens(block.name) + estimateTokens(block.arguments)
    } else if (block.type === 'error') total += estimateTokens(block.message)
    else total += 16
  }
  return total
}

/** 估算一批消息 */
export function estimateHistoryTokens(messages: readonly ChatMessage[]): number {
  let total = 0
  for (const message of messages) total += estimateMessageTokens(message)
  return total
}
