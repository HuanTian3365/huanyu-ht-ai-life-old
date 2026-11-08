import { app } from 'electron'
import { join } from 'node:path'
import { JsonlEventStore } from '../core/events/store'
import { mockLlm } from '../core/llm/mock'
import type { TurnDeps } from '../core/turn'

let deps: TurnDeps | null = null

export function getRuntime(): TurnDeps {
  if (!deps) {
    const file = join(app.getPath('userData'), 'events.jsonl')
    console.log('[runtime] 事件日志：', file)   // 方便你手动去看
    deps = { llm: mockLlm, events: new JsonlEventStore(file) }
  }
  return deps
}
