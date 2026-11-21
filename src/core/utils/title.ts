import { HumanMessage, SystemMessage } from '@langchain/core/messages'
import type { AgentEvent } from '@shared/types/agents'
import { getModel } from '@core/llm/model'
import { parseContent } from '@core/utils/parseStream'
// 只依赖 main 的仓储层，不走 `@main`（门面）：门面会拉起 mount → ipc/*，
// 而 ipc 又反过来 import core/export，绕回去就是循环依赖。
import { getRepository } from '@main/database'

/** 标题最长字数。中文 20 字在侧栏一行放得下 */
const MAX_TITLE_LENGTH = 20

/**
 * 生成对话标题
 * 根据用户输入内容反推对话标题
 */
export async function getConversationTitle(
  isFirstTurn: boolean,
  conversationId: string,
  userText: string,
  emit: (event: AgentEvent) => void
): Promise<void> {
  // 非首次对话，不处理
  if (!isFirstTurn) return
  // 首次对话，尝试生成标题
  try {
    // 先使用用户输入
    const fallback = userText.replace(/\s+/g, ' ').trim().slice(0, 20)
    if (fallback.length > 0) {
      await getRepository().updateConversationTitle(conversationId, fallback)
      emit({ type: 'title', conversationId, title: fallback })
    }

    // 尝试使用模型生成标题
    const model = await getModel()
    const res = await model.invoke([
      new SystemMessage('请为接下来用户输入的任意内容起一个简短的标题'),
      new HumanMessage(`内容:[${userText}]\n请为内容起一个标题,只起标题,不做处理`)
    ])

    const title = parseContent(res.content).replace(/\s+/g, ' ').trim().slice(0, MAX_TITLE_LENGTH)
    if (title.length === 0) return

    await getRepository().updateConversationTitle(conversationId, title)
    emit({ type: 'title', conversationId, title })
  } catch {
    // 静默
  }
}
