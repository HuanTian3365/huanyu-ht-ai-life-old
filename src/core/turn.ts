import { randomUUID } from 'node:crypto'
import type { EventStore } from './events/store'
import type { LlmClient, Message } from './llm/types'
import type { StoredEvent } from '../shared/events'

/** M0 先写死。M1a 才拆“内核 + 状态”，现在不要动它 */
const SYSTEM_PROMPT = '你是幻雨。你说话简短、直接，不用敬语堆砌。'

const AGENT_ID = 'default'

export interface TurnDeps {
  llm: LlmClient
  events: EventStore
}

export interface TurnOptions {
  signal: AbortSignal
  onToken: (chunk: string) => void
}

export async function runTurn(
  userText: string,
  deps: TurnDeps,
  opts: TurnOptions
): Promise<string> {
  const now = Date.now()

  // ① 先落盘用户事件：即使后面模型挂了，用户说过的话也不会丢
  await deps.events.append({
    id: randomUUID(),
    at: now,
    agentId: AGENT_ID,
    sourceKind: 'user',
    sourceId: 'local',
    kind: 'user_message',
    payload: { text: userText },
    salience: 0.5
  })

  // ② 组装 messages（M0：不回灌历史，只有 system + 本轮）
  const messages: Message[] = [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: userText }
  ]

  // ③ 流式消费
  let reply = ''
  for await (const ch of deps.llm.stream(messages, opts.signal)) {
    if (opts.signal.aborted) break
    reply += ch
    opts.onToken(ch)
  }

  // ④ 落盘助手事件（token 不落盘，只有最终成文才落盘）
  await deps.events.append({
    id: randomUUID(),
    at: Date.now(),
    agentId: AGENT_ID,
    sourceKind: 'self',
    sourceId: AGENT_ID,
    kind: 'assistant_message',
    payload: { text: reply, aborted: opts.signal.aborted },
    salience: 0.5
  } satisfies StoredEvent)

  return reply
}
