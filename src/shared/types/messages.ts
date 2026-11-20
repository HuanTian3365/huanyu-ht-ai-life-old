/**
 * 消息相关的共享类型。
 *
 * 存储层（LangGraph checkpoint）里存的是 langchain 的 `BaseMessage`；
 * 这里的 `MessageView` 是**投影出来的界面视图模型**：只保留渲染需要的字段，
 * 并补上 langchain 没有的概念（`seq`、`status`、error / unknown block）。
 *
 * 转换是单向的：`BaseMessage → MessageView`，见 `core/message/projection.ts`。
 * 不要再出现反方向的转换——消息进图时本来就是 langchain 类型。
 */

/** 角色 */
export type MessageRole = 'user' | 'assistant' | 'tool' | 'system'

/**
 * 消息状态。
 * 存在消息的 `additional_kwargs.status` 里，跟消息一起被 checkpoint 快照；
 * 投影时读出来，缺省当 `'done'`。
 */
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
      scope?: 'once' | 'conversation' | 'always'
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
  /** 仅 role === 'tool' 有意义：失败的错误码，如 TOOL_TIMEOUT / TOOL_NOT_FOUND */
  code?: string
}

/** 一条给界面看的历史消息 */
export interface MessageView {
  /**
   * 唯一标识符。
   * 来自 langchain 消息的 `id`；它没有时投影兜底成 `会话:序号`，
   * 保证同一条消息每次投影出来的 id 都一样。
   */
  id: string
  /** 会话 id */
  conversationId: string
  /**
   * 会话内序号，从 1 起。
   * **派生值**：按 checkpoint 里 messages 数组的顺序现算，不落库。
   * 界面排序和摘要游标都靠它，所以投影时必须连续。
   */
  seq: number
  /** 角色 */
  role: MessageRole
  /** 内容块 */
  content: ContentBlock[]
  /** 状态：缺省 'done' */
  status: MessageStatus
  /** 仅 role === 'tool'：对应 tool-call block 的 id */
  toolCallId: string | null
  /** 元数据（模型名、用量、阶段） */
  metadata: MessageMetadata | null
  /** 创建时间，Unix 毫秒；langchain 消息不带时间，目前恒为 0 */
  createdAt: number
}

/**
 * 追加一条消息时的输入。
 *
 * 只给旧的 `hy_message` 存储接口用（目前只剩 seed / 测试脚本在用）；
 * 正常对话不走这里——消息由 LangGraph 的 checkpointer 落盘。
 */
export interface NewMessageInput {
  /** 不传则由存储层生成 */
  id?: string
  role: MessageRole
  content: ContentBlock[]
  /** 默认 'done' */
  status?: MessageStatus
  /** 仅 role='tool' */
  toolCallId?: string | null
  metadata?: MessageMetadata | null
}
