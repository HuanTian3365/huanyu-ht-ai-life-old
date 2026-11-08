export type EventSource = 'user' | 'self' | 'plugin' | 'scheduler' | 'system'

export type EventKind = 'user_message' | 'assistant_message'

export interface StoredEvent {
  id: string
  at: number
  agentId: string
  sourceKind: EventSource
  sourceId: string
  kind: EventKind
  payload: Record<string, unknown>
  salience: number
}
