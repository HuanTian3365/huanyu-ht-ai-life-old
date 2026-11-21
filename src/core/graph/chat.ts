import type { BaseMessage } from '@langchain/core/messages'
import type { LangGraphRunnableConfig } from '@langchain/langgraph'
import { END, START, StateGraph } from '@langchain/langgraph'
import type { MessageView } from '@shared/types/messages'
import { getModel } from '@core/llm/model'
import { toChatMessages } from '@core/message/projection'
import { ChatState } from './state'
import { getCheckpointStore } from './saver'

/**
 * 对话图：`START → model → END`。
 *
 * 现在只有一个节点，看着像为了用 LangGraph 而用 LangGraph。留它的理由在后面：
 * 工具（model → tools → model）、审批、压缩都会变成新的节点与条件边，
 * 而「回退到某一步重新生成」「从断点继续」依赖的就是这张图跑出来的 checkpoint。
 *
 * 节点里必须把 config 传给模型：token 级的流是靠 config 里的 callback 冒泡上来的，
 * 不传的话 `streamMode: 'messages'` 收不到任何 delta。
 */
async function callModel(
  state: typeof ChatState.State,
  config: LangGraphRunnableConfig
): Promise<{ messages: BaseMessage[] }> {
  const model = await getModel()
  // 不覆盖 response.id：LangGraph 的 messages 流靠 message.id 判断「这条是不是已经推过」，
  // 换掉它会让末尾那条完整消息失去去重依据，被当成新消息再推一遍
  const response = await model.invoke(state.messages, config)
  return { messages: [response] }
}

// 返回类型由 StateGraph 的泛型递归推导（节点名会进类型参数），手写一遍不现实
// eslint-disable-next-line @typescript-eslint/explicit-function-return-type
function createChatGraph() {
  return new StateGraph(ChatState)
    .addNode('model', callModel)
    .addEdge(START, 'model')
    .addEdge('model', END)
    .compile({ checkpointer: getCheckpointStore() })
}

/** 编译后的对话图类型 */
export type ChatGraph = ReturnType<typeof createChatGraph>

let compiled: ChatGraph | null = null

/** 取编译好的对话图（单例）。必须先把 checkpointer 打开 */
export function getChatGraph(): ChatGraph {
  if (compiled === null) compiled = createChatGraph()
  return compiled
}

/** 每轮调用时传给 graph 的配置 */
export interface TurnConfig {
  /** 会话 id，即 checkpointer 的 thread_id */
  threadId: string
  /** 中断信号，透传给模型请求 */
  signal?: AbortSignal
}

/** 把 TurnConfig 翻译成 LangGraph 的 RunnableConfig */
export function toRunnableConfig(turn: TurnConfig): LangGraphRunnableConfig {
  return {
    configurable: {
      thread_id: turn.threadId
    },
    signal: turn.signal
  }
}
/**
 * 读一个会话的全部历史。
 *
 * 消息只存在 checkpoint 里，所以这里是「取图状态 → 投影成界面要的形状」。
 * 想读任意一步的历史（分叉 / 重新生成），用 `graph.getStateHistory()` 取某个快照再投影。
 */
export async function listConversationMessages(conversationId: string): Promise<MessageView[]> {
  const graph = getChatGraph()
  const snapshot = await graph.getState({ configurable: { thread_id: conversationId } })
  const messages = (snapshot.values?.messages ?? []) as BaseMessage[]
  return toChatMessages(messages)
}
