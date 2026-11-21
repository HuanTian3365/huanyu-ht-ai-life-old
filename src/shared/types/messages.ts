/** 角色 */
export type MessageRole = 'user' | 'assistant' | 'system'

/**
 * 消息状态。
 * 存在消息的 `additional_kwargs.status` 里，跟消息一起被 checkpoint 快照；
 * 投影时读出来，缺省当 `'done'`。
 */
export type MessageStatus = 'done' | 'aborted' | 'error'

/** 消息格式 */
export type ContentBlock =
  | { type: 'text'; text: string }
  | { type: 'reasoning'; text: string }
  | { type: 'error'; message: string; source: 'model' | 'internal' }
  | { type: 'unknown'; rawType: string; raw: unknown }

/** 消息用量 */
export interface MessageUsage {
  /** 输入Token */
  inputTokens?: number
  /** 输出Token */
  outputTokens?: number
  /** 缓存读Token */
  cacheReadTokens?: number
  /** 缓存写Token */
  cacheWriteTokens?: number
  /** 总Token */
  totalTokens?: number
}

/** 消息元数据 */
export interface MessageMetadata {
  /** 模型名 */
  model?: string
  /** 模型供应商 */
  provider?: string
  /** 用量 */
  usage?: MessageUsage
}

/** 一条给界面看的历史消息 */
export interface MessageView {
  /**
   * 唯一标识符。
   * 来自 langchain 消息的 `id`；它没有时投影兜底成 `msg-序号`，
   * 保证同一条消息每次投影出来的 id 都一样。
   */
  id: string
  /** 角色 */
  role: MessageRole
  /** 内容块 */
  content: ContentBlock[]
  /** 状态：缺省 'done' */
  status: MessageStatus
  /** 元数据（模型名、用量） */
  metadata: MessageMetadata | null
}
