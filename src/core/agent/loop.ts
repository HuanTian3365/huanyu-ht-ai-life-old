import { randomUUID } from 'node:crypto'
import { AIMessage, HumanMessage } from '@langchain/core/messages'
import type { BaseMessage } from '@langchain/core/messages'
import type { AgentEvent } from '@shared/types/agents'
import { extractReasoningDelta, extractText } from '@core/message/fromLangchain'
import { toChatMessage } from '@core/message/projection'
import { getChatGraph, toRunnableConfig } from '@core/graph/chat'

import { createDebugLog } from '@core/utils/log'
import { getConversationTitle } from '../utils/title'

export async function sendMessage(
  conversationId: string,
  text: string,
  emit: (event: AgentEvent) => void,
  signal?: AbortSignal
): Promise<void> {
  /** ====================  新的  ==================== */
  // 模型
  const graph = getChatGraph()
  // agent回复ID
  const assistantId = randomUUID()
  // 配置(框架使用)
  const config = toRunnableConfig({
    threadId: conversationId,
    assistantId,
    signal
  })
  // 用户是否中断对话
  const isAborted = (): boolean => signal?.aborted === true
  // 获取历史消息
  const history = ((await graph.getState(config)).values?.messages ?? []) as BaseMessage[]
  // 初始化标题
  getConversationTitle(history.length === 0, conversationId, text, emit)
  // 初始化调试日志
  const debugLog = createDebugLog(conversationId)
  // 用户输入
  const userMessage = new HumanMessage({ content: text, id: randomUUID() })
  // 输出内容
  let reply = ''
  // 思考内容
  let reasoning = ''

  // 界面回推自己的消息
  emit({
    type: 'user-message',
    conversationId,
    message: toChatMessage(userMessage, { conversationId, seq: history.length + 1 })
  })
  // 声明agent开始调用
  emit({ type: 'assistant-start', conversationId, messageId: assistantId })
  // agent排序
  const assistantSeq = history.length + 2

  try {
    const stream = await graph.stream(
      { messages: [userMessage] },
      { ...config, streamMode: 'messages' }
    )

    for await (const payload of stream) {
      const [messageChunk, status] = payload
      if (messageChunk === undefined) continue

      // 获取思考内容和返回值
      const think = extractReasoningDelta(messageChunk)
      const delta = extractText(messageChunk.content)

      // LangGraph 在流末尾会把,内容等于已经累积的全文,这里判断拦截
      // 根据测试,每次对话最后一个流的name是存在的,在这之前都是undefined,所以以此判断是否跳过最后一个对话(累计全文)
      if (status.name) continue

      // 组装输出
      reasoning += think
      reply += delta
      // 界面回推
      emit({
        type: 'assistant-delta',
        conversationId,
        messageId: assistantId,
        text: delta
      })
    }

    // 流结束但用户已点停止：节点没跑完，checkpoint 里没有这条，要手动补 aborted
    if (isAborted()) {
      await emitAborted()
      return
    }

    // 从checkpoint取出输出内容,这里拿到的输出必定是最终的输出
    const after = await graph.getState({ configurable: config.configurable })
    const produced = (after.values?.messages ?? []) as BaseMessage[]
    // 获取最终输出内容
    const finalMessage =
      produced[produced.length - 1] ??
      new AIMessage({
        content: reply,
        id: assistantId,
        additional_kwargs: reasoning === '' ? {} : { reasoning_content: reasoning }
      })
    // 界面回推
    emit({
      type: 'assistant-end',
      conversationId,
      messageId: assistantId,
      message: toChatMessage(finalMessage, { conversationId, seq: assistantSeq })
    })

    // 记录 provider 原样字段：出问题时能直接看出模型到底返回了什么
    debugLog.debugLogStep(finalMessage)
  } catch (err) {
    debugLog.debugLogError(err)
    if (isAborted()) {
      await emitAborted()
      return
    }
    // 真错误：图没写 checkpoint，界面那条占位气泡要收掉，否则一直转
    emit({
      type: 'assistant-end',
      conversationId,
      messageId: assistantId,
      message: toChatMessage(
        new AIMessage({
          content: [{ type: 'text', text: '' }],
          id: assistantId,
          additional_kwargs: {
            status: 'error',
            error_message: err instanceof Error ? err.message : String(err)
          }
        }),
        { conversationId, seq: assistantSeq }
      )
    })
    throw err
  } finally {
    // 整轮结束后把原始输出写入log文件
    await debugLog.debugLogFlush()
  }

  // 中断事件处理
  async function emitAborted(): Promise<void> {
    // 中断时节点还没跑完，state 里没有这条 assistant——手动补一条带半截内容的
    const aborted = new AIMessage({
      content: reply,
      id: assistantId,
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
      messageId: assistantId,
      message: toChatMessage(aborted, { conversationId, seq: assistantSeq })
    })
  }
}
