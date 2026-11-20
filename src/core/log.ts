/**
 * 原始模型输出落盘，用来排查问题。
 *
 * 记的是 provider 给的原样字段（content / tool_calls / reasoning_content / usage），
 * 不是我们转换后的 ChatMessage —— 出问题时能直接看出模型到底返回了什么。
 */
import { appendFile, mkdir } from 'node:fs/promises'
import { join } from 'node:path'

/** 日志目录，相对 cwd（dev 下就是项目根） */
// TODO(优化): 打包后 cwd 可能指向安装目录，到时候改成 userData 下的 logs
const LOG_DIR = 'log'
const LOG_FILE = join(LOG_DIR, 'log.txt')

/** 一次对话之间的分隔线 */
const SEPARATOR = '='.repeat(10)

export interface AgentLogEntry {
  conversationId: string
  /** 每一步的原始模型输出 */
  steps: readonly unknown[]
  /** 整轮失败时的错误信息 */
  error?: string
}

/** 追加一次对话的原始输出。内部吞掉所有异常：日志不能影响对话本身 */
export async function appendAgentLog(entry: AgentLogEntry): Promise<void> {
  try {
    await mkdir(LOG_DIR, { recursive: true })

    const parts: string[] = [SEPARATOR]
    parts.push(`time: ${new Date().toISOString()}`)
    parts.push(`conversation: ${entry.conversationId}`)
    if (entry.error !== undefined) parts.push(`error: ${entry.error}`)
    parts.push(`steps: ${entry.steps.length}`)

    entry.steps.forEach((step, index) => {
      parts.push(`--- step ${index + 1} ---`)
      parts.push(stringifySafe(step))
    })

    parts.push('')
    await appendFile(LOG_FILE, parts.join('\n') + '\n', 'utf8')
  } catch {
    // 静默：日志失败无所谓
  }
}

/** JSON.stringify 遇到循环引用会抛，兜一层 */
function stringifySafe(value: unknown): string {
  try {
    return JSON.stringify(value, null, 2) ?? String(value)
  } catch {
    return String(value)
  }
}
