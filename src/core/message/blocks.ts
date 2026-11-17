import type { ContentBlock } from '../../shared/types/messages'

/**
 * 运行时认识的 block 类型集合。
 * 必须与 types/message.ts 的 ContentBlock 联合类型保持一致；
 * 两者不同步时以本集合为准（联合类型只做编译期提示）。
 */
export const KNOWN_BLOCK_TYPES: ReadonlySet<string> = new Set<string>([
  'text',
  'reasoning',
  'tool-call',
  'error',
  'unknown',
  'diff',
  'approval',
  'plan',
  'image',
  'citation',
  'question'
] satisfies ContentBlock['type'][])

/** 将JSON数据转换成消息类型 */
export function parseBlocks(raw: unknown): ContentBlock[] {
  if (raw === null || raw === undefined) return []

  if (!Array.isArray(raw)) {
    return [{ type: 'unknown', rawType: '<not-array>', raw }]
  }

  return raw.map(toBlock)
}

function toBlock(item: unknown): ContentBlock {
  if (typeof item !== 'object' || item === null) {
    return { type: 'unknown', rawType: '<not-object>', raw: item }
  }

  const type = (item as Record<string, unknown>).type

  if (type === undefined) {
    return { type: 'unknown', rawType: '<missing>', raw: item }
  }
  if (typeof type !== 'string') {
    return { type: 'unknown', rawType: '<invalid-type>', raw: item }
  }
  if (!KNOWN_BLOCK_TYPES.has(type)) {
    return { type: 'unknown', rawType: type, raw: item }
  }

  return item as ContentBlock
}
/**
 * 从数据库里的 TEXT 解析 block 数组。
 * 与 parseBlocks 分工：这里负责解码（JSON.parse 会抛），parseBlocks 负责结构校验（不抛）。
 */
export function parseBlocksFromText(text: string): ContentBlock[] {
  try {
    return parseBlocks(JSON.parse(text))
  } catch {
    return [{ type: 'unknown', rawType: '<invalid-json>', raw: text }]
  }
}
