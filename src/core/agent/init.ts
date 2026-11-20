import { activeTools, getModel, getRepository, type DbRepository } from '@core'
import type { AgentEvent } from '@shared/types/agents'

interface Props {
  /** 会话ID */
  conversationId: string
  /** 发送的消息 */
  text: string
  /** 发送消息的回调 */
  emit: (event: AgentEvent) => void
  /** 中断信号 */
  signal?: AbortSignal
}

interface Result {
  /** 数据库操作源 */
  repo: DbRepository
  /** 对话是否中断 */
  isAborted: () => boolean
  /** 是否为首轮对话 */
  isFirstTurn: boolean
  /** 模型 */
  model:
    | Awaited<ReturnType<typeof getModel>>
    | ReturnType<NonNullable<Awaited<ReturnType<typeof getModel>>['bindTools']>>
}

/**
 * Loop初始化
 * 将臃肿的初始化语句内敛到该方法内部,返回初始化结果,以便调用方阅读代码
 */
export default async function initLoop({
  conversationId,
  text,
  signal,
  emit
}: Props): Promise<Result> {
  /** ====================  1. 初始化操作数据库  ==================== */
  const repo = getRepository()

  /** ====================  2. 提供中断信号  ==================== */
  const isAborted = (): boolean => signal?.aborted === true

  /** ====================  3. 落用户消息并回显  ==================== */
  const userMessage = await repo.appendMessage(conversationId, {
    role: 'user',
    content: [{ type: 'text', text }]
  })
  emit({ type: 'user-message', conversationId, message: userMessage })

  /** ====================  4. 首轮对话设置对话标题  ==================== */
  const isFirstTurn = (await repo.listMessages(conversationId)).length === 1
  if (isFirstTurn) {
    const fallback = text.replace(/\s+/g, ' ').trim().slice(0, 20)
    if (fallback.length > 0) {
      await repo.updateConversationTitle(conversationId, fallback)
      emit({ type: 'title', conversationId, title: fallback })
    }
  }

  /** ====================  5. 初始化模型  ==================== */
  const tools = activeTools()
  const defaultModel = await getModel()
  // 给模型绑定工具
  const model =
    tools.length > 0 && defaultModel.bindTools !== undefined
      ? defaultModel.bindTools(tools)
      : defaultModel

  return {
    repo,
    isAborted,
    isFirstTurn,
    model
  }
}
