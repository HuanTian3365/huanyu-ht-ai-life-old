/**
 * core 的对外门面。
 *
 * 依赖方向是 main → core，main 只从这里 import，不深入子路径。
 * 这样 core 内部怎么拆文件都不会影响 main。
 *
 * 有意不导出的（实现细节，外部不该碰）：
 * - db/init/migrate      ：迁移逻辑，只有 openDb 内部调用
 * - db/init/sql          ：DDL 与版本号，只有 migrate 用
 * - db/init/data         ：种子数据，只有 migrate 用
 * - db/service/impl/*    ：工厂函数，只有 openDb 内部调用
 * 暴露这些等于允许外部绕过 openDb 自己建库、自己迁移，会绕过 PRAGMA 和幂等保护。
 */

export { sendMessage } from './agent/loop'
export { generateTitle } from './agent/title'
export { toLangchainMessages } from './message/toLangchain'

export { openDb, closeDb, getRepository } from './db'
export type { DbRepository } from './db/service/types'

export { getModel } from './llm/model'
export { extractText } from './message/fromLangchain'
export { MODELS, HEADROOM_TOKENS, THRESHOLD_RATIO, assertModelSpec } from './llm/catalog'
export type { ModelSpec } from './llm/catalog'

export { buildContext } from './memory/build'

export { parseBlocks, parseBlocksFromText, KNOWN_BLOCK_TYPES } from './message/blocks'

// 会话状态：LangGraph checkpoint 取代自建的 hy_message 表
export { openCheckpointStore, closeCheckpointStore } from './graph/saver'
export { getChatGraph, listConversationMessages } from './graph/chat'
export { toChatMessage, toChatMessages } from './message/project'

export {
  registerTool,
  unregisterTool,
  getTool,
  getToolMeta,
  listTools,
  activeTools,
  registerBuiltinTools,
  clearTools
} from './tools'
export type { ToolMeta } from './tools'
