import type { AIMessage, BaseMessage, ToolMessage } from '@langchain/core/messages'
import type { MessageView } from '@shared/types/messages'
import { getChatGraph } from '@core/graph/chat'
import { toChatMessages } from '@core/utils/mappingMessage'
import { debugContentRewrite } from '@main/utils/debug'
import type { ContentBlock, TurnMessage } from '@shared/types/newMessages'
import { parseContent, parseReasoning } from './parseStream'

/** 工具块：MTool 没从 newMessages 导出，这里用联合收窄 */
type ToolBlock = Extract<ContentBlock, { type: 'tool' }>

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
  // TODO(投影): 轮结构还没接到渲染层，出口暂时仍是旧的消息列表；这里先把投影结果写到 log/debug.txt
  parseLangChainMessage(messages)
  return toChatMessages(messages)
}

/**
 * 把 checkpoint 里的消息按「轮」投影。
 *
 * 规则：一条**非插入**的用户消息开一轮；插入的用户消息、思考、工具、正文都归进当前轮，
 * 按时间顺序落在 items 里。工具结果不单独成块，按 tool_call_id 填回对应调用。
 */
function parseLangChainMessage(messages: BaseMessage[]): TurnMessage[] {
  const result: TurnMessage[] = []
  /** 当前轮：插入消息当归当前轮，历史开头没有发起时也要能兜住 */
  const currentTurn = (): TurnMessage | undefined => result[result.length - 1]

  messages.forEach((msg, index) => {
    const id = msg.id ?? `msg-${index}`

    /** ====================  用户消息|插入消息  ==================== */
    if (msg.type === 'human') {
      const insertFlag = msg.additional_kwargs?.insertFlag === true
      insertTurn({
        id,
        type: 'user',
        content: parseContent(msg.content),
        // 只有插入才带 expandInfo，普通发起不带
        ...(insertFlag ? { expandInfo: { insertFlag: true } } : {})
      })
      return
    }

    /** ====================  助手消息|思考内容  ==================== */
    if (msg.type === 'ai') {
      const ai = msg as AIMessage
      const text = parseContent(msg.content)
      const reasoning = parseReasoning(msg)
      const toolCalls = ai.tool_calls ?? []

      if (text !== '') {
        insertTurn({
          id,
          type: 'assistant',
          content: text,
          // 没有思考就不带这个字段，别造一个空的
          ...(reasoning === ''
            ? {}
            : { reasoning: { id, type: 'reasoning', content: reasoning, status: 'done' } }),
          status: 'done'
        })
      } else if (reasoning !== '') {
        // 有思考、没正文：工具循环那一步，思考单独成块
        insertTurn({ id, type: 'reasoning', content: reasoning, status: 'done' })
      } else if (toolCalls.length === 0) {
        // 空响应：既没正文、也没思考、也没工具调用，兜底成错误块，别落一个空气泡
        insertTurn({
          id,
          type: 'error',
          message: '这条消息没有内容（既没正文、也没思考、也没工具调用）。',
          source: 'model'
        })
      }

      /** 工具调用：每个调用一块，等 ToolMessage 回来再补结果 */
      toolCalls.forEach((call, callIndex) => {
        insertTurn({
          id: call.id || `tool-${index}-${callIndex}`,
          type: 'tool',
          name: call.name,
          // 模型不提供这次调用的说明，先留空
          description: '',
          args: (call.args ?? null) as Record<string, unknown> | null,
          result: null,
          status: 'running'
        })
      })
      return
    }

    /** ====================  工具结果：按 tool_call_id 填回对应的块  ==================== */
    if (msg.type === 'tool') {
      const toolMessage = msg as ToolMessage
      const target = findToolBlock(toolMessage.tool_call_id)
      if (target !== undefined) {
        target.result = parseContent(toolMessage.content)
        target.status = toolMessage.status === 'error' ? 'error' : 'done'
      }
      return
    }

    /** ====================  系统内容  ==================== */
    if (msg.type === 'system') {
      insertTurn({ id, type: 'system', content: parseContent(msg.content) })
      return
    }

    /** ====================  未知消息  ==================== */
    insertTurn({ id, type: 'unknown', rawType: 'BaseMessage', raw: msg })
  })

  debugContentRewrite(result)

  return result

  /**
   * 找调用 id 对应的工具块。
   *
   * 注意匹配的是**工具调用 id**（`tool_call_id`），不是消息自己的 id——
   * 用消息 id 永远匹配不上，最后会落成「所有结果都填到第一个工具块上」。
   */
  function findToolBlock(toolCallId: string): ToolBlock | undefined {
    for (let i = result.length - 1; i >= 0; i -= 1) {
      const turn = result[i]
      if (turn === undefined) continue
      for (let j = turn.items.length - 1; j >= 0; j -= 1) {
        const item = turn.items[j]
        if (item !== undefined && item.type === 'tool' && item.id === toolCallId) return item
      }
    }
    return undefined
  }

  function insertTurn(content: ContentBlock): void {
    // 第一个消息、或者一条「非插入」的用户消息 → 开新的一轮
    if (
      result.length === 0 ||
      (content.type === 'user' && content.expandInfo?.insertFlag !== true)
    ) {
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
        },
        // TODO(时间): checkpoint 里没有时间戳，先占位；要真数据就得给消息打 createdAt
        startTime: 0,
        endTime: 0
      })
    }

    const turn = currentTurn()
    if (turn === undefined) return

    if (content.type === 'user' && content.expandInfo?.insertFlag !== true) {
      turn.user = content
    } else {
      turn.items.push(content)
    }
  }
}
