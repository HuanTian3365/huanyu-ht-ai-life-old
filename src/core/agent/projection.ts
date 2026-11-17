import { AIMessage, HumanMessage, SystemMessage, ToolMessage } from '@langchain/core/messages'
import type { BaseMessage } from '@langchain/core/messages'
import type { ToolCall } from '@langchain/core/messages/tool'
import type { ChatMessage, ContentBlock } from '../../shared/types/messages'

/**
 * 领域消息 → provider 消息。
 * 这是消息类型与 LLM 协议之间的防腐层：加新的 block 类型只改这个文件。
 */
export function toProviderMessages(messages: ChatMessage[]): BaseMessage[] {
  const result: BaseMessage[] = []

  for (const message of messages) {
    // 整轮失败的消息不喂给模型：内容只剩 error block，喂回去没有任何意义
    if (message.status === 'error') continue

    switch (message.role) {
      case 'system': {
        const text = joinText(message.content)
        if (text.length > 0) result.push(new SystemMessage(text))
        break
      }

      case 'user': {
        const text = joinText(message.content)
        if (text.length > 0) result.push(new HumanMessage(text))
        break
      }

      case 'assistant': {
        const text = joinText(message.content)
        const toolCalls = toToolCalls(message.content)
        // 既没有正文也没有工具调用，这条消息是空的，跳过
        if (text.length === 0 && toolCalls.length === 0) break
        result.push(
          new AIMessage({
            content: text,
            tool_calls: toolCalls.length > 0 ? toolCalls : undefined
          })
        )
        break
      }

      case 'tool': {
        // 没有 callId 的 tool 消息无法被 provider 关联，只能跳过
        if (message.toolCallId === null) break
        result.push(
          new ToolMessage({
            // 即使内容为空也必须发：provider 要求每个 tool_call 都有回应
            content: joinText(message.content),
            tool_call_id: message.toolCallId
          })
        )
        break
      }
    }
  }

  return result
}

/**
 * 只保留 text block。
 * reasoning 缺 signature 时回灌会被 provider 拒绝，unknown 不认识，error 不回灌。
 * TODO(优化): 带 signature 的 reasoning 应原样回灌
 */
function joinText(blocks: ContentBlock[]): string {
  const parts: string[] = []
  for (const block of blocks) {
    if (block.type === 'text') parts.push(block.text)
  }
  return parts.join('\n')
}

/** tool-call block → langchain 的 ToolCall。arguments 是 JSON 字符串，要解析 */
function toToolCalls(blocks: ContentBlock[]): ToolCall[] {
  const calls: ToolCall[] = []
  for (const block of blocks) {
    if (block.type !== 'tool-call') continue

    let args: Record<string, unknown>
    try {
      args = JSON.parse(block.arguments) as Record<string, unknown>
    } catch {
      // 模型给的不是合法 JSON，这次调用没法执行，跳过
      continue
    }

    calls.push({ id: block.id, name: block.name, args, type: 'tool_call' })
  }
  return calls
}
