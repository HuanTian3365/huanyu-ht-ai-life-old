import { AIMessage, HumanMessage, SystemMessage, ToolMessage } from '@langchain/core/messages'
import type { BaseMessage } from '@langchain/core/messages'
import type { ToolCall } from '@langchain/core/messages/tool'
import type { ChatMessage, ContentBlock } from '@shared/types/messages'

/**
 * 出方向：把项目里的消息转成 langchain 的消息。
 *
 * 项目里的 ChatMessage 和 langchain 的 BaseMessage 形状不一样，
 * 这个文件是两者之间唯一的转换点：加新的 block 类型只改这里。
 * 反方向（从模型回复里取文本）在 fromLangchain.ts。
 */
export function toLangchainMessages(messages: ChatMessage[]): BaseMessage[] {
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
        // 没有 callId 的 tool 消息，langchain 关联不到对应的调用，只能跳过
        if (message.toolCallId === null) break
        result.push(
          new ToolMessage({
            // 即使内容为空也必须发：模型接口要求每个 tool_call 都有回应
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
 * 把一条消息的 content 压成一段纯文本，用于 langchain 的 string 字段。
 *
 * 只取 text block，其余一律丢弃，每种都有具体原因：
 * - reasoning：缺 signature 时回灌会被 provider 拒绝
 *              TODO(优化): 拿到 signature 后应原样回灌
 * - tool-call：不是文本，由 toToolCalls 单独转成结构化字段
 * - error    ：本地展示用，喂回模型没有意义
 * - unknown  ：provider 不认识，喂回去可能直接 400
 *
 * 多个 text block 之间用换行连接：它们通常来自不同段落，
 * 直接拼接会把两段话黏成一句。
 */
function joinText(blocks: ContentBlock[]): string {
  const parts: string[] = []
  for (const block of blocks) {
    if (block.type === 'text') parts.push(block.text)
  }
  return parts.join('\n')
}

/**
 * 把 content 里的 tool-call block 转成 langchain 的 ToolCall。
 *
 * 两边形状差一层，最容易踩的就是 arguments：
 *   项目格式    { type: 'tool-call', id, name, arguments }   arguments 是 JSON 字符串
 *   langchain   { type: 'tool_call',  id, name, args }       args 是对象
 *
 * 所以必须 JSON.parse。解析失败时跳过这条调用、不抛错：
 * 坏的 args 塞给 langchain 会直接 400，整轮对话都发不出去；
 * 跳过至少能让对话继续，代价是模型看不到自己发起过这次调用。
 */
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
