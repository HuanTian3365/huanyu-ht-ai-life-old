import type { BaseMessage } from '@langchain/core/messages'
import type { AIMessage } from '@langchain/core/messages'
import type {
  ChatMessage,
  ContentBlock,
  MessageMetadata,
  MessagePhase,
  MessageRole,
  MessageStatus,
  MessageUsage
} from '@shared/types/messages'

/**
 * LangChain 消息 → 界面用的 ChatMessage。
 *
 * 这是新体系里**唯一**的转换方向：进来出去都是 `BaseMessage`，
 * 只有「给渲染层看」的时候才投影成 ChatMessage。不再有 toLangchain / buildContext 那一套往返。
 *
 * 代价是 ChatMessage 里有些东西 LangChain 没有（`seq`、`status`、error/unknown block），
 * 所以：
 * - `seq` 按数组顺序现算，不落库——历史只在 checkpoint 里有一份
 * - `status` / 中断标记放在 `additional_kwargs` 里，跟消息一起被快照
 */

/** LangChain 的 role → 项目的 role */
const ROLE_MAP: Record<string, MessageRole> = {
  human: 'user',
  ai: 'assistant',
  system: 'system',
  tool: 'tool'
}

/** 把 LangChain 的 content 摊平成项目的 ContentBlock[] */
function toBlocks(message: BaseMessage): ContentBlock[] {
  const blocks: ContentBlock[] = []
  const content = message.content

  if (typeof content === 'string') {
    if (content !== '') blocks.push({ type: 'text', text: content })
  } else if (Array.isArray(content)) {
    for (const part of content) {
      if (typeof part === 'string') {
        if (part !== '') blocks.push({ type: 'text', text: part })
        continue
      }
      const block = part as { type?: unknown; text?: unknown }
      if (block.type === 'text' && typeof block.text === 'string') {
        if (block.text !== '') blocks.push({ type: 'text', text: block.text })
      } else if (block.type === 'reasoning' && typeof block.text === 'string') {
        blocks.push({ type: 'reasoning', text: block.text })
      } else {
        // 不认识的形状原样留着，界面会走 MessageBlockUnknown
        blocks.push({ type: 'unknown', rawType: String(block.type ?? 'unknown'), raw: part })
      }
    }
  }

  // 思考内容：OpenAI 兼容接口（含 qwen / deepseek）放在 additional_kwargs.reasoning_content
  const reasoning = message.additional_kwargs?.reasoning_content
  if (typeof reasoning === 'string' && reasoning !== '') {
    blocks.unshift({ type: 'reasoning', text: reasoning })
  }

  // 工具调用：LangChain 把它们放在结构化字段上，不在 content 里
  const toolCalls = (message as AIMessage).tool_calls
  if (Array.isArray(toolCalls)) {
    for (const call of toolCalls) {
      if (call === undefined) continue
      blocks.push({
        type: 'tool-call',
        id: call.id ?? '',
        name: call.name,
        arguments: JSON.stringify(call.args ?? {})
      })
    }
  }

  // 兜底：一条什么都没有的消息不能落成空气泡，否则用户只看到一片空白
  if (blocks.length === 0) {
    const errorMessage = message.additional_kwargs?.error_message
    blocks.push({
      type: 'error',
      source: 'model',
      message:
        typeof errorMessage === 'string' && errorMessage !== ''
          ? `这一轮出错了：${errorMessage}`
          : '这条消息没有内容（可能中断过早，或模型只产生了思考）。可以再发一次，或者换个说法。'
    })
  }

  return blocks
}

/** usage_metadata → 项目的 MessageUsage */
function toUsage(message: BaseMessage): MessageUsage | undefined {
  // usage_metadata 只在 AI 消息上有，BaseMessage 上不存在
  const usage = (message as AIMessage).usage_metadata
  if (usage === undefined) return undefined
  return {
    inputTokens: usage.input_tokens,
    outputTokens: usage.output_tokens,
    totalTokens: usage.total_tokens,
    cacheReadTokens: usage.input_token_details?.cache_read,
    cacheWriteTokens: usage.input_token_details?.cache_creation
  }
}

/** 把 response_metadata / usage 收进项目的 metadata */
function toMetadata(message: BaseMessage): MessageMetadata | null {
  const usage = toUsage(message)
  const response = (message.response_metadata ?? {}) as Record<string, unknown>
  const metadata: MessageMetadata = {}

  if (typeof response.model_name === 'string') metadata.model = response.model_name
  if (typeof response.model_provider === 'string') metadata.provider = response.model_provider
  if (usage !== undefined) metadata.usage = usage

  return Object.keys(metadata).length === 0 ? null : metadata
}

/** 从 additional_kwargs 里读我们写的状态标记 */
function toStatus(message: BaseMessage): MessageStatus {
  const status = message.additional_kwargs?.status
  return status === 'aborted' || status === 'error' ? status : 'done'
}

/** 从 additional_kwargs 里读阶段标记（中间步骤 / 最终回复） */
function toPhase(message: BaseMessage): MessagePhase | undefined {
  const phase = message.additional_kwargs?.phase
  return phase === 'commentary' || phase === 'final_answer' ? phase : undefined
}

export interface ProjectContext {
  conversationId: string
  /** 会话内序号，从 1 起。按 state 数组顺序现算，不落库 */
  seq: number
}

/**
 * 投影一条 LangChain 消息。
 *
 * 没有 id 的消息（少见，一般是手动构造的）用 `会话:序号` 兜底，
 * 保证同一条消息每次投影出来的 id 都一样，前端列表不会因为重读而错位。
 */
export function toChatMessage(message: BaseMessage, ctx: ProjectContext): ChatMessage {
  const metadata = toMetadata(message)
  const phase = toPhase(message)
  if (metadata !== null && phase !== undefined) metadata.phase = phase

  return {
    id: message.id ?? `${ctx.conversationId}:${ctx.seq}`,
    conversationId: ctx.conversationId,
    seq: ctx.seq,
    role: ROLE_MAP[message.getType()] ?? 'system',
    content: toBlocks(message),
    status: toStatus(message),
    toolCallId:
      message.type === 'tool'
        ? ((message as { tool_call_id?: string }).tool_call_id ?? null)
        : null,
    metadata,
    createdAt: 0
  }
}

/** 批量投影：state 里的 messages 数组 → 界面要的历史 */
export function toChatMessages(
  messages: readonly BaseMessage[],
  conversationId: string
): ChatMessage[] {
  return messages.map((message, index) =>
    toChatMessage(message, { conversationId, seq: index + 1 })
  )
}
