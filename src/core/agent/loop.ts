import { randomUUID } from 'node:crypto'
import type { AgentEvent } from '@shared/types/agents'
import type { MessageUsage } from '@shared/types/messages'
import { getRepository } from '@core/db'
import { getModel } from '@core/llm/model'
import { extractText } from '@core/llm/content'
import { buildContext } from '@core/memory/build'
import { toProviderMessages } from './projection'
import { generateTitle } from './title'

/**
 * 一轮对话：落用户消息 → 流式调用模型 → 落助手消息。
 * 只做编排，具体工具都在兄弟文件里（projection / title / llm/content）。
 */
export async function sendMessage(
  conversationId: string,
  text: string,
  emit: (event: AgentEvent) => void,
  signal?: AbortSignal
): Promise<void> {
  const repo = getRepository()
  // 1.声明：assistantId
  const assistantId = randomUUID()

  // 2.落地用户消息,并且把消息回推给界面
  const userMessage = await repo.appendMessage(conversationId, {
    role: 'user',
    content: [{ type: 'text', text }]
  })
  emit({ type: 'user-message', conversationId, message: userMessage })

  // 3.声明开始模型调用
  emit({ type: 'assistant-start', conversationId, messageId: assistantId })

  // 4. 每轮重读历史，不维护内存数组
  const history = await repo.listMessages(conversationId)
  const messages = toProviderMessages(buildContext(history))
  if (history.length === 1) {
    const fallback = text.replace(/\s+/g, ' ').trim().slice(0, 20)
    if (fallback.length > 0) {
      await repo.updateConversationTitle(conversationId, fallback)
      emit({ type: 'title', conversationId, title: fallback })
    }
  }

  // 输出内容
  let reply = ''
  try {
    const model = await getModel()
    // 5. 流式调用模型
    const stream = await model.stream(messages, { signal })
    let usage: MessageUsage | undefined

    // 6.遍历流式输出
    for await (const chunk of stream) {
      const delta = extractText(chunk.content)
      // 空delta直接跳过
      if (delta === '') continue
      reply += delta
      // 7.输出回推给界面
      emit({ type: 'assistant-delta', conversationId, messageId: assistantId, text: delta })

      // 8.获取用量
      if (chunk.usage_metadata != null) {
        usage = {
          inputTokens: chunk.usage_metadata.input_tokens,
          outputTokens: chunk.usage_metadata.output_tokens,
          totalTokens: chunk.usage_metadata.total_tokens
        }
      }
    }
    // 路径 A：流正常结束，但用户中途点了停止
    // （有些 provider 被 abort 后不抛错，只是安静地结束迭代）
    if (signal?.aborted === true) {
      await finishAborted()
      return
    }
    // 9.落地模型输出
    const assistantMessage = await repo.appendMessage(conversationId, {
      id: assistantId,
      role: 'assistant',
      content: [{ type: 'text', text: reply }],
      metadata: {
        model: process.env.API_MODEL,
        usage
      }
    })
    // 10.结束模型调用
    emit({
      type: 'assistant-end',
      conversationId,
      messageId: assistantId,
      message: assistantMessage
    })
    if (history.length === 1) {
      // 不 await：标题生成要再调一次模型，等它会让 send 晚返回
      void generateTitle(conversationId, text, reply, emit)
    }
  } catch (err) {
    // 路径 B：provider 抛了 AbortError
    if (signal?.aborted === true) {
      await finishAborted()
      return
    }
    // 模型失败也要在库里留痕
    const errorMessage = await repo.appendMessage(conversationId, {
      id: assistantId,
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
    emit({ type: 'assistant-end', conversationId, messageId: assistantId, message: errorMessage })
    throw err
  }

  /**
   * 用户主动停止：落一条 aborted 消息，不抛错。
   * 抽成函数是因为「流正常结束但已 aborted」和「流抛 AbortError」两条路径都要调它。
   */
  async function finishAborted(): Promise<void> {
    const abortedMessage = await repo.appendMessage(conversationId, {
      id: assistantId,
      role: 'assistant',
      status: 'aborted',
      content: [{ type: 'text', text: reply }], // 半截内容，可能为空字符串
      metadata: { model: process.env.API_MODEL }
    })
    emit({ type: 'assistant-end', conversationId, messageId: assistantId, message: abortedMessage })
  }
}
