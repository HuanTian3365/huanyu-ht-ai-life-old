import type { LlmClient, Message } from './types'

export const mockLlm: LlmClient = {
  async *stream(messages: Message[], signal) {
    // 把用户上一句回显出来，用来验证 messages 确实传到了这一层
    const lastUser = [...messages].reverse().find((m) => m.role === 'user')?.content ?? ''
    const text = `主进程说：我收到了「${lastUser}」。现在还没接模型，但整条链路是通的。`

    for (const ch of text) {
      if (signal.aborted) return
      await new Promise((r) => setTimeout(r, 30))
      yield ch
    }
  }
}
