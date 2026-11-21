import type { AIMessage, BaseMessage, ToolMessage } from '@langchain/core/messages'
import type { MessageView } from '@shared/types/messages'
import { getChatGraph } from '@core/graph/chat'
import { toChatMessages } from '@core/utils/mappingMessage'
import { debugContent, debugContentRewrite } from '@main/utils/debug'
import { ContentBlock, MTool, TurnMessage } from '@shared/types/newMessages'
import { parseContent, parseReasoning } from './parseStream'
import { randomUUID } from 'node:crypto'

/**
 * 读一个会话的全部历史消息。
 *
 * 消息只存在 checkpoint 里，所以这里是「取图状态 → 投影成界面要的形状」。
 * 想读任意一步的历史（分叉 / 重新生成），用 `graph.getStateHistory()` 取某个快照再投影。
 */
export async function getHistoryMessage(conversationId: string): Promise<MessageView[]> {
  const graph = getChatGraph()
  const snapshot = await graph.getState({ configurable: { thread_id: conversationId } })
  const messages = (snapshot.values?.messages ?? []) as BaseMessage[]
  parseLangChainMessage(messages)
  return toChatMessages(messages)
}

function parseLangChainMessage(messages: BaseMessage[]): TurnMessage[] {
  const result: TurnMessage[] = []
  messages.forEach((msg, index) => {
    const id = msg.id ?? `msg-${index}`
    /** ====================  消息类型判断  ==================== */
    /** 用户消息|插入消息 */
    if (msg.type === 'human') {
      insertTurn({
        id,
        type: 'user',
        content: parseContent(msg.content),
        expandInfo: {
          insertFlag: !!msg?.additional_kwargs?.insertFlag
        }
      })
    }
    /** 助手消息 */
    else if (msg.type === 'ai' && !!msg.content) {
      const reasoning = parseReasoning(msg)
      insertTurn({
        id,
        type: 'assistant',
        content: parseContent(msg.content),
        reasoning:
          reasoning === ''
            ? undefined
            : { id, type: 'reasoning', content: reasoning, status: 'done' },
        status: 'done'
      })
    }
    /** 思考内容 */
    else if (msg.type === 'ai' && !msg.content) {
      insertTurn({
        id,
        type: 'reasoning',
        content: parseContent(msg.additional_kwargs?.reasoning_content),
        status: 'done'
      })
    }
    /** 思考内容,这里寻找已有消息,没有再降级为新消息 */
    else if (msg.type === 'tool') {
      const toolMsg = msg as ToolMessage
      const turn = result[result.length - 1]
      const target = turn?.items.find(
        (item): item is MTool => item.type === 'tool' && item.id === toolMsg.tool_call_id
      )
      if (target) {
        target.result = parseContent(toolMsg.content)
        target.status = toolMsg.status === 'error' ? 'error' : 'done' // 'success' | 'error'
      }
    }
    /** 系统内容 */
    else if (msg.type === 'system') {
      insertTurn({
        id,
        type: 'system',
        content: parseContent(msg.content)
      })
    }
    /** 未知消息 */
    else {
      insertTurn({
        id,
        type: 'unknown',
        rawType: 'BaseMessage',
        raw: msg
      })
    }
    /** ====================  工具调用单独判断,因为工具只有回复消息,这里判断模型是否调用工具  ==================== */
    if (msg.type === 'ai' && ((msg as AIMessage).tool_calls?.length ?? 0) > 0) {
      ;((msg as AIMessage).tool_calls ?? []).forEach((tool, index2) => {
        insertTurn({
          id: tool.id || `tool-${index}-${index2}`,
          type: 'tool',
          name: tool.name,
          args: tool.args,
          result: '',
          status: 'done'
        })
      })
    }
  })

  debugContentRewrite(result)

  function insertTurn(content: ContentBlock): void {
    // 如果是第一个消息或者用户消息,则创建一个Turn存放接下来的消息内容
    if (result.length === 0 || (content.type === 'user' && !content.expandInfo?.insertFlag)) {
      result.push({
        id: content.id,
        user: null,
        items: [],
        status: 'done',
        usage: {
          inputTokens: 0,
          outputTokens: 0,
          cacheReadTokens: 0,
          cacheWriteTokens: 0,
          totalTokens: 0
        }
      })
    }
    // 用户消息判断,使用!防止undefined
    if (content.type === 'user' && !content.expandInfo?.insertFlag) {
      result[result.length - 1].user = content
    } else {
      result[result.length - 1].items.push(content)
    }
  }

  return result
}
