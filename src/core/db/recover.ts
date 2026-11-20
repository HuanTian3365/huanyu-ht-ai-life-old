import { getRepository } from './index'

/**
 * 启动恢复：扫出「有 tool-call 但缺对应 tool 消息」的组合，补一条错误消息。
 *
 * 为什么必须做：provider 要求每个 tool_call 都有对应的 tool 回复，
 * 缺一条下一次请求直接 400——崩一次这个对话就废了。
 *
 * 错误码沿用 DSH 的语义：调用已记录、结果未提交 = TOOL_OUTCOME_UNKNOWN，
 * 意思是「不知道有没有产生副作用」，所以不能盲目重试。
 */
export async function recoverDanglingToolCalls(): Promise<number> {
  const repository = getRepository()
  let repaired = 0

  for (const conversation of await repository.listConversations()) {
    const messages = await repository.listMessages(conversation.id)
    if (messages.length === 0) continue

    const calledIds = new Set<string>()
    const answeredIds = new Set<string>()

    for (const message of messages) {
      for (const block of message.content) {
        if (block.type === 'tool-call') calledIds.add(block.id)
      }
      if (message.role === 'tool' && message.toolCallId !== null) {
        answeredIds.add(message.toolCallId)
      }
    }

    for (const id of calledIds) {
      if (answeredIds.has(id)) continue
      await repository.appendMessage(conversation.id, {
        role: 'tool',
        toolCallId: id,
        content: [
          {
            type: 'text',
            text: 'Error: 这次工具调用没有留下结果（应用在处理它时退出）。无法确认它是否产生过副作用，重试前请先检查外部状态。'
          }
        ],
        metadata: { isError: true, code: 'TOOL_OUTCOME_UNKNOWN' }
      })
      repaired += 1
    }
  }

  return repaired
}
