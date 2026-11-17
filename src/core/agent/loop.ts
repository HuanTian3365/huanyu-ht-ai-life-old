import { getRepository } from '../db'
import { getModel } from '../llm/model'
import { buildContext } from '../memory/build'
import { toProviderMessages } from './projection'

export async function sendMessage(conversationId: string, text: string): Promise<void> {
  const repo = getRepository()

  // 1. 先落用户消息——必须 await，后面要读它
  await repo.appendMessage(conversationId, {
    role: 'user',
    content: [{ type: 'text', text }]
  })

  // 2. 每轮重读历史，不维护内存数组
  const history = await repo.listMessages(conversationId)
  const messages = toProviderMessages(buildContext(history))

  try {
    // 3. 调模型（V0.1 非流式、单轮、无工具）
    const model = await getModel()
    const reply = await model.invoke(messages)

    // 4. 落 assistant 消息
    await repo.appendMessage(conversationId, {
      role: 'assistant',
      content: [{ type: 'text', text: extractText(reply.content) }],
      metadata: {
        model: process.env.API_MODEL,
        usage: reply.usage_metadata
          ? {
              inputTokens: reply.usage_metadata.input_tokens,
              outputTokens: reply.usage_metadata.output_tokens,
              totalTokens: reply.usage_metadata.total_tokens
            }
          : undefined
      }
    })
  } catch (err) {
    // 模型失败也要在库里留痕，否则界面上「发完就没了」
    await repo.appendMessage(conversationId, {
      role: 'assistant',
      status: 'error',
      content: [
        {
          type: 'error',
          message: err instanceof Error ? err.message : String(err),
          source: 'model'
        }
      ]
    })
    throw err
  }
}

/** langchain 的 content 可能是字符串，也可能是 block 数组 */
function extractText(content: unknown): string {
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
