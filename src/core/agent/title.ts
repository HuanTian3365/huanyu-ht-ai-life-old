import { HumanMessage, SystemMessage } from '@langchain/core/messages'
import type { AgentEvent } from '@shared/types/agents'
import { getRepository } from '@core/db'
import { getModel } from '@core/llm/model'
import { extractText } from '@core/message/fromLangchain'

/** 标题最长字数。中文 20 字在侧栏一行放得下 */
const MAX_TITLE_LENGTH = 20

/**
 * 用首轮问答生成对话标题。
 *
 * 调用方用 void 调它，不 await：标题生成要再调一次模型（1~3 秒），
 * 等它会让 sendMessage 晚返回，按钮多转几秒。
 *
 * 失败静默：标题是锦上添花，不能因为它影响对话本身。
 */
export async function generateTitle(
  conversationId: string,
  userText: string,
  assistantText: string,
  emit: (event: AgentEvent) => void
): Promise<void> {
  try {
    const model = await getModel()
    const res = await model.invoke([
      new SystemMessage('用不超过 10 个字概括这段对话的主题，只输出标题本身，不要引号、不要句号'),
      // 助手回复截断到 500 字：标题只需要主题，不需要全文
      new HumanMessage(`用户：${userText}\n助手：${assistantText.slice(0, 500)}`)
    ])

    const title = extractText(res.content).replace(/\s+/g, ' ').trim().slice(0, MAX_TITLE_LENGTH)
    if (title.length === 0) return

    await getRepository().updateConversationTitle(conversationId, title)
    emit({ type: 'title', conversationId, title })
  } catch {
    // 静默
  }
}
