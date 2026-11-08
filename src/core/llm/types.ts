export type Role = 'system' | 'user' | 'assistant'

export interface Message {
  role: Role
  content: string
}

export interface LlmClient {
  stream(messages: Message[], signal: AbortSignal): AsyncIterable<string>
}
