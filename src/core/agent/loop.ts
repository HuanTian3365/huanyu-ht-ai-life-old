import { randomUUID } from 'node:crypto'
import { AIMessage, HumanMessage } from '@langchain/core/messages'
import type { AIMessageChunk, BaseMessage } from '@langchain/core/messages'
import type { AgentEvent } from '@shared/types/agents'
import { getRepository } from '@core/db'
import { extractReasoningDelta, extractText } from '@core/message/fromLangchain'
import { toChatMessage } from '@core/message/project'
import { getChatGraph, newAssistantId, toRunnableConfig } from '@core/graph/chat'
import type { TurnConfig } from '@core/graph/chat'
import { generateTitle } from './title'

/**
 * 一轮对话：把用户消息喂进对话图，把图吐出来的流翻译成界面事件。
 *
 * 和旧实现的差别：这里**不碰数据库**。消息的落库、历史、快照全由 LangGraph 的
 * checkpointer 负责——图跑完一个节点，状态就被写进 checkpoint。
 * 我们只做两件事：把用户的输入交给图，把图的流翻译成 `AgentEvent`。
 *
 * 流事件来自 `streamMode: ['messages', 'updates']`：
 * - `messages`：模型 token 级增量（翻译成 assistant-delta）
 * - `updates`：节点产出的完整消息（翻译成 assistant-end，也就是「落库后的真身」）
 */
export async function sendMessage(
  conversationId: string,
  text: string,
  emit: (event: AgentEvent) => void,
  signal?: AbortSignal
): Promise<void> {
  const graph = getChatGraph()
  const turn: TurnConfig = { threadId: conversationId, assistantId: newAssistantId(), signal }
  const config = toRunnableConfig(turn)
  const isAborted = (): boolean => signal?.aborted === true

  // 0. 先看现有状态：决定是不是首轮，顺便拿到历史长度用来算 seq
  const before = await graph.getState(config)
  const history = (before.values?.messages ?? []) as BaseMessage[]
  const isFirstTurn = history.length === 0

  // 1. 用户消息：作为本轮输入交给图，reducer 会把它追加进 state
  const userMessage = new HumanMessage({ content: text, id: randomUUID() })
  emit({
    type: 'user-message',
    conversationId,
    message: toChatMessage(userMessage, { conversationId, seq: history.length + 1 })
  })

  // 2. 首轮：截断标题先顶上，模型跑完再异步覆盖
  if (isFirstTurn) {
    const fallback = text.replace(/\s+/g, ' ').trim().slice(0, 20)
    if (fallback.length > 0) {
      await getRepository().updateConversationTitle(conversationId, fallback)
      emit({ type: 'title', conversationId, title: fallback })
    }
  }

  const assistantSeq = history.length + 2
  let reply = ''
  let reasoning = ''

  const emitAborted = async (): Promise<void> => {
    // 中断时节点还没跑完，state 里没有这条 assistant——手动补一条带半截内容的
    const aborted = new AIMessage({
      content: reply,
      id: turn.assistantId,
      additional_kwargs: { status: 'aborted', reasoning_content: reasoning }
    })
    try {
      // 注意只传 configurable：config.signal 此刻已经是 aborted 的状态，
      // 带着它 writeState 会立刻被 Runnable 层拒掉，半截内容就丢了
      await graph.updateState({ configurable: config.configurable }, { messages: [aborted] })
    } catch (err) {
      console.error('[loop] 写入 aborted 消息失败:', err instanceof Error ? err.message : err)
    }
    emit({
      type: 'assistant-end',
      conversationId,
      messageId: turn.assistantId,
      message: toChatMessage(aborted, { conversationId, seq: assistantSeq })
    })
  }

  emit({ type: 'assistant-start', conversationId, messageId: turn.assistantId })

  try {
    const stream = await graph.stream(
      { messages: [userMessage] },
      { ...config, streamMode: 'messages' }
    )

    for await (const payload of stream) {
      const [messageChunk] = payload as [AIMessageChunk, unknown]
      if (messageChunk === undefined) continue

      const think = extractReasoningDelta(messageChunk)
      if (think !== '') reasoning += think

      const delta = extractText(messageChunk.content)
      if (delta === '') continue

      // LangGraph 在流末尾会把「节点产出的整条消息」再推一次，内容等于已经累积的全文。
      // 不拦住它，界面上每句回复都会出现两遍。
      if (reply.length > 0 && (delta === reply || delta.startsWith(reply))) continue

      reply += delta
      emit({
        type: 'assistant-delta',
        conversationId,
        messageId: turn.assistantId,
        text: delta
      })
    }

    // 流结束但用户已点停止：节点没跑完，checkpoint 里没有这条，要手动补 aborted
    if (isAborted()) {
      await emitAborted()
      return
    }

    // 从 checkpoint 取最终消息：图已经把节点返回写进 state
    const after = await graph.getState({ configurable: config.configurable })
    const produced = (after.values?.messages ?? []) as BaseMessage[]
    const finalMessage =
      produced[produced.length - 1] ??
      new AIMessage({
        content: reply,
        id: turn.assistantId,
        additional_kwargs: reasoning === '' ? {} : { reasoning_content: reasoning }
      })

    emit({
      type: 'assistant-end',
      conversationId,
      messageId: turn.assistantId,
      message: toChatMessage(finalMessage, { conversationId, seq: assistantSeq })
    })

    // 首轮结束：再调一次模型生成真标题，不 await（标题是锦上添花，不能拖慢发送）
    const assistantText = extractText(finalMessage.content)
    if (isFirstTurn && assistantText !== '') {
      void generateTitle(conversationId, text, assistantText, emit)
    }
  } catch (err) {
    if (isAborted()) {
      await emitAborted()
      return
    }
    // 真错误：图没写 checkpoint，界面那条占位气泡要收掉，否则一直转
    emit({
      type: 'assistant-end',
      conversationId,
      messageId: turn.assistantId,
      message: toChatMessage(
        new AIMessage({
          content: [{ type: 'text', text: '' }],
          id: turn.assistantId,
          additional_kwargs: {
            status: 'error',
            error_message: err instanceof Error ? err.message : String(err)
          }
        }),
        { conversationId, seq: assistantSeq }
      )
    })
    throw err
  }
}
