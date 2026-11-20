import { randomUUID } from 'node:crypto'
import type { AIMessageChunk } from '@langchain/core/messages'
import type { ToolCall } from '@langchain/core/messages/tool'
import type { AgentEvent } from '@shared/types/agents'
import type { ContentBlock, MessageUsage } from '@shared/types/messages'
import { buildContext } from '@core/memory/build'
import { extractText, extractReasoningDelta } from '@core/message/fromLangchain'
import { toLangchainMessages } from '@core/message/toLangchain'
import { generateTitle } from './title'
import { executeToolCall } from '@core/tools/execute'
import { appendAgentLog } from '@core/log'
import initLoop from './init'
/**
 * 一轮对话：落用户消息 → 反复「调模型 → 执行工具」→ 直到模型不再调工具。
 *
 * 两条硬规则（设计文档 §6）：
 * 1. 先落 assistant 再执行工具——工具跑到一半崩了，也知道发起过什么调用；
 * 2. 每个 tool-call 都必须有一条 tool 消息——provider 缺一条下一次请求直接 400。
 */

export async function sendMessage(
  /** 会话ID */
  conversationId: string,
  /** 发送的消息 */
  text: string,
  /** 发送消息的回调 */
  emit: (event: AgentEvent) => void,
  /** 中断信号 */
  signal?: AbortSignal
): Promise<void> {
  /**
   * 初始化
   * 1. 初始化操作数据库
   * 2. 提供中断信号
   * 3. 落用户消息并回显
   * 4. 首轮对话设置对话标题
   * 5. 初始化模型
   */
  const {
    /** 数据库操作对象 */
    repo,
    /** 中断信号 函数 */
    isAborted,
    /** 是否是第一轮对话 */
    isFirstTurn,
    /** 模型对象 */
    model
  } = await initLoop({
    conversationId,
    text,
    signal,
    emit
  })

  /** 每轮Agent的状态 */
  const stepState: {
    /** 当前消息ID */
    messageId?: string
    /** 消息是否已保存到数据库 */
    persisted: boolean
    /** Agent回复内容 */
    partial: string
  } = {
    persisted: false,
    partial: ''
  }

  /** 落盘用的错误信息，finally 里要用 */
  let logError: string | undefined

  /** 每步的原始模型输出debug使用 */
  const rawSteps: unknown[] = []

  try {
    // 进入Loop,直至用户中断或者Agent完成回复
    for (let step = 1; ; step += 1) {
      // 用户中断对话就结束
      if (isAborted()) return
      // 获取对话历史
      const history = await repo.listMessages(conversationId)

      /** ====================  压缩上下文  ==================== */ //
      // // 压力检测：超阈值先压一次（原文不删，只推进 cursor）
      // const spec = findModelSpec(process.env.API_MODEL)
      // let contextSummary: { text: string; cursor: number | null } | undefined
      // if (spec !== undefined) {
      //   const outcome = await maybeCompact(
      //     conversationId,
      //     history,
      //     compactionTriggerTokens(spec),
      //     compactionKeepTokens(spec)
      //   )
      //   if (outcome.summary !== null) {
      //     contextSummary = { text: outcome.summary, cursor: outcome.cursor }
      //   }
      // } else {
      //   // 模型没登记：不做压缩，但要留痕，免得「为什么她突然开始忘事」查不出来
      //   console.warn(`[compact] 模型 ${process.env.API_MODEL} 不在 catalog 里，跳过压缩`)
      // }
      // const messages = toLangchainMessages(buildContext(history, contextSummary))

      // 组装上下文
      const messages = toLangchainMessages(buildContext(history))
      // 定义消息ID
      const assistantId = randomUUID()
      // 重置本轮Agent状态
      stepState.messageId = assistantId
      stepState.persisted = false
      stepState.partial = ''
      // 发送开始消息
      emit({ type: 'assistant-start', conversationId, messageId: assistantId })

      // 正文
      let reply = ''
      // 思考
      let reasoning = ''
      // 原始回复
      let aggregate: AIMessageChunk | undefined
      // token 用量
      let usage: MessageUsage | undefined

      // 获取模型回复
      const stream = await model.stream(messages, { signal })
      for await (const chunk of stream) {
        // 拼接原始回复
        aggregate = aggregate === undefined ? chunk : aggregate.concat(chunk)

        // 拼接思考内容
        reasoning += extractReasoningDelta(chunk)

        // 拼接正文
        const delta = extractText(chunk.content)
        if (delta !== '') {
          reply += delta
          emit({ type: 'assistant-delta', conversationId, messageId: assistantId, text: delta })
        }

        // 统计 token 用量
        if (chunk.usage_metadata != null) {
          usage = {
            inputTokens: chunk.usage_metadata.input_tokens,
            outputTokens: chunk.usage_metadata.output_tokens,
            totalTokens: chunk.usage_metadata.total_tokens
          }
        }
      }

      // 记录原始输出给log,debug使用
      rawSteps.push({
        step,
        content: aggregate?.content ?? null,
        tool_calls: aggregate?.tool_calls ?? [],
        additional_kwargs: aggregate?.additional_kwargs ?? {},
        response_metadata: aggregate?.response_metadata ?? {}
      })

      // 用户中断回复,保存
      if (isAborted()) {
        await finishAborted(assistantId, reply)
        return
      }

      // 获取工具调研
      const toolCalls: ToolCall[] = aggregate?.tool_calls ?? []

      // 模型这轮有没有真正产出：思考不算产出
      const blank = reply.length === 0 && toolCalls.length === 0

      // 组装这条 assistant：思考 → 正文 → 每个调用的 tool-call block
      const content: ContentBlock[] = []
      if (reasoning.length > 0) content.push({ type: 'reasoning', text: reasoning })
      if (reply.length > 0) content.push({ type: 'text', text: reply })
      for (const call of toolCalls) {
        content.push({
          type: 'tool-call',
          id: call.id ?? randomUUID(),
          name: call.name,
          arguments: JSON.stringify(call.args ?? {})
        })
      }
      // 只想了没说：不能落空气泡，否则用户只看到一片空白
      if (blank) {
        content.push({
          type: 'error',
          source: 'model',
          message: '模型这轮没有输出正文（可能只产生了思考）。可以再发一次，或者换个说法。'
        })
      }

      // 4. 先落 assistant（含 tool-call），再执行
      const assistantMessage = await repo.appendMessage(conversationId, {
        id: assistantId,
        role: 'assistant',
        content,
        status: blank ? 'error' : undefined, // ← 位置②：就加在 content 下面这一行
        metadata: {
          model: process.env.API_MODEL,
          usage,
          turn: step,
          phase: toolCalls.length > 0 ? 'commentary' : 'final_answer'
        }
      })
      stepState.persisted = true
      stepState.partial = reply
      emit({
        type: 'assistant-end',
        conversationId,
        messageId: assistantId,
        message: assistantMessage
      })

      // 5. 没有工具调用 → 本轮结束
      if (toolCalls.length === 0) {
        if (isFirstTurn && !blank) void generateTitle(conversationId, text, reply, emit) // ← 位置③
        return
      }

      // 6. 串行执行（maxParallelToolCalls = 1）
      for (const call of toolCalls) {
        const callId = call.id ?? randomUUID()

        // 中断：剩余调用补一条「未执行」，否则历史悬空 → 下次请求 400
        if (isAborted()) {
          await appendToolMessage(callId, {
            ok: false,
            text: 'Error: 用户中断，这次调用没有执行',
            code: 'TOOL_NOT_STARTED',
            durationMs: 0
          })
          continue
        }

        emit({ type: 'tool-start', conversationId, toolCallId: callId, name: call.name })
        const result = await executeToolCall(call, signal)
        await appendToolMessage(callId, result)
      }

      // 工具跑完后被停止：这一轮的 assistant 早已落库，不再重复落 aborted
      if (isAborted()) return
    }
  } catch (err) {
    logError = err instanceof Error ? err.message : String(err)
    // 用户中断对话
    if (isAborted()) {
      if (stepState.persisted) return
      await finishAborted(stepState.messageId ?? randomUUID(), stepState.partial)
      return
    }

    // 其他错误
    const errorMessage = await repo.appendMessage(conversationId, {
      id: stepState.persisted ? undefined : stepState.messageId,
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
    emit({
      type: 'assistant-end',
      conversationId,
      messageId: errorMessage.id,
      message: errorMessage
    })
    throw err
  } finally {
    // 整轮结束后把原始输出追加到 log/log.txt
    await appendAgentLog({ conversationId, steps: rawSteps, error: logError })
  }

  /**
   * 落一条 tool 消息并回推。
   *
   * 失败也用 status: 'done'——toLangchain.ts 会跳过 status='error' 的消息，
   * 而 provider 要求每个 tool_call 都有 tool 回复，跳过就 400。
   * 失败信息放 metadata.isError / code，错误文本进正文。
   */
  async function appendToolMessage(
    toolCallId: string,
    result: { ok: boolean; text: string; code?: string; durationMs: number }
  ): Promise<void> {
    const toolMessage = await repo.appendMessage(conversationId, {
      role: 'tool',
      toolCallId,
      content: [{ type: 'text', text: result.text }],
      metadata: { isError: !result.ok, code: result.code, durationMs: result.durationMs }
    })
    emit({ type: 'tool-end', conversationId, toolCallId, message: toolMessage })
  }

  /** 用户主动停止：落一条 aborted 消息（带半截内容），不抛错 */
  async function finishAborted(assistantId: string, partial: string): Promise<void> {
    const abortedMessage = await repo.appendMessage(conversationId, {
      id: assistantId,
      role: 'assistant',
      status: 'aborted',
      content: [{ type: 'text', text: partial }],
      metadata: { model: process.env.API_MODEL }
    })
    emit({
      type: 'assistant-end',
      conversationId,
      messageId: assistantId,
      message: abortedMessage
    })
  }
}
