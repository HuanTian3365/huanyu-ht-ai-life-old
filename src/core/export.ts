// ── 生命周期 ──
/** 初始化 core：main 开完库调这一次，依赖通过参数传入 */
export { disposeCore, initCore } from './init'
export type { CoreDeps } from './init'

// ── 对话 ──
/** 跑一轮对话：main/ipc/agent.ts */
export { sendMessage } from './agent/loop'
/** 读某对话的历史消息（从 checkpoint 投影）：main/ipc/conversation.ts */
export { listConversationMessages } from './graph/chat'
