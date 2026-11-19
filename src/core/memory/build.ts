import type { ChatMessage } from '@shared/types/messages'

/** 人格设定。V0.1 留空，属于「然后才是幻雨」的阶段 */
// const PERSONA = ''

/**
 * 构建上下文
 * V0.1 仅返回全部历史
 * V0.4 添加摘要
 */
export function buildContext(history: ChatMessage[]): ChatMessage[] {
  // V0.1：人格为空不插；摘要 V0.4 才做；直接返回全部历史
  // V0.4 会在这里插入一条 role: 'user' 的 <compacted-summary> 消息
  return history
}
