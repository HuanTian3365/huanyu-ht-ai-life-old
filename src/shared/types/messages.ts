/** 角色 */
export type MessageRole = 'user' | 'assistant' | 'tool' | 'system'

/** 消息落库时的终态 */
export type MessageStatus = 'done' | 'aborted' | 'error'

/** 步骤阶段 */
export type MessagePhase = 'commentary' | 'final_answer'

/** 消息格式 */
export type ContentBlock =
  // ── 初版实现（5 种）──
  | { type: 'text'; text: string }
  | { type: 'reasoning'; text: string; signature?: string; encrypted?: string }
  | { type: 'tool-call'; id: string; name: string; arguments: string }
  | { type: 'error'; message: string; source: 'tool' | 'model' | 'internal'; stack?: string }
  | { type: 'unknown'; rawType: string; raw: unknown }
  // ── 留位，先只定义类型 ──
  | {
      type: 'diff'
      path: string
      operation: 'add' | 'update' | 'delete'
      patch: string
      additions: number
      deletions: number
    }
  | {
      type: 'approval'
      id: string
      action: unknown
      risk: 'low' | 'medium' | 'high'
      status: 'pending' | 'approved' | 'rejected'
      scope?: 'once' | 'session' | 'always'
    }
  | { type: 'plan'; steps: { text: string; status: 'pending' | 'in_progress' | 'done' }[] }
  | {
      type: 'image'
      mimeType: string
      ref?: string
      data?: string
      detail?: 'auto' | 'low' | 'high'
    }
  | {
      type: 'citation'
      sources: {
        kind: 'url' | 'file'
        url?: string
        path?: string
        line?: number
        title?: string
      }[]
    }
  | {
      type: 'question'
      id: string
      question: string
      options?: { label: string; value: string }[]
      answer?: string
    }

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
  /** 轮次 */
  turn?: number
  /** 步骤 */
  step?: number
  /** 耗时，毫秒 */
  durationMs?: number
  /** 步骤阶段 */
  phase?: MessagePhase
  /** 仅 role === 'tool' 有意义：这次执行是否失败 */
  isError?: boolean
  /** 仅 role === 'tool' 有意义：TOOL_TIMEOUT / TOOL_OUTCOME_UNKNOWN 等 */
  code?: string
}

/** 聊天消息 */
export interface ChatMessage {
  /** 唯一标识符 */
  id: string
  /** 会话 id */
  conversationId: string
  /** 会话内单调递增，从 1 起 */
  seq: number
  /** 角色 */
  role: MessageRole
  /** 内容块 */
  content: ContentBlock[]
  /** 状态 */
  status: MessageStatus
  /** 仅 role === 'tool'：对应 tool-call block 的 id */
  toolCallId: string | null
  /** 元数据 */
  metadata: MessageMetadata | null
  /** 创建时间，Unix 毫秒 */
  createdAt: number
}

/** 追加消息时的输入。id / seq / createdAt 由存储层负责 */
export interface NewMessageInput {
  /** 不传则由存储层生成；流式场景要先有 id 再落库，所以允许传入 */
  id?: string
  role: MessageRole
  content: ContentBlock[]
  /** 默认 'done' */
  status?: MessageStatus
  /** 仅 role='tool' */
  toolCallId?: string | null
  metadata?: MessageMetadata | null
}
