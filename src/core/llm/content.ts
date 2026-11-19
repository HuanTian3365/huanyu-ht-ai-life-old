/**
 * 从 langchain 的 content 里取出纯文本。
 *
 * content 可能是字符串，也可能是 block 数组——OpenAI 兼容接口两种形态都会出现，
 * 取决于 provider 返回的是纯文本还是多段内容。
 *
 * 放在 llm/ 而不是 message/：它的输入是 langchain 的类型，不是项目自己的 ContentBlock。
 */
export function extractText(content: unknown): string {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return ''

  const parts: string[] = []
  for (const block of content) {
    if (typeof block === 'string') {
      parts.push(block)
      continue
    }
    if (block !== null && typeof block === 'object') {
      const record = block as Record<string, unknown>
      if (record.type === 'text' && typeof record.text === 'string') {
        parts.push(record.text)
      }
    }
  }
  return parts.join('\n')
}
