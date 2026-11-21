import type { BaseMessage } from '@langchain/core/messages'
import type { MessageView } from '@shared/types/messages'
import { getChatGraph } from '@core/graph/chat'
import { toChatMessages } from '@core/utils/mappingMessage'
import { debugContent } from '@main/utils/debug'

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
  debugContent(messages)
  return toChatMessages(messages)
}
