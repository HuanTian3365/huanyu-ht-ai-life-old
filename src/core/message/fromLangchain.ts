/**
 * 入方向：从 langchain 返回的 content 里取出纯文本。
 *
 * content 可能是字符串，也可能是 block 数组——OpenAI 兼容接口两种形态都会出现，
 * 取决于模型返回的是纯文本还是多段内容。
 *
 * 和 toLangchain.ts 是一对：一个把项目消息发出去，一个把模型回复收回来。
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

/**
 * 入方向：从流式 chunk 里取思考增量。
 *
 * glm / deepseek 这类模型把思考放在 additional_kwargs.reasoning_content，
 * 不在 content 里——只读 content 会把它整段丢掉（见 docs/待实现/05.BUG）。
 */
export function extractReasoningDelta(chunk: {
  additional_kwargs?: Record<string, unknown>
}): string {
  const value = chunk.additional_kwargs?.['reasoning_content']
  return typeof value === 'string' ? value : ''
}
