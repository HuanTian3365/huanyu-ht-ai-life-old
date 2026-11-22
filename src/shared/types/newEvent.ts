import { MessageStatus, MUser } from './newMessages'

/** Agent事件 */
export type AgentEvent = AEUserMessage | AELoopStart | AELoopEnd

/** ====================  AgentEvent  ==================== */
/** 用户发送消息成功
 *
 * 用户发送的消息处理完成,通知界面渲染用户消息
 */
interface AEUserMessage {
  type: 'user-message'
  conversationId: string
  message: MUser
}

/** 模型开始调用
 *
 * 声明已经开始调用模型,模型正在运行中
 */
interface AELoopStart {
  type: 'loop-start'
  conversationId: string
  /** 模型状态,这里必须为running */
  status: MessageStatus
}

/** 模型结束调用
 *
 * 模型调用完成,通知界面整合块
 */
interface AELoopEnd {
  type: 'loop-end'
  conversationId: string
  /** 模型状态,这里必须为非running */
  status: MessageStatus
}
