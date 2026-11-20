import { randomUUID } from 'node:crypto'
import type { AIMessageChunk } from '@langchain/core/messages'
import type { ToolCall } from '@langchain/core/messages/tool'
import type { AgentEvent } from '@shared/types/agents'
import type { ContentBlock, MessageUsage } from '@shared/types/messages'
import { getRepository } from '@core/db'
import { getModel } from '@core/llm/model'
import { buildContext } from '@core/memory/build'
import { extractText, extractReasoningDelta } from '@core/message/fromLangchain'
import { toLangchainMessages } from '@core/message/toLangchain'
import { generateTitle } from './title'
import { activeTools } from '@core/tools'
import { executeToolCall } from '@core/tools/execute'
import { createRepeatGuard } from '@core/tools/repeatGuard'
import { appendAgentLog } from '@core/log'
import { maybeCompact } from '@core/memory/compact'
import { compactionKeepTokens, compactionTriggerTokens, findModelSpec } from '@core/llm/catalog'
/**
 * 一轮对话：落用户消息 → 反复「调模型 → 执行工具」→ 直到模型不再调工具。
 *
 * 两条硬规则（设计文档 §6）：
 * 1. 先落 assistant 再执行工具——工具跑到一半崩了，也知道发起过什么调用；
 * 2. 每个 tool-call 都必须有一条 tool 消息——provider 缺一条下一次请求直接 400。
 */

/**
 * 安全阀。设计上「没有步数上限」，但 C5 的重复调用提醒还没做，
 * 无上限时模型可能绕不出去把应用挂死。
 * TODO(C5): 重复调用提醒落地后删掉它，改用软提醒。
 */
const SAFETY_MAX_STEPS = 40

export async function sendMessage(
  conversationId: string,
  text: string,
  emit: (event: AgentEvent) => void,
  signal?: AbortSignal
): Promise<void> {
  const repo = getRepository()

  /**
   * 用户是否点了停止。
   * 必须抽成函数：AbortSignal.aborted 是 readonly，TS 会在第一处判断后
   * 把它收窄成 false，后面再写 === true 会报「类型没有重叠」。
   */
  const isAborted = (): boolean => signal?.aborted === true
  // 重复调用计数：每次 sendMessage 新建 → 新的用户消息天然清零
  const repeatGuard = createRepeatGuard()

  // 1. 落用户消息并回显
  const userMessage = await repo.appendMessage(conversationId, {
    role: 'user',
    content: [{ type: 'text', text }]
  })
  emit({ type: 'user-message', conversationId, message: userMessage })

  // 2. 首轮：截断标题先顶上，模型跑完再异步覆盖
  const isFirstTurn = (await repo.listMessages(conversationId)).length === 1
  if (isFirstTurn) {
    const fallback = text.replace(/\s+/g, ' ').trim().slice(0, 20)
    if (fallback.length > 0) {
      await repo.updateConversationTitle(conversationId, fallback)
      emit({ type: 'title', conversationId, title: fallback })
    }
  }

  // 3. 工具与模型：每次请求现取，热插拔下一轮生效
  const tools = activeTools()
  const model = await getModel()
  // bindTools 在 BaseChatModel 上是可选成员，必须先判存在
  const bound = tools.length > 0 && model.bindTools !== undefined ? model.bindTools(tools) : model

  /**
   * 当前这一步的中间状态。
   * 放对象里而不是 let 变量：catch 需要读它，而 let 变量会被
   * no-useless-assignment 判成「赋值后没有被读」。
   */
  const stepState: { messageId?: string; persisted: boolean; partial: string } = {
    persisted: false,
    partial: ''
  }

  /** 每步的原始模型输出，整轮结束后一次性落盘（排查用，见 log.ts） */
  const rawSteps: unknown[] = []
  /** 落盘用的错误信息，finally 里要用 */
  let logError: string | undefined

  try {
    for (let step = 1; ; step += 1) {
      // 上一轮已完整落库，这里再停没有半截内容，不落 aborted（否则界面多一个空气泡）
      if (isAborted()) return

      // 每步重读历史，不维护内存数组——工具结果刚落库，这一读就拿到
      const history = await repo.listMessages(conversationId)
      // 压力检测：超阈值先压一次（原文不删，只推进 cursor）
      const spec = findModelSpec(process.env.API_MODEL)
      let contextSummary: { text: string; cursor: number | null } | undefined
      if (spec !== undefined) {
        const outcome = await maybeCompact(
          conversationId,
          history,
          compactionTriggerTokens(spec),
          compactionKeepTokens(spec)
        )
        if (outcome.summary !== null) {
          contextSummary = { text: outcome.summary, cursor: outcome.cursor }
        }
      } else {
        // 模型没登记：不做压缩，但要留痕，免得「为什么她突然开始忘事」查不出来
        console.warn(`[compact] 模型 ${process.env.API_MODEL} 不在 catalog 里，跳过压缩`)
      }
      const messages = toLangchainMessages(buildContext(history, contextSummary))
      const assistantId = randomUUID()
      stepState.messageId = assistantId
      stepState.persisted = false
      stepState.partial = ''
      emit({ type: 'assistant-start', conversationId, messageId: assistantId })

      const stream = await bound.stream(messages, { signal })

      let reply = ''
      let reasoning = ''
      let aggregate: AIMessageChunk | undefined
      let usage: MessageUsage | undefined

      for await (const chunk of stream) {
        // 累积完整 chunk：流式下工具调用是分片的 tool_call_chunks，拼完才有完整 args
        aggregate = aggregate === undefined ? chunk : aggregate.concat(chunk)
        reasoning += extractReasoningDelta(chunk)
        const delta = extractText(chunk.content)
        if (delta !== '') {
          reply += delta
          emit({ type: 'assistant-delta', conversationId, messageId: assistantId, text: delta })
        }
        if (chunk.usage_metadata != null) {
          usage = {
            inputTokens: chunk.usage_metadata.input_tokens,
            outputTokens: chunk.usage_metadata.output_tokens,
            totalTokens: chunk.usage_metadata.total_tokens
          }
        }
      }

      // 记录这一步的原始输出：provider 原样字段，排查「只思考不回复」这类问题靠它
      rawSteps.push({
        step,
        content: aggregate?.content ?? null,
        tool_calls: aggregate?.tool_calls ?? [],
        additional_kwargs: aggregate?.additional_kwargs ?? {},
        response_metadata: aggregate?.response_metadata ?? {}
      })

      // 路径 A：流正常结束但用户已点停止 —— 这里有半截内容，要落 aborted
      if (isAborted()) {
        await finishAborted(assistantId, reply)
        return
      }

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

        // 重复调用提醒：命中阈值就插一条 system 消息，不阻止执行。
        // 放在 tool 结果之后，是为了不破坏「assistant(tool_calls) → tool」的协议相邻关系
        const reminder = repeatGuard.record(call.name, call.args ?? {})
        if (reminder !== null) {
          await repo.appendMessage(conversationId, {
            role: 'system',
            content: [{ type: 'text', text: reminder }]
          })
        }
      }

      // 工具跑完后被停止：这一轮的 assistant 早已落库，不再重复落 aborted
      if (isAborted()) return

      // 7. 安全阀
      if (step >= SAFETY_MAX_STEPS) {
        await repo.appendMessage(conversationId, {
          role: 'system',
          content: [{ type: 'text', text: `本轮已连续调用工具 ${step} 次仍未收敛，已主动停止。` }]
        })
        return
      }
    }
  } catch (err) {
    logError = err instanceof Error ? err.message : String(err)
    // 路径 B：模型接口抛了 AbortError
    if (isAborted()) {
      if (stepState.persisted) return
      await finishAborted(stepState.messageId ?? randomUUID(), stepState.partial)
      return
    }

    // 真错误：已落库的不能再 append 同一个 id（主键冲突），另插一条 error 消息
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
    // 整轮结束后把原始输出追加到 log/log.txt；写失败不影响对话（appendAgentLog 内部吞错）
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
