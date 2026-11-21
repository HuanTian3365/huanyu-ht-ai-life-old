/**
 * core 的对外门面：**只放其他包（main / preload / renderer）真正调用的东西**。
 *
 * 依赖方向是 main → core，main 只从这里 import，不深入子路径。
 * 这样 core 内部怎么拆文件都不会影响 main。
 *
 * 三条约定：
 * - **这里只服务外部。** core 内部互相调用一律走相对路径或 `@core/子路径`，
 *   不从本文件绕回来：绕一圈会制造循环依赖，也让「谁真正在用」查不清。
 * - **只导出外部当下真正用到的符号。** 没人用的导出等于给外部开了个不该开的口子，
 *   将来想动内部实现就得先顾忌它。
 * - **实现细节不导出。** 比如数据库：core 不开库、也不持有连接，
 *   只接受 main 注入（见 `database-port.ts` 与 `graph/saver.ts` 的 `openCheckpointStore`）。
 *
 * 有意不导出的（实现细节，外部不该碰）：
 * - graph/saver 内部件   ：只通过 openCheckpointStore / closeCheckpointStore 暴露生命周期
 * - graph/types          ：`Database` 类型只给 openCheckpointStore 的参数用
 * - log                  ：日志设施，core 内部自己用
 */

// ── 对话 ──
/** 跑一轮对话：main/ipc/agent.ts */
export { sendMessage } from './agent/loop'
/** 读某对话的历史消息（从 checkpoint 投影）：main/ipc/conversation.ts */
export { listConversationMessages } from './graph/chat'

// ── 数据库：core 不持有连接，只接受注入 ──
/** 开合 checkpoint 存储，连接由 main 传入：main/index.ts */
export { closeCheckpointStore, openCheckpointStore } from './graph/saver'
/** 把「改对话标题」这一件事绑给 core：main/index.ts */
export { bindCoreDatabase } from './database-port'
export type { CoreDatabase } from './database-port'

// ── 工具 ──
/** 注册内置工具：main/index.ts */
export { registerBuiltinTools } from './tools'
