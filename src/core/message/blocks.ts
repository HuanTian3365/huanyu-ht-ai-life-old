import type { ContentBlock } from '@shared/types/messages'

/**
 * 运行时认识的 block 类型白名单。
 *
 * 和 shared/types/messages.ts 里的 ContentBlock 联合类型是两份数据：
 * 联合类型只在编译期起作用，而数据库里的 JSON 是运行时读进来的，
 * 里面可能写着任何字符串，必须有一份运行时名单来校验。
 *
 * `satisfies ContentBlock['type'][]` 把两份数据绑在一起：
 * 以后在联合类型里加了新 block 却忘了同步这里，编译就会报错。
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

/**
 * 校验一段 JSON 数据，转成 ContentBlock 数组。
 *
 * 输入来自数据库的 content 字段，可能是任何东西——旧版本写的、
 * 手动改坏的、写到一半崩溃留下的。所以这个函数**永不抛错**：
 * 坏掉的元素降级成 unknown block，其余正常的照常返回。
 *
 * rawType 记下坏在哪，界面能据此提示，排查时也知道该看什么：
 *   '<not-array>'    整个字段不是数组
 *   '<not-object>'   数组里的元素不是对象
 *   '<missing>'      对象里没有 type 字段
 *   '<invalid-type>' type 不是字符串
 *   其他字符串        type 不在白名单里，原样保留（兼容将来的新类型）
 */
export function parseBlocks(raw: unknown): ContentBlock[] {
  if (raw === null || raw === undefined) return []

  if (!Array.isArray(raw)) {
    return [{ type: 'unknown', rawType: '<not-array>', raw }]
  }

  return raw.map(
    //  * 校验单个 block。逐层判断，任何一层不合法就降级成 unknown，并把原始数据塞进 raw 备查。
    (item: unknown): ContentBlock => {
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
  )
}

/**
 * 从数据库存的 JSON 文本解析 block 数组。
 *
 * 和 parseBlocks 分工：
 *   这里负责解码——JSON.parse 会抛，所以包了 try/catch
 *   那边负责结构校验——纯判断，不抛
 *
 * 解码失败时降级成一个 unknown block，rawType 记 '<invalid-json>'，
 * raw 里保留原始文本。这样坏数据不会让整个对话打不开，
 * 而且原文还在，可以手动改库修回来。
 */
export function parseBlocksFromText(text: string): ContentBlock[] {
  try {
    return parseBlocks(JSON.parse(text))
  } catch {
    return [{ type: 'unknown', rawType: '<invalid-json>', raw: text }]
  }
}
